import { test, expect, type Page } from '@playwright/test';

const OWNER = '00000000-0000-4000-8000-000000002290';
const session = { user: { id: OWNER, email: 'transition@example.test', user_metadata: { nickname: 'Teste' }, app_metadata: {} } };

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

async function controlledAuth(page: Page, stored = false, holdPaywall = false, missingSDK = false) {
  let releasePaywall = () => {};
  const paywallReady = new Promise<void>(resolve => { releasePaywall = resolve; });
  await page.route('**/*', async route => {
    const request = route.request();
    if (new URL(request.url()).pathname === '/assets/vendor/supabase-js-2.106.2/supabase.js') return route.abort();
    if (holdPaywall && new URL(request.url()).pathname === '/js/paywall.js') await paywallReady;
    if (['image', 'media', 'font'].includes(request.resourceType())) return route.abort();
    return ['localhost', '127.0.0.1'].includes(new URL(request.url()).hostname)
      ? route.continue() : route.abort();
  });
  await page.addInitScript(({ stored, missingSDK }) => {
    const win = window as any;
    if (stored) localStorage.setItem('sb-wviutasgroltjuyxpevc-auth-token', JSON.stringify({ access_token: 'fixture', refresh_token: 'fixture' }));
    if (missingSDK) return;
    win.turnstile = { getResponse: () => 'fixture', reset: () => win.nqTurnstileReady() };
    let callback: any;
    let resolveSession: any;
    let rejectSession: any;
    const pending = new Promise((resolve, reject) => { resolveSession = resolve; rejectSession = reject; });
    win.__authFixture = {
      settle: (value: any) => resolveSession({ data: { session: value }, error: null }),
      reject: () => rejectSession(new Error('Conexão indisponível')),
      emit: (event: string, value: any) => callback(event, value),
    };
    win.supabase = { createClient: () => ({
      auth: {
        getSession: () => pending,
        onAuthStateChange: (cb: any) => { callback = cb; return { data: { subscription: { unsubscribe() {} } } }; },
        signInWithPassword: async () => {
          win.__loginCount = (win.__loginCount || 0) + 1;
          return { data: { session: win.__loginSession, user: win.__loginSession?.user }, error: win.__loginError || null };
        },
        signUp: async (request: any) => {
          win.__registrationMetadata = request.options.data;
          win.__registrationCount = (win.__registrationCount || 0) + 1;
          if (win.__earlySignIn) await callback('SIGNED_IN', win.__loginSession);
          if (win.__holdSignUp) await new Promise(resolve => { win.__finishSignUp = resolve; });
          return { data: { session: win.__loginSession || null, user: win.__signupUser }, error: win.__signupError || null };
        },
        resend: async (request: any) => {
          win.__resends = [...(win.__resends || []), request];
          if (win.__holdResend) await new Promise(resolve => { win.__finishResend = resolve; });
          return { error: win.__resendError || null };
        },
        resetPasswordForEmail: async (email: string, options: any) => {
          win.__reset = { email, options };
          return { error: win.__resetError || null };
        },
        updateUser: async () => {
          win.__passwordRequests = (win.__passwordRequests || 0) + 1;
          if (win.__holdPassword) await new Promise(resolve => { win.__finishPassword = resolve; });
          return { error: win.__passwordError || null };
        },
      },
      from() {
        const chain: any = { select: () => chain, eq: () => chain,
          single: () => win.__holdCloudRead
            ? new Promise(resolve => { win.__resolveCloudRead = () => resolve({ data: { game_progress: null, game_progress_version: 0, is_premium: false }, error: null }); })
            : Promise.resolve({ data: { game_progress: null, game_progress_version: 0, is_premium: false }, error: null }),
          maybeSingle: async () => ({ data: null, error: null }) };
        return chain;
      },
    }) };
    win.__portalFrames = [];
    const sample = () => {
      const portal = document.getElementById('landingScreen');
      if (portal && getComputedStyle(portal).visibility !== 'hidden' && portal.getClientRects().length) win.__portalFrames.push(performance.now());
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  }, { stored, missingSDK });
  return releasePaywall;
}

async function waitAuth(page: Page) {
  await page.waitForFunction(() => typeof (window as any).updateWelcomeUserBadge === 'function');
}

async function registration(page: Page) {
  await controlledAuth(page);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await waitAuth(page);
  await page.evaluate(user => {
    (window as any).__authFixture.settle(null);
    (window as any).__signupUser = user;
  }, session.user);
  await page.locator('[data-portal-route="email"]').click();
  await page.locator('#tabCadastrar').click();
  await page.locator('#authDisplayName').fill('Teste');
  await page.locator('#authEmailReg').fill(session.user.email);
  await page.locator('#authPasswordReg').fill('fixture-password');
  await page.locator('#authPasswordConfirm').fill('fixture-password');
}

test('dados do Portal ficam durante a tentativa e são apagados ao fechar', async ({ page }) => {
  await registration(page);
  await page.locator('#authSpecialty').selectOption('Residente de Nefrologia');
  await page.locator('#tabEntrar').click();
  await page.locator('#authEmail').fill(session.user.email);
  await page.locator('#authPassword').fill('fixture-password');
  await page.evaluate(() => { (window as any).__loginError = { message: 'Invalid login credentials' }; });
  await page.locator('#authLoginBtn').click();
  await expect(page.locator('#authMsg')).toContainText('incorretos');
  await expect(page.locator('#authPassword')).toHaveValue('fixture-password');
  await page.locator('#tabCadastrar').click();
  await expect(page.locator('#authPasswordReg')).toHaveValue('fixture-password');
  await page.locator('#tabEntrar').click();
  await page.locator('[data-action="showForgotPassword"]').click();
  await page.locator('#authForgotEmail').fill(session.user.email);
  await page.locator('#authForgotEmail').press('Escape');
  await expect(page.locator('#authModal')).toBeHidden();
  await page.locator('[data-portal-route="email"]').click();
  for (const id of ['authEmail', 'authPassword', 'authForgotEmail', 'authDisplayName', 'authSpecialty',
    'authEmailReg', 'authPasswordReg', 'authPasswordConfirm']) {
    await expect(page.locator('#' + id)).toHaveValue('');
  }
  await page.locator('#authPassword').fill('fixture-password');
  await page.locator('#authModal .auth-close-btn').click();
  await expect(page.locator('#authPassword')).toHaveValue('');
});

test('convite de fim do treino abre diretamente o cadastro', async ({ page }) => {
  await controlledAuth(page);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await waitAuth(page);
  await page.evaluate(() => (window as any).__authFixture.settle(null));
  await page.locator('[data-portal-route="guest"]').click();
  await page.evaluate(() => {
    const game = window as any;
    game.state.level = 3;
    game._showGuestHook();
  });
  const invite = page.getByRole('dialog', { name: 'Treino concluído' });
  await expect(invite).toBeVisible();
  await expect(page.locator('#guestHookSignup')).toBeFocused();
  await page.locator('#guestHookSignup').click();
  await expect(invite).toBeHidden();
  await expect(page.locator('#authDisplayName')).toBeFocused();
  await expect(page.locator('#authEmail')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('#authModal')).toBeHidden();
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  expect(await page.evaluate(() => (window as any).state.level)).toBe(3);
});

for (const early of [true, false]) {
  test('cadastro com sessão entra sem prometer e-mail, evento antecipado ' + early, async ({page}) => {
    await registration(page);
    await page.evaluate(({early, session}) => {
      Object.assign(window, { __earlySignIn: early, __loginSession: session, __confirmationFlashes: [] });
      new MutationObserver(() => {
        if (!document.getElementById('authResendWrap')!.hidden || /e-?mail/i.test(document.getElementById('authMsg')!.textContent || ''))
          (window as any).__confirmationFlashes.push(true);
      }).observe(document.getElementById('authModal')!, { subtree: true, childList: true, attributes: true });
    }, { early, session });
    await page.locator('#authRegBtn').click();
    await expect(page.locator('#welcomeScreen')).toBeVisible();
    await expect(page.locator('#authModal')).toBeHidden();
    expect(await page.evaluate(() => (window as any).__confirmationFlashes)).toEqual([]);
    await expect(page.locator('#authPasswordReg')).toHaveValue('');
    await expect(page.locator('#authPasswordConfirm')).toHaveValue('');
    expect(await page.evaluate(() => (window as any).authUser?.id)).toBe(OWNER);
  });
}

test('cadastro sem sessão oferece reenvio, mantém o portal e descarta o endereço anterior', async ({page}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await registration(page);
  await page.locator('#authSpecialty').selectOption('Nefrologia');
  await page.locator('#authRegBtn').click();
  await expect(page.locator('#authMsg')).toContainText('link de confirmação');
  await expect(page.locator('#authMsg')).toContainText('Confirme seu cadastro no NefroQuest');
  expect(await page.evaluate(() => (window as any).__registrationMetadata)).toEqual({ nickname: 'Teste', specialty: 'Nefrologia' });
  await expect(page.locator('#authDisplayName')).toHaveAttribute('autocomplete', 'nickname');
  await expect(page.getByRole('dialog', {name:'Confira seu e-mail'})).toBeVisible();
  await expect(page.locator('#authConfirmationTitle')).toBeFocused();
  await expect(page.locator('#authConfirmationEmail')).toHaveText(session.user.email);
  await expect(page.locator('#authConfirmationHelp')).toContainText('Lixo Eletrônico');
  await expect(page.locator('#authConfirmationHelp')).toContainText('Caixa de Entrada');
  await expect(page.locator('#authRegBtn')).toBeHidden();
  await expect(page.locator('#authBox .auth-tabs')).toBeHidden();
  await expect(page.locator('#cfTurnstileStatus')).toBeHidden();
  for (const id of ['authEmailReg', 'authDisplayName', 'authSpecialty', 'authPasswordReg', 'authPasswordConfirm']) {
    await expect(page.locator('#' + id)).toBeHidden();
    await expect(page.locator('#' + id)).toHaveValue('');
  }
  await page.evaluate(() => (window as any).authEmailRegister());
  expect(await page.evaluate(() => (window as any).__registrationCount)).toBe(1);
  await expect(page.locator('#authResendBtn')).toBeInViewport();
  await expect(page.locator('#welcomeScreen')).toBeHidden();
  expect(await page.evaluate(() => (window as any).authUser)).toBeNull();
  await page.locator('#authResendBtn').click();
  await expect(page.locator('#authMsg')).toContainText('novo link');
  expect(await page.evaluate(() => (window as any).__resends)).toEqual([
    { type: 'signup', email: session.user.email, options: { emailRedirectTo: new URL(page.url()).origin, captchaToken: 'fixture' } }
  ]);
  await page.getByRole('button', {name: 'Usar outro e-mail'}).click();
  await expect(page.locator('#authDisplayName')).toBeFocused();
  await expect(page.locator('#authConfirmationEmail')).toHaveText('');
  await page.locator('#authEmailReg').fill('next@example.test');
  await expect(page.locator('#authResendWrap')).toBeHidden();
  await expect(page.locator('#authMsg')).toBeHidden();
  await page.evaluate(() => (window as any).authResendConfirmation());
  expect(await page.evaluate(() => (window as any).__resends.length)).toBe(1);
});

test('a confirmação não vaza ao reabrir o Portal ou receber um reenvio atrasado', async ({ page }) => {
  await registration(page);
  await page.locator('#authRegBtn').click();
  await page.evaluate(() => { (window as any).__holdResend = true; });
  await page.locator('#authResendBtn').click();
  await page.waitForFunction(() => !!(window as any).__finishResend);
  await expect(page.locator('#authConfirmationTitle')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#authModal')).toBeHidden();
  await page.locator('[data-portal-route="email"]').click();
  await page.evaluate(() => (window as any).__finishResend());
  await expect(page.locator('#authResendBtn')).toBeEnabled();
  await expect(page.locator('#authMsg')).toBeHidden();
  await expect(page.locator('#authConfirmationEmail')).toHaveText('');
  await expect(page.locator('#authEmail')).toBeFocused();
  await page.locator('#tabCadastrar').click();
  await expect(page.locator('#authPasswordReg')).toHaveValue('');
  await expect(page.locator('#authEmailReg')).toHaveValue('');
  await expect(page.locator('#authRegBtn')).toBeVisible();
});

test('o link confirmado em outra aba encerra a espera e abre o Átrio', async ({ page }) => {
  await registration(page);
  await page.locator('#authRegBtn').click();
  await expect(page.locator('#authConfirmationTitle')).toBeFocused();
  await page.evaluate(async session => (window as any).__authFixture.emit('SIGNED_IN', session), session);
  await expect(page.locator('#authModal')).toBeHidden();
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  await expect(page.locator('#authConfirmationEmail')).toHaveText('');
  expect(await page.evaluate(() => (window as any).__resends)).toBeUndefined();
});

async function answerDirectedStudy(page: Page) {
  await page.locator('#directStudy [data-action=openDirectedStudy]').click();
  await page.locator('#nqdPane-mapa [data-action="_dashTrainCategories"]').first().click();
  const options = page.locator('#studyModePage .study-option-btn');
  // A primeira sessão carrega o catálogo de questões sob demanda.
  await options.first().waitFor({ state: 'visible' });
  const correct = await page.evaluate(() => (0, eval)('_studyPresentations[studyModeIndex].a'));
  await options.nth(correct === 0 ? 1 : 0).click();
  await expect(page.locator('#studyFeedback')).toBeVisible();
}

const studySnapshot = (page: Page) => page.evaluate(() =>
  ['nefroquest-study-state', 'nefroquest-detailed-stats'].map(key => localStorage.getItem(key)));

test('confirmar a conta em outra aba encerra o estudo do visitante sem gravar outra resposta', async ({ page, context }) => {
  await controlledAuth(page);
  await page.goto('/jogar/?mode=study');
  await page.evaluate(user => {
    (window as any).__authFixture.settle(null);
    (window as any).__signupUser = user;
  }, session.user);
  await page.locator('[data-portal-route=guest]').click();
  await answerDirectedStudy(page);
  const before = await studySnapshot(page);
  expect(before.every(Boolean)).toBe(true);
  await page.locator('#studyFeedback [data-action=openMentorModal]').click();
  await page.locator('#oraclePage [data-action=closeMentorModalAndRegister]').click();
  await page.locator('#authDisplayName').fill('Teste');
  await page.locator('#authEmailReg').fill(session.user.email);
  await page.locator('#authPasswordReg').fill('fixture-password');
  await page.locator('#authPasswordConfirm').fill('fixture-password');
  await page.locator('#authRegBtn').click();
  await expect(page.locator('#authConfirmationTitle')).toBeVisible();

  // O SDK distribui a confirmação às abas da mesma origem.
  await page.evaluate(() => {
    const channel = new BroadcastChannel('nq-auth-fixture');
    channel.onmessage = async event => {
      channel.close();
      await (window as any).__authFixture.emit('SIGNED_IN', event.data);
    };
  });
  const other = await context.newPage();
  await controlledAuth(other);
  await other.goto('/jogar/?code=simulado');
  await other.evaluate(value => (window as any).__authFixture.settle(value), session);
  await expect(other.locator('#directStudy')).toBeVisible();
  await expect.poll(() => other.evaluate(() => (window as any).authUser?.id)).toBe(OWNER);
  await other.evaluate(value => {
    const channel = new BroadcastChannel('nq-auth-fixture');
    channel.postMessage(value);
    channel.close();
  }, session);
  await expect.poll(() => page.evaluate(() => (window as any).authUser?.id)).toBe(OWNER);
  await other.close();
  await page.bringToFront();
  await expect(page.locator('#authModal')).toBeHidden();
  await expect(page.locator('#studyModePage, #oraclePage, #nqDashboard, .study-mode-popup, #studyRevisionHold')).toHaveCount(0);
  await expect(page.locator('#directStudy')).toBeVisible();
  expect(await studySnapshot(page)).toEqual(before);
  await page.locator('#directStudy [data-action=openDirectedStudy]').click();
  await expect(page.locator('#nqdPane-mapa')).toBeVisible();
  await page.locator('#nqdPane-mapa [data-action="_dashTrainCategories"]').first().click();
  await expect(page.locator('[data-study-confirm-start]')).toBeVisible();
  expect(await studySnapshot(page)).toEqual(before);
});

test('renovar a mesma conta mantém a correção e permite avançar no estudo', async ({ page }) => {
  await controlledAuth(page);
  await page.goto('/jogar/?mode=study');
  await page.evaluate(value => (window as any).__authFixture.settle(value), session);
  await answerDirectedStudy(page);
  const before = await studySnapshot(page);
  for (const event of ['SIGNED_IN', 'TOKEN_REFRESHED']) {
    await page.evaluate(({event, session}) => (window as any).__authFixture.emit(event, session), {event, session});
    await expect(page.locator('#studyFeedback')).toBeVisible();
    expect(await studySnapshot(page)).toEqual(before);
  }
  await page.locator('#studyFeedback [data-action=nextStudyQuestion]').click();
  await expect(page.locator('#studyProgress')).toHaveText('2');
  await page.locator('#studyModePage .study-option-btn').first().click();
  await expect(page.locator('#studyFeedback')).toBeVisible();
});

async function openWeakPlan(page: Page, current: typeof session | null) {
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(value => (window as any).__authFixture.settle(value), current);
  await page.waitForFunction(() => performance.getEntriesByName('nq:auth-ready', 'mark').length > 0);
  // O teclado não antecipa o carregamento do banco de questões no Portal.
  if (!current) await page.locator('[data-portal-route=guest]').press('Enter');
  await page.evaluate(() => {
    localStorage.setItem('nefroquest-detailed-stats', JSON.stringify({
      schemaVersion: 1, byCategory: { drc: { correct: 7, total: 10 } },
    }));
  });
  await page.locator('[data-atrium-route=modes]').click();
  await page.locator('#atriumModesPanel [data-mode-route=weak]').click();
}

test('Ponto Fraco fecha as estatísticas do visitante assim que a conta muda', async ({ page }) => {
  await controlledAuth(page);
  await openWeakPlan(page, null);
  const plan = page.locator('#nqWeakPointPlan');
  await plan.waitFor({state: 'visible'});
  await expect(plan).toContainText('70% de acerto');
  const before = await studySnapshot(page);
  await page.evaluate(value => (window as any).__authFixture.emit('SIGNED_IN', value), session);
  await expect(page.locator('#nqWeakPointPlan, #studyModePage, .study-mode-popup')).toHaveCount(0);
  await expect(page.locator('#atriumMain')).toBeVisible();
  expect(await studySnapshot(page)).toEqual(before);
});

test('Ponto Fraco em carregamento não aparece após a troca de perfil', async ({ page }) => {
  await controlledAuth(page);
  let release!: () => void;
  const ready = new Promise<void>(resolve => { release = resolve; });
  let held = false;
  await page.route('**/data/topics.js*', async route => {
    held = true;
    await ready;
    await route.fallback();
  });
  try {
    await openWeakPlan(page, null);
    await expect.poll(() => held).toBe(true);
    await expect(page.getByText('Preparando as questões do estudo…', {exact: true})).toBeVisible();
    const before = await studySnapshot(page);
    await page.evaluate(value => (window as any).__authFixture.emit('SIGNED_IN', value), session);
    release();
    await page.evaluate(() => (window as any)._loadTopics({ refsOnly: true }));
    await expect(page.locator('#nqWeakPointPlan, #studyModePage, .study-mode-popup')).toHaveCount(0);
    await expect(page.locator('#atriumMain')).toBeVisible();
    expect(await studySnapshot(page)).toEqual(before);
  } finally { release(); }
});

test('Ponto Fraco continua utilizável ao renovar a sessão do mesmo titular', async ({ page }) => {
  await controlledAuth(page);
  await openWeakPlan(page, session);
  const plan = page.locator('#nqWeakPointPlan');
  await plan.waitFor({state: 'visible'});
  const before = await studySnapshot(page);
  for (const event of ['SIGNED_IN', 'TOKEN_REFRESHED']) {
    await page.evaluate(({event, session}) => (window as any).__authFixture.emit(event, session), {event, session});
    await expect(plan).toContainText('70% de acerto');
    expect(await studySnapshot(page)).toEqual(before);
  }
  await plan.getByRole('button', {name:'Começar estudo'}).click();
  await expect(page.locator('#studyModePage .study-option-btn').first()).toBeVisible();
});

test('login pendente mantém o reenvio enquanto a verificação recarrega', async ({ page }) => {
  await registration(page);
  await page.locator('#tabEntrar').click();
  await page.evaluate(() => { (window as any).__loginError = { code: 'email_not_confirmed' }; });
  await page.locator('#authEmail').fill(session.user.email);
  await page.locator('#authPassword').fill('fixture-password');
  await page.locator('#authLoginBtn').click();
  const resend = page.locator('#authResendBtn');
  await expect(resend).toBeVisible();
  await page.evaluate(() => {
    const w = window as any;
    w.turnstile.getResponse = () => '';
    w.nqTurnstileExpired();
  });
  await page.locator('#authPassword').press('Enter');
  await expect(page.locator('#cfTurnstileRetry')).toBeFocused();
  await expect(resend).toBeVisible();
  await expect(page.locator('#authMsg')).toContainText('Confirme seu cadastro');
  expect(await page.evaluate(() => (window as any).__loginCount)).toBe(1);
  await page.evaluate(() => {
    const w = window as any;
    w.turnstile.getResponse = () => 'fixture-verified';
    w.nqTurnstileReady();
  });
  await resend.click();
  expect(await page.evaluate(() => (window as any).__resends)).toEqual([
    { type: 'signup', email: session.user.email, options: { emailRedirectTo: new URL(page.url()).origin, captchaToken: 'fixture-verified' } }
  ]);
  await page.locator('#authEmail').fill('other@example.test');
  await expect(resend).toBeHidden();
});

test('login pendente permite tentar novamente, reenvio tardio não invade a outra aba', async ({page}) => {
  await registration(page);
  await page.locator('#tabEntrar').click();
  await page.evaluate(() => { Object.assign(window, {
    __loginError: {code:'email_not_confirmed'}, __resendError: {status:429}
  }); });
  await page.locator('#authEmail').fill(session.user.email);
  await page.locator('#authPassword').fill('fixture-password');
  await page.locator('#authLoginBtn').click();
  await page.locator('#authResendBtn').click();
  await expect(page.locator('#authMsg')).toContainText('Confirme seu cadastro no NefroQuest');
  await expect(page.locator('#authMsg')).toContainText('Aguarde');
  await page.evaluate(() => { (window as any).__resendError = { status: 500 }; });
  await page.locator('#authResendBtn').click();
  await expect(page.locator('#authMsg')).toContainText('Não foi possível reenviar');
  await page.evaluate(() => { (window as any).__holdResend = true; });
  await page.locator('#authResendBtn').click();
  await expect(page.locator('#authResendBtn')).toBeDisabled();
  await page.locator('#tabCadastrar').click();
  await page.evaluate(() => (window as any).__finishResend());
  await expect(page.locator('#authResendBtn')).toBeEnabled();
  await expect(page.locator('#authMsg')).toBeHidden();
  await expect(page.locator('#authResendWrap')).toBeHidden();
});

test('limite de envio orienta sem invalidar dados ou confirmar a existência da conta', async ({ page }) => {
  await page.setViewportSize({width:320, height:568});
  await registration(page);
  const msg = page.locator('#authMsg');
  await page.evaluate(() => { (window as any).__signupError = { code: 'over_email_send_rate_limit' }; });
  await page.locator('#authRegBtn').click();
  await expect(msg).toContainText('Aguarde');
  await expect(msg).toContainText('Confirme seu cadastro no NefroQuest');
  await expect(page.locator('#authEmailReg')).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#authResendWrap')).toBeHidden();
  await expect(page.locator('#authPasswordReg')).toHaveValue('fixture-password');

  await page.evaluate(() => {
    Object.assign(window, { __signupError: null, __resendError: { status: 429 } });
  });
  await page.locator('#authRegBtn').click();
  await page.locator('#authResendBtn').click();
  await expect(msg).toContainText('Aguarde');
  await expect(msg).toContainText('Confirme seu cadastro no NefroQuest');
  await expect(page.locator('#authConfirmationEmail')).toHaveText(session.user.email);
  await expect(page.locator('#authResendBtn')).toBeEnabled();
  await expect(page.locator('#authPasswordReg')).toHaveValue('');
  await expect(page.locator('#welcomeScreen')).toBeHidden();

  // Há navegadores em que o clique deixa o foco no documento em vez do botão.
  await page.evaluate(() => {
    (window as any).__resendError = null;
    (document.activeElement as HTMLElement)?.blur();
    document.getElementById('authResendBtn')!.click();
  });
  await expect(msg).toContainText('Se receber outra mensagem');
  await expect(page.locator('#authConfirmationTitle')).toBeFocused();
  await expect(msg).toContainText('novo link');
  expect(await page.evaluate(() => (window as any).__resends.map((r: any) => r.email))).toEqual([session.user.email, session.user.email]);

  await page.locator('#authConfirmationLogin').click();
  await page.evaluate(() => { (window as any).__loginError = { status: 429 }; });
  await page.locator('#authEmail').fill(session.user.email);
  await page.locator('#authPassword').fill('fixture-password');
  await page.locator('#authLoginBtn').click();
  await expect(msg).toContainText('Aguarde');
  await expect(page.locator('#authEmail')).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#authPassword')).not.toHaveAttribute('aria-invalid', 'true');
  await page.evaluate(() => { (window as any).__resetError = { code: 'over_request_rate_limit' }; });
  await page.locator('[data-action="showForgotPassword"]').click();
  await page.locator('#authForgotEmail').fill(session.user.email);
  await page.locator('#authForgotBtn').click();
  await expect(msg).toContainText('Aguarde');
  await expect(msg).toContainText('Redefina sua senha — NefroQuest');
  await expect(msg).not.toContainText(/enviamos|conta encontrada|conta cadastrada/i);
  await expect(page.locator('#authForgotEmail')).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#authForgotBtn')).toBeEnabled();
  await expect(page.locator('#authResendWrap')).toBeHidden();
  expect(await msg.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
});

test('cadastro incompleto ou recusado não anuncia uma confirmação nem abre o Átrio', async ({page}) => {
  await registration(page);
  await page.evaluate(() => { (window as any).__signupUser = null; });
  await page.locator('#authRegBtn').click();
  await expect(page.locator('#authMsg')).toContainText('Não foi possível confirmar o cadastro');
  await page.evaluate(() => { (window as any).__signupError = { message: 'User already registered' }; });
  await page.locator('#authRegBtn').click();
  await expect(page.locator('#authMsg')).toContainText('já possui cadastro');
  await expect(page.locator('#authPasswordReg')).toHaveValue('fixture-password');
  await expect(page.locator('#authDisplayName')).toHaveValue('Teste');
  await expect(page.locator('#authResendWrap')).toBeHidden();
  await expect(page.locator('#welcomeScreen')).toBeHidden();
});

test('Momento profissional mantém a seleção nativa sem enviar o cadastro com Enter', async ({ page }) => {
  await registration(page);
  const specialty = page.locator('#authSpecialty');
  await specialty.selectOption('Nefrologia');
  await specialty.focus();
  const nativeEnter = await specialty.evaluate(el =>
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })));
  expect(await page.evaluate(() => (window as any).__registrationCount || 0)).toBe(0);
  expect(nativeEnter).toBe(true);
  await expect(specialty).toBeFocused();
  await expect(specialty).toHaveValue('Nefrologia');
  await page.locator('#authPasswordConfirm').press('Enter');
  await expect(page.locator('#authResendWrap')).toBeVisible();
  expect(await page.evaluate(() => (window as any).__registrationCount)).toBe(1);
});

