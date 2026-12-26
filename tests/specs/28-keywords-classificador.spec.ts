import { test, expect, Page } from '@playwright/test';

/**
 * Saúde do classificador de competências (v14.58).
 *
 * 413 de 607 keywords nunca casavam com questão alguma — quase todas do padrão
 * "conceito + sufixo de categoria" ('ieca hipertensao', 'tacrolimus farm',
 * 'cvvh ') que não ocorre em prosa clínica. O efeito era o Mapa dar nome
 * clínico específico a baldes genéricos: "Metas de PA na DRC" concentrava 93%
 * de tudo que é hipertensão, incluindo emergência hipertensiva e
 * hiperaldosteronismo.
 *
 * Estes cenários rodam o classificador real sobre o banco ativo e impedem
 * que a situação regrida. Os limiares são tetos do estado atual, não metas
 * arbitrárias: apertam conforme a curadoria avança.
 *
 * Nota sobre `eval`: `topics` e `NQ_COMPETENCIES` são `const` no topo de
 * scripts clássicos — binding lexical global, não propriedade de `window`.
 * O eval resolve um identificador fixo escrito aqui, sem entrada externa.
 */

async function carregar(page: Page) {
  await page.goto('/jogar/');
  await page.waitForFunction(() => typeof (window as any)._nqMatchComps === 'function');
  await page.evaluate(() => (window as any)._loadTopics?.());
  await page.waitForFunction(() => {
    try { return Array.isArray(eval('topics')) && eval('topics').length > 0; } catch { return false; }
  });
}

async function medir(page: Page) {
  return page.evaluate(() => {
    const norm = (window as any)._nqNorm;
    const match = (window as any)._nqMatchComps;
    const COMPS = eval('NQ_COMPETENCIES');
    const TOPICS = eval('topics');

    const porCat: Record<string, string[]> = {};
    TOPICS.forEach((q: any) => {
      (porCat[q.cat] = porCat[q.cat] || []).push(norm(`${q.t} ${q.q}`));
    });

    let fallback = 0, total = 0;
    const contagem: Record<string, number> = {};
    TOPICS.forEach((q: any) => {
      match(norm(`${q.t} ${q.q}`), q.cat).forEach((id: string) => {
        total++;
        contagem[id] = (contagem[id] || 0) + 1;
        if ((COMPS.find((c: any) => c.id === id) || {}).fallback) fallback++;
      });
    });

    // Competência ESPECÍFICA cujas keywords, todas elas, não casam com nada da
    // categoria. Fallback fica de fora: `_nqMatchComps` o escolhe por ser
    // fallback e nunca lê suas keywords, então "morta" ali não descreve
    // defeito nenhum — misturar os dois inflava a conta com casos que
    // curadoria não alcança e escondia os que ela alcança.
    const totalmenteMortas = COMPS.filter((c: any) => {
      if (c.fallback) return false;
      const pool = porCat[c.cat] || [];
      return c.keywords.every((k: string) => !pool.some(txt => txt.includes(norm(k))));
    }).map((c: any) => c.label);

    return {
      fallback, total,
      pct: fallback / total,
      inalcancaveis: COMPS.filter((c: any) => !contagem[c.id]).map((c: any) => c.label),
      totalmenteMortas,
    };
  });
}

