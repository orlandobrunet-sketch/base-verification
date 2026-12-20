/**
 * Endurecimento das Edge Functions (dez/2026). Supabase, Anthropic, Web3Forms
 * e Mercado Pago são simulados trocando o fetch global; nada sai da máquina.
 * Rodar: npx deno test -A supabase/functions/_testes/
 *
 * Antes da correção:
 * - ai-mentor aceitava `correctOption` de qualquer tamanho/tipo e histórico
 *   começando pelo Oráculo (a Anthropic respondia 400);
 * - contas anônimas do Supabase ganhavam cota de IA;
 * - send-flag/send-contact não tinham limite de envios;
 * - create-mp-preference aceitava GET (500), conta sem e-mail e gerava uma
 *   chave de idempotência nova a cada clique.
 */
import { assert, assertEquals, assertNotEquals } from 'jsr:@std/assert@1';

type Chamada = { metodo: string; url: string; corpo: string; headers: Headers };
type Opcoes = { perfil?: Record<string, unknown> | null; usuario?: Record<string, unknown>; limite?: unknown; limiteStatus?: number };

async function montar(funcao: string, opcoes: Opcoes = {}) {
  const chamadas: Chamada[] = [];
  Deno.env.set('ANTHROPIC_API_KEY', 'teste');
  Deno.env.set('WEB3FORMS_KEY', 'teste');
  Deno.env.set('MP_ACCESS_TOKEN', 'teste');
  Deno.env.set('SUPABASE_URL', 'https://supabase.teste');
  Deno.env.set('SUPABASE_ANON_KEY', 'anon-teste');
  Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'service-teste');
  const usuario = opcoes.usuario ?? { id: 'u1', email: 'aluno@teste.dev', app_metadata: {}, aud: 'authenticated' };

  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(entrada, init);
    const url = req.url;
    const externo = ['https://supabase.teste', 'https://api.anthropic.com', 'https://api.web3forms.com', 'https://api.mercadopago.com'];
    if (!externo.some(base => url.startsWith(base))) return fetchOriginal(entrada, init);
    chamadas.push({ metodo: req.method, url, corpo: await req.clone().text(), headers: req.headers });
    const json = (dado: unknown, status = 200) =>
      new Response(JSON.stringify(dado), { status, headers: { 'Content-Type': 'application/json' } });
    if (funcao.startsWith('ai-') && url.includes('/rest/v1/profiles')) {
      return json({ is_premium: false, premium_expires_at: null });
    }
    if (url.includes('/auth/v1/user')) return json(usuario);
    if (funcao === 'create-mp-preference' && url.includes('/rest/v1/profiles?')) {
      return json(opcoes.perfil === null ? [] : [opcoes.perfil ?? { is_premium: false, premium_plan: null, premium_expires_at: null }]);
    }
    if (url.includes('/rest/v1/rpc/reserve_ai_usage')) return json('f0182140-d498-4f28-b699-f4236039b33a');
    if (url.includes('/rest/v1/rpc/consume_edge_rate_limit')) return json(opcoes.limite ?? true, opcoes.limiteStatus ?? 200);
    if (url.startsWith('https://api.anthropic.com')) return json({ content: [{ text: 'ok' }] });
    if (url.startsWith('https://api.web3forms.com')) return json({ success: true });
    if (url.startsWith('https://api.mercadopago.com')) return json({ id: 'pref-1', init_point: 'https://mp.teste/checkout' });
    return json({}, 404);
  };

  let handler: ((r: Request) => Promise<Response>) | null = null;
  const serveOriginal = Deno.serve;
  // deno-lint-ignore no-explicit-any
  (Deno as any).serve = (h: (r: Request) => Promise<Response>) => { handler = h; return {}; };
  await import(`../${funcao}/index.ts?instancia=${crypto.randomUUID()}`);
  // deno-lint-ignore no-explicit-any
  (Deno as any).serve = serveOriginal;

  const pedir = (corpo: unknown, init: RequestInit = {}) => handler!(new Request('https://funcao.teste', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer token-do-usuario', 'Content-Type': 'application/json',
      Origin: 'https://nefroquest.com', 'x-forwarded-for': '203.0.113.7, 10.0.0.1',
    },
    body: init.method === 'GET' ? undefined : (typeof corpo === 'string' ? corpo : JSON.stringify(corpo)),
    ...init,
  }));
  const restaurar = () => { globalThis.fetch = fetchOriginal; };
  const para = (prefixo: string) => chamadas.filter(c => c.url.startsWith(prefixo) || c.url.includes(prefixo));
  return { pedir, restaurar, para };
}

