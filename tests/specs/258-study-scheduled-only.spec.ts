import {test, expect, type Page} from '@playwright/test';

// Persisted schedules against the actual published bank/catalog. No product
// function, question bank, catalog or scheduler is replaced.
const SR = 'nefroquest-sr-data', STUDY = 'nefroquest-study-state';
const PROGRESS = ['nefroquest-save', 'nefroquest-save-v7', 'nefroquest-stats',
  'nefroquest-detailed-stats', 'nefroquest-mastered', 'nefroquest-mastered-ids',
  'unlockedArticles', 'nq-unlocked-refs', SR];
const evidence = new WeakMap<Page, {errors: string[]; nonGet: string[]}>();
test.use({serviceWorkers: 'block', contextOptions: {reducedMotion: 'reduce'}});

test.beforeEach(async ({page, context, baseURL}) => {
  const origin = new URL(baseURL || 'http://localhost:5500').origin;
  expect(['localhost', '127.0.0.1', 'nefroquest.com']).toContain(new URL(origin).hostname);
  const report = {errors: [] as string[], nonGet: [] as string[]}; evidence.set(page, report);
  page.on('pageerror', error => report.errors.push(error.message));
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (request.method() !== 'GET') { report.nonGet.push(request.method() + ' ' + url.origin + url.pathname); return route.abort(); }
    return url.origin === origin && !['font', 'media'].includes(request.resourceType())
      ? route.continue() : route.abort();
  });
  await page.goto('/jogar/', {waitUntil: 'domcontentloaded'});
  await page.locator('[data-portal-route="guest"]').click();
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  await page.waitForFunction(() => typeof (window as any)._loadTopics === 'function');
  await page.evaluate(() => (window as any)._loadTopics());
  await page.waitForFunction(() => (window as any).questionBank?.length === 1035 && !!(window as any).questionRevisionCatalog);
  expect(await page.evaluate(() => (window as any).authUser)).toBeNull();
});
test.afterEach(async ({page}, info) => {
  await info.attach('scheduled-study-native-runtime', {contentType: 'application/json',
    body: JSON.stringify({...evidence.get(page), viewport: page.viewportSize(), status: info.status})});
  expect(evidence.get(page)?.errors).toEqual([]);
  expect(evidence.get(page)?.nonGet).toEqual([]);
});

async function openHub(page: Page) {
  await page.locator('[data-atrium-route="modes"]').click();
  await page.locator('[data-mode-route="study"]:visible').click();
  await expect(page.locator('.study-mode-popup')).toBeVisible();
}
const reviewCard = (page: Page) => page.locator('.nq-study-choices > section').filter({has: page.getByRole('heading', {name: 'Revisão espaçada', exact: true})});
async function progress(page: Page) {
  return page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), PROGRESS);
}
async function seedSchedules(page: Page, kind: 'future' | 'mixed') {
  return page.evaluate(({kind, key}) => {
    const topics = (0, eval)('topics') as any[];
    const drc = topics.filter(q => q.cat === 'drc'), dialysis = topics.find(q => q.cat === 'dialise');
    if (drc.length < 2 || !dialysis) throw Error('Actual published categories are required');
    const today = new Date().setHours(0, 0, 0, 0), card = (due: number) =>
      ({S: 3, D: 5, due, interval: 3, last: today - 3 * 86400000, reps: 2, lapses: 0});
    const cards = kind === 'future' ? {[drc[0].qid]: card(today + 1)} : {
      [drc[0].qid]: card(today), [dialysis.qid]: card(today - 86400000),
      [drc[1].qid]: card(today + 1), 'not-a-published-question': card(today - 86400000),
    };
    const raw = JSON.stringify(cards); localStorage.setItem(key, raw);
    return {raw, due: kind === 'mixed' ? [drc[0].qid, dialysis.qid].sort() : [], selectedDue: drc[0].qid};
  }, {kind, key: SR});
}
async function queue(page: Page) {
  return page.evaluate(() => (0, eval)('studyModeQuestions.map(q => q.qid || q.id).sort()'));
}
async function expectActiveQueue(page: Page, ids: string[]) {
  await expect(page.locator('#studyOptions button')).toHaveCount(4);
  expect(await queue(page)).toEqual(ids);
  await expect(page.locator('#studyModePage').getByRole('heading', {name: 'Revisão agendada', exact: true})).toBeVisible();
}

