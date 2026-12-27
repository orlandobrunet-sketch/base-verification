import { test, expect, type Page } from '@playwright/test';

const userA = { id: '00000000-0000-4000-8000-000000000001', email: 'a@example.test', user_metadata: {} };
const userB = { id: '00000000-0000-4000-8000-000000000002', email: 'b@example.test', user_metadata: {} };
const key = (id: string) => 'nefroquest-account:' + id;
const token = 'local-test-token';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

test.beforeEach(async ({ page }) => {
  await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost'
    ? route.continue() : route.abort());
  // A sessão deste arquivo é inteiramente simulada. O SDK real poderia emitir
  // INITIAL_SESSION depois da instalação da conta de teste e encerrar a janela.
  await page.route('**/assets/vendor/supabase-js-*/supabase.js*', route => route.abort());
  await page.goto('/jogar/', { waitUntil: 'load' });
  await page.evaluate(({ user, token }) => {
    const win = window as any;
    win.authUser = user;
    win.accountCalls = [];
    win.accountSession = () => ({ data: { session: { user: win.authUser, access_token: token } }, error: null });
    win.accountDelete = async () => ({ data: null, error: { message: 'falha simulada' } });
    (0, eval)(`_supaClient = {
      auth: { getSession: async () => window.accountSession(),
        signOut: async () => { window.accountCalls.push('logout'); return {error:null}; } },
      from: () => ({
        upsert: async row => window.accountProfileSave ? window.accountProfileSave(row) : {error:null},
        delete: () => ({eq: async () => ({error:{message:'DELETE recusado'}})})
      }),
      functions: { invoke: async (name, options) => {
        window.accountCalls.push({name,options}); return window.accountDelete();
      } }
    }`);
  }, { user: userA, token });
});

async function openNickname(page: Page) {
  await page.evaluate(() => {
    const win = window as any;
    win.profileStatsPush = async () => { win.accountCalls.push('totais'); return true; };
    win.syncRankingNickname = async () => { win.accountCalls.push('ranking'); return true; };
    win.refreshWelcomeSave = () => {};
    win._toast = (_text: string, type: string) => win.accountCalls.push(type);
    win._showNicknameModal(true);
  });
  return page.locator('#nickInput');
}

test('apelido só é salvo com confirmação, mantém os campos na falha e permite corrigir', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(({ ownerKey, user }) => {
    localStorage.setItem(ownerKey, JSON.stringify({ city: 'Curitiba' }));
    const win = window as any;
    win.authUser = { ...user, user_metadata: { full_name: 'Nome privado' } };
    win.fetch = async (url: string, opts: RequestInit) => {
      if (!url.endsWith('/auth/v1/user')) throw Error();
      win.accountCalls.push([opts.method, (opts.headers as any).Authorization, JSON.parse(String(opts.body))]);
      if (win.accountCalls.length === 1) return new Response('', { status: 503 });
      return Response.json({ ...user, user_metadata: { nickname: 'Néfron' } });
    };
  }, { ownerKey: key(userA.id), user: userA });
  const input = await openNickname(page);
  await expect(input).toHaveValue('');
  await input.fill('Néfron');
  for (const extra of [{ isComposing: true }, { repeat: true }, { keyCode: 229 }]) {
    await input.dispatchEvent('keydown', { key: 'Enter', ...extra });
  }
  expect(await page.evaluate(() => (window as any).accountCalls)).toEqual([]);
  await input.press('Enter');
  const dialog = page.locator('#nicknameModal');
  await expect(dialog.getByRole('alert')).toContainText('Tente novamente');
  await expect(input).toHaveValue('Néfron');
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth)).toBe(true);
  expect(await page.evaluate(() => (window as any).authUser.user_metadata.nickname)).toBeUndefined();
  expect(await page.evaluate(() => localStorage.getItem('nq-nickname-asked'))).toBeNull();
  const put = ['PUT', 'Bearer ' + token, { data: { nickname: 'Néfron' } }];
  expect(await page.evaluate(() => (window as any).accountCalls)).toEqual([put]);
  await dialog.getByRole('button', { name: 'Salvar apelido' }).click();
  await expect(dialog).toBeHidden();
  expect(await page.evaluate(() => (window as any).accountCalls)).toEqual([put, put, 'ranking', 'success']);
  await page.evaluate(user => { (window as any).authUser = user; }, userA);
  await openAccount(page);
  await expect(page.locator('#acctNickname')).toHaveValue('Néfron');
  await expect(page.locator('#acctCity')).toHaveValue('Curitiba');
});

