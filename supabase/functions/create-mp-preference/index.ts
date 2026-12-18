/**
 * Supabase Edge Function: create-mp-preference
 *
 * Cria uma preferência de pagamento no Mercado Pago e retorna a URL de checkout.
 *
 * Variáveis de ambiente necessárias (Supabase Dashboard → Project Settings → Edge Functions):
 *   MP_ACCESS_TOKEN   — Access Token de produção ou sandbox do Mercado Pago
 *   APP_URL           — URL base do app, ex: https://nefroquest.com
 *   MP_SANDBOX        — "true" para usar sandbox (init_point de teste)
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

const PRICES: Record<string, { title: string; amount: number }> = {
  monthly:  { title: 'NefroQuest — Plano Mensal',   amount: 14.90 },
  lifetime: { title: 'NefroQuest — Acesso Vitalício', amount: 199.00 },
};

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    // Verify JWT — only authenticated users can create preferences
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // A compra precisa de conta com e-mail: é ele que o Mercado Pago usa como pagador.
    if ((user as { is_anonymous?: boolean }).is_anonymous === true || !user.email) {
      return new Response(JSON.stringify({ error: 'Conta com e-mail necessária' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let body: { plan?: unknown };
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: 'JSON inválido' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const plan = typeof body?.plan === 'string' ? body.plan : '';

    if (!Object.hasOwn(PRICES, plan)) {
      return new Response(JSON.stringify({ error: 'Plano inválido' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Use a sessão validada e a mesma definição de acesso ativo da RPC.
    // Sem perfil confirmado não há como garantir a entrega da compra.
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('is_premium,premium_plan,premium_expires_at')
      .eq('id', user.id)
      .maybeSingle();
    if (profileError || !profile) {
      console.error(JSON.stringify({ event: 'mp_checkout_profile_unavailable', code: profileError?.code }));
      return new Response(JSON.stringify({ error: 'Não foi possível verificar o acesso. Tente novamente.' }), {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    // A RPC também preserva concessões antigas sem plano e sem vencimento.
    if (profile.is_premium === true && (profile.premium_expires_at === null ||
        (profile.premium_plan === 'lifetime' && Date.parse(profile.premium_expires_at) > Date.now()))) {
      return new Response(JSON.stringify({ error: 'Esta conta já tem acesso vitalício.' }), {
        status: 409,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const appUrl = Deno.env.get('APP_URL') ?? 'https://nefroquest.com';
    const mpToken = Deno.env.get('MP_ACCESS_TOKEN');

    if (!mpToken) {
      return new Response(JSON.stringify({ error: 'MP_ACCESS_TOKEN não configurado' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const isSandbox = Deno.env.get('MP_SANDBOX') === 'true';
    const webhookUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/mp-webhook`;

    const preference = {
      items: [
        {
          id: plan,
          title: PRICES[plan].title,
          description: 'Mais de 700 questões comentadas de Nefrologia, atualizadas constantemente.',
          quantity: 1,
          currency_id: 'BRL',
          unit_price: PRICES[plan].amount,
        },
      ],
      payer: {
        email: user.email,
      },
      back_urls: {
        success: `${appUrl}?payment=approved&plan=${plan}`,
        failure: `${appUrl}?payment=failed`,
        pending: `${appUrl}?payment=pending&plan=${plan}`,
      },
      auto_return: 'approved',
      external_reference: `${user.id}:${plan}`,
      notification_url: webhookUrl,
      statement_descriptor: 'NEFROQUEST',
    };

    const mpRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${mpToken}`,
        'Content-Type': 'application/json',
        // Mesma conta, mesmo plano, mesmo minuto: o clique duplo devolve a mesma preferência.
        'X-Idempotency-Key': `${user.id}-${plan}-${Math.floor(Date.now() / 60_000)}`,
      },
      body: JSON.stringify(preference),
    });

    if (!mpRes.ok) {
      console.error(JSON.stringify({ event: 'mp_checkout_failed', status: mpRes.status }));
      return new Response(JSON.stringify({ error: 'Erro ao criar preferência MP' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const mpData = await mpRes.json();
    const checkoutUrl = isSandbox ? mpData.sandbox_init_point : mpData.init_point;

    return new Response(JSON.stringify({ checkout_url: checkoutUrl, preference_id: mpData.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    console.error(JSON.stringify({ event: 'mp_checkout_internal_error' }));
    return new Response(JSON.stringify({ error: 'Erro interno' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
