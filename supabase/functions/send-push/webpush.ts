/**
 * Web Push sem dependências: assinatura VAPID (RFC 8292) e cifra do corpo
 * em aes128gcm (RFC 8188 + RFC 8291). Usa só WebCrypto, então roda no Deno
 * das Edge Functions e nos testes em Node.
 *
 * Chaves VAPID no formato do `web-push generate-vapid-keys`:
 *   pública  = ponto P-256 não comprimido (65 bytes) em base64url
 *   privada  = escalar d (32 bytes) em base64url
 * Também aceita a privada em PKCS8 (base64url), formato antigo.
 */

const enc = new TextEncoder();

export function base64UrlToBytes(value: string): Uint8Array {
  const base64 = value.trim().replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + (4 - base64.length % 4) % 4, '=');
  const binary = atob(padded);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) { out.set(p, offset); offset += p.length; }
  return out;
}

async function hmac(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data as BufferSource));
}

async function importVapidPrivateKey(publicB64: string, privateB64: string): Promise<CryptoKey> {
  const pub = base64UrlToBytes(publicB64);
  const priv = base64UrlToBytes(privateB64);
  if (priv.length === 32 && pub.length === 65 && pub[0] === 4) {
    const jwk = {
      kty: 'EC', crv: 'P-256', ext: false,
      d: bytesToBase64Url(priv),
      x: bytesToBase64Url(pub.slice(1, 33)),
      y: bytesToBase64Url(pub.slice(33, 65)),
    };
    return crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  }
  return crypto.subtle.importKey('pkcs8', priv as BufferSource, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
}

/** JWT ES256 para o cabeçalho `Authorization: vapid t=…,k=…`. */
export async function buildVapidToken(
  audience: string,
  subject: string,
  publicB64: string,
  privateB64: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<string> {
  const header = bytesToBase64Url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payload = bytesToBase64Url(enc.encode(JSON.stringify({ aud: audience, exp: nowSeconds + 12 * 3600, sub: subject })));
  const input = `${header}.${payload}`;
  const key = await importVapidPrivateKey(publicB64, privateB64);
  // WebCrypto devolve a assinatura ECDSA já no formato r||s (64 bytes) exigido pelo JWT.
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(input));
  return `${input}.${bytesToBase64Url(new Uint8Array(sig))}`;
}

/**
 * Cifra o corpo para uma inscrição (RFC 8291). `p256dh` e `auth` podem vir em
 * base64 comum ou base64url. Devolve o corpo pronto para `Content-Encoding: aes128gcm`.
 */
export async function encryptPayload(
  payload: Uint8Array,
  p256dh: string,
  auth: string,
  options: { salt?: Uint8Array; serverKeys?: CryptoKeyPair } = {},
): Promise<Uint8Array> {
  const uaPublic = base64UrlToBytes(p256dh);
  const authSecret = base64UrlToBytes(auth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 4) throw new Error('p256dh inválida');
  if (authSecret.length !== 16) throw new Error('auth inválida');

  const serverKeys = options.serverKeys ?? await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', serverKeys.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic as BufferSource, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, serverKeys.privateKey, 256));

  // RFC 8291 §3.4: IKM a partir do segredo ECDH e do auth da inscrição.
  const prkKey = await hmac(authSecret, ecdhSecret);
  const keyInfo = concat(enc.encode('WebPush: info\0'), uaPublic, asPublic, new Uint8Array([1]));
  const ikm = (await hmac(prkKey, keyInfo)).slice(0, 32);

  // RFC 8188 §2.2: chave de conteúdo e nonce a partir do sal.
  const salt = options.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);

  // Registro único: conteúdo + delimitador 0x02 (último registro).
  const plaintext = concat(payload, new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey('raw', cek as BufferSource, { name: 'AES-GCM' }, false, ['encrypt']);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce as BufferSource }, aesKey, plaintext as BufferSource));

  const recordSize = 4096;
  if (plaintext.length + 16 > recordSize) throw new Error('payload grande demais para um registro');
  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, recordSize);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, ciphertext);
}

export type PushSubscriptionRow = { endpoint: string; p256dh: string; auth_key: string };

// Só os serviços de push dos navegadores recebem POST do servidor. A inscrição
// é gravada pelo próprio aluno; sem esta lista, um endereço qualquer gravado
// na tabela faria o servidor chamar hosts internos ou de terceiros.
const PUSH_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'];
const PUSH_HOST_SUFFIXES = ['.notify.windows.com', '.push.apple.com'];

export function isAllowedPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try { url = new URL(endpoint); } catch { return false; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  return PUSH_HOSTS.includes(host) || PUSH_HOST_SUFFIXES.some(suffix => host.endsWith(suffix));
}

export async function sendWebPush(
  subscription: PushSubscriptionRow,
  payload: string,
  vapid: { publicKey: string; privateKey: string; subject: string },
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; status: number; endpoint: string }> {
  if (!isAllowedPushEndpoint(subscription.endpoint)) {
    return { ok: false, status: 0, endpoint: subscription.endpoint };
  }
  const url = new URL(subscription.endpoint);
  const token = await buildVapidToken(`${url.protocol}//${url.host}`, vapid.subject, vapid.publicKey, vapid.privateKey);
  const body = await encryptPayload(enc.encode(payload), subscription.p256dh, subscription.auth_key);
  const res = await fetchImpl(subscription.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Encoding': 'aes128gcm',
      'TTL': '86400',
      'Urgency': 'normal',
      'Authorization': `vapid t=${token}, k=${vapid.publicKey}`,
    },
    body: body as BodyInit,
    redirect: 'manual',
    signal: AbortSignal.timeout(8_000),
  });
  await res.body?.cancel().catch(() => {});
  return { ok: res.status >= 200 && res.status < 300, status: res.status, endpoint: subscription.endpoint };
}