test('apelido em trânsito não fecha nem altera o diálogo de outra conta', async ({ page }) => {
  await page.evaluate(user => {
    const win = window as any;
    win.fetch = async () => {
      win.accountCalls.push('PUT');
      return new Promise(resolve => { win.finishNick = () => resolve(Response.json({ ...user, user_metadata: { nickname: 'Antigo' } })); });
    };
  }, userA);
  const input = await openNickname(page);
  await input.fill('Antigo');
  await page.evaluate(() => {
    const win = window as any;
    win.pendingNick = win._saveNicknameFromModal();
    win._saveNicknameFromModal();
  });
  expect(await page.evaluate(() => (window as any).accountCalls)).toEqual(['PUT']);
  await page.evaluate(user => { (window as any).authUser = user; }, userB);
  await openNickname(page);
  await input.fill('Novo');
  await page.evaluate(async () => {
    const win = window as any;
    win.finishNick();
    await win.pendingNick;
  });
  await expect(input).toHaveValue('Novo');
  expect(await page.evaluate(() => (window as any).accountCalls)).toEqual(['PUT']);
  expect(await page.evaluate(() => (window as any).authUser.user_metadata)).toEqual({});
});

test('apelido recusa sessão divergente e resposta de outro dono', async ({ page }) => {
  const input = await openNickname(page);
  await page.evaluate(user => {
    const win = window as any;
    win.accountSession = () => ({ data: { session: { user, access_token: 'other' } } });
    win.fetch = async () => {
      win.accountCalls.push('PUT');
      return Response.json({ ...user, user_metadata: { nickname: 'Novo' } });
    };
  }, userB);
  await input.fill('Novo');
  await input.press('Enter');
  await expect(page.locator('#nicknameModal [role=alert]')).toBeVisible();
  expect(await page.evaluate(() => (window as any).accountCalls)).toEqual([]);
  await page.evaluate(user => {
    (window as any).accountSession = () => ({ data: { session: { user, access_token: 'new' } } });
  }, userA);
  await page.evaluate(() => (window as any)._saveNicknameFromModal());
  expect(await page.evaluate(() => (window as any).accountCalls)).toEqual(['PUT']);
  await expect(input).toHaveValue('Novo');
  await input.press('Escape');
  await expect(input).toBeHidden();
});

test('apelido permite sair se a consulta da sessão travar e descarta a resposta tardia', async ({ page }) => {
  await page.clock.install();
  const input = await openNickname(page);
  await page.evaluate(() => {
    const win = window as any;
    const accountSession = win.accountSession;
    win.accountSession = () => new Promise(resolve => {
      win.finishNickSession = () => resolve(accountSession());
    });
    win.fetch = async () => { win.accountCalls.push('PUT'); throw Error(); };
  });
  await input.fill('Aurora');
  await input.press('Enter');
  await expect(page.locator('#nickSave')).toBeDisabled();
  await page.clock.fastForward(16000);
  await expect(page.locator('#nickSkip')).toBeEnabled();
  await expect(input).toHaveValue('Aurora');
  await page.locator('#nickSkip').click();
  await page.evaluate(() => (window as any).finishNickSession());
  await expect(input).toBeHidden();
  expect(await page.evaluate(() => (window as any).accountCalls)).toEqual([]);
});

