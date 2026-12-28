import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.BASE_URL || 'http://localhost:5500';
const { hostname, origin } = new URL(baseURL);

/**
 * NefroQuest Playwright Config
 *
 * Para rodar localmente:
 *   cd tests && npm install && npm test
 *
 * Para rodar contra produção:
 *   BASE_URL=https://nefroquest.com npm test
 *
 * Para rodar em modo visual:
 *   npm run test:headed
 */
export default defineConfig({
  testDir: './specs',
  // Apenas a etapa geral do CI divide arquivos inteiros por tempo medido.
  testIgnore: process.env.NQ_GENERAL_SHARD === undefined ? []
    : require('./ci-shards/plan.cjs').ignoreOtherShards(process.env.NQ_GENERAL_SHARD),
  fullyParallel: false,      // jogo tem estado global — evitar race conditions
  // Local também tem 1 retentativa, para o runner ROTULAR instabilidade em vez
  // de alguém decidir no olho se "dessa vez não conta". Um teste que passa na
  // segunda aparece como `flaky` no relatório — continua visível, mas separado
  // de falha real. Um teste de fato quebrado segue vermelho nas duas tentativas.
  //
  // Isto NÃO conserta a instabilidade do spec 17 (Portal), que é sensível a
  // tempo sob contenção e segue como investigação aberta. Só impede que ela
  // continue sendo descartada por julgamento humano a cada rodada.
  retries: process.env.CI ? 2 : 1,
  workers: 1,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: process.env.PLAYWRIGHT_HTML_OUTPUT_DIR || 'report' }]
  ],
  use: {
    baseURL,
    // Nos testes locais de funcionalidades internas, a pessoa já escolheu o
    // jogo. Os percursos de primeiro acesso abrem um contexto vazio.
    storageState: ['localhost', '127.0.0.1'].includes(hostname) ? {
      cookies: [],
      origins: [{ origin, localStorage: [{ name: 'nq-experience-v1', value: 'journey' }] }],
    } : undefined,
    headless: true,
    viewport: { width: 1280, height: 800 },
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
    // Ignorar erros de HTTPS em ambiente local
    ignoreHTTPSErrors: true,
    // Os testes não podem virar visitantes no Google Analytics. Cada teste
    // abria o jogo e o gtag enviava page_view: uma rodada da CI aparecia no
    // GA4 como ~800 usuários ativos, dos datacenters do GitHub nos EUA, e
    // soterrava os usuários reais. Os domínios do GA passam a não resolver
    // dentro do navegador de teste; o app segue igual (gtag é definido no
    // próprio HTML e _track tolera o script ausente).
    launchOptions: {
      args: ['--host-resolver-rules=MAP www.googletagmanager.com ~NOTFOUND, MAP www.google-analytics.com ~NOTFOUND, MAP *.google-analytics.com ~NOTFOUND, MAP analytics.google.com ~NOTFOUND'],
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
    },
  ],
});
