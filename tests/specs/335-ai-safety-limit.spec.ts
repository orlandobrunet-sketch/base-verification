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
      if (api.endpoint === 'ai-mentor') {
        const correct = await page.evaluate(() => (0, eval)('state.current.a'));
        await page.locator('#options .option').nth(correct).click();
        await page.locator('[data-action="openOraculoFromJourney"]:visible').first().click();
        await page.locator('#mentorInput').fill(draft);
        await page.locator('#mentorInput').press('Enter');
        await expect(page.locator('#mentorChat')).toContainText(notice);
        await expect(page.locator('#mentorInput')).toBeEnabled();
        await expect(page.locator('#mentorInput')).toHaveValue(draft);
      } else {
        await page.evaluate(() => (window as any).startFreeStudyMode());
        await page.locator('#studyOptions button').first().click();
        await page.locator('[data-action="nextStudyQuestion"]').click();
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
}