test('a fresh user has no scheduled review and can still enter the twenty-question free-study pool', async ({page}) => {
  const before = await progress(page);
  await openHub(page);
  await expect(reviewCard(page)).toContainText('Nenhuma revisão agendada para agora');
  await expect(reviewCard(page)).not.toContainText('1035');
  await expect(reviewCard(page).getByRole('button', {name: 'Revisar agora', exact: true})).toBeDisabled();
  expect(await page.evaluate(() => (0, eval)('getSRDueQuestions(topics).length'))).toBe(1035);
  expect(await page.evaluate(() => (0, eval)('getSRScheduledDueQuestions(topics).length'))).toBe(0);
  await page.getByRole('button', {name: 'Iniciar estudo livre', exact: true}).click();
  await expect(page.locator('#studyOptions button')).toHaveCount(4);
  expect(await queue(page)).toHaveLength(20);
  expect(await progress(page)).toEqual(before);
});

test('future-only schedules and an older session stay preserved across every zero-review entry', async ({page}) => {
  await seedSchedules(page, 'future');
  const expired = await page.evaluate(key => {
    const w = window as any, qid = w.questionBank[0].id;
    const current = w.questionRevisionCatalog.current(qid, 'study');
    const question = w.NQAnswers.present(current.source, {preserveOrder: true});
    const raw = JSON.stringify({questions: [qid], index: 0, correct: 2, wrong: 1, axisStats: {},
      savedAt: Date.now() - 25 * 3600000, presentationVersion: 1,
      presentations: [{id: qid, question, answer: null, revisionBinding: current.binding}]});
    localStorage.setItem(key, raw); return raw;
  }, STUDY);
  const before = await progress(page);
  await openHub(page);
  await expect(reviewCard(page)).toContainText('Nenhuma revisão agendada para agora');
  await expect(reviewCard(page).getByRole('button', {name: 'Revisar agora', exact: true})).toBeDisabled();
  await expect(page.locator('.nq-study-resume')).toContainText('Sessão em andamento');
  await expect(page.locator('.nq-study-resume').getByRole('button', {name: 'Retomar estudo'})).toBeVisible();
  // The selected/all entry points remain public legacy routes. The hub and
  // dashboard routes are exercised by native clicks in the following cases.
  for (const action of ['startSRStudyMode', 'startSRReviewAll', 'startSRStudyAllMode', 'startScheduledSRStudyMode']) {
    await page.evaluate(action => (window as any)[action](), action);
    await expect(page.locator('#studyModePage')).toHaveCount(0);
    expect(await page.evaluate(key => localStorage.getItem(key), STUDY)).toBe(expired);
    expect(await progress(page)).toEqual(before);
  }
  await page.locator('.study-mode-popup [data-action="closeStudySetup"]').click();
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  expect(await page.evaluate(() => document.getElementById('welcomeScreen')!.inert)).toBe(false);
  expect(await page.evaluate(key => localStorage.getItem(key), STUDY)).toBe(expired);
});

test('the native review button starts exactly the two due schedules, excluding unseen, future and orphan cards', async ({page}) => {
  const fixture = await seedSchedules(page, 'mixed'), before = await progress(page);
  await openHub(page);
  await expect(reviewCard(page)).toContainText('2 questões agendadas para revisar agora');
  await reviewCard(page).getByRole('button', {name: 'Revisar agora', exact: true}).click();
  await expectActiveQueue(page, fixture.due);
  expect(await progress(page)).toEqual(before);
  await page.getByRole('button', {name: 'Pausar e voltar', exact: true}).click();
  await expect(page.locator('#studyModePage')).toHaveCount(0);
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  expect(await page.evaluate(() => document.getElementById('welcomeScreen')!.inert)).toBe(false);
  expect(await progress(page)).toEqual(before);
  await openHub(page);
  await expect(reviewCard(page)).toContainText('2 questões agendadas para revisar agora');
  expect(await page.evaluate(key => localStorage.getItem(key), SR)).toBe(fixture.raw);
});