test('Enter durante a composição de texto não envia o cadastro', async ({ page }) => {
  await registration(page);
  const input = page.locator('#authPasswordConfirm');
  await input.focus();
  await page.locator('#authDisplayName').dispatchEvent('keydown', { key: 'Escape', isComposing: true });
  await expect(page.locator('#authModal')).toBeVisible();
  for (const type of ['keydown', 'keypress']) {
    await input.dispatchEvent(type, { key: 'Enter', isComposing: true });
    await input.dispatchEvent(type, { key: 'Enter', keyCode: 229 });
    await input.dispatchEvent(type, { key: 'Enter', repeat: true });
  }
  expect(await page.evaluate(() => (window as any).__registrationCount || 0)).toBe(0);
  await expect(input).toHaveValue('fixture-password');
});

test('Enter repetido não duplica o cadastro e resposta antiga não invade outro formulário', async ({page}) => {
  await registration(page);
  await page.evaluate(value => { Object.assign(window, { __holdSignUp: true, __loginSession: value }); }, session);
  await page.locator('#authRegBtn').click();
  await page.waitForFunction(() => !!(window as any).__finishSignUp);
  await page.locator('#authPasswordConfirm').press('Enter');
  await page.locator('#tabEntrar').click();
  await page.evaluate(() => (window as any).__finishSignUp());
  await expect(page.locator('#authRegBtn')).toBeEnabled();
  expect(await page.evaluate(() => (window as any).__registrationCount)).toBe(1);
  await expect(page.locator('#authFormEntrar')).toBeVisible();
  await expect(page.locator('#authMsg')).toBeHidden();
  await expect(page.locator('#welcomeScreen')).toBeHidden();
});

