import { defineConfig, devices } from '@playwright/test';

// Configuração separada para não ampliar a bateria obrigatória dos PRs.
// Os cenários escolhidos interceptam a rede e só liberam o servidor local.
const baseURL = 'http://127.0.0.1:5517';

export default defineConfig({
  testDir: './specs',
  webServer: { command: 'node serve-local.mjs 5517', url: baseURL + '/version.json' },
  workers: 1,
  retries: 0,
  timeout: 20_000,
  forbidOnly: true,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'report/webkit' }]],
  outputDir: 'test-results/webkit',
  projects: [
    {
      name: 'webkit-mobile',
      testMatch: [
        '**/238-campaign-fast-next.spec.ts',
        '**/269-guest-fixture-entry.spec.ts',
        '**/317-study-last-answer-pause.spec.ts',
        '**/323-landing-texto-ampliado.spec.ts',
        '**/336-home-estante.spec.ts',
        '**/334-atrio-rede.spec.ts',
        '**/333-auth-email-links.spec.ts',
      ],
    },
    {
      name: 'webkit-rotas',
      testMatch: [
        '**/01-landing.spec.ts',
        '**/66-estudo-integrado.spec.ts',
        '**/136-question-revisions.spec.ts',
        '**/191-navegacao-modos.spec.ts',
        '**/246-skills-atlas.spec.ts',
        '**/337-estudo-direto.spec.ts',
        '**/338-retomar-estudo.spec.ts',
        '**/339-escolha-de-modo.spec.ts',
        '**/340-atalhos-pwa.spec.ts',
        '**/341-recuperacao-portal.spec.ts',
        '**/342-escolha-apos-login.spec.ts',
        '**/343-escolha-interrompida.spec.ts',
        '**/344-conflito-apos-login.spec.ts',
        '**/345-visitante-em-outra-aba.spec.ts',
        '**/346-convite-ritual.spec.ts',
        '**/347-guest-panel.spec.ts',
        '**/348-jornada-guiada.spec.ts',
        '**/349-visita-interrompida.spec.ts',
        '**/350-cadastro-ritual.spec.ts',
      ],
      grep: /@webkit-rotas\b/,
      timeout: 45_000,
    },
  ],
  use: {
    baseURL,
    ...devices['iPhone 13'],
    browserName: 'webkit',
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    storageState: {
      cookies: [],
      origins: [{
        origin: baseURL,
        localStorage: [
          { name: 'nq-experience-v1', value: 'journey' },
          { name: 'nefroquest-sound', value: 'off' },
          { name: 'nefroquest-music', value: 'off' },
        ],
      }],
    },
  },
});
