import { test, expect, Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { injectGameState } from '../helpers/game';
import { saveBase } from '../helpers/fixtures';

/**
 * Jogador mais atrás na jornada que o save padrão — nível 3, 32 acertos. Os
 * cenários da Central dependem desses números, então eles ficam explícitos.
 *
 * DETAILED_STATS abaixo NÃO usa `statsBase`: tem forma própria (byTopic,
 * questionHistory, timeStats, mostMissed) que os outros specs não exercitam.
 * Forçá-lo no fixture comum daria consolidação no papel e divergência no uso.
 */
const SAVE = saveBase({
  level: 3, xp: 84, xpToNext: 240, score: 1682,
  streak: 2, gold: 271, correctTotal: 32, idx: 6,
  timestamp: Date.now() - 60 * 60 * 1000,
});

const DETAILED_STATS = {
  version: 1,
  totalQuestions: 30,
  totalCorrect: 20,
  totalWrong: 10,
  byTopic: {},
  byCategory: {
    acido_base: { correct: 9, wrong: 1 },
    drc: { correct: 2, wrong: 8 },
    dialise: { correct: 5, wrong: 5 },
  },
  questionHistory: [],
  dailyActivity: {
    '2026-08-10': { count: 12, correct: 8, time: 360 },
    '2026-08-11': { count: 8, correct: 6, time: 210 },
  },
  timeStats: { totalTime: 570, questionCount: 20 },
  mostMissed: {},
  syncedMastered: [],
};

// ID-only saves below intentionally exercise current, unambiguous legacy migration.
// Pin four-option records without published history to keep migration unambiguous.
const LEGACY_CURRENT_STUDY_QIDS = ['1e5e88e9', '4b0822ae', '70129a64'];

type CommandCenterOptions = {
  sparse?: boolean;
  compStats?: Record<string, { c: number; t: number }>;
  rawStorage?: Record<string, string>;
};

const DASHBOARD_TABS = [
  { id: 'overview', name: 'Visão geral' },
  { id: 'skills', name: 'Competências' },
  { id: 'achievements', name: 'Conquistas' },
  { id: 'library', name: 'Grimório' },
  { id: 'ranking', name: 'Ranking' },
  { id: 'mapa', name: 'Estudo direcionado' },
] as const;

async function gotoGame(page: Page) {
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
}

async function openCommandCenter(page: Page, options: CommandCenterOptions = {}) {
  await gotoGame(page);
  await page.waitForFunction(() => typeof (window as any).openDashboard === 'function');
  await page.evaluate(() => (window as any)._loadTopics());
  await page.evaluate(({ save, stats, sparse, compStats, rawStorage }) => {
    localStorage.clear();
    localStorage.setItem('nefroquest-save', JSON.stringify(save));
    localStorage.setItem('nefroquest-detailed-stats', JSON.stringify(sparse ? {
      ...stats,
      totalQuestions: 2,
      totalCorrect: 1,
      totalWrong: 1,
      byCategory: { drc: { correct: 1, wrong: 1 } },
      dailyActivity: {},
    } : stats));
    const ids = ((window as any).questionBank || []).slice(0, 2).map((question: any) => String(question.id || question.qid));
    localStorage.setItem('nefroquest-sr-data', JSON.stringify({
      [ids[0]]: { due: Date.now() - 86_400_000, interval: 3, reps: 2 },
      [ids[1]]: { due: Date.now() + 86_400_000, interval: 3, reps: 2 },
      orphaned_question: { due: Date.now() - 86_400_000, interval: 3, reps: 2 },
    }));
    if (compStats) localStorage.setItem('nefroquest-comp-stats', JSON.stringify(compStats));
    Object.entries(rawStorage || {}).forEach(([key, value]) => localStorage.setItem(key, value));
  }, {
    save: SAVE,
    stats: DETAILED_STATS,
    sparse: !!options.sparse,
    compStats: options.compStats || null,
    rawStorage: options.rawStorage || null,
  });

  await page.evaluate(() => (window as any).openDashboard());
  await expect(page.locator('#nqDashboard[data-dashboard-state="ready"]')).toBeVisible({ timeout: 15_000 });
}

async function waitForDashboardTabTerminal(page: Page, tabId: typeof DASHBOARD_TABS[number]['id']) {
  const dashboard = page.locator('#nqDashboard');
  if (tabId === 'mapa') {
    await expect(dashboard.locator('#nqDashMapResult')).not.toHaveText('');
  } else if (tabId === 'achievements') {
    await expect.poll(() => dashboard.locator('.nqd-badge-path img').evaluateAll(images => images.every(image => {
      const img = image as HTMLImageElement;
      return img.complete && img.naturalWidth > 0;
    }))).toBe(true);
  } else if (tabId === 'library') {
    // O Grimório tem DOIS desfechos legítimos: com acervo desenha o resumo e a
    // estante; vazio desenha só o bloco de ação. Exigir o resumo sempre fazia
    // este helper esperar um elemento que o vazio deixou de renderizar de
    // propósito, travando a aba num estado que nunca chegaria.
    await expect(dashboard.locator('.nqd-library-overview, [data-library-empty]').first()).toBeVisible();
  } else if (tabId === 'ranking') {
    await expect(dashboard.locator('.nqd-ranking-skeleton')).toHaveCount(0, { timeout: 20_000 });
  }
}

test.describe('Central de Comando do aprendizado', () => {
  test('mantém assets do dashboard disponíveis offline sem duplicar chaves versionadas', async ({ page, context }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'O contrato do SW precisa de uma única execução Chromium.');
    await page.goto('/offline.html');
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
      await navigator.serviceWorker.ready;
    });
    if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
      await page.reload();
    }
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

    const assetPath = '/styles/lumen/dashboard.css';
    await page.evaluate(async path => {
      for (const cacheName of await caches.keys()) {
        if (!cacheName.startsWith('nefroquest-v')) continue;
        const cache = await caches.open(cacheName);
        for (const request of await cache.keys()) {
          if (new URL(request.url).pathname === path) await cache.delete(request);
        }
      }
    }, assetPath);

    const online = await page.evaluate(async path => {
      const response = await fetch(`${path}?v=cache-contract-a`);
      return { ok: response.ok, hasDashboardCss: (await response.text()).includes('#nqDashboard') };
    }, assetPath);
    expect(online).toEqual({ ok: true, hasDashboardCss: true });
    const cachedAfterOnline = await page.evaluate(async path => {
      const urls: string[] = [];
      for (const cacheName of await caches.keys()) {
        if (!cacheName.startsWith('nefroquest-v')) continue;
        const cache = await caches.open(cacheName);
        for (const request of await cache.keys()) {
          const url = new URL(request.url);
          if (url.pathname === path) urls.push(url.href);
        }
      }
      return urls;
    }, assetPath);
    expect(cachedAfterOnline).toHaveLength(1);
    expect(new URL(cachedAfterOnline[0]).search).toBe('');

    await context.setOffline(true);
    const offline = await page.evaluate(async path => {
      try {
        const response = await fetch(`${path}?v=cache-contract-b`);
        return { ok: response.ok, hasDashboardCss: (await response.text()).includes('#nqDashboard') };
      } catch (error) {
        return { ok: false, hasDashboardCss: false };
      }
    }, assetPath);
    const badgePaths = [
      ...Array.from({ length: 5 }, (_, index) => `/assets/badges/badge${index + 1}-384.jpg`),
      ...Array.from({ length: 5 }, (_, index) => `/assets/badges/badge${index + 1}.png`),
      ...['hemodialise', 'guardiao', 'cristal', 'transplante', 'microscopio', 'centenario', 'precisao', 'hardcore', 'alquimia', 'grimorio', 'louros', 'campeao']
        .map(name => `/assets/achievements/${name}.webp`),
    ];
    const precachedBadges = await page.evaluate(async paths => Promise.all(paths.map(async path => {
      try {
        const response = await fetch(path);
        const blob = await response.blob();
        return { path, ok: response.ok, type: response.headers.get('content-type') || blob.type, bytes: blob.size };
      } catch (error) {
        return { path, ok: false, type: '', bytes: 0 };
      }
    })), badgePaths);
    await context.setOffline(false);

    expect(offline).toEqual({ ok: true, hasDashboardCss: true });
    expect(precachedBadges.filter(badge => !badge.ok || !badge.type.startsWith('image/') || badge.bytes <= 1_000)).toEqual([]);
    const cachedAssetUrls = await page.evaluate(async path => {
      const urls: string[] = [];
      for (const cacheName of await caches.keys()) {
        if (!cacheName.startsWith('nefroquest-v')) continue;
        const cache = await caches.open(cacheName);
        for (const request of await cache.keys()) {
          const url = new URL(request.url);
          if (url.pathname === path) urls.push(url.href);
        }
      }
      return urls;
    }, assetPath);
    expect(cachedAssetUrls).toHaveLength(1);
    expect(new URL(cachedAssetUrls[0]).search).toBe('');
  });

  test('apresenta a entrada do Átrio como Painel', async ({ page }) => {
    await gotoGame(page);
    await expect(page.locator('button[data-atrium-route="dashboard"]')).toContainText('Painel');
    await expect(page.locator('#welcomeProfilePopup [data-action="openDashboard"]')).toContainText('Painel');
  });

  test('trackQuestionAnswer registra cada competência da questão exatamente uma vez', async ({ page }) => {
    await gotoGame(page);
    await page.waitForFunction(() => typeof (window as any).trackQuestionAnswer === 'function');
    await page.evaluate(() => (window as any)._loadTopics());

    const result = await page.evaluate(() => {
      const bank = (window as any).questionBank || [];
      const getCompIds = (window as any).nqGetCompIds;
      const question = bank.find((candidate: any) => {
        const qid = candidate.qid || candidate.id;
        return qid && typeof getCompIds === 'function' && getCompIds(qid).length > 0;
      });
      if (!question) throw new Error('O banco não forneceu uma questão classificável para o teste.');

      const ids = [...new Set(getCompIds(question.qid || question.id))];
      localStorage.removeItem('nefroquest-comp-stats');
      (window as any).trackQuestionAnswer(question, true, 12);
      const stored = JSON.parse(localStorage.getItem('nefroquest-comp-stats') || '{}');
      localStorage.setItem('nefroquest-comp-stats', JSON.stringify({ [ids[0]]: [] }));
      (window as any).trackQuestionAnswer(question, true, 12);
      const repaired = JSON.parse(localStorage.getItem('nefroquest-comp-stats') || '{}');
      return { ids, stored, repaired };
    });

    expect(result.ids.length).toBeGreaterThan(0);
    expect(Object.keys(result.stored).sort()).toEqual([...result.ids].sort());
    for (const id of result.ids) expect(result.stored[id]).toEqual({ c: 1, t: 1 });
    for (const id of result.ids) expect(result.repaired[id]).toEqual({ c: 1, t: 1 });
  });

  test('trackQuestionAnswer normaliza formatos antigos sem perder containers estruturais', async ({ page }) => {
    await gotoGame(page);
    await page.waitForFunction(() => typeof (window as any).trackQuestionAnswer === 'function');
    await page.evaluate(() => (window as any)._loadTopics());

    const results = await page.evaluate(rawCases => {
      const question = ((window as any).questionBank || []).find((candidate: any) => candidate && (candidate.qid || candidate.id));
      if (!question) throw new Error('O banco não forneceu uma questão real para o teste.');
      return rawCases.map(raw => {
        localStorage.setItem('nefroquest-detailed-stats', raw);
        let threw = false;
        try {
          (window as any).trackQuestionAnswer(question, true, 12);
        } catch (error) {
          threw = true;
        }
        let stored: any = null;
        try {
          stored = JSON.parse(localStorage.getItem('nefroquest-detailed-stats') || 'null');
        } catch (error) {
          stored = null;
        }
        return {
          threw,
          object: Boolean(stored && typeof stored === 'object' && !Array.isArray(stored)),
          historyArray: Array.isArray(stored?.questionHistory),
          dailyActivityObject: Boolean(stored?.dailyActivity && typeof stored.dailyActivity === 'object' && !Array.isArray(stored.dailyActivity)),
          byTopicObject: Boolean(stored?.byTopic && typeof stored.byTopic === 'object' && !Array.isArray(stored.byTopic)),
          byCategoryObject: Boolean(stored?.byCategory && typeof stored.byCategory === 'object' && !Array.isArray(stored.byCategory)),
        };
      });
    }, [
      '[]',
      JSON.stringify({ questionHistory: {}, dailyActivity: 'x', byTopic: [] }),
    ]);

    expect(results).toEqual([
      { threw: false, object: true, historyArray: true, dailyActivityObject: true, byTopicObject: true, byCategoryObject: true },
      { threw: false, object: true, historyArray: true, dailyActivityObject: true, byTopicObject: true, byCategoryObject: true },
    ]);
  });

  test('abre como página interna, preserva as seis áreas e mostra uma única ação principal', async ({ page }) => {
    await openCommandCenter(page);

    const dashboard = page.locator('#nqDashboard');
    await expect(dashboard).toHaveClass(/nq-command-center/);
    await expect(dashboard).not.toHaveAttribute('aria-modal', 'true');
    await expect(page.getByRole('navigation', { name: 'Áreas do Painel' })).toBeVisible();

    const tabs = dashboard.locator('[data-dash-tab]');
    await expect(tabs).toHaveCount(5);
    await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true');
    const primary = dashboard.locator('[data-nqd-primary="true"]:visible');
    await expect(primary).toHaveCount(1);
    await expect(primary).toHaveAttribute('data-action', /\S+/);
    await expect(primary).not.toHaveText('');
    await expect(dashboard.locator('.nqd-next-action:visible').first()).toBeVisible();

    const box = await dashboard.boundingBox();
    expect(box).not.toBeNull();
    expect(Math.round(box!.width)).toBe(page.viewportSize()!.width);
    expect(Math.round(box!.height)).toBe(page.viewportSize()!.height);
  });

  test('não diagnostica lacuna com amostra insuficiente e conta apenas revisões agendadas vencidas', async ({ page }) => {
    await openCommandCenter(page, { sparse: true });

    const dashboard = page.locator('#nqDashboard');
    await expect(dashboard.locator('[data-action-kind="gap"]')).toHaveCount(0);
    await expect(dashboard.locator('[data-action-kind="review"]')).toContainText('1 questão para revisar');
    await expect(dashboard).not.toContainText('Tendência');
    await expect(dashboard).not.toContainText('conquista recente');
  });

  test('não converte competência sem amostra em desempenho de zero por cento', async ({ page }) => {
    await openCommandCenter(page, { sparse: true });
    await page.getByRole('tab', { name: 'Competências', exact: true }).click();
    await waitForDashboardTabTerminal(page, 'skills');

    const withoutSample = page.locator('#nqDashboard .nqs-area:is([data-state="unseen"], [data-state="sample"])');
    await expect(withoutSample).toHaveCount(7);
    for (const row of await withoutSample.all()) {
      await expect(row).toContainText(/Sem amostra|Amostra inicial/);
      await expect(row).not.toContainText('0%');
    }
    await expect(page.locator('#nqDashboard .nqs-vertex-point')).toHaveCount(0);
    await expect(page.locator('#nqDashboard .nqs-area[data-state="sample"]')).toContainText('2 respostas');
  });

  test('abre a recomendação exata de menor desempenho em vez de selecionar todos os temas', async ({ page }) => {
    await openCommandCenter(page, { rawStorage: { "nefroquest-sr-data": "{}" } });
    const cta = page.locator('#nqDashboard .nqd-next-actions').getByRole('button', { name: 'Estudar esta área', exact: true });
    await expect(cta).toBeVisible();
    await cta.click();

    await expect(page.locator('#studyModePage')).toBeVisible();
    const selectedAxes = await page.evaluate(() => [...((window as any)._studySelectedAxes || [])]);
    expect(selectedAxes).toEqual(['drc']);
  });

  test('Escolher temas abre uma página operável sem responder a campanha', async ({ page }) => {
    test.setTimeout(60_000);
    await gotoGame(page);
    await injectGameState(page);
    const gameSnapshot = () => page.evaluate(() => ({
      answered: Boolean((window as any).state?.answered),
      currentId: (window as any).state?.current?.qid || (window as any).state?.current?.id || null,
      score: (window as any).state?.score,
      question: document.getElementById('question')?.textContent || '',
      options: [...document.querySelectorAll<HTMLButtonElement>('#options .option')].map(option => ({
        disabled: option.disabled,
        className: option.className,
      })),
    }));
    const before = await gameSnapshot();

    await page.evaluate(() => (window as any).openDashboard());
    await expect(page.locator('#nqDashboard[data-dashboard-state="ready"]')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('tab', { name: 'Competências', exact: true }).click();
    await page.getByRole('button', { name: 'Escolher temas', exact: true }).click();

    const dialog = page.locator('.study-mode-popup[role="main"]');
    await expect(dialog).toBeVisible();
    await expect(dialog).not.toHaveAttribute('aria-modal', 'true');
    await expect(page.locator('#studyModePage')).toHaveCount(0);

    await expect(page.locator('#mainApp')).toBeHidden();

    const axis = dialog.locator('#axisCardList [role="button"][aria-pressed]').first();
    await axis.focus();
    const beforePressed = await axis.getAttribute('aria-pressed');
    await axis.press('Enter');
    await expect(dialog.locator(`#${await axis.getAttribute('id')}`)).toHaveAttribute('aria-pressed', beforePressed === 'true' ? 'false' : 'true');

    await page.keyboard.press('A');
    await page.keyboard.press('1');
    expect(await gameSnapshot()).toEqual(before);
  });

  test('ignora formatos persistidos incompatíveis sem derrubar a Central', async ({ page }) => {
    test.setTimeout(60_000);
    await openCommandCenter(page, {
      rawStorage: {
        'nq-unlocked-refs': '{"unexpected":true}',
        unlockedArticles: '17',
        'nq-bib-favorites': 'null',
        'nefroquest-achievements': '{"century_club":true}',
        'nefroquest-comp-stats': '{"registro-incompleto"',
      },
    });

    const dashboard = page.locator('#nqDashboard[data-dashboard-state="ready"]');
    await expect(dashboard).toBeVisible();
    for (const tabName of ['Conquistas', 'Grimório']) {
      await page.getByRole('tab', { name: tabName, exact: true }).click();
      await expect(page.getByRole('tabpanel', { name: tabName })).toBeVisible();
    }
  await page.evaluate(() => (window as any).openDirectedStudy());
    await expect(page.locator('#nqdPane-mapa')).toBeVisible();
    await expect(dashboard.locator('.nqd-error')).toHaveCount(0);

    const trackingDidNotThrow = await page.evaluate(() => {
      const bank = (window as any).questionBank || [];
      const getCompIds = (window as any).nqGetCompIds;
      const question = bank.find((candidate: any) => {
        const qid = candidate.qid || candidate.id;
        return qid && typeof getCompIds === 'function' && getCompIds(qid).length > 0;
      });
      if (!question) throw new Error('O banco não forneceu uma questão classificável para o teste.');
      try {
        (window as any).trackQuestionAnswer(question, true, 12);
        return true;
      } catch (error) {
        return false;
      }
    });
    expect(trackingDidNotThrow).toBe(true);
  });

  test('no nível máximo conserva o avatar pessoal sem recolocar evoluções na Visão geral', async ({ page }) => {
    await gotoGame(page);
    await page.waitForFunction(() => typeof (window as any).openDashboard === 'function');
    await page.evaluate(save => {
      localStorage.clear();
      localStorage.setItem('nefroquest-save', JSON.stringify({ ...save, level: 10, xp: 0, xpToNext: 1 }));
      (window as any).openDashboard();
    }, SAVE);
    const dashboard = page.locator('#nqDashboard[data-dashboard-state="ready"]');
    await expect(dashboard).toBeVisible({ timeout: 15_000 });
    await expect(dashboard.locator('#nqdPane-overview .nqd-journey,.nqd-form-trail,.nqd-form-node')).toHaveCount(0);
    await expect(dashboard.locator('.nqd-stage-art img')).toHaveAttribute('src', /\/nivel_10\.webp$/);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nefroquest-save') || '{}').level)).toBe(10);
    await expect(dashboard.locator('.nqd-stage')).not.toContainText('Nível 11');
  });

  test('preserva o Set público de eixos após reabrir o seletor de estudo', async ({ page }) => {
    await gotoGame(page);
    await page.waitForFunction(() => typeof (window as any).resumeSavedStudyMode === 'function');
    await page.evaluate(() => (window as any)._loadTopics());
    const result = await page.evaluate(() => {
      const original = (window as any)._studySelectedAxes;
      (window as any).showAxesSelector();
      const sameAfterSelector = original === (window as any)._studySelectedAxes;
      document.querySelectorAll('.study-mode-popup').forEach(element => element.remove());
      return { sameAfterSelector };
    });
    expect(result.sameAfterSelector).toBe(true);
  });

  test('retoma estudo na ordem salva e restaura o estado pedagógico sem confirmação destrutiva', async ({ page }) => {
    await gotoGame(page);
    await page.waitForFunction(() => typeof (window as any).resumeSavedStudyMode === 'function');
    await page.evaluate(() => (window as any)._loadTopics());
    const saved = await page.evaluate(qids => {
      const questions = qids.map(id => {
        const question = ((window as any).questionBank || []).find((entry: any) => String(entry.id || entry.qid) === id);
        if (!question) throw new Error('Missing pinned legacy study fixture: ' + id);
        return question;
      });
      const ids = questions.map((question: any) => String(question.id || question.qid));
      const state = {
        questions: [ids[2], ids[0], ids[1]], index: 1.5, correct: 1, wrong: 1,
        axisStats: { drc: { correct: 1, wrong: 1 } }, savedAt: Date.now(),
      };
      localStorage.setItem('nefroquest-study-state', JSON.stringify(state));
      return { state, expectedQuestion: questions[0].q };
    }, LEGACY_CURRENT_STUDY_QIDS);
    const confirmCalls = await page.evaluate(() => {
      let calls = 0;
      window.confirm = () => { calls += 1; return false; };
      (window as any).resumeSavedStudyMode();
      return calls;
    });
    expect(confirmCalls).toBe(0);
    await expect(page.locator('#studyModePage')).toBeVisible();
    await expect(page.locator('#studyQuestionArea')).toContainText(saved.expectedQuestion);
    const progress = Number(await page.locator('#studyProgress').textContent());
    expect(Number.isInteger(progress)).toBe(true);
    expect(progress).toBeGreaterThanOrEqual(1);
    expect(progress).toBeLessThanOrEqual(saved.state.questions.length);
    await expect(page.locator('#studyQuestionArea .study-option-btn')).toHaveCount(4);
  });

  test('retoma estudo com índice ausente ou negativo sempre em uma pergunta válida', async ({ page }) => {
    await gotoGame(page);
    await page.waitForFunction(() => typeof (window as any).resumeSavedStudyMode === 'function');
    await page.evaluate(() => (window as any)._loadTopics());
    const fixtures = await page.evaluate(qids => {
      const questions = qids.map(id => {
        const question = ((window as any).questionBank || []).find((entry: any) => String(entry.id || entry.qid) === id);
        if (!question) throw new Error('Missing pinned legacy study fixture: ' + id);
        return question;
      });
      const ids = questions.map((question: any) => String(question.id || question.qid));
      const base = { questions: [ids[2], ids[0], ids[1]], correct: 0, wrong: 0, axisStats: {}, savedAt: Date.now() };
      return [
        { state: base, expectedQuestion: questions[2].q },
        { state: { ...base, index: -4 }, expectedQuestion: questions[2].q },
      ];
    }, LEGACY_CURRENT_STUDY_QIDS);

    for (const fixture of fixtures) {
      await page.evaluate(state => {
        localStorage.setItem('nefroquest-study-state', JSON.stringify(state));
        (window as any).resumeSavedStudyMode();
      }, fixture.state);
      await expect(page.locator('#studyModePage')).toBeVisible();
      await expect(page.locator('#studyQuestionArea')).toContainText(fixture.expectedQuestion);
      const progress = Number(await page.locator('#studyProgress').textContent());
      expect(Number.isInteger(progress)).toBe(true);
      expect(progress).toBeGreaterThanOrEqual(1);
      expect(progress).toBeLessThanOrEqual(fixture.state.questions.length);
    }
  });

  test('revisão do plano abre somente cards agendados vencidos, sem perguntas inéditas', async ({ page }) => {
    await openCommandCenter(page);
    const dueId = await page.evaluate(() => {
      const first = (window as any).questionBank[0];
      return String(first.id || first.qid);
    });
    await page.locator('[data-action="_dashStartSRStudy"]').click();
    await expect(page.locator('#studyModePage')).toBeVisible();
    await expect(page.locator('.nq-study-session-progress')).toHaveText('Questão 1 de 1');
    await expect(page.locator('#studyProgress')).toHaveText('1');
    expect(await page.evaluate(() => (0, eval)('studyModeQuestions.map(q => String(q.qid || q.id))'))).toEqual([dueId]);
  });

  test('oferece navegação por teclado e devolve o foco a um acionador real e visível', async ({ page }) => {
    test.setTimeout(60_000);
    await gotoGame(page);
    await page.waitForFunction(() => typeof (window as any).openDashboard === 'function');
    await page.locator('[data-portal-route="guest"]').click();
    await expect(page.locator('#welcomeScreen')).toBeVisible();
    const opener = page.locator('button[data-atrium-route="dashboard"]');
    await opener.focus();
    await opener.click();
    await expect(page.locator('#nqDashboard[data-dashboard-state="ready"]')).toBeVisible({ timeout: 15_000 });

    const overviewTab = page.getByRole('tab', { name: 'Visão geral' });
    await overviewTab.focus();
    const tabOrientation = await overviewTab.locator('xpath=..').getAttribute('aria-orientation');
    await page.keyboard.press(tabOrientation === 'vertical' ? 'ArrowDown' : 'ArrowRight');
    const skillsTab = page.getByRole('tab', { name: 'Competências' });
    await expect(skillsTab).toBeFocused();
    await expect(skillsTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel', { name: 'Competências' })).toBeVisible();

    const focusBounds = await page.evaluate(() => {
      const root = document.getElementById('nqDashboard')!;
      const focusable = [...root.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])')]
        .filter(element => element.tabIndex >= 0 && element.offsetParent !== null && !element.closest('[hidden]'));
      const first = focusable[0];
      const last = focusable.at(-1)!;
      first.dataset.focusTrapStart = 'true';
      last.dataset.focusTrapEnd = 'true';
      last.focus();
      return { lastTag: last.tagName };
    });
    expect(focusBounds.lastTag).toBeTruthy();
    const lastFocusable = page.locator('#nqDashboard [data-focus-trap-end="true"]');
    await page.keyboard.press('Tab');
    await expect(page.locator('#nqDashboard [data-focus-trap-start="true"]')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(lastFocusable).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(page.locator('#nqDashboard')).toHaveCount(0);
    await expect(opener).toBeFocused();
    await expect(opener).toBeVisible();
  });

  test('alcança por Tab os detalhes do Mapa e as artes das Conquistas com requisitos expostos', async ({ page }) => {
    await openCommandCenter(page);

    const expectTabReachable = async (target: ReturnType<Page['locator']>) => {
      await expect(target).toBeVisible();
      const predecessor = await target.evaluate(element => {
        const root = document.getElementById('nqDashboard')!;
        const focusable = [...root.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])')]
          .filter(candidate => candidate.tabIndex >= 0 && candidate.offsetParent !== null && !candidate.closest('[hidden]'));
        const index = focusable.indexOf(element as HTMLElement);
        if (index <= 0) throw new Error('O detalhe não tem um controle anterior na ordem de teclado.');
        focusable[index - 1].dataset.keyboardPredecessor = 'true';
        focusable[index - 1].focus();
        return true;
      });
      expect(predecessor).toBe(true);
      await page.keyboard.press('Tab');
      await expect(target).toBeFocused();
    };

  await page.evaluate(() => (window as any).openDirectedStudy());
    await expectTabReachable(page.locator('#nqDashboard details[data-map-group]:visible > summary').first());
    await page.evaluate(() => { const w = window as any; w.closeDashboard(); return w.openDashboard(); });
    await page.getByRole('tab', { name: 'Conquistas', exact: true }).click();
    const pane = page.getByRole('tabpanel', { name: 'Conquistas', exact: true });
    await expect(pane.locator('details, summary, .nqd-achievement-detail')).toHaveCount(0);
    const requirements = await page.evaluate(() => (0, eval)('ACHIEVEMENTS_LIST').filter((item: any) => item.id !== 'acid_base_master').map((item: any) => ({ id: item.id, description: item.description })));
    await expect(pane.locator('.nqd-achievement:visible')).toHaveCount(requirements.length);
    // Verifica cada vínculo e texto visível em uma leitura, sem duas idas
    // ao navegador por conquista. A ordenação da coleção pode variar.
    const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
    const copies = pane.locator('.nqd-achievement:visible .nqd-achievement-copy:visible');
    await expect(copies).toHaveCount(requirements.length);
    const visible = await copies.evaluateAll(nodes => nodes.map(node => ({
      id: node.closest<HTMLElement>('[data-achievement-id]')!.dataset.achievementId!,
      description: node.textContent,
    })));
    expect(visible.sort(byId)).toEqual(requirements.sort(byId));
    const preservedKeys = ['nefroquest-save', 'nefroquest-save-v7', 'nefroquest-detailed-stats', 'nefroquest-achievements', 'nefroquest-badge-history'];
    const before = await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), preservedKeys);
    await expect(pane.getByRole('button', { name: 'Objetivos', exact: true })).toHaveCount(0);
    const acquired = await pane.locator('.nqd-achievement.is-unlocked').count();
    const unlockedFilter = pane.getByRole('button', { name: 'Conquistadas', exact: true });
    await expectTabReachable(unlockedFilter);
    await page.keyboard.press('Enter');
    await expect(unlockedFilter).toHaveAttribute('aria-pressed', 'true');
    await expect(pane.locator('.nqd-achievement:visible')).toHaveCount(acquired);
    const allFilter = pane.getByRole('button', { name: 'Todas', exact: true });
    await expectTabReachable(allFilter);
    await page.keyboard.press('Enter');
    await expect(allFilter).toHaveAttribute('aria-pressed', 'true');
    await expect(pane.locator('.nqd-achievement:visible')).toHaveCount(requirements.length);
    const firstCard = pane.locator('.nqd-achievement').first();
    const art = firstCard.locator('.nqd-achievement-mark');
    const title = await firstCard.locator('.nqd-achievement-title').innerText();
    const requirement = await firstCard.locator('.nqd-achievement-copy').innerText();
    await expectTabReachable(art);
    await page.keyboard.press('Enter');
    const detail = page.getByRole('dialog', { name: title, exact: true });
    await expect(detail).toBeVisible();
    await expect(detail).toContainText(requirement);
    await page.keyboard.press('Escape');
    await expect(detail).toHaveCount(0);
    await expect(art).toBeFocused();
    expect(await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), preservedKeys)).toEqual(before);
  });

  test('isola do jogo os atalhos de resposta enquanto a Central está aberta', async ({ page }) => {
    test.setTimeout(60_000);
    await gotoGame(page);
    await injectGameState(page);
    await expect(page.locator('#options .option')).toHaveCount(4);

    const gameSnapshot = () => page.evaluate(() => ({
      answered: Boolean((window as any).state?.answered),
      currentId: (window as any).state?.current?.qid || (window as any).state?.current?.id || null,
      score: (window as any).state?.score,
      correctTotal: (window as any).state?.correctTotal,
      question: document.getElementById('question')?.textContent || '',
      feedback: document.getElementById('feedback')?.textContent || '',
      options: [...document.querySelectorAll<HTMLButtonElement>('#options .option')].map(option => ({
        disabled: option.disabled,
        className: option.className,
      })),
      competencyStats: localStorage.getItem('nefroquest-comp-stats'),
    }));

    const before = await gameSnapshot();
    expect(before.answered).toBe(false);
    expect(before.options.every(option => !option.disabled)).toBe(true);

    await page.evaluate(() => (window as any).openDashboard());
    await expect(page.locator('#nqDashboard[data-dashboard-state="ready"]')).toBeVisible({ timeout: 15_000 });
    await page.evaluate(() => {
      document.body.tabIndex = -1;
      document.body.focus();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'A', bubbles: true, repeat: true }));
    });
    expect(await gameSnapshot()).toEqual(before);
    await page.keyboard.press('A');
    expect(await gameSnapshot()).toEqual(before);
    await page.keyboard.press('1');
    expect(await gameSnapshot()).toEqual(before);
    await page.keyboard.press('Enter');

    await expect(page.locator('#nqDashboard')).toBeVisible();
    expect(await gameSnapshot()).toEqual(before);
  });

  test('Enter no acionador real abre a Central sem avançar uma campanha já respondida', async ({ page }) => {
    test.setTimeout(60_000);
    await gotoGame(page);
    await page.locator('[data-portal-route="guest"]').click();
    await injectGameState(page);
    const wrongIndex = await page.evaluate(() => ((Number((window as any).state?.current?.a) || 0) + 1) % 4);
    await page.locator('#options .option').nth(wrongIndex).click();
    await expect.poll(() => page.evaluate(() => Boolean((window as any).state?.answered))).toBe(true);
    await expect(page.locator('#nextBtn')).toBeVisible();

    const gameSnapshot = () => page.evaluate(() => ({
      answered: Boolean((window as any).state?.answered),
      currentId: (window as any).state?.current?.qid || (window as any).state?.current?.id || null,
      index: (window as any).state?.idx,
      question: document.getElementById('question')?.textContent || '',
      nextVisible: Boolean(document.getElementById('nextBtn')?.getClientRects().length),
    }));
    const before = await gameSnapshot();

    const launcher = page.locator('#actionDock [data-action="openDashboard"]:visible, #mobileBottomDock [data-action="openDashboard"]:visible').first();
    await expect(launcher).toBeVisible();
    await launcher.focus();
    await launcher.press('Enter');

    await expect(page.locator('#nqDashboard[data-dashboard-state="ready"]')).toBeVisible({ timeout: 15_000 });
    expect(await gameSnapshot()).toEqual(before);
  });

  test('ao abrir pelo menu de perfil não devolve o foco a um botão que ficou oculto', async ({ page }) => {
    test.setTimeout(60_000);
    await gotoGame(page);
    await page.waitForFunction(() => typeof (window as any).openDashboard === 'function');
    await page.locator('[data-portal-route="guest"]').click();
    await expect(page.locator('#welcomeScreen')).toBeVisible();
    const profileOpener = page.locator('#welcomeProfilePopup [data-action="openDashboard"]');
    await page.evaluate(() => {
      // Fixture admin: o menu sincroniza as permissões e seu grupo ao abrir.
      (0, eval)("authUser = { id: 'nq-profile-test-admin', app_metadata: { is_admin: true } }");
    });
    await page.locator('#welcomeProfileBtn').click();
    await expect(profileOpener).toBeVisible();
    await profileOpener.focus();
    await profileOpener.click();
    await expect(page.locator('#nqDashboard[data-dashboard-state="ready"]')).toBeVisible({ timeout: 15_000 });

    await page.keyboard.press('Escape');
    await expect(page.locator('#nqDashboard')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => {
      const active = document.activeElement as HTMLElement | null;
      return Boolean(active
        && active.matches('[data-action="openDashboard"], [data-atrium-route="dashboard"]')
        && active.getClientRects().length
        && !active.closest('.profile-popup:not(.open)'));
    })).toBe(true);
  });

  test('mantém todas as áreas acessíveis e rotuladas sem transformar o mapa em conteúdo bloqueado', async ({ page }) => {
    await openCommandCenter(page);

    const expected = [
      ['Visão geral', 'Visão geral'],
      ['Competências', 'Competências'],
      ['Conquistas', 'Conquistas'],
      ['Grimório', 'Grimório'],
      ['Ranking', 'Ranking da Ordem'],
    ];

    for (const [tabName, heading] of expected) {
      await page.getByRole('tab', { name: tabName, exact: true }).click();
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    }

  await page.evaluate(() => (window as any).openDirectedStudy());
    await expect(page.locator('#nqdPane-mapa')).not.toContainText('Bloqueada');
    await expect(page.locator('#nqdDirectedTitle')).toHaveText('Estudo direcionado');
    const newMap = page.locator('#nqdPane-mapa');
    await expect(newMap.locator('#nqDashMapSearch')).toBeVisible();
    await expect(newMap.locator('#nqDashMapFilter')).toHaveCount(0);
    await expect(newMap.locator('[data-map-group][open]')).toHaveCount(0);
    await expect(newMap.locator('[data-map-more]')).toContainText('Ver outras 10 áreas');
    await expect(newMap.locator('#nqDashMapResult strong')).toHaveText('16 áreas para estudar');
    const firstArea = newMap.locator('[data-map-area]:visible').first();
    await expect(firstArea.getByRole('button', { name: /^Estudar esta área:/ })).toBeVisible();
    await newMap.locator('#nqDashMapSearch').focus();
    await expect(newMap.locator('#nqDashMapSearch')).toBeFocused();
    await newMap.locator('#nqDashMapSearch').fill('dialise');
    await expect(newMap.locator('.nqd-map-node:visible')).not.toHaveCount(0);
    await expect(newMap.locator('#nqDashMapResult')).toContainText(/\d+ áreas? encontradas? · \d+ temas? nesta lista/);
  });

  test('o mapa expande uma área por vez e filtra o histórico sem mudar as respostas', async ({ page }) => {
    await openCommandCenter(page, {
      compStats: {
        ab_disturbio_misto: { c: 1, t: 5 },
        ab_atr: { c: 1, t: 1 },
      },
    });
  await page.evaluate(() => (window as any).openDirectedStudy());
    await waitForDashboardTabTerminal(page, 'mapa');
    const map = page.locator('#nqdPane-mapa');
    const groups = map.locator('details[data-map-group]');
    expect(await groups.count()).toBeGreaterThan(1);
    await expect(groups.first()).not.toHaveAttribute('open', '');
    await groups.first().locator('summary').click();
    await expect(groups.first()).toHaveAttribute('open', '');
    await expect(map.locator('.nqd-map-node[data-state="sample"] p').first()).not.toContainText('%');
    await groups.nth(1).locator('summary').click();
    await expect(groups.nth(1)).toHaveAttribute('open', '');
    await expect(groups.first()).not.toHaveAttribute('open', '');

    const storedBefore = await page.evaluate(() => localStorage.getItem('nefroquest-comp-stats'));
    await map.locator('#nqDashMapFilter').selectOption('answered');
    await expect(map.locator('.nqd-map-node:visible')).toHaveCount(2);
    await expect(map.locator('.nqd-map-node[data-state="unseen"]:visible')).toHaveCount(0);
    await expect(map.locator('#nqDashMapResult')).toHaveText('1 área encontrada · 2 temas nesta lista');
    await map.locator('#nqDashMapFilter').selectOption('unseen');
    expect(await map.locator('.nqd-map-node:visible').count()).toBeGreaterThan(0);
    await expect(map.locator('.nqd-map-node:not([data-state="unseen"]):visible')).toHaveCount(0);

    await map.locator('#nqDashMapFilter').selectOption('all');
    const uniqueTheme = await map.locator('.nqd-map-node').evaluateAll(nodes => {
      const labels = nodes.map(node => node.getAttribute('data-search') || '').filter(Boolean);
      return labels.find(label => labels.filter(candidate => candidate.includes(label)).length === 1) || '';
    });
    expect(uniqueTheme).not.toBe('');
    await map.locator('#nqDashMapSearch').fill(uniqueTheme);
    await expect(map.locator('.nqd-map-node:visible')).toHaveCount(1);
    await expect(map.locator('.nqd-map-node:visible')).toHaveAttribute('data-search', uniqueTheme);
    await expect(map.locator('#nqDashMapResult')).toHaveText('1 área encontrada · 1 tema nesta lista');
    await expect(map.locator('[data-map-area]:visible').getByRole('button', { name: /^Estudar esta área:/ })).toBeVisible();

    await map.locator('#nqDashMapSearch').fill('tema que certamente não existe');
    await expect(map.locator('#nqDashMapEmpty')).toBeVisible();
    await expect(map.locator('details[data-map-group]:visible')).toHaveCount(0);
    await expect(map.locator('[data-map-area]:visible')).toHaveCount(0);
    await map.getByRole('button', { name: 'Limpar busca e filtro' }).click();
    await expect(map.locator('#nqDashMapSearch')).toHaveValue('');
    await expect(map.locator('#nqDashMapEmpty')).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem('nefroquest-comp-stats'))).toBe(storedBefore);
  });

  test('devolve desejo às conquistas com badges reais carregados de forma eager e sem progresso decorativo', async ({ page }) => {
    await openCommandCenter(page, { rawStorage: { 'nefroquest-achievements': JSON.stringify(['arqui_nefromante_slayer']) } });
    const dashboard = page.locator('#nqDashboard');
    await expect(dashboard.locator('.nqd-conduct-spine')).toHaveCount(0);
    const preservedKeys = ['nefroquest-save', 'nefroquest-save-v7', 'nefroquest-detailed-stats', 'nefroquest-achievements', 'nefroquest-badge-history'];
    const before = await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), preservedKeys);

    const badgeImages = dashboard.locator('.nqd-badge-path img');
    await expect(badgeImages).toHaveCount(5);
    await expect.poll(() => badgeImages.evaluateAll(images => images.every(image => {
      const img = image as HTMLImageElement;
      return img.complete && img.naturalWidth > 0 && img.naturalHeight > 0 && img.getAttribute('loading') !== 'lazy';
    }))).toBe(true);
    // Com srcset/sizes, naturalWidth representa a largura corrigida pela
    // densidade. A resolução do arquivo selecionado é conferida à parte.
    const badgeResolutions = await badgeImages.evaluateAll(images => Promise.all(images.map(async image => {
      const source = new Image();
      source.src = (image as HTMLImageElement).currentSrc;
      await source.decode();
      return { width: source.naturalWidth, height: source.naturalHeight };
    })));
    expect(badgeResolutions.every(size => size.width >= 384 && size.height >= 384)).toBe(true);

    await page.getByRole('tab', { name: 'Conquistas', exact: true }).click();
    const achievements = page.getByRole('tabpanel', { name: 'Conquistas' });
    for (let index = 1; index <= 5; index += 1) {
      await expect(achievements.locator(`.nqd-badge-path img[src="assets/badges/badge${index}-384.jpg"]`)).toBeVisible();
    }
    await expect(achievements.locator('.nqd-achievement-spotlight')).toContainText('Faltam 8 acertos');
    await expect(achievements.locator('.nqd-achievement-spotlight [role="progressbar"]')).toHaveAttribute('aria-valuenow', '32');
    await expect(achievements.locator('.nqd-achievement-spotlight [role="progressbar"]')).toHaveAttribute('aria-valuemax', '40');
    await expect(achievements.locator('.nqd-achievement-mark img[src="assets/achievements/campeao.webp"]')).toHaveCount(1);
    await expect(achievements.locator('.nqd-achievement-filter[aria-pressed="true"]')).toHaveText('Todas');
    await expect(achievements.getByRole('button', { name: 'Objetivos', exact: true })).toHaveCount(0);
    await expect(achievements.locator('.nqd-achievement:visible')).toHaveCount(11);
    const artwork = achievements.locator('.nqd-achievement-mark img');
    await expect(artwork).toHaveCount(11);
    // Todas precisam ser de fato servidas e decodificadas, inclusive as que
    // só aparecem após mudar o filtro. Um <img> quebrado não é uma arte.
    for (const img of await artwork.all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((element: HTMLImageElement) =>
        element.complete && element.naturalWidth >= 300 && element.naturalHeight >= 300
      )).toBe(true);
    }
    const artSources = await artwork.evaluateAll(images => images.map(image => image.getAttribute('src')));
    expect(new Set(artSources).size).toBe(11);
    // Aquisição real determina a cor; porcentagem e filtro não concedem selos.
    const filtros = await achievements.locator('.nqd-achievement').evaluateAll(cards => cards.map(card => ({
      locked: card.classList.contains('is-locked'),
      filter: getComputedStyle(card.querySelector('.nqd-achievement-mark img')!).filter,
    })));
    expect(filtros.some(f => f.locked), "cenário sem conquista bloqueada").toBe(true);
    expect(filtros.some(f => !f.locked), "cenário sem conquista adquirida").toBe(true);
    for (const f of filtros) {
      if (f.locked) expect(f.filter, JSON.stringify(f)).toContain('grayscale(1)');
      else expect(f.filter, JSON.stringify(f)).toBe('none');
    }
    const earnedFilter = achievements.getByRole('button', { name: 'Conquistadas', exact: true });
    await earnedFilter.focus();
    await page.keyboard.press('Enter');
    await expect(earnedFilter).toBeFocused();
    await expect(achievements.locator('.nqd-achievement-filter[aria-pressed="true"]')).toHaveText('Conquistadas');
    await expect(achievements.locator('[data-achievement-status]:visible')).toHaveCount(1);
    await expect(achievements.locator('[data-achievement-id="arqui_nefromante_slayer"]')).toBeVisible();
    const visibleStatuses = await achievements.locator('[data-achievement-status]:visible').evaluateAll(cards => cards.map(card => card.getAttribute('data-achievement-status')));
    expect(visibleStatuses.every(status => status === 'unlocked')).toBe(true);
    await expect(achievements.locator('#nqdAchievementFilterStatus')).toHaveText('1 conquista exibida.');
    await achievements.getByRole('button', { name: 'Todas', exact: true }).click();
    await expect(achievements.locator('.nqd-achievement:visible')).toHaveCount(11);
    expect(await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), preservedKeys)).toEqual(before);
  });

  test('conquistas continuam legíveis e operáveis com texto a 200% no celular', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openCommandCenter(page, { rawStorage: { 'nefroquest-achievements': JSON.stringify(['arqui_nefromante_slayer']) } });
    await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
    await page.getByRole('tab', { name: 'Conquistas', exact: true }).click();
    const pane = page.getByRole('tabpanel', { name: 'Conquistas' });
    const preservedKeys = ['nefroquest-save', 'nefroquest-save-v7', 'nefroquest-detailed-stats', 'nefroquest-achievements', 'nefroquest-badge-history'];
    const before = await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), preservedKeys);
    await expect(pane.getByRole('button', { name: 'Objetivos', exact: true })).toHaveCount(0);
    for (const name of ['Todas', 'Conquistadas']) {
      const button = pane.getByRole('button', { name, exact: true });
      await button.focus();
      await page.keyboard.press('Enter');
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(button).toBeFocused();
      expect(await button.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      await expect(pane.locator('.nqd-achievement:visible')).toHaveCount(name === 'Todas' ? 11 : 1);
    }
    await pane.getByRole('button', { name: 'Todas', exact: true }).click();
    const longCard = pane.locator('[data-achievement-id="grimoire_master"]');
    const title = longCard.locator('.nqd-achievement-title');
    const paneBox = await pane.boundingBox();
    const titleBox = await title.boundingBox();
    expect(titleBox!.width, 'a arte não pode comprimir a leitura em uma coluna estreita').toBeGreaterThan(paneBox!.width * .7);
    await expect(pane.locator('.nqd-achievement-detail, details')).toHaveCount(0);
    const requirement = longCard.locator('.nqd-achievement-copy');
    const originalRequirement = await page.evaluate(() => (0, eval)('ACHIEVEMENTS_LIST').find((item: any) => item.id === 'grimoire_master').description);
    await expect(requirement).toHaveText(originalRequirement);
    await requirement.evaluate(element => element.scrollIntoView({ block: 'end' }));
    await expect(requirement).toBeVisible();
    expect(await longCard.evaluate(card => !['auto', 'scroll'].includes(getComputedStyle(card).overflowY) && card.scrollHeight <= card.clientHeight + 1)).toBe(true);
    expect(await requirement.evaluate(element => {
      const card = element.closest('.nqd-achievement')!.getBoundingClientRect();
      const frame = element.closest('.nqd-main')!.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(element);
      return [...range.getClientRects()].every(rect => rect.left >= card.left - 1 && rect.right <= card.right + 1 && rect.top >= frame.top - 1 && rect.bottom <= frame.bottom + 1);
    })).toBe(true);
    expect(await page.evaluate(keys => Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])), preservedKeys)).toEqual(before);
  });

  test('organiza o Grimório por descoberta sem inventar denominador de conhecimento', async ({ page }) => {
    await page.route('**/*', route => new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort());
    await page.routeWebSocket('**/*', socket => socket.close());
    await gotoGame(page);
    await page.waitForFunction(() => typeof (window as any).openDashboard === 'function');
    await page.evaluate(() => (window as any)._loadTopics());
    await page.evaluate(() => {
      const refKeys = [...new Set(((window as any).questionBank || []).flatMap((question: any) => Array.isArray(question.r) ? question.r : []))].slice(0, 3);
      localStorage.setItem('nq-unlocked-refs', JSON.stringify(refKeys));
      localStorage.setItem('unlockedArticles', JSON.stringify([0, 1, 2]));
      (window as any).openDashboard();
    });
    await expect(page.locator('#nqDashboard[data-dashboard-state="ready"]')).toBeVisible({ timeout: 15_000 });
    await page.getByRole('tab', { name: 'Grimório', exact: true }).click();
    const library = page.getByRole('tabpanel', { name: 'Grimório' });
    await expect(library.getByRole('tab', { name: 'Todos' })).toBeVisible();
    await expect(library.getByRole('option', { name: 'Mais recentes', exact: true })).toBeAttached();
    await expect(library.locator('.nqd-library-item .nqd-state', { hasText: /^Referência$/ })).toHaveCount(0);
    await expect(library.locator('.nqd-library-item').first()).toHaveAttribute('data-library-year', /\d{4}/);
    const works = library.locator('[data-library-work]');
    await expect(works.filter({ has: page.locator('[data-library-discovered="true"]') })).toHaveCount(6);
    await expect(library.locator('.nqd-library-summary')).toHaveText(`Obras com conteúdo descoberto: 6/${await works.count()}`);
    await expect(library.locator('[role="progressbar"]')).toHaveCount(0);

    // O leitor em popup conserva os dados editoriais da fonte; filtros e
    // favoritos mantêm a descoberta e devolvem o foco à ação de origem.
    const original = await page.evaluate(() => (0, eval)('nefroArticles[2]'));
    const card = library.locator('[data-library-item]').filter({ has: page.locator('[data-library-key="__art_2"]') });
    await expect(card.locator('.nqd-library-authors')).toHaveText(original.autores);
    await expect(card.locator('.nqd-library-publication')).toContainText(original.jornal);
    await expect(card.locator('.nqd-library-rarity')).toHaveText('Épico');
    await expect(card.locator('.nqd-library-impact p')).toHaveText(original.impacto);
    await card.getByRole('button', { name: 'Ler resumo', exact: true }).click();
    const reader = page.locator('.bib-resumo-modal [role="dialog"]');
    await expect(reader).toBeVisible();
    await expect(reader.locator('.nqreader-rarity')).toHaveText('Épico');
    await expect(reader.locator('.nqreader-resumo p')).toHaveText(original.resumo);
    await expect(reader.locator('.nqreader-conclusao p')).toHaveText(original.conclusao);
    await expect(reader.locator('.nqreader-curiosidade p')).toHaveText(original.curiosidade);
    await reader.getByRole('button', { name: 'Concluir leitura', exact: true }).click();
    await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
    await expect(card.getByRole('button', { name: 'Ler resumo', exact: true })).toBeFocused();
    await card.getByRole('button', { name: 'Adicionar aos favoritos' }).click();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nq-bib-favorites') || '[]'))).toContain('__art_2');
    await library.getByRole('tab', { name: 'Favoritos' }).click();
    await library.getByRole('searchbox', { name: 'Buscar no Grimório' }).fill(original.autores);
    await expect(library.locator('[data-library-item]:visible')).toHaveCount(1);
    await card.getByRole('button', { name: 'Ler resumo', exact: true }).click();
    await expect(reader.locator('.nqreader-resumo p')).toHaveText(original.resumo);
    await page.keyboard.press('Escape');
    await expect(page.locator('.bib-resumo-modal')).toHaveCount(0);
    await expect(card.getByRole('button', { name: 'Ler resumo', exact: true })).toBeFocused();
    await card.getByRole('button', { name: 'Remover dos favoritos' }).click();
    await expect(card).toBeHidden();
    await expect(library.locator('#nqDashLibraryNoResults')).toBeVisible();
  });

  test('texto ampliado mantém a coluna e as ações dentro do painel e permite percorrer os sete dias', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 });
    await openCommandCenter(page);
    await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
    const pane = page.locator('#nqdPane-overview');
    const bounds = await pane.boundingBox();
    for (const selector of ['[data-overview-section]', '.nqd-study-primary', '.nqd-study-secondary', '.nqd-pulse-bars']) {
      for (const element of await pane.locator(selector).all()) {
        const box = await element.boundingBox();
        if (!box) continue;
        expect(box.x, selector).toBeGreaterThanOrEqual(bounds!.x - 1);
        expect(box.x + box.width, selector).toBeLessThanOrEqual(bounds!.x + bounds!.width + 1);
      }
    }
    await expect(pane.locator('.nqd-journey,.nqd-form-trail')).toHaveCount(0);
    const pulse = pane.locator('.nqd-pulse-bars');
    await pulse.focus();
    await expect(pulse).toBeFocused();
    await page.keyboard.press('End');
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => pulse.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
    await pulse.evaluate(el => { el.scrollLeft = el.scrollWidth; });
    const lastDayVisible = await pulse.evaluate(el => {
      const frame = el.getBoundingClientRect();
      const last = el.lastElementChild!.getBoundingClientRect();
      return last.right <= frame.right + 1 && last.left >= frame.left;
    });
    expect(lastDayVisible).toBe(true);
  });

  test('mostra as seis áreas sem rolagem lateral no celular', async ({ page }) => {
    for (const [width, expectedRows] of [[390, 2], [320, 3]] as const) {
      await page.setViewportSize({ width, height: 844 });
      await openCommandCenter(page);
      const layout = await page.locator('#nqDashboard .nqd-nav').evaluate(nav => {
        const frame = nav.getBoundingClientRect();
        const tabs = [...nav.querySelectorAll<HTMLElement>('[data-dash-tab]')];
        const boxes = tabs.map(tab => tab.getBoundingClientRect());
        return {
          scrollWidth: nav.scrollWidth,
          clientWidth: nav.clientWidth,
          rows: new Set(boxes.map(box => Math.round(box.top))).size,
          allVisible: boxes.every(box => box.width > 0 && box.left >= frame.left - 1 && box.right <= frame.right + 1),
        };
      });
      expect(layout.scrollWidth, width + 'px: navegação não pode rolar de lado').toBeLessThanOrEqual(layout.clientWidth + 1);
      expect(layout.rows).toBe(expectedRows);
      expect(layout.allVisible).toBe(true);
      await page.getByRole('tab', { name: 'Grimório' }).click();
      await expect(page.getByRole('tab', { name: 'Grimório' })).toHaveAttribute('aria-selected', 'true');
    }
  });

  test('o mapa permanece operável em 390 e 320 pixels', async ({ page }) => {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await openCommandCenter(page);
  await page.evaluate(() => (window as any).openDirectedStudy());
      const map = page.locator('#nqdPane-mapa');
      await map.locator('details[data-map-group]').first().locator('summary').click();
      const metrics = await map.evaluate(element => ({
        scrollWidth: element.scrollWidth,
        clientWidth: element.clientWidth,
        searchHeight: element.querySelector('#nqDashMapSearch')?.getBoundingClientRect().height || 0,
      }));
      expect(metrics.scrollWidth, `${width}px: mapa sem rolagem lateral`).toBeLessThanOrEqual(metrics.clientWidth + 1);
      expect(metrics.searchHeight).toBeGreaterThanOrEqual(44);
    }
  });

  test('em 360×800 nenhuma área vaza horizontalmente e todos os controles visíveis têm alvo de 44px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openCommandCenter(page);

    const primary = page.locator('[data-nqd-primary="true"]:visible');
    await primary.scrollIntoViewIfNeeded();
    const primaryReachable = await primary.evaluate(element => {
      const box = element.getBoundingClientRect(), frame = element.closest('.nqd-main')!.getBoundingClientRect();
      return box.top >= frame.top - 1 && box.bottom <= frame.bottom + 1
        && element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    });
    expect(primaryReachable, 'a ação em Agora fica alcançável após Seu ritmo, sem ser obstruída').toBe(true);

    for (const tabInfo of DASHBOARD_TABS) {
      if (tabInfo.id === 'mapa') await page.evaluate(() => (window as any).openDirectedStudy());
      else await page.locator(`[data-dash-tab="${tabInfo.id}"]`).click();
      const metrics = await page.evaluate(tabId => {
        const root = document.getElementById('nqDashboard')!;
        const pane = root.querySelector<HTMLElement>(`[data-dash-pane="${tabId}"]`)!;
        const isVisible = (element: HTMLElement) => {
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
        };
        const tooSmall = [...root.querySelectorAll<HTMLElement>('button, a[href], input, select, summary, [role="tab"]')]
          .filter(isVisible)
          .map(element => ({
            label: element.getAttribute('aria-label') || element.textContent?.trim().slice(0, 60) || element.tagName,
            height: element.getBoundingClientRect().height,
          }))
          .filter(target => target.height < 43.5);
        const paneRect = pane.getBoundingClientRect();
        const paneOverflow = [...pane.children]
          .filter((element): element is HTMLElement => element instanceof HTMLElement)
          .filter(isVisible)
          .filter(element => !element.matches('.nqd-badge-path'))
          .map(element => ({
            element: element.id || element.className || element.tagName,
            rect: element.getBoundingClientRect(),
          }))
          .filter(({ rect }) => rect.left < paneRect.left - 1 || rect.right > paneRect.right + 1)
          .map(({ element, rect }) => ({ element, left: rect.left, right: rect.right }));
        const invalidHorizontalScrollers = [...pane.querySelectorAll<HTMLElement>('.nqd-badge-path')]
          .filter(isVisible)
          .map(element => ({ element, style: getComputedStyle(element), rect: element.getBoundingClientRect() }))
          .filter(({ element, style, rect }) => {
            const containedGrid = style.display === 'grid' && element.scrollWidth <= element.clientWidth + 1;
            return (!containedGrid && !['auto', 'scroll'].includes(style.overflowX))
              || rect.left < paneRect.left - 1 || rect.right > paneRect.right + 1;
          })
          .map(({ element, style, rect }) => ({
            element: element.className,
            overflowX: style.overflowX,
            left: rect.left,
            right: rect.right,
          }));
        return {
          documentOverflow: document.documentElement.scrollWidth - window.innerWidth,
          rootOverflow: root.scrollWidth - root.clientWidth,
          tooSmall,
          paneOverflow,
          invalidHorizontalScrollers,
        };
      }, tabInfo.id);

      expect(metrics.documentOverflow, `${tabInfo.name}: overflow do documento`).toBeLessThanOrEqual(1);
      expect(metrics.rootOverflow, `${tabInfo.name}: overflow da Central`).toBeLessThanOrEqual(1);
      expect(metrics.paneOverflow, `${tabInfo.name}: conteúdo comum excede o painel`).toEqual([]);
      expect(metrics.invalidHorizontalScrollers, `${tabInfo.name}: scroller horizontal não está contido`).toEqual([]);
      expect(metrics.tooSmall, `${tabInfo.name}: alvos menores que 44px`).toEqual([]);
    }
  });

  test('hover e foco preservam a geometria do conteúdo e mantêm foco visível', async ({ page }) => {
    await openCommandCenter(page);
    const action = page.locator('[data-nqd-primary="true"]:visible');
    const actionBefore = await action.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
    await action.hover();
    await page.waitForTimeout(180);
    const actionAfterHover = await action.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });
    await action.focus();
    const focusStyle = await action.evaluate(element => {
      const style = getComputedStyle(element);
      return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth };
    });
    const actionAfterFocus = await action.evaluate(element => {
      const rect = element.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });

    expect(actionAfterHover.width).toBeCloseTo(actionBefore.width, 1);
    expect(actionAfterHover.height).toBeCloseTo(actionBefore.height, 1);
    expect(actionAfterFocus.width).toBeCloseTo(actionBefore.width, 1);
    expect(actionAfterFocus.height).toBeCloseTo(actionBefore.height, 1);
    expect(focusStyle.outlineStyle).not.toBe('none');
    expect(parseFloat(focusStyle.outlineWidth)).toBeGreaterThanOrEqual(1);
  });

  test('toque troca de área sem duplicar a navegação', async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openCommandCenter(page);
    const skillsTab = page.getByRole('tab', { name: 'Competências', exact: true });
    if (testInfo.project.name === 'mobile') await skillsTab.tap();
    else await skillsTab.click();
    await expect(skillsTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel', { name: 'Competências' })).toBeVisible();
    await expect(page.locator('#nqDashboard .nqd-nav [role="tablist"]')).toHaveCount(1);
  });

  test('prefers-reduced-motion remove animações, transições e rolagem suave', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openCommandCenter(page);

    const moving = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#nqDashboard, #nqDashboard *')]
      .flatMap(element => [null, '::before', '::after'].flatMap(pseudo => {
        const style = getComputedStyle(element, pseudo);
        if (style.display === 'none' || style.visibility === 'hidden') return [];
        if (pseudo && (style.content === 'none' || style.content === 'normal')) return [];
        const transitionMs = style.transitionDuration.split(',').map(value => value.trim()).reduce((max, value) => {
          const amount = Number.parseFloat(value) || 0;
          return Math.max(max, value.endsWith('ms') ? amount : amount * 1000);
        }, 0);
        return style.animationName !== 'none' || transitionMs > 0 || style.scrollBehavior === 'smooth'
          ? [{ element: `${element.id || element.className || element.tagName}${pseudo || ''}`, animation: style.animationName, transitionMs, scrollBehavior: style.scrollBehavior }]
          : [];
      })));

    expect(moving).toEqual([]);
  });

  test('no modo normal nenhuma animação visível repete infinitamente', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openCommandCenter(page);
    for (const tabInfo of DASHBOARD_TABS) {
      if (tabInfo.id === 'mapa') await page.evaluate(() => (window as any).openDirectedStudy());
      else await page.locator(`[data-dash-tab="${tabInfo.id}"]`).click();
      const infinite = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#nqDashboard, #nqDashboard *')]
        .filter(element => {
          const style = getComputedStyle(element);
          return style.display !== 'none'
            && style.visibility !== 'hidden'
            && style.animationName !== 'none'
            && style.animationIterationCount.split(',').some(value => value.trim() === 'infinite');
        })
        .map(element => ({ element: element.id || element.className || element.tagName, animation: getComputedStyle(element).animationName })));
      expect(infinite, tabInfo.name).toEqual([]);
    }
  });

  test('não introduz violações sérias ou críticas de acessibilidade', async ({ page }) => {
    test.setTimeout(120_000);
    await openCommandCenter(page);
    for (const tabInfo of DASHBOARD_TABS) {
      if (tabInfo.id === 'mapa') {
        await page.evaluate(() => (window as any).openDirectedStudy());
        await expect(page.locator('#nqdPane-mapa')).toBeVisible();
      } else {
        const tab = page.getByRole('tab', { name: tabInfo.name, exact: true });
        await tab.click();
        await expect(tab).toHaveAttribute('aria-selected', 'true');
      }
      await waitForDashboardTabTerminal(page, tabInfo.id);

      const results = await new AxeBuilder({ page }).include('#nqDashboard').analyze();
      const blocking = results.violations.filter(violation => violation.impact === 'serious' || violation.impact === 'critical');
      expect(blocking, `${tabInfo.name}: ${blocking.map(violation => `${violation.id}: ${violation.help}`).join('\n')}`).toEqual([]);
    }
  });
});

