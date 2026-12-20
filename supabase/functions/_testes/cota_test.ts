/**
 * Contrato de cota do Oráculo e do diagnóstico. A API Supabase e a IA são
 * simuladas. Rodar com deno test --allow-read=supabase/functions --allow-env
 * --deny-net supabase/functions/_testes/cota_test.ts
 */
import { assert, assertEquals } from 'jsr:@std/assert@1';

type Funcao = 'ai-mentor' | 'ai-diagnosis';
type Chamada = { metodo: string; url: string; corpo: string };
type Opcoes = {
  usuario?: Record<string, unknown>;
  perfil?: Record<string, unknown>;
  lista?: string;
  teto?: string;
  proxima?: number;
  pendente?: boolean;
  invalida?: unknown;
  cancelar?: 'antes' | 'reserva' | 'enviada';
  erro?: 'auth' | 'perfil' | 'lista' | 'cota' | 'estorno';
  ia?: 'indisponivel' | 'tempo' | 'corpo-lento' | 'vazia' | 'json-invalido';
};

const ALUNO = {
  id: 'u1', email: 'aluno@teste.dev', email_confirmed_at: '2026-03-01T00:00:00Z',
  app_metadata: {}, aud: 'authenticated',
};
const MENSAL = { is_premium: true, premium_plan: 'monthly', premium_expires_at: '2099-01-01T00:00:00Z' };
const VITALICIO = { is_premium: true, premium_plan: 'lifetime', premium_expires_at: null };
const RECIBO = 'f0182140-d498-4f28-b699-f4236039b33a';
const VALIDO = {
  'ai-mentor': { userQuestion: 'Por que a resposta é a C?', questionText: 'Enunciado', options: ['a', 'b', 'c'] },
  'ai-diagnosis': { axes: [{ name: 'DRC', correct: 3, wrong: 2 }], totalCorrect: 3, totalWrong: 2, accuracy: 60 },
} as const;
const INVALIDO = {
  'ai-mentor': { userQuestion: '' },
  'ai-diagnosis': { axes: 'não é lista' },
} as const;

