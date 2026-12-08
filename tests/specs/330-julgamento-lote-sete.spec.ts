import { test, expect, type Page } from '@playwright/test';
import { injectGameState } from '../helpers/game';

/**
 * Lote editorial do Julgamento Rápido (7 itens revistos, 7 aplicados).
 *
 * Para cada item aplicado, as duas respostas mostram o veredito certo e a
 * explicação nova; a resposta grava no ID vigente; e o que já estava gravado
 * (inclusive o que os IDs aposentados acumularam) não é reclassificado.
 * Perfil descartável: convidado com save injetado, nunca a jornada real.
 */
test.use({ serviceWorkers: 'block', contextOptions: { reducedMotion: 'reduce' } });

const APLICADOS = [
  { qid: 'b8dca2f4', ans: false, trecho: 'No CKD-FIX, o alopurinol não retardou' },
  { qid: '5501ebd0', ans: true, trecho: 'HR 0,70; IC 95% 0,53–0,92' },
  { qid: 'fce073e7', ans: false, trecho: 'não um limiar obrigatório' },
  { qid: 'dc27e14b', ans: false, trecho: 'No BiCARB, o bicarbonato oral não melhorou' },
  { qid: 'd4770b5a', ans: false, trecho: 'existem variantes congofílicas' },
  { qid: '22d75b6e', ans: true, trecho: 'ciclofosfamida com glicocorticoides no estrato de risco muito alto' },
  { qid: '5f4a6dc2', ans: true, trecho: 'o padrão típico é medular' },
];
const APOSENTADOS = ['15c924e7', '81866867', 'ef2eedd3', '303a368c', 'a9c90711'];

async function abrirCom(page: Page, qid: string) {
  await page.route('**/*', r => new URL(r.request().url()).hostname === 'localhost' ? r.continue() : r.abort());
  await page.goto('/jogar/', { waitUntil: 'domcontentloaded' });
  await page.locator('[data-portal-route="guest"]').click();
  await injectGameState(page);
  await page.waitForLoadState('load');
  const exibida = await page.evaluate((qid) => {
    const g = window as any;
    if (typeof g.nqBuildCompIndex === 'function') g.nqBuildCompIndex();
    // Registro antigo de competência que precisa sobreviver intacto.
    g.nqSaveCompStats({ ...g.nqGetCompStats(), 'registro-anterior': { c: 3, t: 5 } });
    const questoes = (0, eval)('RAPID_QUIZ_QUESTIONS') as any[];
    const indice = questoes.findIndex(q => q.qid === qid);
    if (indice < 0) throw new Error(`Questão ausente: ${qid}`);
    let i = questoes.length - 1;
    const original = Math.random;
    Math.random = () => i-- === indice ? 0 : 1 - Number.EPSILON;
    try { g.showRapidQuizMinigame(true); } finally { Math.random = original; }
    return questoes.find(q => q.q === document.getElementById('mgStmt')!.textContent)?.qid;
  }, qid);
  expect(exibida).toBe(qid);
}

test('o banco vigente tem 350 afirmações únicas e os IDs aposentados saíram', async ({ page }) => {
  await page.route('**/*', r => new URL(r.request().url()).hostname === 'localhost' ? r.continue() : r.abort());
  await page.goto('/jogar/', { waitUntil: 'load' });
  const banco = await page.evaluate(() => ((0, eval)('RAPID_QUIZ_QUESTIONS') as any[]).map(q => q.qid));
  expect(banco).toHaveLength(350);
  expect(new Set(banco).size).toBe(350);
  for (const id of APOSENTADOS) expect(banco, id).not.toContain(id);
  for (const id of APLICADOS.map(a => a.qid)) expect(banco, id).toContain(id);
});

// b8dca2f4 tem a maior explicação do banco e 5501ebd0 o maior enunciado.
// O rótulo do cabeçalho é o mesmo para qualquer afirmação; a CI 1184 mostrou que
// ele estourava a 320 px também com questões intactas da main.
for (const qid of ['b8dca2f4', '5501ebd0']) {
  for (const largura of [320, 390]) {
    test(`${qid} cabe em ${largura}px com texto a 200%`, async ({ page }, info) => {
      test.skip(info.project.name !== 'chromium', 'A medição fixa a própria viewport.');
      await page.setViewportSize({ width: largura, height: 800 });
      await abrirCom(page, qid);
      await page.addStyleTag({ content: 'html { font-size: 32px !important; }' });
      await page.locator('#mgTrue').click();
      await expect(page.locator('#mgProxima')).toBeVisible();
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
      });
      const fora = await page.evaluate(() => {
        const achados: string[] = [];
        const w = document.createTreeWalker(document.getElementById('rapidQuizPage')!, NodeFilter.SHOW_TEXT);
        for (let n = w.nextNode(); n; n = w.nextNode()) {
          if (!(n.textContent || '').trim()) continue;
          const caixa = (n.parentElement as HTMLElement).getBoundingClientRect();
          const g = document.createRange(); g.selectNodeContents(n);
          for (const x of g.getClientRects()) {
            if (x.width && (x.right > Math.min(innerWidth, caixa.right) + 1 || x.left < Math.max(0, caixa.left) - 1)) {
              achados.push((n.textContent || '').trim().slice(0, 30)); break;
            }
          }
        }
        return achados;
      });
      await info.attach(`${qid}-${largura}`, { body: await page.screenshot({ fullPage: true, animations: 'disabled' }), contentType: 'image/png' });
      expect(fora, 'texto cortado ou fora da caixa').toEqual([]);
      for (const b of await page.locator('#rapidQuizPage button').all()) {
        expect((await b.boundingBox())!.height, 'alvo de toque').toBeGreaterThanOrEqual(44);
      }
    });
  }
}

for (const item of APLICADOS) {
  for (const escolha of [true, false]) {
    test(`${item.qid}: responder ${escolha ? 'V' : 'F'} mostra o veredito e a explicação nova`, async ({ page }) => {
      await abrirCom(page, item.qid);
      const ids: string[] = await page.evaluate(q => (window as any).nqGetCompIds(q), item.qid);
      const antes = await page.evaluate(() => (window as any).nqGetCompStats());

      await page.locator(escolha ? '#mgTrue' : '#mgFalse').click();
      const acertou = escolha === item.ans;
      const verdade = `A afirmação é ${item.ans ? 'verdadeira' : 'falsa'}.`;
      await expect(page.locator('#mgFeedback')).toContainText(`${acertou ? 'Correto.' : 'Incorreto.'} ${verdade}`);
      await expect(page.locator('#mgFeedback')).toContainText(item.trecho);
      await expect(page.locator(item.ans ? '#mgTrue' : '#mgFalse').locator('.nq-exam-marca'))
        .toHaveText(acertou ? 'Sua escolha — correta' : 'Resposta correta');

      const depois = await page.evaluate(() => (window as any).nqGetCompStats());
      // Só as competências do ID vigente mudam, uma tentativa cada.
      expect(ids.length).toBeGreaterThan(0);
      for (const id of Object.keys({ ...antes, ...depois })) {
        const a = antes[id] || { c: 0, t: 0 };
        const d = depois[id];
        if (ids.includes(id)) expect(d, id).toEqual({ c: a.c + (acertou ? 1 : 0), t: a.t + 1 });
        else expect(d, id).toEqual(antes[id]);
      }
      expect(depois['registro-anterior']).toEqual({ c: 3, t: 5 });
      // Nenhum registro passa a existir sob o ID aposentado.
      for (const velho of APOSENTADOS) expect(await page.evaluate(q => (window as any).nqGetCompIds(q), velho)).toEqual([]);
    });
  }
}