test.describe('Classificador de competências', () => {
  test('a maioria das atribuições não cai mais no balde genérico', async ({ page }) => {
    await carregar(page);
    const r = await medir(page);
    // Teto de 41%, ante 43% antes dos dois temas novos e 49% antes da purga original.
    expect(r.pct, `fallback em ${(r.pct * 100).toFixed(2)}% de ${r.total} atribuições`).toBeLessThanOrEqual(0.41);
  });

  test('nenhuma competência tem 100% das keywords mortas', async ({ page }) => {
    await carregar(page);
    const r = await medir(page);
    // Zero. O teto era 9 e agora o teste finalmente afirma o que o nome diz,
    // porque a métrica passou a contar só competência específica.
    //
    // Os três temas que sobravam sem conserto por keyword saíram por decisão do
    // dono, aplicando um princípio só: imunossupressão não é tema em si.
    //  - em transplante e glomerulopatias os fallbacks se chamavam
    //    "Imunossupressão ..." e recebiam xenotransplante, perfusão de órgão,
    //    aparelho justaglomerular e proteinúria em fita. Foram renomeados para
    //    o que de fato são;
    //  - em farmacologia o tema foi removido: onde a droga importa, ela
    //    pertence à doença.
    //
    // Zero é teto rígido de propósito. Competência específica que não alcança
    // uma questão sequer é tema que o Mapa anuncia ao médico e nunca mede.
    expect(r.totalmenteMortas.length,
      `competências específicas sem nenhuma keyword viva: ${r.totalmenteMortas.join(', ')}`).toBe(0);
  });

  test('o número de temas inalcançáveis não volta a crescer', async ({ page }) => {
    await carregar(page);
    const r = await medir(page);
    // Zero, contra 4. Dois foram alcançados por curadoria (Controle de PA e
    // SRAA na ND, Doenças tubulointersticiais) e dois saíram por não terem
    // conteúdo na categoria. Nenhum tema do Mapa fica sem uma única questão.
    expect(r.inalcancaveis.length,
      `temas sem nenhuma questão: ${r.inalcancaveis.join(', ')}`).toBe(0);
  });

  test('hipertensão deixou de concentrar quase tudo num único balde', async ({ page }) => {
    await carregar(page);
    const dist = await page.evaluate(() => {
      const norm = (window as any)._nqNorm;
      const match = (window as any)._nqMatchComps;
      const COMPS = eval('NQ_COMPETENCIES');
      const n: Record<string, number> = {};
      eval('topics').filter((q: any) => q.cat === 'hipertensao').forEach((q: any) => {
        match(norm(`${q.t} ${q.q}`), 'hipertensao').forEach((id: string) => { n[id] = (n[id] || 0) + 1; });
      });
      const fb = COMPS.find((c: any) => c.cat === 'hipertensao' && c.fallback);
      const totalCat = eval('topics').filter((q: any) => q.cat === 'hipertensao').length;
      return { noFallback: n[fb.id] || 0, totalCat };
    });
    // Antes: 25 de 27 (93%). O balde não pode voltar a engolir a categoria.
    expect(dist.noFallback / dist.totalCat).toBeLessThan(0.5);
  });

  test('o refinamento preserva temas específicos e dá só um destino a cada resposta genérica', async ({ page }) => {
    await carregar(page);
    const results = await page.evaluate(() => {
      const w = window as any;
      const match = (text: string, cat: string) => w._nqMatchComps(w._nqNorm(text), cat);
      return {
        lista: match('Avaliação de doador vivo e lista de espera', 'transplante'),
        rejeicao: match('Rejeição aguda em receptor de doador vivo', 'transplante'),
        peritoneal: match('Diálise peritoneal após hemodiafiltração', 'dialise'),
        urina: match('Sangue na fita', 'nefrologia_geral'),
        suspensa: match('Avaliação sem doador vivo', 'transplante'),
        outra: match('Hipotensão e choque séptico', 'dialise'),
      };
    });
    expect(results.lista).toEqual(['tx_doacao']);
    expect(results.rejeicao).toEqual(['tx_rejeicao']);
    expect(results.peritoneal).toEqual(['di_dp']);
    expect(results.urina).toEqual(['ng_urina']);
    expect(results.suspensa).toEqual(['tx_imunossupressao']);
    expect(results.outra).not.toContain('uti_choque');
  });

  /* NQ-10, conserto A: pedaço de palavra e negação.
   * O casamento era `text.includes(kw)`: 'rave ' (estudo RAVE) casava dentro de
   * "grave" e marcava nefrite lúpica como vasculite; 'dose na drc' casava
   * dentro de "acidose na drc"; "não iniciou terapia renal substitutiva"
   * contava como TRS. Medido no banco real: essas 3 questões mudam e nenhuma
   * outra. */
  test('palavra inteira e negação, sem perder radicais nem o "qual NÃO é"', async ({ page }) => {
    await carregar(page);
    const r = await page.evaluate(() => {
      const m = (window as any)._nqMatchComps;
      const n = (window as any)._nqNorm;
      const cls = (texto: string, cat: string) => m(n(texto), cat) as string[];
      const porQid = (qid: string) => {
        const q = eval('topics').find((x: any) => (x.qid || x.id) === qid);
        return m(n(`${q.t} ${q.q}`), q.cat) as string[];
      };
      return {
        grave: cls('Nefrite lúpica grave — conduta urgente', 'glomerular'),
        acidose: cls('Bicarbonato e acidose na DRC', 'drc'),
        naoE: cls('O quadro não é hipocalemia', 'eletrólitos'),
        sem: cls('Paciente sem hipocalemia', 'eletrólitos'),
        qualNao: cls('Qual NÃO é causa de hipocalemia?', 'eletrólitos'),
        radical: cls('Tolvaptana na DRPAD — seleção', 'genetica'),
        isglt2: cls('iSGLT2 na diálise — lacuna', 'drc'),
        atrFim: cls('Atrasentana e acidose', 'acido_base'),
        atrPalavra: cls('Suspeita de ATR distal', 'acido_base'),
        real67: porQid('67cb9059'),
        real03: porQid('0319aa8b'),
        real8d: porQid('8da939d9'),
      };
    });
    expect(r.grave, '"grave" não é o estudo RAVE').not.toContain('gl_vasculite');
    expect(r.acidose, '"acidose na drc" não é "dose na drc"').not.toContain('drc_farmacologia');
    expect(r.naoE, 'negação imediata').not.toContain('el_potassio');
    expect(r.sem, 'negação imediata').not.toContain('el_potassio');
    expect(r.qualNao, 'a questão continua sendo sobre hipocalemia').toContain('el_potassio');
    expect(r.radical, 'radical de propósito continua casando').toContain('gen_pkd');
    expect(r.isglt2).toContain('drc_isglt2_glp1');
    expect(r.atrPalavra, "'atr ' casa com a palavra ATR").toContain('ab_atr');
    expect(r.atrFim, "'atr ' (com espaço) não casa dentro de atrasentana").not.toContain('ab_atr');
    expect(r.real67).not.toContain('gl_vasculite');
    expect(r.real03).not.toContain('drc_farmacologia');
    expect(r.real8d).not.toContain('lra_terapia');
  });
});
