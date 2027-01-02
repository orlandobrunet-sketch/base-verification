import { characterIntro, confirmCharacterStart } from '../helpers/cinema';
import { createHash } from 'node:crypto';
import { test, expect, type Page, type TestInfo } from '@playwright/test';

// Published archive and separate technical fixtures. Product scripts run intact in Chromium.
const CAMPAIGN = 'nefroquest-save-v7', EXAM = 'nefroquest-exam-state';
const STUDY = 'nefroquest-study-state', OFFLINE = 'nefroquest-offline-study-state';
const progressKeys = ['nefroquest-stats', 'nefroquest-detailed-stats', 'nefroquest-sr-data',
  'nefroquest-mastered', 'nefroquest-mastered-ids', 'unlockedArticles', 'nq-unlocked-refs'];
const runtimeErrors = new WeakMap<Page, string[]>();
const blockedRequests = new WeakMap<Page, { method: string; origin: string; path: string }[]>();
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' }, deviceScaleFactor: 1 });
test.setTimeout(90000);
test.beforeEach(async ({ page, context }, info) => {
  // O perfil WebKit também emula um telefone, mesmo quando tem outro nome.
  const mobile = !!info.project.use.isMobile;
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  await page.setViewportSize(viewport);
  const errors: string[] = []; runtimeErrors.set(page, errors); page.on('pageerror', error => errors.push(error.message));
  const blocked: { method: string; origin: string; path: string }[] = []; blockedRequests.set(page, blocked);
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (['localhost', '127.0.0.1'].includes(url.hostname) && request.method() === 'GET') return route.continue();
    blocked.push({ method: request.method(), origin: url.origin, path: url.pathname });
    return route.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('pwa-dismissed', '1');
    Object.defineProperty(crypto, 'getRandomValues', { configurable: true,
      value: (values: Uint32Array) => { values.fill(0); return values; } });
  });
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof (window as any)._loadTopics === 'function');
  await guest(page);
  await page.evaluate(() => (window as any)._loadTopics());
});
test.afterEach(async ({ page }, info) => {
  await info.attach('question-revision-runtime', { contentType: 'application/json', body: JSON.stringify({
    browserVersion: page.context().browser()?.version(), viewport: page.viewportSize(),
    errors: runtimeErrors.get(page), blockedRequests: blockedRequests.get(page), url: page.url(), title: info.title, status: info.status,
    storageWrites: await page.evaluate(() => (window as any).__revisionStorageWrites || null)
  }, null, 2) });
  if (info.status === info.expectedStatus) expect(runtimeErrors.get(page)).toEqual([]);
});

