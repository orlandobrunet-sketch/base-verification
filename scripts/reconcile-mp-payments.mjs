// Comparação manual de recibos, sem mutações. Instruções em docs/conciliacao-mp.md.
import { createHash } from 'node:crypto';

class ReconciliationError extends Error {}

const reference = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}):(monthly|lifetime)$/i;
const paymentRef = id => createHash('sha256').update(id).digest('hex').slice(0, 16);

function discrepancy(payment, receipts) {
  const { id, owner, plan, status } = payment;
  const grant = receipts.get(id);
  const reversal = receipts.get(id + ':estorno');
  if ((grant && grant.user_id !== owner) || (reversal && reversal.user_id !== owner)) return 'owner_mismatch';
  if ((grant && grant.plan !== plan) || (reversal && reversal.plan !== 'refund')) return 'plan_mismatch';
  if (status === 'approved') {
    if (reversal) return 'approval_after_reversal';
    if (!grant) return 'approval_missing';
  } else if (!reversal) return 'reversal_missing';
  // Um estorno pode preceder a aprovação. Só o marcador já impede a concessão.
}

export async function reconcile({ start, end, env, request }) {
  const from = Date.parse(start);
  const to = Date.parse(end);
  const now = Date.now();
  if (!(from < to && to <= now && from >= now - 365 * 86_400_000) ||
      new Date(from).toISOString() !== start || new Date(to).toISOString() !== end) {
    throw new ReconciliationError('Informe início e fim em UTC (AAAA-MM-DDTHH:mm:ss.sssZ), dentro dos últimos 365 dias.');
  }
  const { MP_ACCESS_TOKEN: token, SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: key } = env;
  if (!token || !key || !/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(base)) {
    throw new ReconciliationError('Confira as variáveis de ambiente do Mercado Pago e do Supabase.');
  }

  async function read(source, url, headers) {
    // Nunca propague corpo, URL, token nem mensagem de erro de terceiros.
    const response = await request(url, {
      method: 'GET', redirect: 'error', signal: AbortSignal.timeout(15000), headers,
    }).catch(() => { throw new ReconciliationError(source + ' indisponível.'); });
    if (!response.ok) throw new ReconciliationError(source + ' HTTP ' + response.status);
    const data = await response.json().catch(() => { throw new ReconciliationError(source + ' retornou JSON inválido.'); });
    return { data, headers: response.headers };
  }

  const alerts = [];
  const seen = new Set();
  let total, offset = 0, checked = 0;
  do {
    const url = new URL('https://api.mercadopago.com/v1/payments/search');
    url.search = new URLSearchParams({
      range: 'date_last_updated', begin_date: start, end_date: end,
      sort: 'id', criteria: 'asc', limit: '50', offset: String(offset),
    });
    const { data } = await read('Mercado Pago', url, { Authorization: 'Bearer ' + token });
    const { paging, results } = data ?? {};
    total ??= paging?.total;
    if (!Number.isSafeInteger(total) || total < 0 || total > 10000 ||
        paging?.total !== total || paging.offset !== offset || !Array.isArray(results) ||
        results.length > 50 || (!results.length && offset < total) || offset + results.length > total) {
      throw new ReconciliationError('Busca incompleta ou instável. Repita a consulta em intervalos menores.');
    }
    offset += results.length;
    const payments = [];
    for (const item of results) {
      const id = String(item?.id);
      if (!(Number.isSafeInteger(item?.id) || typeof item?.id === 'string') || !/^\d{1,32}$/.test(id) ||
          seen.has(id) || typeof item.status !== 'string' || !item.status) {
        throw new ReconciliationError('Pagamento inválido ou duplicado na busca. Repita a consulta.');
      }
      seen.add(id);
      if (!['approved', 'refunded', 'charged_back'].includes(item.status)) continue;
      const match = typeof item.external_reference === 'string' && reference.exec(item.external_reference);
      if (!match) {
        alerts.push({ paymentRef: paymentRef(id), reason: 'invalid_reference' });
        continue;
      }
      payments.push({ id, owner: match[1].toLowerCase(), plan: match[2], status: item.status });
    }
    if (!payments.length) continue;
    const ids = new Set(payments.flatMap(({ id }) => [id, id + ':estorno']));
    const db = new URL('/rest/v1/processed_payments', base);
    db.searchParams.set('select', 'payment_id,user_id,plan');
    db.searchParams.set('payment_id', 'in.(' + [...ids].join(',') + ')');
    const { data: rows, headers } = await read('Supabase', db, {
      apikey: key, Authorization: 'Bearer ' + key, Prefer: 'count=exact',
    });
    const count = headers.get('content-range')?.split('/')[1];
    if (!Array.isArray(rows) || String(rows.length) !== count) {
      throw new ReconciliationError('Leitura incompleta de recibos.');
    }
    const receipts = new Map();
    for (const row of rows) {
      if (!ids.has(row?.payment_id) || receipts.has(row.payment_id)) throw new ReconciliationError('Recibo inválido ou duplicado.');
      receipts.set(row.payment_id, row);
    }
    for (const payment of payments) {
      const reason = discrepancy(payment, receipts);
      if (reason) alerts.push({ paymentRef: paymentRef(payment.id), reason });
      checked++;
    }
  } while (offset < total);
  return { start, end, total, checked, alerts };
}

if (import.meta.main) {
  try {
    const [start, end] = process.argv.slice(2);
    const report = await reconcile({ start, end, env: process.env, request: fetch });
    console.log(JSON.stringify(report));
    if (report.alerts.length) process.exitCode = 2;
  } catch (error) {
    console.error('Conciliação incompleta.', error instanceof ReconciliationError ? error.message : 'Falha inesperada.');
    process.exitCode = 1;
  }
}
