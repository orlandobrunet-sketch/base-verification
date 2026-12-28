const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

// Real portal and pricing scripts, isolated from the network and the provider.
function portal() {
  const calls = [];
  const tasks = new Set();
  const noop = () => {};
  const session = { user: { id: 'player', user_metadata: { nickname: 'Test' } } };
  let notify;
  const auth = {
    onAuthStateChange(callback) { notify = callback; },
    getSession: () => new Promise(noop),
    signInWithPassword: async () => ({ data: { session } }),
    signUp: async () => ({ data: { session } }),
  };
  const visible = new Set();
  const modal = { classList: {
    add: name => visible.add(name), remove: name => visible.delete(name),
    contains: name => visible.has(name),
  } };
  const fields = { authModal: modal };
  for (const id of ['authMsg', 'tabEntrar', 'tabCadastrar', 'authFormEntrar', 'authFormCadastrar',
    'authFormForgot', 'authLoginBtn', 'authEmail', 'authPassword', 'authRegBtn', 'authDisplayName',
    'authSpecialty', 'authEmailReg', 'authPasswordReg', 'authPasswordConfirm']) {
    fields[id] = {
      style: {}, classList: { toggle: noop }, value: 'player@example.test',
      addEventListener: noop, getAttribute: noop, removeAttribute: noop,
    };
  }
  const events = new EventTarget();
  const app = vm.createContext({
    navigator: { onLine: true },
    URL, URLSearchParams, location: new URL('https://example.test/jogar/'),
    document: {
      readyState: 'loading', addEventListener: noop, querySelectorAll: () => [],
      getElementById: id => fields[id], documentElement: { classList: { remove: noop } },
    },
    Event,
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
    queueMicrotask, supabase: { createClient: () => ({ auth }) },
    localStorage: { removeItem: noop }, PREMIUM_KEY: 'premium', WHITELIST_KEY: 'whitelist',
    _invalidatePremiumCache: noop, _invalidateStatsCache: noop, CANONICAL_SAVE_KEY: 'save',
    setTimeout(fn) { tasks.add(fn); return fn; }, clearTimeout: fn => tasks.delete(fn),
    _track: noop, _loadPremiumFromDB: noop, _loadProgressFromCloud: noop, checkFirstTimeOnboarding: noop,
  });
  app.window = app;
  for (const file of ['auth.js', 'paywall.js']) {
    vm.runInContext(readFileSync(join(__dirname, '../../js', file), 'utf8'), app, { filename: file });
  }
  app._initPayment = plan => calls.push(plan);
  return {
    app, calls, visible, auth, session, signIn: (value = session) => notify('SIGNED_IN', value),
    signOut: () => notify('SIGNED_OUT', null),
    flush() { for (const task of [...tasks]) { tasks.delete(task); task(); } },
  };
}

for (const [action, dismiss] of [
  ['closing a paid signup', ({ app }) => app.closeAuthModal()],
  ['signing out in another tab', ({ signOut }) => signOut()],
]) {
  test(action + ' abandons the plan before an unrelated login', async () => {
    const fixture = portal();
    const { app, calls, visible, flush } = fixture;
    app.pricingChoose('monthly');
    await dismiss(fixture);
    assert.equal(visible.has('show'), false);
    app.landingLoginEmail();
    app.document.getElementById('authEmail').value = 'player@example.test';
    app.document.getElementById('authPassword').value = 'fixture-password';
    await app.authEmailLogin();
    assert.equal(app.authUser.id, 'player');
    flush();
    assert.deepEqual(calls, []);
  });
}

test('signing out cancels only a payment return waiting for login', async () => {
  for (const waitingForLogin of [true, false]) {
    const { app, signOut } = portal();
    app.openAuthModal();
    vm.runInContext(`_paymentReturnState = { waitingForLogin: ${waitingForLogin} }`, app);
    await signOut();
    assert.equal(vm.runInContext('_paymentReturnState === null', app), waitingForLogin);
  }
});