test('limpar apelido envia remoção, preserva o nome privado e suporta a sessão antiga', async ({ page }) => {
  const old = { ...userA, user_metadata: { nickname: 'Antigo', full_name: 'Nome privado' } };
  const writes = await mockMetadataSave(page);
  const rankingWrites: unknown[] = [];
  await page.route('**/rest/v1/**', async route => {
    const req = route.request();
    const headers = {
      'Access-Control-Allow-Origin': new URL(page.url()).origin,
      'Access-Control-Allow-Headers': 'apikey, authorization, content-type, prefer',
      'Access-Control-Allow-Methods': 'PATCH, POST, OPTIONS',
    };
    if (req.method() === 'GET') return route.abort();
    if (req.method() !== 'OPTIONS') {
      const url = new URL(req.url());
      rankingWrites.push({
        path: url.pathname, query: [...url.searchParams], method: req.method(),
        authorization: req.headers().authorization, data: req.postDataJSON(),
      });
    }
    return route.fulfill({ status: 204, headers });
  });
  await page.evaluate(user => { (window as any).authUser = user; }, old);
  await openAccount(page);
  await page.locator('#acctNickname').clear();
  await account(page).getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(account(page)).toBeHidden();
  expect(writes[0].metadata).toEqual({ data: { nickname: '', full_name: 'Nome privado', specialty: '' } });
  await expect.poll(() => rankingWrites.length).toBe(2);
  const expected = ['leaderboard', 'profiles_stats'].map(table => ({
    path: '/rest/v1/' + table, query: [['user_id', 'eq.' + userA.id]], method: 'PATCH',
    authorization: 'Bearer ' + token, data: { player_name: 'Anônimo' },
  }));
  expect(rankingWrites).toEqual(expect.arrayContaining(expected));
  await page.evaluate(user => { (window as any).authUser = user; }, old);
  await openAccount(page);
  await expect(page.locator('#acctNickname')).toHaveValue('');
  await expect(page.locator('#acctName')).toHaveValue('Nome privado');
});

test('uma sessão renovada respeita a remoção do apelido feita em outro aparelho', async ({ page }) => {
  const input = await openNickname(page);
  const before = { ...userA, updated_at: '2026-01-01T10:00:00Z' };
  await page.evaluate(user => {
    const win = window as any;
    win.authUser = user;
    win.fetch = async () => Response.json({ ...user, updated_at: '2026-01-01T10:01:00Z', user_metadata: { nickname: 'Aurora' } });
  }, before);
  await input.fill('Aurora');
  await page.locator('#nickSave').click();
  await expect(input).toBeHidden();
  const names = await page.evaluate(user => {
    const win = window as any;
    win.authUser = user;
    const stale = win._accountNickname(win.authUser);
    win.authUser = { ...user, updated_at: '2026-01-01T10:02:00Z', user_metadata: { nickname: '' } };
    return [stale, win._accountNickname(win.authUser), win._rankingPublicName(win.authUser)];
  }, before);
  expect(names).toEqual(['Aurora', '', 'Anônimo']);
});

test('apelido avisa quando a conta foi salva mas o recorde não foi atualizado', async ({ page }) => {
  const input = await openNickname(page);
  await page.evaluate(user => {
    const win = window as any;
    win.fetch = async () => Response.json({ ...user, user_metadata: { nickname: 'Atual' } });
    win.profileStatsPush = async () => true;
    win.syncRankingNickname = async () => false;
    win._toast = (msg: string) => win.accountCalls.push(msg);
  }, userA);
  await input.fill('Atual');
  await input.press('Enter');
  await expect(input).toBeHidden();
  expect(await page.evaluate(() => (window as any).accountCalls.at(-1))).toContain('Ranking');
  expect(await page.evaluate(() => (window as any).authUser.user_metadata.nickname)).toBe('Atual');
});

