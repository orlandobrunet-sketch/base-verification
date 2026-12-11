/**
 * Limite de envios por endereço de rede para as funções públicas.
 * O contador mora no banco (public.consume_edge_rate_limit); o IP entra só
 * como hash SHA-256 junto com o nome da função.
 *
 * Se o banco não responder, o pedido passa: um usuário legítimo não pode
 * ficar sem conseguir reportar um erro por falha do contador.
 */

export function clientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for') ?? '';
  return forwarded.split(',')[0].trim() || req.headers.get('x-real-ip') || 'desconhecido';
}

async function bucketFor(feature: string, ip: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${feature}:${ip}`));
  const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  return `${feature}:${hex.slice(0, 40)}`;
}

export async function withinRateLimit(
  req: Request,
  feature: string,
  limit: number,
  windowSeconds: number,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return true;
  try {
    const res = await fetchImpl(`${url}/rest/v1/rpc/consume_edge_rate_limit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify({ p_bucket: await bucketFor(feature, clientIp(req)), p_limit: limit, p_window_seconds: windowSeconds }),
    });
    if (!res.ok) { console.error('rate limit rpc', res.status); return true; }
    return (await res.json()) !== false;
  } catch (err) {
    console.error('rate limit rpc', err);
    return true;
  }
}