test('only a current shared logout marker cancels the payment login without an SDK event', async () => {
  const { app, signIn, visible } = portal();
  const owners = [];
  app.addEventListener('nq-account-changed', () => owners.push(app.authUser?.id ?? null));
  await signIn();
  assert.deepEqual(owners, ['player']);
  app.openAuthModal();
  vm.runInContext('_paymentReturnState = { waitingForLogin: true }', app);
  const marker = JSON.stringify({ saveOwner: 'player', save: null, resetReason: 'logout' });
  app.localStorage.getItem = key => key === app.CANONICAL_SAVE_KEY ? marker : null;
  assert.equal(app._retireAuthFromSharedLogout('player', marker + ' '), false);
  assert.deepEqual(owners, ['player']);
  assert.equal(visible.has('show'), true);
  assert.equal(vm.runInContext('_paymentReturnState.waitingForLogin', app), true);
  assert.equal(app._retireAuthFromSharedLogout('player', marker), true);
  assert.deepEqual(owners, ['player', null]);
  assert.equal(app.authUser, null);
  assert.equal(visible.has('show'), false);
  assert.equal(vm.runInContext('_paymentReturnState', app), null);
});

test('choosing free supersedes a previous paid selection', async () => {
  const { app, calls, flush, signIn } = portal();
  app.pricingChoose('lifetime');
  app.pricingChoose('free');
  await signIn();
  flush();
  assert.deepEqual(calls, []);
});

test('switching from signup to login resumes the selected plan only once', async () => {
  const { app, calls, flush, visible, signIn } = portal();
  app.pricingChoose('monthly');
  app.switchAuthTab('entrar');
  await app.authEmailLogin();
  assert.equal(app.authUser.id, 'player');
  assert.equal(visible.has('show'), false);
  await signIn();
  flush();
  assert.deepEqual(calls, ['monthly']);
});

test('a new choice supersedes a scheduled redirect even after successful login', async () => {
  const { app, calls, flush } = portal();
  app.pricingChoose('monthly');
  await app.authEmailRegister();
  app.pricingChoose('lifetime');
  flush();
  assert.deepEqual(calls, ['lifetime']);
});

test('signup with an immediate session resumes the lifetime plan', async () => {
  const { app, calls, flush, visible } = portal();
  app.pricingChoose('lifetime');
  assert.equal(visible.has('show'), true);
  await app.authEmailRegister();
  assert.equal(visible.has('show'), false);
  flush();
  assert.deepEqual(calls, ['lifetime']);
});

test('a late sign-in notification cannot reopen checkout after dismissing signup', async () => {
  const { app, calls, flush, signIn } = portal();
  app.pricingChoose('monthly');
  const signingUp = app.authEmailRegister();
  app.closeAuthModal();
  await signingUp;
  await signIn();
  flush();
  assert.deepEqual(calls, []);
});

for (const plan of ['monthly', 'lifetime']) test('an earlier signup cannot consume a new choice of ' + plan, async () => {
  const { app, calls, flush, signIn } = portal();
  app.pricingChoose('monthly');
  const signup = app.authEmailRegister();
  app.closeAuthModal();
  app.pricingChoose(plan);
  await signIn();
  await signup;
  flush();
  assert.deepEqual(calls, []);
});

test('a session from another tab cannot consume a choice before submission', async () => {
  const { app, calls, flush, signIn } = portal();
  app.pricingChoose('monthly');
  await signIn();
  flush();
  assert.deepEqual(calls, []);
});

test('a notification arriving before signup returns waits for the matching session', async () => {
  const { app, auth, calls, flush, session, signIn } = portal();
  app.pricingChoose('monthly');
  auth.signUp = async () => {
    await signIn();
    flush();
    return { data: { session } };
  };
  await app.authEmailRegister();
  assert.deepEqual(calls, []);
  flush();
  assert.deepEqual(calls, ['monthly']);
});

test('a different account arriving before the login response never starts checkout', async () => {
  const { app, auth, calls, flush, session, signIn } = portal();
  app.pricingChoose('lifetime');
  app.switchAuthTab('entrar');
  auth.signInWithPassword = async () => {
    await signIn({user: {...session.user, id: 'other'}});
    return { data: { session } };
  };
  await app.authEmailLogin();
  flush();
  assert.deepEqual(calls, []);
});