test('adiar o apelido vale só para aquela conta e novo aviso não substitui a digitação', async ({ page }) => {
  await page.clock.install();
  const input = await openNickname(page);
  await input.fill('Digitando');
  await page.evaluate(() => (window as any)._showNicknameModal(true));
  await expect(input).toHaveValue('Digitando');
  await page.locator('#nickSkip').click();
  await page.evaluate(() => {
    const win = window as any;
    document.getElementById('landingScreen')!.classList.add('hidden');
    document.getElementById('welcomeScreen')!.classList.remove('hidden');
    win._maybePromptNickname();
  });
  await page.clock.fastForward(1200);
  await expect(input).toBeHidden();
  await page.evaluate(user => {
    const win = window as any;
    win.authUser = user;
    win._maybePromptNickname();
  }, userB);
  await page.clock.fastForward(1200);
  await expect(input).toBeVisible();
  await expect(input).toHaveValue('');
});

const account = (page: Page) => page.getByRole('dialog', { name: 'Minha Conta' });

async function openAccount(page: Page) {
  await page.evaluate(() => (window as any).openAccountModal());
  await expect(account(page)).toBeVisible();
}

async function openDelete(page: Page) {
  await openAccount(page);
  await account(page).getByRole('button', { name: /Excluir minha conta/i }).click();
  return page.getByRole('dialog', { name: 'Excluir Conta', exact: true });
}

test('ownerless data is ignored and reopening a different account never exposes saved preferences', async ({ page }) => {
  await page.evaluate(({ key, id }) => {
    localStorage.setItem('nefroquest-account', JSON.stringify({ name: 'Sem dono', phone: '999', city: 'Outra cidade' }));
    localStorage.setItem('nq-identity', 'combat');
    localStorage.setItem(key, JSON.stringify({ phone: '123', city: 'Recife' }));
    localStorage.setItem('nq-identity:' + id, 'study');
  }, { key: key(userA.id), id: userA.id });
  await openAccount(page);
  await expect(account(page).getByLabel(/Telefone/)).toHaveValue('123');
  await expect(account(page).getByLabel('Modo preferido')).toHaveCount(0);

  await page.evaluate(user => { (window as any).authUser = user; }, userB);
  await expect(account(page)).toBeHidden();
  await openAccount(page);
  await expect(account(page).getByLabel('Email')).toHaveValue(userB.email);
  await expect(account(page).getByLabel(/Nome completo/)).toHaveValue('');
  await expect(account(page).getByLabel(/Telefone/)).toHaveValue('');
  await expect(account(page).getByLabel('Cidade')).toHaveValue('');
  await expect(account(page).getByLabel('Modo preferido')).toHaveCount(0);

  await page.evaluate(user => { (window as any).authUser = user; }, userA);
  await openAccount(page);
  await expect(account(page).getByLabel(/Telefone/)).toHaveValue('123');
  await expect(account(page).getByLabel('Cidade')).toHaveValue('Recife');
});

test('salvar a conta preserva o modo do navegador e a preferência antiga editada em outra aba', async ({ page }) => {
  await mockMetadataSave(page);
  await page.evaluate(id => {
    (window as any).syncRankingNickname = async () => true;
    localStorage.setItem('nq-identity:' + id, 'combat');
  }, userA.id);
  await openAccount(page);
  await page.evaluate(id => {
    localStorage.setItem('nq-identity:' + id, 'study');
    localStorage.setItem('nq-experience-v1', 'journey');
  }, userA.id);
  await account(page).getByLabel(/Nome completo/).fill('Teste');
  await account(page).getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(account(page)).toBeHidden();
  expect(await page.evaluate(id => [
    localStorage.getItem('nq-identity:' + id), localStorage.getItem('nq-experience-v1')
  ], userA.id)).toEqual(['study', 'journey']);
});

