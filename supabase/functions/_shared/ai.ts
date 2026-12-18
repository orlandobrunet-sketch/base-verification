/**
 * Regras comuns às duas funções de IA. Somente o usuário retornado por Auth
 * identifica o titular. Todos passam pelo contador atômico, inclusive admins.
 */
import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2.106.0';

const FEATURES = {
  mentor: { free: 5, env: 'AI_MENTOR_PREMIUM_DAILY_LIMIT', field: 'reply' },
  diagnosis: { free: 3, env: 'AI_DIAGNOSIS_PREMIUM_DAILY_LIMIT', field: 'diagnosis' },
} as const;
type Feature = keyof typeof FEATURES;

// Sem decisão de custo explícita, preserva a cota comum e não libera uso
// ilimitado por erro de configuração. Ver docs/ORACULO_PREMIUM.md.
function premiumLimit(feature: Feature): number {
  const { free, env } = FEATURES[feature];
  const value = Deno.env.get(env) ?? '';
  const limit = Number(value);
  return /^\d+$/.test(value) && limit >= free && limit <= 100 ? limit : free;
}

async function hasPremium(db: SupabaseClient, user: User): Promise<boolean> {
  if (user.app_metadata?.is_admin === true) return true;

  // O webhook atualiza profiles. Uma flag antiga em app_metadata.premium
  // não prova que a assinatura continua vigente depois de vencer ou estornar.
  const { data: profile, error } = await db.from('profiles')
    .select('is_premium,premium_plan,premium_expires_at').eq('id', user.id).single().retry(false);
  if (error || typeof profile?.is_premium !== 'boolean') throw new Error('profile');

  if (profile.is_premium) {
    const { premium_expires_at: expires, premium_plan: plan } = profile;
    if (plan != null && plan !== 'monthly' && plan !== 'lifetime') throw new Error('plan');
    // Perfis legados podem não ter plano. Só null explícito indica vitalício.
    if (expires === null && (plan == null || plan === 'lifetime')) return true;
    if (typeof expires !== 'string' || !Number.isFinite(Date.parse(expires))) throw new Error('expiry');
    if (Date.parse(expires) > Date.now()) return true;
  }

  if (!user.email || !user.email_confirmed_at) return false;
  const { data: entry, error: listError } = await db.from('access_whitelist')
    .select('email').eq('email', user.email).maybeSingle().retry(false);
  if (listError) throw new Error('whitelist');
  return entry?.email === user.email;
}

// Não repetir um estorno de resultado incerto. Uma reserva concorrente
// altera count e impede este PATCH de desfazer o consumo de outra consulta.
async function refund(db: SupabaseClient, userId: string, feature: Feature, date: string, count: number) {
  try {
    const { error } = await db.from('ai_usage').update({ count: count - 1 })
      .eq('user_id', userId).eq('feature', feature).eq('date', date).eq('count', count)
      .abortSignal(AbortSignal.timeout(3_000));
    if (error) throw error;
  } catch {
    console.error('AI quota refund failed', feature);
  }
}

type AIRequest = {
  feature: Feature;
  token: string;
  client: AbortSignal;
  cors: Record<string, string>;
  system: string;
  messages: { role: string; content: string }[];
  maxTokens: number;
};

export async function requestAI({ feature, token, client, cors, system, messages, maxTokens }: AIRequest): Promise<Response> {
  const headers = { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  const json = (body: object, status: number, extra = {}) =>
    new Response(JSON.stringify(body), { status, headers: { ...headers, ...extra } });
  const unavailable = () => json({ error: 'quota_unavailable', message: 'Não foi possível verificar o acesso agora.' }, 503);
  const cancelled = () => json({ error: 'request_cancelled' }, 499);
  const apiKey = Deno.env.get('ANTHROPIC_API_KEY');
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!apiKey || !url || !key) return unavailable();

  // Prazo único para autenticação, cota, cabeçalhos e corpo da IA. O cliente
  // tem 30 s. O estorno tem prazo próprio, mesmo com a consulta já expirada.
  const deadline = AbortSignal.timeout(25_000);
  let release: () => Promise<void>;
  try {
    const db = createClient(url, key, {
      global: { fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? deadline }) },
    });
    const { data: { user }, error } = await db.auth.getUser(token);
    if (error && ![400, 401, 403].includes(error.status ?? 0)) return unavailable();
    if (error || !user?.id || user.is_anonymous) return json({ error: 'unauthorized' }, 401);

    const premium = await hasPremium(db, user);
    const limit = premium ? premiumLimit(feature) : FEATURES[feature].free;
    const date = new Date().toISOString().slice(0, 10);
    if (client.aborted) return cancelled();
    deadline.throwIfAborted();
    const { data: count, error: rpcError } = await db.rpc('increment_ai_usage', {
      p_user_id: user.id, p_feature: feature, p_date: date,
    });
    if (rpcError || !Number.isSafeInteger(count) || count < 1) return unavailable();
    release = () => refund(db, user.id, feature, date, count);
    // Até o envio podemos cancelar sem custo. Após o envio, uma desconexão
    // não prova falha do provedor e não pode autorizar novas consultas grátis.
    if (client.aborted) {
      await release();
      return cancelled();
    }
    if (count > limit) {
      // A RPC incrementa inclusive na recusa. Não carregar tentativas negadas
      // para um plano ativado mais tarde no mesmo dia.
      await release();
      if (!premium) return json({ error: 'quota_exceeded', message: 'Limite diário atingido.' }, 429);
      // As telas atuais exibem uma oferta de compra para qualquer 429.
      const reset = Date.parse(date + 'T00:00:00Z') + 86_400_000;
      return json({ error: 'ai_safety_limit', message: 'Limite diário de segurança atingido.' }, 503, {
        'Retry-After': String(Math.max(1, Math.ceil((reset - Date.now()) / 1000))),
      });
    }
  } catch {
    return unavailable();
  }

  try {
    deadline.throwIfAborted();
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: deadline,
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ model: 'claude-haiku-4-5-20251001', max_tokens: maxTokens, system, messages }),
    });
    if (!response.ok) {
      console.error('Anthropic API error', feature, response.status);
      await response.body?.cancel();
      throw new Error('provider');
    }
    const data = await response.json();
    deadline.throwIfAborted();
    const text = data?.content?.[0]?.text;
    if (typeof text !== 'string' || !text.trim()) throw new Error('empty response');
    return json({ [FEATURES[feature].field]: text }, 200);
  } catch {
    const timedOut = deadline.aborted;
    await release();
    return timedOut ? json({ error: 'ai_timeout' }, 504) : json({ error: 'AI service unavailable' }, 502);
  }
}
