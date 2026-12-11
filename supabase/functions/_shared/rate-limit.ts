/**
 * Limite de envios por endereço de rede para as funções públicas.
 * O contador mora no banco (public.consume_edge_rate_limit); o IP entra só
 * como hash SHA-256 junto com o nome da função.
 *
 * Se o banco não responder, o pedido passa: um usuário legítimo não pode
 * ficar sem conseguir reportar um erro por falha do contador.
 */

// O primeiro valor do x-forwarded-for vem do cliente e pode ser inventado a
// cada pedido. Vale o endereço que a borda grava e sobrescreve (Cloudflare,
// na frente das Edge Functions) ou, na falta dele, o último da cadeia, que é
// o acrescentado pelo proxy mais próximo.
export function clientIp(req: Request): string {
  const edge = req.headers.get('cf-connecting-ip')?.trim();
  if (edge) return edge;
  const chain = (req.headers.get('x-forwarded-for') ?? '').split(',').map(v => v.trim()).filter(Boolean);
  return chain.at(-1) || req.headers.get('x-real-ip') || 'desconhecido';
}

async function bucketFor(feature: string, ip: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${feature}:${ip}`));
  const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  return `${feature}:${hex.slice(0, 40)}`;
}

async function consume(url: string, key: string, bucket: string, limit: number, windowSeconds: number, fetchImpl: typeof fetch): Promise<boolean> {
  try {
    const res = await fetchImpl(`${url}/rest/v1/rpc/consume_edge_rate_limit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` },
      body: JSON.stringify({ p_bucket: bucket, p_limit: limit, p_window_seconds: windowSeconds }),
    });
    if (!res.ok) { console.error('rate limit rpc', res.status); return true; }
    return (await res.json()) !== false;
  } catch (err) {
    console.error('rate limit rpc', err);
    return true;
  }
}

/**
 * Limite por endereço e, como segunda barreira, um teto global da função na
 * mesma janela (para quem consiga variar o endereço de origem).
 */
export async function withinRateLimit(
  req: Request,
  feature: string,
  limit: number,
  windowSeconds: number,
  globalLimit: number,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return true;
  if (!(await consume(url, key, await bucketFor(feature, clientIp(req)), limit, windowSeconds, fetchImpl))) return false;
  return consume(url, key, `${feature}:global`, globalLimit, windowSeconds, fetchImpl);
}
