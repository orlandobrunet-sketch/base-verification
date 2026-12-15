// NefroQuest — Push Notification Subscription (Web Push / VAPID)
// Plain script — shares global scope with game.js

// VAPID public key — must match VAPID_PUBLIC_KEY env var on the edge function.
// Set window._VAPID_PUBLIC_KEY in index.html before this script loads, e.g.:
//   <script>window._VAPID_PUBLIC_KEY = 'BExampleKeyHere...';</script>
// A privada correspondente fica só nos Secrets do Supabase (VAPID_PRIVATE_KEY).
const PUSH_VAPID_PUBLIC_KEY = window._VAPID_PUBLIC_KEY ?? '';

const PUSH_SUB_KEY     = 'nq-push-subscribed';
const PUSH_REMOVE_KEY  = 'nq-push-remove-pending';
const SUPA_PUSH_TABLE  = 'push_subscriptions';
let _pushRevision = 0;
let _pushRemoval = Promise.resolve(true);

function _pushRequestCurrent(revision, owner) {
  return revision === _pushRevision && owner === _pushUserId() && pushPermission() === 'granted';
}
window.addEventListener('storage', event => {
  if (event.key === 'nq_notif_enabled' || event.key === null) ++_pushRevision;
});

function _urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
}

async function _getSupaClientForPush() {
  // _supaClient is defined in auth.js (shared global scope)
  return typeof _supaClient !== 'undefined' ? _supaClient : null;
}

/** True if browser supports push and SW is registered */
function pushSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** Current push permission state: 'default' | 'granted' | 'denied' */
function pushPermission() {
  return typeof Notification !== 'undefined' ? Notification.permission : 'denied';
}

/**
 * Subscribe this device to push notifications.
 * Returns true on success, false on denial/error.
 */
async function subscribePush() {
  if (!pushSupported()) return false;
  if (!PUSH_VAPID_PUBLIC_KEY) {
    console.warn('[push] VAPID public key not configured — set window._VAPID_PUBLIC_KEY before loading notifications.js');
    return false;
  }
  // Inscrição só com conta: a linha fica presa ao dono e não pode ser lida por outros.
  const owner = _pushUserId();
  if (!owner) return false;
  const revision = ++_pushRevision;

  try {
    if (pushPermission() !== 'granted' && await Notification.requestPermission() !== 'granted') return false;
    // Uma nova inscrição não pode reutilizar o canal que ainda está sendo removido.
    await _pushRemoval;
    if (!_pushRequestCurrent(revision, owner)) return false;
    const reg = await navigator.serviceWorker.ready;
    if (!await _refreshDevicePush(reg, revision, owner)) return false;
    if (!_pushRequestCurrent(revision, owner)) return false;
    localStorage.removeItem(PUSH_REMOVE_KEY);
    localStorage.setItem(PUSH_SUB_KEY, '1');
    return true;
  } catch (e) {
    console.error('[push] subscribe error', e);
    return false;
  }
}

function _pushUserId() {
  return (typeof authUser !== 'undefined' ? authUser?.id : null) ?? null;
}

function _bytesToBase64(buffer) {
  let binary = '';
  for (const b of new Uint8Array(buffer)) binary += String.fromCharCode(b);
  return btoa(binary);
}

function _sameServerKey(sub) {
  const current = sub?.options?.applicationServerKey;
  if (!current) return false;
  const a = new Uint8Array(current);
  const b = _urlBase64ToUint8Array(PUSH_VAPID_PUBLIC_KEY);
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

// Devolve uma inscrição feita com a chave atual. Se o aparelho guarda uma
// inscrição da chave anterior, ela é apagada do banco e refeita com a nova.
async function _currentPushSubscription(reg) {
  let sub = await reg.pushManager.getSubscription();
  if (sub && !_sameServerKey(sub)) {
    const supa = await _getSupaClientForPush();
    if (supa) await supa.from(SUPA_PUSH_TABLE).delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
    sub = null;
  }
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: _urlBase64ToUint8Array(PUSH_VAPID_PUBLIC_KEY),
    });
  }
  return sub;
}

