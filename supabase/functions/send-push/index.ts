/**
 * Supabase Edge Function: send-push
 *
 * Envia Web Push notifications para um usuário específico ou para todos
 * os assinantes. Requer autenticação com service role (admin only).
 *
 * Variáveis de ambiente necessárias:
 *   VAPID_PUBLIC_KEY   — chave pública VAPID (base64url)
 *   VAPID_PRIVATE_KEY  — chave privada VAPID (base64url)
 *   VAPID_SUBJECT      — mailto: ou URL do remetente (ex: mailto:admin@nefroquest.com)
 *   SUPABASE_URL       — injetada automaticamente
 *   SUPABASE_SERVICE_ROLE_KEY — injetada automaticamente
 *
 * Body JSON:
 *   { userId?: string, title: string, body: string, url?: string, tag?: string }
 *   Se userId omitido, envia para todos os assinantes.
 */

import { createClient } from 'npm:@supabase/supabase-js@2.106.0';
import { sendWebPush } from './webpush.ts';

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
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };
}

// Cifra (RFC 8291) e assinatura VAPID ficam em webpush.ts, testável fora do Deno.

const TITLE_MAX = 120;
const BODY_MAX = 400;

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function jwtRole(token: string): string | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '='));
    const role = JSON.parse(json)?.role;
    return typeof role === 'string' ? role : null;
  } catch { return null; }
}

// ── Main handler ─────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  const cors = getCorsHeaders(origin);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: cors });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: { ...cors, 'Content-Type': 'application/json' } });
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  // Cliente com service role (server-side) para acessar o banco e validar tokens.
  const supa = createClient(Deno.env.get('SUPABASE_URL') ?? '', serviceKey);

  // Autorização: aceita a service-role key (cron/admin direto) OU um usuário
  // autenticado cujo JWT tenha app_metadata.is_admin === true. A service key
  // NUNCA é exigida no cliente — o painel admin chama com o token do admin.
  let authorized = !!serviceKey && timingSafeEqual(authHeader, `Bearer ${serviceKey}`);
  const token = authHeader.replace(/^Bearer\s+/i, '');
  if (!authorized && token && jwtRole(token) === 'service_role') {
    // A chave injetada no runtime pode ser de outro formato que a service-role
    // JWT do projeto; só aceita a JWT se o próprio Auth a reconhecer como admin.
    try {
      const { error } = await createClient(Deno.env.get('SUPABASE_URL') ?? '', token)
        .auth.admin.listUsers({ page: 1, perPage: 1 });
      authorized = !error;
    } catch { authorized = false; }
  }
  if (!authorized) {
    if (token) {
      try {
        const { data: { user } } = await supa.auth.getUser(token);
        authorized = user?.app_metadata?.is_admin === true;
      } catch { authorized = false; }
    }
  }
  if (!authorized) {
    return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: { ...cors, 'Content-Type': 'application/json' } });
  }

  const vapidPublic  = Deno.env.get('VAPID_PUBLIC_KEY')  ?? '';
  const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY') ?? '';
  const vapidSubject = Deno.env.get('VAPID_SUBJECT') ?? 'https://nefroquest.com';

  if (!vapidPublic || !vapidPrivate) {
    return new Response(JSON.stringify({ error: 'VAPID keys not configured' }), { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } });
  }

  let body: { userId?: string; title: string; body: string; url?: string; tag?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
  }

  const { userId, title, body: msgBody, url = '/jogar/', tag = 'nq-push' } = body ?? {} as typeof body;
  if (typeof title !== 'string' || typeof msgBody !== 'string' || !title.trim() || !msgBody.trim()) {
    return new Response(JSON.stringify({ error: 'title and body are required' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
  }
  if (title.length > TITLE_MAX || msgBody.length > BODY_MAX || typeof url !== 'string' || !url.startsWith('/') || url.startsWith('//')
      || typeof tag !== 'string' || tag.length > 64 || (userId !== undefined && typeof userId !== 'string')) {
    return new Response(JSON.stringify({ error: 'invalid fields' }), { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } });
  }

  // Fetch target subscriptions
  let query = supa.from('push_subscriptions').select('endpoint, p256dh, auth_key');
  if (userId) query = query.eq('user_id', userId);
  const { data: subs, error: dbErr } = await query;
  if (dbErr) {
    return new Response(JSON.stringify({ error: dbErr.message }), { status: 500, headers: { ...cors, 'Content-Type': 'application/json' } });
  }
  if (!subs || subs.length === 0) {
    return new Response(JSON.stringify({ sent: 0, failed: 0 }), { status: 200, headers: { ...cors, 'Content-Type': 'application/json' } });
  }

  const payload = JSON.stringify({ title, body: msgBody, url, tag, icon: '/landing/assets/favicon-192x192.png', badge: '/landing/assets/favicon-32x32.png' });
  const vapid = { publicKey: vapidPublic, privateKey: vapidPrivate, subject: vapidSubject };

  const results = await Promise.allSettled(
    subs.map(sub => sendWebPush(sub, payload, vapid))
  );

  let sent = 0, failed = 0;
  const staleEndpoints: string[] = [];

  for (const r of results) {
    if (r.status === 'fulfilled' && r.value.ok) {
      sent++;
    } else {
      failed++;
      // 404/410 = subscription expired — clean up
      const status = r.status === 'fulfilled' ? r.value.status : 0;
      if (status === 404 || status === 410) {
        const ep = r.status === 'fulfilled' ? r.value.endpoint : '';
        if (ep) staleEndpoints.push(ep);
      }
    }
  }

  if (staleEndpoints.length > 0) {
    await supa.from('push_subscriptions').delete().in('endpoint', staleEndpoints);
  }

  const statuses: Record<string, number> = {};
  for (const r of results) {
    const key = r.status === 'fulfilled' ? String(r.value.status) : 'erro';
    statuses[key] = (statuses[key] ?? 0) + 1;
  }
  return new Response(JSON.stringify({ sent, failed, stale_removed: staleEndpoints.length, statuses }), {
    status: 200,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
});