test('deletion fails visibly, blocks duplicate sends and keeps the current session and preferences', async ({ page }) => {
  await page.evaluate(key => {
    localStorage.setItem(key, JSON.stringify({ phone: '123' }));
    const win = window as any;
    win.accountDelete = () => new Promise(resolve => { win.finishAccountDelete = resolve; });
  }, key(userA.id));
  const confirm = await openDelete(page);
  const submit = confirm.getByRole('button', { name: /Sim, excluir/ });
  await submit.click();
  await expect(submit).toBeDisabled();
  await page.evaluate(() => (window as any).executeDeleteAccount());
  await page.keyboard.press('Escape');
  await expect(confirm).toBeVisible();
  await page.evaluate(() => (window as any).finishAccountDelete({ data: null, error: { message: 'falha simulada' } }));
  await expect(confirm.getByRole('status')).toContainText('Não foi possível confirmar');
  await expect(submit).toBeEnabled();
  expect(await page.evaluate(key => ({
    owner: (window as any).authUser?.id,
    phone: JSON.parse(localStorage.getItem(key) || '{}').phone,
    calls: (window as any).accountCalls
  }), key(userA.id))).toEqual({
    owner: userA.id, phone: '123',
    calls: [{ name: 'delete-account', options: {
      body: { userId: userA.id }, headers: { Authorization: 'Bearer ' + token }
    } }]
  });
});

test('confirmed deletion removes only the matching local preferences and ends that session', async ({ page }) => {
  await page.evaluate(({ a, b, id }) => {
    localStorage.setItem(a, '{}');
    localStorage.setItem(b, JSON.stringify({ city: 'Recife' }));
    localStorage.setItem('nq-identity:' + id, 'study');
    (window as any).accountDelete = async () => ({ data: { deleted: true, userId: id }, error: null });
  }, { a: key(userA.id), b: key(userB.id), id: userA.id });
  const confirm = await openDelete(page);
  await confirm.getByRole('button', { name: /Sim, excluir/ }).click();
  await expect(confirm).toHaveCount(0);
  await expect(page.getByText('Conta excluída.', { exact: true })).toBeVisible();
  expect(await page.evaluate(({ a, b, id }) => ({
    a: localStorage.getItem(a), b: JSON.parse(localStorage.getItem(b) || '{}').city,
    mode: localStorage.getItem('nq-identity:' + id),
    owner: (window as any).authUser,
    loggedOut: (window as any).accountCalls.includes('logout')
  }), { a: key(userA.id), b: key(userB.id), id: userA.id })).toEqual({
    a: null, b: 'Recife', mode: null, owner: null, loggedOut: true
  });
});

test('a late confirmation for the old account cannot sign out the new account', async ({ page }) => {
  await page.evaluate(({ a, b }) => {
    localStorage.setItem(a, '{}');
    localStorage.setItem(b, JSON.stringify({ phone: '456' }));
    const win = window as any;
    win.accountDelete = () => new Promise(resolve => { win.finishAccountDelete = resolve; });
  }, { a: key(userA.id), b: key(userB.id) });
  const confirm = await openDelete(page);
  await confirm.getByRole('button', { name: /Sim, excluir/ }).click();
  await expect.poll(() => page.evaluate(() => typeof (window as any).finishAccountDelete)).toBe('function');
  await page.evaluate(({ user, id }) => {
    const win = window as any;
    win.authUser = user;
    win.finishAccountDelete({ data: { deleted: true, userId: id }, error: null });
  }, { user: userB, id: userA.id });
  await expect(confirm).toHaveCount(0);
  await expect.poll(() => page.evaluate(key => localStorage.getItem(key), key(userA.id))).toBeNull();
  await openAccount(page);
  await expect(account(page).getByLabel('Email')).toHaveValue(userB.email);
  await expect(account(page).getByLabel(/Telefone/)).toHaveValue('456');
  expect(await page.evaluate(() => (window as any).accountCalls.includes('logout'))).toBe(false);
});

test('a change in the SDK session is respected even before the account callback arrives', async ({ page }) => {
  await page.evaluate(({ oldId, newUser, key }) => {
    localStorage.setItem(key, '{}');
    const win = window as any;
    win.accountDelete = async () => {
      win.accountSession = () => ({ data: { session: { user: newUser, access_token: 'new-session-token' } }, error: null });
      return { data: { deleted: true, userId: oldId }, error: null };
    };
  }, { oldId: userA.id, newUser: userB, key: key(userA.id) });
  const confirm = await openDelete(page);
  await confirm.getByRole('button', { name: /Sim, excluir/ }).click();
  await expect(confirm).toHaveCount(0);
  await expect(page.getByText(/Conta excluída no servidor/)).toBeVisible();
  expect(await page.evaluate(() => ({
    sdkOwner: (window as any).accountSession().data.session.user.id,
    loggedOut: (window as any).accountCalls.includes('logout')
  }))).toEqual({ sdkOwner: userB.id, loggedOut: false });
});

