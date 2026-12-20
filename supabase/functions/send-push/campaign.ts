import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.106.0';
import type { PushSubscriptionRow } from './webpush.ts';

type Device = PushSubscriptionRow & { id: string; user_id: string; last_seen_at: string };
type Deliver = (device: PushSubscriptionRow) => Promise<{ ok: boolean; status: number }>;

const PAGE = 100;
const CONCURRENCY = 12;

export async function dispatchCampaign(client: SupabaseClient, userId: string | undefined, deliver: Deliver) {
  const started = new Date().toISOString();
  const receipt = {
    sent: 0,
    failed: 0,
    stale_removed: 0,
    statuses: {} as Record<string, number>,
  };
  let cursor = '';
  // O servidor pode devolver menos linhas que o limite pedido. Só uma
  // página vazia encerra o percurso. Remoções não deslocam o cursor.
  while (true) {
    let query = client.from('push_subscriptions')
      .select('id,user_id,last_seen_at,endpoint,p256dh,auth_key')
      .lte('created_at', started).order('id').limit(PAGE);
    if (userId !== undefined) query = query.eq('user_id', userId);
    if (cursor) query = query.gt('id', cursor);
    const { data, error } = await query;
    if (error || !Array.isArray(data)) return { ...receipt, error: 'subscription_read_failed' };
    if (data.length === 0) return receipt;

    const page: Device[] = data;
    for (const device of page) {
      // Recuse uma página repetida antes de disparar qualquer envio dela.
      if (!device.id || device.id <= cursor || (userId !== undefined && device.user_id !== userId)) {
        return { ...receipt, error: 'unexpected_subscription_page' };
      }
      cursor = device.id;
    }
    for (let start = 0; start < page.length; start += CONCURRENCY) {
      await Promise.all(
        page.slice(start, start + CONCURRENCY).map(async (device) => {
          let result;
          try {
            result = await deliver(device);
          } catch {
            receipt.failed++;
            receipt.statuses.erro = (receipt.statuses.erro ?? 0) + 1;
            return;
          }
          const status = result.status;
          receipt.statuses[status] = (receipt.statuses[status] ?? 0) + 1;
          if (result.ok) {
            receipt.sent++;
            return;
          }
          receipt.failed++;
          if (status !== 404 && status !== 410) return;

          // O navegador pode ter renovado esta inscrição durante a entrega.
          // A limpeza nunca transforma uma falha individual em novo disparo.
          try {
            const removed = await client.from('push_subscriptions').delete()
              .eq('id', device.id).eq('user_id', device.user_id)
              .eq('last_seen_at', device.last_seen_at).select('id');
            if (!removed.error && removed.data?.[0]?.id === device.id) receipt.stale_removed++;
          } catch { /* limpeza não confirmada */ }
        }),
      );
    }
  }
}