test('cadastro antigo não reabre uma sessão depois de sair em outra aba', async ({page}) => {
  await registration(page);
  await page.evaluate(session => { Object.assign(window, { __holdSignUp: true, __loginSession: session }); },session);
  await page.locator('#authRegBtn').click();
  await page.waitForFunction(() => !!(window as any).__finishSignUp);
  await page.evaluate(async () => {
    await (window as any).__authFixture.emit('SIGNED_OUT', null);
    (window as any).__finishSignUp();
  });
  await expect(page.locator('#authModal')).toBeHidden();
  await expect(page.locator('#authEmailReg')).toHaveValue('');
  await expect(page.locator('#authPasswordReg')).toHaveValue('');
  await expect(page.locator('#authRegBtn')).toBeEnabled();
  await expect(page.locator('#welcomeScreen')).toBeHidden();
  expect(await page.evaluate(() => (window as any).authUser)).toBeNull();
});

test('o tempo no Portal e a espera pela pessoa não são falhas de verificação', async ({page}) => {
  await page.clock.install();
  await controlledAuth(page);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await waitAuth(page);
  await page.evaluate(() => (window as any).__authFixture.settle(null));
  await page.evaluate(() => { delete (window as any).turnstile; });
  const widget = page.locator('#cfTurnstile');
  const retry = page.locator('#cfTurnstileRetry');
  await page.clock.fastForward(15_000);
  expect(await widget.getAttribute('data-state')).not.toBe('error');
  await page.locator('[data-portal-route="email"]').click();
  await expect(retry).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(page.locator('#authModal')).toBeHidden();
  await page.clock.fastForward(10_000);
  await page.locator('[data-portal-route="email"]').click();
  await expect(retry).toBeHidden();
  await page.clock.fastForward(10_000);
  // Se o script não chegou, orienta e oferece nova tentativa, sem declarar falha.
  await expect(page.locator('#cfTurnstileStatus')).toContainText('demorando');
  await expect(retry).toBeVisible();
  await expect(widget).toHaveAttribute('data-before-interactive-callback', 'nqTurnstileInteractive');
  await page.evaluate(() => {
    const w = window as any;
    w.turnstile = { reset: () => w.nqTurnstileInteractive() };
    w.nqTurnstileInteractive();
  });
  await page.clock.fastForward(30_000);
  await expect(widget).toHaveAttribute('data-state', 'interactive');
  await expect(retry).toBeHidden();
  await page.evaluate(() => (window as any).nqTurnstileError());
  await retry.click();
  await page.clock.fastForward(10_000);
  await expect(widget).toHaveAttribute('data-state', 'interactive');
  await page.evaluate(() => (window as any).nqTurnstileReady());
  await page.clock.fastForward(15_000);
  await expect(widget).toHaveAttribute('data-state', 'ready');
  await expect(retry).toBeHidden();
});

