import { assert, assertEquals } from 'jsr:@std/assert@1';
import { createClient } from 'npm:@supabase/supabase-js@2.106.0';
import { dispatchCampaign } from '../send-push/campaign.ts';

function fixture(count: number, cap: number, mode?: 'repeat' | 'fail') {
  const devices = Array.from({ length: count }, (_, i) => ({
    id: String(i + 1).padStart(5, '0'),
    endpoint: 'https://test.invalid/' + i,
    user_id: i % 2 === 0 ? 'a' : 'b',
    last_seen_at: '2020-01-01T00:00:00Z',
    created_at: '2020-01-01T00:00:00Z',
    p256dh: 'local',
    auth_key: 'local',
  }));
  const reads: URLSearchParams[] = [];
  const deletes: URLSearchParams[] = [];
  const client = createClient('https://mock.invalid', 'fixture', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const request = new Request(input, init);
        const url = new URL(request.url);
        if (url.origin !== 'https://mock.invalid' || url.pathname !== '/rest/v1/push_subscriptions') {
          throw new Error('unexpected request');
        }
        const q = url.searchParams;
        if (request.method === 'DELETE') {
          deletes.push(q);
          const i = devices.findIndex((d) =>
            'eq.' + d.id === q.get('id') &&
            'eq.' + d.user_id === q.get('user_id') && 'eq.' + d.last_seen_at === q.get('last_seen_at')
          );
          if (i < 0) return Response.json([]);
          if (devices[i].id === '00005') return Response.json({ message: 'fixture' }, { status: 400 });
          return Response.json([{ id: devices.splice(i, 1)[0].id }]);
        }
        reads.push(q);
        if (reads.length > count + 2 || (mode === 'fail' && reads.length > 1)) {
          return Response.json({ message: 'private fixture' }, { status: 400 });
        }
        const cursor = mode === 'repeat' ? '' : (q.get('id') ?? '').slice(3);
        const before = (q.get('created_at') ?? '').slice(4);
        const rows = devices.filter((d) =>
          d.id > cursor && d.created_at <= before &&
          (!q.has('user_id') || q.get('user_id') === 'eq.' + d.user_id)
        );
        return Response.json(rows.slice(0, Math.min(cap, Number(q.get('limit')))));
      },
    },
  });
  return { devices, reads, deletes, client };
}

Deno.test('campanha percorre mais de mil dispositivos mesmo quando o servidor reduz as páginas', async () => {
  const { client, reads, devices } = fixture(1007, 73);
  const expected = devices.map((d) => d.endpoint);
  const deliveries: string[] = [];
  let inFlight = 0, maximum = 0;
  const result = await dispatchCampaign(client, undefined, async (d) => {
    deliveries.push(d.endpoint);
    if (deliveries.length === 1) {
      devices.push({ ...devices[0], id: '99999', created_at: '2099-01-01T00:00:00Z' });
    }
    maximum = Math.max(maximum, ++inFlight);
    await Promise.resolve();
    inFlight--;
    return { ok: true, status: 201 };
  });
  assertEquals(deliveries, expected);
  assert(maximum > 1 && maximum <= 12);
  assertEquals(result, { sent: 1007, failed: 0, stale_removed: 0, statuses: { 201: 1007 } });
  assertEquals(reads.length, 15);
  assert(reads.every((q) => q.get('order') === 'id.asc' && q.get('limit') === '100'));
  assertEquals(new Set(reads.map((q) => q.get('created_at'))).size, 1);
});

Deno.test('envio individual mantém o destinatário e evita apagar inscrição renovada', async () => {
  const { client, reads, deletes, devices } = fixture(12, 2);
  const deliveries: string[] = [];
  const result = await dispatchCampaign(client, 'a', async (d) => {
    deliveries.push(d.endpoint);
    if (d.endpoint.endsWith('/0')) return { ok: false, status: 404 };
    if (d.endpoint.endsWith('/2')) {
      devices.find((row) => row.endpoint === d.endpoint)!.last_seen_at = '2026-03-01T00:00:00Z';
      return { ok: false, status: 410 };
    }
    if (d.endpoint.endsWith('/4')) return { ok: false, status: 410 };
    if (d.endpoint.endsWith('/6')) throw new Error('timeout');
    if (d.endpoint.endsWith('/8')) return { ok: false, status: 429 };
    return { ok: true, status: 201 };
  });
  assertEquals(deliveries, [0, 2, 4, 6, 8, 10].map((i) => 'https://test.invalid/' + i));
  assert(reads.every((q) => q.get('user_id') === 'eq.a'));
  assertEquals(deletes.length, 3);
  assertEquals(devices.length, 11);
  assert(devices.some((d) => d.id === '00003'));
  assertEquals(result, {
    sent: 1,
    failed: 5,
    stale_removed: 1,
    statuses: { 404: 1, 410: 2, 429: 1, erro: 1, 201: 1 },
  });
});