async function mockMetadataSave(page: Page) {
  const writes: { token?: string; metadata: unknown }[] = [];
  await page.route('**/auth/v1/user', async route => {
    const headers = {
      'Access-Control-Allow-Origin': new URL(page.url()).origin,
      'Access-Control-Allow-Headers': 'apikey, authorization, content-type',
      'Access-Control-Allow-Methods': 'PUT, OPTIONS',
    };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    writes.push({ token: route.request().headers().authorization, metadata: route.request().postDataJSON() });
    return route.fulfill({ status: 200, json: { ...userA, user_metadata: route.request().postDataJSON().data }, headers });
  });
  return writes;
}

test('a pending save blocks another save by the same owner and keeps the confirmed nickname through stale session metadata', async ({ page }) => {
  const oldUser = { ...userA, user_metadata: { nickname: 'Antes' } };
  const writes = await mockMetadataSave(page);
  await page.evaluate(user => {
    const win = window as any;
    win.authUser = user;
    win.accountProfileSave = () => new Promise(resolve => { win.finishProfileSave = resolve; });
  }, oldUser);
  await openAccount(page);
  await account(page).getByLabel(/Apelido/).fill('Depois');
  await account(page).getByLabel(/Telefone/).fill('12345678');
  await account(page).getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect.poll(() => page.evaluate(() => typeof (window as any).finishProfileSave)).toBe('function');
  await account(page).getByRole('button', { name: 'Cancelar', exact: true }).click();
  await page.evaluate(() => (window as any).openAccountModal());
  await expect(account(page)).toBeHidden();
  await page.evaluate(() => (window as any).finishProfileSave({ error: null }));
  await expect.poll(() => page.evaluate(key =>
    JSON.parse(localStorage.getItem(key) || '{}').nicknameConfirmation?.value, key(userA.id))).toBe('Depois');
  expect(writes).toEqual([{ token: 'Bearer ' + token, metadata: { data: {
    full_name: '', specialty: '', nickname: 'Depois'
  } } }]);
  await page.evaluate(user => { (window as any).authUser = user; }, oldUser);
  await openAccount(page);
  await expect(account(page).getByLabel(/Apelido/)).toHaveValue('Depois');
});

test('saving a nickname preserves unknown cloud profile fields and can clear a known phone', async ({ page }) => {
  await mockMetadataSave(page);
  await page.evaluate(() => {
    const win = window as any;
    win.accountProfileSave = async (row: object) => { win.accountCalls.push(row); return { error: null }; };
  });
  await openAccount(page);
  await account(page).getByLabel(/Apelido/).fill('Apelido de teste');
  await account(page).getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(account(page)).toBeHidden();
  expect(await page.evaluate(key => {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    return { hasPhone: Object.hasOwn(saved, 'phone'), hasCity: Object.hasOwn(saved, 'city'), profileWrites: (window as any).accountCalls };
  }, key(userA.id))).toEqual({ hasPhone: false, hasCity: false, profileWrites: [] });
  await page.evaluate(key => {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    localStorage.setItem(key, JSON.stringify({ ...saved, phone: '12345678' }));
  }, key(userA.id));
  await openAccount(page);
  await expect(account(page).getByLabel(/Telefone/)).toHaveValue('12345678');
  await account(page).getByLabel(/Telefone/).clear();
  await account(page).getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(account(page)).toBeHidden();
  expect(await page.evaluate(() => (window as any).accountCalls)).toEqual([{ id: userA.id, phone: '' }]);
});