test('o cadastro preserva a digitação se a Cloudflare falhar e só envia após nova verificação', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await registration(page);
  const retry = page.locator('#cfTurnstileRetry');
  const status = page.locator('#cfTurnstileStatus');
  const widget = page.locator('#cfTurnstile');
  await expect(widget).toHaveAttribute('data-retry', 'never');
  // Largura mínima e altura do modo flexível, sem carregar uma verificação real.
  await widget.evaluate(el => { el.style.height = '65px'; });
  await page.evaluate(() => {
    const w = window as any;
    w.turnstile = { getResponse: () => '', reset: () => { throw Error('widget indisponível'); } };
    w.nqTurnstileInteractive();
    w.nqTurnstileError('600010');
  });
  await expect(status).toContainText('concluir a verificação');
  await page.locator('#authRegBtn').click();
  await expect(retry).toBeFocused();
  await expect(retry).toBeInViewport({ ratio: 1 });
  await expect(widget).toBeInViewport({ ratio: 1 });
  await expect(status).toBeInViewport({ ratio: 1 });
  expect(await widget.evaluate(el => el.clientWidth)).toBeGreaterThanOrEqual(300);
  const closeButton = await page.locator('#authBox .auth-close-btn').boundingBox();
  const activeTab = await page.locator('#tabCadastrar').boundingBox();
  expect(activeTab!.y).toBeGreaterThan(closeButton!.y + closeButton!.height);
  await retry.click();
  await expect(page.locator('#authDisplayName')).toHaveValue('Teste');
  await expect(page.locator('#authEmailReg')).toHaveValue(session.user.email);
  await expect(page.locator('#authPasswordReg')).toHaveValue('fixture-password');
  await expect(page.locator('#authPasswordConfirm')).toHaveValue('fixture-password');
  await expect(retry).toBeVisible();
  await page.evaluate(() => {
    const w = window as any;
    w.turnstile.reset = () => w.nqTurnstileInteractive();
  });
  await retry.click();
  await expect(widget).toHaveAttribute('data-state', 'interactive');
  await page.locator('#authRegBtn').click();
  await expect(status).toBeInViewport();
  expect(await page.evaluate(() => (window as any).__registrationCount || 0)).toBe(0);
  await page.evaluate(() => {
    const w = window as any;
    w.turnstile.getResponse = () => 'fixture';
    w.nqTurnstileReady();
  });
  await page.locator('#authRegBtn').click();
  await expect(page.locator('#authResendBtn')).toBeVisible();
  expect(await page.evaluate(() => (window as any).__registrationCount)).toBe(1);
});

