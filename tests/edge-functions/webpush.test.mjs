// Web Push do send-push: o corpo precisa chegar cifrado (RFC 8291) e a
// assinatura VAPID precisa validar com a chave pública. Antes desta correção o
// corpo ia em texto puro com `Content-Encoding: aes128gcm`, e os navegadores
// descartavam a notificação. A decifração aqui usa node:crypto (ECDH + HKDF
// nativos), independente do WebCrypto usado pela função.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { encryptPayload, buildVapidToken, sendWebPush, isAllowedPushEndpoint, base64UrlToBytes, bytesToBase64Url } from '../../supabase/functions/send-push/webpush.ts';

function subscriptionKeys() {
  const ua = crypto.createECDH('prime256v1');
  ua.generateKeys();
  const auth = crypto.randomBytes(16);
  return { ua, auth };
}

function decrypt(body, ua, auth) {
  const buf = Buffer.from(body);
  const salt = buf.subarray(0, 16);
  const rs = buf.readUInt32BE(16);
  const idlen = buf[20];
  const asPublic = buf.subarray(21, 21 + idlen);
  const ciphertext = buf.subarray(21 + idlen);
  assert.equal(rs, 4096);
  assert.equal(idlen, 65);
  const ecdh = ua.computeSecret(asPublic);
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), asPublic]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', ecdh, auth, keyInfo, 32));
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const tag = ciphertext.subarray(ciphertext.length - 16);
  const decipher = crypto.createDecipheriv('aes-128-gcm', cek, nonce);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ciphertext.subarray(0, ciphertext.length - 16)), decipher.final()]);
  assert.equal(plain[plain.length - 1], 2, 'último registro termina com o delimitador 0x02');
  return plain.subarray(0, plain.length - 1).toString('utf8');
}

function vapidKeys() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = privateKey.export({ format: 'jwk' });
  const pub = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]);
  return { publicKey, publicB64: pub.toString('base64url'), privateB64: jwk.d };
}

test('o corpo sai cifrado e decifra com as chaves da inscrição', async () => {
  const { ua, auth } = subscriptionKeys();
  const message = JSON.stringify({ title: 'NefroQuest', body: 'Revisão do dia: ácido-base ⚗️', url: '/jogar/' });
  // O app grava p256dh/auth em base64 comum (btoa); a função precisa aceitar os dois formatos.
  for (const encode of [b => b.toString('base64'), b => b.toString('base64url')]) {
    const body = await encryptPayload(new TextEncoder().encode(message), encode(ua.getPublicKey()), encode(auth));
    assert.ok(!Buffer.from(body).includes(Buffer.from('NefroQuest')), 'o texto não pode aparecer em claro');
    assert.equal(decrypt(body, ua, auth), message);
  }
});

test('cada envio usa sal e chave efêmera novos', async () => {
  const { ua, auth } = subscriptionKeys();
  const a = await encryptPayload(new TextEncoder().encode('x'), ua.getPublicKey().toString('base64'), auth.toString('base64'));
  const b = await encryptPayload(new TextEncoder().encode('x'), ua.getPublicKey().toString('base64'), auth.toString('base64'));
  assert.notDeepEqual(Buffer.from(a).subarray(0, 86), Buffer.from(b).subarray(0, 86));
});

test('chaves da inscrição inválidas são recusadas', async () => {
  const { ua, auth } = subscriptionKeys();
  await assert.rejects(encryptPayload(new Uint8Array([1]), 'AAAA', auth.toString('base64')));
  await assert.rejects(encryptPayload(new Uint8Array([1]), ua.getPublicKey().toString('base64'), 'AAAA'));
});