async function montar(funcao: Funcao, opcoes: Opcoes = {}) {
  const chamadas: Chamada[] = [];
  const teto = funcao === 'ai-mentor' ? 'AI_MENTOR_PREMIUM_DAILY_LIMIT' : 'AI_DIAGNOSIS_PREMIUM_DAILY_LIMIT';
  Deno.env.set('ANTHROPIC_API_KEY', 'teste');
  Deno.env.set('SUPABASE_URL', 'https://supabase.teste');
  Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'service-teste');
  if (opcoes.teto === undefined) Deno.env.delete(teto);
  else Deno.env.set(teto, opcoes.teto);

  const relogio = new AbortController();
  const cliente = new AbortController();
  const timeoutOriginal = AbortSignal.timeout;
  AbortSignal.timeout = (ms) => ms === 25_000 ? relogio.signal : timeoutOriginal(ms);
  const fetchOriginal = globalThis.fetch;
  globalThis.fetch = async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(entrada, init);
    const url = req.url;
    chamadas.push({ metodo: req.method, url, corpo: await req.clone().text() });
    const json = (dado: unknown, status = 200) =>
      new Response(JSON.stringify(dado), { status, headers: { 'Content-Type': 'application/json' } });
    const erro = () => json({ message: 'indisponível' }, 500);
    if (url.includes('/auth/v1/user')) return opcoes.erro === 'auth' ? erro() : json(opcoes.usuario ?? ALUNO);
    if (url.includes('/rest/v1/profiles')) {
      if (opcoes.cancelar === 'antes') cliente.abort();
      return opcoes.erro === 'perfil' ? erro() : json(opcoes.perfil ?? { is_premium: false, premium_expires_at: null });
    }
    if (url.includes('/rest/v1/access_whitelist')) {
      return opcoes.erro === 'lista' ? erro() : json(opcoes.lista ? [{ email: opcoes.lista }] : []);
    }
    if (url.includes('/rest/v1/rpc/reserve_ai_usage')) {
      if (opcoes.cancelar === 'reserva') cliente.abort();
      if (opcoes.erro === 'cota') return erro();
      if (opcoes.pendente) return json('pending');
      if ('invalida' in opcoes) return json(opcoes.invalida);
      const { p_limit } = await req.json();
      return json((opcoes.proxima ?? 1) > p_limit ? 'limit' : RECIBO);
    }
    if (url.includes('/rest/v1/rpc/release_ai_usage')) {
      req.signal.throwIfAborted();
      return opcoes.erro === 'estorno' ? erro() : json(true);
    }
    if (url.startsWith('https://api.anthropic.com')) {
      if (opcoes.cancelar === 'enviada') cliente.abort();
      if (opcoes.ia === 'indisponivel') return new Response('fora do ar', { status: 529 });
      if (opcoes.ia === 'vazia') return json({ content: [{ text: '  ' }] });
      if (opcoes.ia === 'json-invalido') return new Response('não é JSON');
      if (opcoes.ia === 'tempo' || opcoes.ia === 'corpo-lento') {
        const expirar = () => {
          relogio.abort(new DOMException('prazo esgotado', 'TimeoutError'));
          req.signal.throwIfAborted();
        };
        if (opcoes.ia === 'tempo') expirar();
        else return new Response(new ReadableStream({ pull(controller) {
          expirar();
          controller.close();
        } }));
      }
      return json({ content: [{ text: 'ok' }] });
    }
    throw new Error('Destino fora da simulação');
  };

  let handler: ((r: Request) => Promise<Response>) | null = null;
  const serveOriginal = Deno.serve;
  // deno-lint-ignore no-explicit-any
  (Deno as any).serve = (h: (r: Request) => Promise<Response>) => { handler = h; return {}; };
  try {
    await import(`../${funcao}/index.ts?instancia=${crypto.randomUUID()}`);
  } finally {
    // deno-lint-ignore no-explicit-any
    (Deno as any).serve = serveOriginal;
  }
  const pedir = (corpo: unknown = VALIDO[funcao]) => handler!(new Request('https://funcao.teste', {
    method: 'POST', signal: cliente.signal,
    headers: { Authorization: 'Bearer token-do-usuario', 'Content-Type': 'application/json', Origin: 'https://nefroquest.com' },
    body: typeof corpo === 'string' ? corpo : JSON.stringify(corpo),
  }));
  const restaurar = () => {
    globalThis.fetch = fetchOriginal;
    AbortSignal.timeout = timeoutOriginal;
    Deno.env.delete(teto);
  };
  const para = (trecho: string) => chamadas.filter(c => c.url.includes(trecho));
  const cotas = () => para('reserve_ai_usage');
  const devolucoes = () => para('release_ai_usage');
  const ia = () => para('https://api.anthropic.com');
  return { pedir, restaurar, para, cotas, devolucoes, ia };
}