test('apenas a verificação é recarregada quando o script não chega', async ({ page }) => {
  await registration(page);
  let requests = 0;
  await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js', route => {
    requests++;
    if (requests === 1) return route.abort();
    return route.fulfill({ contentType: 'application/javascript',
      body: 'window.turnstile = { getResponse: () => "fixture" }; window.nqTurnstileReady();' });
  });
  await page.evaluate(() => {
    const w = window as any;
    delete w.turnstile;
    w.nqTurnstileError('200500');
  });
  const retry = page.locator('#cfTurnstileRetry');
  await retry.click();
  await expect(page.locator('#cfTurnstile')).toHaveAttribute('data-state', 'error');
  await expect(page.locator('#authEmailReg')).toHaveValue(session.user.email);
  await retry.click();
  await expect(page.locator('#cfTurnstile')).toHaveAttribute('data-state', 'ready');
  await expect(retry).toBeHidden();
  await expect(page.locator('#authPasswordConfirm')).toHaveValue('fixture-password');
  expect(requests).toBe(2);
  expect(await page.evaluate(() => (window as any).__registrationCount || 0)).toBe(0);
});

test('voltar à rede permite concluir a verificação sem redigitar o cadastro', async ({ page, context }) => {
  await registration(page);
  const retry = page.locator('#cfTurnstileRetry');
  await context.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  await page.locator('#authRegBtn').click();
  await expect(page.locator('#cfTurnstileStatus')).toContainText('sem conexão');
  await retry.click();
  await expect(retry).toBeVisible();
  expect(await page.evaluate(() => (window as any).__registrationCount || 0)).toBe(0);
  await context.setOffline(false);
  await page.waitForFunction(() => navigator.onLine);
  await retry.click();
  await expect(retry).toBeHidden();
  await expect(page.locator('#authEmailReg')).toHaveValue(session.user.email);
  await page.locator('#authRegBtn').click();
  await expect(page.locator('#authResendBtn')).toBeVisible();
  expect(await page.evaluate(() => (window as any).__registrationCount)).toBe(1);
});

