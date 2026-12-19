import { test, expect, type Page } from '@playwright/test';
import { injectGameState } from '../helpers/game';
import { routeTechnicalQuestionBank } from '../helpers/technical-question-bank';

test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });
const owner = { id: '00000000-0000-4000-8000-000000000335', email: 'limite@example.invalid', app_metadata: {} };
const draft = 'Como interpretar o exemplo?';

test.beforeEach(async ({ page, context, baseURL }) => {
  const { origin, hostname } = new URL(baseURL!);
  expect(['localhost', '127.0.0.1', '[::1]']).toContain(hostname);
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.pathname.startsWith('/assets/vendor/supabase-')) return route.abort();
    return url.origin === origin && request.method() === 'GET' ? route.continue() : route.abort();
  });
  await context.routeWebSocket('**/*', socket => socket.close());
  await page.addInitScript(() => {
    localStorage.setItem('nefroquest-sound', 'off');
    localStorage.setItem('nefroquest-music', 'off');
  });
  await routeTechnicalQuestionBank(page, [{
    qid: 'ai-limit-example', q: 'Exemplo de teste', opts: ['A', 'B', 'C', 'D'],
    ans: 0, exp: 'Explicação de teste.', cat: 'geral', diff: 'medium',
  }]);
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await injectGameState(page, { gold: 0, narrativeShown: 5 }, { authUser: owner });
});

// O plano local pode estar desatualizado. Simulamos só as leituras externas.
async function confirmPlan(page: Page, premium: boolean) {
  const access = await page.evaluate(async premium => {
    const run = (0, eval), previous = run('_supaClient');
    const setClient = run('(client) => { _supaClient = client; }');
    setClient({ from: () => ({ select: () => ({ eq: () => ({
      single: async () => ({ data: { is_premium: premium, premium_expires_at: null }, error: null }),
      maybeSingle: async () => ({ data: null, error: null }),
    }) }) }) });
    try { return await run('_awaitPremiumAccess({ refresh: true })'); }
    finally { setClient(previous); }
  }, premium);
  expect(access).toBe(premium ? 'premium' : 'free');
}

async function ask(page: Page, endpoint: string) {
  if (endpoint === 'ai-mentor') {
    const correct = await page.evaluate(() => (0, eval)('state.current.a'));
    await page.locator('#options .option').nth(correct).click();
    await page.locator('[data-action="openOraculoFromJourney"]:visible').first().click();
    await page.locator('#mentorInput').fill(draft);
    await page.locator('#mentorInput').press('Enter');
  } else {
    await page.evaluate(() => (window as any).startFreeStudyMode());
    await page.locator('#studyOptions button').first().click();
    await page.locator('[data-action="nextStudyQuestion"]').click();
  }
}

