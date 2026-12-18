/**
 * Supabase Edge Function: ai-mentor
 *
 * Recebe o contexto de uma questão e a dúvida do usuário,
 * retorna explicação personalizada gerada pelo Claude Haiku.
 * Para usuários autenticados, aplica cota diária server-side (5/dia free).
 *
 * Variáveis de ambiente necessárias:
 *   AI_MENTOR_PREMIUM_DAILY_LIMIT — teto Premium opcional (docs/ORACULO_PREMIUM.md)
 *   ANTHROPIC_API_KEY        — chave da API da Anthropic
 *   SUPABASE_URL             — URL do projeto (injetada automaticamente)
 *   SUPABASE_SERVICE_ROLE_KEY — service role key (injetada automaticamente)
 */

import { requestAI } from '../_shared/ai.ts';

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

  const authHeader = req.headers.get('Authorization') ?? '';
  const userToken  = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';

  // Sem token não há usuário; a cota (server-side) é conferida depois da validação.
  if (!userToken) {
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
    // Só os campos validados podem compor o pedido ao provedor.
    messages.push(...history.map(({ role, content }) => ({ role, content })));
    if (!messages[0].content.startsWith('Contexto da questão:')) {
      messages[0].content = contextBlock + messages[0].content;
    }
    messages.push({ role: 'user', content: uq });
  }

  return await requestAI({
    feature: 'mentor', token: userToken, client: req.signal, cors, system: SYSTEM_PROMPT,
    messages, maxTokens: 600,
  });
});