test('reenvio, login e recuperação esperam a verificação sem descartar o pedido', async ({ page }) => {
  await registration(page);
  await page.locator('#authRegBtn').click();
  await expect(page.locator('#authResendBtn')).toBeVisible();
  await page.evaluate(() => {
    const w = window as any;
    w.turnstile.getResponse = () => '';
    w.nqTurnstileError('110620');
  });
  const retry = page.locator('#cfTurnstileRetry');
  await expect(page.locator('#cfTurnstileStatus')).toContainText('expirou');
  await page.locator('#authResendBtn').click();
  await expect(retry).toBeFocused();
  await expect(page.locator('#authResendBtn')).toBeVisible();
  expect(await page.evaluate(() => (window as any).__resends)).toBeUndefined();
  await page.locator('#authConfirmationLogin').click();
  await page.locator('#authEmail').fill(session.user.email);
  await page.locator('#authPassword').fill('fixture-password');
  await page.locator('#authLoginBtn').click();
  await expect(retry).toBeFocused();
  expect(await page.evaluate(() => (window as any).__loginCount)).toBeUndefined();
  await page.locator('[data-action="showForgotPassword"]').click();
  await page.locator('#authForgotEmail').fill(session.user.email);
  await page.locator('#authForgotBtn').click();
  await expect(retry).toBeFocused();
  expect(await page.evaluate(() => (window as any).__reset)).toBeUndefined();
  await page.evaluate(() => {
    const w = window as any;
    w.turnstile.getResponse = () => 'fixture-verified';
    w.nqTurnstileReady();
  });
  await page.locator('#authForgotBtn').click();
  await expect(page.locator('#authMsg')).toContainText('Se existir uma conta');
  expect(await page.evaluate(() => (window as any).__reset.options.captchaToken)).toBe('fixture-verified');
});

test('cadastro e entrada não culpam as credenciais por uma verificação recusada', async ({page}) => {
  await registration(page);
  await page.evaluate(() => {
    const w = window as any;
    w.__signupError = { code: 'captcha_failed' };
    w.__loginError = { message: 'captcha protection: verification process failed' };
    w.turnstile = { getResponse: () => 'fixture', reset: () => w.nqTurnstileReady() };
  });
  await page.locator('#authRegBtn').click();
  await expect(page.locator('#authMsg')).toContainText('verificação de segurança da última tentativa');
  await expect(page.locator('#authEmailReg')).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#cfTurnstile')).toHaveAttribute('data-state', 'ready');
  await page.locator('#tabEntrar').click();
  await page.locator('#authEmail').fill(session.user.email);
  await page.locator('#authPassword').fill('fixture-password');
  await page.locator('#authLoginBtn').click();
  await expect(page.locator('#authMsg')).toContainText('verificação de segurança da última tentativa');
  await expect(page.locator('#authEmail')).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#authPassword')).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#welcomeScreen')).toBeHidden();
});

test('recuperação e reenvio explicam uma verificação de segurança recusada', async ({page}) => {
  await registration(page);
  await page.locator('#authRegBtn').click();
  await page.evaluate(() => {
    (window as any).__resendError = { code: 'captcha_failed' };
    (window as any).__resetError = { message: 'captcha protection: verification process failed' };
  });
  await page.locator('#authResendBtn').click();
  await expect(page.locator('#authMsg')).toContainText('verificação de segurança');
  await page.locator('#authConfirmationLogin').click();
  await page.locator('[data-action="showForgotPassword"]').click();
  await page.locator('#authForgotEmail').fill(session.user.email);
  await page.locator('#authForgotBtn').click();
  await expect(page.locator('#authMsg')).toContainText('verificação de segurança');
  await expect(page.locator('#authForgotBtn')).toBeEnabled();
});

async function passwordDialog(page: Page) {
  await controlledAuth(page);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await waitAuth(page);
  await page.evaluate(() => (window as any).__authFixture.settle(null));
  await page.evaluate(value => (window as any).__authFixture.emit('PASSWORD_RECOVERY', value), session);
  await page.locator('#newPassword').fill('fixture-password');
  await page.locator('#newPasswordConfirm').fill('fixture-password');
  return page.locator('#updatePasswordSaveBtn');
}

test('trocar de aba no Portal não rouba o foco do campo que a pessoa já escolheu', async ({ page }) => {
  await registration(page);
  const selected = await page.evaluate(async () => {
    const choose = (id: string) => document.getElementById(id)!;
    const next = () => new Promise(resolve => setTimeout(resolve, 0));
    const steps = [];
    choose('tabEntrar').click();
    choose('tabCadastrar').click();
    choose('authPasswordReg').focus();
    await next();
    steps.push(document.activeElement?.id);
    choose('tabCadastrar').focus();
    choose('tabCadastrar').dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    choose('authPassword').focus();
    await next();
    steps.push(document.activeElement?.id);
    return steps;
  });
  expect(selected).toEqual(['authPasswordReg', 'authPassword']);
  await page.keyboard.type('simulado');
  await expect(page.locator('#authPassword')).toHaveValue('simulado');
  await expect(page.locator('#authDisplayName')).toHaveValue('Teste');
});

test('o foco inicial da recuperação respeita quem já escolheu confirmar senha', async ({ page }) => {
  await passwordDialog(page);
  const active = await page.evaluate(async () => {
    const win = window as any;
    win.closeUpdatePasswordModal();
    win.showUpdatePasswordModal();
    document.getElementById('newPasswordConfirm')!.focus();
    await new Promise(requestAnimationFrame);
    return document.activeElement?.id;
  });
  expect(active).toBe('newPasswordConfirm');
});

test('redefinição ignora Enter e Escape durante a composição do teclado', async ({ page }) => {
  await passwordDialog(page);
  for (const selector of ['#newPassword', '#newPasswordConfirm']) {
    const field = page.locator(selector);
    for (const key of ['Escape', 'Enter']) {
      await field.evaluate((element, key) => {
        for (const extra of [{ isComposing: true }, { keyCode: 229 }, { repeat: true }, { canceled: true }]) {
          const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra });
          if ('canceled' in extra) event.preventDefault();
          element.dispatchEvent(event);
        }
      }, key);
      expect(await field.isVisible()).toBe(true);
      await expect(field).toHaveValue('fixture-password');
    }
  }
  expect(await page.evaluate(() => (window as any).__passwordRequests || 0)).toBe(0);
  await page.locator('#newPasswordConfirm').press('Enter');
  await expect(page.locator('#updatePwMsg')).toContainText('sucesso');
  expect(await page.evaluate(() => (window as any).__passwordRequests)).toBe(1);
});