test('concluir uma revisão pelo teclado leva o foco ao resultado e reiniciar devolve a região da questão', async ({page}, info) => {
  const {selectedDue} = await seedSchedules(page, 'mixed');
  await page.evaluate(({key, id}) => {
    const cards = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({[id]: cards[id]}));
  }, {key: SR, id: selectedDue});
  if (info.project.name === 'mobile') {
    await page.setViewportSize({width: 320, height: 800});
    await page.addStyleTag({content: 'html { font-size: 32px !important; }'});
  }
  await openHub(page);
  await reviewCard(page).getByRole('button', {name: 'Revisar agora', exact: true}).click();
  await expectActiveQueue(page, [selectedDue]);
  await page.locator('#studyOptions button').first().press('Enter');
  await page.getByRole('button', {name: 'Ver Resultados', exact: true}).press('Enter');

  const title = page.getByRole('heading', {name: 'Estudo concluído', exact: true});
  await expect(title).toBeFocused();
  const result = page.getByRole('region', {name: 'Estudo concluído', exact: true});
  await expect(result.getByRole('heading', {name: 'Estudo concluído', exact: true})).toBeVisible();
  await expect(page.getByRole('region', {name: 'Questão atual', exact: true})).toHaveCount(0);
  await expect.poll(() => title.evaluate(el => {
    const bounds = el.getBoundingClientRect();
    const area = el.closest('section')!;
    return bounds.top >= 0 && bounds.bottom <= innerHeight && bounds.left >= 0 &&
      bounds.right <= innerWidth && area.scrollWidth <= area.clientWidth + 1;
  })).toBe(true);

  await result.getByRole('button', {name: 'Estudar Novamente', exact: true}).press('Enter');
  await expect(title).toHaveCount(0);
  await expect(page.getByRole('region', {name: 'Questão atual', exact: true}).locator('#studyOptions button')).toHaveCount(4);
  await expect(page.getByRole('button', {name: 'Pausar e voltar', exact: true})).toBeFocused();
});

test('avançar em uma revisão em andamento conserva o foco na região da próxima questão', async ({page}) => {
  const fixture = await seedSchedules(page, 'mixed');
  await openHub(page);
  await reviewCard(page).getByRole('button', {name: 'Revisar agora', exact: true}).click();
  await expectActiveQueue(page, fixture.due);
  await page.locator('#studyOptions button').first().press('Enter');
  await page.getByRole('button', {name: 'Próxima Questão', exact: true}).press('Enter');
  await expect(page.locator('#studyProgress')).toHaveText('2');
  await expect(page.getByRole('region', {name: 'Questão atual', exact: true})).toBeFocused();
  await expect(page.getByRole('heading', {name: 'Estudo concluído', exact: true})).toHaveCount(0);
});

test('selected-axis review counts and selects only scheduled due questions in that axis', async ({page}) => {
  const fixture = await seedSchedules(page, 'mixed'), before = await progress(page);
  await openHub(page);
  await page.getByRole('button', {name: 'Selecionar Temas', exact: true}).click();
  await page.getByRole('button', {name: 'Nenhum', exact: true}).click();
  await page.locator('#axis-card-drc').click();
  expect(await page.evaluate(() => (0, eval)('getSRDueCount()'))).toBe(1);
  // This legacy entry has no visible selector button; use its real exported
  // function after selecting axes with the native controls, without replacing it.
  await page.evaluate(() => (window as any).startSRStudyMode());
  await expectActiveQueue(page, [fixture.selectedDue]);
  expect(await progress(page)).toEqual(before);
});

test('the native Dashboard review action agrees with the study queue and returns to the Dashboard', async ({page}) => {
  const fixture = await seedSchedules(page, 'mixed'), before = await progress(page);
  await page.locator('[data-atrium-route="dashboard"]').click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  const review = page.locator('#nqdPane-overview [data-action-kind="review"]');
  await expect(review).toContainText('2 questões para revisar');
  await review.getByRole('button', {name: 'Revisar agora', exact: true}).click();
  await expectActiveQueue(page, fixture.due);
  expect(await progress(page)).toEqual(before);
  await page.getByRole('button', {name: 'Pausar e voltar', exact: true}).click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  expect(await progress(page)).toEqual(before);
});

