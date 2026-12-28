import { grantChamberFixture } from '../helpers/chamber';
import { expect, test, type Page } from '@playwright/test';
import type { Server } from 'node:http';
import { chamberCatalog } from '../helpers/chamber-catalog';
import { answerCouncil, openChamberCase } from '../helpers/chamber';

const { createLocalServer } = require('../helpers/local-static-server.cjs');
let server: Server;
let origin: string;
const fixture = {
  schema: 1,
  cases: {
    aldric: {
      cards: [
        {
          id: 'simulated-chain',
          front: 'Qual é a sequência da simulação?',
          back: '<strong>A sequência parte da origem.</strong>',
          links: [
            { from: 'Origem', to: 'Resposta', caption: 'Efeito simulado.', relation: 'cause' },
            { from: 'Observação A', to: 'Observação B', caption: 'Coexistem na simulação.', relation: 'association' }
          ]
        },
        {
          id: 'simulated-second',
          front: 'O que mostra a segunda simulação?',
          back: 'Uma segunda resposta de teste.',
          links: [{ from: 'Evento inicial', to: 'Efeito calculado', caption: 'Uma resposta separada.', relation: 'compensation' }]
        }
      ]
    }
  }
};

test.use({ serviceWorkers: 'block' });

test.beforeAll(async () => {
  server = createLocalServer();
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Local Chamber server has no port');
  origin = `http://127.0.0.1:${address.port}`;
});

test.afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

test.beforeEach(async ({ page, context, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 390, height: 844 });
  await context.route('**/*', route => {
    const request = route.request();
    return request.method() === 'GET' && new URL(request.url()).origin === origin
      && request.resourceType() !== 'media' ? route.continue() : route.abort();
  });
  await context.routeWebSocket('**/*', socket => socket.close());
});

async function completeAldric(page: Page) {
  await openChamberCase(page, 'aldric');
  await page.locator('[data-ab-start-acts]').click();
  await expect(page.locator('.nqfc-deck')).toHaveCount(0);
  const acts = chamberCatalog.find(patient => patient.id === 'aldric').acts;
  for (const act of acts) {
    if (act.kind === 'mc') {
      await page.getByRole('button', { name: act.options.find(option => option.correct).label, exact: true }).click();
    } else if (act.kind === 'num') {
      await page.locator('#abNumInput').fill(String(act.target));
      await page.locator('[data-ab-num-submit]').click();
    } else {
      await answerCouncil(page, act.cards.filter((c: any) => c.correct).map((c: any) => c.id));
    }
    await page.locator('.ab-next').click();
  }
}