for (const mode of ['fail', 'repeat'] as const) {
  Deno.test('página com problema não repete disparos nem registra sucesso integral — ' + mode, async () => {
    const { client, reads } = fixture(5, 2, mode);
    let delivered = 0;
    const result = await dispatchCampaign(client, undefined, async () => {
      delivered++;
      return { ok: true, status: 201 };
    });
    assert('error' in result);
    assertEquals(result.sent, 2);
    assertEquals(delivered, 2);
    assertEquals(reads.length, 2);
    assert(!JSON.stringify(result).includes('private fixture'));
  });
}

Deno.test('lista vazia encerra a campanha sem enviar nada', async () => {
  const { client } = fixture(0, 10);
  const receipt = await dispatchCampaign(client, undefined, async () => {
    throw Error('unexpected');
  });
  assertEquals(receipt, { sent: 0, failed: 0, stale_removed: 0, statuses: {} });
});

Deno.test('send-push recusa destinatário vazio e devolve erro parcial sem dados pessoais', async () => {
  const config = {
    SUPABASE_URL: 'https://mock.invalid',
    SUPABASE_SERVICE_ROLE_KEY: 'mock-key',
    VAPID_PRIVATE_KEY: 'mock-private',
    VAPID_PUBLIC_KEY: 'mock-public',
  };
  const before = Object.keys(config).map((k) => [k, Deno.env.get(k)] as const);
  const originalFetch = globalThis.fetch;
  const originalServe = Deno.serve;
  let handle!: (request: Request) => Promise<Response>;
  const urls: URL[] = [];
  try {
    for (const [k, v] of Object.entries(config)) Deno.env.set(k, v);
    globalThis.fetch = async (input, init) => {
      const request = new Request(input, init);
      const url = new URL(request.url);
      urls.push(url);
      if (
        url.origin !== 'https://mock.invalid' || request.method !== 'GET' ||
        url.pathname !== '/rest/v1/push_subscriptions'
      ) throw new Error('unexpected request');
      if (urls.length === 1) {
        return Response.json([{ id: 'first', user_id: 'a', endpoint: 'https://test.invalid/one' }]);
      }
      return Response.json({ message: 'private fixture' }, { status: 400 });
    };
    Deno.serve = ((fn: typeof handle) => {
      handle = fn;
    }) as unknown as typeof Deno.serve;
    await import('../send-push/index.ts?test=' + crypto.randomUUID());
    const call = (userId?: string) =>
      handle(
        new Request('https://function.invalid', {
          method: 'POST',
          headers: { Authorization: 'Bearer mock-key' },
          body: JSON.stringify({ userId, title: 'Simulação', body: 'Teste' }),
        }),
      );
    for (const id of ['', '   ']) {
      const invalid = await call(id);
      assertEquals(invalid.status, 400);
      await invalid.body?.cancel();
    }
    assertEquals(urls.length, 0);
    const response = await call('a');
    assertEquals(response.status, 500);
    assertEquals(await response.json(), {
      error: 'subscription_read_failed',
      sent: 0,
      failed: 1,
      stale_removed: 0,
      statuses: { 0: 1 },
    });
    assertEquals(urls.length, 2);
    assert(urls.every((u) => u.searchParams.get('user_id') === 'eq.a'));
  } finally {
    globalThis.fetch = originalFetch;
    Deno.serve = originalServe;
    for (const [k, v] of before) {
      if (v === undefined) Deno.env.delete(k);
      else Deno.env.set(k, v);
    }
  }
});