for (const release of ['17.11', '17.27']) {
test('an ambiguous saved study ' + release + ' remains consult-only after a material update while zero scheduled reviews do not invent a new session', async ({page}) => {
  const original = await page.evaluate(({key, release}) => {
    const w = window as any;
    const old = w.NQQuestionRevisionHistory.find((row: any) => row.qid === '5530b59c' && row.release === release);
    const companion = w.NQQuestionRevisionHistory.find((row: any) => row.qid === '5530b59c' && row.release === (release === '17.11' ? '17.27' : '17.11'));
    if (!old || !companion) throw Error('Both actual published card-only archives are required');
    const current = w.questionRevisionCatalog.current(old.qid, 'study');
    const digest = w.NQQuestionRevisions.digest;
    if (digest(old.sources.study) !== digest(companion.sources.study) || old.recordRevision === companion.recordRevision ||
        digest(current.source) === digest(old.sources.study)) throw Error('Expected two distinct past bindings and a separate material current revision');
    const question = w.NQAnswers.present(old.sources.study, {preserveOrder: true});
    if (w.questionRevisionCatalog.inspect(question, {profile: 'study'}).status !== 'ambiguous')
      throw Error('The actual past source must remain ambiguous without its binding');
    const raw = JSON.stringify({questions: [old.qid], index: 0, correct: 2, wrong: 1, axisStats: {},
      savedAt: Date.now(), presentationVersion: 1,
      presentations: [{id: old.qid, question, answer: null}]});
    localStorage.setItem(key, raw); return raw;
  }, {key: STUDY, release});
  const before = await progress(page);
  await openHub(page);
  await expect(reviewCard(page).getByRole('button', {name: 'Revisar agora', exact: true})).toBeDisabled();
  await page.getByRole('button', {name: 'Retomar estudo', exact: true}).click();
  await expect(page.locator('#studyRevisionHold')).toContainText('Não foi possível identificar uma única revisão');
  await expect(page.locator('#studyModePage')).toHaveCount(0);
  expect(await page.evaluate(key => localStorage.getItem(key), STUDY)).toBe(original);
  expect(await progress(page)).toEqual(before);
  await page.locator('.study-mode-popup [data-action="closeStudySetup"]').click();
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  expect(await page.evaluate(key => localStorage.getItem(key), STUDY)).toBe(original);
});
}

for (const mixed of [false, true]) test('Dashboard and Study reject malformed schedules' + (mixed ? ' beside real due cards' : ' without inventing a review'), async ({page}) => {
  const fixture = await page.evaluate(({key, mixed}) => {
    const published = (0, eval)('topics') as any[], today = new Date().setHours(0, 0, 0, 0);
    const card = (due: unknown) => ({due, S: 3, D: 5, reps: 2, interval: 3, last: today - 3 * 86400000});
    const invalid = [null, '', '  ', false, [], {valueOf: null, toString: null}, undefined];
    const cards: Record<string, any> = Object.fromEntries(invalid.map((due, index) => [published[index].qid, card(due)]));
    cards[published[7].qid] = [];
    cards[published[8].qid] = card(today + 86400000);
    const due = mixed ? [published[9].qid, published[10].qid].sort() : [];
    if (mixed) { cards[published[9].qid] = card(today); cards[published[10].qid] = card(String(today - 86400000)); }
    cards['not-a-published-question'] = card(today);
    const raw = JSON.stringify(cards); localStorage.setItem(key, raw); return {due, raw};
  }, {key: SR, mixed});
  const before = await progress(page);
  await page.locator('[data-atrium-route="dashboard"]').click();
  await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
  const review = page.locator('#nqdPane-overview [data-action-kind="review"]');
  if (mixed) {
    await expect(review).toContainText('2 questões para revisar');
    await review.getByRole('button', {name: 'Revisar agora', exact: true}).click();
    await expectActiveQueue(page, fixture.due);
    expect(await progress(page)).toEqual(before);
    await page.getByRole('button', {name: 'Pausar e voltar', exact: true}).click();
    await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
    await expect(page.locator('#nqdPane-overview .nqd-next-action')).toHaveCount(1);
    await expect(page.locator('#nqdPane-overview .nqd-next-action')).toHaveAttribute('data-action-kind', 'study');
    await expect(page.locator('#nqdPane-overview [data-action="_dashStartSRStudy"]')).toHaveText(/Revisar 2 vencidas/);
  } else {
    await expect(review).toHaveCount(0);
    await expect(page.locator('#nqdPane-overview [data-overview-section="review"] .nqd-metric-value').first()).toHaveText('0');
    expect(await page.evaluate(() => (0, eval)('getSRScheduledDueQuestions(topics).length'))).toBe(0);
  }
  expect(await progress(page)).toEqual(before);
  expect(await page.evaluate(key => localStorage.getItem(key), SR)).toBe(fixture.raw);
});