test('o JWT VAPID valida com a chave pública e traz aud, sub e validade', async () => {
  const { publicKey, publicB64, privateB64 } = vapidKeys();
  const now = 1_800_000_000;
  const token = await buildVapidToken('https://fcm.googleapis.com', 'https://nefroquest.com', publicB64, privateB64, now);
  const [h, p, s] = token.split('.');
  const ok = crypto.verify('sha256', Buffer.from(`${h}.${p}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url'));
  assert.equal(ok, true);
  assert.deepEqual(JSON.parse(Buffer.from(h, 'base64url')), { typ: 'JWT', alg: 'ES256' });
  const claims = JSON.parse(Buffer.from(p, 'base64url'));
  assert.equal(claims.aud, 'https://fcm.googleapis.com');
  assert.equal(claims.sub, 'https://nefroquest.com');
  assert.equal(claims.exp, now + 12 * 3600);
});

test('o envio manda corpo cifrado, cabeçalhos do protocolo e trata 410', async () => {
  const { ua, auth } = subscriptionKeys();
  const { publicB64, privateB64 } = vapidKeys();
  const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh: ua.getPublicKey().toString('base64'), auth_key: auth.toString('base64') };
  let seen;
  let released = false;
  const fakeFetch = async (url, init) => {
    seen = { url, init };
    return new Response(new ReadableStream({ cancel() { released = true; } }), { status: 201 });
  };
  const result = await sendWebPush(sub, '{"title":"t","body":"b"}', { publicKey: publicB64, privateKey: privateB64, subject: 'https://nefroquest.com' }, fakeFetch);
  assert.deepEqual(result, { ok: true, status: 201, endpoint: sub.endpoint });
  assert.equal(seen.init.headers['Content-Encoding'], 'aes128gcm');
  assert.equal(seen.init.headers['TTL'], '86400');
  assert.ok(seen.init.signal instanceof AbortSignal);
  assert.equal(released, true);
  assert.equal(seen.init.redirect, 'manual', 'redirecionamento não pode levar o POST a outro host');
  assert.match(seen.init.headers['Authorization'], new RegExp(`^vapid t=[^.]+\\.[^.]+\\.[^.]+, k=${publicB64}$`));
  assert.equal(decrypt(seen.init.body, ua, auth), '{"title":"t","body":"b"}');

  const gone = await sendWebPush(sub, '{}', { publicKey: publicB64, privateKey: privateB64, subject: 'https://nefroquest.com' }, async () => new Response(null, { status: 410 }));
  assert.deepEqual(gone, { ok: false, status: 410, endpoint: sub.endpoint });
});

test('só serviços de push conhecidos recebem o POST', async () => {
  for (const ok of [
    'https://fcm.googleapis.com/fcm/send/x',
    'https://updates.push.services.mozilla.com/wpush/v2/x',
    'https://web.push.apple.com/QG/x',
    'https://wns2-par02p.notify.windows.com/w/?token=x',
    'https://FCM.googleapis.com./fcm/send/x',
  ]) assert.equal(isAllowedPushEndpoint(ok), true, ok);
  for (const bad of [
    'http://fcm.googleapis.com/fcm/send/x',
    'https://fcm.googleapis.com.evil.test/x',
    'https://evilfcm.googleapis.com/x',
    'https://notify.windows.com.evil.test/x',
    'https://169.254.169.254/latest/meta-data',
    'https://localhost/x',
    'https://user@fcm.googleapis.com/x',
    'https://fcm.googleapis.com:8443/x',
    'nada',
  ]) assert.equal(isAllowedPushEndpoint(bad), false, bad);

  const { ua, auth } = subscriptionKeys();
  const { publicB64, privateB64 } = vapidKeys();
  let chamado = false;
  const r = await sendWebPush(
    { endpoint: 'https://169.254.169.254/latest', p256dh: ua.getPublicKey().toString('base64'), auth_key: auth.toString('base64') },
    '{}', { publicKey: publicB64, privateKey: privateB64, subject: 'https://nefroquest.com' },
    async () => { chamado = true; return new Response(null, { status: 201 }); },
  );
  assert.equal(chamado, false);
  assert.equal(r.ok, false);
});

test('base64url ida e volta', () => {
  const bytes = crypto.randomBytes(65);
  assert.deepEqual(Buffer.from(base64UrlToBytes(bytesToBase64Url(bytes))), bytes);
});