async function guest(page: Page) {
  await page.waitForFunction(() => typeof (window as any).playAsGuest === 'function');
  const control = page.locator('#landingScreen [data-action="playAsGuest"]:visible').first();
  // Na recarga a sessão de visitante abre o Átrio sozinha. O botão do portal
  // pode aparecer por apenas um quadro e sumir antes do clique.
  const returning = await page.evaluate(() => localStorage.getItem('nq_guest_mode') === '1');
  if (!returning) await control.click();
  await expect(page.locator('#welcomeScreen')).toBeVisible();
  if (await page.locator('#identityOverlay').isVisible())
    await page.locator('[data-action="_pickIdentity"][data-arg="combat"]').click();
}
async function begin(page: Page) {
  await page.locator('#welcomeScreen [data-action="startNewFromWelcome"]').click();
  await page.locator('.difficulty-card[data-diff-key="normal"]').click();
  await page.locator('#diffConfirmBtn').click();
  await page.locator('#charSelectModal [data-action="selectCharacter"][data-arg="nephros"]').click();
  await confirmCharacterStart(page);
  await expect(page.locator('#mainApp')).toBeVisible();
  await page.waitForFunction(() => (0, eval)('state.gameStarted && !!state.current && !_loadingNextQuestion'));
}
async function bytes(page: Page, key: string) {
  return page.evaluate(({ key, keys }) => ({ raw: localStorage.getItem(key),
    progress: Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)])) }), { key, keys: progressKeys });
}
function installStorageWriteProbe(keys: string[]) {
  const w = window as any, set = Storage.prototype.setItem, remove = Storage.prototype.removeItem;
  w.__revisionStorageWrites = [];
  Storage.prototype.setItem = function (key, value) {
    if (this === localStorage && keys.includes(key)) w.__revisionStorageWrites.push({ action: 'set', key, value });
    return set.call(this, key, value);
  };
  Storage.prototype.removeItem = function (key) {
    if (this === localStorage && keys.includes(key)) w.__revisionStorageWrites.push({ action: 'remove', key });
    return remove.call(this, key);
  };
}
async function watchReadOnlyStorage(page: Page, key: string) {
  const keys = [key, ...progressKeys, ...(key === CAMPAIGN ? ['nefroquest-save'] : [])];
  await page.addInitScript(installStorageWriteProbe, keys);
  await page.evaluate(installStorageWriteProbe, keys);
}
async function assertZeroStorageWrites(page: Page) {
  expect(await page.evaluate(() => (window as any).__revisionStorageWrites)).toEqual([]);
}
async function observed(page: Page): Promise<any> {
  return page.evaluate(() => JSON.parse((0, eval)(`JSON.stringify({current:state.current,answered:state.answered,
    xp:state.xp,gold:state.gold,lives:state.lives,score:state.score,correctTotal:state.correctTotal,
    classBenefits:state.classBenefits,characterLastAnswer:state.characterLastAnswer,
    journeyAnswerOrdinal:state.journeyAnswerOrdinal,forjaPending:state.forjaPending,errors:_sessionWrongAnswers})`)));
}
function installFixtureRuntime(bundle: any) {
  const w = window as any;
  let loaded = w.NQQuestionRevisions;
  const build = () => {
    if (!loaded || !w.NQAnswers) return;
    w.questionRevisionCatalog = loaded.createCatalog({ manifest: bundle.manifest, history: bundle.history,
      authors: [bundle.currentAuthor], sources: bundle.sources, references: bundle.currentRefs });
  };
  // These are published fixture inputs, built independently of any saved snapshot.
  Object.defineProperty(w, 'NQQuestionRevisionManifest', { configurable: true, get: () => bundle.manifest, set() {} });
  Object.defineProperty(w, 'NQQuestionRevisionHistory', { configurable: true, get: () => bundle.history, set() {} });
  Object.defineProperty(w, 'NQQuestionRevisions', { configurable: true, get: () => loaded, set: value => { loaded = value; build(); } });
  w.__revisionFixture = bundle; build();
  addEventListener('DOMContentLoaded', () => {
    if (location.pathname.endsWith('/offline.html') || location.pathname === '/offline') (0, eval)('offlineCatalog = window.questionRevisionCatalog');
  }, { once: true });
}
async function fixture(page: Page, qid?: string): Promise<any> {
  const bundle = await page.evaluate(id => {
    const w = window as any, api = w.NQQuestionRevisions;
    const qid = id || w.questionBank[0].id, ref = 'technical-revision-card';
    const oldAuthor = { qid, t: 'Fixture técnica de revisão', q: 'Questão técnica anterior: selecione o marcador antigo.',
      opts: ['Marcador antigo correto', 'Distrator antigo um', 'Distrator antigo dois', 'Distrator antigo três'],
      ans: 0, exp: 'Explicação técnica anterior, pertencente ao registro histórico.', cat: 'geral', diff: 'medium', refs: [ref] };
    const currentAuthor = { ...oldAuthor, q: 'Questão técnica atual: selecione o marcador atualizado.',
      opts: ['Distrator atual zero', 'Marcador atual correto', 'Distrator atual dois', 'Distrator atual três'], ans: 1,
      exp: 'Explicação técnica atual, separada da avaliação histórica.' };
    const card = (label: string, text: string) => ({ label, journal: 'Registro técnico sintético', ano: '2026', badge: 'REF',
      resumo: text, conclusao: text, curiosidade: '', impacto: '', icon: '•' });
    const oldRefs = { [ref]: card('Card técnico anterior', 'Resumo técnico anterior preservado.') };
    const currentRefs = { [ref]: card('Card técnico atual', 'Resumo técnico atual separado.') };
    const profiles = (author: any) => {
      const plain = { id: qid, q: author.q, o: [...author.opts], a: author.ans, e: author.exp };
      return { main: { ...plain, d: 4, _d: 'medium', c: 'geral', r: [ref] },
        exam: { ...plain, d: 4, _d: 'medium', c: 'geral', r: [ref] },
        study: { ...plain, refs: [ref] }, offline: plain };
    };
    const sourcesByProfile = profiles(currentAuthor), oldSources = profiles(oldAuthor);
    const authorRevision = api.digest(currentAuthor), referenceRevisions = { [ref]: api.digest(currentRefs[ref]) };
    const manifest = { version: 1, release: 'technical-current', current: { [qid]: { authorRevision, referenceRevisions,
      recordRevision: api.digest({ authorRevision, referenceRevisions }),
      sourceRevisions: Object.fromEntries(Object.entries(sourcesByProfile).map(([profile, source]) => [profile, api.digest(source)])) } } };
    const history = [{ qid, author: oldAuthor, sources: oldSources, references: oldRefs, release: 'technical-earlier',
      policy: { material: true, pending: 'update-required' } }];
    const sources = Object.fromEntries(Object.entries(sourcesByProfile).map(([profile, source]) => [profile, [source]]));
    const catalog = api.createCatalog({ manifest, history, authors: [currentAuthor], sources, references: currentRefs });
    const oldQuestions = Object.fromEntries(Object.entries(oldSources).map(([profile, source]) => [profile, w.NQAnswers.present(source, { random: () => 0 })]));
    const oldBindings = Object.fromEntries(Object.entries(oldQuestions).map(([profile, question]) => [profile, catalog.inspect(question, { profile }).value.binding]));
    return { qid, ref, currentAuthor, oldAuthor, currentRefs, oldRefs, sources, manifest, history, oldQuestions, oldBindings };
  }, qid);
  await page.addInitScript(installFixtureRuntime, bundle);
  await page.evaluate(installFixtureRuntime, bundle);
  // The offline page must load the same independently authored current source
  // as its real manifest/history, including before DOMContentLoaded fires.
  await page.route('**/data/topics.js*', route => {
    const referer = route.request().headers()['referer'];
    if (!referer || !['/offline.html', '/offline'].includes(new URL(referer).pathname)) return route.fallback();
    return route.fulfill({ status: 200, contentType: 'application/javascript',
      body: `const topics = ${JSON.stringify([bundle.currentAuthor])};` });
  });
  return bundle;
}
async function reloadCampaign(page: Page) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  const diagnostics = await page.evaluate(() => {
    const w = window as any, raw = localStorage.getItem('nefroquest-save-v7'), save = raw && JSON.parse(raw);
    const call = (name: string) => { try { return (0, eval)(name)(save); } catch (error) { return String(error); } };
    return { raw, revisionRequired: w.NQ_REQUIRES_QUESTION_REVISIONS, catalogPresent: !!w.questionRevisionCatalog,
      manifestQids: Object.keys(w.NQQuestionRevisionManifest?.current || {}), recovery: document.getElementById('nqSaveRecovery')?.textContent,
      normalValid: call('_normalCharacterSaveValid'), benefitsValid: call('_normalBenefitsValid'), extras: call('_readQuestionSaveExtras') };
  });
  await test.info().attach('campaign-reload-diagnostics', { contentType: 'application/json', body: JSON.stringify(diagnostics) });
  await expect(page.locator('#nqSaveRecovery')).toBeHidden({ timeout: 1000 });
  await guest(page);
  const resume = page.locator('#welcomeScreen [data-action="continueGame"]');
  const started = Date.now();
  await resume.click();
  // O catálogo é carregado durante a retomada. Aguarde o fim da ação ou a
  // troca de tela, sem tomar o estado intermediário por uma falha de leitura.
  await page.locator('#welcomeContinueBtn[aria-busy="true"]').waitFor({ state: 'hidden', timeout: 12_000 });
  await test.info().attach('campanha-retomada', {
    contentType: 'application/json',
    body: JSON.stringify({ elapsedMs: Date.now() - started, viewport: page.viewportSize() }),
  });
  await expect(page.locator('#mainApp')).toBeVisible();
  await page.waitForFunction(() => (0, eval)('state.gameStarted && !!state.current && !_loadingNextQuestion'));
}
async function publishedArchive(page: Page): Promise<any> {
  return page.evaluate(() => {
    const w = window as any, archive = w.NQQuestionRevisionHistory.find((row: any) => row.qid === '7c0daeca');
    if (!archive) throw new Error('The approved published archive is required for this test.');
    const oldQuestions: any = {}, oldBindings: any = {};
    for (const profile of ['main', 'exam', 'study', 'offline']) {
      const question = w.NQAnswers.present(archive.sources[profile], { random: () => 0 });
      const inspected = w.questionRevisionCatalog.inspect(question, { profile });
      if (inspected.status !== 'known' || !inspected.value.historical)
        throw new Error('The actual published historical source was not recognized: ' + profile);
      oldQuestions[profile] = question; oldBindings[profile] = inspected.value.binding;
    }
    const current = w.questionRevisionCatalog.current(archive.qid, 'main');
    return { qid: archive.qid, oldAuthor: archive.author, currentAuthor: current.author,
      oldRefs: archive.references, currentRefs: current.references, oldQuestions, oldBindings,
      chosen: (oldQuestions.main.a + 1) % oldQuestions.main.o.length, published: true };
  });
}
async function seedCampaign(page: Page, answered: boolean, published = false): Promise<any> {
  await begin(page);
  if (answered) {
    const actual = await observed(page);
    await page.locator('#options .option').nth((actual.current.a + 1) % actual.current.o.length).click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('nefroquest-save-v7') || 'null')?.answered === true);
  }
  const actual = await observed(page), bundle = published ? await publishedArchive(page) : await fixture(page, actual.current.id);
  const raw = await page.evaluate(({ bundle, answered }) => {
    const w = window as any, save = JSON.parse(localStorage.getItem('nefroquest-save-v7')!);
    const q = bundle.oldQuestions.main, chosen = bundle.chosen ?? 0;
    const result = { questionId: q.id, choice: chosen, originalChoice: w.NQAnswers.originalIndex(q, chosen),
      optionId: w.NQAnswers.optionId(q, chosen), correct: chosen === q.a };
    save.questionPresentation = q; save.questionRevisionBinding = bundle.oldBindings.main;
    save.questionAnswer = answered ? result : null; save.currentQuestionId = q.id; save.answered = answered;
    save.characterLastAnswer = answered ? { ...save.characterLastAnswer, ...result } : null;
    save.wrongAnswerSnapshots = answered ? [{ questionPresentation: q, choice: chosen, originalChoice: result.originalChoice,
      optionId: result.optionId, eventId: save.characterLastAnswer.eventId || 'technical-old-answer', questionRevisionBinding: bundle.oldBindings.main }] : [];
    const raw = JSON.stringify(save); localStorage.setItem('nefroquest-save-v7', raw);
    localStorage.setItem('nefroquest-save', raw); return raw;
  }, { bundle, answered });
  const validity = await page.evaluate(raw => {
    const save = JSON.parse(raw);
    return { normal: (0, eval)('_normalCharacterSaveValid')(save), benefits: (0, eval)('_normalBenefitsValid')(save),
      extras: (0, eval)('_readQuestionSaveExtras')(save) };
  }, raw);
  await test.info().attach('campaign-seed-validity', { contentType: 'application/json', body: JSON.stringify(validity) });
  expect(validity.normal).toBe(true);
  if (answered) await watchReadOnlyStorage(page, CAMPAIGN);
  await reloadCampaign(page);
  return { bundle, raw };
}
async function seedAuxiliary(page: Page, profile: 'exam' | 'study' | 'offline', answered: boolean, published = false): Promise<any> {
  const bundle = published ? await publishedArchive(page) : await fixture(page), key = { exam: EXAM, study: STUDY, offline: OFFLINE }[profile];
  const raw = await page.evaluate(({ bundle, profile, answered, key }) => {
    const w = window as any, q = bundle.oldQuestions[profile], chosen = bundle.published ? (q.a + 1) % q.o.length : 0;
    const answer = answered ? { chosen, correct: chosen === q.a, authoredChoice: w.NQAnswers.originalIndex(q, chosen), optionId: w.NQAnswers.optionId(q, chosen) } : null;
    const saved = profile === 'exam' ? { questions: [q], idx: 0, answers: answer ? [{ ...answer, qId: q.id, cat: 'geral', answered: true }] : [],
      questionRevisionBindings: [bundle.oldBindings.exam], startTime: Date.now() - 1000, savedAt: Date.now() }
      : profile === 'study' ? { questions: [q.id], index: 0, correct: 7, wrong: 3, axisStats: {}, savedAt: Date.now(),
        presentationVersion: 1, presentations: [{ id: q.id, question: q, answer, revisionBinding: bundle.oldBindings.study }] }
      : { version: 1, questionIds: [q.id], index: 0, correctCount: 7, question: q, answer, revisionBinding: bundle.oldBindings.offline };
    const raw = JSON.stringify(saved); localStorage.setItem(key, raw); return raw;
  }, { bundle, profile, answered, key });
  if (answered) await watchReadOnlyStorage(page, key);
  await resumeAuxiliary(page, profile);
  return { bundle, raw, key };
}
async function resumeAuxiliary(page: Page, profile: 'exam' | 'study' | 'offline', reload = false) {
  if (profile === 'offline') {
    await page.goto('/offline.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.nq-off-btn')).toHaveCount(4); return;
  }
  if (reload) { await page.reload({ waitUntil: 'domcontentloaded' }); await guest(page); await page.evaluate(() => (window as any)._loadTopics()); }
  if (profile === 'exam') {
    await page.evaluate(() => (window as any).startExamMode());
    await page.getByRole('button', { name: 'Retomar prova', exact: true }).click();
    await expect(page.locator('#examQuestaoTitulo')).toBeVisible();
  } else {
    await page.evaluate(() => (window as any).showAxesSelector());
    await page.locator('.study-mode-popup [data-action="startStudyMode"]').click();
    await page.getByRole('button', { name: 'Retomar estudo', exact: true }).click();
    await expect(page.locator('#studyOptions button')).toHaveCount(4);
  }
}
async function capture(page: Page, info: TestInfo, name: string, selector: string) {
  const target = page.locator(selector).first(); await expect(target).toBeVisible();
  await target.evaluate(element => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const file = info.outputPath(`${info.project.name}-${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  await info.attach(name, { path: file, contentType: 'image/png' });
}
async function fault(page: Page, key: string, mode: string) {
  await page.evaluate(({ key, mode }) => {
    const set = Storage.prototype.setItem, get = Storage.prototype.getItem;
    let pending = false, used = false;
    Storage.prototype.setItem = function (k, value) {
      if (this === localStorage && k === key && !used) {
        if (mode === 'refuse') throw new DOMException('Technical refusal', 'QuotaExceededError');
        if (mode === 'competing') { used = true; return set.call(this, k, 'technical-competing-bytes'); }
        set.call(this, k, value); pending = true; return;
      }
      return set.call(this, k, value);
    };
    Storage.prototype.getItem = function (k) {
      if (this === localStorage && k === key && pending) { pending = false; used = true; throw new Error('Technical readback failure once'); }
      return get.call(this, k);
    };
  }, { key, mode });
}

test('actual full 1035 catalog loads all four current runtime profiles from the published manifest', async ({ page }, info) => {
  const scripts = await page.locator('script[src*="question-revision-manifest.js"]').evaluateAll(
    nodes => nodes.map(node => new URL((node as HTMLScriptElement).src).searchParams.get('release'))
  );
  expect(scripts).toHaveLength(1);
  const [expectedRelease] = scripts;
  expect(expectedRelease).toMatch(/^\d+\.\d+$/);
  const report = await page.evaluate(() => {
    const w = window as any, bank = w.questionBank;
    return { count: bank.length, manifestCount: Object.keys(w.NQQuestionRevisionManifest.current).length,
      release: w.NQQuestionRevisionManifest.release,
      all: bank.every((q: any) => ['main', 'exam', 'study', 'offline'].every(profile => {
        const current = w.questionRevisionCatalog.current(q.id, profile);
        return current && w.questionRevisionCatalog.inspect(w.NQAnswers.present(current.source), { profile, binding: current.binding }).status === 'known';
      })) };
  });
  expect(report).toMatchObject({ count: 1035, manifestCount: 1035, release: expectedRelease, all: true });
  await info.attach('actual-1035-catalog', { contentType: 'application/json', body: JSON.stringify(report) });
});

test('actual published archive retains every prior cohort alongside the eight 17.24 and three 17.25 versions', async ({ page }, info) => {
  const report = await page.evaluate(() => {
    const w = window as any, api = w.NQQuestionRevisions, archive = w.NQQuestionRevisionHistory;
    const rows = archive.flatMap((row: any) => ['main', 'exam', 'study', 'offline'].map(profile => {
      const question = w.NQAnswers.present(row.sources[profile], { random: () => 0 });
      const authorRevision = api.digest(row.author);
      const referenceRevisions = Object.fromEntries(Object.entries(row.references).map(([id, card]) => [id, card === null ? null : api.digest(card)]));
      const binding = { version: 1, qid: row.qid, profile, recordRevision: api.digest({ authorRevision, referenceRevisions }) };
      const checked = w.questionRevisionCatalog.inspect(question, { profile, binding });
      const current = w.questionRevisionCatalog.current(row.qid, profile);
      return { qid: row.qid, profile, status: checked.status, historical: checked.value?.historical,
        release: checked.value?.release, sourceExact: api.digest(checked.value?.source) === api.digest(row.sources[profile]),
        authorExact: api.digest(checked.value?.author) === authorRevision,
        cardsExact: api.digest(checked.value?.references) === api.digest(row.references),
        bindingExact: api.digest(checked.value?.binding) === api.digest(binding),
        currentSeparate: current ? current.binding.recordRevision !== binding.recordRevision : !!w.questionRevisionCatalog.retired?.(row.qid, profile),
        noCurrent: !current, replacementQid: w.questionRevisionCatalog.replacement?.(row.qid, profile)?.binding.qid || null,
        legacyStatus: w.questionRevisionCatalog.inspectLegacy(row.qid, { profile }).status,
        unboundStatus: w.questionRevisionCatalog.inspect(question, { profile }).status,
        policy: checked.value?.policy };
    }));
    const originals = archive.filter((row: any) => ['16.09', '16.13', '16.19'].includes(row.release));
    const additions = archive.filter((row: any) => row.release === '17.09');
    const continuation = archive.filter((row: any) => row.release === '17.11');
    const latest = archive.filter((row: any) => row.release === '17.24');
    const hyperkalemia = archive.filter((row: any) => row.release === '17.25');
    return { archiveCount: archive.length, originalCount: originals.length, additionCount: additions.length,
      continuationCount: continuation.length, continuationQids: continuation.map((row: any) => row.qid).sort(),
      latestCount: latest.length, latestQids: latest.map((row: any) => row.qid).sort(),
      hyperkalemiaCount: hyperkalemia.length, hyperkalemiaQids: hyperkalemia.map((row: any) => row.qid).sort(),
      originalDigest: api.digest(originals), additionDigest: api.digest(additions),
      originalQids: originals.map((row: any) => row.qid).sort(),
      referenceCount: Object.keys((0, eval)('refsDB')).length,
      referenceIds: Object.keys((0, eval)('refsDB')).sort(),
      qids: archive.map((row: any) => row.qid).sort(), rows };
  });
  const priorQids = ['c952567a', '547a3dc2', '051a5d1b', '86949ab7', '7780350a',
    '7c0daeca', '00b4d27e', '04cb2429', 'ca6370dc', '1b8baaac'];
  const addedQids = ['312ab0c7', 'd8fd9889', '9895f375'];
  const referenceOnlyQids = ['1e2668d6', '81740f2d', '940b2835'];
  const chamberReferenceIds = [
    'acid_base_achanti_2023', 'acmt_salicylate_2015', 'aha_acc_pe_2026', 'ats_ohs_2019',
    'bicaricu2_2025', 'd_lactic_kowlgi_2015', 'drug_induced_acidosis_pham_2015', 'ers_ats_niv_2017',
    'extrip_salicylates_2015', 'hyperglycemic_crises_consensus_2024', 'metabolic_alkalosis_emmett_2020',
    'neurocritical_cerebral_edema_2020', 'surviving_sepsis_2026', 'ukka_hyperkalemia_2026',
  ];
  const newReferenceIds = ['cruzado_post_tx_parathyroidectomy_2016', 'gohil_imel_fgf23_phosphate_2019', 'kdigo_ckd_mbd_2009'];
  const editorial1728ReferenceIds = ["achanti_szerlip_acidbase_2023","advor_renal_analysis_2023","aha_renal_denervation_statement_2024","align_final_2026","amiloride_label_dailymed_2026","apsn_dkd_biopsy_2025","click_chlorthalidone_2021","cmv_consensus_tts_2025","cni_pathology_leal_2018","crescent_formation_2020","drug_binding_nephrotic_gugler_1976","drug_induced_ain_moledina_perazella_2017","eflm_urinalysis_guideline_2024","endotext_hypercalcemia_2026","fishman_transplant_infection_2017","fresenius_hemoflow_air_warning_2023","hansa_imlifidase_smpc_2026","ipna_ahus_tma_2026","isakova_cric_fgf23_2011","isn_rps_lupus_base_2004","kdigo_potassium_homeostasis_2020","lithium_nephropathy_markowitz_2000","malignant_htn_boulestreau_2024","nephrotic_edema_thrombosis_busuioc_2022","nephrotic_lipids_infection_busuioc_2022","nochy_aps_nephropathy_1999","nodular_diabetic_differential_2007","renal_oxygenation_liu_2017","simvastatin_fda_interactions_2023","tolvaptan_teva_label_2025","ukkidney_hd_anticoag_2019","uribarri_oh_uag_2021","ventilation_kidney_review_2026","visionary_final_2026"];
  const editorial1728RetiredReferenceIds = ["cmv_kdigo_tx"];
  const retiredReferenceIds = ['dcor_trial', 'finerenone_2025'];
  const continuationReferenceIds = [
    'barbour_igan_prediction_2019', 'eudial_hdf_2025', 'rodrigues_haas_reich_igan_2017', 'vallon_sglt2_renoprotection_2022',
  ];
  const continuationRetiredReferenceIds = ['kdigo_igan_2021'];
  const latestReferenceIds = ['hyponatremia_verbalis2013', 'kamel_halperin_urine_electrolytes_2021'];
  const latestQids = ['1a93346d', '21a99f07', '3fa2737c', '516ec2a6',
    'a4c85d32', 'd9257155', 'e2aae4c7', 'e94a6488'].sort();
  const hyperkalemiaQids = ['b35be598', 'e0853fac', 'ebea50d5'];
  const continuationRewrittenQids = [
    '02814d6c', '0c1d09c3', '0e1a838d', '12328a3e', '18784ef8', '1b4ebca6',
    '23635484', '236ed8f1', '26804856', '3a01ea4b', '3e0788ac', '4b27ea54',
    '4c7566cf', '4decf9f9', '5d6677ab', '5e5b8558', '5eb00a6e', '66b811c3',
    '68091841', '69177b72', '795d4589', '9961a406', '9fadb7da', '9fd2cfdb',
    'b1b484d1', 'b7a93d7a', 'c1089f2e', 'cb6c4aae', 'ce79d609', 'd314fb0a',
    'd81defbb', 'ddb4938a', 'e3246f2c', 'ea37c153', 'ee80e444', 'f3ab76f3',
    'f4de7965', 'f7107bc3', 'f7fd9e8a', 'faac594e', 'fe70507d', 'ff676013',
  ];
  const hematuriaReferenceIds = ['hematuria_dismorfismo_rath_1992'];
  const extendedReferenceIds = [
    "aap_hbp_children_2017",
    "acc_aha_primary_prevention_2026",
    "achieve_dialysis_2025",
    "acr_lupus_rastreio_2024",
    "acr_pan_2021",
    "acr_vf_takayasu_2021",
    "ada_ckd_2027",
    "ada_idosos_2026",
    "ada_older_adults_2027",
    "adqi_crs5_mehta_2013",
    "ags_beers_2023",
    "aha_apneia_has_2021",
    "aha_coronary_screening_tx_2022",
    "aha_revascularizacao_renal_2022",
    "aha_special_resuscitation_2025",
    "ahmed_inulina_gestacao_2009",
    "al_adra_solid_organ_malignancy_2021",
    "alasfar_rejection_2023",
    "alba_acth_2022",
    "albuquerque_prioridade_acesso_2025",
    "alchemist_hd_2025",
    "alchi_mpgn_2010",
    "alicic_agents_2022",
    "altalib_bk_2025",
    "amplify_agnelli_2013",
    "anderson_pres_imaging_2020",
    "anrikefon_hd_2025",
    "appear_c3g_2025",
    "ardekani_pres_lupus_2025",
    "ashby_hemodialise_2019",
    "ast_aspergilose_2019",
    "aua_microhematuria_2025",
    "bamias_diarreia_enxerto_2010",
    "banff_kidney_reference_2024_3",
    "bardin_amyloid_hd_1987",
    "barreto_ain_2020",
    "baveno_vii_2022",
    "baxhtn_2025",
    "beland_endothelial_hla_2023",
    "bellorin_osso_drc_2022",
    "bhaskaran_virtual_crossmatch_2022",
    "bhogal_ascite_2013",
    "bigpak2_2025",
    "bilezikian_phpt_2022",
    "bokenkamp_proteinuria_2020",
    "borin_upjo_2017",
    "bornstein_primary_adrenal_2016",
    "br_lei_9434_1997",
    "brglez_pla2r_2025",
    "brocklebank_dgke_2020",
    "brodsky_anticoagulant_nephropathy_2018",
    "browne_alport_retransplant_2004",
    "bsh_eritrocitose_2019",
    "capelli_fabry_enxerto_2020",
    "cdc_calor_medicamentos_2025",
    "cdc_psgn_2025",
    "cdc_vvc_2021",
    "cfm_me_2173_2017",
    "chapel_hill_2012",
    "chen_carambola_2001",
    "cho_tma_transplant_2023",
    "choate_urologic_tx_2019",
    "cis_a_rein_2026",
    "clark_chagas_immunocompromised_2024",
    "copelan_transplant_injuries_2015",
    "cornecle_gall_propkd_2016",
    "cua_lesoes_cisticas_2023",
    "davison_dor_drc_2019",
    "dhhs_hiv_transplantation_2024",
    "dilullo_crs_2017",
    "dollfus_bardet_biedl_2024",
    "eau_luts_femininos_2026",
    "eau_male_luts_2026",
    "eau_neuro_urology_2026",
    "eau_paediatric_daytime_2026",
    "eau_paediatric_urology_2026",
    "eau_urolithiasis_2026",
    "eau_urological_infections_2026",
    "eau_urological_trauma_2026",
    "eau_utuc_2026",
    "ehra_noac_2021",
    "endotext_bariatrica_2025",
    "erknet_bartter_2021",
    "erknet_hipoplasia_displasia_2022",
    "esc_insuficiencia_cardiaca_2021",
    "ese_endocrine_glucocorticoid_adrenal_2024",
    "ese_incid_adrenal_2023",
    "euvrard_tumorapa_2012",
    "extrip_tricyclic_2014",
    "find_ckd_2026",
    "fischer_screening_transplant_2009",
    "franco_cmv_pcr_transplante_2017",
    "frias_gdh_pqq_2010",
    "fricker_cistatina_tireoide_2003",
    "frimat_cortical_necrosis_2016",
    "fukumoto_ateroembolia_2003",
    "furian_sensitized_2024",
    "genereviews_bardet_biedl_2023",
    "ghoshal_dialise_cerebro_2021",
    "gorayeb_pregnancy_dialysis_2024",
    "gubbi_poliuria_2025",
    "gupta_aki_cancer_2022",
    "halinski_estruvita_2022",
    "hamada_atazanavir_stones_2012",
    "han_columbia_fsgs_2016",
    "hdf_incremental_2025",
    "hoogendijk_sirolimus_scc_2013",
    "hope_ecd_2025",
    "idsa_candidiase_2016",
    "imagine_clazakizumab_2026",
    "isot_crossmatch_2026",
    "karkhanis_pleura_2012",
    "kashtan_alport_2021",
    "kasl_ascite_2026",
    "katalinic_crossmatch_2025",
    "kdigo_anemia_diagnosis_2012",
    "kdigo_nephrotic_children_2025",
    "kdigo_transplant_candidate_2020",
    "kdoqi_nutrition_2020",
    "kim_tras_2021",
    "klein_sulfonilureia_2016",
    "kobayashi_ivig_kidney_2022",
    "kovesdy_pew_2013",
    "kudose_podocitopatias_covid_2021",
    "leaf_hiperfosfatemia_2013",
    "lee_na_k_ascite_2021",
    "liberate_d_2026",
    "lin_lcpt_2025",
    "liu_calor_2020",
    "lok_kdoqi_update_2022",
    "lourdusamy_heyde_2021",
    "maideen_raas_2022",
    "mallik_dkd_2022",
    "mandt_apixabana_renal_2024",
    "mann_semaglutide_pool_2026",
    "marini_trombocitopenia_imune_2022",
    "martens_wolf_iron_phosphate_2023",
    "mattoo_compatibilidade_2024",
    "may_biopsias_covid_2021",
    "meaney_mpa_cni_2019",
    "meena_glomerular_gestacao_2024",
    "mehr_xgp_2026",
    "mercuri2_2026",
    "milani_urinalysis_2023",
    "miller_responsividade_2016",
    "mirrakhimov_lise_2015",
    "moledina_cxcl9_2023",
    "moreland_nitrito_2025",
    "morelle_peritoneal_membrane_2024",
    "moroni_membranosa_secundaria_2020",
    "ms_hiv_adultos_modulo_1_2024",
    "ms_pcdt_insuficiencia_adrenal_2020",
    "msd_deplecao_volume_2024",
    "msd_hus_2026",
    "muriithi_eosinofiluria_2013",
    "nice_cg97_luts_2010",
    "nieuwenhuijs_reperfusao_2020",
    "novak_iga_glycans_2008",
    "optpress_2025",
    "origin3_final_2026",
    "ozkok_ateroembolia_2019",
    "palich_dolutegravir_cistatina_2018",
    "parat_2021",
    "park_hipercalciuria_2005",
    "pasquel_crises_hiperglicemicas_2020",
    "perazella_juncos_osmotic_2022",
    "perazella_nefropatias_cristalinas_2021",
    "perez_mannitol_2002",
    "phosphare_ibd_2023",
    "portales_dialysis_amyloidosis_2020",
    "prevencao_prevent_khan_2024",
    "push_stones_2026",
    "ramanathan_imagem_congenita_2016",
    "ravani_estenose_acesso_2016",
    "roberts_immunosuppression_2021",
    "roumeliotis_pd_2020",
    "routsi_desmame_2019",
    "rule_envelhecimento_2010",
    "saha_secondary_igan_2018",
    "sande_opioides_2017",
    "sandes_freitas_urgency_2019",
    "sbacv_acesso_hd_2023",
    "sbn_ahus_consenso_2025",
    "sbn_encaminhamento_tx_2025",
    "sbn_hipertensao_dialise_2025",
    "sbn_nefrolitiase_2025",
    "sbpt_sono_2022",
    "schafer_absorcao_calcio_bypass_2015",
    "seliger_drpad_2026",
    "sevastos_pseudohyperkalemia_2008",
    "shahbaz_crcl_2024",
    "shen_bosniak_iif_2023",
    "sherchan_emphysematous_pyelo_2024",
    "siu_allorecognition_2018",
    "smartc_egfr_uacr_2026",
    "south_grimm_crossmatch_2016",
    "spellerberg_strep_2022",
    "srlf_gfrup_trs_2025",
    "stravitz_falencia_hepatica_2023",
    "terzi_ventilacao_2022",
    "thomas_renal_parenchymal_imaging_2022",
    "tideman_warfarin_2015",
    "tieu_betabloqueadores_hd_2018",
    "timper_copeptina_2015",
    "tsuzuki_tumores_dialise_2018",
    "uffing_iga_recurrence_2021",
    "ukka_vascular_access_2025",
    "vaglio_fibrose_retroperitoneal_2016",
    "valiant_c3g_2025",
    "vallee_fosforo_2021",
    "vanderzwan_costimulation_2020",
    "vhl_genereviews_2025",
    "villa_gpa_2025",
    "von_drygalski_vancomicina_plaquetas_2007",
    "wang_delayed_cni_2012",
    "white_dzuro_complications_2025",
    "whitley_transplante_carcinoma_2026",
    "witteveen_osso_faminto_2013",
    "witting_oxalato_2021",
    "woodrow_dp_2017",
    "yasawardene_carambola_2021",
    "yu_ain_2025",
    "zhang_dsa_2018",
    "zuckerman_hipocitraturia_2009",
  ];
  const guidelines1880 = ["erknet_atr_2021","erknet_cistinuria_2021","erknet_hiperoxaluria_2023","nice_ng118_2019","nice_ng148_2024","nice_ng203_2021","sapphire_aki_2013"];
  expect(report.referenceIds.filter((id: string) => guidelines1880.includes(id))).toEqual(guidelines1880);
  const legacyReferenceIds = report.referenceIds.filter((id: string) =>
    id !== 'ukka_bp_dialysis_2025' && !guidelines1880.includes(id) &&
    !chamberReferenceIds.includes(id) && !continuationReferenceIds.includes(id) && !latestReferenceIds.includes(id) && !editorial1728ReferenceIds.includes(id) &&
    !hematuriaReferenceIds.includes(id) && !extendedReferenceIds.includes(id));
  expect(report.archiveCount).toBe(786);
  expect(report.originalCount).toBe(16);
  expect(report.additionCount).toBe(110);
  expect(report.continuationCount).toBe(43);
  expect(report.latestCount).toBe(8);
  expect(report.latestQids).toEqual(latestQids);
  expect(report.hyperkalemiaCount).toBe(3);
  expect(report.hyperkalemiaQids).toEqual(hyperkalemiaQids);
  expect(continuationRewrittenQids).toHaveLength(42);
  expect(report.continuationQids).toEqual([...continuationRewrittenQids, '5530b59c'].sort());
  // Freeze every original object, including its source, author, cards and metadata.
  // The added archive is separately fixed to the reviewed 17.10 integration.
  expect(report.originalDigest).toBe('sha256:7b0d9861291f6661a26546e4cea67492d4ef648f797e9757f08caf2642059f3e');
  expect(report.additionDigest).toBe('sha256:64a0ffb3ff1571071826a052c4953e465a263d52d446297f1f725f6ceb0ea705');
  expect(chamberReferenceIds).toHaveLength(14);
  expect(continuationReferenceIds).toHaveLength(4);
  expect(report.referenceCount).toBe(354 + chamberReferenceIds.length + 4 - 1 + 2 + editorial1728ReferenceIds.length - editorial1728RetiredReferenceIds.length + hematuriaReferenceIds.length + extendedReferenceIds.length + guidelines1880.length + 1);
  expect(report.referenceIds.filter((id: string) => extendedReferenceIds.includes(id))).toEqual(extendedReferenceIds);
  expect(report.referenceCount).toBe(639);
  expect(report.referenceIds.filter((id: string) => hematuriaReferenceIds.includes(id))).toEqual(hematuriaReferenceIds);
  expect(report.referenceIds.filter((id: string) => latestReferenceIds.includes(id))).toEqual(latestReferenceIds);
  expect(report.referenceIds.filter((id: string) => continuationReferenceIds.includes(id))).toEqual(continuationReferenceIds);
  expect(report.referenceIds.filter((id: string) => continuationRetiredReferenceIds.includes(id))).toEqual([]);
  expect(report.referenceIds.filter((id: string) => chamberReferenceIds.includes(id))).toEqual(chamberReferenceIds);
  // IDs retired during17.28 remain in the frozen published ID-set proof.
  expect(report.referenceIds.filter((id: string) => editorial1728RetiredReferenceIds.includes(id))).toEqual([]);
  expect(editorial1728RetiredReferenceIds).toEqual(['cmv_kdigo_tx']);
  expect(legacyReferenceIds).toHaveLength(353 - editorial1728RetiredReferenceIds.length);
  expect(legacyReferenceIds.filter((id: string) => newReferenceIds.includes(id))).toEqual(newReferenceIds);
  expect(legacyReferenceIds.filter((id: string) => retiredReferenceIds.includes(id))).toEqual([]);
  const publishedLegacyIds = [...legacyReferenceIds.filter((id: string) => !newReferenceIds.includes(id)),
    ...retiredReferenceIds, ...continuationRetiredReferenceIds, ...editorial1728RetiredReferenceIds].sort();
  // Frozen ID-set digest from the published353-card registry; no deleted/replaced
  // legacy ID can be hidden by adding a different card while retaining the count.
  expect(publishedLegacyIds).toHaveLength(353);
  expect(createHash('sha256').update(JSON.stringify(publishedLegacyIds)).digest('hex'))
    .toBe('c35ba55bca3cec0ca1c51f2efffaee27ad86e8eaae1fa894030a38035ef99e56');
  expect(report.originalQids).toEqual([...priorQids, ...addedQids, ...referenceOnlyQids].sort());
  expect(report.rows).toHaveLength(3144);
  expect(report.referenceIds).toContain('ukka_bp_dialysis_2025');
  const dialysisRows = report.rows.filter((row: any) => row.release === '18.80');
  expect(dialysisRows).toHaveLength(8);
  for (const row of dialysisRows) expect(row).toMatchObject({status: 'known', historical: true,
    sourceExact: true, authorExact: true, cardsExact: true, bindingExact: true, currentSeparate: true,
    policy: {material: true, pending: 'update-required', answered: 'historical'}});
  const guidelinesRows = report.rows.filter((row: any) => row.release === '18.51');
  expect(guidelinesRows).toHaveLength(212);
  expect(new Set(guidelinesRows.map((row: any) => row.qid)).size).toBe(53);
  for (const row of guidelinesRows) expect(row).toMatchObject({status: 'known', historical: true,
    sourceExact: true, authorExact: true, cardsExact: true, bindingExact: true, currentSeparate: true,
    legacyStatus: 'ambiguous', policy: {material: true, pending: 'update-required', answered: 'historical'}});
  const studiesRows = report.rows.filter((row: any) => row.release === '18.16');
  expect(studiesRows).toHaveLength(872);
  expect(new Set(studiesRows.map((row: any) => row.qid)).size).toBe(218);
  for (const row of studiesRows) expect(row).toMatchObject({status: 'known', historical: true,
    sourceExact: true, authorExact: true, cardsExact: true, bindingExact: true, currentSeparate: true,
    legacyStatus: 'ambiguous', policy: {material: true, pending: 'update-required', answered: 'historical'}});
  const hematuriaRows = report.rows.filter((row: any) => row.qid === '6ca50d2d');
  expect(hematuriaRows.map((row: any) => row.profile).sort()).toEqual(['exam', 'main', 'offline', 'study']);
  for (const row of hematuriaRows) expect(row).toMatchObject({status: 'known', historical: true, release: '17.55',
    sourceExact: true, authorExact: true, cardsExact: true, bindingExact: true, currentSeparate: true,
    policy: {material: true, pending: 'update-required', answered: 'historical'}});
  const hemodialysisRows = report.rows.filter((row: any) => row.release === '17.39');
  expect(hemodialysisRows).toHaveLength(8);
  for (const qid of ['646b9077', '6ded255a']) {
    const rows = hemodialysisRows.filter((row: any) => row.qid === qid);
    expect(rows.map((row: any) => row.profile).sort()).toEqual(['exam', 'main', 'offline', 'study']);
    for (const row of rows) expect(row).toMatchObject({ status: 'known', historical: true,
      sourceExact: true, authorExact: true, cardsExact: true, bindingExact: true, currentSeparate: true,
      policy: { material: true, pending: 'update-required', answered: 'historical' } });
  }
  const rowsFrom1740 = report.rows.filter((row: any) => row.release === '17.40');
  expect(rowsFrom1740).toHaveLength(12);
  for (const qid of ['54c78982', 'c5340427', 'e4d4db47']) {
    const rows = rowsFrom1740.filter((row: any) => row.qid === qid);
    expect(rows.map((row: any) => row.profile).sort()).toEqual(['exam', 'main', 'offline', 'study']);
    const retired = qid === '54c78982';
    for (const row of rows) expect(row).toMatchObject({ status: 'known', historical: true,
      sourceExact: true, authorExact: true, cardsExact: true, bindingExact: true, currentSeparate: true,
      noCurrent: retired, replacementQid: retired ? 'e4d4db47' : null,
      policy: { material: true, pending: 'update-required', answered: 'historical' } });
  }
  const mpoRows = report.rows.filter((row: any) => row.release === '17.31');
  expect(mpoRows.map((row: any) => row.profile).sort()).toEqual(['exam', 'main', 'offline', 'study']);
  for (const row of mpoRows) expect(row).toMatchObject({ qid: 'bd45bf21', status: 'known', historical: true,
    sourceExact: true, authorExact: true, cardsExact: true, bindingExact: true, currentSeparate: true,
    policy: { material: true, pending: 'update-required', answered: 'historical' } });
  const retiredRows = report.rows.filter((row: any) => row.release === '17.26');
  expect(retiredRows).toHaveLength(4);
  for (const row of retiredRows) expect(row).toMatchObject({qid: '6474ec20', noCurrent: true, replacementQid: 'b515e1c7',
    status: 'known', historical: true, sourceExact: true, authorExact: true, cardsExact: true, bindingExact: true});
  const hyperkalemiaRows = report.rows.filter((row: any) => row.release === '17.25');
  expect(hyperkalemiaRows).toHaveLength(12);
  for (const qid of hyperkalemiaQids)
    expect(hyperkalemiaRows.filter((row: any) => row.qid === qid).map((row: any) => row.profile).sort())
      .toEqual(['exam', 'main', 'offline', 'study']);
  for (const row of hyperkalemiaRows) expect(row).toMatchObject({status: 'known', historical: true, release: '17.25',
    sourceExact: true, authorExact: true, cardsExact: true, bindingExact: true, currentSeparate: true,
    policy: {material: true, pending: 'update-required', answered: 'historical'}});
  const latestRows = report.rows.filter((row: any) => row.release === '17.24');
  expect(latestRows).toHaveLength(32);
  for (const row of latestRows) expect(row).toMatchObject({status: 'known', historical: true, release: '17.24',
    sourceExact: true, authorExact: true, cardsExact: true, bindingExact: true, currentSeparate: true,
    policy: {material: true, pending: 'update-required', answered: 'historical'}});
  const originalRows = report.rows.filter((row: any) => ['16.09', '16.13', '16.19'].includes(row.release));
  expect(originalRows).toHaveLength(64);
  const newRows = report.rows.filter((row: any) => row.release === '17.09');
  expect(newRows).toHaveLength(440);
  for (const row of newRows) expect(row).toMatchObject({ status: 'known', historical: true, release: '17.09',
    sourceExact: true, authorExact: true, cardsExact: true, bindingExact: true, currentSeparate: true,
    policy: { material: true, pending: 'update-required', answered: 'historical' } });
  const continuationRows = report.rows.filter((row: any) => row.release === '17.11');
  expect(continuationRows).toHaveLength(172);
  for (const row of continuationRows) expect(row).toMatchObject({ status: 'known', historical: true, release: '17.11',
    sourceExact: true, authorExact: true, cardsExact: true, bindingExact: true, currentSeparate: true,
    policy: { material: true, pending: 'update-required', answered: 'historical' } });
  const cardOnlyRows = continuationRows.filter((row: any) => row.qid === '5530b59c');
  expect(cardOnlyRows).toHaveLength(4);
  for (const row of cardOnlyRows) expect(row.unboundStatus).toBe('ambiguous');
  const priorRows = originalRows.filter((row: any) => priorQids.includes(row.qid));
  const addedRows = originalRows.filter((row: any) => addedQids.includes(row.qid));
  const referenceOnlyRows = originalRows.filter((row: any) => referenceOnlyQids.includes(row.qid));
  expect(priorRows).toHaveLength(40); expect(addedRows).toHaveLength(12);
  expect(referenceOnlyRows).toHaveLength(12);
  for (const row of priorRows) expect(row).toMatchObject({ status: 'known', historical: true, release: '16.09',
    sourceExact: true, authorExact: true, cardsExact: true, bindingExact: true, currentSeparate: true,
    legacyStatus: 'ambiguous', policy: { material: true, pending: 'update-required', answered: 'historical' } });
  for (const row of addedRows) expect(row).toMatchObject({ status: 'known', historical: true, release: '16.13',
    sourceExact: true, authorExact: true, cardsExact: true, bindingExact: true, currentSeparate: true,
    legacyStatus: 'ambiguous', policy: { material: true, pending: 'update-required', answered: 'historical' } });
  for (const row of referenceOnlyRows) expect(row).toMatchObject({ status: 'known', historical: true, release: '16.19',
    sourceExact: true, authorExact: true, cardsExact: true, bindingExact: true, currentSeparate: true,
    legacyStatus: 'ambiguous', policy: { material: true, pending: 'update-required', answered: 'historical' } });
  await info.attach('actual-original-16-added-110-and-continuation-43-archive-bindings', { contentType: 'application/json', body: JSON.stringify(report) });
});

test('actual campaign archive preserves old answer, explanation, changed card and wrong-answer review without writes', { tag: '@webkit-rotas' }, async ({ page }, info) => {
  const seeded = await seedCampaign(page, true, true), before = await bytes(page, CAMPAIGN), state = await observed(page);
  expect(state.current).toEqual(seeded.bundle.oldQuestions.main); expect(state.answered).toBe(true);
  expect(state.characterLastAnswer.correct).toBe(false);
  await expect(page.locator('#campaignQuestionRevisionNotice')).toContainText('16.09');
  await expect(page.locator('#feedback')).toBeVisible(); await expect(page.locator('#feedback')).toContainText(seeded.bundle.oldAuthor.exp);
  await page.locator('#campaignQuestionRevisionNotice summary').click();
  await expect(page.locator('#campaignQuestionRevisionNotice details')).toContainText(seeded.bundle.currentAuthor.exp);
  const oldCard = seeded.bundle.oldRefs.cni_hyperkalemia_duan_2024;
  await expect(page.locator('#refs .ref-title').first()).toHaveAttribute('href', oldCard.url);
  expect(oldCard).not.toEqual(seeded.bundle.currentRefs.cni_hyperkalemia_duan_2024);
  await page.locator('#refs [data-action="openRefResumo"]').first().click();
  await expect(page.locator('.bib-resumo-modal .nqreader-resumo p')).toHaveText(oldCard.resumo);
  await capture(page, info, 'actual-campaign-history-card', '.bib-resumo-modal .nqreader-card');
  await page.keyboard.press('Escape');
  await expect(page.locator('#refs [data-action="openRefResumo"]').first()).toBeFocused();
  await page.evaluate(() => (window as any).showSessionWrongAnswers());
  const dialog = page.getByRole('dialog', { name: 'Erros da Jornada' });
  await expect(dialog.locator('.nqreview-option.is-chosen .nqreview-option-text')).toHaveText(state.current.o[seeded.bundle.chosen]);
  await expect(dialog.locator('.nqreview-option.is-correct .nqreview-option-text')).toHaveText(state.current.o[state.current.a]);
  await expect(dialog.locator('[data-question-revision="historical"]')).toContainText('16.09');
  await capture(page, info, 'actual-campaign-wrong-history', '.nqreview-card');
  expect(await bytes(page, CAMPAIGN)).toEqual(before); expect(await observed(page)).toEqual(state); await assertZeroStorageWrites(page);
});

test('actual campaign pending archive requires confirmation, preserves original raw and resumes current published content', async ({ page }, info) => {
  const seeded = await seedCampaign(page, false, true), before = await observed(page), storedBefore = JSON.parse(seeded.raw);
  for (const option of await page.locator('#options .option').all()) await expect(option).toBeDisabled();
  await page.locator('[data-action="useCurrentCampaignQuestionRevision"]').click();
  await expect(page.locator('#question')).toHaveText(seeded.bundle.currentAuthor.q);
  const next = await page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-save-v7')!));
  expect(next.questionRevisionOriginRaw).toBe(seeded.raw); expect(next.questionPresentation.id).toBe(seeded.bundle.qid);
  for (const key of ['classBenefits', 'journeyAnswerOrdinal', 'forjaPending', 'xp', 'gold', 'lives', 'score', 'correctTotal']) expect(next[key]).toEqual(storedBefore[key]);
  expect(next.questionAnswer).toBeNull(); expect(next.answered).toBe(false);
  await reloadCampaign(page); await expect(page.locator('#question')).toHaveText(seeded.bundle.currentAuthor.q);
  expect((await observed(page)).journeyAnswerOrdinal).toBe(before.journeyAnswerOrdinal);
  await capture(page, info, 'actual-campaign-current-confirmed', '#options .option');
});

for (const profile of ['exam', 'study', 'offline'] as const) {
  test(`actual ${profile} archive keeps the old answer and explanation through consultation and reload without writes`, { tag: '@webkit-rotas' }, async ({ page }, info) => {
    const seeded = await seedAuxiliary(page, profile, true, true), before = await bytes(page, seeded.key);
    const feedback = profile === 'exam' ? '#examResultado .nq-exam-erros' : profile === 'study' ? '#studyFeedback' : '.nq-off-feedback';
    if (profile === 'exam') {
      await expect(page.locator('#examPage')).not.toContainText(seeded.bundle.oldAuthor.exp);
      await expect(page.locator('#examPage')).not.toContainText(seeded.bundle.currentAuthor.exp);
      await expect(page.locator('[data-question-revision="historical"] details')).toHaveCount(0);
      await page.getByRole('button', {name:'Ver resultado',exact:true}).click();
    }
    await expect(page.locator(feedback)).toContainText(seeded.bundle.oldAuthor.exp);
    if (profile === 'exam') {
      await expect(page.locator('#examResultado .nq-exam-opcao-errada')).toHaveCount(1);
      await page.locator('[data-question-revision="historical"] summary').click();
      await expect(page.locator('[data-question-revision="historical"] details')).toContainText(seeded.bundle.currentAuthor.exp);
    } else if (profile === 'study') {
      await expect(page.locator('#studyFeedback .nq-study-source-link').first()).toHaveAttribute('href', seeded.bundle.oldRefs.cni_hyperkalemia_duan_2024.url);
      await page.locator('[data-action="viewCurrentStudyRevision"]').click();
      await expect(page.locator('#studyCurrentRevision')).toContainText(seeded.bundle.currentAuthor.exp);
      await expect(page.locator('#studyCorrect')).toHaveText('7'); await expect(page.locator('#studyWrong')).toHaveText('3');
    } else {
      await page.getByRole('button', { name: 'Consultar atualização publicada' }).click();
      await expect(page.locator('#nqOffCurrentRevision')).toContainText(seeded.bundle.currentAuthor.exp);
      await expect(page.locator('#nqOffCorrectCount')).toHaveText('7');
    }
    await capture(page, info, `actual-${profile}-history`, feedback);
    expect(await bytes(page, seeded.key)).toEqual(before); await assertZeroStorageWrites(page);
    await resumeAuxiliary(page, profile, true); expect(await bytes(page, seeded.key)).toEqual(before); await assertZeroStorageWrites(page);
  });
  test(`actual ${profile} pending archive upgrades only on confirmation and retains original raw and progress after reload`, async ({ page }, info) => {
    const seeded = await seedAuxiliary(page, profile, false, true), before = await bytes(page, seeded.key);
    const options = page.locator(profile === 'exam' ? '#examOpts button' : profile === 'study' ? '#studyOptions button' : '.nq-off-btn');
    if (profile === 'exam') await expect(options).toHaveCount(0);
    else for (const option of await options.all()) await expect(option).toBeDisabled();
    const button = profile === 'exam' ? '[data-action="_examUseCurrentRevision"]' : profile === 'study' ? '[data-action="useCurrentStudyRevision"]' : '[onclick="useCurrentOfflineRevision()"]';
    await page.locator(button).click();
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), seeded.key);
    const current = profile === 'exam' ? saved.questions[0] : profile === 'study' ? saved.presentations[0].question : saved.question;
    expect(current.id).toBe(seeded.bundle.qid); expect(current._answerPresentation.sourceQuestion.q).toBe(seeded.bundle.currentAuthor.q);
    expect(profile === 'exam' ? saved.questionRevisionOriginalRaw : saved.revisionOriginRaw).toBe(seeded.raw);
    expect((await bytes(page, seeded.key)).progress).toEqual(before.progress);
    await resumeAuxiliary(page, profile, true);
    await expect(page.locator(profile === 'exam' ? '.nq-exam-enunciado' : profile === 'study' ? '#studyQuestionArea .nq-study-question-title' : '.nq-off-question')).toHaveText(seeded.bundle.currentAuthor.q);
    await capture(page, info, `actual-${profile}-current-confirmed`, profile === 'exam' ? '#examOpts button' : profile === 'study' ? '#studyOptions button' : '.nq-off-btn');
  });
}

test('campaign historical answered mapping, archived card and error review stay separate from current content', async ({ page }, info) => {
  const seeded = await seedCampaign(page, true), before = await bytes(page, CAMPAIGN), state = await observed(page);
  expect(before.raw).toBe(seeded.raw); expect(state.current).toEqual(seeded.bundle.oldQuestions.main);
  expect(state.answered).toBe(true); expect(state.characterLastAnswer.correct).toBe(false);
  await expect(page.locator('#campaignQuestionRevisionNotice')).toContainText('technical-earlier');
  await expect(page.locator('#feedback')).toContainText(seeded.bundle.oldAuthor.exp);
  await test.info().attach('campaign-visible-state', { contentType: 'application/json', body: JSON.stringify(await page.evaluate(() => {
    const app = document.getElementById('mainApp'), notice = document.getElementById('campaignQuestionRevisionNotice'), feedback = document.getElementById('feedback');
    return { state: app?.getAttribute('data-lumen-state'), debrief: app?.getAttribute('data-lumen-debrief'),
      noticeDisplay: notice && getComputedStyle(notice).display, feedbackDisplay: feedback && getComputedStyle(feedback).display };
  })) });
  await expect(page.locator('#campaignQuestionRevisionNotice summary')).toBeVisible();
  await expect(page.locator('#feedback')).toBeVisible();
  await page.locator('#campaignQuestionRevisionNotice summary').click();
  await expect(page.locator('#campaignQuestionRevisionNotice details')).toContainText(seeded.bundle.currentAuthor.exp);
  await page.locator('#refs [data-action="openRefResumo"]').click();
  await expect(page.locator('.bib-resumo-modal .nqreader-resumo p')).toHaveText('Resumo técnico anterior preservado.');
  await page.keyboard.press('Escape');
  await expect(page.locator('#refs [data-action="openRefResumo"]')).toBeFocused();
  await capture(page, info, 'campaign-history', '#options .option.correct');
  await page.evaluate(() => (window as any).showSessionWrongAnswers());
  const dialog = page.getByRole('dialog', { name: 'Erros da Jornada' });
  await expect(dialog.locator('.nqreview-option.is-chosen .nqreview-option-text')).toHaveText(seeded.bundle.oldQuestions.main.o[0]);
  await expect(dialog.locator('.nqreview-option.is-correct .nqreview-option-text')).toHaveText(seeded.bundle.oldAuthor.opts[0]);
  await expect(dialog.locator('[data-question-revision="historical"]')).toContainText('technical-earlier');
  await capture(page, info, 'wrong-history', '.nqreview-card');
  expect(await bytes(page, CAMPAIGN)).toEqual(before); expect(await observed(page)).toEqual(state);
  await assertZeroStorageWrites(page);
});

test('campaign pending requires explicit current revision and reload preserves qid, ledger, ordinal, resources and original raw', async ({ page }, info) => {
  const seeded = await seedCampaign(page, false), before = await observed(page), storedBefore = JSON.parse(seeded.raw);
  for (const option of await page.locator('#options .option').all()) await expect(option).toBeDisabled();
  await page.evaluate(() => (window as any).answer(0, document.querySelector('#options .option')));
  expect(await observed(page)).toEqual(before);
  await page.locator('[data-action="useCurrentCampaignQuestionRevision"]').click();
  await expect(page.locator('#question')).toHaveText(seeded.bundle.currentAuthor.q);
  const next = await page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-save-v7')!));
  expect(next.questionPresentation.id).toBe(before.current.id); expect(next.questionRevisionOriginRaw).toBe(seeded.raw);
  for (const key of ['classBenefits', 'journeyAnswerOrdinal', 'forjaPending', 'xp', 'gold', 'lives', 'score', 'correctTotal']) expect(next[key]).toEqual(storedBefore[key]);
  expect(next.questionAnswer).toBeNull(); expect(next.answered).toBe(false);
  await reloadCampaign(page); await expect(page.locator('#question')).toHaveText(seeded.bundle.currentAuthor.q);
  await capture(page, info, 'campaign-current-confirmed', '#options .option');
});

for (const mode of ['refuse', 'readback', 'competing']) test(`campaign current-revision ${mode} preserves prior runtime and cannot overwrite a competing writer`, async ({ page }) => {
  await seedCampaign(page, false); const before = await bytes(page, CAMPAIGN), prior = await observed(page);
  await fault(page, CAMPAIGN, mode); await page.locator('[data-action="useCurrentCampaignQuestionRevision"]').click();
  expect(await observed(page)).toEqual(prior);
  const after = await bytes(page, CAMPAIGN); expect(after.progress).toEqual(before.progress);
  expect(after.raw).toBe(mode === 'competing' ? 'technical-competing-bytes' : before.raw);
});

for (const profile of ['exam', 'study', 'offline'] as const) {
  test(`${profile} historical answered preserves old assessment, current content stays separate and reload gives no credit`, async ({ page }, info) => {
    const seeded = await seedAuxiliary(page, profile, true), before = await bytes(page, seeded.key);
    const source = seeded.bundle.oldQuestions[profile];
    if (profile === 'exam') {
      await expect(page.locator('#examPage')).not.toContainText(source.e);
      await expect(page.locator('#examPage')).not.toContainText(seeded.bundle.currentAuthor.exp);
      await expect(page.locator('[data-question-revision="historical"] details')).toHaveCount(0);
      await page.getByRole('button', {name:'Ver resultado',exact:true}).click();
      await expect(page.locator('#examResultado .nq-exam-opcao-errada')).toHaveCount(1);
      await expect(page.locator('#examResultado .nq-exam-erros')).toContainText(source.e);
      await page.locator('[data-question-revision="historical"] summary').click();
      await expect(page.locator('[data-question-revision="historical"] details')).toContainText(seeded.bundle.currentAuthor.exp);
    } else if (profile === 'study') {
      await expect(page.locator('#studyFeedback')).toContainText(source.e);
      await page.locator('[data-action="viewCurrentStudyRevision"]').click();
      await expect(page.locator('#studyCurrentRevision')).toContainText(seeded.bundle.currentAuthor.exp);
      await expect(page.locator('#studyCorrect')).toHaveText('7'); await expect(page.locator('#studyWrong')).toHaveText('3');
    } else {
      await expect(page.locator('.nq-off-feedback')).toContainText(source.e);
      await page.getByRole('button', { name: 'Consultar atualização publicada' }).click();
      await expect(page.locator('#nqOffCurrentRevision')).toContainText(seeded.bundle.currentAuthor.exp);
      await expect(page.locator('#nqOffCorrectCount')).toHaveText('7');
    }
    await capture(page, info, `${profile}-history`, profile === 'exam' ? '#examResultado .nq-exam-erros' : profile === 'study' ? '#studyFeedback' : '.nq-off-feedback');
    expect(await bytes(page, seeded.key)).toEqual(before); await assertZeroStorageWrites(page);
    await resumeAuxiliary(page, profile, true); expect(await bytes(page, seeded.key)).toEqual(before);
    await assertZeroStorageWrites(page);
  });
  test(`${profile} pending uses current revision only after explicit confirmation and keeps original raw after reload`, async ({ page }, info) => {
    const seeded = await seedAuxiliary(page, profile, false), before = await bytes(page, seeded.key);
    const options = page.locator(profile === 'exam' ? '#examOpts button' : profile === 'study' ? '#studyOptions button' : '.nq-off-btn');
    if (profile === 'exam') await expect(options).toHaveCount(0);
    else for (const option of await options.all()) await expect(option).toBeDisabled();
    const button = profile === 'exam' ? '[data-action="_examUseCurrentRevision"]' : profile === 'study' ? '[data-action="useCurrentStudyRevision"]' : '[onclick="useCurrentOfflineRevision()"]';
    await page.locator(button).click();
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), seeded.key);
    const current = profile === 'exam' ? saved.questions[0] : profile === 'study' ? saved.presentations[0].question : saved.question;
    expect(current.id).toBe(seeded.bundle.qid); expect(current._answerPresentation.sourceQuestion.q).toBe(seeded.bundle.currentAuthor.q);
    expect(profile === 'exam' ? saved.questionRevisionOriginalRaw : saved.revisionOriginRaw).toBe(seeded.raw);
    expect((await bytes(page, seeded.key)).progress).toEqual(before.progress);
    await resumeAuxiliary(page, profile, true);
    await expect(page.locator(profile === 'exam' ? '.nq-exam-enunciado' : profile === 'study' ? '#studyQuestionArea .nq-study-question-title' : '.nq-off-question')).toHaveText(seeded.bundle.currentAuthor.q);
    await capture(page, info, `${profile}-current-confirmed`, profile === 'exam' ? '#examOpts button' : profile === 'study' ? '#studyOptions button' : '.nq-off-btn');
  });
}

for (const mode of ['refuse', 'readback', 'competing']) test(`exam current-revision ${mode} keeps old runtime and raw without analytics credit`, async ({ page }) => {
  const seeded = await seedAuxiliary(page, 'exam', false), before = await bytes(page, EXAM);
  const prior = await page.evaluate(() => JSON.stringify((0, eval)('_examState')));
  await fault(page, EXAM, mode); await page.locator('[data-action="_examUseCurrentRevision"]').click();
  expect(await page.evaluate(() => JSON.stringify((0, eval)('_examState')))).toBe(prior);
  const after = await bytes(page, EXAM); expect(after.progress).toEqual(before.progress);
  expect(after.raw).toBe(mode === 'competing' ? 'technical-competing-bytes' : seeded.raw);
  await expect(page.locator('#examPage')).toContainText('Prova preservada');
});

test('fresh study and offline sessions use the real full bank and current bindings', async ({ page }, info) => {
  await page.evaluate(() => (window as any).startFreeStudyMode());
  await expect(page.locator('#studyOptions button').first()).toBeVisible();
  const study = await page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-study-state')!));
  expect(study.presentations.every((row: any) => row.revisionBinding.profile === 'study')).toBe(true);
  await expect(page.locator('#studyOptions button')).toHaveCount(study.presentations[0].question.o.length);
  await capture(page, info, 'study-fresh-current', '#studyOptions button');
  await page.goto('/offline.html', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.nq-off-btn').first()).toBeVisible();
  const offline = await page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-offline-study-state')!));
  expect(offline.revisionBinding.profile).toBe('offline');
  await expect(page.locator('.nq-off-btn')).toHaveCount(offline.question.o.length);
  await capture(page, info, 'offline-fresh-current', '.nq-off-btn');
});


for (const completed of ['expired', 'all answered']) test(`exam ${completed} historical consultation preserves raw and recorded score without writes`, async ({ page }, info) => {
  const bundle = await fixture(page);
  const raw = await page.evaluate(({ bundle, completed }) => {
    const w = window as any, q = bundle.oldQuestions.exam, chosen = q.a;
    const save = { questions: [q], idx: completed === 'all answered' ? 1 : 0,
      answers: [{ qId: q.id, chosen, correct: true, answered: true, cat: 'geral',
        authoredChoice: w.NQAnswers.originalIndex(q, chosen), optionId: w.NQAnswers.optionId(q, chosen) }],
      questionRevisionBindings: [bundle.oldBindings.exam], savedAt: Date.now(),
      startTime: Date.now() - (completed === 'expired' ? 91 * 60 * 1000 : 1000) };
    const raw = JSON.stringify(save); localStorage.setItem('nefroquest-exam-state', raw); return raw;
  }, { bundle, completed });
  const before = await bytes(page, EXAM); await watchReadOnlyStorage(page, EXAM);
  await page.evaluate(() => (window as any).startExamMode());
  await expect(page.locator('#examResultado')).toBeVisible();
  await expect(page.locator('#examTimer')).toHaveCount(0);
  await expect(page.locator('#examResultado')).toContainText('100%');
  expect((await bytes(page, EXAM)).raw).toBe(raw); expect(await bytes(page, EXAM)).toEqual(before);
  await capture(page, info, `exam-${completed.replace(' ', '-')}-readonly-result`, '#examResultado');
  await page.getByRole('button', { name: 'Voltar ao menu', exact: true }).click();
  expect(await bytes(page, EXAM)).toEqual(before); await assertZeroStorageWrites(page);
});


test('study confirmation stays still when the pointer rests on the lower edge', async ({ page }, info) => {
  await page.evaluate(() => (window as any).startFreeStudyMode());
  await expect(page.locator('#studyOptions button').first()).toBeVisible();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await guest(page);
  await page.evaluate(() => (window as any)._loadTopics());
  const before = await bytes(page, STUDY);
  await page.evaluate(() => (0, eval)('_studySelectedAxes.clear(); NEFRO_AXES.forEach(axis => _studySelectedAxes.add(axis.id)); startStudyMode();'));
  const actions = page.locator('[data-study-resume-choice] .nq-study-start-actions button');
  await expect(actions).toHaveCount(3);
  for (const action of await actions.all()) {
    await page.mouse.move(1, 1);
    await action.scrollIntoViewIfNeeded();
    const box = (await action.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - .5);
    const samples = await action.evaluate(async el => {
      const frames = [];
      for (let i = 0; i < 16; i++) {
        await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
        frames.push({ y: el.getBoundingClientRect().y, hover: el.matches(':hover') });
      }
      return frames;
    });
    await info.attach('pointer-' + await action.innerText(), { contentType: 'application/json', body: JSON.stringify(samples) });
    const positions = samples.map(frame => frame.y);
    expect(Math.max(...positions) - Math.min(...positions)).toBeLessThan(.1);
  }
  await page.locator('[data-study-cancel-start]').click();
  await expect(actions).toHaveCount(0);
  expect(await bytes(page, STUDY)).toEqual(before);
});

for (const held of ['invalid-date', 'completed']) test(`study ${held} save stays held without writes until explicit new-session replacement`, async ({ page }, info) => {
  await page.evaluate(() => (window as any).startFreeStudyMode());
  await expect(page.locator('#studyOptions button').first()).toBeVisible();
  const raw = await page.evaluate(held => {
    const save = JSON.parse(localStorage.getItem('nefroquest-study-state')!);
    if (held === 'invalid-date') save.savedAt = Date.now() + 25 * 60 * 60 * 1000;
    else save.index = save.questions.length;
    const raw = JSON.stringify(save); localStorage.setItem('nefroquest-study-state', raw); return raw;
  }, held);
  await watchReadOnlyStorage(page, STUDY);
  await page.reload({ waitUntil: 'domcontentloaded' }); await guest(page); await page.evaluate(() => (window as any)._loadTopics());
  const before = await bytes(page, STUDY);
  expect(await page.evaluate(() => (window as any).resumeSavedStudyMode())).toBe(false);
  await page.evaluate(() => (0, eval)('_studySelectedAxes.clear(); NEFRO_AXES.forEach(axis => _studySelectedAxes.add(axis.id)); startStudyMode();'));
  await expect(page.locator('[data-study-resume-choice]')).toContainText('Sessão salva preservada');
  await expect(page.locator('[data-study-resume-choice] [data-action="resumeSavedStudyMode"]')).toHaveCount(0);
  expect((await bytes(page, STUDY)).raw).toBe(raw); expect(await bytes(page, STUDY)).toEqual(before);
  await assertZeroStorageWrites(page);
  await capture(page, info, `study-${held}-held`, '[data-study-resume-choice]');
  await page.locator('[data-study-resume-choice] [data-study-confirm-start]').click();
  await expect(page.locator('#studyOptions button').first()).toBeVisible();
  const replaced = await page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-study-state')!));
  expect(replaced.index).toBe(0); expect(replaced.correct).toBe(0); expect(replaced.wrong).toBe(0);
  expect((await bytes(page, STUDY)).progress).toEqual(before.progress);
});


for (const scenario of ['missing choice', 'invalid choice', 'missing choice with metadata', 'invalid choice with metadata',
  'conflicting authored choice', 'conflicting option identity', 'correct choice in wrong list', 'unknown source'] as const) {
  test(`wrong review preserves known content and holds inconsistent records: ${scenario}`, async ({page}) => {
    const bundle = await fixture(page);
    const record = await page.evaluate(({bundle,scenario}) => {
      const w = window as any, question = w.NQAnswers.present(bundle.sources.main[0], {preserveOrder:true});
      const chosen = (question.a + 1) % question.o.length;
      const entry:any = {...question};
      if (scenario === 'invalid choice' || scenario === 'invalid choice with metadata') entry.chosen = 999;
      else if (scenario !== 'missing choice' && scenario !== 'missing choice with metadata') entry.chosen = chosen;
      if (scenario === 'missing choice with metadata' || scenario === 'invalid choice with metadata')
        entry.authoredChoice = w.NQAnswers.originalIndex(question, chosen);
      if (scenario === 'conflicting authored choice') entry.authoredChoice = question.a;
      if (scenario === 'conflicting option identity') entry.selectedOptionId = 'unverified-option';
      if (scenario === 'correct choice in wrong list') entry.chosen = question.a;
      if (scenario === 'unknown source') entry.q = 'Texto técnico sem identidade publicada';
      (0,eval)('_sessionWrongAnswers').splice(0, (0,eval)('_sessionWrongAnswers').length, entry);
      return {entry, raw:JSON.stringify((0,eval)('_sessionWrongAnswers'))};
    }, {bundle,scenario});
    const before = await observed(page);
    await watchReadOnlyStorage(page,CAMPAIGN);
    await page.evaluate(() => (window as any).showSessionWrongAnswers());
    const dialog = page.getByRole('dialog',{name:'Erros da Jornada'});
    await expect(dialog).toBeVisible();
    if (scenario === 'missing choice' || scenario === 'invalid choice') {
      await expect(dialog.locator('.nqreview-question')).toHaveText(record.entry.q);
      await expect(dialog.locator('.nqreview-option-text')).toHaveText(record.entry.o);
      await expect(dialog.locator('.is-correct')).toHaveAttribute('data-option-index',String(record.entry.a));
      await expect(dialog.locator('.is-chosen')).toHaveCount(0);
      await expect(dialog.locator('.nqreview-unrecorded')).toHaveText('A alternativa escolhida não foi registrada nesta sessão.');
    } else {
      await expect(dialog.locator('.nqreview-unrecorded[role="alert"]')).toContainText('indisponível');
      await expect(dialog.locator('.nqreview-question')).toHaveCount(0);
      await expect(dialog.locator('.is-chosen, .is-correct')).toHaveCount(0);
    }
    expect(await page.evaluate(() => JSON.stringify((0,eval)('_sessionWrongAnswers')))).toBe(record.raw);
    expect(await observed(page)).toEqual(before);
    await assertZeroStorageWrites(page);
  });
}

// Answer credit is conditional on committing its primary session snapshot.
// Reuse the real authored fixture/catalog above; faults affect Storage only.
const answerCommitProgressKeys = [...progressKeys, 'nq_last_study',
  'nefroquest-comp-stats', 'nefroquest-all-answered-qids'];
async function answerCommitSnapshot(page: Page, mode: 'study' | 'offline') {
  return page.evaluate(({ mode, keys, key }) => {
    const runtime = JSON.parse((0, eval)(mode === 'study'
      ? 'JSON.stringify({correct:studyModeCorrect,wrong:studyModeWrong,axis:_studyAxisStats,answer:_studyAnswers[studyModeIndex]||null,question:_studyPresentations[studyModeIndex],revision:_studyRevisions[studyModeIndex]})'
      : 'JSON.stringify({correct:correctCount,answer:offlineAnswer,question:currentPresentation,revision:offlineRevision})'));
    const raw = localStorage.getItem(key)!;
    const checked = (window as any).questionRevisionCatalog.inspect(runtime.question,
      { profile: mode, binding: runtime.revision?.binding });
    return { raw, saved: JSON.parse(raw), runtime,
      known: { status: checked.status, historical: checked.value?.historical },
      progress: Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)])) };
  }, { mode, keys: answerCommitProgressKeys, key: mode === 'study' ? STUDY : OFFLINE });
}

async function prepareAnswerCommit(page: Page, mode: 'study' | 'offline') {
  // Capture real preexisting identities while the full bank is still loaded.
  const existingIdentity = await page.evaluate(() => {
    const w = window as any, otherId = String(w.questionBank[1].id);
    const comp = w.nqGetCompIds(String(w.questionBank[0].id))[0] || w.nqGetCompIds(otherId)[0];
    if (!comp) throw new Error('The existing bank must expose a real indexed competency.');
    return { otherId, comp };
  });
  const seeded = await seedAuxiliary(page, mode, false);
  await page.locator(mode === 'study' ? '[data-action="useCurrentStudyRevision"]' : '[onclick="useCurrentOfflineRevision()"]').click();
  await expect(page.locator(mode === 'study' ? '#studyOptions button' : '.nq-off-btn')).toHaveCount(4);
  await page.evaluate(({ bundle, mode, existingIdentity }) => {
    const w = window as any, day = 86400000, today = new Date().setHours(0, 0, 0, 0);
    const { otherId, comp } = existingIdentity;
    const existing: Record<string, unknown> = {
      'nefroquest-stats': { gamesPlayed: 2, bestLevel: 3, bestScore: 420, questionsAnsweredAllTime: 6 },
      'nefroquest-detailed-stats': { version: 1, totalQuestions: 6, totalCorrect: 4, totalWrong: 2,
        byTopic: {}, byCategory: { geral: { correct: 4, wrong: 2, total: 6 } },
        questionHistory: [{ qid: otherId, topic: 'Technical existing progress', correct: true, time: 10, date: new Date(today - day).toISOString() }],
        dailyActivity: {}, timeStats: { totalTime: 60, questionCount: 6 }, mostMissed: {}, syncedMastered: [otherId] },
      'nefroquest-sr-data': { [bundle.qid]: { S: 3, D: 4.9, interval: 3, due: today + 3 * day, last: today - day, reps: 2, lapses: 1 },
        [otherId]: { S: 1.5, D: 6, interval: 2, due: today - day, last: today - 3 * day, reps: 4, lapses: 2 } },
      'nefroquest-mastered': [otherId], 'nefroquest-mastered-ids': [otherId],
      'unlockedArticles': [bundle.ref], 'nq-unlocked-refs': [bundle.ref],
      'nq_last_study': String(today - day), 'nefroquest-comp-stats': { [comp]: { c: 4, t: 6 } },
      'nefroquest-all-answered-qids': [otherId]
    };
    for (const [key, value] of Object.entries(existing)) localStorage.setItem(key,
      key === 'nq_last_study' ? String(value) : JSON.stringify(value, null, 2));
    // Normalize through the real synchronizer before measuring reload invariance.
    if (mode === 'study') w.syncMasteredToDetailedStats();
  }, { bundle: seeded.bundle, mode, existingIdentity });
  return seeded;
}

async function refuseAnswerCommit(page: Page, mode: 'study' | 'offline', failure: 'concurrent' | 'refused') {
  return page.evaluate(({ mode, failure, keys, key }) => {
    const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
    const originalRaw = get.call(localStorage, key)!;
    const replacement = JSON.parse(originalRaw);
    if (mode === 'study') replacement.savedAt += 1;
    const replacementRaw = JSON.stringify(replacement, null, 2);
    const trace: any = { phase: 'answer', primaryReads: [], primaryAttempts: [], progressWrites: [], externalMutations: [] };
    let replaced = false, explicitSaveResult: boolean;
    const correct = (0, eval)(mode === 'study' ? '_studyPresentations[studyModeIndex].a' : 'currentPresentation.a');
    Storage.prototype.getItem = function(k) {
      const captured = get.call(this, k);
      if (this === localStorage && k === key) {
        trace.primaryReads.push({ phase: trace.phase, raw: captured });
        if (failure === 'concurrent' && trace.phase === 'answer' && !replaced) {
          replaced = true; set.call(localStorage, key, replacementRaw);
          trace.externalMutations.push(replacementRaw);
        }
      }
      return captured;
    };
    Storage.prototype.setItem = function(k, value) {
      if (this === localStorage && k === key) {
        trace.primaryAttempts.push({ phase: trace.phase, value: String(value) });
        if (failure === 'refused') throw new DOMException('Technical primary save refusal', 'QuotaExceededError');
      }
      if (this === localStorage && keys.includes(k)) trace.progressWrites.push({ phase: trace.phase, key: k, value: String(value) });
      return set.call(this, k, value);
    };
    try {
      if (mode === 'study') (window as any).answerStudyQuestion(correct);
      else (0, eval)('answerQuestion')(correct, null);
      // Observe a real saver return in a separate phase, never replace its API.
      trace.phase = 'probe';
      explicitSaveResult = (0, eval)(mode === 'study' ? '_saveStudyState' : 'saveOfflineSession')();
    } finally {
      Storage.prototype.getItem = get; Storage.prototype.setItem = set;
    }
    return { originalRaw, replacementRaw, explicitSaveResult, trace,
      rawAfter: get.call(localStorage, key),
      warning: document.body.textContent?.includes('Não foi possível salvar esta resposta. Recarregue para continuar.'),
      storageMethodsRestored: Storage.prototype.getItem === get && Storage.prototype.setItem === set };
  }, { mode, failure, keys: answerCommitProgressKeys, key: mode === 'study' ? STUDY : OFFLINE });
}

for (const mode of ['study', 'offline'] as const) for (const failure of ['concurrent', 'refused'] as const) {
  test(`${mode} answer commit guard ${failure} preserves credit on failure and records exactly once after reload`, async ({ page }, info) => {
    const seeded = await prepareAnswerCommit(page, mode);
    const before = await answerCommitSnapshot(page, mode);
    const faultResult = await refuseAnswerCommit(page, mode, failure);
    const afterRefusal = await answerCommitSnapshot(page, mode);
    await capture(page, info, `${mode}-answer-commit-${failure}-refused`, mode === 'study' ? '#studyQuestionArea' : '#nqOffOptions');
    await resumeAuxiliary(page, mode, true);
    const afterReload = await answerCommitSnapshot(page, mode);
    await page.evaluate(mode => {
      if (mode === 'study') (window as any).answerStudyQuestion((0, eval)('_studyPresentations[studyModeIndex].a'));
      else (0, eval)('answerQuestion')((0, eval)('currentPresentation.a'), null);
    }, mode);
    const afterSuccess = await answerCommitSnapshot(page, mode);
    await resumeAuxiliary(page, mode, true);
    const afterReplay = await answerCommitSnapshot(page, mode);
    const report = { mode, failure, qid: seeded.bundle.qid, before, faultResult, afterRefusal, afterReload, afterSuccess, afterReplay };
    await info.attach('answer-commit-guard', { contentType: 'application/json', body: JSON.stringify(report, null, 2) });

    expect(before.known).toEqual({ status: 'known', historical: false });
    expect(before.runtime.answer).toBeNull();
    for (const key of answerCommitProgressKeys) expect(before.progress[key]).not.toBeNull();
    expect(JSON.parse(before.progress['nefroquest-sr-data']!)[seeded.bundle.qid].reps).toBe(2);
    expect(JSON.parse(before.progress['nefroquest-detailed-stats']!).totalQuestions).toBeGreaterThan(0);
    expect(faultResult.storageMethodsRestored).toBe(true);
    expect(faultResult.explicitSaveResult).toBe(false);
    if (failure === 'concurrent') {
      expect(faultResult.replacementRaw).not.toBe(faultResult.originalRaw);
      expect(faultResult.trace.externalMutations).toEqual([faultResult.replacementRaw]);
      expect(faultResult.trace.primaryAttempts.filter((r: any) => r.phase === 'answer')).toEqual([]);
    } else expect(faultResult.trace.primaryAttempts.filter((r: any) => r.phase === 'answer')).toHaveLength(1);
    expect(faultResult.rawAfter).toBe(failure === 'concurrent' ? faultResult.replacementRaw : before.raw);
    expect(afterRefusal.progress).toEqual(before.progress);
    expect(faultResult.trace.progressWrites).toEqual([]);
    expect(afterRefusal.runtime.correct).toBe(before.runtime.correct);
    expect(afterRefusal.runtime.answer).toBeNull();
    expect(faultResult.warning).toBe(true);
    expect(afterReload.raw).toBe(faultResult.rawAfter);
    expect(afterReload.runtime.answer).toBeNull();
    expect(afterReload.progress).toEqual(before.progress);
    expect(afterSuccess.runtime.answer.correct).toBe(true);
    expect(afterSuccess.runtime.correct).toBe(before.runtime.correct + 1);
    expect(mode === 'study' ? afterSuccess.saved.correct : afterSuccess.saved.correctCount).toBe(before.runtime.correct + 1);
    expect(mode === 'study' ? afterSuccess.saved.presentations[0].answer.correct : afterSuccess.saved.answer.correct).toBe(true);
    const initialStats = JSON.parse(before.progress['nefroquest-detailed-stats']!);
    const creditedStats = JSON.parse(afterSuccess.progress['nefroquest-detailed-stats']!);
    expect(creditedStats.totalQuestions).toBe(initialStats.totalQuestions + 1);
    expect(creditedStats.totalCorrect).toBe(initialStats.totalCorrect + 1);
    const initialSR = JSON.parse(before.progress['nefroquest-sr-data']!);
    const creditedSR = JSON.parse(afterSuccess.progress['nefroquest-sr-data']!);
    if (mode === 'study') expect(creditedSR[seeded.bundle.qid].reps).toBe(initialSR[seeded.bundle.qid].reps + 1);
    else expect(afterSuccess.progress['nefroquest-sr-data']).toBe(before.progress['nefroquest-sr-data']);
    expect(afterReplay.raw).toBe(afterSuccess.raw);
    expect(afterReplay.progress).toEqual(afterSuccess.progress);
    expect(afterReplay.runtime.correct).toBe(afterSuccess.runtime.correct);
  });
}