test('a entrada desktop concentra o aviso, três escolhas e o total de revisão em uma coluna', async ({page}, info) => {
  test.skip(info.project.name !== 'chromium', 'Validação do layout desktop; o mobile conserva a apresentação anterior.');
  await page.setViewportSize({width: 1280, height: 760});
  await seedSchedules(page, 'mixed');
  await page.evaluate(key => {
    const w = window as any, qid = w.questionBank[0].id;
    const current = w.questionRevisionCatalog.current(qid, 'study');
    const question = w.NQAnswers.present(current.source, {preserveOrder: true});
    // Uma sessão encerrada mantém o aviso. A idade, por si só, permite retomar.
    localStorage.setItem(key, JSON.stringify({questions: [qid], index: 1, correct: 1, wrong: 0, axisStats: {},
      savedAt: Date.now(), presentationVersion: 1,
      presentations: [{id: qid, question, answer: null, revisionBinding: current.binding}]}));
  }, STUDY);
  const before = await progress(page);
  await openHub(page);
  const hub = page.locator('.nq-study-hub');
  const cards = hub.locator('.nq-study-choices > section');
  const notice = hub.getByRole('status');
  await expect(notice).toContainText('Sessão salva preservada');
  await expect(cards).toHaveCount(3);
  await expect(hub.locator('.nq-study-choice-icon:visible')).toHaveCount(3);
  await expect(reviewCard(page).locator('.nq-study-due.has-due')).toHaveText('2 questões agendadas para revisar agora');
  const layout = await hub.evaluate(el => {
    const rows = [...el.querySelectorAll('.nq-study-choices > section')].map(row => {
      const box = row.getBoundingClientRect();
      const button = row.querySelector('button')!.getBoundingClientRect();
      return {left: box.left, top: box.top, bottom: box.bottom, right: box.right, buttonRight: button.right};
    });
    return {rows, statusHeight: el.querySelector('[role="status"]')!.getBoundingClientRect().height, viewportHeight: innerHeight};
  });
  expect(layout.statusHeight).toBeLessThan(88);
  for (const [i, row] of layout.rows.entries()) {
    expect(row.left).toBeCloseTo(layout.rows[0].left, 0);
    expect(row.buttonRight).toBeLessThan(row.right);
    if (i) expect(row.top).toBeGreaterThan(layout.rows[i - 1].bottom);
  }
  expect(layout.rows[2].bottom).toBeLessThan(layout.viewportHeight);
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1280);
  expect(await progress(page)).toEqual(before);
});

const rawStudy = (page: Page) => page.evaluate(key => localStorage.getItem(key), STUDY);
const replaceChoice = (page: Page) => page.locator('[data-study-resume-choice]');