test('troca de conta encerra a redefinição de senha, renovação da mesma sessão a preserva', async ({ page }) => {
  await passwordDialog(page);
  await page.evaluate(value => (window as any).__authFixture.emit('TOKEN_REFRESHED', value), session);
  await expect(page.locator('#newPassword')).toHaveValue('fixture-password');
  const other = { user: { ...session.user, id: '00000000-0000-4000-8000-000000002291' } };
  await page.evaluate(value => (window as any).__authFixture.emit('SIGNED_IN', value), other);
  await expect(page.locator('#updatePasswordModal')).toBeHidden();
  await expect(page.locator('#newPassword')).toHaveValue('');
  await expect(page.locator('#newPasswordConfirm')).toHaveValue('');
});

test('nova senha permite corrigir uma falha e bloqueia reenvios após salvar', async ({page}) => {
  const save = await passwordDialog(page);
  await page.evaluate(() => { (window as any).__passwordError = { message: 'expired' }; });
  await save.click();
  await expect(page.locator('#updatePwMsg')).toHaveRole('alert');
  await expect(save).toBeEnabled();
  await page.evaluate(() => { (window as any).__passwordError = null; });
  await page.locator('#newPasswordConfirm').press('Enter');
  await expect(page.locator('#updatePwMsg')).toContainText('sucesso');
  expect(await save.isDisabled()).toBe(true);
  await page.evaluate(() => (window as any).saveNewPassword());
  expect(await page.evaluate(() => (window as any).__passwordRequests)).toBe(2);
  await expect(page.locator('#newPassword')).toHaveValue('');
  await expect(page.locator('#newPasswordConfirm')).toHaveValue('');
  await page.keyboard.press('Escape');
  await page.evaluate(() => (window as any).showUpdatePasswordModal());
  await expect(save).toBeEnabled();
  await expect(page.locator('#updatePwMsg')).toBeHidden();
});

test('nova senha ignora resposta da janela fechada e limpa os campos ao sair', async ({page}) => {
  const save = await passwordDialog(page);
  await page.evaluate(() => { (window as any).__holdPassword = true; });
  await save.click();
  await expect(save).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.locator('#newPassword')).toHaveValue('');
  await expect(page.locator('#newPasswordConfirm')).toHaveValue('');
  await page.evaluate(() => (window as any).showUpdatePasswordModal());
  await expect(save).toBeDisabled();
  await page.evaluate(() => (window as any).__finishPassword());
  await expect(save).toBeEnabled();
  await expect(page.locator('#updatePwMsg')).toBeHidden();
  await expect(page.locator('#newPassword')).toBeVisible();
});

