import type { Page } from '@playwright/test';
import { routeTechnicalQuestionBank } from './technical-question-bank';

// Para testes de interface e progressão que não avaliam o conteúdo das questões.
// Mantém buildDeck, catálogo de revisões, carregamento da jornada e fontes reais.
export async function prepareJourneyUI(page: Page) {
  await page.route(url => !['localhost', '127.0.0.1', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname),
    route => route.abort());
  await routeTechnicalQuestionBank(page, Array.from({ length: 12 }, (_, i) => ({
    qid: 'journey-ui-' + i, q: 'Questão de interface ' + i, opts: ['A', 'B', 'C', 'D'],
    ans: i % 4, cat: i % 2 ? 'drc' : 'geral', diff: ['easy', 'medium', 'hard'][i % 3],
    exp: 'Explicação de teste.', refs: [],
  })));
  // O save da fixture deve existir antes da primeira e única abertura do jogo.
  await page.goto('/version.json');
}