for (const route of ['Estudo livre', 'Revisão no Estudo', 'Revisão no Painel'] as const) {
  test(route + ' protege a sessão antiga antes de gravar uma fila nova', async ({page}) => {
    const {due} = await seedSchedules(page, 'mixed');
    const expired = await page.evaluate(key => {
      const w = window as any, qid = w.questionBank[0].id;
      const current = w.questionRevisionCatalog.current(qid, 'study');
      const raw = JSON.stringify({questions: [qid], index: 0, correct: 0, wrong: 0,
        savedAt: Date.now() - 86400001, presentationVersion: 1,
        presentations: [{id: qid, question: w.NQAnswers.present(current.source), answer: null, revisionBinding: current.binding}]});
      localStorage.setItem(key, raw); return raw;
    }, STUDY);
    const before = await progress(page);
    const open = async () => {
      if (route === 'Revisão no Painel') {
        await page.locator('#nqdPane-overview [data-action="_dashContinueStudy"]').waitFor({state: 'visible'});
        await page.locator('#nqdPane-overview [data-overview-section="review"] [data-action="_dashStartSRStudy"]').click();
      } else {
        await page.locator(route === 'Estudo livre' ? '[data-action="startFreeStudyMode"]' : '[data-action="startSRStudyAllMode"]').click();
      }
      await expect(replaceChoice(page)).toContainText('Você pode retomar a sessão anterior.');
      await expect(replaceChoice(page).getByRole('button', {name: 'Retomar estudo'})).toBeVisible();
      await expect(page.locator('#studyModePage')).toHaveCount(0);
      expect(await rawStudy(page)).toBe(expired);
    };
    if (route === 'Revisão no Painel') {
      await page.locator('[data-atrium-route="dashboard"]').click();
      await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
    } else await openHub(page);
    await open();
    await replaceChoice(page).getByRole('button', {name: 'Cancelar', exact: true}).click();
    await expect(replaceChoice(page)).toHaveCount(0);
    if (route === 'Revisão no Painel') await expect(page.locator('#nqDashboard')).toHaveAttribute('data-dashboard-state', 'ready');
    expect(await rawStudy(page)).toBe(expired);
    await open();
    await replaceChoice(page).getByRole('button', {name: 'Iniciar nova sessão', exact: true}).click();
    await expect(page.locator('#studyOptions button:not(:disabled)')).toHaveCount(4);
    if (route === 'Estudo livre') expect(await queue(page)).toHaveLength(20);
    else await expectActiveQueue(page, due);
    expect(await rawStudy(page)).not.toBe(expired);
    expect(await progress(page)).toEqual(before);
  });
}

test('confirmação antiga não vale para a sessão que outra aba acabou de avançar', async ({page, context}) => {
  await openHub(page);
  await page.locator('[data-action="startFreeStudyMode"]').click();
  await expect(page.locator('#studyOptions button')).toHaveCount(4);
  await page.locator('#studyOptions button').first().click();
  await page.getByRole('button', {name: 'Pausar e voltar', exact: true}).click();
  const pause = await rawStudy(page);
  await openHub(page);
  await page.locator('[data-action="startFreeStudyMode"]').click();
  const notice = replaceChoice(page);
  await expect(notice).toContainText('Você tem um estudo em andamento');
  expect(await rawStudy(page)).toBe(pause);

  const other = await context.newPage();
  await other.goto('/jogar/', {waitUntil: 'domcontentloaded'});
  // The two tabs share the guest session. Wait for automatic entry instead
  // of clicking the transient Portal while the session is being restored.
  expect(await other.evaluate(() => localStorage.getItem('nq_guest_mode'))).toBe('1');
  await expect(other.locator('#welcomeScreen')).toBeVisible();
  await openHub(other);
  await other.locator('[data-action="resumeSavedStudyMode"]:visible').click();
  await expect(other.locator('#studyProgress')).toHaveText('2');
  await other.locator('#studyOptions button').first().click();
  await expect(other.locator('#studyFeedback')).toBeVisible();
  const latest = await rawStudy(other);
  expect(latest).not.toBe(pause);

  await notice.getByRole('button', {name: 'Iniciar nova sessão'}).click();
  await expect(notice).toContainText('mudou em outra aba');
  expect(await rawStudy(page)).toBe(latest);
  await expect(page.locator('#studyModePage')).toHaveCount(0);
  await notice.getByRole('button', {name: 'Iniciar nova sessão'}).click();
  await expect(page.locator('#studyOptions button:not(:disabled)')).toHaveCount(4);
  const fresh = JSON.parse((await rawStudy(page))!);
  expect(fresh.index).toBe(0);
  expect(fresh.presentations.every((p: any) => p.answer === null)).toBe(true);
  await other.close();
});