test('a conclusão abre o baralho do caso, respeita movimento reduzido e mantém o progresso ao rejogar', async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: isMobile ? 'reduce' : 'no-preference' });
  await page.addInitScript(() => Math.random = () => 0.5);
  await page.goto(origin + '/jogar/?modo=jogo', { waitUntil: 'load' });
  await page.evaluate(data => { (window as any).NQChamberClinicalReview = data; }, fixture);
  await page.locator('[data-portal-route="guest"]').click();
  await page.locator('[data-atrium-route="modes"]').click();
  await grantChamberFixture(page);
  await page.locator('[data-mode-route="balance"]:visible').click();
  await completeAldric(page);

  const saved = await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'));
  expect(JSON.parse(saved!).completed).toContain('aldric');
  const deck = page.locator('.nqfc-deck');
  const handle = deck.locator('summary');
  await expect(handle.locator('.nqfc-title')).toHaveText('Flashcards de fisiologia');
  await expect(handle.locator('.nqfc-total')).toHaveText('2 cartões');
  await expect(deck).not.toHaveAttribute('open');
  if (isMobile) await handle.tap();
  else await handle.press('Enter');
  const display = deck.getByRole('heading', { level: 4 });
  await expect(display).toHaveText(fixture.cases.aldric.cards[0].front);
  const back = deck.locator('#abFlashcardAnswer');
  await expect(back).toBeHidden();
  const reveal = deck.getByRole('button', { name: 'Ver resposta', exact: true });
  await reveal.click();
  await expect(deck.getByRole('button', { name: 'Ocultar resposta' })).toHaveAttribute('aria-expanded', 'true');
  await expect(back).toContainText('A sequência parte da origem.');
  await expect(back.locator('.nqfc-signal')).toHaveCount(1);
  await expect(back.locator('.nqfc-signal')).toHaveCSS('animation-name', isMobile ? 'none' : 'nqfc-impulse');
  const undirected = back.locator('[data-relation="association"] .nqfc-line');
  expect(await undirected.evaluate(line => getComputedStyle(line, '::after').content)).toBe('none');
  const replay = back.getByRole('button', { name: 'Rever animação' });
  if (isMobile) {
    await expect(replay).toBeHidden();
  } else {
    await expect(replay).toBeVisible();
    const signal = back.locator('.nqfc-signal');
    // Capture o reinício no próprio quadro do clique, mesmo com o executor sob carga.
    await signal.evaluate(async node => {
      await Promise.all(node.getAnimations().map(motion => motion.finished));
      node.closest('figure')!.querySelector('.nqfc-replay')!.addEventListener('click', () => {
        if (node.getAnimations().some(motion => motion.playState === 'running' || motion.pending)) {
          node.setAttribute('data-test-replayed', 'true');
        }
      }, { once: true });
    });
    await replay.press('Enter');
    await expect(signal).toHaveAttribute('data-test-replayed', 'true');
  }

  const next = deck.getByRole('button', { name: 'Próximo', exact: true });
  if (isMobile) await next.tap();
  else await next.press('ArrowRight');
  await expect(display).toHaveText(fixture.cases.aldric.cards[1].front);
  await expect(next).toHaveAttribute('aria-disabled', 'true');
  if (!isMobile) await expect(next).toBeFocused();
  await expect(back).toBeHidden();
  const references = page.getByRole('tab', { name: 'Referências', exact: true });
  if (await references.isVisible()) {
    await references.click();
    await expect(deck).toBeHidden();
    await page.getByRole('tab', { name: 'Conclusão', exact: true }).click();
    await expect(display).toHaveText(fixture.cases.aldric.cards[1].front);
  }
  if (isMobile) {
    await page.setViewportSize({ width: 320, height: 750 });
    await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; });
    await reveal.click();
    expect(await deck.evaluate(element => element.scrollWidth <= element.clientWidth + 1
      && document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
  expect(await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'))).toBe(saved);
  await page.locator('[data-ab-replay]').click();
  await expect(page.locator('[data-ab-start-acts]')).toBeVisible();
  await expect(deck).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'))).toBe(saved);
  expect(errors).toEqual([]);
});

test('conclusão em 320 px com texto ampliado acomoda título, contagem e referências', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => Math.random = () => 0.5);
  await page.goto(origin + '/jogar/?modo=jogo');
  await page.evaluate(data => { (window as any).NQChamberClinicalReview = data; }, fixture);
  await page.locator('[data-portal-route="guest"]').click();
  await page.locator('[data-atrium-route="modes"]').click();
  await grantChamberFixture(page);
  await page.locator('[data-mode-route="balance"]:visible').click();
  await page.evaluate(() => {
    const w = window as any;
    w.caseSounds = [];
    w.playSound = (name: string) => w.caseSounds.push(name);
  });
  await completeAldric(page);
  expect(await page.evaluate(() => (window as any).caseSounds)).toEqual([
    ...chamberCatalog.find(patient => patient.id === 'aldric').acts.map(() => 'correct'), 'levelup'
  ]);
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
  const title = page.locator('.nqfc-deck .nqfc-title');
  await expect(title).toBeVisible();
  // A auréola decorativa do selo se estende 8 px além do título.
  // Medir a nota e a área que de fato rola, incluindo uma palavra longa.
  const note = page.locator('.ab-summary-view .ab-ref-body').first();
  await expect(note).toBeVisible();
  await note.evaluate(el => el.append(' ' + 'referencia'.repeat(8)));
  expect(await note.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  expect(await page.locator('.ab-scroll.ab-result').evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  expect(await title.evaluate(el => el.getBoundingClientRect().bottom <=
    el.parentElement!.querySelector('.nqfc-total')!.getBoundingClientRect().top + 1)).toBe(true);
});

test('o destino final permite rever cada atendimento com foco no seletor e oculta a coleção se o catálogo faltar', async ({ page }) => {
  await page.goto(origin + '/jogar/?modo=jogo', { waitUntil: 'load' });
  await page.locator('[data-portal-route="guest"]').click();
  const ids = chamberCatalog.map(patient => patient.id);
  await page.evaluate(completed => {
    localStorage.setItem('nq-acidbase-progress', JSON.stringify({ completed }));
    (window as any).NQChamberClinicalReview = undefined;
  }, ids);
  const progress = await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'));
  await page.locator('[data-atrium-route="modes"]').click();
  await grantChamberFixture(page);
  await page.locator('[data-mode-route="balance"]:visible').click();
  const gate = page.locator('.ab-next-case [data-ab-sanctuary]');
  await gate.click();
  const map = page.getByRole('button', { name: 'Revisitar o mapa' });
  await expect(map).toBeVisible();
  const archive = page.locator('.nqfc-archive');
  await expect(archive).toHaveCount(0);
  await map.click();

  const archiveFixture = {
    schema: 1,
    cases: Object.fromEntries(ids.map((id, index) => [id, {
      cards: [{
        ...fixture.cases.aldric.cards[0],
        front: `Pergunta de teste do caso ${index + 1}`,
        links: [fixture.cases.aldric.cards[0].links[1]]
      }]
    }]))
  };
  await page.evaluate(data => { (window as any).NQChamberClinicalReview = data; }, archiveFixture);
  await expect(archive).toHaveCount(0);
  await gate.click();
  const handle = archive.locator('summary');
  await expect(handle).toHaveText('Revisar a fisiologia dos 20 casos');
  await handle.click();
  const select = archive.getByRole('combobox', { name: 'Caso para revisar' });
  await expect(select.locator('option')).toHaveCount(ids.length);
  const last = chamberCatalog.at(-1);
  await expect(select.locator('option').last()).toHaveText(`${last.title} · ${last.character}`);
  await select.focus();
  await select.selectOption(last.id);
  await expect(select).toBeFocused();
  await expect(archive.getByRole('heading', { level: 4 })).toHaveText('Pergunta de teste do caso 20');
  await archive.getByRole('button', { name: 'Ver resposta' }).click();
  await expect(archive.locator('.nqfc-prose')).toBeVisible();
  await expect(archive.getByRole('button', { name: 'Rever animação' })).toBeHidden();
  await select.selectOption(ids[0]);
  await expect(archive.getByRole('heading', { level: 4 })).toHaveText('Pergunta de teste do caso 1');
  await expect(archive.locator('#abArchiveFlashcardAnswer')).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('nq-acidbase-progress'))).toBe(progress);
});
