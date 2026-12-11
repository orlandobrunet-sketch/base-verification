/**
 * Supabase Edge Function: ai-mentor
 *
 * Recebe o contexto de uma questão e a dúvida do usuário,
 * retorna explicação personalizada gerada pelo Claude Haiku.
 * Para usuários autenticados, aplica cota diária server-side (5/dia free).
 *
 * Variáveis de ambiente necessárias:
 *   ANTHROPIC_API_KEY        — chave da API da Anthropic
 *   SUPABASE_URL             — URL do projeto (injetada automaticamente)
 *   SUPABASE_SERVICE_ROLE_KEY — service role key (injetada automaticamente)
 */

import { createClient } from 'npm:@supabase/supabase-js@2.106.0';

const ALLOWED_ORIGINS = [
  'https://nefroquest.com',
  'https://www.nefroquest.com',
];

function getCorsHeaders(origin: string | null): Record<string, string> {
  const allowed =
    origin != null && (
      ALLOWED_ORIGINS.includes(origin) ||
      /^https:\/\/[a-z0-9-]+-[a-z0-9]+-[a-z0-9]+\.vercel\.app$/.test(origin) ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
    );

  return {
    'Access-Control-Allow-Origin': allowed ? origin! : 'https://nefroquest.com',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

const ANTHROPIC_API  = 'https://api.anthropic.com/v1/messages';
const MENTOR_LIMIT   = 5;

const SYSTEM_PROMPT = `Você é o Oráculo dos Néfrons, um sábio ancestral especializado em nefrologia clínica.
Seu papel é ajudar estudantes de medicina e residentes a entenderem questões de nefrologia que erraram.

Diretrizes:
- Responda em português do Brasil, linguagem clara e didática
- Use analogias quando útil para fixar o conceito
- Seja direto: responda em 3-5 parágrafos curtos no máximo
- Foque no conceito fisiológico/clínico por trás da resposta correta
- Se o aluno fizer uma pergunta fora do contexto da questão, redirecione gentilmente
- Nunca forneça apenas a resposta — explique o raciocínio`;

// Input size limits
const MAX_USER_QUESTION   = 500;
const MAX_QUESTION_TEXT   = 2000;
const MAX_OPTION_TEXT     = 300;
const MAX_OPTIONS         = 5;
const MAX_EXPLANATION     = 2000;
const MAX_HISTORY_TURNS   = 10;
const MAX_HISTORY_CONTENT = 2000;

async function checkAndIncrementQuota(
  supabaseUrl: string,
  serviceRoleKey: string,
  userToken: string,
): Promise<{ allowed: boolean; remaining: number; userId: string | null; devolver?: () => Promise<void> }> {
  const db = createClient(supabaseUrl, serviceRoleKey);

  // Verify user JWT
  const { data: { user }, error } = await db.auth.getUser(userToken);
  if (error || !user) return { allowed: false, remaining: 0, userId: null }; // block guests
  // Conta anônima do Supabase não ganha cota: cada uma nova renovaria as consultas grátis.
  if ((user as { is_anonymous?: boolean }).is_anonymous === true) return { allowed: false, remaining: 0, userId: null };

  const isPremium =
    user.app_metadata?.premium === true ||
    user.app_metadata?.is_admin === true;
  if (isPremium) return { allowed: true, remaining: -1, userId: user.id };

  const today = new Date().toISOString().slice(0, 10);

  // Incremento atômico via RPC (INSERT ... ON CONFLICT DO UPDATE count = count + 1).
  // Substitui o upsert anterior, que sobrescrevia count para 1 e nunca aplicava
  // a cota. Requer a função increment_ai_usage (migration 014).
  const { data: newCount, error: rpcErr } = await db.rpc('increment_ai_usage', {
    p_user_id: user.id, p_feature: 'mentor', p_date: today,
  });

  if (rpcErr || typeof newCount !== 'number') {
    // Fail-closed: em erro de cota, bloqueia para não expor custo de IA.
    console.error('Quota RPC error (mentor):', rpcErr);
    return { allowed: false, remaining: 0, userId: user.id };
  }
  if (newCount > MENTOR_LIMIT) {
    return { allowed: false, remaining: 0, userId: user.id };
  }
  return {
    allowed: true, remaining: MENTOR_LIMIT - newCount, userId: user.id,
    devolver: () => devolverCota(db, user.id, 'mentor', today, newCount),
  };
}

/**
 * Devolve o crédito quando a IA falha: sem isso, uma falha da Anthropic
 * consumia uma das 5 consultas grátis do dia sem entregar nada.
 * A devolução só acontece se a contagem ainda for a que esta chamada gravou
 * (`.eq('count', contagem)`): com chamadas simultâneas ela é pulada — nunca
 * devolve a mais, no pior caso deixa de devolver. Sem migração de banco.
 */
async function devolverCota(
  // deno-lint-ignore no-explicit-any
  db: ReturnType<typeof createClient<any>>, userId: string, feature: string, date: string, contagem: number,
): Promise<void> {
  const { error } = await db.from('ai_usage')
    .update({ count: contagem - 1 })
    .eq('user_id', userId).eq('feature', feature).eq('date', date).eq('count', contagem);
  if (error) console.error(`Quota refund error (${feature}):`, error);
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin');
  const cors   = getCorsHeaders(origin);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  const apiKey         = Deno.env.get('ANTHROPIC_API_KEY');
  const supabaseUrl    = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'API key not configured' }), {
      status: 500,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  // Extract user token (may be anon key or real JWT)
  const authHeader = req.headers.get('Authorization') ?? '';
  const userToken  = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';

  // Sem token não há usuário; a cota (server-side) é conferida depois da validação.
  if (!userToken || !supabaseUrl || !serviceRoleKey) {
    return new Response(
      JSON.stringify({ error: 'unauthorized', message: 'Acesso restrito. Faça login para usar o Oráculo de IA.' }),
      { status: 401, headers: { ...cors, 'Content-Type': 'application/json' } },
    );
  }

  let body: {
    questionText?: string;
    options?: string[];
    correctOption?: string;
    explanation?: string;
    userQuestion?: string;
    history?: { role: string; content: string }[];
  };

  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), {
      status: 400,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  const {
    questionText,
    options,
    correctOption,
    explanation,
    userQuestion,
    history = [],
  } = body;

  // ── Input validation ────────────────────────────────────────────────────
  const uq = userQuestion?.trim() ?? '';
  if (!uq || uq.length > MAX_USER_QUESTION) {
    return new Response(
      JSON.stringify({ error: `userQuestion must be 1–${MAX_USER_QUESTION} characters` }),
      { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } },
    );
  }
  const optionalText = (value: unknown, max: number) => value === undefined || value === null || (typeof value === 'string' && value.length <= max);
  if (!optionalText(questionText, MAX_QUESTION_TEXT) || !optionalText(correctOption, MAX_OPTION_TEXT) || !optionalText(explanation, MAX_EXPLANATION)) {
    return new Response(
      JSON.stringify({ error: 'questionText, correctOption or explanation invalid' }),
      { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } },
    );
  }
  if (questionText && questionText.length > MAX_QUESTION_TEXT) {
    return new Response(
      JSON.stringify({ error: 'questionText too long' }),
      { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } },
    );
  }
  if (options) {
    if (!Array.isArray(options) || options.length > MAX_OPTIONS ||
        options.some(o => typeof o !== 'string' || o.length > MAX_OPTION_TEXT)) {
      return new Response(
        JSON.stringify({ error: 'options invalid' }),
        { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } },
      );
    }
  }
  if (explanation && explanation.length > MAX_EXPLANATION) {
    return new Response(
      JSON.stringify({ error: 'explanation too long' }),
      { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } },
    );
  }
  if (!Array.isArray(history) || history.length > MAX_HISTORY_TURNS * 2) {
    return new Response(
      JSON.stringify({ error: 'history too long' }),
      { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } },
    );
  }
  for (const [index, msg] of history.entries()) {
    // A API exige alternância começando pelo aluno; a pergunta nova entra depois
    // de uma resposta do Oráculo.
    const expectedRole = index % 2 === 0 ? 'user' : 'assistant';
    if (
      !msg || typeof msg !== 'object' ||
      msg.role !== expectedRole ||
      typeof msg.content !== 'string' || msg.content.trim().length === 0 ||
      msg.content.length > MAX_HISTORY_CONTENT
    ) {
      return new Response(
        JSON.stringify({ error: 'history message invalid' }),
        { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } },
      );
    }
  }
  if (history.length % 2 !== 0) {
    return new Response(
      JSON.stringify({ error: 'history must end with an assistant reply' }),
      { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } },
    );
  }
  // ────────────────────────────────────────────────────────────────────────

  // A cota é contada só DEPOIS de o pedido ser validado: antes, um pedido
  // inválido (400) também consumia um crédito do dia.
  let quota: Awaited<ReturnType<typeof checkAndIncrementQuota>>;
  try {
    quota = await checkAndIncrementQuota(supabaseUrl, serviceRoleKey, userToken);
    if (!quota.allowed) {
      return new Response(
        JSON.stringify({
          error: quota.userId ? 'quota_exceeded' : 'unauthorized',
          message: quota.userId ? 'Limite diário atingido. Faça upgrade para Premium.' : 'Acesso restrito. Faça login para usar o Oráculo de IA.'
        }),
        { status: quota.userId ? 429 : 401, headers: { ...cors, 'Content-Type': 'application/json' } },
      );
    }
  } catch (err) {
    console.error('Quota check error:', err);
    return new Response(
      JSON.stringify({ error: 'unauthorized', message: 'Erro na autenticação de cota.' }),
      { status: 401, headers: { ...cors, 'Content-Type': 'application/json' } },
    );
  }

  const contextParts: string[] = [];
  if (questionText) contextParts.push(`**Questão:** ${questionText}`);
  if (options?.length) {
    contextParts.push(
      `**Alternativas:**\n${options.map((o, i) => `${String.fromCharCode(65 + i)}) ${o}`).join('\n')}`,
    );
  }

  if (correctOption) contextParts.push(`**Resposta correta:** ${correctOption}`);
  if (explanation)   contextParts.push(`**Explicação oficial:** ${explanation}`);

  const contextBlock = contextParts.length
    ? `Contexto da questão:\n${contextParts.join('\n\n')}\n\n---\n\n`
    : '';

  const messages: { role: string; content: string }[] = [];

  if (history.length === 0) {
    messages.push({ role: 'user', content: `${contextBlock}Dúvida do aluno: ${uq}` });
  } else {
    const firstMsg = history[0];
    if (!firstMsg.content.startsWith('Contexto da questão:')) {
      messages.push({ role: firstMsg.role, content: `${contextBlock}${firstMsg.content}` });
      messages.push(...history.slice(1));
    } else {
      messages.push(...history);
    }
    messages.push({ role: 'user', content: uq });
  }

  try {
    const response = await fetch(ANTHROPIC_API, {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 600,
        system: SYSTEM_PROMPT,
        messages,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Anthropic API error:', response.status, errText);
      await quota.devolver?.();
      return new Response(JSON.stringify({ error: 'AI service unavailable' }), {
        status: 502,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const data = await response.json();
    const reply = data.content?.[0]?.text ?? '';

    return new Response(JSON.stringify({ reply }), {
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Mentor function error:', err);
    await quota.devolver?.();
    return new Response(JSON.stringify({ error: 'Internal error' }), {
      status: 500,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