async function _refreshDevicePush(reg, revision, owner) {
  if (!_pushRequestCurrent(revision, owner)) return false;
  const supa = await _getSupaClientForPush();
  if (!supa || !_pushRequestCurrent(revision, owner)) return false;
  const sub = await _currentPushSubscription(reg);
  // Não associe à conta seguinte uma inscrição pedida pela conta anterior.
  if (!_pushRequestCurrent(revision, owner)) {
    if (!window.studyRemindersEnabled?.()) await sub.unsubscribe().catch(() => {});
    return false;
  }
  const { error } = await supa.from(SUPA_PUSH_TABLE).upsert({
    user_id:   owner,
    endpoint:  sub.endpoint,
    p256dh:    _bytesToBase64(sub.getKey('p256dh')),
    auth_key:  _bytesToBase64(sub.getKey('auth')),
    last_seen_at: new Date().toISOString(),
  }, { onConflict: 'endpoint' });
  if (error) throw error;
  if (!_pushRequestCurrent(revision, owner)) {
    // A gravação pode terminar depois da exclusão solicitada ao desligar.
    if (!window.studyRemindersEnabled?.() && owner === _pushUserId()) {
      await supa.from(SUPA_PUSH_TABLE).delete().eq('endpoint', sub.endpoint);
    }
    return false;
  }
  return true;
}

/**
 * Unsubscribe this device from push notifications.
 */
function unsubscribePush() {
  _pushRemoval = _removeDevicePush();
  return _pushRemoval;
}

async function _removeDevicePush() {
  const revision = ++_pushRevision;
  const owner = _pushUserId();
  localStorage.removeItem(PUSH_SUB_KEY);
  if (!pushSupported()) return true;
  localStorage.setItem(PUSH_REMOVE_KEY, '1');
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (revision !== _pushRevision) return false;
    if (!sub) {
      localStorage.removeItem(PUSH_REMOVE_KEY);
      return true;
    }
    // Uma falha no navegador não deve impedir a exclusão remota, nem o inverso.
    const removeRemote = async () => {
      const supa = await _getSupaClientForPush();
      if (supa && owner && owner === _pushUserId() && revision === _pushRevision) {
        await supa.from(SUPA_PUSH_TABLE).delete().eq('endpoint', sub.endpoint);
      }
    };
    void removeRemote().catch(() => {});
    const removed = await sub.unsubscribe();
    if (!removed && await reg.pushManager.getSubscription()) return false;
    if (revision === _pushRevision) localStorage.removeItem(PUSH_REMOVE_KEY);
    return true;
  } catch { return false; }
}

/**
 * Called on page load: if user previously subscribed, refresh the subscription
 * record in Supabase (endpoint may change after SW update) and update last_seen_at.
 */
async function _initPushOnLoad() {
  if (localStorage.getItem(PUSH_REMOVE_KEY) === '1' && !window.studyRemindersEnabled?.()) return unsubscribePush();
  if (localStorage.getItem(PUSH_SUB_KEY) !== '1') return;
  if (!window.studyRemindersEnabled?.()) return unsubscribePush();
  const owner = _pushUserId();
  if (!pushSupported() || !PUSH_VAPID_PUBLIC_KEY || !owner) return;
  const revision = _pushRevision;
  try {
    const reg = await navigator.serviceWorker.ready;
    const existing = await reg.pushManager.getSubscription();
    if (!_pushRequestCurrent(revision, owner)) return;
    if (!existing) { localStorage.removeItem(PUSH_SUB_KEY); return; }
    // Renova o registro (o endpoint pode mudar) e troca a chave se ela mudou.
    await _refreshDevicePush(reg, revision, owner);
  } catch (e) {
    // Não fatal: a próxima abertura tenta de novo.
  }
}

/**
 * Toggle push subscription (for use in settings UI).
 * Returns the new subscribed state (true = subscribed).
 */
async function togglePushSubscription() {
  if (localStorage.getItem(PUSH_SUB_KEY) === '1') {
    await unsubscribePush();
    return false;
  } else {
    return subscribePush();
  }
}

window.subscribePush         = subscribePush;
window.unsubscribePush       = unsubscribePush;
window.togglePushSubscription = togglePushSubscription;
window.pushSupported         = pushSupported;
window.pushPermission        = pushPermission;

// Auto-refresh subscription record when page loads (after auth.js has run)
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => setTimeout(_initPushOnLoad, 2000));
} else {
  setTimeout(_initPushOnLoad, 2000);
}