for (const funcao of ['ai-mentor', 'ai-diagnosis'] as const) {
  const limite = funcao === 'ai-mentor' ? 5 : 3;
  const feature = funcao === 'ai-mentor' ? 'mentor' : 'diagnosis';
  Deno.test(`${funcao}: pedido inválido não gasta crédito`, async () => {
    const t = await montar(funcao);
    try {
      for (const invalido of [INVALIDO[funcao], '{ json quebrado']) {
        assertEquals((await t.pedir(invalido)).status, 400);
      }
      assertEquals(t.cotas().length, 0);
      assertEquals(t.ia().length, 0);
    } finally { t.restaurar(); }
  });

  Deno.test(`${funcao}: cancelamento não permite reusar o crédito de uma resposta gerada`, async () => {
    for (const cancelar of ['antes', 'reserva', 'enviada'] as const) {
      const t = await montar(funcao, { cancelar });
      try {
        const r = await t.pedir();
        assertEquals(r.status, cancelar === 'enviada' ? 200 : 499);
        assertEquals(t.cotas().length, cancelar === 'antes' ? 0 : 1);
        assertEquals(t.devolucoes().length, cancelar === 'reserva' ? 1 : 0);
        assertEquals(t.ia().length, cancelar === 'enviada' ? 1 : 0);
      } finally { t.restaurar(); }
    }
  });

  Deno.test(`${funcao}: última resposta gratuita gasta um crédito da conta autenticada`, async () => {
    const t = await montar(funcao, { proxima: limite });
    try {
      const r = await t.pedir({ ...VALIDO[funcao], userId: 'outra-conta', p_limit: 100, p_receipt: 'forjado', quota_day: '1999-01-01' });
      assertEquals(r.status, 200);
      const dia = JSON.parse(t.cotas()[0].corpo).p_date;
      assert(/^\d{4}-\d{2}-\d{2}$/.test(dia) && dia !== '1999-01-01');
      assertEquals(await r.json(), { ...(funcao === 'ai-mentor' ? { reply: 'ok' } : { diagnosis: 'ok' }), quota_day: dia });
      assertEquals(t.cotas().length, 1);
      assertEquals(JSON.parse(t.cotas()[0].corpo).p_user_id, ALUNO.id);
      assertEquals(JSON.parse(t.cotas()[0].corpo).p_feature, feature);
      assertEquals(JSON.parse(t.cotas()[0].corpo).p_limit, limite);
      assertEquals(t.devolucoes().length, 0);
      assertEquals(t.ia().length, 1);
      const enviado = JSON.parse(t.ia()[0].corpo);
      assertEquals(enviado.model, 'claude-haiku-4-5-20251001');
      assertEquals(enviado.max_tokens, funcao === 'ai-mentor' ? 600 : 900);
    } finally { t.restaurar(); }
  });

  Deno.test(`${funcao}: apenas acessos verificados passam da cota gratuita e todos usam a RPC`, async () => {
    const concessoes: Opcoes[] = [
      { perfil: MENSAL },
      { perfil: VITALICIO },
      { perfil: { is_premium: true, premium_expires_at: null } },
      { usuario: { ...ALUNO, app_metadata: { is_admin: true } } },
      { lista: ALUNO.email },
    ];
    for (const acesso of concessoes) {
      const t = await montar(funcao, { ...acesso, proxima: limite + 1, teto: '12' });
      try {
        assertEquals((await t.pedir()).status, 200, JSON.stringify(acesso));
        assertEquals(t.ia().length, 1);
        assertEquals(t.cotas().length, 1);
        if (acesso.perfil || acesso.lista) {
          assertEquals(new URL(t.para('/profiles')[0].url).searchParams.get('id'), 'eq.u1');
        }
        if (acesso.lista) {
          assertEquals(new URL(t.para('/access_whitelist')[0].url).searchParams.get('email'), 'eq.' + ALUNO.email);
        } else assertEquals(t.para('/access_whitelist').length, 0);
      } finally { t.restaurar(); }
    }
  });

  Deno.test(`${funcao}: vencimento, estorno, flags antigas e e-mail alheio não ampliam acesso`, async () => {
    const negados: Opcoes[] = [
      { perfil: { ...MENSAL, premium_expires_at: '2000-01-01T00:00:00Z' } },
      { perfil: { ...VITALICIO, is_premium: false } },
      { usuario: { ...ALUNO, app_metadata: { premium: true }, user_metadata: { is_admin: true } } },
      { lista: 'outro@teste.dev' },
      { usuario: { ...ALUNO, email_confirmed_at: null }, lista: ALUNO.email },
    ];
    for (const acesso of negados) {
      const t = await montar(funcao, { ...acesso, proxima: limite + 1, teto: '12' });
      try {
        const r = await t.pedir({ ...VALIDO[funcao], premium: true, is_admin: true, email: 'outro@teste.dev' });
        assertEquals(r.status, 429);
        const body = await r.json();
        assertEquals(body.error, 'quota_exceeded');
        assertEquals(body.quota_day, JSON.parse(t.cotas()[0].corpo).p_date);
        assertEquals(t.devolucoes().length, 0);
        assertEquals(JSON.parse(t.cotas()[0].corpo).p_limit, limite);
        assertEquals(t.ia().length, 0);
      } finally { t.restaurar(); }
    }
  });

  Deno.test(`${funcao}: reserva recente não esgota o dia nem autoriza outra chamada`, async () => {
    for (const perfil of [undefined, MENSAL]) {
      const t = await montar(funcao, { perfil, pendente: true });
      try {
        const r = await t.pedir();
        assertEquals(r.status, 429);
        assertEquals(r.headers.get('Retry-After'), '30');
        assertEquals(r.headers.get('Access-Control-Expose-Headers'), 'Retry-After');
        const body = await r.json();
        assertEquals(body.error, 'ai_quota_pending');
        assertEquals(body.quota_day, JSON.parse(t.cotas()[0].corpo).p_date);
        assertEquals(t.cotas().length, 1);
        assertEquals(t.devolucoes().length, 0);
        assertEquals(t.ia().length, 0);
      } finally { t.restaurar(); }
    }
  });

  Deno.test(`${funcao}: Premium tem teto finito, sem convite para comprar quando atinge o limite`, async () => {
    for (const teto of ['12', undefined, '0', '-1', '2.5', 'Infinity', '101']) {
      const t = await montar(funcao, { perfil: MENSAL, teto, proxima: teto === '12' ? 13 : limite + 1 });
      try {
        const r = await t.pedir();
        assertEquals(r.status, 503);
        assert(Number(r.headers.get('Retry-After')) > 0);
        const body = await r.json();
        assertEquals(body.error, 'ai_safety_limit');
        assertEquals(body.quota_day, JSON.parse(t.cotas()[0].corpo).p_date);
        assertEquals(t.devolucoes().length, 0);
        assertEquals(JSON.parse(t.cotas()[0].corpo).p_limit, teto === '12' ? 12 : limite);
        assert(!JSON.stringify(body).includes('upgrade'));
        assertEquals(t.ia().length, 0);
      } finally { t.restaurar(); }
    }
  });

  Deno.test(`${funcao}: falha de consulta ou dado inconclusivo não simula cota gratuita esgotada`, async () => {
    const falhas: Opcoes[] = [
      { erro: 'auth' }, { erro: 'perfil' }, { erro: 'lista' }, { erro: 'cota' },
      { invalida: null }, { invalida: 1 }, { invalida: '1' }, { invalida: '' }, { invalida: true },
      { perfil: { is_premium: true } },
      { perfil: { ...MENSAL, premium_plan: 'desconhecido' } },
      { perfil: { ...MENSAL, premium_expires_at: 'invalido' } },
      { perfil: { ...MENSAL, premium_expires_at: null } },
    ];
    for (const falha of falhas) {
      const t = await montar(funcao, { ...falha, teto: '12' });
      try {
        const r = await t.pedir();
        assertEquals(r.status, 503, JSON.stringify(falha));
        assertEquals((await r.json()).error, 'quota_unavailable');
        assertEquals(t.ia().length, 0);
        assertEquals(t.devolucoes().length, 0);
      } finally { t.restaurar(); }
    }
  });

  for (const ia of ['indisponivel', 'tempo', 'corpo-lento', 'vazia', 'json-invalido'] as const) {
    Deno.test(`${funcao}: IA ${ia} tenta devolver uma vez, com o recibo da mesma conta, recurso e data`, async () => {
      const t = await montar(funcao, { ia, proxima: 2 });
      try {
        const r = await t.pedir();
        assertEquals(r.status, ['tempo', 'corpo-lento'].includes(ia) ? 504 : 502);
        assertEquals(t.cotas().length, 1);
        assertEquals(t.ia().length, 1);
        const dev = t.devolucoes();
        assertEquals(dev.length, 1);
        assertEquals(JSON.parse(dev[0].corpo), {
          p_user_id: ALUNO.id, p_feature: feature, p_receipt: RECIBO, p_date: JSON.parse(t.cotas()[0].corpo).p_date,
        });
      } finally { t.restaurar(); }
    });
  }

  Deno.test(`${funcao}: falha na devolução não repete a operação nem oculta timeout Premium`, async () => {
    const t = await montar(funcao, { perfil: MENSAL, teto: '12', proxima: 8, ia: 'tempo', erro: 'estorno' });
    try {
      assertEquals((await t.pedir()).status, 504);
      assertEquals(t.devolucoes().length, 1);
      assertEquals(JSON.parse(t.devolucoes()[0].corpo).p_receipt, RECIBO);
      assertEquals(t.ia().length, 1);
    } finally { t.restaurar(); }
  });
}