const yesterday = '2026-05-30', today = '2026-05-31';
for (const api of [
  { name: 'Oráculo', endpoint: 'ai-mentor', base: 'nq-mentor-quota', read: '_getMentorQuota()', panel: '#mentorPanel' },
  { name: 'Diagnóstico', endpoint: 'ai-diagnosis', base: 'nq-diag-quota', read: '_getDiagQuota()', panel: '#aiDiagnosisCard' },
]) {
  for (const premium of [true, false]) for (const status of [503, 429]) {
    const notice = status === 503 ? /Limite diário de segurança atingido[\s\S]*00h UTC/i : /Limite temporário atingido/i;
    test(`${api.name} preserva a cota gratuita ao atingir outro limite (HTTP ${status}, navegador ${premium ? 'Premium' : 'gratuito'})`, async ({ page }) => {
      await confirmPlan(page, premium);
      const key = api.base + ':' + encodeURIComponent(owner.id);
      const saved = await page.evaluate(key => {
        const raw = JSON.stringify({ date: new Date().toISOString().slice(0, 10), count: 1 });
        localStorage.setItem(key, raw);
        return raw;
      }, key);
      const calls: string[] = [];
      await page.route(`**/functions/v1/${api.endpoint}`, route => {
        calls.push(route.request().method());
        return route.fulfill({ status, json: status === 503 ? { error: 'ai_safety_limit' } : {} });
      });
      const panel = page.locator(api.panel);
      await ask(page, api.endpoint);
      if (api.endpoint === 'ai-mentor') {
        await expect(page.locator('#mentorChat')).toContainText(notice);
        await expect(page.locator('#mentorInput')).toBeEnabled();
        await expect(page.locator('#mentorInput')).toHaveValue(draft);
      } else {
        await expect(panel).toHaveAttribute('data-estado', status === 503 ? 'limite-seguranca' : 'falha');
        await expect(panel).toHaveAttribute('aria-busy', 'false');
        await expect(panel.getByRole('status')).toContainText(notice);
      }
      await expect(panel).toBeVisible();
      await expect(panel).not.toContainText(/upgrade|ilimitad|sem limites?|0\/[35]/i);
      await expect(panel.locator('[data-action="showPaywallModal"], [data-action="showPricingModal"], [data-action="closeMentorModalAndUpgrade"]')).toHaveCount(0);
      expect(calls).toEqual(['POST']);
      expect(await page.evaluate(key => localStorage.getItem(key), key)).toBe(saved);
      expect(await page.evaluate(read => (0, eval)(read).count, api.read)).toBe(1);
    });
  }
  for (const scenario of [
    { name: 'sucesso legado na virada', status: 200 },
    { name: 'sucesso da véspera com dia do servidor', status: 200, day: yesterday },
    { name: 'reserva após a meia-noite prevalece sobre o início', status: 200, day: today, charge: true },
    { name: 'data impossível recua para o início', status: 200, day: '2026-02-30', sameDay: true, charge: true },
    { name: 'recusa legada na virada', status: 429, error: 'quota_exceeded' },
    { name: 'recusa da véspera pelo relógio do servidor', status: 429, error: 'quota_exceeded', day: yesterday, sameDay: true },
    { name: 'teto de segurança da véspera', status: 503, error: 'ai_safety_limit', day: yesterday },
    { name: 'reserva pendente no mesmo dia', status: 429, error: 'ai_quota_pending', day: today, sameDay: true },
  ]) {
    test(`${api.name} • ${scenario.name}`, async ({ page }) => {
      const midnight = new Date(today + 'T00:00:01Z');
      await page.clock.setFixedTime(scenario.sameDay ? midnight : new Date(yesterday + 'T23:59:59Z'));
      await confirmPlan(page, false);
      const key = api.base + ':' + encodeURIComponent(owner.id);
      const panel = page.locator(api.panel), mentor = api.endpoint === 'ai-mentor';
      const success = { [mentor ? 'reply' : 'diagnosis']: 'Resposta de exemplo' };
      let calls = 0;
      await page.route(`**/functions/v1/${api.endpoint}`, async route => {
        if (++calls > 1) return route.fulfill({ json: { ...success, quota_day: today } });
        if (!scenario.sameDay) await page.clock.setFixedTime(midnight);
        // Outra aba já consumiu uma consulta de hoje. Uma resposta antiga não pode alterá-la.
        await page.evaluate(({ key, today }) => {
          localStorage.setItem(key, JSON.stringify({ date: today, count: 1 }));
        }, { key, today });
        return route.fulfill({
          status: scenario.status,
          json: { ...(scenario.error ? { error: scenario.error } : success), quota_day: scenario.day },
        });
      });
      const checkCount = async (count: number) => {
        expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), key)).toEqual({ date: today, count });
        expect(await page.evaluate(read => (0, eval)(read).count, api.read)).toBe(count);
        await expect(panel).toContainText(mentor ? `${5 - count}/5` : `${3 - count}/3`);
      };
      await ask(page, api.endpoint);
      if (scenario.error) {
        await expect(panel).toContainText(scenario.error === 'ai_quota_pending' ? /outra consulta ainda pode liberar/i : /dia anterior/i);
        await expect(panel).not.toContainText(/upgrade|segurança atingido/i);
        await checkCount(1);
        expect(calls).toBe(1);
        if (mentor) {
          await expect(page.locator('#mentorInput')).toHaveValue(draft);
          await page.locator('#mentorInput').press('Enter');
        } else {
          expect(await page.evaluate(() => (0, eval)('[..._diagPorSessao.values()].some(item => item.diaLimite)'))).toBe(false);
          await panel.getByRole('button', { name: 'Tentar novamente' }).click();
        }
      }
      await expect(panel).toContainText('Resposta de exemplo');
      await checkCount(scenario.charge || scenario.error ? 2 : 1);
      expect(calls).toBe(scenario.error ? 2 : 1);
    });
  }
}