test('link expirado permite pedir outra senha e preserva o destino do Portal', async ({page}) => {
  await page.setViewportSize({width:320,height:568});
  await controlledAuth(page);
  await page.goto('/jogar/?ref=app#error=access_denied&error_code=otp_expired&error_description=raw-error', {waitUntil:'domcontentloaded'});
  await waitAuth(page);
  await page.evaluate(() => (window as any).__authFixture.settle(null));
  await expect(page.locator('#authMsg')).toContainText('expirou');
  await expect(page).toHaveURL(/\/jogar\/\?ref=app$/);
  await page.locator('[data-action="showForgotPassword"]').click();
  await page.locator('#authForgotEmail').fill(session.user.email);
  await page.locator('#authForgotBtn').click();
  const message = page.locator('#authMsg');
  await expect(message).toContainText('Se existir uma conta');
  await expect(message).toContainText('Redefina sua senha — NefroQuest');
  await expect(message).toContainText('spam');
  await expect(message).toContainText('Caixa de Entrada');
  await expect(message).not.toContainText('chegará');
  await expect(message).toBeInViewport({ ratio: 0.95 });
  expect(await message.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  await expect(page.locator('#authResendWrap')).toBeHidden();
  expect(await page.evaluate(() => (window as any).__reset)).toMatchObject({
    email:session.user.email,options:{redirectTo:new URL(page.url()).origin}
  });
});

for (const route of ['/jogar/', '/jogar/?code=callback-fixture']) {
  test(`a sessão pendente não exibe o Portal antes do Átrio: ${route}`, async ({ page }) => {
    await controlledAuth(page, route === '/jogar/');
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await waitAuth(page);
    await expect(page.locator('#authStartup')).toBeVisible();
    await expect(page.locator('#landingScreen')).toBeHidden();
    await expect(page.locator('#welcomeScreen')).toBeHidden();
    await page.evaluate(value => (window as any).__authFixture.settle(value), session);
    await expect(page.locator('#welcomeScreen')).toBeVisible();
    await expect(page.locator('#authStartup')).toBeHidden();
    expect(await page.evaluate(() => (window as any).__portalFrames.length)).toBe(0);
  });
}

test('erro ao conferir sessão devolve um Portal utilizável', async ({ page }) => {
  await controlledAuth(page, true);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await waitAuth(page);
  await page.evaluate(() => (window as any).__authFixture.reject());
  await expect(page.locator('#landingScreen')).toBeVisible();
  await expect(page.locator('#authStartup')).toBeHidden();
  await page.locator('.nql-portal [data-action="landingLoginEmail"]').click();
  await expect(page.locator('#authModal')).toHaveClass(/show/);
});

test('sessão ausente devolve o Portal sem deixar a tela de espera aberta', async ({ page }) => {
  await controlledAuth(page, true);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await waitAuth(page);
  await page.evaluate(() => (window as any).__authFixture.settle(null));
  await expect(page.locator('#landingScreen')).toBeVisible();
  await expect(page.locator('#authStartup')).toBeHidden();
});

test('SDK indisponível libera o Portal e informa o erro ao tentar entrar', async ({ page }) => {
  await controlledAuth(page, true, false, true);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#landingScreen')).toBeVisible();
  await expect(page.locator('#authStartup')).toBeHidden();
  await page.locator('.nql-portal [data-action="landingLoginEmail"]').click();
  await page.locator('#authEmail').fill('transition@example.test');
  await page.locator('#authPassword').fill('fixture-password');
  await page.locator('#authLoginBtn').click();
  await expect(page.locator('#authMsg')).toContainText('temporariamente indisponível');
});

test('uma conferência sem resposta tem saída utilizável', async ({ page }) => {
  await page.clock.install();
  await controlledAuth(page, true);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await waitAuth(page);
  await page.clock.fastForward(12000);
  await expect(page.locator('#authStartup')).toBeHidden();
  await expect(page.locator('#landingScreen')).toBeVisible();
  await page.locator('.nql-portal [data-action="landingLoginEmail"]').click();
  await expect(page.locator('#authModal')).toHaveClass(/show/);
});

test('login por email revela o Átrio junto com o fechamento do formulário', async ({ page }) => {
  await controlledAuth(page);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await waitAuth(page);
  await page.evaluate(() => (window as any).__authFixture.settle(null));
  await page.locator('.nql-portal [data-action="landingLoginEmail"]').click();
  await page.locator('#authEmail').fill('transition@example.test');
  await page.locator('#authPassword').fill('fixture-password');
  await page.evaluate(value => { (window as any).__loginSession = value; (window as any).__portalFrames = []; }, session);
  await page.locator('#authLoginBtn').click();
  await expect(page.locator('#authModal')).not.toHaveClass(/show/);
  await expect(page.locator('#authEmail')).toHaveValue('');
  await expect(page.locator('#authPassword')).toHaveValue('');
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  await expect(page.locator('#landingScreen')).toBeHidden();
  await expect(page.locator('#atriumMain')).toBeFocused();
});

for (const cancel of [true, false]) {
  test(cancel ? 'fechar o cadastro pago permite entrar depois sem checkout' :
    'trocar o cadastro pago por login mantém uma única escolha', async ({ page, isMobile }) => {
    await controlledAuth(page);
    await page.goto('/jogar/', { waitUntil: 'load' });
    await page.evaluate(value => {
      const win = window as any;
      win.__authFixture.settle(null);
      win.__loginSession = value;
      win.__checkoutVisits = [];
      win._initPayment = (plan: string) => win.__checkoutVisits.push(plan);
    }, session);
    await page.evaluate(() => (window as any).showPricingModal());
    await page.locator('#pricingModal [data-arg="monthly"]').click();
    await expect(page.locator('#authDisplayName')).toBeVisible();
    if (cancel) {
      if (isMobile) await page.locator('#authModal .auth-close-btn').tap();
      else {
        await page.locator('#authDisplayName').focus();
        await page.keyboard.press('Escape');
      }
      await expect(page.locator('#authModal')).toBeHidden();
      await page.locator('.nql-portal [data-action="landingLoginEmail"]').click();
    } else await page.locator('#tabEntrar').click();
    await page.locator('#authEmail').fill(session.user.email);
    await page.locator('#authPassword').fill('fixture-password');
    await page.clock.install();
    await page.locator('#authLoginBtn').click();
    await expect(page.locator('#welcomeScreen')).toBeVisible();
    await expect(page.locator('#authModal')).toBeHidden();
    await page.clock.runFor(1000);
    expect(await page.evaluate(() => (window as any).__checkoutVisits)).toEqual(cancel ? [] : ['monthly']);
  });
}

async function pendingPlanConfirmation(page: Page) {
  await controlledAuth(page);
  await page.addInitScript(() => localStorage.removeItem('nq-experience-v1'));
  await page.goto('/jogar/');
  await page.evaluate(user => {
    const win = window as any;
    win.__authFixture.settle(null);
    win.__signupUser = user;
    win.__checkoutVisits = [];
    win._initPayment = (plan: string) => win.__checkoutVisits.push(plan);
    win.showPricingModal();
  }, session.user);
  await page.locator('#pricingModal [data-arg="monthly"]').click();
  await page.locator('#authDisplayName').fill('Teste');
  await page.locator('#authEmailReg').fill(session.user.email);
  await page.locator('#authPasswordReg').fill('fixture-password');
  await page.locator('#authPasswordConfirm').fill('fixture-password');
  await page.locator('#authRegBtn').click();
  await expect(page.locator('#authConfirmationTitle')).toBeVisible();
}

for (const waitingForPassword of [false, true]) {
  test('a confirmação em outra aba libera os modos e o Ritual sem checkout ' +
    (waitingForPassword ? 'durante a digitação da senha' : 'na espera pelo link'), async ({ page }) => {
    await pendingPlanConfirmation(page);
    if (waitingForPassword) await page.locator('#authConfirmationLogin').click();
    await page.clock.install();
    await page.evaluate(user => {
      const now = new Date().toISOString();
      return (window as any).__authFixture.emit('SIGNED_IN', {
        user: { ...user, email_confirmed_at: now, last_sign_in_at: now },
      });
    }, session.user);
    await expect(page.locator('#authModal')).toBeHidden();
    await expect(page.locator('#nqModePicker')).toBeVisible();
    await page.locator('[data-mode-option="journey"]').click();
    await expect(page.locator('#welcomeRitualInvite')).toBeVisible();
    await page.clock.runFor(1000);
    expect(await page.evaluate(() => (window as any).__checkoutVisits)).toEqual([]);
  });
}

test('entrar aqui com senha no mesmo formulário mantém a escolha do plano uma única vez', async ({ page }) => {
  await pendingPlanConfirmation(page);
  await expect(page.locator('#authMsg')).toContainText('continue na aba');
  await expect(page.locator('#authConfirmationLogin')).toContainText('Entrar aqui com senha');
  await page.locator('#authConfirmationLogin').click();
  await expect(page.locator('#authEmail')).toHaveValue(session.user.email);
  await expect(page.locator('#authPassword')).toHaveValue('');
  await expect(page.locator('#authPassword')).toBeFocused();
  await page.locator('#authPassword').fill('fixture-password');
  await page.evaluate(value => { (window as any).__loginSession = value; }, session);
  await page.clock.install();
  await page.locator('#authLoginBtn').click();
  await expect(page.locator('#authModal')).toBeHidden();
  await page.clock.runFor(1000);
  expect(await page.evaluate(() => (window as any).__checkoutVisits)).toEqual(['monthly']);
});

test('callback antes do módulo de pagamentos não interrompe a entrada', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const release = await controlledAuth(page, true, true);
  try {
    await page.goto('/jogar/', { waitUntil: 'commit' });
    await waitAuth(page);
    await page.evaluate(value => { (window as any).__authFixture.emit('SIGNED_IN', value); }, session);
    await expect(page.locator('#welcomeScreen')).toBeVisible();
    expect(errors.filter(message => message.includes('_resumePendingPayment'))).toEqual([]);
  } finally { release(); }
  await page.waitForLoadState('domcontentloaded');
  await expect(page.locator('#welcomeScreen')).toBeVisible();
});

test('sair em outra aba bloqueia uma restauração enquanto o SDK ainda responde', async ({ page, context }) => {
  await controlledAuth(page);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await waitAuth(page);
  await page.evaluate(value => (window as any).__authFixture.emit('SIGNED_IN', value), session);
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  const other = await context.newPage();
  await other.route('**/*', route => ['localhost', '127.0.0.1'].includes(new URL(route.request().url()).hostname)
    ? route.continue() : route.abort());
  await other.goto('/offline.html', { waitUntil: 'domcontentloaded' });
  const marker = { schemaVersion: 7, save: null, saveOwner: OWNER, resetReason: 'logout', timestamp: Date.now() };
  await other.evaluate(marker => localStorage.setItem('nefroquest-save-v7', JSON.stringify(marker)), marker);
  await expect(page.locator('#landingScreen')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).authUser)).toBeNull();
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-save-v7') || 'null'))).toMatchObject(marker);
  // A late SDK notification still belongs to the old accepted session.
  await page.evaluate(value => (window as any).__authFixture.emit('SIGNED_IN', value), session);
  await expect.poll(() => page.evaluate(() => (window as any).authUser)).toBeNull();
  // A new explicit login remains authorized after retiring the old binding.
  await page.locator('.nql-portal [data-action="landingLoginEmail"]').click();
  await page.locator('#authEmail').fill('transition@example.test');
  await page.locator('#authPassword').fill('fixture-password');
  await page.evaluate(value => { (window as any).__loginSession = value; (window as any).__holdCloudRead = true; }, session);
  await page.locator('#authLoginBtn').click();
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).authUser?.id)).toBe(OWNER);
  await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', {
    key: 'nefroquest-save-v7', newValue: localStorage.getItem('nefroquest-save-v7'), storageArea: localStorage,
  })));
  await expect.poll(() => page.evaluate(() => (window as any).authUser?.id)).toBe(OWNER);
  await page.evaluate(() => { (window as any).__holdCloudRead = false; (window as any).__resolveCloudRead?.(); });
  await other.close();
});