const PERGUNTA = { userQuestion: 'Por que a C?', questionText: 'Enunciado', options: ['a', 'b', 'c'] };

Deno.test('ai-mentor: correctOption longo ou de outro tipo é recusado sem gastar cota', async () => {
  const t = await montar('ai-mentor');
  try {
    for (const correctOption of ['x'.repeat(301), 42, { texto: 'c' }]) {
      const r = await t.pedir({ ...PERGUNTA, correctOption });
      assertEquals(r.status, 400, `correctOption ${typeof correctOption}`);
    }
    assertEquals(t.para('reserve_ai_usage').length, 0);
    assertEquals(t.para('https://api.anthropic.com').length, 0);
    const ok = await t.pedir({ ...PERGUNTA, correctOption: 'C) Hipercalemia' });
    assertEquals(ok.status, 200);
  } finally { t.restaurar(); }
});

Deno.test('ai-mentor: histórico precisa alternar começando pelo aluno', async () => {
  const t = await montar('ai-mentor');
  try {
    const ruins = [
      [{ role: 'assistant', content: 'oi' }, { role: 'user', content: 'oi' }],
      [{ role: 'user', content: 'a' }, { role: 'user', content: 'b' }],
      [{ role: 'user', content: 'a' }],
      [null],
    ];
    for (const history of ruins) assertEquals((await t.pedir({ ...PERGUNTA, history })).status, 400);
    assertEquals(t.para('https://api.anthropic.com').length, 0);
    const history = Array.from({ length: 20 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i}` }));
    assertEquals((await t.pedir({ ...PERGUNTA, history })).status, 200);
    const enviado = JSON.parse(t.para('https://api.anthropic.com')[0].corpo);
    assertEquals(enviado.messages.length, 21);
    assertEquals(enviado.messages[0].role, 'user');
    assertEquals(enviado.messages.at(-1), { role: 'user', content: 'Por que a C?' });
  } finally { t.restaurar(); }
});

for (const funcao of ['ai-mentor', 'ai-diagnosis']) {
  Deno.test(`${funcao}: conta anônima do Supabase não ganha cota`, async () => {
    const t = await montar(funcao, { usuario: { id: 'anon-1', is_anonymous: true, app_metadata: {}, aud: 'authenticated' } });
    try {
      const corpo = funcao === 'ai-mentor' ? PERGUNTA : { axes: [{ name: 'DRC', correct: 3, wrong: 2 }], totalCorrect: 3, totalWrong: 2, accuracy: 60 };
      const r = await t.pedir(corpo);
      assertNotEquals(r.status, 200);
      assertEquals(t.para('reserve_ai_usage').length, 0);
      assertEquals(t.para('https://api.anthropic.com').length, 0);
    } finally { t.restaurar(); }
  });
}

const FORMULARIOS = {
  'send-flag': { subject: 'Erro na questão 12', message: 'Gabarito trocado' },
  'send-contact': { name: 'Ana', email: 'ana@teste.dev', message: 'Sugestão' },
} as const;

for (const funcao of ['send-flag', 'send-contact'] as const) {
  Deno.test(`${funcao}: acima do limite responde 429 e não chama o Web3Forms`, async () => {
    const t = await montar(funcao, { limite: false });
    try {
      const r = await t.pedir(FORMULARIOS[funcao]);
      assertEquals(r.status, 429);
      assertEquals(t.para('https://api.web3forms.com').length, 0);
    } finally { t.restaurar(); }
  });

  Deno.test(`${funcao}: dentro do limite envia; o IP não vai em claro`, async () => {
    const t = await montar(funcao);
    try {
      const r = await t.pedir(FORMULARIOS[funcao]);
      assertEquals(r.status, 200);
      assertEquals(t.para('https://api.web3forms.com').length, 1);
      const rpc = t.para('consume_edge_rate_limit');
      assertEquals(rpc.length, 3, 'limite por endereço, teto global e alerta');
      const [porIp, global, alerta] = rpc.map(c => JSON.parse(c.corpo));
      assertEquals(alerta.p_bucket, `${funcao}:global-alert`);
      assertEquals(global.p_limit, alerta.p_limit * 10);
      assert(!rpc[0].corpo.includes('203.0.113.7') && !rpc[0].corpo.includes('10.0.0.1'), 'o IP não pode ir em claro para o banco');
      assert(porIp.p_bucket.startsWith(`${funcao}:`));
      assertEquals(global.p_bucket, `${funcao}:global`);
      assert(global.p_limit > porIp.p_limit);
      assertEquals(rpc[0].headers.get('Authorization'), 'Bearer service-teste');
    } finally { t.restaurar(); }
  });

  Deno.test(`${funcao}: trocar o x-forwarded-for do cliente não muda a conta`, async () => {
    const t = await montar(funcao);
    try {
      const bucket = async (headers: Record<string, string>) => {
        const antes = t.para('consume_edge_rate_limit').length;
        await t.pedir(FORMULARIOS[funcao], { headers: { 'Content-Type': 'application/json', ...headers } });
        return JSON.parse(t.para('consume_edge_rate_limit')[antes].corpo).p_bucket;
      };
      // A borda acrescenta o IP real no fim; o começo é o que o cliente mandou.
      const a = await bucket({ 'x-forwarded-for': '1.1.1.1, 198.51.100.9' });
      const b = await bucket({ 'x-forwarded-for': '2.2.2.2, 198.51.100.9' });
      assertEquals(a, b);
      const c = await bucket({ 'cf-connecting-ip': '198.51.100.9', 'x-forwarded-for': '3.3.3.3' });
      const d = await bucket({ 'cf-connecting-ip': '198.51.100.9', 'x-forwarded-for': '4.4.4.4' });
      assertEquals(c, d);
      assertNotEquals(a, await bucket({ 'x-forwarded-for': '198.51.100.10' }));
      // IPv6: endereços do mesmo /64 contam juntos; outro /64 conta à parte.
      const v6a = await bucket({ 'cf-connecting-ip': '2001:db8:1:2::1' });
      const v6b = await bucket({ 'cf-connecting-ip': '2001:0db8:0001:0002:ffff:aaaa:bbbb:cccc' });
      assertEquals(v6a, v6b);
      assertNotEquals(v6a, await bucket({ 'cf-connecting-ip': '2001:db8:1:3::1' }));
    } finally { t.restaurar(); }
  });

  for (const [estouro, status] of [[2, 200], [1, 429]] as const) {
    Deno.test(`${funcao}: total da função ${estouro === 2 ? 'acima do alerta passa' : 'acima de 10x bloqueia'}`, async () => {
      const t = await montar(funcao);
      const fetchMontado = globalThis.fetch;
      let n = 0;
      globalThis.fetch = (entrada: RequestInfo | URL, init?: RequestInit) => {
        if (String(entrada instanceof Request ? entrada.url : entrada).includes('consume_edge_rate_limit') && n++ === estouro) {
          return Promise.resolve(new Response('false', { headers: { 'Content-Type': 'application/json' } }));
        }
        return fetchMontado(entrada, init);
      };
      try {
        assertEquals((await t.pedir(FORMULARIOS[funcao])).status, status);
        assertEquals(t.para('https://api.web3forms.com').length, status === 200 ? 1 : 0);
      } finally { globalThis.fetch = fetchMontado; t.restaurar(); }
    });
  }

  Deno.test(`${funcao}: falha do contador não bloqueia quem usa`, async () => {
    const t = await montar(funcao, { limiteStatus: 500, limite: { message: 'fora' } });
    try {
      assertEquals((await t.pedir(FORMULARIOS[funcao])).status, 200);
      assertEquals(t.para('https://api.web3forms.com').length, 1);
    } finally { t.restaurar(); }
  });
}

Deno.test('create-mp-preference: método diferente de POST é 405, sem chamar o Mercado Pago', async () => {
  const t = await montar('create-mp-preference');
  try {
    const r = await t.pedir(null, { method: 'GET' });
    assertEquals(r.status, 405);
    assertEquals(t.para('https://api.mercadopago.com').length, 0);
  } finally { t.restaurar(); }
});

Deno.test('create-mp-preference: conta anônima ou sem e-mail não cria preferência', async () => {
  for (const usuario of [
    { id: 'a1', is_anonymous: true, app_metadata: {}, aud: 'authenticated' },
    { id: 'a2', email: '', app_metadata: {}, aud: 'authenticated' },
  ]) {
    const t = await montar('create-mp-preference', { usuario });
    try {
      assertEquals((await t.pedir({ plan: 'monthly' })).status, 403);
      assertEquals(t.para('https://api.mercadopago.com').length, 0);
    } finally { t.restaurar(); }
  }
});

Deno.test('create-mp-preference: protege vitalícios e perfis antigos, sem impedir a renovação mensal', async () => {
  const futuro = new Date(Date.now() + 86_400_000).toISOString();
  for (const [perfil, status] of [
    [null, 503],
    [{ is_premium: true, premium_plan: 'lifetime', premium_expires_at: null }, 409],
    [{ is_premium: true, premium_plan: null, premium_expires_at: null }, 409],
    [{ is_premium: true, premium_plan: 'lifetime', premium_expires_at: futuro }, 409],
    [{ is_premium: false, premium_plan: 'lifetime', premium_expires_at: null }, 200],
    [{ is_premium: true, premium_plan: 'monthly', premium_expires_at: futuro }, 200],
  ] as const) {
    const t = await montar('create-mp-preference', { perfil });
    try {
      for (const plan of ['monthly', 'lifetime']) assertEquals((await t.pedir({ plan })).status, status);
      assertEquals(t.para('https://api.mercadopago.com').length, status === 200 ? 2 : 0);
    } finally { t.restaurar(); }
  }
});

Deno.test('create-mp-preference: JSON quebrado e plano herdado do protótipo são 400', async () => {
  const t = await montar('create-mp-preference');
  try {
    assertEquals((await t.pedir('{ quebrado')).status, 400);
    assertEquals((await t.pedir({ plan: 'toString' })).status, 400);
    assertEquals(t.para('https://api.mercadopago.com').length, 0);
  } finally { t.restaurar(); }
});

Deno.test('create-mp-preference: clique duplo usa a mesma chave de idempotência', async () => {
  const t = await montar('create-mp-preference');
  const agoraOriginal = Date.now;
  try {
    let agora = Date.UTC(2026, 11, 11, 12, 0, 5);
    Date.now = () => agora;
    assertEquals((await t.pedir({ plan: 'lifetime' })).status, 200);
    agora += 700; // segundo clique, 0,7 s depois, no mesmo minuto
    assertEquals((await t.pedir({ plan: 'lifetime' })).status, 200);
    agora += 120_000; // nova tentativa minutos depois gera outra preferência
    assertEquals((await t.pedir({ plan: 'lifetime' })).status, 200);
    const chaves = t.para('https://api.mercadopago.com').map(c => c.headers.get('X-Idempotency-Key'));
    assertEquals(chaves.length, 3);
    assertEquals(chaves[0], chaves[1]);
    assertNotEquals(chaves[1], chaves[2]);
    assert(chaves[0]!.startsWith('u1-lifetime-'));
  } finally { Date.now = agoraOriginal; t.restaurar(); }
});

// supabase-js (functions.invoke) envia apikey e x-client-info: se a resposta ao
// preflight não liberar esses cabeçalhos, o navegador descarta a chamada antes
// de ela chegar à função — foi o que deixou o painel de campanha (send-push) mudo.
for (const funcao of ['send-push', 'ai-mentor', 'ai-diagnosis', 'send-flag', 'send-contact', 'create-mp-preference']) {
  Deno.test(`${funcao}: preflight libera os cabeçalhos que o supabase-js envia`, async () => {
    const t = await montar(funcao);
    try {
      const r = await t.pedir(null, {
        method: 'OPTIONS',
        headers: { Origin: 'https://nefroquest.com', 'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'authorization, x-client-info, apikey, content-type' },
      });
      await r.body?.cancel();
      const liberados = (r.headers.get('Access-Control-Allow-Headers') ?? '').toLowerCase().split(/\s*,\s*/);
      for (const h of ['authorization', 'x-client-info', 'apikey', 'content-type']) assert(liberados.includes(h), `${funcao} não libera ${h}`);
    } finally { t.restaurar(); }
  });
}