test.describe('vínculo da entrada pública de retomada do estudo', () => {
  const progressKeys = ['nefroquest-stats', 'nefroquest-detailed-stats', 'nefroquest-sr-data',
    'nefroquest-mastered', 'nefroquest-mastered-ids', 'nefroquest-pilot-v1'];
  test.beforeEach(async ({ page, context }) => {
    await context.routeWebSocket('**/*', socket => socket.close());
    await context.route('**/*', route => {
      const request = route.request(), url = new URL(request.url());
      return ['localhost', '127.0.0.1'].includes(url.hostname) && request.method() === 'GET'
        ? route.continue() : route.abort();
    });
    await gotoGame(page);
    await page.waitForFunction(() => typeof (window as any).resumeSavedStudyMode === 'function');
    await page.evaluate(() => (window as any)._loadTopics());
    await page.evaluate(qids => {
      const ids = qids.map(id => {
        if (!(window as any).questionBank.some((question: any) => String(question.id || question.qid) === id))
          throw new Error('Missing pinned legacy study fixture: ' + id);
        return id;
      });
      localStorage.setItem('nefroquest-study-state', JSON.stringify({ questions: ids,
        index: 0, correct: 0, wrong: 0, axisStats: {}, savedAt: Date.now() }));
      const today = new Date().setHours(0, 0, 0, 0), day = 86400000;
      // Existing technical progress uses the actual FSRS-4.5 and collection schemas.
      const existing: Record<string, unknown> = {
        'nefroquest-stats': { gamesPlayed: 2, bestLevel: 3, bestScore: 420, questionsAnsweredAllTime: 6 },
        'nefroquest-detailed-stats': { version: 1, totalQuestions: 6, totalCorrect: 4, totalWrong: 2,
          byTopic: {}, byCategory: { geral: { correct: 4, wrong: 2 } }, questionHistory: [],
          dailyActivity: {}, timeStats: { totalTime: 60, questionCount: 6 }, mostMissed: {}, syncedMastered: [] },
        'nefroquest-sr-data': {
          [ids[0]]: { S: 3, D: 4.9, interval: 3, due: today + 3 * day, last: today, reps: 2, lapses: 1 },
          [ids[1]]: { S: 1.5, D: 6, interval: 2, due: today - day, last: today - 3 * day, reps: 4, lapses: 2 }
        },
        'nefroquest-mastered': [ids[1]], 'nefroquest-mastered-ids': [ids[1]]
      };
      for (const [key, value] of Object.entries(existing)) localStorage.setItem(key, JSON.stringify(value, null, 2));
      const w = window as any, set = Storage.prototype.setItem, remove = Storage.prototype.removeItem;
      w.__studyBindingProgressWrites = [];
      Storage.prototype.setItem = function(key, value) {
        if (this === localStorage && key in existing) w.__studyBindingProgressWrites.push({ action: 'set', key, value });
        return set.call(this, key, value);
      };
      Storage.prototype.removeItem = function(key) {
        if (this === localStorage && key in existing) w.__studyBindingProgressWrites.push({ action: 'remove', key });
        return remove.call(this, key);
      };
    }, LEGACY_CURRENT_STUDY_QIDS);
  });

  test('captura o vínculo atual somente na entrada fresh e preserva FSRS/progresso', async ({ page }) => {
    const result = await page.evaluate(keys => {
      const w = window as any;
      const before = Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)]));
      const initial = (0, eval)('_studyProgressBinding');
      const expected = w.NQPilot.captureBinding();
      const resumed = w.resumeSavedStudyMode();
      return { initial, expected, resumed, captured: (0, eval)('_studyProgressBinding'),
        current: w.NQPilot.matchesBinding((0, eval)('_studyProgressBinding')),
        writes: w.__studyBindingProgressWrites,
        before, after: Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])) };
    }, progressKeys);
    await test.info().attach('study-resume-binding-guard', { contentType: 'application/json', body: JSON.stringify(result, null, 2) });
    expect(result.initial).toBeNull();
    expect(result.resumed).toBe(true);
    expect(result.captured).toEqual(result.expected);
    expect(result.current).toBe(true);
    for (const key of progressKeys.filter(key => key !== 'nefroquest-pilot-v1')) expect(result.before[key]).not.toBeNull();
    expect(result.after).toEqual(result.before);
    expect(result.writes).toEqual([]);
    await expect(page.locator('#studyModePage')).toBeVisible();
    await expect(page.locator('#studyQuestionArea .study-option-btn')).toHaveCount(4);
  });

  test('recusa migração legada quando a gravação falha e preserva raw e progresso existentes', async ({ page }) => {
    const result = await page.evaluate(keys => {
      const w = window as any, raw = localStorage.getItem('nefroquest-study-state');
      const before = Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)]));
      const ids = JSON.parse(raw!).questions;
      const known = ids.map((id: string) => {
        const checked = w.questionRevisionCatalog.inspectLegacy(id, { profile: 'study' });
        return { status: checked.status, historical: checked.value?.historical };
      });
      const set = Storage.prototype.setItem; let attempted = 0, resumed;
      Storage.prototype.setItem = function(key, value) {
        if (this === localStorage && key === 'nefroquest-study-state') {
          attempted++; throw new Error('technical-refused-study-migration');
        }
        return set.call(this, key, value);
      };
      try { resumed = w.resumeSavedStudyMode(); }
      finally { Storage.prototype.setItem = set; }
      return { known, attempted, resumed, raw, afterRaw: localStorage.getItem('nefroquest-study-state'),
        active: (0, eval)('studyModeActive'), before,
        after: Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])),
        writes: w.__studyBindingProgressWrites, setterRestored: Storage.prototype.setItem === set };
    }, progressKeys);
    await test.info().attach('study-resume-binding-guard', { contentType: 'application/json', body: JSON.stringify(result, null, 2) });
    expect(result.known).toEqual(Array(3).fill({ status: 'known', historical: false }));
    expect(result.attempted).toBe(1);
    expect(result.resumed).toBe(false);
    expect(result.active).toBe(false);
    expect(result.afterRaw).toBe(result.raw);
    for (const key of progressKeys.filter(key => key !== 'nefroquest-pilot-v1')) expect(result.before[key]).not.toBeNull();
    expect(result.after).toEqual(result.before);
    expect(result.writes).toEqual([]);
    expect(result.setterRestored).toBe(true);
    await expect(page.locator('#studyModePage')).toHaveCount(0);
  });

  test('rejeita outra aba substituindo raw entre as leituras sem migrar sobre os novos bytes', async ({ page }) => {
    const result = await page.evaluate(keys => {
      const w = window as any, key = 'nefroquest-study-state';
      const initialRaw = localStorage.getItem(key)!;
      const replacementRaw = JSON.stringify({ ...JSON.parse(initialRaw), index: 1, wrong: 3 });
      const before = Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)]));
      const get = Storage.prototype.getItem, set = Storage.prototype.setItem;
      const ownWrites: string[] = [], externalMutations: string[] = []; let reads = 0, resumed;
      Storage.prototype.getItem = function(k) {
        if (this === localStorage && k === key && ++reads === 2) {
          // This represents the competing tab, separately from the action's writes.
          set.call(localStorage, key, replacementRaw); externalMutations.push(replacementRaw);
        }
        return get.call(this, k);
      };
      Storage.prototype.setItem = function(k, value) {
        if (this === localStorage && k === key) ownWrites.push(String(value));
        return set.call(this, k, value);
      };
      try { resumed = w.resumeSavedStudyMode(); }
      finally { Storage.prototype.getItem = get; Storage.prototype.setItem = set; }
      return { initialRaw, replacementRaw, reads, resumed, ownWrites, externalMutations,
        afterRaw: localStorage.getItem(key), active: (0, eval)('studyModeActive'),
        before, after: Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)])),
        writes: w.__studyBindingProgressWrites,
        storageMethodsRestored: Storage.prototype.getItem === get && Storage.prototype.setItem === set };
    }, progressKeys);
    await test.info().attach('study-resume-binding-guard', { contentType: 'application/json', body: JSON.stringify(result, null, 2) });
    expect(result.replacementRaw).not.toBe(result.initialRaw);
    expect(result.externalMutations).toEqual([result.replacementRaw]);
    expect(result.resumed).toBe(false);
    expect(result.active).toBe(false);
    expect(result.ownWrites).toEqual([]);
    expect(result.afterRaw).toBe(result.replacementRaw);
    for (const key of progressKeys.filter(key => key !== 'nefroquest-pilot-v1')) expect(result.before[key]).not.toBeNull();
    expect(result.after).toEqual(result.before);
    expect(result.writes).toEqual([]);
    expect(result.storageMethodsRestored).toBe(true);
    await expect(page.locator('#studyModePage')).toHaveCount(0);
  });

  for (const boundary of ['owner', 'generation'] as const) {
    test(`rejeita vínculo não nulo após mudança real de ${boundary} sem reatribuir nem gravar`, async ({ page }) => {
      const result = await page.evaluate(({ boundary, keys }) => {
        const w = window as any, captured = w.NQPilot.captureBinding();
        if (boundary === 'owner') w.authUser = { id: 'technical-study-next-owner' };
        else w.NQPilot.release();
        // A delayed action carries the binding captured before the real boundary,
        // even when the context-change listener has already cleared the old UI.
        w.__studyBindingTest = captured;
        (0, eval)('_studyProgressBinding = window.__studyBindingTest');
        const current = w.NQPilot.captureBinding();
        const raw = localStorage.getItem('nefroquest-study-state');
        const before = Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)]));
        const resumed = w.resumeSavedStudyMode();
        return { captured, current, resumed, matches: w.NQPilot.matchesBinding(captured),
          retained: (0, eval)('_studyProgressBinding'), active: (0, eval)('studyModeActive'),
          raw, afterRaw: localStorage.getItem('nefroquest-study-state'),
          writes: w.__studyBindingProgressWrites,
          before, after: Object.fromEntries(keys.map(key => [key, localStorage.getItem(key)])) };
      }, { boundary, keys: progressKeys });
      await test.info().attach('study-resume-binding-guard', { contentType: 'application/json', body: JSON.stringify(result, null, 2) });
      expect(result.current.domain).toBe(result.captured.domain);
      expect(result.current.journeyId).toBe(result.captured.journeyId);
      if (boundary === 'owner') {
        expect(result.current.owner).toBe('technical-study-next-owner');
        expect(result.current.owner).not.toBe(result.captured.owner);
        expect(result.current.generation).toBe(result.captured.generation);
      } else {
        expect(result.current.owner).toBe(result.captured.owner);
        expect(result.current.generation).toBeGreaterThan(result.captured.generation);
      }
      expect(result.matches).toBe(false);
      expect(result.resumed).toBe(false);
      expect(result.retained).toEqual(result.captured);
      expect(result.active).toBe(false);
      expect(result.afterRaw).toBe(result.raw);
      for (const key of progressKeys.filter(key => key !== 'nefroquest-pilot-v1')) expect(result.before[key]).not.toBeNull();
      expect(result.after).toEqual(result.before);
      expect(result.writes).toEqual([]);
      await expect(page.locator('#studyModePage')).toHaveCount(0);
    });
  }
});
