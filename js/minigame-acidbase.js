// NefroQuest — Minigame: A Câmara do Equilíbrio (Ácido-Base)
// Plain script — shares global scope with game.js
// Fase 1: hub + Caso 1 (Ferreiro Aldric — acidose metabólica + Winter)

(function(){
  const AB_KEY = 'nq-acidbase-progress';
  const AB_OVERLAY_ID = 'acidBaseOverlay';
  function _abStorage(binding) {
    if (typeof window.nqProgressStorage === 'function') return window.nqProgressStorage(binding);
    if (window.NQPilot?.active) throw new Error('Armazenamento do piloto indisponível.');
    return localStorage;
  }
  function _abCurrent(overlay) {
    return window.canEnterChamber() && overlay && overlay.isConnected && (!window.NQPilot || window.NQPilot.matchesBinding(overlay._abBinding));
  }
  // Logs de verificação só em debug (não poluir o console em produção).
  // Ative no DevTools com: window.NQ_ACIDBASE_DEBUG = true
  function _dbg(label, data){
    if (typeof window !== 'undefined' && window.NQ_ACIDBASE_DEBUG) {
      try { console.info('[Câmara] ' + label, data); } catch {}
    }
  }

  // ── Persistência ────────────────────────────────────────────────────────
  function _loadProgress(binding){
    try { return JSON.parse(_abStorage(binding).getItem(AB_KEY) || '{}'); }
    catch { return {}; }
  }
  function _saveProgress(p, binding){
    try { _abStorage(binding).setItem(AB_KEY, JSON.stringify(p)); return true; } catch { return false; }
  }
  function _markCompleted(caseId, grimoireUses, binding){
    if (window.NQPilot && !window.NQPilot.matchesBinding(binding)) return false;
    const p = _loadProgress(binding);
    p.completed = Array.isArray(p.completed) ? p.completed : [];
    if (!p.completed.includes(caseId)) p.completed.push(caseId);
    p.grimoireUses = p.grimoireUses || {};
    p.grimoireUses[caseId] = (p.grimoireUses[caseId] || 0) + (grimoireUses || 0);
    if (!_saveProgress(p, binding)) return false;
    // A regra de Alquimista Renal pertence ao sistema de conquistas.
    try { if (typeof checkAchievements === 'function') checkAchievements(); } catch {}
    // Sincroniza imediatamente o caso concluído para a nuvem
    try {
      if (!window.NQPilot?.active && typeof _syncProgressToCloud === 'function') {
        _syncProgressToCloud().catch(() => {});
      }
    } catch(e) {}
    return true;
  }

  // ── Geradores de valores randomizados (clinicamente plausíveis) ─────────
  // Cada caso é construído a cada partida: gasometria sorteada dentro de
  // faixas válidas, alvos (Winter, AG) e explicações recalculados nos
  // valores reais → replay sem decorar.
  function _rand(min, max){ return Math.floor(Math.random() * (max - min + 1)) + min; }
  function _r1(n){ return Math.round(n * 10) / 10; }
  function _r2(n){ return Math.round(n * 100) / 100; }
  // Formata número para exibição em pt-BR (vírgula decimal). Inteiros ficam iguais.
  function _c(n){ return String(n).replace('.', ','); }
  // Henderson–Hasselbalch: pH = 6,1 + log10(HCO3 / (0,03 × PaCO2))
  function _ph(HCO3, PaCO2){ return _r2(6.1 + Math.log10(HCO3 / (0.03 * PaCO2))); }
  // Base excess pela equação de Van Slyke. A fórmula antiga ((HCO3−24)−0,4×(40−PaCO2))
  // produzia BE enganoso em distúrbios respiratórios (ex.: acidose respiratória aguda
  // dava BE muito positivo, sugerindo alcalose metabólica inexistente). Van Slyke usa
  // o pH e dá ~0 em distúrbios respiratórios puros, refletindo só o componente metabólico.
  function _be(HCO3, PaCO2){ return Math.round(0.9287 * (HCO3 - 24.4 + 14.83 * (_ph(HCO3, PaCO2) - 7.4))); }

  // ── Mesa de Cartas (Ato do Conselho dos Diagnósticos) ───────────────────
  // Modelo de duas faces:
  //   pre    → pistas clínicas/laboratoriais visíveis ANTES de confirmar
  //   reveal → mecanismo (cadeia causal) + "why", revelados SÓ após confirmar
  // A fisiopatologia nunca aparece antes do julgamento (não entrega a resposta).
  function _makeCard(id, title, clinical, lab, correct, mechanism, why){
    return { id, title, pre: { clinical, lab }, correct, reveal: { mechanism, why } };
  }
  function _shuffle(arr){
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--){
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  // Monta um ato do tipo 'cards'. Embaralha as cartas no build (estável durante
  // a partida — _renderAct reutiliza este array, inclusive ao voltar pelos dots).
  function _buildCardsAct({ prompt, instruction, cards, grimoire }){
    return { kind: 'cards', prompt, instruction, cards: _shuffle(cards), grimoire };
  }

  // ── Grimório: a fisiologia por trás de cada fórmula ─────────────────────
  // Complementa a regra de bolso com o mecanismo, sem revelar a resposta do ato.
  const _RESP_ALK = 'Na hiperventilação, a queda da PaCO₂ desloca o equilíbrio CO₂ + H₂O ⇄ H⁺ + HCO₃⁻: nos primeiros minutos, os tampões intracelulares (hemoglobina, proteínas, fosfato) liberam H⁺ e o HCO₃⁻ cai pouco, cerca de 2 mEq/L a cada 10 mmHg. Se o estímulo dura dias, o túbulo renal reduz a reabsorção de HCO₃⁻ e a excreção de amônio, e a queda chega a 4–5 mEq/L por 10 mmHg. É o único distúrbio em que a compensação crônica pode quase normalizar o pH.';
  const _RESP_ACID = 'Na hipoventilação, o CO₂ retido gera H⁺. Nas primeiras horas só os tampões intracelulares respondem, e o HCO₃⁻ sobe cerca de 1 mEq/L a cada 10 mmHg. Em 3–5 dias, o túbulo proximal aumenta a secreção de H⁺ e a amoniagênese, gerando bicarbonato novo: a elevação passa a 3,5–4 mEq/L por 10 mmHg. Por isso o mesmo CO₂ com HCO₃⁻ “alto demais para agudo” sugere doença crônica ou alcalose metabólica associada.';
  const _GRIMOIRE_PHYSIO = {
    'Fórmula de Winter': 'O H⁺ acumulado estimula os quimiorreceptores periféricos (corpo carotídeo) e centrais: a respiração fica profunda (Kussmaul) e a PaCO₂ cai, aproximando o pH do normal. A compensação leva 12–24 h para se completar e nunca corrige totalmente o pH. PaCO₂ acima do previsto indica que o pulmão não acompanha (fadiga, sedação, doença pulmonar); abaixo, um estímulo respiratório próprio (sepse, salicilato, ansiedade, gestação).',
    'Compensação respiratória — alcalose metabólica': 'A alcalemia deprime os quimiorreceptores e o paciente hipoventila, retendo CO₂ para trazer o pH de volta. Esse freio é limitado pela hipoxemia que a própria hipoventilação provoca: a PaCO₂ raramente passa de 55 mmHg por compensação pura. Valores bem acima disso sugerem doença pulmonar associada.',
    'Compensação — alcalose respiratória': _RESP_ALK,
    'Compensação — alcalose respiratória crônica': _RESP_ALK,
    'Compensação — acidose respiratória crônica': _RESP_ACID,
    'Compensação — acidose respiratória aguda': _RESP_ACID,
    'Ânion gap': 'O plasma é eletricamente neutro: o “gap” corresponde aos ânions que não medimos, sobretudo albumina, além de fosfato, sulfato e ânions orgânicos. Quando um ácido forte se acumula (lactato, cetoácidos, toxinas), o H⁺ consome HCO₃⁻ e o ânion permanece no plasma, alargando o gap. Quando o que se perde é o próprio HCO₃⁻ (diarreia, acidose tubular), o rim retém Cl⁻ no lugar dele e o gap permanece normal: é a acidose hiperclorêmica.',
    'AG corrigido pela albumina': 'A albumina é o principal ânion não medido. Cada 1 g/dL a menos reduz o ânion gap em cerca de 2,5 mEq/L, e um gap “normal” no cirrótico, no desnutrido ou no paciente crítico pode esconder o acúmulo de lactato ou cetoácidos.',
    'Delta ratio (ΔAG/ΔHCO₃)': 'Em uma acidose de ânion gap alto pura, cada ânion acumulado corresponde a aproximadamente um bicarbonato consumido. A razão costuma ficar entre 1 e 2, porque parte do H⁺ é tamponada dentro das células e no osso. Se o HCO₃⁻ caiu mais do que o gap explica (razão < 1), há perda adicional de bicarbonato. Se caiu menos (razão > 2), algo está somando bicarbonato, como vômitos ou retenção crônica de CO₂.',
    'Gap osmolar': 'A osmolalidade calculada considera sódio, glicose e ureia. Álcoois de baixo peso molecular, como metanol e etilenoglicol, são osmoticamente ativos e não entram na conta, e é isso que abre o gap. A álcool desidrogenase os converte em ácidos (formato, glicolato, oxalato). Com o tempo, o gap osmolar cai e o ânion gap sobe, por isso um gap osmolar normal não exclui uma intoxicação tardia. O fomepizol age bloqueando essa enzima.',
    'Cloreto urinário na alcalose metabólica': 'Nos vômitos, perde-se HCl. A depleção de cloreto e de volume faz o rim reabsorver avidamente o Cl⁻ (Cl⁻ urinário < 20 mEq/L). A falta de cloreto também impede que a pendrina das células intercaladas secrete HCO₃⁻, e é isso que mantém a alcalose. O Na⁺ urinário pode enganar, porque sai junto com o bicarbonato. Quando a alcalose vem de excesso mineralocorticoide, diurético em uso ou tubulopatia, o cloreto urinário fica alto e a salina não resolve.'
  };

  function _buildAldric(){
    // Acidose metabólica com AG alto (acidose láctica por esforço/calor)
    const HCO3 = _rand(8, 13);                       // metabolic acidosis moderada–grave
    const Na   = _rand(136, 142);
    const AG   = _rand(18, 22);                      // claramente elevado
    const Cl   = Na - AG - HCO3;                     // calculado p/ fechar o AG sorteado
    const alb  = _r1(3.8 + Math.random() * 0.4);     // normal → sem correção
    const K    = _r1(3.8 + Math.random() * 1.2);
    const winterExpected = _r1(1.5 * HCO3 + 8);      // alvo do Winter
    const PaCO2 = Math.round(winterExpected + (Math.random() * 4 - 2)); // dentro do Winter
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    _dbg('Aldric rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, winterExpected, AG });

    return {
      narrative: 'O ferreiro <strong>Aldric</strong> chega à câmara cambaleando. Trabalhou 14h diante da forja sob calor extremo, sem pausa para água. Apresenta fraqueza intensa, taquipneia profunda e mucosas secas. Você colhe a gasometria arterial.',
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o distúrbio primário?',
          options: [
            { label: 'Acidose metabólica', correct: true },
            { label: 'Acidose respiratória', correct: false },
            { label: 'Alcalose metabólica', correct: false },
            { label: 'Alcalose respiratória', correct: false }
          ],
          explainCorrect: `pH ${_c(pH)} → <strong>acidemia</strong> (< 7,35). HCO₃⁻ ${HCO3} mEq/L (baixo) acompanha a acidemia → distúrbio primário é <strong>metabólico</strong>. PaCO₂ ${PaCO2} mmHg também está baixo (taquipneia), sugerindo compensação respiratória em curso — <em>adequada ou não, será calculado no Ato II</em>.`,
          explainWrong: {
            'Acidose respiratória': `A acidose respiratória decorre de elevação primária da PaCO₂. Aqui a PaCO₂ ${PaCO2} está baixa; relacioná-la ao HCO₃⁻ ${HCO3} e à compensação esperada.`,
            'Alcalose metabólica': `Alcalose metabólica é um processo de elevação primária do bicarbonato. O HCO₃⁻ ${HCO3} está reduzido neste quadro; o pH isolado não define nem exclui processos associados.`,
            'Alcalose respiratória': `PaCO₂ baixa também ocorre como compensação de acidose metabólica. Integre HCO₃⁻ ${HCO3}, história e resposta esperada antes de inferir processo respiratório adicional; não use apenas o pH.`,
          }
        },
        {
          kind: 'num',
          prompt: `<strong>Ato II — Compensação esperada (Winter).</strong><br>Calcule a PaCO₂ esperada pela compensação respiratória.`,
          grimoire: { title: 'Fórmula de Winter', body: '<code>PaCO₂ esperado = 1,5 × HCO₃⁻ + 8 (±2)</code><br>Aplica-se apenas a <em>acidose metabólica</em>.' },
          unit: 'mmHg',
          target: winterExpected,
          tolerance: 2,
          explainCorrect: `PaCO₂ esperada = 1,5 × ${HCO3} + 8 = <strong>${_c(winterExpected)} mmHg (±2)</strong>. O valor real (${PaCO2}) está dentro da faixa → a compensação respiratória é <strong>adequada</strong>. Não há distúrbio respiratório associado.`,
          explainWrong: `Reveja: 1,5 × ${HCO3} = ${_c(_r1(1.5*HCO3))}. Some 8 → ${_c(winterExpected)}. Tolerância ±2.`
        },
        {
          kind: 'num',
          prompt: `<strong>Ato III — Ânion gap.</strong><br>Calcule o AG sérico (albumina = ${_c(alb)} g/dL).`,
          grimoire: { title: 'Ânion gap', body: '<code>AG = Na⁺ − (Cl⁻ + HCO₃⁻)</code><br>Normal: 8–12 mEq/L. Corrigir para albumina: <code>AG_corrigido = AG + 2,5 × (4 − alb)</code>.' },
          unit: 'mEq/L',
          target: AG,
          tolerance: 1,
          explainCorrect: `AG = ${Na} − (${Cl} + ${HCO3}) = <strong>${AG} mEq/L</strong> (alto, normal 8–12). Albumina ${_c(alb)} g/dL → sem correção significativa. <strong>AG elevado</strong> indica acúmulo de ácido orgânico — investigar <strong>lactato</strong> (exercício extremo + hipovolemia).`,
          explainWrong: `AG = Na − (Cl + HCO₃). Aqui: ${Na} − (${Cl} + ${HCO3}) = ${AG}.`
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione <em>todas</em> as causas que também produzem este padrão (acidose metabólica com ânion gap alto). Não selecione causas de outro padrão.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('sepsis_lactate', 'Sepse / choque', 'Febre, hipotensão, má perfusão', 'Lactato alto, AG elevado', true, 'Hipoperfusão/disfunção mitocondrial → lactato ↑ → HCO₃⁻ consumido → AG ↑.', 'Reproduz acidose metabólica com ânion gap alto; pode coexistir com alcalose respiratória por febre e citocinas.'),
            _makeCard('dka', 'Cetoacidose diabética', 'Poliúria, dor abdominal, respiração de Kussmaul', 'Cetonemia, glicose alta, AG elevado', true, 'Insulina ↓ + glucagon/catecolaminas ↑ → lipólise → β-hidroxibutirato/acetoacetato ↑ → HCO₃⁻ consumido → AG ↑.', 'Causa clássica de acidose metabólica com AG alto.'),
            _makeCard('euglycemic_ka', 'Cetoacidose euglicêmica (iSGLT2)', 'Diabético em iSGLT2, jejum ou infecção', 'Cetonemia com glicose normal ou pouco elevada', true, 'Glicosúria reduz a glicemia aparente; insulina efetiva ↓ + glucagon ↑ → cetogênese → AG ↑.', 'Acidose grave pode ocorrer sem hiperglicemia marcada — a glicemia normal engana.'),
            _makeCard('alcoholic_ka', 'Cetoacidose alcoólica / jejum', 'Álcool, vômitos, jejum prolongado', 'Glicose baixa/normal, cetose, AG elevado', true, 'Jejum + NADH alto pelo etanol → β-hidroxibutirato ↑ → HCO₃⁻ consumido → AG ↑.', 'Causa AG alto e pode coexistir com alcalose metabólica por vômitos.'),
            _makeCard('uremia', 'Uremia / DRC avançada', 'DRC avançada, sintomas urêmicos', 'TFG muito baixa, fosfato alto, AG elevado', true, 'Menor excreção de ácidos fixos + menor amoniagênese → sulfato/fosfato/ácidos orgânicos retidos → AG ↑.', 'Causa nefrológica clássica de acidose metabólica com AG alto.'),
            _makeCard('ethylene_glycol', 'Etilenoglicol', 'Ingestão tóxica, confusão, dor lombar', 'Gap osmolar, IRA, cristais de oxalato', true, 'Etilenoglicol → glicolato/oxalato → HCO₃⁻ consumido → AG ↑; oxalato de cálcio precipita → IRA.', 'Intoxicação com AG alto e lesão renal aguda.'),
            _makeCard('salicylate', 'Salicilato', 'Zumbido, febre, taquipneia', 'PaCO₂ muito baixo, AG elevado', true, 'Estímulo respiratório central → alcalose respiratória; desacoplamento oxidativo → lactato/cetoácidos ↑ → AG ↑.', 'Distúrbio misto clássico: AG alto somado a alcalose respiratória.'),
            _makeCard('diarrhea', 'Diarreia', 'Perda fecal volumosa', 'HCO₃⁻ baixo, Cl⁻ alto, AG normal', false, 'Perda fecal de HCO₃⁻ → Cl⁻ sobe para eletroneutralidade → acidose hiperclorêmica.', 'É armadilha: causa acidose metabólica, mas com ânion gap NORMAL.'),
            _makeCard('vomiting', 'Vômitos', 'Náuseas, perda de conteúdo gástrico', 'Hipocloremia, K⁺ baixo', false, 'Perda de HCl gástrico → HCO₃⁻ sobe → alcalose metabólica.', 'É armadilha: produz alcalose metabólica, direção oposta ao padrão.'),
            _makeCard('rta1', 'ATR tipo 1 (distal)', 'Nefrolitíase, nefrocalcinose, Sjögren', 'pH urinário alto, K⁺ baixo, AG normal', false, 'Falha distal de secreção de H⁺ → acidose metabólica hiperclorêmica.', 'É armadilha: acidose com AG normal, não AG alto.')
          ],
          grimoire: {
            title: 'O padrão: acidose metabólica com AG alto',
            body: 'Ocorre quando <strong>ácidos não medidos se acumulam</strong> e consomem HCO₃⁻. O ânion gap (Na⁺ − Cl⁻ − HCO₃⁻) diferencia esse grupo da acidose hiperclorêmica (AG normal). Reconheça o padrão pelas pistas antes de nomear cada causa.'
          }
        }),
        {
          kind: 'mc',
          prompt: `<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial?`,
          grimoire: { title: 'Bicarbonato e limites da evidência — BICARICU-2', body: 'O <strong>BICARICU-2 (JAMA, 2025)</strong> não demonstrou redução da mortalidade em 90 dias com bicarbonato IV em pacientes de UTI com acidemia metabólica grave e lesão renal aguda moderada/grave. O resultado não estabelece indicação automática nem proibição universal. Neste caso, priorize a causa, reavalie a perfusão e investigue lactato e função renal.' },
          options: [
            { label: 'Bolus de bicarbonato de sódio 8,4% IV imediato', correct: false },
            { label: 'Reposição volêmica com cristaloide + investigar causa do AG alto (lactato, função renal)', correct: true },
            { label: 'Intubação e hiperventilação mecânica', correct: false },
            { label: 'Hemodiálise de urgência', correct: false }
          ],
          explainCorrect: `A hipótese é acidose por hipoperfusão no contexto de desidratação e esforço. Priorize <strong>cristaloide com reavaliação clínica</strong> e investigue lactato e função renal. O pH medido é ${_c(pH)}; esse valor isolado não define a indicação de bicarbonato nem de diálise. O BICARICU-2 não confirmou benefício de mortalidade na população de acidemia grave com LRA moderada/grave.`,
          explainWrong: {
            'Bolus de bicarbonato de sódio 8,4% IV imediato': 'Não indicar bolus de rotina apenas pelo pH. Trate a causa e reavalie perfusão, ventilação e função renal. BICARICU-2 não demonstrou redução da mortalidade em sua população; isso não elimina indicações individualizadas.',
            'Intubação e hiperventilação mecânica': 'A compensação respiratória já é adequada (Winter). Intubar sem indicação ventilatória prejudica a compensação espontânea.',
            'Hemodiálise de urgência': 'Sem indicação clássica de HD aguda (sem AEIOU: Acidose refratária, distúrbio Eletrolítico, Intoxicação, sObrecarga, Uremia).'
          }
        }
      ],
      summary: `<strong>Acidose metabólica com AG alto (${AG})</strong> + compensação respiratória adequada (Winter prevê ${_c(winterExpected)}, real ${PaCO2}). Causa provável: <strong>acidose láctica</strong> por hipoperfusão (calor + esforço + desidratação). Conduta: volume + investigar lactato.`
    };
  }

  function _buildMara(){
    // Alcalose metabólica salina-responsiva por vômitos (perda de HCl)
    const HCO3 = _rand(34, 42);                      // alcalose metabólica
    const Na   = _rand(138, 144);
    const AG   = _rand(9, 12);                       // normal
    const Cl   = Na - AG - HCO3;                     // baixo (hipocloremia por perda de HCl)
    const alb  = _r1(3.8 + Math.random() * 0.4);
    const K    = _r1(2.6 + Math.random() * 0.6);     // hipocalemia (2,6–3,2)
    const compExpected = _r1(0.7 * HCO3 + 21);       // compensação respiratória esperada
    const PaCO2 = Math.round(compExpected + (Math.random() * 4 - 2)); // dentro da faixa
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    const ClU = _rand(6, 15);                         // cloreto urinário baixo → salina-responsiva
    _dbg('Mara rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, compExpected, AG, ClU });

    return {
      narrative: 'A curandeira <strong>Mara</strong> é trazida após três dias vomitando sem cessar, vítima de um banquete envenenado. Está fraca, com cãibras, mucosas secas e pulso fino. Você colhe a gasometria.',
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o distúrbio primário?',
          options: [
            { label: 'Alcalose metabólica', correct: true },
            { label: 'Alcalose respiratória', correct: false },
            { label: 'Acidose metabólica', correct: false },
            { label: 'Acidose respiratória', correct: false }
          ],
          explainCorrect: `pH ${_c(pH)} → <strong>alcalemia</strong> (> 7,45). HCO₃⁻ ${HCO3} mEq/L (alto) acompanha a alcalemia → distúrbio primário é <strong>metabólico</strong>. PaCO₂ ${PaCO2} mmHg está elevado (hipoventilação), sugerindo compensação respiratória em curso — <em>adequada ou não, será calculado no Ato II</em>.`,
          explainWrong: {
            'Alcalose respiratória': `Este ato pede o processo metabólico sustentado pelo HCO₃⁻ ${HCO3} elevado. Um componente respiratório adicional é avaliado pela PaCO₂ ${PaCO2} em relação à compensação, mesmo se estiver na faixa populacional normal.`,
            'Acidose metabólica': `Acidose metabólica envolve redução primária do bicarbonato. Aqui o HCO₃⁻ ${HCO3} está elevado; a interpretação de processos associados depende da compensação e do contexto.`,
            'Acidose respiratória': `PaCO₂ pode aumentar como resposta à alcalose metabólica. Compare a medida ${PaCO2} com a faixa esperada antes de atribuí-la a acidose respiratória primária; pH sozinho não exclui um processo.`,
          }
        },
        {
          kind: 'num',
          prompt: `<strong>Ato II — Compensação esperada.</strong><br>Calcule a PaCO₂ esperada pela compensação respiratória.`,
          grimoire: { title: 'Compensação respiratória — alcalose metabólica', body: '<code>PaCO₂ esperado = 0,7 × HCO₃⁻ + 21 (±5)</code><br>A hipoventilação compensatória é limitada (raramente PaCO₂ > 55 mmHg) pelo estímulo hipoxêmico.' },
          unit: 'mmHg',
          target: compExpected,
          tolerance: 5,
          explainCorrect: `PaCO₂ esperada = 0,7 × ${HCO3} + 21 = <strong>${_c(compExpected)} mmHg (±5)</strong>. A compensação respiratória da alcalose metabólica tem variância ampla (raramente PaCO₂ > 55). O valor real (${PaCO2}) está na faixa → compensação <strong>adequada</strong>, sem distúrbio respiratório associado.`,
          explainWrong: `Reveja: 0,7 × ${HCO3} = ${_c(_r1(0.7*HCO3))}. Some 21 → ${_c(compExpected)}. Tolerância ±5 (variância clínica ampla).`
        },
        {
          kind: 'mc',
          prompt: `<strong>Ato III — Classificação.</strong><br>O <strong>cloreto urinário</strong> volta em <strong>${ClU} mEq/L</strong>. Como você classifica esta alcalose?`,
          grimoire: { title: 'Cloreto urinário na alcalose metabólica', body: '<code>Cl⁻ urinário &lt; 20</code> → <strong>salina-responsiva</strong> (vômito/SNG, diuréticos prévios, pós-hipercapnia).<br><code>Cl⁻ urinário &gt; 20</code> → <strong>salina-resistente</strong> (hiperaldosteronismo, Bartter/Gitelman). Interpretar junto ao volume e à história: diurético ainda ativo pode elevar o Cl⁻ urinário apesar de depleção de volume. O Na⁺ urinário pode estar alto pela bicarbonatúria.' },
          options: [
            { label: 'Salina-responsiva (Cl⁻ urinário < 20)', correct: true },
            { label: 'Salina-resistente (Cl⁻ urinário > 20)', correct: false },
            { label: 'Alcalose por excesso de mineralocorticoide', correct: false },
            { label: 'Indeterminada — precisa de mais exames', correct: false }
          ],
          explainCorrect: `Cl⁻ urinário ${ClU} mEq/L (< 20) → <strong>salina-responsiva</strong>. Compatível com perda de HCl por vômitos + contração de volume, que ativa a reabsorção renal ávida de Cl⁻ (deixando a urina pobre em cloreto).`,
          explainWrong: {
            'Salina-resistente (Cl⁻ urinário > 20)': `Salina-resistente exige Cl⁻ urinário > 20. Aqui é ${ClU} (< 20).`,
            'Alcalose por excesso de mineralocorticoide': `Hiperaldosteronismo é salina-resistente, com Cl⁻ urinário > 20 e geralmente hipertensão. Aqui o Cl⁻ urinário ${ClU} é baixo e há depleção de volume.`,
            'Indeterminada — precisa de mais exames': `O cloreto urinário (${ClU}) já permite classificar: < 20 = salina-responsiva.`
          }
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione <em>todas</em> as causas que também produzem este padrão (alcalose metabólica). Não selecione causas de outro padrão.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('vomiting', 'Vômitos / SNG', 'Náuseas, perda de conteúdo gástrico', 'Hipocloremia, K⁺ baixo, Cl⁻ urinário baixo', true, 'Perda de HCl gástrico → hipocloremia impede a troca Cl⁻/HCO₃⁻; hipovolemia ativa o RAAS → secreção distal de H⁺ persiste → HCO₃⁻ ↑.', 'Alcalose metabólica salina-responsiva clássica; compatível com o padrão.'),
            _makeCard('diuretic', 'Diuréticos (alça/tiazida)', 'Poliúria, uso de diurético', 'K⁺ e Cl⁻ baixos', true, 'Maior oferta distal de Na⁺ + ativação do RAAS → secreção de H⁺/K⁺ ↑; a contração de volume concentra o HCO₃⁻ → alcalose.', 'Causa comum de alcalose metabólica; o Cl⁻ urinário pode estar alto se o diurético ainda age.'),
            _makeCard('hyperaldo', 'Hiperaldosteronismo primário', 'Hipertensão resistente, fraqueza', 'K⁺ baixo, HCO₃⁻ alto, Cl⁻ urinário alto', true, 'Aldosterona ↑ → ENaC ↑ → lúmen mais negativo → secreção distal de H⁺/K⁺ ↑ → alcalose metabólica hipocalêmica.', 'Alcalose salina-resistente; entra no diferencial das alcaloses.'),
            _makeCard('bartter', 'Síndrome de Bartter', 'Normotenso, jovem, poliúria', 'K⁺ baixo, Ca urinário alto', true, 'Defeito tipo furosemida no ramo ascendente → ativação do RAAS → perda renal de H⁺/K⁺ → alcalose; cursa normotenso.', 'Alcalose hipocalêmica normotensa; compatível com o padrão.'),
            _makeCard('gitelman', 'Síndrome de Gitelman', 'Normotenso, cãibras', 'K⁺ baixo, Mg²⁺ baixo, Ca urinário baixo', true, 'Defeito tipo tiazida no túbulo distal → ativação do RAAS → alcalose hipocalêmica; hipomagnesemia associada.', 'Alcalose hipocalêmica normotensa com Mg baixo; compatível com o padrão.'),
            _makeCard('posthypercapnia', 'Pós-hipercapnia', 'DPOC ventilado rapidamente', 'HCO₃⁻ alto, PaCO₂ normalizando', true, 'Na hipercapnia crônica o rim retém HCO₃⁻; se a PaCO₂ cai rápido com a ventilação, o HCO₃⁻ alto persiste por dias → alcalose.', 'Mantém alcalose em pacientes pulmonares; reconheça pela história ventilatória.'),
            _makeCard('diarrhea', 'Diarreia', 'Perda fecal volumosa', 'HCO₃⁻ baixo, Cl⁻ alto, AG normal', false, 'Perda fecal de HCO₃⁻ → Cl⁻ sobe para eletroneutralidade → acidose hiperclorêmica.', 'É armadilha: causa acidose hiperclorêmica, direção oposta à alcalose.'),
            _makeCard('rta4', 'ATR tipo 4', 'Diabético, IECA/espironolactona', 'K⁺ alto, HCO₃⁻ baixo, AG normal', false, 'Hipoaldosteronismo → menor secreção distal de H⁺/K⁺ → acidose hiperclorêmica com hipercalemia.', 'É armadilha: acidose hipercalêmica, não alcalose.'),
            _makeCard('sepsis', 'Sepse com lactato', 'Febre, hipotensão', 'Lactato alto, AG elevado', false, 'Hipoperfusão → lactato ↑ (ânion não medido) → HCO₃⁻ consumido → acidose com AG alto.', 'É armadilha: acidose com AG alto, não alcalose.')
          ],
          grimoire: {
            title: 'O padrão: alcalose metabólica',
            body: 'HCO₃⁻ sobe por perda de H⁺ ou ganho de base, e só se mantém se o rim não consegue excretar o excesso de HCO₃⁻ (hipovolemia, hipocloremia, hipocalemia, aldosterona). O <strong>Cl⁻ urinário baixo</strong> favorece depleção de cloreto; se estiver alto, integrar volume, pressão e uso de diurético, que pode elevar o cloreto urinário enquanto age.'
          }
        }),
        {
          kind: 'mc',
          prompt: `<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial?`,
          grimoire: { title: 'Tratamento da alcalose metabólica salina-responsiva', body: 'Repor volume com <strong>SF 0,9%</strong> (fornece Cl⁻ e desliga o estímulo à reabsorção de HCO₃⁻) + corrigir a <strong>hipocalemia com KCl</strong>. Acetazolamida fica reservada para quando a sobrecarga de volume impede o uso de salina. Bloqueador H2/IBP se a perda gástrica continuar.' },
          options: [
            { label: 'Soro fisiológico 0,9% IV + reposição de KCl', correct: true },
            { label: 'Acetazolamida IV em bolus', correct: false },
            { label: 'Infusão de bicarbonato de sódio IV', correct: false },
            { label: 'Restrição hídrica rigorosa', correct: false }
          ],
          explainCorrect: `Alcalose salina-responsiva com hipocalemia (K ${K}) → <strong>SF 0,9%</strong> restaura volume e repõe Cl⁻, corrigindo a alcalose; <strong>KCl</strong> corrige o potássio (essencial, pois a hipocalemia perpetua a alcalose). Tratar a causa: antiemético/IBP.`,
          explainWrong: {
            'Acetazolamida IV em bolus': 'Neste quadro, acetazolamida não substitui a correção de volume e cloreto e pode agravar o déficit de potássio. Há outras indicações selecionadas, mas a paciente descrita está depletada.',
            'Infusão de bicarbonato de sódio IV': 'Bicarbonato pioraria a alcalose já existente.',
            'Restrição hídrica rigorosa': 'A paciente está hipovolêmica por vômitos; restringir volume agrava a contração e perpetua a alcalose.'
          }
        }
      ],
      summary: `<strong>Alcalose metabólica salina-responsiva</strong> (Cl⁻ urinário ${ClU} < 20) por perda de HCl (vômitos), com <strong>hipocalemia</strong> (K ${K}) e compensação respiratória adequada (esperado ${_c(compExpected)}, real ${PaCO2}). Conduta: SF 0,9% + KCl.`
    };
  }

  function _buildTheron(){
    // Alcalose respiratória aguda por hipoxemia/TEP (hiperventilação)
    const PaCO2 = _rand(22, 30);
    const Na = _rand(137, 143);
    const expHCO3 = _r1(24 - 2 * ((40 - PaCO2) / 10));   // queda ~2 por 10 de PaCO₂ (aguda)
    const HCO3 = Math.round(expHCO3 + (Math.random() * 2 - 1)); // medido ≈ esperado (isolada)
    const AG = _rand(9, 12);
    const Cl = Na - AG - HCO3;
    const K = _r1(3.6 + Math.random() * 0.8);
    const alb = _r1(3.8 + Math.random() * 0.4);
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    const PaO2 = _rand(52, 66);                            // hipoxemia
    _dbg('Theron rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, expHCO3, PaO2 });

    return {
      narrative: 'O guarda <strong>Theron</strong> retorna da muralha com dispneia súbita e dor ao respirar, após dias imobilizado por um ferimento na perna. Está taquipneico e ansioso. A oximetria mostra hipoxemia.',
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o distúrbio primário?',
          options: [
            { label: 'Alcalose respiratória', correct: true },
            { label: 'Alcalose metabólica', correct: false },
            { label: 'Acidose respiratória', correct: false },
            { label: 'Acidose metabólica', correct: false }
          ],
          explainCorrect: `pH ${_c(pH)} → <strong>alcalemia</strong> (> 7,45). A PaCO₂ ${PaCO2} mmHg (baixa) acompanha a alcalemia → o processo primário é <strong>respiratório</strong> (hiperventilação). O HCO₃⁻ ${HCO3} levemente reduzido reflete a resposta tampão/compensação aguda, não o processo primário.`,
          explainWrong: {
            'Alcalose metabólica': `Este ato identifica o componente respiratório pela PaCO₂ ${PaCO2} baixa. Um processo metabólico adicional depende da comparação do HCO₃⁻ ${HCO3} com a compensação ensinada, e não do pH isolado.`,
            'Acidose respiratória': `Acidose respiratória decorre de elevação primária da PaCO₂. Aqui a PaCO₂ ${PaCO2} está reduzida, sustentando o componente respiratório alcalótico.`,
            'Acidose metabólica': `O HCO₃⁻ ${HCO3} deve ser comparado à resposta esperada para o processo respiratório. A queda compensatória pode ocorrer sem acidose metabólica; pH isolado não é critério para excluir processos mistos.`,
          }
        },
        {
          kind: 'num',
          prompt: '<strong>Ato II — Compensação aguda.</strong><br>Calcule o HCO₃⁻ esperado para esta alcalose respiratória <em>aguda</em>.',
          grimoire: { title: 'Compensação — alcalose respiratória', body: '<strong>Aguda:</strong> HCO₃⁻ cai ~2 mEq/L para cada −10 mmHg de PaCO₂.<br><strong>Crônica:</strong> cai ~4–5 mEq/L para cada −10 mmHg.<br><code>HCO₃⁻ esperado (aguda) = 24 − 2 × (40 − PaCO₂)/10</code>' },
          unit: 'mEq/L',
          target: expHCO3,
          tolerance: 2,
          explainCorrect: `HCO₃⁻ esperado = 24 − 2 × (40 − ${PaCO2})/10 = <strong>${_c(expHCO3)} mEq/L</strong>. O valor real (${HCO3}) bate com o esperado → alcalose respiratória aguda <strong>isolada</strong>, sem distúrbio metabólico associado.`,
          explainWrong: `Aguda: cada −10 mmHg de PaCO₂ baixa ~2 de HCO₃⁻. 24 − 2 × (40 − ${PaCO2})/10 = ${_c(expHCO3)}.`
        },
        {
          kind: 'mc',
          prompt: `<strong>Ato III — Distúrbio associado?</strong><br>O HCO₃⁻ medido (${HCO3}) é praticamente igual ao esperado (${_c(expHCO3)}). O que isso indica?`,
          grimoire: { title: 'Compensação adequada vs distúrbio misto', body: 'Se o HCO₃⁻ medido coincide com o esperado para a compensação, o distúrbio é simples. HCO₃⁻ <em>muito mais baixo</em> que o esperado sugere acidose metabólica associada; <em>mais alto</em> sugere alcalose metabólica associada.' },
          options: [
            { label: 'Alcalose respiratória aguda isolada (compensação adequada)', correct: true },
            { label: 'Alcalose respiratória + acidose metabólica', correct: false },
            { label: 'Alcalose respiratória + alcalose metabólica', correct: false },
            { label: 'Distúrbio triplo', correct: false }
          ],
          explainCorrect: `Como o HCO₃⁻ real (${HCO3}) coincide com o esperado (${_c(expHCO3)}), trata-se de <strong>alcalose respiratória aguda isolada</strong> — a queda do HCO₃⁻ é apenas a resposta tampão/renal precoce, não um segundo distúrbio.`,
          explainWrong: {
            'Alcalose respiratória + acidose metabólica': `Exigiria HCO₃⁻ bem <em>abaixo</em> do esperado. Aqui real ${HCO3} ≈ esperado ${_c(expHCO3)}.`,
            'Alcalose respiratória + alcalose metabólica': `Exigiria HCO₃⁻ <em>acima</em> do esperado. Aqui real ${HCO3} ≈ esperado ${_c(expHCO3)}.`,
            'Distúrbio triplo': `Não há dados para três distúrbios; o padrão é de alcalose respiratória aguda simples.`
          }
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione <em>todas</em> as causas que também produzem este padrão (alcalose respiratória). Não selecione causas de outro padrão.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('tep', 'Tromboembolismo pulmonar', 'Dispneia súbita, dor pleurítica, imobilização', 'Hipoxemia, PaCO₂ baixo', true, 'Êmbolo → espaço morto + hipoxemia → quimiorreceptores ↑ ventilação → CO₂ eliminado → alcalose respiratória.', 'Causa grave e tempo-dependente; imobilização + dispneia + hipoxemia é altamente sugestivo.'),
            _makeCard('pneumonia', 'Pneumonia', 'Febre, tosse, dispneia', 'Hipoxemia, PaCO₂ baixo', true, 'Hipoxemia → quimiorreceptores periféricos ↑ ventilação → PaCO₂ ↓ → alcalose respiratória.', 'Uma pneumopatia aguda hipoxêmica pode estimular hiperventilação; o padrão depende do quadro clínico.'),
            _makeCard('sepse_resp', 'Sepse inicial', 'Febre, taquipneia', 'Lactato ainda normal, PaCO₂ baixo', true, 'Citocinas e febre → estímulo direto do centro respiratório (antes de a hipoperfusão gerar lactato) → alcalose respiratória.', 'Fase precoce da sepse; depois pode somar acidose lática.'),
            _makeCard('gestacao', 'Gestação', 'Gestante, dispneia leve crônica', 'PaCO₂ basal baixo, HCO₃⁻ levemente baixo', true, 'Progesterona ↑ sensibilidade do centro respiratório ao CO₂ → volume-minuto ↑ → alcalose respiratória crônica.', 'Alcalose respiratória fisiológica da gravidez, compensada pelo rim.'),
            _makeCard('salicilato_resp', 'Salicilato', 'Zumbido, taquipneia, febre', 'PaCO₂ muito baixo, AG elevado', true, 'Estímulo respiratório central → alcalose respiratória; em paralelo gera acidose com AG alto.', 'O componente respiratório precoce do salicilato é alcalose; reconheça o padrão misto.'),
            _makeCard('altitude', 'Grande altitude', 'Exposição a alta montanha', 'Hipoxemia hipobárica, PaCO₂ baixo', true, 'Hipóxia hipobárica → quimiorreceptores ↑ ventilação → PaCO₂ ↓ → alcalose respiratória.', 'Causa ambiental clássica de hiperventilação hipoxêmica.'),
            _makeCard('opioide', 'Opioide / sedação', 'Sonolência, respiração lenta', 'PaCO₂ alto', false, 'Deprime o centro respiratório → hipoventilação → retenção de CO₂ → acidose respiratória.', 'É armadilha: causa acidose respiratória, direção oposta.'),
            _makeCard('dpoc_fadiga', 'DPOC com fadiga', 'Hipercapnia crônica que piora', 'PaCO₂ alto, HCO₃⁻ alto', false, 'Obstrução + fadiga muscular → ventilação alveolar ↓ → CO₂ ↑ → acidose respiratória.', 'É armadilha: hipoventilação → acidose respiratória.'),
            _makeCard('vomitos_resp', 'Vômitos', 'Perda de conteúdo gástrico', 'HCO₃⁻ alto, hipocloremia', false, 'Perda de HCl gástrico → HCO₃⁻ ↑ → alcalose metabólica.', 'É armadilha: alcalose metabólica, não distúrbio respiratório.')
          ],
          grimoire: { title: 'O padrão: alcalose respiratória', body: 'A hiperventilação alveolar elimina CO₂ → H₂CO₃ cai → alcalemia. Pense em três motores: <strong>hipoxemia</strong> (TEP, pneumonia, altitude), <strong>estímulo central</strong> (sepse, salicilato, dor, gestação) e <strong>iatrogenia</strong> (ventilação excessiva). Excluir causas graves antes de atribuir à ansiedade.' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial?',
          grimoire: { title: 'Abordagem da alcalose respiratória aguda', body: 'A prioridade é identificar e tratar a causa da hiperventilação. Em paciente com fator de risco para TEP + hipoxemia, investigar TEP (escore clínico, D-dímero/angio-TC) e suporte de O₂. Não rotular como "ansiedade" sem excluir causas graves.' },
          options: [
            { label: 'Investigar TEP/hipoxemia e ofertar O₂; tratar a causa', correct: true },
            { label: 'Tranquilizar e liberar como crise de ansiedade', correct: false },
            { label: 'Infundir bicarbonato de sódio IV', correct: false },
            { label: 'Sedar para reduzir a frequência respiratória', correct: false }
          ],
          explainCorrect: `Com imobilização recente + dispneia súbita + hipoxemia descrita no caso, a hipótese principal é <strong>TEP</strong>. Investigar e ofertar O₂. A alcalose em si raramente exige tratamento direto — corrige-se tratando a causa.`,
          explainWrong: {
            'Tranquilizar e liberar como crise de ansiedade': 'Ansiedade é diagnóstico de exclusão; com hipoxemia e fator de risco para TEP, liberar seria perigoso.',
            'Infundir bicarbonato de sódio IV': 'Pioraria a alcalemia já existente.',
            'Sedar para reduzir a frequência respiratória': 'A hiperventilação é compensatória/protetora à hipoxemia; sedar pode agravar a hipoxemia.'
          }
        }
      ],
      summary: `<strong>Alcalose respiratória aguda</strong> por hiperventilação hipoxêmica, provável <strong>TEP</strong> (imobilização + dispneia súbita + hipoxemia). HCO₃⁻ ${HCO3} ≈ esperado ${_c(expHCO3)} → distúrbio simples. Conduta: investigar TEP, O₂, tratar a causa. Armadilha: rotular como ansiedade.`
    };
  }

  function _buildVance(){
    // Acidose metabólica hiperclorêmica (AG normal) por diarreia
    const HCO3 = _rand(12, 18);
    const Na = _rand(137, 142);
    const AG = _rand(9, 11);                              // normal
    const Cl = Na - AG - HCO3;                            // alto (hiperclorêmica)
    const alb = _r1(3.8 + Math.random() * 0.4);
    const K = _r1(3.0 + Math.random() * 0.8);            // tende a baixo
    const winterExpected = _r1(1.5 * HCO3 + 8);
    const PaCO2 = Math.round(winterExpected + (Math.random() * 4 - 2));
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    _dbg('Vance rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, winterExpected, AG });

    return {
      narrative: 'O mercador <strong>Vance</strong> chega após dias de diarreia volumosa durante a travessia da rota das especiarias. Refere fraqueza, sede intensa e cãibras.',
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o distúrbio primário?',
          options: [
            { label: 'Acidose metabólica', correct: true },
            { label: 'Acidose respiratória', correct: false },
            { label: 'Alcalose metabólica', correct: false },
            { label: 'Alcalose respiratória', correct: false }
          ],
          explainCorrect: `O pH medido é ${_c(pH)}. O <strong>HCO₃⁻ ${HCO3} mEq/L está reduzido</strong>, no contexto de perda fecal de bicarbonato: há <strong>acidose metabólica</strong>. A PaCO₂ ${PaCO2} deve ser comparada à compensação esperada. Acidose descreve o processo; o pH, isoladamente, não exclui esse distúrbio.`,
          explainWrong: {
            'Acidose respiratória': `A acidose respiratória decorre de elevação primária da PaCO₂. Aqui a PaCO₂ ${PaCO2} está baixa; relacioná-la ao HCO₃⁻ ${HCO3} e à compensação esperada.`,
            'Alcalose metabólica': `Alcalose metabólica é um processo de elevação primária do bicarbonato. O HCO₃⁻ ${HCO3} está reduzido neste quadro; o pH isolado não define nem exclui processos associados.`,
            'Alcalose respiratória': `PaCO₂ baixa também ocorre como compensação de acidose metabólica. Integre HCO₃⁻ ${HCO3}, história e resposta esperada antes de inferir processo respiratório adicional; não use apenas o pH.`,
          }
        },
        {
          kind: 'num',
          prompt: '<strong>Ato II — Compensação esperada (Winter).</strong><br>Calcule a PaCO₂ esperada pela compensação respiratória.',
          grimoire: { title: 'Fórmula de Winter', body: '<code>PaCO₂ esperado = 1,5 × HCO₃⁻ + 8 (±2)</code><br>Aplica-se à <em>acidose metabólica</em>.' },
          unit: 'mmHg',
          target: winterExpected,
          tolerance: 2,
          explainCorrect: `PaCO₂ esperada = 1,5 × ${HCO3} + 8 = <strong>${_c(winterExpected)} mmHg (±2)</strong>. O valor real (${PaCO2}) está na faixa → compensação adequada, sem componente respiratório.`,
          explainWrong: `1,5 × ${HCO3} = ${_c(_r1(1.5*HCO3))}; + 8 = ${_c(winterExpected)}. Tolerância ±2.`
        },
        {
          kind: 'num',
          prompt: `<strong>Ato III — Ânion gap.</strong><br>Calcule o AG sérico (albumina = ${_c(alb)} g/dL).`,
          grimoire: { title: 'Ânion gap', body: '<code>AG = Na⁺ − (Cl⁻ + HCO₃⁻)</code><br>Normal 8–12. AG normal numa acidose aponta para perda de HCO₃⁻ ou falha renal de excretar H⁺ (acidose hiperclorêmica).' },
          unit: 'mEq/L',
          target: AG,
          tolerance: 1,
          explainCorrect: `AG = ${Na} − (${Cl} + ${HCO3}) = <strong>${AG} mEq/L</strong> (normal). Com Cl⁻ ${Cl} elevado, trata-se de <strong>acidose metabólica hiperclorêmica (AG normal)</strong> — aqui por perda intestinal de HCO₃⁻.`,
          explainWrong: `AG = Na − (Cl + HCO₃) = ${Na} − (${Cl} + ${HCO3}) = ${AG}. É normal → hiperclorêmica.`
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione <em>todas</em> as causas que também produzem este padrão (acidose metabólica com AG normal / hiperclorêmica). Não selecione causas de outro padrão.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('diarreia', 'Diarreia', 'Perda fecal volumosa', 'HCO₃⁻ baixo, Cl⁻ alto, AG normal, K⁺ baixo', true, 'Fluido intestinal rico em HCO₃⁻ → sua perda baixa o HCO₃⁻ plasmático → Cl⁻ sobe para eletroneutralidade → acidose hiperclorêmica.', 'Causa extrarrenal mais comum de NAGMA; o UAG costuma ser negativo.'),
            _makeCard('atr1', 'ATR tipo 1 (distal)', 'Nefrocalcinose, litíase', 'pH urinário > 5,5, K⁺ baixo, AG normal', true, 'Falha da célula alfa-intercalada em secretar H⁺ no coletor → ácido se acumula → HCO₃⁻ cai, Cl⁻ alto.', 'NAGMA renal com hipocalemia e incapacidade de acidificar a urina.'),
            _makeCard('atr2', 'ATR tipo 2 (proximal)', 'Síndrome de Fanconi', 'Bicarbonatúria, glicosúria, fosfatúria', true, 'O túbulo proximal não reabsorve o HCO₃⁻ filtrado → ele se perde na urina até o plasma atingir um limiar mais baixo.', 'NAGMA proximal; pode vir com glicosúria/fosfatúria (Fanconi).'),
            _makeCard('atr4', 'ATR tipo 4', 'Diabético, IECA/BRA', 'K⁺ alto, AG normal', true, 'Hipoaldosteronismo → secreção distal de H⁺ ↓ + amoniagênese ↓ → acidose hiperclorêmica com hipercalemia.', 'Perfil típico da ATR tipo 4; comum em diabético com DRC.'),
            _makeCard('salina', 'Excesso de SF 0,9%', 'Reanimação volumosa com salina', 'Cl⁻ alto, HCO₃⁻ baixo, AG normal', true, 'Grande carga de Cl⁻ → reduz a diferença de íons fortes (SID) → HCO₃⁻ ↓ → acidose hiperclorêmica.', 'NAGMA iatrogênica; prefira cristaloide balanceado em grandes volumes.'),
            _makeCard('acetazolamida', 'Acetazolamida', 'Inibidor da anidrase carbônica', 'Bicarbonatúria, AG normal', true, 'Inibe a reabsorção proximal de HCO₃⁻ (efeito tipo ATR-2) → bicarbonatúria → acidose com AG normal.', 'Causa medicamentosa de NAGMA por perda renal de HCO₃⁻.'),
            _makeCard('dka_vance', 'Cetoacidose diabética', 'Hiperglicemia, Kussmaul', 'Cetonas, AG elevado', false, 'Cetogênese → β-hidroxibutirato (ânion não medido) → AG ↑.', 'É armadilha: dá AG ALTO, não acidose hiperclorêmica.'),
            _makeCard('lactato_vance', 'Acidose lática', 'Choque, má perfusão', 'Lactato alto, AG elevado', false, 'Lactato é um ânion não medido → AG ↑.', 'É armadilha: AG alto, não AG normal.'),
            _makeCard('vomitos_vance', 'Vômitos', 'Perda de conteúdo gástrico', 'HCO₃⁻ alto, hipocloremia', false, 'Perda de HCl → H⁺ e Cl⁻ ↓ → alcalose metabólica.', 'É armadilha: gera alcalose, direção oposta a este caso.')
          ],
          grimoire: { title: 'O padrão: acidose com AG normal (hiperclorêmica)', body: 'Diferenciar perda GI de HCO₃⁻, perda renal de bicarbonato (ATR proximal/acetazolamida) e redução da excreção de NH₄⁺. <code>UAG = Na⁺ + K⁺ − Cl⁻ urinários</code>: negativo pode refletir excreção de NH₄Cl preservada, inclusive na ATR proximal. Não classifica sozinho toda causa renal versus GI; bicarbonatúria e outros ânions limitam sua interpretação.' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial?',
          grimoire: { title: 'Conduta na acidose hiperclorêmica por perda GI', body: 'Repor volume e corrigir o potássio; tratar a causa (diarreia). Alcalinizar só se acidose grave/refratária. Em grandes volumes, preferir cristaloide balanceado a SF 0,9% para não agravar a hipercloremia.' },
          options: [
            { label: 'Reposição volêmica + correção de K⁺; tratar a diarreia', correct: true },
            { label: 'Bolus imediato de bicarbonato 8,4% IV', correct: false },
            { label: 'Grande volume de SF 0,9%', correct: false },
            { label: 'Restrição hídrica', correct: false }
          ],
          explainCorrect: `Acidose hiperclorêmica por diarreia com depleção de volume e K⁺ ${K} → <strong>repor volume e potássio</strong> e tratar a diarreia. A acidose corrige com a recuperação. Em grandes volumes, cristaloide balanceado evita piorar a hipercloremia.`,
          explainWrong: {
            'Bolus imediato de bicarbonato 8,4% IV': 'Reservado para acidose grave/refratária; a maioria corrige com volume e tratamento da causa.',
            'Grande volume de SF 0,9%': 'A carga de Cl⁻ pioraria a acidose hiperclorêmica — prefira solução balanceada.',
            'Restrição hídrica': 'O paciente está hipovolêmico pela diarreia; restringir volume agrava o quadro.'
          }
        }
      ],
      summary: `<strong>Acidose metabólica hiperclorêmica (AG ${AG} normal)</strong> por perda intestinal de HCO₃⁻ (diarreia), com compensação respiratória adequada (Winter ${_c(winterExpected)}, real ${PaCO2}). Conduta: volume + K⁺ + tratar a causa; evitar SF 0,9% em excesso.`
    };
  }

  function _buildKael(){
    // Acidose respiratória aguda por hipoventilação (sedação)
    const PaCO2 = _rand(55, 72);
    const Na = _rand(137, 143);
    const expHCO3 = _r1(24 + 1 * ((PaCO2 - 40) / 10));   // sobe ~1 por 10 de PaCO₂ (aguda)
    const HCO3 = Math.round(expHCO3 + (Math.random() * 2 - 1));
    const AG = _rand(9, 12);
    const Cl = Na - AG - HCO3;
    const K = _r1(3.8 + Math.random() * 0.8);
    const alb = _r1(3.8 + Math.random() * 0.4);
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    _dbg('Kael rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, expHCO3 });

    return {
      narrative: 'O general <strong>Kael</strong> recebeu uma poção sedativa potente para a dor após a batalha. Tornou-se progressivamente sonolento, com respiração lenta e superficial.',
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o distúrbio primário?',
          options: [
            { label: 'Acidose respiratória', correct: true },
            { label: 'Acidose metabólica', correct: false },
            { label: 'Alcalose respiratória', correct: false },
            { label: 'Alcalose metabólica', correct: false }
          ],
          explainCorrect: `pH ${_c(pH)} → <strong>acidemia</strong> (< 7,35). A PaCO₂ ${PaCO2} mmHg (alta) acompanha a acidemia → o processo primário é <strong>respiratório</strong> (hipoventilação). O HCO₃⁻ ${HCO3} pouco elevado é resposta tampão precoce.`,
          explainWrong: {
            'Acidose metabólica': `O HCO₃⁻ ${HCO3} deve ser integrado à compensação. Neste quadro de sedação, PaCO₂ ${PaCO2} elevada indica retenção respiratória de CO₂; não classifique acidose metabólica apenas pelo pH.`,
            'Alcalose respiratória': `Alcalose respiratória decorre de queda primária da PaCO₂. Aqui a medida ${PaCO2} está elevada no contexto de hipoventilação.`,
            'Alcalose metabólica': `O bicarbonato pode subir como resposta à hipercapnia. Compare HCO₃⁻ ${HCO3} à compensação esperada; sua elevação isolada não comprova alcalose metabólica.`,
          }
        },
        {
          kind: 'mc',
          prompt: '<strong>Ato II — Aguda ou crônica?</strong><br>Diante de uma sedação que começou há poucas horas, esta acidose respiratória é aguda ou crônica?',
          grimoire: { title: 'Aguda vs crônica', body: 'Na <strong>aguda</strong> o HCO₃⁻ sobe ~1 mEq/L por +10 mmHg de PaCO₂ (tampão celular imediato). Na <strong>crônica</strong> (dias) sobe ~3,5–4 por +10, pela retenção renal de HCO₃⁻.' },
          options: [
            { label: 'Aguda', correct: true },
            { label: 'Crônica', correct: false },
            { label: 'Crônica agudizada', correct: false },
            { label: 'Impossível dizer', correct: false }
          ],
          explainCorrect: `A sedação iniciou há poucas horas → <strong>aguda</strong>. Espera-se elevação modesta do HCO₃⁻ (~1 por 10 de PaCO₂), sem tempo para a compensação renal plena.`,
          explainWrong: {
            'Crônica': 'Crônica exigiria dias de hipercapnia e HCO₃⁻ bem mais alto (~3,5–4 por 10).',
            'Crônica agudizada': 'Não há hipercapnia crônica de base na história — é um evento agudo (sedação).',
            'Impossível dizer': 'A história (sedação recente) e o HCO₃⁻ pouco elevado definem como aguda.'
          }
        },
        {
          kind: 'num',
          prompt: '<strong>Ato III — HCO₃⁻ esperado (aguda).</strong><br>Calcule o HCO₃⁻ esperado para esta acidose respiratória aguda.',
          grimoire: { title: 'Compensação — acidose respiratória aguda', body: '<code>HCO₃⁻ esperado = 24 + 1 × (PaCO₂ − 40)/10</code><br>Crônica: usar ~3,5–4 no lugar do 1.' },
          unit: 'mEq/L',
          target: expHCO3,
          tolerance: 2,
          explainCorrect: `HCO₃⁻ esperado = 24 + 1 × (${PaCO2} − 40)/10 = <strong>${_c(expHCO3)} mEq/L</strong>. O valor real (${HCO3}) bate → acidose respiratória aguda isolada.`,
          explainWrong: `24 + (${PaCO2} − 40)/10 = ${_c(expHCO3)}. Tolerância ±2.`
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione <em>todas</em> as causas que também produzem este padrão (acidose respiratória). Não selecione causas de outro padrão.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('opioides', 'Opioides', 'Sonolência, miose, FR baixa', 'PaCO₂ alto', true, 'Deprimem o centro respiratório bulbar → volume-minuto ↓ → CO₂ retido → acidose respiratória.', 'Se o agente for opioide, naloxona pode reverter sua ação; suporte de via aérea e ventilação é prioritário.'),
            _makeCard('benzo', 'Benzodiazepínicos / sedativos', 'Rebaixamento, hipoventilação', 'PaCO₂ alto', true, 'Reduzem o drive ventilatório central → hipoventilação alveolar → retenção de CO₂.', 'Sedativos somam-se aos opioides na depressão respiratória.'),
            _makeCard('dpoc_exac', 'DPOC exacerbado com fadiga', 'Dispneia, uso de musculatura acessória', 'PaCO₂ alto, HCO₃⁻ alto (crônico)', true, 'Obstrução ↑ trabalho respiratório + fadiga muscular → ventilação alveolar ↓ → CO₂ ↑.', 'Quando a musculatura fadiga, a PaCO₂ sobe — sinal de gravidade.'),
            _makeCard('oh', 'Obesidade-hipoventilação', 'Obesidade, sonolência diurna', 'PaCO₂ alto, HCO₃⁻ alto', true, 'Carga mecânica torácica + drive reduzido → ventilação ↓ → retenção de CO₂ (sobretudo no sono).', 'Hipoventilação crônica; pode agudizar com sedativos.'),
            _makeCard('neuromuscular', 'Doença neuromuscular', 'Fraqueza, tosse fraca', 'PaCO₂ alto, capacidade vital baixa', true, 'Falência da bomba ventilatória (diafragma/músculos) → ventilação alveolar ↓ → hipercapnia.', 'Guillain-Barré, miastenia, ELA — a bomba falha e o CO₂ sobe.'),
            _makeCard('asma_grave', 'Asma grave com fadiga', 'Tórax silencioso, exaustão', 'PaCO₂ "normalizando" e subindo', true, 'Inicialmente hipocapnia; ao fadigar, a PaCO₂ normaliza e depois sobe → acidose respiratória.', 'PaCO₂ subindo na crise asmática indica exaustão iminente.'),
            _makeCard('tep_kael', 'TEP leve', 'Dispneia, dor pleurítica', 'Hipoxemia, PaCO₂ baixo', false, 'Hiperventilação → CO₂ eliminado → alcalose respiratória.', 'É armadilha: causa alcalose respiratória, direção oposta.'),
            _makeCard('sepse_kael', 'Sepse inicial', 'Febre, taquipneia', 'PaCO₂ baixo', false, 'Estímulo do centro respiratório → alcalose respiratória precoce.', 'É armadilha: alcalose respiratória, não acidose.'),
            _makeCard('diarreia_kael', 'Diarreia', 'Perda fecal volumosa', 'HCO₃⁻ baixo, Cl⁻ alto, AG normal', false, 'Perda fecal de HCO₃⁻ → acidose metabólica hiperclorêmica.', 'É armadilha: distúrbio metabólico, não respiratório.')
          ],
          grimoire: { title: 'O padrão: acidose respiratória', body: 'A PaCO₂ sobe quando a ventilação alveolar cai → H₂CO₃ ↑ → acidemia. Localize a falha do fole: <strong>drive</strong> (opioide, sedativo), <strong>bomba</strong> (neuromuscular, fadiga) ou <strong>carga/obstrução</strong> (DPOC, asma grave, obesidade).' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial?',
          grimoire: { title: 'Acidose respiratória aguda por sedação', body: 'A prioridade é restaurar a ventilação: estímulo, suporte de via aérea/ventilação e, se for opioide, antagonista (naloxona). Bicarbonato NÃO trata acidose respiratória — pode piorar (gera mais CO₂).' },
          options: [
            { label: 'Suporte ventilatório e reverter a sedação (ex.: naloxona se opioide)', correct: true },
            { label: 'Infundir bicarbonato de sódio IV', correct: false },
            { label: 'Acetazolamida para baixar o HCO₃⁻', correct: false },
            { label: 'Observação sem intervenção', correct: false }
          ],
          explainCorrect: `A causa é <strong>hipoventilação por sedação</strong> → restaurar a ventilação (estímulo, suporte/ventilação; naloxona se opioide). A acidose respiratória corrige eliminando CO₂, não com álcali.`,
          explainWrong: {
            'Infundir bicarbonato de sódio IV': 'Bicarbonato em acidose respiratória gera mais CO₂ e, sem ventilação adequada, piora a acidemia.',
            'Acetazolamida para baixar o HCO₃⁻': 'O HCO₃⁻ alto é compensação apropriada; reduzi-lo agravaria a acidemia.',
            'Observação sem intervenção': 'Hipoventilação progressiva por sedação pode evoluir para parada — exige ação.'
          }
        }
      ],
      summary: `<strong>Acidose respiratória aguda</strong> por hipoventilação induzida por sedação (PaCO₂ ${PaCO2}). HCO₃⁻ ${HCO3} ≈ esperado ${_c(expHCO3)} → aguda isolada. Conduta: restaurar a ventilação (naloxona se opioide); não há indicação de bicarbonato para acidose respiratória isolada.`
    };
  }

  function _buildVorgath(){
    // Acidose metabólica com AG alto + gap osmolar (etilenoglicol) — caso expert
    const HCO3 = _rand(6, 12);
    const Na = _rand(138, 144);
    const AG = _rand(22, 30);
    const Cl = Na - AG - HCO3;
    const alb = _r1(3.8 + Math.random() * 0.4);
    const K = _r1(3.8 + Math.random() * 1.0);
    const winterExpected = _r1(1.5 * HCO3 + 8);
    const PaCO2 = Math.round(winterExpected + (Math.random() * 4 - 2));
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    // Gap osmolar
    const glic = _rand(80, 110);
    const bun = _rand(10, 18);
    const osmCalc = Math.round(2 * Na + glic / 18 + bun / 2.8);
    const osmGap = _rand(22, 40);                          // elevado (normal < 10)
    const osmMed = osmCalc + osmGap;
    _dbg('Vorgath rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, AG, winterExpected, glic, bun, osmCalc, osmMed, osmGap });

    return {
      narrative: 'O alquimista <strong>Vorgath</strong> bebeu uma solução cristalina esverdeada acreditando ser um elixir raro. Horas depois, evolui com náuseas, fala arrastada, confusão e dor lombar.',
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o distúrbio primário?',
          options: [
            { label: 'Acidose metabólica', correct: true },
            { label: 'Acidose respiratória', correct: false },
            { label: 'Alcalose metabólica', correct: false },
            { label: 'Alcalose respiratória', correct: false }
          ],
          explainCorrect: `pH ${_c(pH)} → <strong>acidemia</strong> grave. HCO₃⁻ ${HCO3} mEq/L (muito baixo) acompanha a acidemia → distúrbio <strong>metabólico</strong>. PaCO₂ ${PaCO2} mmHg baixa é compensação respiratória.`,
          explainWrong: {
            'Acidose respiratória': `A acidose respiratória decorre de elevação primária da PaCO₂. Aqui a PaCO₂ ${PaCO2} está baixa; relacioná-la ao HCO₃⁻ ${HCO3} e à compensação esperada.`,
            'Alcalose metabólica': `Alcalose metabólica é um processo de elevação primária do bicarbonato. O HCO₃⁻ ${HCO3} está reduzido neste quadro; o pH isolado não define nem exclui processos associados.`,
            'Alcalose respiratória': `PaCO₂ baixa também ocorre como compensação de acidose metabólica. Integre HCO₃⁻ ${HCO3}, história e resposta esperada antes de inferir processo respiratório adicional; não use apenas o pH.`,
          }
        },
        {
          kind: 'num',
          prompt: '<strong>Ato II — Compensação (Winter).</strong><br>Calcule a PaCO₂ esperada.',
          grimoire: { title: 'Fórmula de Winter', body: '<code>PaCO₂ esperado = 1,5 × HCO₃⁻ + 8 (±2)</code>' },
          unit: 'mmHg',
          target: winterExpected,
          tolerance: 2,
          explainCorrect: `PaCO₂ esperada = 1,5 × ${HCO3} + 8 = <strong>${_c(winterExpected)} mmHg (±2)</strong>; real ${PaCO2} → compensação adequada.`,
          explainWrong: `1,5 × ${HCO3} + 8 = ${_c(winterExpected)}. Tolerância ±2.`
        },
        {
          kind: 'num',
          prompt: `<strong>Ato III — Gap osmolar.</strong><br>Na⁺ ${Na}, glicose ${glic} mg/dL, BUN ${bun} mg/dL. Osmolaridade <em>medida</em> = <strong>${osmMed} mOsm/kg</strong>. Calcule o <strong>gap osmolar</strong>.`,
          grimoire: { title: 'Gap osmolar', body: '<code>Osm calculada = 2 × Na⁺ + glicose/18 + BUN/2,8</code><br><code>Gap osmolar = Osm medida − Osm calculada</code><br>Normal &lt; 10. Elevado sugere soluto osmótico não medido (álcoois tóxicos). Lembre: ureia (mg/dL) ÷ 2,14 = BUN.' },
          unit: 'mOsm/kg',
          target: osmGap,
          tolerance: 5,
          explainCorrect: `Osm calculada = 2 × ${Na} + ${glic}/18 + ${bun}/2,8 ≈ <strong>${osmCalc}</strong>. Gap = ${osmMed} − ${osmCalc} = <strong>${osmGap} mOsm/kg</strong> (elevado, normal < 10). AG alto + gap osmolar elevado aponta <strong>álcool tóxico</strong>.`,
          explainWrong: `Osm calc = 2×${Na} + ${glic}/18 + ${bun}/2,8 ≈ ${osmCalc}. Gap = ${osmMed} − ${osmCalc} = ${osmGap}.`
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione <em>todas</em> as causas compatíveis com <strong>acidose AG alto + gap osmolar elevado</strong>. Cuidado com as armadilhas clássicas.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('etilenoglicol', 'Etilenoglicol', 'Anticongelante, confusão, dor lombar', 'AG alto, gap osmolar, IRA, cristais de oxalato', true, 'Álcool-desidrogenase → glicolato/oxalato (AG ↑); a molécula-mãe não medida eleva o gap osmolar; oxalato precipita → IRA.', 'Tríade clássica AG alto + gap osmolar + IRA. Fomepizol; HD se grave.'),
            _makeCard('metanol', 'Metanol', 'Alteração visual, confusão', 'AG alto, gap osmolar', true, 'Convertido a formato (AG ↑ e toxicidade retiniana); o metanol não medido eleva o gap osmolar.', 'AG alto + gap osmolar + alteração visual. Fomepizol + HD.'),
            _makeCard('propilenoglicol', 'Propilenoglicol', 'Infusão IV prolongada (ex.: lorazepam)', 'AG alto, gap osmolar, lactato', true, 'Metabolizado a lactato (AG ↑) e, sendo álcool, eleva o gap osmolar enquanto se acumula.', 'Toxicidade hospitalar por infusões prolongadas; AG alto com gap osmolar.'),
            _makeCard('dietilenoglicol', 'Dietilenoglicol', 'Contaminante de xaropes/solventes', 'AG alto, gap osmolar, IRA', true, 'Álcool-desidrogenase → ácidos (AG ↑) e, como álcool, eleva o gap osmolar; causa IRA e neurotoxicidade.', 'Mesma via dos álcoois tóxicos: AG alto + gap osmolar + IRA.'),
            _makeCard('isopropanol', 'Isopropanol (álcool isopropílico)', 'Ebriedade, hálito de acetona', 'Gap osmolar alto, cetose, SEM acidose', false, 'Oxidado a acetona → grande gap osmolar e cetonemia, mas NÃO produz ácidos fixos.', 'É armadilha: gap osmolar SEM acidose com AG alto (gera acetona, não ácido).'),
            _makeCard('salicilato_v', 'Salicilato', 'Zumbido, taquipneia, febre', 'AG alto, PaCO₂ baixo, gap osmolar normal', false, 'Acúmulo de ácidos orgânicos e estímulo respiratório podem produzir acidose AG alto com alcalose respiratória. Nesta carta, o gap osmolar foi informado como normal.', 'Não satisfaz a combinação pedida: nesta carta, o gap osmolar é normal.'),
            _makeCard('metformina_v', 'Metformina (acidose lática)', 'IRA, choque', 'Lactato muito alto, AG alto, gap osmolar normal', false, 'Prejudica o metabolismo energético e favorece acúmulo de lactato (AG ↑). Nesta carta, o gap osmolar foi informado como normal.', 'Não satisfaz a combinação pedida: lactato alto com gap osmolar normal nesta carta.'),
            _makeCard('vomitos_v', 'Vômitos', 'Perda de conteúdo gástrico', 'HCO₃⁻ alto, hipocloremia', false, 'Perda de HCl → HCO₃⁻ ↑ → alcalose metabólica.', 'É armadilha: alcalose metabólica, padrão oposto.')
          ],
          grimoire: { title: 'O padrão: AG alto + gap osmolar — separando os álcoois', body: 'Álcoois tóxicos (etileno/metanol/propileno/dietilenoglicol) dão <strong>AG alto + gap osmolar</strong>. <strong>Isopropanol</strong> dá gap osmolar SEM acidose. Salicilato e metformina, <strong>nestas cartas</strong>, têm gap osmolar informado como normal. Dosar uma substância em exame específico não a inclui automaticamente na fórmula da osmolaridade calculada. O gap osmolar cai à medida que o álcool vira ácido — gap normal não exclui ingestão tardia.' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial?',
          grimoire: { title: 'Tratamento dos álcoois tóxicos', body: 'Bloquear a álcool-desidrogenase com <strong>fomepizol</strong> (ou etanol) impede a formação dos metabólitos tóxicos. <strong>Hemodiálise</strong> remove a toxina e corrige a acidose — indicada em acidose grave, lesão de órgão-alvo (visual/renal) ou níveis altos.' },
          options: [
            { label: 'Fomepizol (bloquear álcool-desidrogenase) + hemodiálise se critérios', correct: true },
            { label: 'Apenas hidratação e observação', correct: false },
            { label: 'Bicarbonato isolado, sem antídoto', correct: false },
            { label: 'Antiemético e alta', correct: false }
          ],
          explainCorrect: `AG alto e gap osmolar elevado após ingestão suspeita sustentam forte suspeita de álcool tóxico, com etilenoglicol entre as hipóteses. Acionar toxicologia, iniciar bloqueio da álcool-desidrogenase conforme avaliação e investigar exposição, função renal e gravidade. Hemodiálise depende de critérios; dor lombar ou BUN isolado não documentam LRA nem tornam a diálise automática.`,
          explainWrong: {
            'Apenas hidratação e observação': 'A toxina continua sendo convertida em ácidos — atrasar o antídoto permite lesão renal/visual.',
            'Bicarbonato isolado, sem antídoto': 'Bicarbonato é adjuvante; sem bloquear a álcool-desidrogenase a produção de ácido continua.',
            'Antiemético e alta': 'Conduta perigosa: ignora uma intoxicação potencialmente fatal.'
          }
        }
      ],
      summary: `<strong>Acidose metabólica com AG alto (${AG}) e gap osmolar elevado (${osmGap})</strong>: forte suspeita de álcool tóxico, compatível com etilenoglicol no contexto. Bloquear metabolismo tóxico conforme avaliação, investigar exposição e função renal; HD conforme critérios. Isopropanol isolado tipicamente produz cetose/gap osmolar sem este padrão de acidose.`
    };
  }

  function _buildSelene(){
    // Cetoacidose diabética (acidose metabólica com AG alto, cetose)
    const HCO3 = _rand(6, 14);
    const AG   = _rand(20, 28);
    const Na   = _rand(130, 138);
    const Cl   = Na - AG - HCO3;
    const alb  = _r1(3.8 + Math.random() * 0.4);
    const K    = _r1(4.6 + Math.random() * 1.0);   // déficit total, sérico normal/alto antes do tratamento
    const glic = _rand(380, 620);
    const winterExpected = _r1(1.5 * HCO3 + 8);
    const PaCO2 = Math.round(winterExpected + (Math.random() * 4 - 2));
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    _dbg('Selene rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, winterExpected, AG, glic });

    return {
      narrative: `A jovem maga <strong>Selene</strong> chega com poliúria intensa, perda de peso, dor abdominal e respiração profunda e ritmada (Kussmaul). Hálito cetônico. O β-hidroxibutirato laboratorial é <strong>6,2 mmol/L</strong>. A glicemia capilar marca <strong>${glic} mg/dL</strong>.`,
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o distúrbio primário?',
          options: [
            { label: 'Acidose metabólica', correct: true },
            { label: 'Acidose respiratória', correct: false },
            { label: 'Alcalose metabólica', correct: false },
            { label: 'Alcalose respiratória', correct: false }
          ],
          explainCorrect: `pH ${_c(pH)} → <strong>acidemia</strong>. HCO₃⁻ ${HCO3} mEq/L (baixo) acompanha a acidemia → distúrbio <strong>metabólico</strong>. A PaCO₂ ${PaCO2} baixa é a respiração de Kussmaul (compensação), não a causa.`,
          explainWrong: {
            'Acidose respiratória': `A acidose respiratória decorre de elevação primária da PaCO₂. Aqui a PaCO₂ ${PaCO2} está baixa; relacioná-la ao HCO₃⁻ ${HCO3} e à compensação esperada.`,
            'Alcalose metabólica': `Alcalose metabólica é um processo de elevação primária do bicarbonato. O HCO₃⁻ ${HCO3} está reduzido neste quadro; o pH isolado não define nem exclui processos associados.`,
            'Alcalose respiratória': `PaCO₂ baixa também ocorre como compensação de acidose metabólica. Integre HCO₃⁻ ${HCO3}, história e resposta esperada antes de inferir processo respiratório adicional; não use apenas o pH.`,
          }
        },
        {
          kind: 'num',
          prompt: '<strong>Ato II — Compensação esperada (Winter).</strong><br>Calcule a PaCO₂ esperada pela compensação respiratória.',
          grimoire: { title: 'Fórmula de Winter', body: '<code>PaCO₂ esperado = 1,5 × HCO₃⁻ + 8 (±2)</code>' },
          unit: 'mmHg',
          target: winterExpected,
          tolerance: 2,
          explainCorrect: `PaCO₂ esperada = 1,5 × ${HCO3} + 8 = <strong>${_c(winterExpected)} mmHg (±2)</strong>; real ${PaCO2} → compensação adequada (Kussmaul).`,
          explainWrong: `1,5 × ${HCO3} + 8 = ${_c(winterExpected)}. Tolerância ±2.`
        },
        {
          kind: 'num',
          prompt: `<strong>Ato III — Ânion gap.</strong><br>Calcule o AG sérico (albumina = ${_c(alb)} g/dL).`,
          grimoire: { title: 'Ânion gap', body: '<code>AG = Na⁺ − (Cl⁻ + HCO₃⁻)</code><br>Normal 8–12. Na DKA, os cetoácidos (β-hidroxibutirato) são os ânions não medidos que elevam o AG.' },
          unit: 'mEq/L',
          target: AG,
          tolerance: 1,
          explainCorrect: `AG = ${Na} − (${Cl} + ${HCO3}) = <strong>${AG} mEq/L</strong> (alto). Com hiperglicemia + cetonemia, é <strong>cetoacidose diabética</strong> — o β-hidroxibutirato consome HCO₃⁻ e eleva o AG.`,
          explainWrong: `AG = Na − (Cl + HCO₃) = ${Na} − (${Cl} + ${HCO3}) = ${AG}.`
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione <em>todas</em> as causas que também produzem este padrão (acidose metabólica com ânion gap alto). Não selecione causas de outro padrão.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('dka_s', 'Cetoacidose diabética', 'Poliúria, dor abdominal, Kussmaul', 'Hiperglicemia, cetonemia, AG alto', true, 'Insulina ↓ + glucagon ↑ → lipólise → β-hidroxibutirato/acetoacetato → consomem HCO₃⁻ → AG ↑.', 'É exatamente este caso; investigar o gatilho (infecção, omissão de insulina).'),
            _makeCard('euglycemic_s', 'Cetoacidose euglicêmica (iSGLT2)', 'Diabético em iSGLT2, jejum/infecção', 'Cetonemia com glicose normal ou pouco alta', true, 'A glicosúria do iSGLT2 reduz a glicemia aparente; insulina efetiva ↓ + glucagon ↑ → cetogênese → AG ↑.', 'Acidose grave sem hiperglicemia marcada — a glicemia normal engana.'),
            _makeCard('alcoholic_s', 'Cetoacidose alcoólica', 'Etilismo + jejum, vômitos', 'Glicose baixa/normal, cetose, AG alto', true, 'Álcool + jejum → NADH ↑ e glicogênio esgotado → β-hidroxibutirato ↑ → AG ↑.', 'AG alto com glicemia normal/baixa; responde a soro glicosado + tiamina.'),
            _makeCard('starvation_s', 'Cetoacidose de jejum', 'Inanição prolongada', 'Cetose leve, HCO₃⁻ pouco reduzido', true, 'O jejum prolongado mobiliza ácidos graxos → cetogênese hepática → leve acúmulo de cetoácidos.', 'Costuma ser leve (HCO₃⁻ raramente < 18); ainda assim entra no padrão de AG alto.'),
            _makeCard('lactate_s', 'Sepse / choque (lactato)', 'Febre, hipotensão, má perfusão', 'Lactato alto, AG alto', true, 'Hipoperfusão/disfunção mitocondrial → lactato ↑ → consome HCO₃⁻ → AG ↑.', 'Pode coexistir com a DKA (sepse é gatilho clássico de descompensação).'),
            _makeCard('uremia_s', 'Uremia / DRC avançada', 'DRC avançada, sintomas urêmicos', 'TFG muito baixa, fosfato alto, AG alto', true, 'Menor excreção de ácidos fixos + retenção de sulfato/fosfato → AG ↑.', 'Causa renal de acidose com AG alto.'),
            _makeCard('diarrhea_s', 'Diarreia', 'Perda fecal volumosa', 'HCO₃⁻ baixo, Cl⁻ alto, AG normal', false, 'Perda fecal de HCO₃⁻ → Cl⁻ sobe para eletroneutralidade → acidose hiperclorêmica.', 'É armadilha: acidose, mas com AG normal.'),
            _makeCard('vomiting_s', 'Vômitos', 'Perda de conteúdo gástrico', 'HCO₃⁻ alto, hipocloremia', false, 'Perda de HCl → HCO₃⁻ ↑ → alcalose metabólica.', 'É armadilha: alcalose, padrão oposto.'),
            _makeCard('rta1_s', 'ATR tipo 1 (distal)', 'Nefrocalcinose, litíase', 'pH urinário > 5,5, K⁺ baixo, AG normal', false, 'Falha distal de secreção de H⁺ → acidose hiperclorêmica.', 'É armadilha: AG normal, não AG alto.')
          ],
          grimoire: { title: 'O padrão: acidose metabólica com AG alto', body: 'Ácidos não medidos se acumulam e consomem HCO₃⁻. O ânion gap separa esse grupo da acidose hiperclorêmica (AG normal). No diabético, pense em cetoácidos — inclusive na forma euglicêmica.' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a conduta inicial?',
          grimoire: { title: 'CAD — consenso internacional 2024', body: 'Cristaloide isotônico e insulina, com monitoramento. Se K⁺ < 3,5 mEq/L, repor antes da insulina até K⁺ > 3,5. Reposição posterior guiada por K⁺, diurese e função renal. Bicarbonato não é rotina; considerar se pH < 7,0.' },
          options: [
            { label: 'Cristaloide isotônico + insulina IV; reposição de K⁺ guiada pelo valor sérico', correct: true },
            { label: 'Insulina subcutânea isolada, sem hidratação', correct: false },
            { label: 'Bolus de bicarbonato 8,4% IV de rotina', correct: false },
            { label: 'Apenas hidratação, sem insulina nem potássio', correct: false }
          ],
          explainCorrect: `Inicie volume e insulina IV. K⁺ ${_c(K)}: ${K < 5 ? 'repor conforme diurese/função renal e monitorar' : 'não repor imediatamente; monitorar e iniciar reposição quando cair abaixo de 5,0'}. O déficit corporal pode existir mesmo com K⁺ sérico alto.`,
          explainWrong: {
            'Insulina subcutânea isolada, sem hidratação': 'A proposta omite hidratação e monitoramento necessários.',
            'Bolus de bicarbonato 8,4% IV de rotina': 'Não é rotina na CAD; considerar em acidemia grave (pH < 7,0).',
            'Apenas hidratação, sem insulina nem potássio': 'A hidratação isolada não interrompe a cetogênese; K⁺ exige acompanhamento.'
          }
        }
      ],
      summary: `<strong>Cetoacidose diabética</strong>: hiperglicemia, cetonemia documentada e acidose. AG ${AG}; Winter ${_c(winterExpected)}, PaCO₂ ${PaCO2}. Tratar com volume, insulina e reposição de K⁺ guiada por monitoramento.`
    };
  }

  function _buildEdrin(){
    // Acidose urêmica da DRC avançada — AG mascarado por hipoalbuminemia (AG corrigido)
    const HCO3 = _rand(14, 19);
    const Na   = _rand(136, 142);
    const measAG = _rand(12, 16);                  // AG medido parece normal/limítrofe
    const Cl   = Na - measAG - HCO3;
    const alb  = _r1(2.4 + Math.random() * 0.7);   // hipoalbuminemia (2,4–3,1)
    const AGcorr = Math.round(measAG + 2.5 * (4 - alb));
    const K    = _r1(4.6 + Math.random() * 1.0);
    const cr   = _r1(4.5 + Math.random() * 3.5);   // creatinina alta (narrativa)
    const winterExpected = _r1(1.5 * HCO3 + 8);
    // Acidose leve: PaCO₂ na faixa do Winter mas sem cair abaixo do esperado
    // (PaCO₂ baixa demais alcalinizaria → deixaria de ser acidemia). Mantém
    // distúrbio simples com compensação adequada e pH < 7,35.
    const PaCO2 = Math.round(winterExpected + Math.random() * 2);
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    _dbg('Edrin rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, measAG, AGcorr, cr, winterExpected });

    return {
      narrative: `O cronista <strong>Edrin</strong>, idoso com doença renal crônica avançada, apresenta inapetência, fadiga e respiração mais profunda. A creatinina está em <strong>${_c(cr)} mg/dL</strong> e a albumina, baixa (<strong>${_c(alb)} g/dL</strong>).`,
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o distúrbio primário?',
          options: [
            { label: 'Acidose metabólica', correct: true },
            { label: 'Acidose respiratória', correct: false },
            { label: 'Alcalose metabólica', correct: false },
            { label: 'Alcalose respiratória', correct: false }
          ],
          explainCorrect: `pH ${_c(pH)} → <strong>acidemia</strong>. HCO₃⁻ ${HCO3} mEq/L (baixo) acompanha a acidemia → distúrbio <strong>metabólico</strong>. PaCO₂ ${PaCO2} baixa é compensação respiratória.`,
          explainWrong: {
            'Acidose respiratória': `A acidose respiratória decorre de elevação primária da PaCO₂. Aqui a PaCO₂ ${PaCO2} está baixa; relacioná-la ao HCO₃⁻ ${HCO3} e à compensação esperada.`,
            'Alcalose metabólica': `Alcalose metabólica é um processo de elevação primária do bicarbonato. O HCO₃⁻ ${HCO3} está reduzido neste quadro; o pH isolado não define nem exclui processos associados.`,
            'Alcalose respiratória': `PaCO₂ baixa também ocorre como compensação de acidose metabólica. Integre HCO₃⁻ ${HCO3}, história e resposta esperada antes de inferir processo respiratório adicional; não use apenas o pH.`,
          }
        },
        {
          kind: 'num',
          prompt: '<strong>Ato II — Compensação esperada (Winter).</strong><br>Calcule a PaCO₂ esperada pela compensação respiratória.',
          grimoire: { title: 'Fórmula de Winter', body: '<code>PaCO₂ esperado = 1,5 × HCO₃⁻ + 8 (±2)</code>' },
          unit: 'mmHg',
          target: winterExpected,
          tolerance: 2,
          explainCorrect: `PaCO₂ esperada = 1,5 × ${HCO3} + 8 = <strong>${_c(winterExpected)} mmHg (±2)</strong>; real ${PaCO2} → compensação adequada.`,
          explainWrong: `1,5 × ${HCO3} + 8 = ${_c(winterExpected)}. Tolerância ±2.`
        },
        {
          kind: 'num',
          prompt: `<strong>Ato III — Ânion gap CORRIGIDO.</strong><br>O AG medido = Na⁺ − (Cl⁻ + HCO₃⁻) = <strong>${measAG}</strong> (sem correção pela albumina). Com albumina baixa (${_c(alb)} g/dL), calcule o <strong>AG corrigido</strong>.`,
          grimoire: { title: 'AG corrigido pela albumina', body: '<code>AG = Na⁺ − (Cl⁻ + HCO₃⁻)</code><br><code>AG corrigido = AG + 2,5 × (4 − albumina)</code><br>Cada 1 g/dL de queda da albumina reduz o AG medido em ~2,5 — por isso a hipoalbuminemia <em>mascara</em> um AG alto.' },
          unit: 'mEq/L',
          target: AGcorr,
          tolerance: 2,
          explainCorrect: `AG corrigido = ${measAG} + 2,5 × (4 − ${_c(alb)}) = <strong>${AGcorr} mEq/L</strong> (alto). A <strong>hipoalbuminemia subestima o AG medido (${measAG})</strong>, e a correção revela uma elevação maior — típico da retenção de sulfato/fosfato na uremia.`,
          explainWrong: `AG corrigido = AG medido + 2,5 × (4 − albumina) = ${measAG} + 2,5 × (4 − ${_c(alb)}) = ${AGcorr}.`
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione <em>todas</em> as causas <em>renais</em> que também produzem acidose metabólica. Não selecione causas de outro padrão.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('ckd_e', 'DRC avançada (acidose urêmica)', 'Uremia, anemia, fadiga', 'TFG muito baixa, fosfato alto', true, 'A queda da TFG reduz a excreção de ácidos fixos e a amoniagênese → retenção de sulfato/fosfato/ácidos orgânicos → AG ↑ (com componente hiperclorêmico em fases iniciais).', 'É o padrão do caso; avaliar persistência e necessidade de álcali individualmente. Acidose grave/refratária pode indicar diálise.'),
            _makeCard('atr4_e', 'ATR tipo 4', 'Diabético, IECA/BRA/espironolactona', 'K⁺ alto, AG normal', true, 'Hipoaldosteronismo → secreção distal de H⁺/K⁺ ↓ + amoniagênese ↓ → acidose hiperclorêmica com hipercalemia.', 'Perfil típico da ATR tipo 4, frequente no diabético com DRC.'),
            _makeCard('atr1_e', 'ATR tipo 1 (distal)', 'Nefrocalcinose, litíase', 'pH urinário > 5,5, K⁺ baixo, AG normal', true, 'Falha da célula alfa-intercalada em secretar H⁺ no coletor → acidose hiperclorêmica.', 'NAGMA renal com hipocalemia e urina que não acidifica.'),
            _makeCard('atr2_e', 'ATR tipo 2 (proximal)', 'Síndrome de Fanconi', 'Bicarbonatúria, glicosúria, fosfatúria', true, 'O túbulo proximal não reabsorve o HCO₃⁻ filtrado → perda urinária de HCO₃⁻ até um novo limiar mais baixo.', 'NAGMA proximal; associada a mieloma, fármacos e doenças tubulares.'),
            _makeCard('hipoaldo_e', 'Hipoaldosteronismo hiporreninêmico', 'Diabético com DRC', 'K⁺ alto, AG normal', true, 'Renina e aldosterona baixas → menos secreção distal de H⁺/K⁺ → acidose hiperclorêmica hipercalêmica.', 'Mecanismo de fundo da ATR tipo 4 no diabético.'),
            _makeCard('ira_e', 'IRA grave (oligúrica)', 'Oligúria aguda', 'Creatinina subindo rápido, K⁺ alto', true, 'A queda abrupta da filtração e da amoniagênese retém ácidos fixos → acidose metabólica.', 'Acidose aguda; pode exigir diálise por critérios (AEIOU).'),
            _makeCard('vomitos_e', 'Vômitos', 'Perda de conteúdo gástrico', 'HCO₃⁻ alto, hipocloremia', false, 'Perda de HCl → HCO₃⁻ ↑ → alcalose metabólica.', 'É armadilha: alcalose, padrão oposto.'),
            _makeCard('hiperaldo_e', 'Hiperaldosteronismo primário', 'Hipertensão resistente', 'K⁺ baixo, HCO₃⁻ alto', false, 'Aldosterona ↑ → secreção distal de H⁺/K⁺ ↑ → alcalose metabólica hipocalêmica.', 'É armadilha: alcalose, não acidose.'),
            _makeCard('tep_e', 'Tromboembolismo pulmonar', 'Dispneia súbita', 'PaCO₂ baixo, hipoxemia', false, 'Hiperventilação → CO₂ eliminado → alcalose respiratória.', 'É armadilha: distúrbio respiratório alcalótico, não acidose metabólica.')
          ],
          grimoire: { title: 'Acidose de origem renal', body: 'O rim elimina ácido e regenera bicarbonato. Falhas geram acidose: <strong>queda de TFG</strong> (uremia, AG alto), <strong>ATR</strong> (1 distal, 2 proximal, 4 hipoaldosteronismo — AG normal) e <strong>IRA</strong>. Diferencie das alcaloses (vômito, hiperaldo) e dos distúrbios respiratórios.' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a conduta inicial?',
          grimoire: { title: 'Acidose da DRC — KDIGO 2024', body: 'Avaliar persistência e repercussões da acidose. Considerar tratamento individualizado, por exemplo com HCO₃⁻ < 18 mEq/L no adulto. Monitorar PA, K⁺ e volume, evitando ultrapassar o limite superior normal do bicarbonato. Não há benefício renal universal comprovado.' },
          options: [
            { label: 'Individualizar álcali oral após avaliar persistência; monitorar PA/K⁺/volume', correct: true },
            { label: 'Bolus de bicarbonato 8,4% IV imediato', correct: false },
            { label: 'Grande volume de SF 0,9%', correct: false },
            { label: 'Apenas observar — acidose crônica nunca precisa de tratamento', correct: false }
          ],
          explainCorrect: `HCO₃⁻ ${HCO3}: avaliar persistência, sintomas e necessidade de álcali oral. A decisão é individualizada, com controle da pressão arterial, potássio e volemia. Não prometer nefroproteção nem impor alvo universal. Avaliar diálise se houver indicação clínica, como acidose refratária.`,
          explainWrong: {
            'Bolus de bicarbonato 8,4% IV imediato': 'O quadro descrito é crônico; um bolus não substitui avaliação e correção gradual.',
            'Grande volume de SF 0,9%': 'Pode acrescentar cloreto e sobrecarga de volume.',
            'Apenas observar — acidose crônica nunca precisa de tratamento': 'A acidose pode exigir intervenção; acompanhamento e decisão individualizada são necessários.'
          }
        }
      ],
      summary: `<strong>Acidose metabólica da DRC</strong>, AG corrigido ${AGcorr} (medido ${measAG}), com compensação esperada. Avaliar persistência e necessidade de álcali oral, monitorando PA, K⁺ e volemia.`
    };
  }

  function _buildLiora(){
    // ATR tipo 1 (distal) — NAGMA hipocalêmica, urina que não acidifica
    const HCO3 = _rand(12, 18);
    const Na   = _rand(137, 142);
    const AG   = _rand(9, 11);                     // normal
    const Cl   = Na - AG - HCO3;                   // alto (hiperclorêmica)
    const alb  = _r1(3.8 + Math.random() * 0.4);
    const K    = _r1(2.8 + Math.random() * 0.6);   // hipocalemia (2,8–3,4)
    const uPH  = _r1(5.8 + Math.random() * 0.7);   // pH urinário alto, inadequado (>5,5)
    const winterExpected = _r1(1.5 * HCO3 + 8);
    const PaCO2 = Math.round(winterExpected + Math.random() * 2); // não alcaliniza (NAGMA leve)
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    _dbg('Liora rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, AG, uPH, winterExpected });

    return {
      narrative: `A sacerdotisa <strong>Liora</strong> tem fraqueza muscular, boca e olhos secos (síndrome seca) e história de cálculos renais. Exames mostram <strong>hipocalemia</strong> e nefrocalcinose. O pH urinário está em <strong>${_c(uPH)}</strong>.`,
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o distúrbio primário?',
          options: [
            { label: 'Acidose metabólica', correct: true },
            { label: 'Acidose respiratória', correct: false },
            { label: 'Alcalose metabólica', correct: false },
            { label: 'Alcalose respiratória', correct: false }
          ],
          explainCorrect: `pH ${_c(pH)} → <strong>acidemia</strong>. HCO₃⁻ ${HCO3} mEq/L (baixo) acompanha → distúrbio <strong>metabólico</strong>. Com Cl⁻ ${Cl} elevado e AG normal, é uma acidose <strong>hiperclorêmica</strong> (AG normal).`,
          explainWrong: {
            'Acidose respiratória': `A acidose respiratória decorre de elevação primária da PaCO₂. Aqui a PaCO₂ ${PaCO2} está baixa; relacioná-la ao HCO₃⁻ ${HCO3} e à compensação esperada.`,
            'Alcalose metabólica': `Alcalose metabólica é um processo de elevação primária do bicarbonato. O HCO₃⁻ ${HCO3} está reduzido neste quadro; o pH isolado não define nem exclui processos associados.`,
            'Alcalose respiratória': `PaCO₂ baixa também ocorre como compensação de acidose metabólica. Integre HCO₃⁻ ${HCO3}, história e resposta esperada antes de inferir processo respiratório adicional; não use apenas o pH.`,
          }
        },
        {
          kind: 'num',
          prompt: '<strong>Ato II — Compensação esperada (Winter).</strong><br>Calcule a PaCO₂ esperada pela compensação respiratória.',
          grimoire: { title: 'Fórmula de Winter', body: '<code>PaCO₂ esperado = 1,5 × HCO₃⁻ + 8 (±2)</code>' },
          unit: 'mmHg',
          target: winterExpected,
          tolerance: 2,
          explainCorrect: `PaCO₂ esperada = 1,5 × ${HCO3} + 8 = <strong>${_c(winterExpected)} mmHg (±2)</strong>; real ${PaCO2} → compensação adequada.`,
          explainWrong: `1,5 × ${HCO3} + 8 = ${_c(winterExpected)}. Tolerância ±2.`
        },
        {
          kind: 'mc',
          prompt: `<strong>Ato III — Dados urinários.</strong><br>Com pH urinário ${_c(uPH)} e as demais pistas, qual interpretação é mais adequada?`,
          grimoire: { title: 'Urina: interpretar o conjunto', body: 'O pH urinário isolado não confirma ATR. Integrar excreção de amônio, potássio, história e mimetizadores. Urina alcalina também pode ocorrer em perdas gastrointestinais; neste caso, síndrome seca, nefrocalcinose e hipocalemia favorecem ATR distal.' },
          options: [
            { label: 'O conjunto sugere ATR distal; o pH urinário isolado não confirma o diagnóstico', correct: true },
            { label: 'Sim — pH urinário alto é a resposta renal normal à acidose', correct: false },
            { label: 'Indica perda gastrointestinal de bicarbonato', correct: false },
            { label: 'Indica acidose respiratória compensada', correct: false }
          ],
          explainCorrect: `O pH urinário ${_c(uPH)} deve ser integrado à síndrome seca, hipocalemia e nefrocalcinose: o conjunto <strong>sugere ATR distal</strong>. Verificar a excreção de amônio e excluir mimetizadores, sem confirmar a causa pelo pH isolado.`,
          explainWrong: {
            'Sim — pH urinário alto é a resposta renal normal à acidose': 'Não é uma regra universal: interpretar pH e excreção de amônio no contexto.',
            'Indica perda gastrointestinal de bicarbonato': 'O pH isolado não separa perda gastrointestinal de ATR. As demais pistas do caso favorecem causa renal.',
            'Indica acidose respiratória compensada': 'O distúrbio é metabólico (HCO₃⁻ baixo), não respiratório.'
          }
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione causas <strong>renais de acidose hiperclorêmica hipocalêmica</strong>. Não selecione causas extrarrenais nem o padrão de hipercalemia.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('atr1_l', 'ATR tipo 1 (distal)', 'Litíase, nefrocalcinose', 'pH urinário > 5,5, K⁺ baixo, AG normal', true, 'Falha da célula alfa-intercalada em secretar H⁺ no coletor → urina não acidifica → acidose hiperclorêmica com hipocalemia.', 'Compatível com o conjunto do caso; investigar causa (Sjögren, autoimune, fármacos) e confirmar conforme avaliação.'),
            _makeCard('sjogren_l', 'Síndrome de Sjögren', 'Olhos/boca secos, autoimune', 'ATR distal, anti-Ro/La', true, 'A infiltração linfocítica tubulointersticial autoimune lesa a célula alfa-intercalada → ATR tipo 1.', 'Causa autoimune clássica de ATR-1 — combina com a síndrome seca da paciente.'),
            _makeCard('anfo_l', 'Anfotericina B', 'Uso de antifúngico', 'ATR distal, K⁺ baixo', true, 'Forma poros na membrana do túbulo distal → vazamento de H⁺ de volta → defeito de acidificação distal (ATR-1).', 'Causa medicamentosa de ATR tipo 1.'),
            _makeCard('atr2_l', 'ATR tipo 2 (proximal)', 'Síndrome de Fanconi', 'Bicarbonatúria, glicosúria', true, 'O túbulo proximal não reabsorve o HCO₃⁻ filtrado → perda urinária de HCO₃⁻ → acidose hiperclorêmica.', 'Outra ATR; diferencia-se por acidificar a urina quando o HCO₃⁻ plasmático cai abaixo do limiar.'),
            _makeCard('diarreia_l', 'Diarreia', 'Perda fecal volumosa', 'AG normal, Cl⁻ alto, perda gastrointestinal', false, 'Perda intestinal de bicarbonato pode causar acidose hiperclorêmica.', 'É extrarrenal; não pertence ao recorte renal pedido. O pH urinário isolado não decide essa distinção.'),
            _makeCard('acetazolamida_l', 'Acetazolamida', 'Inibidor da anidrase carbônica', 'Bicarbonatúria, AG normal', true, 'Inibe a reabsorção proximal de HCO₃⁻ (efeito tipo ATR-2) → bicarbonatúria → NAGMA.', 'NAGMA medicamentosa por perda renal de HCO₃⁻.'),
            _makeCard('dka_l', 'Cetoacidose diabética', 'Hiperglicemia, Kussmaul', 'Cetonas, AG alto', false, 'Cetogênese → β-hidroxibutirato (ânion não medido) → AG ↑.', 'É armadilha: dá AG ALTO, não acidose hiperclorêmica.'),
            _makeCard('vomitos_l', 'Vômitos', 'Perda de conteúdo gástrico', 'HCO₃⁻ alto, hipocloremia', false, 'Perda de HCl → HCO₃⁻ ↑ → alcalose metabólica.', 'É armadilha: alcalose, padrão oposto.'),
            _makeCard('atr4_l', 'ATR tipo 4', 'Diabético, IECA', 'K⁺ ALTO, AG normal', false, 'Hipoaldosteronismo → acidose hiperclorêmica com hipercalemia.', 'É armadilha aqui: a ATR-4 cursa com K⁺ ALTO; esta paciente tem K⁺ BAIXO (ATR-1).')
          ],
          grimoire: { title: 'Acidose hiperclorêmica: dados integrados', body: 'Distinguir perdas renais de extrarrenais integrando história, K⁺ e excreção de amônio. O pH urinário e seus substitutos não são testes isolados infalíveis. ATR1/2 podem ser hipocalêmicas; ATR4 é tipicamente hipercalêmica.' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial?',
          grimoire: { title: 'Tratamento da ATR tipo 1', body: 'Repor <strong>álcali</strong> (citrato/bicarbonato de potássio) — o citrato de potássio corrige a acidose <em>e</em> a hipocalemia e reduz a litíase/nefrocalcinose. Investigar e tratar a causa de base (ex.: Sjögren). Não usar diurético poupador de K⁺ como primeira medida.' },
          options: [
            { label: 'Reposição de álcali com citrato/bicarbonato de POTÁSSIO + investigar causa (ex.: Sjögren)', correct: true },
            { label: 'Bicarbonato de SÓDIO em bolus IV, sem repor potássio', correct: false },
            { label: 'Restrição de potássio na dieta', correct: false },
            { label: 'Espironolactona', correct: false }
          ],
          explainCorrect: `ATR-1 com hipocalemia (K⁺ ${_c(K)}) → <strong>álcali de potássio</strong> (citrato de K⁺): corrige acidose e K⁺ ao mesmo tempo e reduz cálculos. Investigar autoimunidade (Sjögren).`,
          explainWrong: {
            'Bicarbonato de SÓDIO em bolus IV, sem repor potássio': 'Repor só sódio pioraria a hipocalemia (a correção da acidose desloca K⁺ para dentro da célula). Use sal de potássio.',
            'Restrição de potássio na dieta': 'A paciente é HIPOcalêmica — restringir K⁺ é o contrário do necessário.',
            'Espironolactona': 'Não substitui álcali, reposição do déficit de K⁺ e tratamento da causa da ATR distal; requer indicação específica.'
          }
        }
      ],
      summary: `<strong>O conjunto sugere ATR distal</strong>: acidose hiperclorêmica, K⁺ ${_c(K)}, síndrome seca e nefrocalcinose. Integrar pH urinário ${_c(uPH)} com os demais dados, investigar a causa e corrigir os déficits.`
    };
  }

  function _buildBorius(){
    // ATR tipo 4 — NAGMA HIPERcalêmica por hipoaldosteronismo
    const HCO3 = _rand(15, 20);
    const Na   = _rand(137, 142);
    const AG   = _rand(9, 11);                     // normal
    const Cl   = Na - AG - HCO3;                   // alto (hiperclorêmica)
    const alb  = _r1(3.8 + Math.random() * 0.4);
    const K    = _r1(5.6 + Math.random() * 1.0);   // HIPERcalemia (5,6–6,6)
    const winterExpected = _r1(1.5 * HCO3 + 8);
    const PaCO2 = Math.round(winterExpected + Math.random() * 2); // não alcaliniza (NAGMA leve)
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    _dbg('Borius rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, AG, winterExpected });

    return {
      narrative: `O alquimista <strong>Borius</strong>, diabético com doença renal crônica, usa IECA e espironolactona. Chega com fraqueza e a gasometria revela acidose leve com <strong>potássio elevado</strong>.`,
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o distúrbio primário?',
          options: [
            { label: 'Acidose metabólica', correct: true },
            { label: 'Acidose respiratória', correct: false },
            { label: 'Alcalose metabólica', correct: false },
            { label: 'Alcalose respiratória', correct: false }
          ],
          explainCorrect: `pH ${_c(pH)} → <strong>acidemia</strong>. HCO₃⁻ ${HCO3} mEq/L (baixo) → distúrbio <strong>metabólico</strong>. Cl⁻ ${Cl} alto + AG normal → acidose <strong>hiperclorêmica</strong>.`,
          explainWrong: {
            'Acidose respiratória': `A acidose respiratória decorre de elevação primária da PaCO₂. Aqui a PaCO₂ ${PaCO2} está baixa; relacioná-la ao HCO₃⁻ ${HCO3} e à compensação esperada.`,
            'Alcalose metabólica': `Alcalose metabólica é um processo de elevação primária do bicarbonato. O HCO₃⁻ ${HCO3} está reduzido neste quadro; o pH isolado não define nem exclui processos associados.`,
            'Alcalose respiratória': `PaCO₂ baixa também ocorre como compensação de acidose metabólica. Integre HCO₃⁻ ${HCO3}, história e resposta esperada antes de inferir processo respiratório adicional; não use apenas o pH.`,
          }
        },
        {
          kind: 'num',
          prompt: '<strong>Ato II — Compensação esperada (Winter).</strong><br>Calcule a PaCO₂ esperada pela compensação respiratória.',
          grimoire: { title: 'Fórmula de Winter', body: '<code>PaCO₂ esperado = 1,5 × HCO₃⁻ + 8 (±2)</code>' },
          unit: 'mmHg',
          target: winterExpected,
          tolerance: 2,
          explainCorrect: `PaCO₂ esperada = 1,5 × ${HCO3} + 8 = <strong>${_c(winterExpected)} mmHg (±2)</strong>; real ${PaCO2} → compensação adequada.`,
          explainWrong: `1,5 × ${HCO3} + 8 = ${_c(winterExpected)}. Tolerância ±2.`
        },
        {
          kind: 'mc',
          prompt: `<strong>Ato III — A pista do potássio.</strong><br>Trata-se de acidose hiperclorêmica (AG normal) com <strong>K⁺ ${_c(K)} (alto)</strong>. Qual o mecanismo mais provável?`,
          grimoire: { title: 'Acidose com AG normal — o potássio orienta', body: 'Na NAGMA, o K⁺ separa os diagnósticos: <strong>K⁺ baixo</strong> → ATR-1, ATR-2, diarreia. <strong>K⁺ alto</strong> → <strong>ATR tipo 4</strong> (hipoaldosteronismo / resistência à aldosterona).' },
          options: [
            { label: 'Hipoaldosteronismo / resistência à aldosterona — ATR tipo 4', correct: true },
            { label: 'Falha de acidificação distal — ATR tipo 1', correct: false },
            { label: 'Perda gastrointestinal de bicarbonato', correct: false },
            { label: 'Hiperaldosteronismo primário', correct: false }
          ],
          explainCorrect: `Neste contexto, acidose hiperclorêmica com <strong>K⁺ alto</strong> sugere <strong>ATR tipo 4</strong>: o hipoaldosteronismo (ou resistência) reduz a secreção distal de H⁺ e K⁺. No diabético com DRC usando IECA + espironolactona, vários fatores somam-se.`,
          explainWrong: {
            'Falha de acidificação distal — ATR tipo 1': 'A ATR distal clássica costuma ser hipocalêmica. Neste contexto de diabetes/DRC e fármacos, o conjunto favorece ATR tipo 4; K⁺ isolado não confirma o diagnóstico.',
            'Perda gastrointestinal de bicarbonato': 'Perda gastrointestinal pode causar NAGMA e costuma reduzir K⁺, mas não foi descrita. O contexto de diabetes/DRC e medicamentos favorece menor excreção renal de K⁺/ácido; interpretar o conjunto.',
            'Hiperaldosteronismo primário': 'Hiperaldosteronismo causa alcalose metabólica com K⁺ baixo — o oposto.'
          }
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione <em>todas</em> as causas que produzem este padrão (acidose hiperclorêmica com K⁺ alto / ATR-4). Não selecione causas de outro padrão.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('dm_b', 'Diabetes (hipoaldo hiporreninêmico)', 'Diabético com DRC', 'K⁺ alto, AG normal', true, 'A nefropatia diabética reduz a renina → aldosterona baixa → menos secreção distal de H⁺/K⁺ → ATR-4.', 'Causa mais comum de ATR-4; combina com o perfil do paciente.'),
            _makeCard('ieca_b', 'IECA / BRA', 'Uso de enalapril/losartana', 'K⁺ alto, AG normal', true, 'Bloqueiam a formação/ação da angiotensina II → aldosterona ↓ → secreção distal de H⁺/K⁺ ↓.', 'Gatilho medicamentoso frequente; avaliar ajuste/pausa conforme gravidade, preservando benefícios quando o K puder ser controlado.'),
            _makeCard('espiro_b', 'Espironolactona / eplerenona', 'Antagonista mineralocorticoide', 'K⁺ alto, AG normal', true, 'Bloqueiam o receptor de aldosterona no coletor → ENaC/secreção de H⁺ e K⁺ ↓ → acidose hipercalêmica.', 'Bloqueio direto da aldosterona; gatilho a rever conforme a gravidade e a indicação clínica.'),
            _makeCard('amilorida_b', 'Amilorida / trimetoprim', 'Diurético poupador / antibiótico', 'K⁺ alto, AG normal', true, 'Bloqueiam o canal ENaC no coletor → menos reabsorção de Na⁺ e menos secreção de H⁺/K⁺ → ATR-4 funcional.', 'Trimetoprim (em dose alta) age como amilorida — causa subestimada de hipercalemia/acidose.'),
            _makeCard('heparina_b', 'Heparina', 'Anticoagulação prolongada', 'K⁺ alto, aldosterona baixa', true, 'Inibe a síntese de aldosterona na zona glomerulosa adrenal → hipoaldosteronismo → ATR-4.', 'Causa pouco lembrada de hipercalemia com acidose.'),
            _makeCard('aine_b', 'AINEs', 'Uso crônico de anti-inflamatório', 'K⁺ alto, AG normal', true, 'Inibem prostaglandinas → reduzem a renina → aldosterona ↓ → ATR-4.', 'Fármaco comum que precipita ATR-4, sobretudo em DRC/diabético.'),
            _makeCard('atr1_b', 'ATR tipo 1', 'Litíase, nefrocalcinose', 'K⁺ BAIXO, pH urinário > 5,5', false, 'Falha distal de secreção de H⁺ → NAGMA, porém com hipocalemia.', 'É armadilha: a ATR-1 é HIPOcalêmica; aqui o K⁺ está alto.'),
            _makeCard('bartter_b', 'Síndrome de Bartter/Gitelman', 'Normotenso, cãibras', 'K⁺ BAIXO, alcalose', false, 'Defeito tubular tipo diurético → ativa RAAS → alcalose hipocalêmica.', 'É armadilha: alcalose com K⁺ baixo, oposto da ATR-4.'),
            _makeCard('dka_b', 'Cetoacidose diabética', 'Hiperglicemia, Kussmaul', 'Cetonas, AG alto', false, 'Cetogênese → β-hidroxibutirato → AG ↑.', 'É armadilha: o diabético pode ter DKA, mas aquela é AG ALTO, não hiperclorêmica.')
          ],
          grimoire: { title: 'ATR tipo 4 — a acidose hipercalêmica', body: 'Hipoaldosteronismo (diabetes/DRC) ou bloqueio do eixo (IECA/BRA, espironolactona, amilorida, trimetoprim, heparina, AINE) reduzem a secreção distal de H⁺ e K⁺ → acidose hiperclorêmica com K⁺ alto. É o perfil típico da ATR tipo 4; outras causas de hipercalemia e acidose devem ser avaliadas.' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial?',
          grimoire: { title: 'Hipercalemia e provável ATR tipo 4', body: 'Priorizar avaliação e tratamento da hipercalemia. UKKA2026: no hospital, ECG urgente com K⁺ ≥ 6,0; monitorização contínua com K⁺ ≥ 6,5, alterações de ECG ou outros sinais de risco. ECG normal não exclui gravidade. Rever medicamentos, volume e função renal; ajustar/pausar conforme o contexto e reavaliar reintrodução após controle. KDIGO2024 evita retirada indiscriminada de IECA/BRA quando o K pode ser controlado. Considerar álcali individualmente se a acidose persistir; ele não substitui manejo da emergência.' },
          options: [
            { label: 'Avaliar urgência/ECG e tratar K⁺; rever fármacos e acidose', correct: true },
            { label: 'Repor potássio (KCl)', correct: false },
            { label: 'Iniciar espironolactona em dose maior', correct: false },
            { label: 'Restringir álcali (bicarbonato)', correct: false }
          ],
          explainCorrect: `K⁺ ${_c(K)} mEq/L: ${K >= 6.5 ? 'tratamento emergencial, ECG urgente e monitorização contínua.' : K >= 6 ? 'ECG urgente e tratamento orientado pela condição clínica, ECG e evolução do K⁺.' : 'avaliar prontamente sintomas, medicamentos, função renal e necessidade de tratamento.'} ECG normal não exclui risco. Rever espironolactona/IECA e ajustar ou pausar conforme o quadro, reavaliando indicação e reintrodução após controle. Investigar provável ATR tipo 4; considerar álcali individualizado se persistir acidose.`,
          explainWrong: {
            'Repor potássio (KCl)': 'O paciente está HIPERcalêmico — repor K⁺ poderia ser fatal.',
            'Iniciar espironolactona em dose maior': 'A espironolactona é justamente um gatilho da ATR-4 — aumentar piora a hipercalemia.',
            'Restringir álcali (bicarbonato)': 'Faz o oposto do necessário; se houver acidose persistente, repõe-se álcali, não se restringe.'
          }
        }
      ],
      summary: `<strong>Provável ATR tipo 4</strong>: acidose hiperclorêmica (AG ${AG}) com K⁺ ${_c(K)} no contexto de diabetes, DRC e medicamentos que reduzem excreção de K⁺. Priorizar avaliação/ECG e manejo da hipercalemia conforme gravidade; rever fármacos e acidose. Não confundir hipótese contextual com confirmação por K⁺ isolado.`
    };
  }

  function _buildIsolde(){
    // Bartter/Gitelman — alcalose metabólica hipocalêmica NORMOTENSA, com perda renal de sal
    const HCO3 = _rand(30, 40);
    const Na   = _rand(137, 142);
    const AG   = _rand(9, 12);
    const Cl   = Na - AG - HCO3;                   // baixo (hipocloremia)
    const alb  = _r1(3.8 + Math.random() * 0.4);
    const K    = _r1(2.6 + Math.random() * 0.6);   // hipocalemia (2,6–3,2)
    const ClU  = _rand(25, 45);                     // cloreto urinário alto → integrar volume e causas de perda renal
    const compExpected = _r1(0.7 * HCO3 + 21);
    const PaCO2 = Math.round(compExpected + (Math.random() * 4 - 2));
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    _dbg('Isolde rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, AG, ClU, compExpected });

    return {
      narrative: `A flautista <strong>Isolde</strong> sofre de cãibras e fraqueza recorrentes. A pressão arterial é <strong>normal</strong>, o potássio e o <strong>magnésio</strong> estão baixos, e o cálcio urinário é baixo. Sem uso de diuréticos.`,
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o distúrbio primário?',
          options: [
            { label: 'Alcalose metabólica', correct: true },
            { label: 'Alcalose respiratória', correct: false },
            { label: 'Acidose metabólica', correct: false },
            { label: 'Acidose respiratória', correct: false }
          ],
          explainCorrect: `pH ${_c(pH)} → <strong>alcalemia</strong> (> 7,45). HCO₃⁻ ${HCO3} mEq/L (alto) acompanha → distúrbio <strong>metabólico</strong>. A PaCO₂ ${PaCO2} elevada é a hipoventilação compensatória.`,
          explainWrong: {
            'Alcalose respiratória': `Este ato pede o processo metabólico sustentado pelo HCO₃⁻ ${HCO3} elevado. Um componente respiratório adicional é avaliado pela PaCO₂ ${PaCO2} em relação à compensação, mesmo se estiver na faixa populacional normal.`,
            'Acidose metabólica': `Acidose metabólica envolve redução primária do bicarbonato. Aqui o HCO₃⁻ ${HCO3} está elevado; a interpretação de processos associados depende da compensação e do contexto.`,
            'Acidose respiratória': `PaCO₂ pode aumentar como resposta à alcalose metabólica. Compare a medida ${PaCO2} com a faixa esperada antes de atribuí-la a acidose respiratória primária; pH sozinho não exclui um processo.`,
          }
        },
        {
          kind: 'num',
          prompt: '<strong>Ato II — Compensação esperada.</strong><br>Calcule a PaCO₂ esperada pela compensação respiratória.',
          grimoire: { title: 'Compensação respiratória — alcalose metabólica', body: '<code>PaCO₂ esperado = 0,7 × HCO₃⁻ + 21 (±5)</code><br>A hipoventilação compensatória é limitada (raramente PaCO₂ > 55).' },
          unit: 'mmHg',
          target: compExpected,
          tolerance: 5,
          explainCorrect: `PaCO₂ esperada = 0,7 × ${HCO3} + 21 = <strong>${_c(compExpected)} mmHg (±5)</strong>; real ${PaCO2} → compensação adequada.`,
          explainWrong: `0,7 × ${HCO3} = ${_c(_r1(0.7*HCO3))}; + 21 = ${_c(compExpected)}. Tolerância ±5.`
        },
        {
          kind: 'mc',
          prompt: `<strong>Ato III — Classificação.</strong><br>Cloreto urinário = <strong>${ClU} mEq/L</strong>, pressão <strong>normal</strong>. Como classificar esta alcalose?`,
          grimoire: { title: 'Alcalose: cloreto urinário + pressão', body: 'Cl⁻ urinário alto com pressão normal sugere <strong>perda renal de sal</strong>: tubulopatias ou diurético ativo. O efeito do diurético pode elevar o cloreto urinário mesmo com contração de volume. Interpretar com história, volume e pressão; o valor isolado não demonstra resistência à reposição de sal.' },
          options: [
            { label: 'Perda renal de cloreto com pressão normal; investigar tubulopatia ou diurético', correct: true },
            { label: 'Salina-responsiva (Cl⁻ urinário < 20) por vômitos', correct: false },
            { label: 'Salina-resistente, hipertensa → hiperaldosteronismo', correct: false },
            { label: 'Acidose tubular renal', correct: false }
          ],
          explainCorrect: `Cl⁻ urinário ${ClU} (> 20) com pressão normal sugere <strong>perda renal de sal</strong>. Hipomagnesemia e cálcio urinário baixo favorecem Gitelman; excluir diurético e outros mimetizadores antes da confirmação.`,
          explainWrong: {
            'Salina-responsiva (Cl⁻ urinário < 20) por vômitos': `A carta de vômitos descreve Cl⁻ urinário baixo. Aqui ele está alto (${ClU}), com achados que favorecem perda renal de sal.`,
            'Salina-resistente, hipertensa → hiperaldosteronismo': `Hiperaldosteronismo cursa com <em>hipertensão</em>. Esta paciente é normotensa.`,
            'Acidose tubular renal': `ATR causa acidose (HCO₃⁻ baixo); aqui há alcalose (HCO₃⁻ alto).`
          }
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione <em>todas</em> as causas que podem produzir alcalose metabólica com <em>perda renal de cloreto e pressão normal</em>, nos contextos descritos nas cartas. Não selecione causas de outro padrão.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('gitelman_i', 'Síndrome de Gitelman', 'Normotenso, cãibras', 'K⁺ baixo, Mg²⁺ baixo, Ca urinário baixo', true, 'Defeito no cotransportador NCC (tipo tiazida) no túbulo distal → ativa o RAAS → secreção distal de H⁺/K⁺ → alcalose hipocalêmica; cursa com hipomagnesemia.', 'É exatamente este caso (Mg baixo + Ca urinário baixo); normotenso.'),
            _makeCard('bartter_i', 'Síndrome de Bartter', 'Normotenso, poliúria', 'K⁺ baixo, Ca urinário alto', true, 'Defeito no ramo ascendente (tipo furosemida) → ativa o RAAS → perda renal de H⁺/K⁺ → alcalose; cursa normotenso, com Ca urinário alto.', 'Tubulopatia que costuma cursar com pressão normal; cálcio urinário e magnésio ajudam no diferencial, com sobreposição fenotípica.'),
            _makeCard('tiazida_i', 'Diurético tiazídico (em uso)', 'Uso atual de tiazida', 'Cl⁻ urinário alto, K⁺ baixo', true, 'Bloqueia o NCC (mimetiza Gitelman) → maior oferta distal de Na⁺ + RAAS ativo → alcalose hipocalêmica com Cl⁻ urinário alto.', 'Mimetiza Gitelman; por isso sempre excluir uso de diurético (history/triagem urinária).'),
            _makeCard('alca_i', 'Diurético de alça (em uso)', 'Uso atual de furosemida', 'Cl⁻ urinário alto, K⁺ baixo', true, 'Bloqueia o cotransportador NKCC2 (mimetiza Bartter) → RAAS ativo → alcalose hipocalêmica.', 'Mimetiza Bartter; o Cl⁻ urinário fica alto enquanto o diurético age.'),
            _makeCard('diuretico_oculto_i', 'Diurético oculto ainda ativo', 'Uso não declarado; investigar medicamentos', 'Cl⁻ urinário alto durante a ação, K⁺ baixo', true, 'A perda renal de NaCl sob diurético ativa mecanismos que mantêm alcalose e perda de K⁺; o cloreto urinário varia com o efeito da dose.', 'Mimetiza tubulopatia; uma história inicial negativa não dispensa investigação dirigida.'),
            _makeCard('hiperaldo_i', 'Hiperaldosteronismo primário', 'HIPERTENSÃO resistente', 'K⁺ baixo, Cl⁻ urinário alto', false, 'Aldosterona ↑ → ENaC ↑ → secreção de H⁺/K⁺ → alcalose; porém cursa com hipertensão.', 'É armadilha: é salina-resistente, mas HIPERTENSO. Esta paciente é normotensa.'),
            _makeCard('liddle_i', 'Síndrome de Liddle', 'HIPERTENSÃO, jovem', 'K⁺ baixo, renina e aldosterona baixas', false, 'ENaC constitutivamente ativo → alcalose hipocalêmica, mas com hipertensão e RAAS suprimido.', 'É armadilha: hipertenso, não normotenso.'),
            _makeCard('vomitos_i', 'Vômitos', 'Perda gástrica', 'Cl⁻ urinário BAIXO (< 20)', false, 'Perda de HCl → alcalose salina-responsiva, com Cl⁻ urinário baixo pela ávida reabsorção renal.', 'É armadilha: alcalose, porém salina-responsiva (Cl⁻ urinário baixo), não a deste caso.'),
            _makeCard('diarreia_i', 'Diarreia', 'Perda fecal volumosa', 'HCO₃⁻ baixo, Cl⁻ alto', false, 'Perda fecal de HCO₃⁻ → acidose hiperclorêmica.', 'É armadilha: causa acidose, não alcalose.')
          ],
          grimoire: { title: 'Perda renal de cloreto com pressão normal', body: 'Investigar Bartter/Gitelman e diuréticos. Hipomagnesemia e hipocalciúria favorecem Gitelman; há sobreposição dos fenótipos. Cloreto alto durante ação de diurético não exclui depleção de volume. Pressão alta favorece estados mineralocorticoides, conforme o contexto.' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial?',
          grimoire: { title: 'Tratamento da provável síndrome de Gitelman', body: 'Repor <strong>K⁺ e Mg²⁺</strong>, avaliar volume e ingestão/reposição de sal. Considerar poupador de K⁺ sob monitoramento, com cautela se houver hipovolemia. Excluir diurético e confirmar a causa. Grande volume isolado de SF não substitui a reposição dirigida; não ensinar que NaCl nunca ajuda em uma tubulopatia perdedora de sal.' },
          options: [
            { label: 'Repor K⁺ e Mg²⁺ (corrigir o Mg é essencial); considerar poupador de K⁺; excluir diuréticos', correct: true },
            { label: 'Soro fisiológico 0,9% em grande volume', correct: false },
            { label: 'Iniciar diurético tiazídico', correct: false },
            { label: 'Bicarbonato de sódio IV', correct: false }
          ],
          explainCorrect: `Hipocalemia (K⁺ ${_c(K)}) com hipomagnesemia → <strong>repor K⁺ e Mg²⁺</strong>, avaliar volume e sal, investigar diuréticos e confirmar a causa. Considerar poupador de K⁺ individualmente, pois pode agravar depleção de volume.`,
          explainWrong: {
            'Soro fisiológico 0,9% em grande volume': 'Grande volume indiscriminado não substitui a reposição dirigida de K⁺/Mg²⁺. Corrigir sal e volume conforme avaliação; cloreto urinário alto não demonstra que NaCl nunca ajudará.',
            'Iniciar diurético tiazídico': 'O tiazídico é justamente o que mimetiza/agrava Gitelman — pioraria a alcalose e a hipocalemia.',
            'Bicarbonato de sódio IV': 'Adicionar base piora a alcalose já existente.'
          }
        }
      ],
      summary: `<strong>Alcalose metabólica com perda renal de sal e pressão normal</strong>, Cl⁻ urinário ${ClU}, K⁺ ${_c(K)}, hipomagnesemia e hipocalciúria: quadro sugestivo de <strong>Gitelman</strong>. Excluir mimetizadores e confirmar a causa. Repor K⁺/Mg²⁺, avaliar sal e volume; considerar poupador sob monitoramento.`
    };
  }

  function _buildCorvin(){
    // Hiperaldosteronismo / excesso de mineralocorticoide — alcalose hipocalêmica HIPERTENSA
    const HCO3 = _rand(30, 40);
    const Na   = _rand(138, 144);
    const AG   = _rand(9, 12);
    const Cl   = Na - AG - HCO3;
    const alb  = _r1(3.8 + Math.random() * 0.4);
    const K    = _r1(2.7 + Math.random() * 0.7);   // hipocalemia
    const ClU  = _rand(25, 45);                     // cloreto urinário alto
    const compExpected = _r1(0.7 * HCO3 + 21);
    const PaCO2 = Math.round(compExpected + (Math.random() * 4 - 2));
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    _dbg('Corvin rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, AG, ClU, compExpected });

    return {
      narrative: `O nobre <strong>Corvin</strong> tem <strong>hipertensão de difícil controle</strong> (com três anti-hipertensivos), fraqueza muscular e cãibras. O potássio está baixo e ele não usa diuréticos.`,
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o distúrbio primário?',
          options: [
            { label: 'Alcalose metabólica', correct: true },
            { label: 'Alcalose respiratória', correct: false },
            { label: 'Acidose metabólica', correct: false },
            { label: 'Acidose respiratória', correct: false }
          ],
          explainCorrect: `pH ${_c(pH)} → <strong>alcalemia</strong>. HCO₃⁻ ${HCO3} mEq/L (alto) → distúrbio <strong>metabólico</strong>. PaCO₂ ${PaCO2} elevada é a hipoventilação compensatória.`,
          explainWrong: {
            'Alcalose respiratória': `Este ato pede o processo metabólico sustentado pelo HCO₃⁻ ${HCO3} elevado. Um componente respiratório adicional é avaliado pela PaCO₂ ${PaCO2} em relação à compensação, mesmo se estiver na faixa populacional normal.`,
            'Acidose metabólica': `Acidose metabólica envolve redução primária do bicarbonato. Aqui o HCO₃⁻ ${HCO3} está elevado; a interpretação de processos associados depende da compensação e do contexto.`,
            'Acidose respiratória': `PaCO₂ pode aumentar como resposta à alcalose metabólica. Compare a medida ${PaCO2} com a faixa esperada antes de atribuí-la a acidose respiratória primária; pH sozinho não exclui um processo.`,
          }
        },
        {
          kind: 'num',
          prompt: '<strong>Ato II — Compensação esperada.</strong><br>Calcule a PaCO₂ esperada pela compensação respiratória.',
          grimoire: { title: 'Compensação respiratória — alcalose metabólica', body: '<code>PaCO₂ esperado = 0,7 × HCO₃⁻ + 21 (±5)</code>' },
          unit: 'mmHg',
          target: compExpected,
          tolerance: 5,
          explainCorrect: `PaCO₂ esperada = 0,7 × ${HCO3} + 21 = <strong>${_c(compExpected)} mmHg (±5)</strong>; real ${PaCO2} → compensação adequada.`,
          explainWrong: `0,7 × ${HCO3} = ${_c(_r1(0.7*HCO3))}; + 21 = ${_c(compExpected)}. Tolerância ±5.`
        },
        {
          kind: 'mc',
          prompt: `<strong>Ato III — Classificação.</strong><br>Cloreto urinário = <strong>${ClU} mEq/L</strong>, com <strong>hipertensão</strong> + hipocalemia. O que isso sugere?`,
          grimoire: { title: 'Alcalose salina-resistente HIPERTENSA', body: 'Cl⁻ urinário > 20 (salina-resistente) + <strong>hipertensão</strong> + K⁺ baixo → <strong>excesso de mineralocorticoide</strong>. Triagem: relação aldosterona/renina (ARR). Renina baixa + aldosterona alta = hiperaldosteronismo primário.' },
          options: [
            { label: 'Excesso de mineralocorticoide (hiperaldosteronismo / aparentado) — rastrear ARR', correct: true },
            { label: 'Bartter/Gitelman (tubulopatia normotensa)', correct: false },
            { label: 'Alcalose por vômitos (salina-responsiva)', correct: false },
            { label: 'Acidose tubular renal tipo 4', correct: false }
          ],
          explainCorrect: `Cl⁻ urinário ${ClU} (> 20) + <strong>hipertensão</strong> + K⁺ baixo = <strong>excesso de mineralocorticoide</strong>. O próximo passo é a <strong>relação aldosterona/renina (ARR)</strong> para confirmar hiperaldosteronismo primário.`,
          explainWrong: {
            'Bartter/Gitelman (tubulopatia normotensa)': 'Bartter/Gitelman habitualmente cursam com pressão normal/baixa, embora haja variações. Aqui a associação de hipertensão, hipocalemia e alcalose favorece rastrear excesso mineralocorticoide; a pressão isolada não confirma nem exclui toda causa.',
            'Alcalose por vômitos (salina-responsiva)': 'Vômitos dão Cl⁻ urinário baixo (< 20) e não hipertensão. Aqui o Cl⁻ urinário é alto.',
            'Acidose tubular renal tipo 4': 'ATR-4 causa acidose hipercalêmica; aqui há alcalose hipocalêmica.'
          }
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione <em>todas</em> as causas de alcalose metabólica com <em>hipertensão</em> por efeito mineralocorticoide ou ativação de ENaC. Não selecione causas de outro padrão.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('aldo1_c', 'Hiperaldosteronismo primário', 'Hipertensão resistente', 'Aldosterona alta, renina BAIXA', true, 'Adenoma/hiperplasia adrenal produz aldosterona autônoma → ENaC ↑ → retenção de Na⁺ (HAS) + secreção de H⁺/K⁺ (alcalose hipocalêmica).', 'Causa mais comum de HAS secundária endócrina; ARR é o rastreio.'),
            _makeCard('aldo2_c', 'Hiperaldosteronismo secundário', 'HAS renovascular, edema', 'Aldosterona alta, renina ALTA', true, 'Hipoperfusão renal (ex.: estenose de artéria renal) → renina ↑ → angiotensina/aldosterona ↑ → alcalose hipocalêmica + HAS.', 'Diferencia-se do primário pela renina alta.'),
            _makeCard('liddle_c', 'Síndrome de Liddle', 'HAS jovem, história familiar', 'Renina e aldosterona BAIXAS', true, 'Mutação ativa o ENaC de forma constitutiva (independe da aldosterona) → retenção de Na⁺ + secreção de H⁺/K⁺.', 'Pseudo-hiperaldosteronismo; responde a amilorida, não a espironolactona.'),
            _makeCard('alcacuz_c', 'Alcaçuz / AME', 'Consumo de alcaçuz', 'Cortisol ativa receptor MR', true, 'O alcaçuz inibe a 11β-HSD2 → o cortisol passa a ativar o receptor mineralocorticoide → efeito tipo aldosterona.', 'Excesso aparente de mineralocorticoide (AME); pesquisar na anamnese.'),
            _makeCard('cushing_c', 'Síndrome de Cushing / ACTH ectópico', 'Fácies cushingoide, HAS', 'Cortisol muito alto', true, 'O cortisol em excesso satura a 11β-HSD2 e ativa o receptor mineralocorticoide → HAS + alcalose hipocalêmica.', 'Especialmente no ACTH ectópico, a hipocalemia/alcalose é marcante.'),
            _makeCard('gitelman_c', 'Bartter / Gitelman', 'NORMOTENSO, cãibras', 'K⁺ baixo, pressão normal', false, 'Tubulopatia tipo diurético → alcalose hipocalêmica, porém NORMOtensa.', 'É armadilha: é salina-resistente, mas normotenso (sem HAS).'),
            _makeCard('vomitos_c', 'Vômitos', 'Perda gástrica', 'Cl⁻ urinário baixo, sem HAS', false, 'Perda de HCl → alcalose salina-responsiva.', 'É armadilha: salina-responsiva (Cl⁻ urinário baixo) e sem hipertensão.'),
            _makeCard('diarreia_c', 'Diarreia', 'Perda fecal volumosa', 'HCO₃⁻ baixo, Cl⁻ alto', false, 'Perda fecal de HCO₃⁻ → acidose hiperclorêmica.', 'É armadilha: acidose, não alcalose.')
          ],
          grimoire: { title: 'Alcalose hipertensa: mecanismos e investigação', body: 'Use a renina/aldosterona: <strong>renina baixa + aldosterona alta</strong> = hiperaldo primário; <strong>ambas altas</strong> = secundário (renovascular); <strong>ambas baixas</strong> = Liddle, alcaçuz/AME, Cushing. Esses perfis orientam hipóteses no contexto de hipertensão e alcalose hipocalêmica; não substituem investigação e interpretação das interferências.' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Investigação.</strong><br>Qual é a conduta inicial?',
          grimoire: { title: 'Hiperaldosteronismo — rastreio e confirmação', body: 'Aldosterona, renina e ARR compõem o rastreio. Corrigir hipocalemia e considerar fármacos interferentes. A confirmação por supressão não é universal: depende da probabilidade e do objetivo terapêutico. Imagem e lateralização, quando indicadas, não substituem a avaliação bioquímica.' },
          options: [
            { label: 'Corrigir K⁺ e rastrear com aldosterona/renina; individualizar confirmação', correct: true },
            { label: 'Iniciar tiazídico para a hipertensão', correct: false },
            { label: 'Repor volume com SF 0,9%', correct: false },
            { label: 'Restringir potássio na dieta', correct: false }
          ],
          explainCorrect: 'O rastreamento investiga a suspeita clínica. A hipocalemia pode reduzir a aldosterona e prejudicar a interpretação. Confirmação selecionada e investigação de lateralização vêm conforme o resultado e o tratamento pretendido.',
          explainWrong: {
            'Iniciar tiazídico para a hipertensão': 'Pode agravar a hipocalemia e interferir na investigação.',
            'Repor volume com SF 0,9%': 'Não é a investigação inicial da alcalose hipertensa descrita.',
            'Restringir potássio na dieta': 'O paciente está hipocalêmico; a restrição agrava o problema.'
          }
        }
      ],
      summary: `<strong>Alcalose metabólica salina-resistente HIPERTENSA</strong> (Cl⁻ urinário ${ClU} > 20) com hipocalemia (K⁺ ${_c(K)}) → <strong>sugere excesso de mineralocorticoide</strong>; rastrear hiperaldosteronismo. Conduta: relação aldosterona/renina + corrigir K⁺. Lição: alcalose + HAS + K⁺ baixo = rastrear hiperaldo.`
    };
  }

  function _buildOphelia(){
    // Intoxicação por salicilato — distúrbio MISTO: alcalose respiratória + acidose
    // metabólica com AG alto. Introduz a delta ratio (ΔAG/ΔHCO₃).
    const HCO3 = _rand(14, 18);
    const AG   = 12 + Math.round((24 - HCO3) * (1 + Math.random() * 0.6)); // ΔAG ≈ 1–1,6 × ΔHCO₃
    const Na   = _rand(137, 142);
    const Cl   = Na - AG - HCO3;
    const alb  = _r1(3.9 + Math.random() * 0.2);  // ~4 → sem correção
    const K    = _r1(3.6 + Math.random() * 0.8);
    const winterExpected = _r1(1.5 * HCO3 + 8);
    const PaCO2 = Math.max(16, winterExpected - _rand(6, 12)); // bem abaixo do Winter (alcalose resp.)
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    const deltaRatio = _r1((AG - 12) / (24 - HCO3));
    _dbg('Ophelia rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, AG, winterExpected, deltaRatio });

    return {
      narrative: `A herborista <strong>Ophelia</strong> chega com <strong>zumbido nos ouvidos</strong>, náuseas, febre baixa e respiração rápida e profunda, após tomar muitas "poções analgésicas". Suspeita-se de intoxicação por salicilato.`,
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Componente respiratório.</strong><br>A PaCO₂ está baixa, abaixo da compensação esperada para a acidose metabólica. Que processo respiratório está associado?',
          options: [
            { label: 'Alcalose respiratória (hiperventilação)', correct: true },
            { label: 'Acidose respiratória', correct: false },
            { label: 'Nenhum — a PaCO₂ baixa é só compensação', correct: false },
            { label: 'Alcalose metabólica', correct: false }
          ],
          explainCorrect: `O pH medido é ${_c(pH)}. A PaCO₂ ${PaCO2} está abaixo da compensação esperada para a acidose metabólica, sustentando <strong>alcalose respiratória associada</strong>. Esse processo pode coexistir com pH na faixa de referência; o HCO₃⁻ ${HCO3} e o AG serão integrados nos próximos atos.`,
          explainWrong: {
            'Acidose respiratória': `Acidose respiratória teria PaCO₂ ALTA. Aqui a PaCO₂ ${PaCO2} está baixa.`,
            'Nenhum — a PaCO₂ baixa é só compensação': `A PaCO₂ está abaixo da faixa de compensação esperada pelo Winter; isso sustenta alcalose respiratória associada, independentemente de o pH estar dentro ou fora da faixa de referência.`,
            'Alcalose metabólica': `Alcalose metabólica teria HCO₃⁻ ALTO. Aqui o HCO₃⁻ ${HCO3} está baixo.`
          }
        },
        {
          kind: 'num',
          prompt: `<strong>Ato II — Há também acidose metabólica?</strong><br>O HCO₃⁻ está baixo (${HCO3}). Pela fórmula de Winter, qual PaCO₂ seria esperada se houvesse <em>apenas</em> acidose metabólica?`,
          grimoire: { title: 'Winter desmascara o distúrbio respiratório', body: '<code>PaCO₂ esperado = 1,5 × HCO₃⁻ + 8 (±2)</code><br>Se a PaCO₂ <strong>real</strong> está <em>bem abaixo</em> da esperada, há uma <strong>alcalose respiratória sobreposta</strong> (não apenas compensação).' },
          unit: 'mmHg',
          target: winterExpected,
          tolerance: 2,
          explainCorrect: `Winter: 1,5 × ${HCO3} + 8 = <strong>${_c(winterExpected)} mmHg</strong>. A PaCO₂ real (${PaCO2}) está <strong>muito abaixo</strong> disso → confirma <strong>alcalose respiratória</strong> somada à acidose metabólica. Distúrbio <strong>misto</strong>.`,
          explainWrong: `1,5 × ${HCO3} + 8 = ${_c(winterExpected)}. Como a PaCO₂ real (${PaCO2}) é bem menor, há alcalose respiratória associada.`
        },
        {
          kind: 'num',
          prompt: `<strong>Ato III — Delta ratio (ΔAG/ΔHCO₃).</strong><br>AG = ${AG}, HCO₃⁻ = ${HCO3}. Calcule a delta ratio para caracterizar o componente metabólico.`,
          grimoire: { title: 'Delta ratio (ΔAG/ΔHCO₃)', body: '<code>Δratio = (AG − 12) / (24 − HCO₃⁻)</code><br><strong>&lt; 0,8</strong>: AG alto + acidose hiperclorêmica associada.<br><strong>1–2</strong>: acidose com AG alto isolada.<br><strong>&gt; 2</strong>: AG alto + alcalose metabólica (ou acidose respiratória crônica).' },
          unit: '',
          target: deltaRatio,
          tolerance: 0.3,
          explainCorrect: `Δratio = (${AG} − 12) / (24 − ${HCO3}) = <strong>${_c(deltaRatio)}</strong> (entre 1 e 2) → o resultado é compatível com <strong>acidose com AG alto</strong>, sem componente metabólico adicional demonstrado por esta aproximação. Somada à alcalose respiratória (Ato II), fecha o padrão clássico do <strong>salicilato</strong>.`,
          explainWrong: `Δratio = (AG − 12) / (24 − HCO₃) = (${AG} − 12) / (24 − ${HCO3}) = ${_c(deltaRatio)}.`
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione <em>todas</em> as causas do padrão <strong>misto: alcalose respiratória + acidose metabólica com AG alto</strong>. Não selecione causas de outro padrão.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('salicilato_o', 'Intoxicação por salicilato', 'Zumbido, febre, taquipneia', 'PaCO₂ baixo, AG alto, pH variável', true, 'Estimula o centro respiratório (alcalose respiratória) e desacopla a fosforilação oxidativa → ácidos orgânicos/lactato (acidose com AG alto).', 'O padrão misto clássico; é exatamente este caso.'),
            _makeCard('sepse_o', 'Sepse / choque', 'Febre, hipotensão', 'Lactato alto + taquipneia', true, 'Citocinas/febre estimulam a ventilação (alcalose respiratória) e a hipoperfusão gera lactato (acidose com AG alto).', 'Combina alcalose respiratória precoce + acidose lática — mesmo padrão misto.'),
            _makeCard('hepato_o', 'Insuficiência hepática / cirrose descompensada', 'Hepatopata, encefalopatia', 'PaCO₂ baixo crônico + lactato', true, 'Hiperventilação crônica da hepatopatia (alcalose respiratória) + acúmulo de lactato (clearance hepático reduzido) → acidose com AG alto.', 'Hepatopata grave pode reproduzir o padrão misto.'),
            _makeCard('tep_choque_o', 'TEP com choque', 'Dispneia súbita + hipotensão', 'Hipoxemia + lactato', true, 'O TEP causa hiperventilação (alcalose respiratória) e, se houver choque obstrutivo, lactato (acidose com AG alto).', 'Combinação possível quando o TEP cursa com instabilidade.'),
            _makeCard('opioide_o', 'Opioide / sedação', 'Sonolência, FR baixa', 'PaCO₂ ALTO', false, 'Deprime o centro respiratório → retenção de CO₂ (acidose respiratória).', 'É armadilha: dá acidose respiratória (PaCO₂ alto), oposto da alcalose respiratória deste caso.'),
            _makeCard('dpoc_o', 'DPOC com fadiga', 'Hipercapnia crônica', 'PaCO₂ ALTO, HCO₃ alto', false, 'Hipoventilação → CO₂ retido → acidose respiratória.', 'É armadilha: PaCO₂ alto (acidose respiratória).'),
            _makeCard('vomitos_o', 'Vômitos', 'Perda gástrica', 'HCO₃⁻ ALTO, hipocloremia', false, 'Perda de HCl → alcalose metabólica (HCO₃⁻ alto).', 'É armadilha: HCO₃⁻ alto (alcalose metabólica); aqui o HCO₃⁻ está baixo.'),
            _makeCard('diarreia_o', 'Diarreia', 'Perda fecal volumosa', 'AG NORMAL, Cl⁻ alto', false, 'Perda fecal de HCO₃⁻ → acidose hiperclorêmica (AG normal).', 'É armadilha: acidose com AG normal, não AG alto, e sem alcalose respiratória.')
          ],
          grimoire: { title: 'Distúrbio misto: alcalose respiratória + acidose AG alto', body: 'Suspeite quando o pH está quase normal mas a PaCO₂ está fora do esperado pelo Winter E o AG está alto. As causas clássicas: <strong>salicilato</strong>, <strong>sepse</strong> e <strong>insuficiência hepática</strong> (hiperventilação + lactato/ácidos).' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial na intoxicação por salicilato?',
          grimoire: { title: 'Tratamento da intoxicação por salicilato', body: 'Avaliar toxicologia, dosagens seriadas e estado clínico. Alcalinização com bicarbonato e correção monitorada de K⁺; HD conforme gravidade, função renal e resposta. Carvão em casos selecionados, ponderando via aérea e aspiração. A hiperventilação é protetora; se intubação for indispensável, equipe experiente deve preservar ventilação-minuto e evitar acidemia. Hiperventilação isolada não é indicação de intubação.' },
          options: [
            { label: 'Alcalinização e K⁺ sob monitoramento; avaliar HD e descontaminação conforme o caso', correct: true },
            { label: 'Sedar e reduzir a frequência respiratória do paciente', correct: false },
            { label: 'Restringir bicarbonato (está contraindicado)', correct: false },
            { label: 'Apenas observação clínica', correct: false }
          ],
          explainCorrect: `Salicilato → <strong>alcalinização urinária</strong> com bicarbonato (aumenta a excreção) + K⁺; <strong>hemodiálise</strong> se grave. A hiperventilação é protetora — não deprimir a ventilação.`,
          explainWrong: {
            'Sedar e reduzir a frequência respiratória do paciente': 'Conduta PERIGOSA: sedar/intubar e deixar de hiperventilar derruba o pH abruptamente (mais salicilato entra no SNC). A hiperventilação é protetora.',
            'Restringir bicarbonato (está contraindicado)': 'Ao contrário — o bicarbonato (alcalinização urinária) é parte central do tratamento.',
            'Apenas observação clínica': 'Intoxicação por salicilato pode ser fatal; exige tratamento ativo.'
          }
        }
      ],
      summary: `<strong>Distúrbio MISTO</strong>: alcalose respiratória (PaCO₂ ${PaCO2} ≪ Winter ${_c(winterExpected)}) + acidose metabólica com AG alto (${AG}; delta ratio ${_c(deltaRatio)} = compatível com AG alto) → <strong>salicilato</strong>. Conduta: alcalinização urinária + K⁺, HD se grave; não deprimir a ventilação.`
    };
  }

  function _buildHelena(){
    // Cirrose — distúrbio MISTO: alcalose respiratória crônica + alcalose metabólica (diurético)
    const PaCO2 = _rand(31, 35);
    const HCO3  = _rand(26, 28);                   // bem acima do esperado p/ alcalose resp. crônica
    const Na    = _rand(137, 142);
    const AG    = _rand(9, 12);
    const Cl    = Na - AG - HCO3;
    const alb   = _r1(2.6 + Math.random() * 0.6);  // hipoalbuminemia da cirrose
    const K     = _r1(3.0 + Math.random() * 0.6);  // tende a baixo (diurético)
    const expHCO3 = _r1(24 - 0.4 * (40 - PaCO2));   // esperado p/ alcalose respiratória CRÔNICA (~4/10)
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    _dbg('Helena rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, AG, expHCO3 });

    return {
      narrative: `A sacerdotisa <strong>Helena</strong> tem cirrose com ascite e hiperventilação crônica previamente documentada, em uso de <strong>furosemida e espironolactona</strong>. Apresenta confusão leve. A pressão é normal-baixa e o potássio está reduzido.`,
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Componente respiratório.</strong><br>O pH está alcalêmico com PaCO₂ baixa. Que processo respiratório está presente?',
          options: [
            { label: 'Alcalose respiratória', correct: true },
            { label: 'Acidose respiratória', correct: false },
            { label: 'Acidose metabólica', correct: false },
            { label: 'Nenhum distúrbio respiratório', correct: false }
          ],
          explainCorrect: `pH ${_c(pH)} (alcalêmico) + PaCO₂ ${PaCO2} (baixa) → <strong>alcalose respiratória</strong>. Na cirrose, mediadores e hiperventilação crônica baixam a PaCO₂. Mas o HCO₃⁻ ${HCO3} está alto — pode haver um segundo distúrbio.`,
          explainWrong: {
            'Acidose respiratória': `Acidose respiratória decorre de elevação primária da PaCO₂. Aqui a PaCO₂ ${PaCO2} está reduzida, sustentando o componente respiratório alcalótico.`,
            'Acidose metabólica': `O HCO₃⁻ ${HCO3} deve ser comparado à resposta esperada para o processo respiratório. A queda compensatória pode ocorrer sem acidose metabólica; pH isolado não é critério para excluir processos mistos.`,
            'Nenhum distúrbio respiratório': `A PaCO₂ ${PaCO2} está claramente baixa, com pH alcalino → há alcalose respiratória.`
          }
        },
        {
          kind: 'mc',
          prompt: '<strong>Ato II — Duração.</strong><br>Diante da alteração respiratória de longa data descrita, como classificar o <em>componente de base</em>?',
          grimoire: { title: 'Alcalose respiratória: aguda vs crônica', body: '<strong>Aguda:</strong> HCO₃⁻ cai ~2 mEq/L por −10 mmHg de PaCO₂. <strong>Crônica</strong> (dias): cai ~4–5 por −10, pela adaptação renal.' },
          options: [
            { label: 'Crônica (da hepatopatia)', correct: true },
            { label: 'Aguda', correct: false },
            { label: 'Não é possível dizer', correct: false },
            { label: 'Aguda sobre crônica', correct: false }
          ],
          explainCorrect: `A hiperventilação da cirrose é de <strong>longa data → crônica</strong>. Espera-se queda renal do HCO₃⁻ de ~4–5 por −10 mmHg de PaCO₂.`,
          explainWrong: {
            'Aguda': 'Aguda exigiria início recente; a hepatopatia mantém a hiperventilação cronicamente.',
            'Não é possível dizer': 'A duração de longa data foi informada no enunciado; ela sustenta a classificação do componente basal.',
            'Aguda sobre crônica': 'Nenhum agravamento agudo foi descrito; a pergunta classifica o componente de base pela duração informada.'
          }
        },
        {
          kind: 'num',
          prompt: `<strong>Ato III — HCO₃⁻ esperado (crônica).</strong><br>Para esta alcalose respiratória crônica, calcule o HCO₃⁻ esperado.`,
          grimoire: { title: 'Compensação — alcalose respiratória crônica', body: '<code>HCO₃⁻ esperado = 24 − 4 × (40 − PaCO₂)/10</code><br>Se o HCO₃⁻ medido estiver <em>bem acima</em> do esperado, há uma <strong>alcalose metabólica associada</strong>.' },
          unit: 'mEq/L',
          target: expHCO3,
          tolerance: 2,
          explainCorrect: `HCO₃⁻ esperado = 24 − 4 × (40 − ${PaCO2})/10 = <strong>${_c(expHCO3)} mEq/L</strong>. O HCO₃⁻ medido (${HCO3}) está <strong>bem acima</strong> → há também <strong>alcalose metabólica</strong> (diurético) → distúrbio <strong>misto</strong> (duas alcaloses).`,
          explainWrong: `24 − 4 × (40 − ${PaCO2})/10 = ${_c(expHCO3)}. Como o HCO₃⁻ medido (${HCO3}) é bem maior, há alcalose metabólica associada.`
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione causas que contribuam para <strong>um ou ambos os componentes</strong>: alcalose respiratória e alcalose metabólica. Cada carta não precisa produzir sozinha a combinação completa.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('cirrose_h', 'Cirrose (hiperventilação crônica)', 'Hepatopata, ascite', 'PaCO₂ baixo crônico', true, 'Mediadores não depurados e vasodilatação estimulam a ventilação → alcalose respiratória crônica.', 'Fornece o componente respiratório do caso.'),
            _makeCard('diuretico_h', 'Diurético (alça/tiazida)', 'Uso de furosemida', 'HCO₃⁻ alto, K⁺ e Cl⁻ baixos', true, 'Contração de volume + RAAS ativado → secreção distal de H⁺/K⁺ e concentração do HCO₃⁻ → alcalose metabólica.', 'Fornece o componente metabólico (a paciente usa furosemida).'),
            _makeCard('vomitos_h', 'Vômitos', 'Náuseas, perda gástrica', 'HCO₃⁻ alto, hipocloremia', true, 'Perda de HCl → alcalose metabólica salina-responsiva.', 'Outra causa de alcalose metabólica que somaria ao componente respiratório.'),
            _makeCard('sepse_h', 'Sepse inicial', 'Febre, taquipneia', 'PaCO₂ baixo', true, 'Citocinas/febre estimulam o centro respiratório → alcalose respiratória.', 'Reforça/adiciona o componente respiratório (PBE é comum no cirrótico).'),
            _makeCard('hipoxemia_h', 'Hipoxemia (sd. hepatopulmonar/TEP)', 'Dispneia, dessaturação', 'PaO₂ baixa, PaCO₂ baixo', true, 'A hipoxemia estimula os quimiorreceptores → hiperventilação → alcalose respiratória.', 'Componente respiratório adicional, relevante no hepatopata.'),
            _makeCard('dpoc_sed_h', 'DPOC sedado', 'Sonolência, hipercapnia', 'PaCO₂ ALTO', false, 'Hipoventilação → CO₂ retido → acidose respiratória.', 'É armadilha: acidose respiratória (PaCO₂ alto), oposto.'),
            _makeCard('diarreia_h', 'Diarreia', 'Perda fecal volumosa', 'HCO₃⁻ baixo, Cl⁻ alto', false, 'Perda fecal de HCO₃⁻ → acidose hiperclorêmica.', 'É armadilha: causa acidose, não alcalose.'),
            _makeCard('dka_h', 'Cetoacidose diabética', 'Hiperglicemia, Kussmaul', 'AG alto, HCO₃⁻ baixo', false, 'Cetogênese → AG alto, HCO₃⁻ baixo (acidose).', 'É armadilha: acidose metabólica, oposto da alcalose.')
          ],
          grimoire: { title: 'Dupla alcalose (respiratória + metabólica)', body: 'pH muito alcalino com PaCO₂ baixa E HCO₃⁻ alto = duas alcaloses somadas. No cirrótico: hiperventilação crônica (respiratória) + diurético/vômitos (metabólica). Procurar também infecção (PBE) e hipoxemia.' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial?',
          grimoire: { title: 'Conduta na dupla alcalose do cirrótico', body: 'Rever/ajustar o <strong>diurético</strong>, repor <strong>K⁺ e Cl⁻</strong> (a hipocalemia e a alcalose pioram a <strong>encefalopatia</strong> hepática por aumentarem a amoniogênese/difusão de NH₃) e <strong>investigar infecção (PBE) e hipoxemia</strong>. Evitar adicionar base.' },
          options: [
            { label: 'Rever o diurético, repor K⁺/Cl⁻ e investigar infecção (PBE)/hipoxemia', correct: true },
            { label: 'Aumentar a dose do diurético', correct: false },
            { label: 'Administrar bicarbonato de sódio', correct: false },
            { label: 'Restringir potássio', correct: false }
          ],
          explainCorrect: `Dupla alcalose com hipocalemia (K⁺ ${_c(K)}) no cirrótico → <strong>ajustar diurético</strong>, repor <strong>K⁺/Cl⁻</strong> (reduz risco de encefalopatia) e <strong>procurar infecção/hipoxemia</strong>. Não adicionar base.`,
          explainWrong: {
            'Aumentar a dose do diurético': 'O diurético é um dos causadores da alcalose metabólica — aumentar pioraria.',
            'Administrar bicarbonato de sódio': 'Adicionar base agrava a alcalose já existente e a encefalopatia.',
            'Restringir potássio': 'A paciente é HIPOcalêmica; restringir K⁺ piora a hipocalemia e a encefalopatia.'
          }
        }
      ],
      summary: `<strong>Distúrbio MISTO — dupla alcalose</strong>: respiratória crônica da cirrose (HCO₃⁻ esperado ${_c(expHCO3)}) + metabólica do diurético (HCO₃⁻ medido ${HCO3}, bem acima). Conduta: ajustar diurético, repor K⁺/Cl⁻, investigar PBE/hipoxemia. Lição: HCO₃⁻ acima do esperado numa alcalose respiratória = alcalose metabólica associada.`
    };
  }

  function _buildBrann(){
    // D-lactato (intestino curto) — acidose metabólica AG alto com lactato L NORMAL
    const HCO3 = _rand(14, 20);
    const AG   = _rand(17, 24);
    const Na   = _rand(137, 142);
    const Cl   = Na - AG - HCO3;
    const alb  = _r1(3.8 + Math.random() * 0.4);
    const K    = _r1(3.6 + Math.random() * 0.8);
    const winterExpected = _r1(1.5 * HCO3 + 8);
    const PaCO2 = Math.round(winterExpected + Math.random() * 2); // acidose pode ser leve → não alcaliniza
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    _dbg('Brann rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, AG, winterExpected });

    return {
      narrative: `O viajante <strong>Brann</strong> tem síndrome do intestino curto (após ressecção). Apresenta episódios de confusão e fala arrastada que <strong>pioram após refeições ricas em carboidrato</strong>. O <strong>lactato (L) sérico é normal</strong>.`,
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o distúrbio primário?',
          options: [
            { label: 'Acidose metabólica', correct: true },
            { label: 'Acidose respiratória', correct: false },
            { label: 'Alcalose metabólica', correct: false },
            { label: 'Alcalose respiratória', correct: false }
          ],
          explainCorrect: `pH ${_c(pH)} → <strong>acidemia</strong>. HCO₃⁻ ${HCO3} mEq/L (baixo) acompanha → distúrbio <strong>metabólico</strong>. PaCO₂ ${PaCO2} baixa é compensação.`,
          explainWrong: {
            'Acidose respiratória': `A acidose respiratória decorre de elevação primária da PaCO₂. Aqui a PaCO₂ ${PaCO2} está baixa; relacioná-la ao HCO₃⁻ ${HCO3} e à compensação esperada.`,
            'Alcalose metabólica': `Alcalose metabólica é um processo de elevação primária do bicarbonato. O HCO₃⁻ ${HCO3} está reduzido neste quadro; o pH isolado não define nem exclui processos associados.`,
            'Alcalose respiratória': `PaCO₂ baixa também ocorre como compensação de acidose metabólica. Integre HCO₃⁻ ${HCO3}, história e resposta esperada antes de inferir processo respiratório adicional; não use apenas o pH.`,
          }
        },
        {
          kind: 'num',
          prompt: '<strong>Ato II — Compensação esperada (Winter).</strong><br>Calcule a PaCO₂ esperada pela compensação respiratória.',
          grimoire: { title: 'Fórmula de Winter', body: '<code>PaCO₂ esperado = 1,5 × HCO₃⁻ + 8 (±2)</code>' },
          unit: 'mmHg',
          target: winterExpected,
          tolerance: 2,
          explainCorrect: `PaCO₂ esperada = 1,5 × ${HCO3} + 8 = <strong>${_c(winterExpected)} mmHg (±2)</strong>; real ${PaCO2} → compensação adequada.`,
          explainWrong: `1,5 × ${HCO3} + 8 = ${_c(winterExpected)}. Tolerância ±2.`
        },
        {
          kind: 'num',
          prompt: `<strong>Ato III — Ânion gap.</strong><br>Calcule o AG sérico (albumina = ${_c(alb)} g/dL).`,
          grimoire: { title: 'AG alto com lactato L normal', body: '<code>AG = Na⁺ − (Cl⁻ + HCO₃⁻)</code><br>Um AG alto com <strong>lactato L (rotineiro) normal</strong> e história sugestiva aponta um ânion <em>não dosado</em> — como o <strong>D-lactato</strong>, que o exame de lactato comum NÃO detecta.' },
          unit: 'mEq/L',
          target: AG,
          tolerance: 1,
          explainCorrect: `AG = ${Na} − (${Cl} + ${HCO3}) = <strong>${AG} mEq/L</strong> (alto). Com <strong>lactato L normal</strong> + intestino curto + piora pós-carboidrato → suspeitar de <strong>D-lactato</strong> (não medido pelo lactato de rotina).`,
          explainWrong: `AG = Na − (Cl + HCO₃) = ${Na} − (${Cl} + ${HCO3}) = ${AG}.`
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione causas que <em>podem</em> produzir <strong>AG alto com L-lactato normal</strong>, nos contextos descritos nas cartas. Rejeite cartas cujo laboratório contradiga esse recorte.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('dlactato_b', 'D-lactato (intestino curto)', 'Confusão pós-carboidrato, ressecção intestinal', 'AG alto, lactato L normal', true, 'Carboidrato não absorvido é fermentado por bactérias do cólon a D-lactato; o exame de lactato (L) padrão não o detecta → AG alto "inexplicado".', 'É exatamente este caso; dosa-se D-lactato específico.'),
            _makeCard('oxoprolina_b', '5-oxoprolina (paracetamol)', 'Paracetamol crônico, desnutrida/sepse', 'AG alto, lactato normal', true, 'Paracetamol crônico + glutationa baixa → acúmulo de 5-oxoprolina (piroglutâmico), ânion não dosado → AG ↑.', 'Causa subdiagnosticada de AG alto inexplicado; pesquisar uso de paracetamol.'),
            _makeCard('propileno_b', 'Propilenoglicol com L-lactato elevado', 'Infusão IV prolongada (ex.: lorazepam)', 'AG alto, gap osmolar e L-lactato alto', false, 'O solvente pode gerar D e L-lactato e elevar os gaps.', 'O laboratório desta carta informa L-lactato alto. Isso a exclui deste recorte, sem afirmar que toda exposição tenha o mesmo perfil.'),
            _makeCard('tolueno_b', 'Tolueno (inalação)', 'Abuso de solvente/cola', 'AG variável conforme eliminação de hipurato, hipocalemia', true, 'A produção de hipurato pode causar acidose; seu acúmulo ou sua excreção modificam o padrão do AG.', 'Pode haver AG alto por retenção de ânions ou padrão hiperclorêmico. O momento e a função renal importam. <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12126404/" target="_blank" rel="noopener noreferrer">Relato clínico de 2025</a>.'),
            _makeCard('metformina_b', 'Metformina (acidose lática)', 'IRA, choque', 'L-lactato MUITO alto', false, 'A acidose lática associada à metformina envolve acúmulo de L-lactato.', 'Esta carta informa L-lactato alto, que contradiz o recorte de L-lactato normal.'),
            _makeCard('cetoacidose_b', 'Cetoacidose alcoólica', 'Etilismo + jejum', 'Cetose, AG alto', true, 'Jejum + NADH alto → β-hidroxibutirato (ânion não medido pela fita de cetona padrão em parte) → AG ↑.', 'AG alto por cetoácidos; diferencial dos ânions não medidos.'),
            _makeCard('vomitos_b', 'Vômitos', 'Perda gástrica', 'HCO₃⁻ alto, hipocloremia', false, 'Perda de HCl → alcalose metabólica.', 'É armadilha: alcalose, padrão oposto.'),
            _makeCard('diarreia_b', 'Diarreia', 'Perda fecal volumosa', 'AG NORMAL, Cl⁻ alto', false, 'Perda fecal de HCO₃⁻ → acidose hiperclorêmica (AG normal).', 'É armadilha: AG normal, não AG alto.'),
            _makeCard('tep_b', 'Tromboembolismo pulmonar', 'Dispneia súbita', 'PaCO₂ baixo', false, 'Hiperventilação → alcalose respiratória.', 'É armadilha: distúrbio respiratório alcalótico, não acidose metabólica.')
          ],
          grimoire: { title: 'AG alto com L-lactato normal', body: 'Considerar D-lactato, cetoácidos e outros ânions conforme o contexto. A dosagem habitual de L-lactato não detecta D-lactato. Cartas que informam L-lactato elevado não atendem ao recorte pedido.' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial?',
          grimoire: { title: 'Tratamento da acidose D-láctica', body: 'Restringir <strong>carboidratos simples</strong> (substrato da fermentação), hidratar e considerar <strong>antibiótico oral</strong> (ex.: metronidazol) para reduzir a flora produtora; suporte nutricional. Geralmente reversível ao tratar a causa.' },
          options: [
            { label: 'Restringir carboidratos simples + hidratação ± antibiótico oral; ajustar a nutrição', correct: true },
            { label: 'Infusão de bicarbonato em bolus como tratamento definitivo', correct: false },
            { label: 'Aumentar a oferta de carboidratos para repor energia', correct: false },
            { label: 'Apenas observação', correct: false }
          ],
          explainCorrect: `Acidose D-láctica → <strong>restringir carboidratos simples</strong> (substrato da fermentação bacteriana), hidratar e considerar <strong>antibiótico oral</strong> para reduzir a flora produtora. Costuma reverter ao tratar a causa.`,
          explainWrong: {
            'Infusão de bicarbonato em bolus como tratamento definitivo': 'Bicarbonato é só adjuvante na acidemia grave; não trata a causa (a fermentação continua).',
            'Aumentar a oferta de carboidratos para repor energia': 'Carboidrato simples é o substrato da fermentação — pioraria a produção de D-lactato.',
            'Apenas observação': 'Os episódios neurológicos recorrem; é preciso intervir na dieta/flora.'
          }
        }
      ],
      summary: `<strong>Acidose metabólica com AG alto (${AG}) por D-lactato</strong> (intestino curto): carboidrato não absorvido é fermentado a D-lactato, que o lactato L de rotina <strong>não detecta</strong>. Conduta: restringir carboidrato + hidratar ± antibiótico oral. Lição: AG alto com lactato L normal = ânion não dosado.`
    };
  }

  function _buildNara(){
    // Alcalose metabólica pós-hipercapnia — DPOC ventilado rápido (HCO₃⁻ alto "residual")
    const HCO3 = _rand(30, 34);
    const PaCO2 = _rand(38, 44);                   // PaCO₂ já normalizada (era cronicamente alta)
    const Na   = _rand(137, 142);
    const AG   = _rand(9, 12);
    const Cl   = Na - AG - HCO3;
    const alb  = _r1(3.8 + Math.random() * 0.4);
    const K    = _r1(3.2 + Math.random() * 0.8);
    const compExpected = _r1(0.7 * HCO3 + 21);
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    _dbg('Nara rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, AG, compExpected });

    return {
      narrative: `A guerreira <strong>Nara</strong>, portadora de DPOC com retenção crônica de CO₂, foi intubada e <strong>ventilada agressivamente</strong>. A PaCO₂ caiu rápido ao normal, mas o <strong>HCO₃⁻ permanece alto</strong>. Agora está sonolenta.`,
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o distúrbio primário <em>atual</em>?',
          options: [
            { label: 'Alcalose metabólica', correct: true },
            { label: 'Acidose respiratória', correct: false },
            { label: 'Alcalose respiratória', correct: false },
            { label: 'Acidose metabólica', correct: false }
          ],
          explainCorrect: `pH ${_c(pH)} → <strong>alcalemia</strong>. Com PaCO₂ ${PaCO2} e HCO₃⁻ ${HCO3} (alto), o que sustenta a alcalemia agora é o <strong>HCO₃⁻ elevado</strong> → alcalose <strong>metabólica</strong>.`,
          explainWrong: {
            'Acidose respiratória': `PaCO₂ pode aumentar como resposta à alcalose metabólica. Compare a medida ${PaCO2} com a faixa esperada antes de atribuí-la a acidose respiratória primária; pH sozinho não exclui um processo.`,
            'Alcalose respiratória': `Este ato pede o processo metabólico sustentado pelo HCO₃⁻ ${HCO3} elevado. Um componente respiratório adicional é avaliado pela PaCO₂ ${PaCO2} em relação à compensação, mesmo se estiver na faixa populacional normal.`,
            'Acidose metabólica': `Acidose metabólica envolve redução primária do bicarbonato. Aqui o HCO₃⁻ ${HCO3} está elevado; a interpretação de processos associados depende da compensação e do contexto.`,
          }
        },
        {
          kind: 'num',
          prompt: '<strong>Ato II — Compensação esperada.</strong><br>Calcule a PaCO₂ esperada pela compensação respiratória da alcalose metabólica.',
          grimoire: { title: 'Compensação respiratória — alcalose metabólica', body: '<code>PaCO₂ esperado = 0,7 × HCO₃⁻ + 21 (±5)</code>' },
          unit: 'mmHg',
          target: compExpected,
          tolerance: 5,
          explainCorrect: `PaCO₂ esperada = 0,7 × ${HCO3} + 21 = <strong>${_c(compExpected)} mmHg (±5)</strong>. ${PaCO2 < compExpected - 5 ? 'A medida está abaixo da faixa: há alcalose respiratória associada à alcalose metabólica.' : 'A medida está dentro da faixa estimada; esta fórmula não demonstra componente respiratório adicional.'} Na ventilação mecânica, interpretar também os ajustes do ventilador.`,
          explainWrong: `0,7 × ${HCO3} = ${_c(_r1(0.7*HCO3))}; + 21 = ${_c(compExpected)}. Tolerância ±5.`
        },
        {
          kind: 'mc',
          prompt: '<strong>Ato III — Mecanismo.</strong><br>Por que o HCO₃⁻ está alto numa paciente de DPOC recém-ventilada?',
          grimoire: { title: 'Alcalose pós-hipercapnia', body: 'Na hipercapnia crônica, o rim retém HCO₃⁻ para compensar (HCO₃⁻ ↑ proporcional à PaCO₂ alta). Se a PaCO₂ é <strong>corrigida rapidamente</strong> (ventilação agressiva), o HCO₃⁻ alto <strong>persiste por dias</strong> (a excreção renal é lenta) → alcalose metabólica "pós-hipercapnia".' },
          options: [
            { label: 'Alcalose pós-hipercapnia: o HCO₃⁻ retido na DPOC crônica persiste após a queda rápida da PaCO₂', correct: true },
            { label: 'Ganho agudo de base por bicarbonato', correct: false },
            { label: 'Hiperaldosteronismo primário', correct: false },
            { label: 'Compensação renal normal de uma alcalose respiratória', correct: false }
          ],
          explainCorrect: `<strong>Alcalose pós-hipercapnia</strong>: o HCO₃⁻ que o rim reteve para compensar a hipercapnia crônica <strong>não cai tão rápido</strong> quanto a PaCO₂ corrigida pela ventilação → sobra HCO₃⁻ alto → alcalemia.`,
          explainWrong: {
            'Ganho agudo de base por bicarbonato': 'Não há relato de carga de bicarbonato; o HCO₃⁻ alto é residual da compensação da hipercapnia crônica.',
            'Hiperaldosteronismo primário': 'Não há hipertensão nem o contexto; a história é de DPOC ventilada.',
            'Compensação renal normal de uma alcalose respiratória': 'Compensação renal de alcalose respiratória reduziria o HCO₃⁻. Aqui ele permanece alto após correção rápida da hipercapnia; a compensação esperada ajuda a avaliar componente respiratório adicional.'
          }
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione <em>todas</em> as causas de alcalose metabólica relevantes no paciente <strong>pulmonar</strong>. Não selecione causas de outro padrão.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('poshiper_n', 'Pós-hipercapnia', 'DPOC ventilado rapidamente', 'HCO₃⁻ alto, PaCO₂ normalizada', true, 'O HCO₃⁻ retido na hipercapnia crônica persiste após a queda rápida da PaCO₂ → alcalose metabólica.', 'É o mecanismo metabólico do caso; individualizar ventilação e avaliar pH e trocas gasosas.'),
            _makeCard('diuretico_n', 'Diurético em DPOC (cor pulmonale)', 'Uso de furosemida p/ edema', 'HCO₃⁻ alto, K⁺/Cl⁻ baixos', true, 'Contração de volume + RAAS → alcalose metabólica; comum no DPOC com cor pulmonale tratado com diurético.', 'Soma-se à pós-hipercapnia; reavaliar a dose.'),
            _makeCard('vomitos_n', 'Vômitos / SNG', 'Perda gástrica', 'HCO₃⁻ alto, hipocloremia', true, 'Perda de HCl → alcalose metabólica salina-responsiva.', 'Causa de alcalose metabólica que pode coexistir no paciente internado.'),
            _makeCard('bicarbHD_n', 'Banho rico em bicarbonato (diálise)', 'Dialítico recém-dialisado', 'HCO₃⁻ alto pós-sessão', true, 'A transferência de bicarbonato do dialisato eleva o HCO₃⁻ → alcalose metabólica pós-HD.', 'Relevante em pulmonar dialítico; ajustar o banho.'),
            _makeCard('alcali_n', 'Carga de álcali (citrato/bicarbonato)', 'Transfusão maciça, antiácidos', 'HCO₃⁻ alto', true, 'Citrato metabolizado a bicarbonato ou ingestão de álcali elevam o HCO₃⁻.', 'Ganho exógeno/endógeno de base como causa de alcalose.'),
            _makeCard('tep_n', 'TEP', 'Dispneia súbita', 'PaCO₂ BAIXO', false, 'Hiperventilação → alcalose RESPIRATÓRIA (PaCO₂ baixa).', 'É armadilha: distúrbio respiratório (PaCO₂ baixa), não metabólico.'),
            _makeCard('diarreia_n', 'Diarreia', 'Perda fecal volumosa', 'HCO₃⁻ baixo, Cl⁻ alto', false, 'Perda fecal de HCO₃⁻ → acidose hiperclorêmica.', 'É armadilha: causa acidose, não alcalose.'),
            _makeCard('dka_n', 'Cetoacidose diabética', 'Hiperglicemia, Kussmaul', 'AG alto, HCO₃⁻ baixo', false, 'Cetogênese → acidose com AG alto.', 'É armadilha: acidose metabólica, oposto.')
          ],
          grimoire: { title: 'Alcalose metabólica no paciente pulmonar', body: 'Causas a lembrar: <strong>pós-hipercapnia</strong> (HCO₃⁻ residual), <strong>diurético</strong> (cor pulmonale), vômitos, carga de álcali e <strong>pós-HD</strong> (banho rico em bicarbonato). Distinguir de alcalose RESPIRATÓRIA (PaCO₂ baixa).' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial?',
          grimoire: { title: 'Conduta na alcalose pós-hipercapnia', body: 'Reavaliar ventilação com pH, oxigenação e mecânica respiratória, evitando hiperventilação excessiva; não impor um basal de PaCO₂ desconhecido como alvo. Corrigir déficits de K⁺/Cl⁻ e volume conforme avaliação. Acetazolamida pode ser considerada em situações selecionadas; investigar outras causas da sonolência.' },
          options: [
            { label: 'Ajustar a ventilação (não hiperventilar) + repor Cl⁻ e K⁺', correct: true },
            { label: 'Aumentar o volume-minuto do ventilador para baixar mais a PaCO₂', correct: false },
            { label: 'Administrar bicarbonato de sódio', correct: false },
            { label: 'Restringir volume e cloreto', correct: false }
          ],
          explainCorrect: `Alcalose pós-hipercapnia → individualizar a ventilação pelo pH e pelas trocas gasosas, evitando hiperventilação excessiva. Corrigir déficits de Cl⁻/K⁺ conforme volume e função renal. A sonolência exige avaliação, sem atribuí-la automaticamente à alcalemia.`,
          explainWrong: {
            'Aumentar o volume-minuto do ventilador para baixar mais a PaCO₂': 'Hiperventilar agrava a alcalemia (PaCO₂ ainda menor com HCO₃⁻ alto).',
            'Administrar bicarbonato de sódio': 'Adicionar base piora a alcalose.',
            'Restringir volume e cloreto': 'O Cl⁻ é justamente o que permite ao rim excretar o HCO₃⁻; restringir perpetua a alcalose.'
          }
        }
      ],
      summary: `<strong>Alcalose metabólica pós-hipercapnia</strong>: na DPOC, o HCO₃⁻ retido (compensação da hipercapnia crônica) persiste após a PaCO₂ ${PaCO2} ser corrigida rápido pela ventilação. Conduta: não hiperventilar + repor Cl⁻/K⁺. Lição: HCO₃⁻ alto com PaCO₂ normal num DPOC recém-ventilado = pós-hipercapnia.`
    };
  }

  function _buildGalen(){
    // TRIPLO distúrbio: acidose metabólica AG alto (lactato) + alcalose respiratória
    // (taquipneia) + alcalose metabólica (vômitos). Capstone da delta ratio.
    const AG   = _rand(22, 28);
    const HCO3 = Math.round(24 - (AG - 12) / (2.5 + Math.random() * 1.5)); // HCO₃ pouco reduzido → Δratio > 2
    const Na   = _rand(137, 142);
    const Cl   = Na - AG - HCO3;
    const alb  = _r1(3.8 + Math.random() * 0.4);
    const K    = _r1(3.0 + Math.random() * 0.6);   // vômitos → hipocalemia
    const winterExpected = _r1(1.5 * HCO3 + 8);
    const PaCO2 = Math.max(16, winterExpected - _rand(5, 10)); // < esperado → alcalose respiratória
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    const deltaRatio = _r1((AG - 12) / (24 - HCO3));
    _dbg('Galen rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, AG, winterExpected, deltaRatio });

    return {
      narrative: `O mercador <strong>Galen</strong> chega da praga do mercado com <strong>febre, hipotensão</strong>, <strong>vômitos profusos</strong> há dias e respiração rápida e profunda. O pH parece quase normal — mas o caso esconde mais de um distúrbio.`,
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Componente respiratório.</strong><br>A PaCO₂ está baixa (com pH quase normal/alcalino). Que processo respiratório está presente?',
          options: [
            { label: 'Alcalose respiratória (hiperventilação)', correct: true },
            { label: 'Acidose respiratória', correct: false },
            { label: 'Nenhum — é só compensação de uma acidose', correct: false },
            { label: 'Alcalose metabólica', correct: false }
          ],
          explainCorrect: `PaCO₂ ${PaCO2} (baixa) com pH ${_c(pH)} → há <strong>alcalose respiratória</strong> (febre/sepse estimulam a ventilação). Mas o HCO₃⁻ ${HCO3} e o AG sugerem distúrbios metabólicos associados — investigue.`,
          explainWrong: {
            'Acidose respiratória': `Teria PaCO₂ ALTA. Aqui a PaCO₂ ${PaCO2} está baixa.`,
            'Nenhum — é só compensação de uma acidose': `Veremos no Winter que a PaCO₂ está MAIS baixa do que a compensação explicaria → alcalose respiratória real.`,
            'Alcalose metabólica': `Alcalose metabólica é um distúrbio metabólico (HCO₃⁻); o componente respiratório aqui é a PaCO₂ baixa.`
          }
        },
        {
          kind: 'num',
          prompt: `<strong>Ato II — Winter.</strong><br>HCO₃⁻ = ${HCO3}. Qual PaCO₂ seria esperada se houvesse <em>apenas</em> acidose metabólica?`,
          grimoire: { title: 'Winter desmascara a alcalose respiratória', body: '<code>PaCO₂ esperado = 1,5 × HCO₃⁻ + 8 (±2)</code><br>PaCO₂ real <em>bem abaixo</em> do esperado = alcalose respiratória sobreposta.' },
          unit: 'mmHg',
          target: winterExpected,
          tolerance: 2,
          explainCorrect: `Winter = 1,5 × ${HCO3} + 8 = <strong>${_c(winterExpected)} mmHg</strong>. A PaCO₂ real (${PaCO2}) está bem abaixo → <strong>alcalose respiratória</strong> confirmada (1º distúrbio além da acidose).`,
          explainWrong: `1,5 × ${HCO3} + 8 = ${_c(winterExpected)}; como a PaCO₂ real (${PaCO2}) é menor, há alcalose respiratória.`
        },
        {
          kind: 'num',
          prompt: `<strong>Ato III — Delta ratio.</strong><br>AG = <strong>${AG}</strong>, HCO₃⁻ = ${HCO3}. Calcule a delta ratio (ΔAG/ΔHCO₃).`,
          grimoire: { title: 'Delta ratio (ΔAG/ΔHCO₃)', body: '<code>Δratio = (AG − 12) / (24 − HCO₃⁻)</code><br><strong>&lt; 0,8</strong>: AG alto + acidose hiperclorêmica.<br><strong>1–2</strong>: acidose AG alto isolada.<br><strong>&gt; 2</strong>: AG alto + <em>alcalose metabólica</em> (o HCO₃⁻ caiu menos do que o AG subiu).' },
          unit: '',
          target: deltaRatio,
          tolerance: 0.3,
          explainCorrect: `Δratio = (${AG} − 12) / (24 − ${HCO3}) = <strong>${_c(deltaRatio)}</strong> (> 2) → o HCO₃⁻ caiu <em>menos</em> do que o AG subiu: há <strong>alcalose metabólica</strong> associada (vômitos). Somando tudo → <strong>TRIPLO distúrbio</strong>: acidose metabólica AG alto (lactato) + alcalose respiratória + alcalose metabólica.`,
          explainWrong: `Δratio = (AG − 12)/(24 − HCO₃) = (${AG} − 12)/(24 − ${HCO3}) = ${_c(deltaRatio)}.`
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione causas que contribuam para o <strong>componente de AG alto e/ou de alcalose metabólica</strong> deste quadro triplo. Cada carta não precisa produzir sozinha os três componentes.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('sepse_g', 'Sepse', 'Febre, hipotensão', 'Lactato alto + taquipneia', true, 'Hipoperfusão → lactato (acidose AG alto) + citocinas/febre → hiperventilação (alcalose respiratória).', 'Fornece dois dos três componentes; combina com vômitos para o triplo.'),
            _makeCard('vomitos_g', 'Vômitos', 'Perda gástrica profusa', 'HCO₃⁻ relativamente alto, hipocloremia', true, 'Perda de HCl → alcalose metabólica (eleva o HCO₃⁻, por isso a delta ratio > 2).', 'É o componente que "segura" o HCO₃⁻ — revelado pela delta ratio.'),
            _makeCard('diuretico_g', 'Diurético', 'Uso de furosemida', 'HCO₃⁻ alto, K⁺/Cl⁻ baixos', true, 'Contração de volume + RAAS → alcalose metabólica, que se soma à acidose/alcalose respiratória.', 'Outra fonte do componente de alcalose metabólica.'),
            _makeCard('salicilato_g', 'Salicilato', 'Zumbido, febre, taquipneia', 'AG alto + PaCO₂ baixo', true, 'Estímulo respiratório (alcalose) + ácidos orgânicos (AG alto); com vômitos, pode virar triplo.', 'Padrão misto que pode adquirir o terceiro componente.'),
            _makeCard('cirrose_inf_g', 'Cirrose infectada (PBE)', 'Hepatopata, ascite, febre', 'PaCO₂ baixo + lactato + diurético', true, 'Hiperventilação crônica + lactato (clearance ↓) + diurético/vômitos → múltiplos distúrbios sobrepostos.', 'Cenário clássico de distúrbio triplo no hepatopata.'),
            _makeCard('dka_vom_g', 'DKA com vômitos', 'Diabético com vômitos', 'AG alto + HCO₃⁻ menos baixo', true, 'Cetoacidose (AG alto) + vômitos (alcalose metabólica) → delta ratio > 2; pode somar hiperventilação.', 'A DKA com vômitos é uma causa comum de delta ratio > 2.'),
            _makeCard('dpoc_sed_g', 'DPOC sedado (isolado)', 'Sonolência, hipercapnia', 'PaCO₂ ALTO isolado', false, 'Hipoventilação → acidose respiratória pura.', 'É armadilha: distúrbio único (acidose respiratória), não o padrão triplo.'),
            _makeCard('atr1_g', 'ATR tipo 1 (isolada)', 'Litíase, nefrocalcinose', 'AG normal, K⁺ baixo', false, 'Acidose hiperclorêmica isolada (AG normal).', 'É armadilha: AG normal e distúrbio único.'),
            _makeCard('gestacao_g', 'Gestação fisiológica (isolada)', 'Gestante saudável', 'PaCO₂ baixo discreto, AG normal', false, 'Alcalose respiratória fisiológica leve, sem AG alto.', 'É armadilha: distúrbio único e fisiológico, sem o componente metabólico AG alto.')
          ],
          grimoire: { title: 'Distúrbio triplo', body: 'Suspeite quando o pH parece quase normal mas: AG alto (acidose), PaCO₂ fora do Winter (alcalose respiratória) E delta ratio > 2 (alcalose metabólica). Cenário típico: <strong>sepse + vômitos/diurético + hiperventilação</strong>.' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial?',
          grimoire: { title: 'Conduta no distúrbio triplo (sepse + vômitos)', body: 'SSC2026: avaliação rápida de possível sepse/choque, antimicrobianos conforme probabilidade e gravidade, cristaloide com reavaliação da perfusão. Medir lactato; colher culturas sem atrasar terapia no choque. Corrigir déficits de K⁺/Cl⁻ dos vômitos. Não atribuir lactato alto como medido sem dosá-lo; pH preservado não afasta distúrbios graves.' },
          options: [
            { label: 'Tratar a sepse (volume, lactato, culturas, ATB precoce) + repor K⁺/Cl⁻; tratar os vômitos', correct: true },
            { label: 'Como o pH está normal, apenas observar', correct: false },
            { label: 'Bolus de bicarbonato de sódio', correct: false },
            { label: 'Sedar para reduzir a frequência respiratória', correct: false }
          ],
          explainCorrect: `Distúrbio triplo no contexto de possível sepse com hipotensão: avaliar rapidamente a causa, ressuscitar com cristaloide e reavaliação da perfusão, medir lactato, colher culturas sem atrasar antibiótico quando indicado e tratar infecção provável. Corrigir déficits de K⁺/Cl⁻ e tratar vômitos. O pH quase normal não exclui gravidade.`,
          explainWrong: {
            'Como o pH está normal, apenas observar': 'Armadilha clássica: o pH normal esconde três distúrbios graves (incluindo sepse). Observar seria perigoso.',
            'Bolus de bicarbonato de sódio': 'A acidemia não é grave (pH ~normal) e há alcalose associada; bicarbonato pioraria.',
            'Sedar para reduzir a frequência respiratória': 'A hiperventilação é compensatória/protetora; sedar agravaria a acidose e a hipoperfusão.'
          }
        }
      ],
      summary: `<strong>TRIPLO distúrbio</strong>: acidose metabólica AG alto (${AG}; investigar lactato) + alcalose respiratória (PaCO₂ ${PaCO2} ≪ Winter ${_c(winterExpected)}) + alcalose metabólica (delta ratio ${_c(deltaRatio)} > 2, vômitos). pH ${_c(pH)} enganosamente normal. Conduta: tratar a sepse + repor K⁺/Cl⁻. Lição: pH normal pode esconder 3 distúrbios.`
    };
  }

  function _buildMaelis(){
    // Acidose metabólica hiperclorêmica IATROGÊNICA (SF 0,9% em excesso / acetazolamida)
    const HCO3 = _rand(15, 20);
    const Na   = _rand(138, 143);
    const AG   = _rand(9, 11);                     // normal
    const Cl   = Na - AG - HCO3;                   // alto (hiperclorêmica)
    const alb  = _r1(3.8 + Math.random() * 0.4);
    const K    = _r1(3.6 + Math.random() * 0.8);
    const winterExpected = _r1(1.5 * HCO3 + 8);
    const PaCO2 = Math.round(winterExpected + Math.random() * 2); // não alcaliniza (NAGMA leve)
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    _dbg('Maelis rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, AG, winterExpected });

    return {
      narrative: `A escudeira <strong>Maelis</strong> recebeu <strong>grande volume de soro fisiológico 0,9%</strong> e <strong>acetazolamida</strong> (para reduzir a pressão intracraniana). Agora a gasometria mostra acidose, sem sinais de hipoperfusão.`,
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o distúrbio primário?',
          options: [
            { label: 'Acidose metabólica', correct: true },
            { label: 'Acidose respiratória', correct: false },
            { label: 'Alcalose metabólica', correct: false },
            { label: 'Alcalose respiratória', correct: false }
          ],
          explainCorrect: `pH ${_c(pH)} → <strong>acidemia</strong>. HCO₃⁻ ${HCO3} (baixo) → distúrbio <strong>metabólico</strong>. Cl⁻ ${Cl} alto → acidose <strong>hiperclorêmica</strong> (AG normal).`,
          explainWrong: {
            'Acidose respiratória': `A acidose respiratória decorre de elevação primária da PaCO₂. Aqui a PaCO₂ ${PaCO2} está baixa; relacioná-la ao HCO₃⁻ ${HCO3} e à compensação esperada.`,
            'Alcalose metabólica': `Alcalose metabólica é um processo de elevação primária do bicarbonato. O HCO₃⁻ ${HCO3} está reduzido neste quadro; o pH isolado não define nem exclui processos associados.`,
            'Alcalose respiratória': `PaCO₂ baixa também ocorre como compensação de acidose metabólica. Integre HCO₃⁻ ${HCO3}, história e resposta esperada antes de inferir processo respiratório adicional; não use apenas o pH.`,
          }
        },
        {
          kind: 'num',
          prompt: '<strong>Ato II — Compensação esperada (Winter).</strong><br>Calcule a PaCO₂ esperada pela compensação respiratória.',
          grimoire: { title: 'Fórmula de Winter', body: '<code>PaCO₂ esperado = 1,5 × HCO₃⁻ + 8 (±2)</code>' },
          unit: 'mmHg',
          target: winterExpected,
          tolerance: 2,
          explainCorrect: `PaCO₂ esperada = 1,5 × ${HCO3} + 8 = <strong>${_c(winterExpected)} mmHg (±2)</strong>; real ${PaCO2} → compensação adequada.`,
          explainWrong: `1,5 × ${HCO3} + 8 = ${_c(winterExpected)}. Tolerância ±2.`
        },
        {
          kind: 'num',
          prompt: `<strong>Ato III — Ânion gap.</strong><br>Calcule o AG sérico (albumina = ${_c(alb)} g/dL).`,
          grimoire: { title: 'Ânion gap', body: '<code>AG = Na⁺ − (Cl⁻ + HCO₃⁻)</code><br>AG normal + Cl⁻ alto numa acidose = <strong>hiperclorêmica</strong>. Sem hipoperfusão e com história iatrogênica, pense em causa exógena.' },
          unit: 'mEq/L',
          target: AG,
          tolerance: 1,
          explainCorrect: `AG = ${Na} − (${Cl} + ${HCO3}) = <strong>${AG} mEq/L</strong> (normal). Com Cl⁻ ${Cl} alto e história de SF 0,9% + acetazolamida → <strong>acidose hiperclorêmica iatrogênica</strong>.`,
          explainWrong: `AG = Na − (Cl + HCO₃) = ${Na} − (${Cl} + ${HCO3}) = ${AG}.`
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione <em>todas</em> as causas <strong>iatrogênicas/exógenas</strong> de acidose hiperclorêmica (AG normal). Não selecione causas de outro padrão.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('salina_m', 'Excesso de SF 0,9%', 'Reanimação volumosa com salina', 'Cl⁻ alto, AG normal', true, 'A grande carga de Cl⁻ reduz a diferença de íons fortes (SID) → HCO₃⁻ cai → acidose hiperclorêmica.', 'A carga de cloreto pode contribuir. Reavaliar fluidos e tonicidade conforme a indicação neurológica, sem troca universal de solução.'),
            _makeCard('acetazolamida_m', 'Acetazolamida', 'Inibidor da anidrase carbônica', 'Bicarbonatúria, AG normal', true, 'Inibe a reabsorção proximal de HCO₃⁻ (efeito tipo ATR-2) → bicarbonatúria → NAGMA.', 'Segundo gatilho deste caso; rever a indicação/dose.'),
            _makeCard('npt_m', 'Nutrição parenteral rica em cloreto', 'NPT com excesso de Cl⁻/aminoácidos catiônicos', 'Cl⁻ alto, AG normal', true, 'A carga de aminoácidos catiônicos e Cl⁻ gera H⁺/reduz o SID → acidose hiperclorêmica.', 'Iatrogenia nutricional; ajustar a composição (acetato no lugar de cloreto).'),
            _makeCard('derivacao_m', 'Derivação urinária intestinal', 'Ureterosigmoidostomia/conduto', 'Cl⁻ alto, K⁺ baixo', true, 'O intestino reabsorve NH₄⁺ e Cl⁻ da urina e troca HCO₃⁻ por Cl⁻ → acidose hiperclorêmica.', 'Causa clássica de NAGMA em paciente urológico.'),
            _makeCard('diarreia_m', 'Diarreia por medicamento/laxante', 'Uso de laxante ou fármaco causador; perda fecal volumosa', 'HCO₃⁻ baixo, Cl⁻ alto, UAG negativo', true, 'Perda fecal de HCO₃⁻ pode causar acidose hiperclorêmica. UAG negativo pode acompanhar resposta de NH₄Cl preservada, mas exige interpretação contextual.', 'Neste contexto explicitamente medicamentoso, é uma causa iatrogênica/exógena. Estar no hospital, isoladamente, não define a etiologia.'),
            _makeCard('atrmed_m', 'ATR medicamentosa (ex.: tenofovir)', 'Fármaco tubulotóxico', 'Bicarbonatúria, Fanconi', true, 'Lesão tubular proximal por fármaco → perda de HCO₃⁻ (tipo ATR-2).', 'NAGMA medicamentosa por toxicidade tubular.'),
            _makeCard('bicarb_m', 'Bicarbonato em excesso', 'Reposição exagerada de álcali', 'HCO₃⁻ ALTO', false, 'Carga de base → alcalose metabólica.', 'É armadilha: causa alcalose (HCO₃⁻ alto), oposto.'),
            _makeCard('vomitos_m', 'Vômitos', 'Perda gástrica', 'HCO₃⁻ alto, hipocloremia', false, 'Perda de HCl → alcalose metabólica.', 'É armadilha: alcalose, padrão oposto.'),
            _makeCard('dka_m', 'Cetoacidose diabética', 'Hiperglicemia, Kussmaul', 'AG alto, cetonas', false, 'Cetogênese → β-hidroxibutirato → AG ↑.', 'É armadilha: AG ALTO, não acidose hiperclorêmica.')
          ],
          grimoire: { title: 'NAGMA iatrogênica', body: 'Acidose hiperclorêmica (AG normal) frequentemente é iatrogênica: <strong>SF 0,9% em excesso</strong> (carga de Cl⁻), <strong>acetazolamida</strong>, NPT rica em cloreto, derivação urinária intestinal e ATR medicamentosa. Reavaliar a carga de cloreto conforme volume, sódio, cloreto, tonicidade e indicação neurológica; não impor troca universal por solução balanceada.' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é o próximo passo mais adequado?',
          grimoire: { title: 'Iatrogenia e indicação neurológica', body: 'Cloreto e acetazolamida podem contribuir para acidose. Reavaliar a necessidade de volume e do fármaco, considerando sua indicação, sódio, cloreto e tonicidade. Não impor troca universal de cristaloide nem suspender automaticamente um tratamento necessário.' },
          options: [
            { label: 'Reavaliar volume e acetazolamida considerando a indicação neurológica', correct: true },
            { label: 'Manter SF 0,9% em alto volume', correct: false },
            { label: 'Bolus de bicarbonato como tratamento definitivo', correct: false },
            { label: 'Apenas observar — não há nada a corrigir', correct: false }
          ],
          explainCorrect: 'Reavalie os possíveis gatilhos com a equipe assistente. A escolha dos fluidos e a acetazolamida dependem também da indicação neurológica, sódio e tonicidade. Corrija a iatrogenia com decisão individualizada; não imponha troca automática por um fluido único.',
          explainWrong: {
            'Manter SF 0,9% em alto volume': 'Manter a carga sem reavaliar necessidade e efeitos perpetua um possível gatilho.',
            'Bolus de bicarbonato como tratamento definitivo': 'Não resolve a indicação nem a causa da iatrogenia.',
            'Apenas observar — não há nada a corrigir': 'Há possíveis efeitos iatrogênicos a avaliar e monitorar.'
          }
        }
      ],
      summary: `<strong>Acidose hiperclorêmica iatrogênica</strong>, AG ${AG}. Reavaliar fluidos e acetazolamida respeitando a indicação neurológica e monitorando eletrólitos e estado clínico; evitar uma troca universal de cristaloide.`
    };
  }

  function _buildIvar(){
    // Obesidade-hipoventilação (acidose respiratória CRÔNICA) + alcalose metabólica
    // (diurético) = MISTO. HCO₃⁻ acima do esperado para a crônica.
    const PaCO2 = _rand(50, 58);
    const expHCO3 = _r1(24 + 3.5 * ((PaCO2 - 40) / 10));   // esperado p/ acidose resp. CRÔNICA
    const HCO3 = Math.round(expHCO3 + _rand(5, 9));         // bem acima → alcalose metabólica
    const Na   = _rand(137, 142);
    const AG   = _rand(9, 12);
    const Cl   = Na - AG - HCO3;
    const alb  = _r1(3.8 + Math.random() * 0.4);
    const K    = _r1(3.0 + Math.random() * 0.6);           // diurético → hipocalemia
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    _dbg('Ivar rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, AG, expHCO3 });

    return {
      narrative: `O gigante <strong>Ivar</strong> tem obesidade importante e hipoventilação crônica previamente documentada, com sonolência diurna e edema; usa <strong>diurético</strong> para o inchaço. Ronca alto à noite. A gasometria mostra PaCO₂ alta com HCO₃⁻ bastante elevado.`,
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Componente respiratório.</strong><br>A PaCO₂ está alta. Que processo respiratório está presente?',
          options: [
            { label: 'Acidose respiratória', correct: true },
            { label: 'Alcalose respiratória', correct: false },
            { label: 'Alcalose metabólica', correct: false },
            { label: 'Nenhum distúrbio respiratório', correct: false }
          ],
          explainCorrect: `PaCO₂ ${PaCO2} (alta) → <strong>acidose respiratória</strong> por hipoventilação (obesidade-hipoventilação/apneia). O HCO₃⁻ ${HCO3} está alto — pode ser compensação crônica… ou mais que isso. Investigue.`,
          explainWrong: {
            'Alcalose respiratória': `Teria PaCO₂ baixa. Aqui a PaCO₂ ${PaCO2} está alta.`,
            'Alcalose metabólica': `Esse é um processo metabólico; o componente respiratório aqui é a PaCO₂ alta (acidose respiratória).`,
            'Nenhum distúrbio respiratório': `A PaCO₂ ${PaCO2} está claramente elevada → há acidose respiratória.`
          }
        },
        {
          kind: 'mc',
          prompt: '<strong>Ato II — Duração.</strong><br>Diante da alteração respiratória de longa data descrita, como classificar o <em>componente de base</em>?',
          grimoire: { title: 'Acidose respiratória: aguda vs crônica', body: '<strong>Aguda:</strong> HCO₃⁻ sobe ~1 por +10 mmHg de PaCO₂. <strong>Crônica</strong> (dias): sobe ~3,5–4 por +10, pela retenção renal de HCO₃⁻.' },
          options: [
            { label: 'Crônica (obesidade-hipoventilação)', correct: true },
            { label: 'Aguda', correct: false },
            { label: 'Não é possível dizer', correct: false },
            { label: 'Aguda sobre crônica', correct: false }
          ],
          explainCorrect: `A hipoventilação da obesidade é de <strong>longa data → crônica</strong>. Espera-se elevação renal do HCO₃⁻ de ~3,5–4 por +10 mmHg de PaCO₂.`,
          explainWrong: {
            'Aguda': 'Aguda exigiria início recente e HCO₃⁻ pouco elevado (~1 por 10). A história é crônica.',
            'Não é possível dizer': 'A duração de longa data foi informada no enunciado; ela sustenta a classificação do componente basal.',
            'Aguda sobre crônica': 'Nenhum agravamento agudo foi descrito; a pergunta classifica o componente de base pela duração informada.'
          }
        },
        {
          kind: 'num',
          prompt: `<strong>Ato III — HCO₃⁻ esperado (crônica).</strong><br>Calcule o HCO₃⁻ esperado para esta acidose respiratória <em>crônica</em>.`,
          grimoire: { title: 'Compensação — acidose respiratória crônica', body: '<code>HCO₃⁻ esperado = 24 + 3,5 × (PaCO₂ − 40)/10</code><br>Se o HCO₃⁻ medido estiver <em>bem acima</em> do esperado, há uma <strong>alcalose metabólica associada</strong>.' },
          unit: 'mEq/L',
          target: expHCO3,
          tolerance: 2,
          explainCorrect: `HCO₃⁻ esperado = 24 + 3,5 × (${PaCO2} − 40)/10 = <strong>${_c(expHCO3)} mEq/L</strong>. O HCO₃⁻ medido (${HCO3}) está <strong>bem acima</strong> → há também <strong>alcalose metabólica</strong> (diurético) → distúrbio <strong>misto</strong>.`,
          explainWrong: `24 + 3,5 × (${PaCO2} − 40)/10 = ${_c(expHCO3)}. Como o HCO₃⁻ medido (${HCO3}) é bem maior, há alcalose metabólica associada.`
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione causas que contribuam para <strong>um ou ambos os componentes</strong>: acidose respiratória crônica e alcalose metabólica. Cada carta não precisa produzir sozinha a combinação completa.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('oh_iv', 'Obesidade-hipoventilação', 'Obeso, sonolência diurna, ronco', 'PaCO₂ alto crônico, HCO₃⁻ alto', true, 'A carga mecânica torácica e o drive reduzido baixam a ventilação alveolar → retenção crônica de CO₂ → acidose respiratória crônica.', 'Fornece o componente respiratório crônico do caso.'),
            _makeCard('dpoc_iv', 'DPOC', 'Tabagista, dispneia crônica', 'PaCO₂ alto crônico', true, 'A obstrução crônica reduz a ventilação alveolar → hipercapnia crônica → acidose respiratória crônica.', 'Outra causa de hipercapnia crônica (pode coexistir com obesidade).'),
            _makeCard('diuretico_iv', 'Diurético (alça/tiazida)', 'Uso p/ edema', 'HCO₃⁻ alto, K⁺/Cl⁻ baixos', true, 'Contração de volume + RAAS → secreção distal de H⁺/K⁺ → alcalose metabólica que SOMA ao HCO₃⁻ já alto da compensação.', 'Fornece o componente de alcalose metabólica (a paciente usa diurético).'),
            _makeCard('vomitos_iv', 'Vômitos', 'Perda gástrica', 'HCO₃⁻ alto, hipocloremia', true, 'Perda de HCl → alcalose metabólica que se soma à acidose respiratória crônica.', 'Outra fonte de alcalose metabólica sobreposta.'),
            _makeCard('poshiper_iv', 'Ventilação rápida (pós-hipercapnia)', 'Correção parcial da PaCO₂', 'HCO₃⁻ residual alto', true, 'Se a PaCO₂ é parcialmente corrigida, o HCO₃⁻ alto residual se comporta como alcalose metabólica.', 'Componente metabólico iatrogênico no paciente hipercápnico.'),
            _makeCard('tep_iv', 'TEP leve', 'Dispneia súbita', 'PaCO₂ BAIXO', false, 'Hiperventilação → alcalose respiratória (PaCO₂ baixa).', 'É armadilha: PaCO₂ baixa (alcalose respiratória), oposto.'),
            _makeCard('sepse_iv', 'Sepse inicial', 'Febre, taquipneia', 'PaCO₂ baixo, lactato', false, 'Estímulo respiratório → alcalose respiratória (e depois lactato).', 'É armadilha: alcalose respiratória, não acidose respiratória.'),
            _makeCard('diarreia_iv', 'Diarreia', 'Perda fecal volumosa', 'HCO₃⁻ baixo, Cl⁻ alto', false, 'Perda fecal de HCO₃⁻ → acidose metabólica.', 'É armadilha: acidose metabólica (HCO₃⁻ baixo), não alcalose.')
          ],
          grimoire: { title: 'Acidose respiratória crônica + alcalose metabólica', body: 'PaCO₂ alta crônica (obesidade-hipoventilação, DPOC) eleva o HCO₃⁻ por compensação. Se o HCO₃⁻ está AINDA mais alto que o esperado, há alcalose metabólica somada (diurético, vômitos). Não corrigir a PaCO₂ rápido demais.' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial?',
          grimoire: { title: 'Conduta no obeso hipoventilador com dupla alteração', body: 'Investigar apneia e outras causas de hipoventilação; avaliar <strong>pressão positiva nas vias aéreas (PAP)</strong>. A ATS2019 faz recomendação condicional, com certeza muito baixa: CPAP pode ser primeira escolha no estável com AOS grave; VNI depende do contexto, incluindo insuficiência respiratória hospitalar. Rever diurético e corrigir déficits de K⁺/Cl⁻ conforme volume. Oxigênio isolado não trata a hipoventilação.' },
          options: [
            { label: 'Avaliar PAP e apneia; rever diurético e corrigir déficits de K⁺/Cl⁻', correct: true },
            { label: 'Administrar bicarbonato de sódio', correct: false },
            { label: 'Aumentar o diurético para tirar o edema', correct: false },
            { label: 'O₂ em alto fluxo isolado, sem suporte ventilatório', correct: false }
          ],
          explainCorrect: `O conjunto sugere hipoventilação relacionada à obesidade com alcalose metabólica associada: investigar apneia, excluir outras causas e escolher PAP conforme a avaliação. Rever diurético e corrigir déficits de K⁺/Cl⁻ conforme volemia. Não há indicação de bicarbonato para a alcalose; O₂ isolado não corrige a hipoventilação.`,
          explainWrong: {
            'Administrar bicarbonato de sódio': 'Adicionar base piora a alcalose metabólica e a retenção de CO₂.',
            'Aumentar o diurético para tirar o edema': 'O diurético é fonte da alcalose metabólica — aumentar pioraria.',
            'O₂ em alto fluxo isolado, sem suporte ventilatório': 'Oxigênio isolado não trata a hipoventilação. Avaliar hipoxemia, titular O₂ quando indicado e monitorar CO₂, com tratamento ventilatório conforme o contexto.'
          }
        }
      ],
      summary: `<strong>Distúrbio MISTO</strong>: acidose respiratória crônica (obesidade-hipoventilação; HCO₃⁻ esperado ${_c(expHCO3)}) + alcalose metabólica (diurético; HCO₃⁻ medido ${HCO3}, bem acima). Conduta: avaliar PAP e apneia, rever diurético e corrigir déficits de K⁺/Cl⁻ conforme volume; evitar bicarbonato. Lição: HCO₃⁻ acima do esperado na acidose respiratória crônica = alcalose metabólica associada.`
    };
  }

  function _buildMireth(){
    // Alcalose metabólica pós-HD (banho rico em bicarbonato) + acidose respiratória
    // (hipoventilação no DPOC) = MISTO. PaCO₂ acima do esperado para a alcalose.
    const HCO3 = _rand(32, 38);
    const compExpected = _r1(0.7 * HCO3 + 21);             // PaCO₂ esperada p/ alcalose metabólica
    const PaCO2 = Math.round(compExpected + _rand(8, 12)); // acima → acidose respiratória associada
    const Na   = _rand(137, 142);
    const AG   = _rand(9, 12);
    const Cl   = Na - AG - HCO3;
    const alb  = _r1(3.8 + Math.random() * 0.4);
    const K    = _r1(3.2 + Math.random() * 0.8);
    const pH = _ph(HCO3, PaCO2);
    const BE = _be(HCO3, PaCO2);
    _dbg('Mireth rolled:', { pH, PaCO2, HCO3, BE, Na, Cl, K, alb, AG, compExpected });

    return {
      narrative: `A sacerdotisa <strong>Mireth</strong>, em hemodiálise crônica e com DPOC, fica <strong>sonolenta após a sessão</strong>. O banho de diálise estava rico em bicarbonato. A gasometria mostra HCO₃⁻ muito alto.`,
      gas: { pH, PaCO2, HCO3, BE, Na, Cl, K, alb },
      acts: [
        {
          kind: 'mc',
          prompt: '<strong>Ato I — Distúrbio primário.</strong><br>Analisando pH, PaCO₂ e HCO₃⁻, qual o componente metabólico primário?',
          options: [
            { label: 'Alcalose metabólica', correct: true },
            { label: 'Acidose metabólica', correct: false },
            { label: 'Alcalose respiratória', correct: false },
            { label: 'Acidose respiratória pura', correct: false }
          ],
          explainCorrect: `HCO₃⁻ ${HCO3} (muito alto) com pH medido ${_c(pH)} → <strong>alcalose metabólica</strong> (ganho de bicarbonato pós-HD). A PaCO₂ ${PaCO2} elevada precisa ser analisada (compensação ou algo mais).`,
          explainWrong: {
            'Acidose metabólica': `Teria HCO₃⁻ baixo. Aqui o HCO₃⁻ ${HCO3} está muito alto.`,
            'Alcalose respiratória': `Teria PaCO₂ baixa. Aqui a PaCO₂ ${PaCO2} está alta.`,
            'Acidose respiratória pura': `Há acidose respiratória associada, mas o componente metabólico primário (HCO₃⁻ muito alto) é a alcalose pós-HD.`
          }
        },
        {
          kind: 'num',
          prompt: '<strong>Ato II — Compensação esperada.</strong><br>Calcule a PaCO₂ esperada pela compensação respiratória da alcalose metabólica.',
          grimoire: { title: 'Compensação respiratória — alcalose metabólica', body: '<code>PaCO₂ esperado = 0,7 × HCO₃⁻ + 21 (±5)</code><br>Se a PaCO₂ real estiver <em>bem acima</em> do esperado, há <strong>acidose respiratória</strong> sobreposta (hipoventilação).' },
          unit: 'mmHg',
          target: compExpected,
          tolerance: 5,
          explainCorrect: `PaCO₂ esperada = 0,7 × ${HCO3} + 21 = <strong>${_c(compExpected)} mmHg (±5)</strong>. A PaCO₂ real (${PaCO2}) está <strong>acima</strong> disso → há <strong>acidose respiratória</strong> associada (hipoventilação no DPOC) → distúrbio <strong>misto</strong>.`,
          explainWrong: `0,7 × ${HCO3} = ${_c(_r1(0.7*HCO3))}; + 21 = ${_c(compExpected)}. Como a PaCO₂ real (${PaCO2}) é maior, há acidose respiratória associada.`
        },
        {
          kind: 'mc',
          prompt: `<strong>Ato III — Síntese.</strong><br>HCO₃⁻ muito alto (alcalose metabólica) + PaCO₂ acima do esperado. Qual o conjunto?`,
          grimoire: { title: 'Alcalose metabólica + acidose respiratória', body: 'No dialítico com DPOC: o banho rico em bicarbonato dá <strong>alcalose metabólica</strong> e a hipoventilação (sonolência/DPOC) retém CO₂ → <strong>acidose respiratória</strong> associada. A PaCO₂ acima do esperado denuncia o componente respiratório.' },
          options: [
            { label: 'Alcalose metabólica (pós-HD) + acidose respiratória (hipoventilação)', correct: true },
            { label: 'Alcalose metabólica isolada bem compensada', correct: false },
            { label: 'Alcalose respiratória + metabólica', correct: false },
            { label: 'Acidose respiratória pura', correct: false }
          ],
          explainCorrect: `Conjunto <strong>misto</strong>: <strong>alcalose metabólica</strong> (banho rico em bicarbonato pós-HD) + <strong>acidose respiratória</strong> (hipoventilação/sonolência no DPOC), denunciada pela PaCO₂ acima do esperado.`,
          explainWrong: {
            'Alcalose metabólica isolada bem compensada': 'Se fosse isolada, a PaCO₂ não passaria tanto do esperado; o excesso indica acidose respiratória associada.',
            'Alcalose respiratória + metabólica': 'A PaCO₂ está ALTA (não baixa) — não há alcalose respiratória; há acidose respiratória.',
            'Acidose respiratória pura': 'Há também alcalose metabólica (HCO₃⁻ muito alto pelo banho de bicarbonato).'
          }
        },
        _buildCardsAct({
          prompt: '<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>Selecione <em>todas</em> as causas de alcalose metabólica relevantes em <strong>nefrologia/diálise</strong>. Não selecione causas de outro padrão.',
          instruction: 'Os mecanismos serão revelados somente após o julgamento.',
          cards: [
            _makeCard('banho_mi', 'Banho de diálise rico em bicarbonato', 'Dialítico recém-dialisado', 'HCO₃⁻ alto pós-sessão', true, 'A transferência de bicarbonato do dialisato para o sangue eleva o HCO₃⁻ → alcalose metabólica pós-HD.', 'É exatamente este caso; ajustar o bicarbonato do banho.'),
            _makeCard('citrato_mi', 'Citrato / transfusão maciça', 'Anticoagulação regional, transfusão', 'HCO₃⁻ alto', true, 'O citrato é metabolizado a bicarbonato no fígado → ganho de base → alcalose metabólica.', 'Fonte de álcali frequente em terapias dialíticas/transfusão.'),
            _makeCard('calcio_mi', 'Carbonato de cálcio / quelantes', 'Quelante de fósforo na DRC', 'HCO₃⁻ alto, cálcio alto', true, 'A carga de carbonato/álcali (ex.: síndrome leite-álcali) eleva o HCO₃⁻.', 'Quelantes alcalinos podem contribuir para a alcalose no renal crônico.'),
            _makeCard('poshiper_mi', 'Pós-hipercapnia', 'DPOC ventilado', 'HCO₃⁻ residual alto', true, 'O HCO₃⁻ retido na hipercapnia crônica persiste após a PaCO₂ cair → alcalose metabólica.', 'Pode coexistir no DPOC dialítico.'),
            _makeCard('vomitos_mi', 'Vômitos', 'Perda gástrica', 'HCO₃⁻ alto, hipocloremia', true, 'Perda de HCl → alcalose metabólica salina-responsiva.', 'Causa adicional de alcalose no paciente internado.'),
            _makeCard('diarreia_mi', 'Diarreia', 'Perda fecal volumosa', 'HCO₃⁻ baixo, Cl⁻ alto', false, 'Perda fecal de HCO₃⁻ → acidose hiperclorêmica.', 'É armadilha: causa acidose, não alcalose.'),
            _makeCard('atr4_mi', 'ATR tipo 4', 'Diabético, IECA', 'K⁺ alto, HCO₃⁻ baixo', false, 'Hipoaldosteronismo → acidose hiperclorêmica hipercalêmica.', 'É armadilha: acidose, não alcalose.'),
            _makeCard('dka_mi', 'Cetoacidose diabética', 'Hiperglicemia, Kussmaul', 'AG alto, HCO₃⁻ baixo', false, 'Cetogênese → acidose com AG alto.', 'É armadilha: acidose metabólica, oposto.')
          ],
          grimoire: { title: 'Alcalose metabólica em diálise', body: 'No dialítico, o <strong>banho rico em bicarbonato</strong> é causa comum de alcalose metabólica pós-HD; some-se citrato/transfusão, quelantes alcalinos, pós-hipercapnia e vômitos. Se há DPOC, a hipoventilação adiciona acidose respiratória.' }
        }),
        {
          kind: 'mc',
          prompt: '<strong>Ato V — Conduta clínica.</strong><br>Qual é a sua conduta inicial?',
          grimoire: { title: 'Conduta na alcalose pós-HD com hipoventilação', body: 'Reavaliar prescrição dialítica, bicarbonato do banho, volume e K⁺. Investigar sonolência e proteger via aérea. Selecionar suporte ventilatório conforme consciência, ventilação, oxigenação e contraindicações; VNI não é automática por PaCO₂ alta. A recomendação forte ERS/ATS para VNI na exacerbação de DPOC com acidose respiratória aguda não deve ser extrapolada sem avaliação a este quadro com pH preservado por distúrbio misto.' },
          options: [
            { label: 'Reavaliar o bicarbonato do banho, a ventilação e o K⁺; escolher suporte conforme o quadro', correct: true },
            { label: 'Aumentar o bicarbonato do banho na próxima sessão', correct: false },
            { label: 'Administrar bicarbonato de sódio IV', correct: false },
            { label: 'Apenas observar — está bem compensada', correct: false }
          ],
          explainCorrect: `O conjunto indica alcalose metabólica e componente respiratório acidótico. Reavaliar bicarbonato do banho, volume e K⁺; investigar sonolência e insuficiência ventilatória, protegendo a via aérea. Escolher suporte conforme estado clínico e contraindicações, sem VNI automática apenas pela PaCO₂ alta.`,
          explainWrong: {
            'Aumentar o bicarbonato do banho na próxima sessão': 'O banho rico em bicarbonato é a causa da alcalose — aumentar pioraria.',
            'Administrar bicarbonato de sódio IV': 'Adicionar base agrava a alcalose metabólica.',
            'Apenas observar — está bem compensada': 'Não é compensação: a PaCO₂ acima do esperado revela acidose respiratória (hipoventilação) — exige avaliar a ventilação.'
          }
        }
      ],
      summary: `<strong>Distúrbio MISTO</strong>: alcalose metabólica pós-HD (banho rico em bicarbonato; HCO₃⁻ ${HCO3}) + acidose respiratória (hipoventilação no DPOC; PaCO₂ ${PaCO2} acima do esperado ${_c(compExpected)}). Conduta: reduzir bicarbonato do banho + avaliar ventilação + rever K⁺. Lição: PaCO₂ acima do esperado numa alcalose metabólica = acidose respiratória associada.`
    };
  }

  // ── Casos clínicos (Fase 10: 20 casos jogáveis — Câmara completa) ─────────
  // Diagnóstico não aparece no hub (spoiler) — fica como metadata interna.
  // Desbloqueio é progressivo: um caso libera quando o anterior é concluído
  // (ver _isPlayable). Casos sem build() ficam como "Em breve".
  const CASES = [
    { id:'aldric',  caso:'Caso I',     title:'A Forja Escaldante',     character:'Ferreiro Aldric',     build:_buildAldric },
    { id:'mara',    caso:'Caso II',    title:'O Banquete Envenenado',  character:'Curandeira Mara',     build:_buildMara },
    { id:'theron',  caso:'Caso III',   title:'Sentinela das Brumas',   character:'Guarda Theron',       build:_buildTheron  },
    { id:'vance',   caso:'Caso IV',    title:'A Rota das Especiarias', character:'Mercador Vance',      build:_buildVance   },
    { id:'kael',    caso:'Caso V',     title:'O Cerco de Aço',         character:'General Kael',        build:_buildKael    },
    { id:'vorgath', caso:'Caso VI',    title:'A Taça de Cristal Verde',character:'Alquimista Vorgath',  build:_buildVorgath },
    { id:'selene',  caso:'Caso VII',   title:'O Véu Açucarado',        character:'Maga Selene',         build:_buildSelene  },
    { id:'edrin',   caso:'Caso VIII',  title:'O Cronista Urêmico',     character:'Escriba Edrin',       build:_buildEdrin   },
    { id:'liora',   caso:'Caso IX',    title:'As Lágrimas de Sal',     character:'Sacerdotisa Liora',   build:_buildLiora   },
    { id:'borius',  caso:'Caso X',     title:'O Pacto do Potássio',    character:'Alquimista Borius',   build:_buildBorius  },
    { id:'isolde',  caso:'Caso XI',    title:'A Flauta dos Túbulos',   character:'Flautista Isolde',    build:_buildIsolde  },
    { id:'corvin',  caso:'Caso XII',   title:'A Coroa de Sal',         character:'Nobre Corvin',        build:_buildCorvin  },
    { id:'ophelia', caso:'Caso XIII',  title:'O Sino do Salgueiro',    character:'Herborista Ophelia',  build:_buildOphelia },
    { id:'helena',  caso:'Caso XIV',   title:'A Sacerdotisa do Fígado',character:'Sacerdotisa Helena',  build:_buildHelena  },
    { id:'brann',   caso:'Caso XV',    title:'O Intestino Curto',      character:'Viajante Brann',      build:_buildBrann   },
    { id:'nara',    caso:'Caso XVI',   title:'A Máscara do Dragão',    character:'Guerreira Nara',      build:_buildNara    },
    { id:'galen',   caso:'Caso XVII',  title:'A Praga do Mercado',     character:'Mercador Galen',      build:_buildGalen   },
    { id:'maelis',  caso:'Caso XVIII', title:'A Água do Mar',          character:'Escudeira Maelis',    build:_buildMaelis  },
    { id:'ivar',    caso:'Caso XIX',   title:'O Gigante Adormecido',   character:'Gigante Ivar',        build:_buildIvar    },
    { id:'mireth',  caso:'Caso XX',    title:'A Hemodiálise Lunar',    character:'Sacerdotisa Mireth',  build:_buildMireth  }
  ];
  // Helper p/ telas internas que ainda referenciam o "chapter" antigo.
  function _chapterOf(meta){ return `${meta.caso} — ${meta.title}`; }
  function _abHeaderHTML(){
    return `<div class="ab-header-actions"><button type="button" class="ab-close" data-ab-close aria-label="Sair da Câmara">✕</button></div>`;
  }
  function _abRenderCard(card, html, caseId){
    // Undo presentation moves while their original context still owns the scene.
    window.NQChamberExpansion?.unmount(card.closest('#' + AB_OVERLAY_ID));
    const previous = card.querySelector('[data-ab-case-scene]');
    const keep = previous?.dataset.abCaseScene === caseId ? previous : null;
    if (keep) keep.remove();
    card.innerHTML = html;
    if (keep) card.querySelector('[data-ab-case-scene]')?.replaceWith(keep);
    const passage = document.createElement('span');
    passage.className = 'ab-scene-passage';
    passage.setAttribute('aria-hidden', 'true');
    card.append(passage);
    window.NQChamberArt?.hydrateScenes(card);
  }

  function _abFullAccess(user) {
    return !!user?.id && user.app_metadata?.chamber_all_cases === true;
  }
  // A autorização vem da conta. A campanha salva não é uma permissão.
  window.canEnterChamber = () => _abFullAccess(window.authUser) && !window.NQExperience?.study;
  function _isPlayable(meta) {
    return window.canEnterChamber() && typeof meta.build === 'function';
  }

  // ── Página ─────────────────────────────────────────────────────────────
  //
  // A Câmara era uma camada fixa (diálogo) sobre o jogo. O comentário de
  // _bindOverlayEvents prometia fechar SOMENTE pelo ✕, para não perder um caso
  // no meio do raciocínio — mas o envoltório de diálogo (15.28) ligou o Escape
  // ao ✕, e um Escape no Ato III descartava o caso inteiro. Agora é página
  // (nqPaginaPropria): o Escape só fecha no hub e no resumo, quando não há
  // nada a perder; dentro de um caso, sair é sempre um botão.
  function _abPagina(){
    const aberta = document.getElementById(AB_OVERLAY_ID);
    if (aberta && aberta._abFechar && _abCurrent(aberta)) return aberta;
    if (aberta) _abFechar(aberta);
    const { pagina, fechar } = nqPaginaPropria(AB_OVERLAY_ID, 'Câmara do Equilíbrio', {
      classe: 'acid-base-overlay acid-base-page',
      aoTeclar: e => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        if (pagina.dataset.abTela === 'santuario') { _abReturnFromSanctuary(); return; }
        if (pagina.dataset.abTela === 'hub' && _abCloseLockedDestination(pagina)) return;
        if (pagina.dataset.abTela === 'hub' && _abHideMapHint(pagina)) return;
        if (pagina.dataset.abTela !== 'caso') _abFechar(pagina);
      },
    });
    pagina._abFechar = fechar;
    pagina._abBinding = window.NQPilot?.captureBinding();
    _bindOverlayEvents(pagina);
    return pagina;
  }
  function _abFechar(overlay, options){ window.NQChamberExpansion?.unmount(overlay); window.closeProfilePopup?.(); window.NQChamberMotion?.unmount(); overlay._abFechar ? overlay._abFechar(options) : overlay.remove(); }
  // Cada tela é redesenhada inteira: o foco vai para o título (ou para o
  // campo/próximo passo), senão cai no body a cada ato.
  function _abFocar(card, sel){
    const alvo = card.querySelector(sel);
    if (!alvo) return;
    if (!alvo.matches('button, input')) alvo.setAttribute('tabindex', '-1');
    alvo.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
    // Em telas estreitas, o contexto pode ocupar a primeira dobra inteira.
    // O foco do novo ato precisa ficar visível sem depender de rolagem manual.
    if (alvo.getBoundingClientRect().bottom > window.innerHeight) {
      alvo.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
    }
  }

  function _abReturnToHub(overlay, button, fromIntro){
    if (!_abCurrent(overlay) || !button?.isConnected || !overlay.contains(button)) return;
    if (fromIntro ? !button.closest('.ab-body--intro') || overlay.dataset.abTela !== 'caso'
      : !button.closest('.ab-summary-view') || overlay.dataset.abTela !== 'resumo') return;
    window.NQChamberWorkspace?.restoreHubOrigin(overlay);
    showAcidBaseMinigame();
  }

  // ── UI: Hub (lista de casos) ───────────────────────────────────────────
  function _abCloseLockedDestination(overlay){
    const notice = overlay.querySelector('#abLockedDestination:not([hidden])');
    if (!notice?.getClientRects().length) return false;
    const marker = overlay.querySelector('.ab-campaign-map [aria-expanded="true"]');
    notice.hidden = true;
    if (marker) {
      marker.setAttribute('aria-expanded', 'false');
      marker.focus({ preventScroll: true });
      marker.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    }
    return true;
  }

  function _abInspectLockedDestination(overlay, marker){
    if (overlay.dataset.abTela !== 'hub') return;
    const index = CASES.findIndex(meta => meta.id === marker.dataset.abRouteLocked);
    const destination = CASES[index];
    const notice = overlay.querySelector('#abLockedDestination');
    const isGate = marker.hasAttribute('data-ab-sanctuary');
    if ((!destination && !isGate) || !notice) return;
    const previousMarker = overlay.querySelector('.ab-campaign-map [aria-expanded="true"]');
    if (previousMarker === marker && _abCloseLockedDestination(overlay)) return;

    const required = CASES[index - 1];
    previousMarker?.setAttribute('aria-expanded', 'false');
    notice.querySelector('#abLockedDestinationTitle').textContent = isGate ? 'Câmara do Equilíbrio' : `${destination.caso} — ${destination.title}`;
    notice.querySelector('#abLockedDestinationPatient').textContent = isGate ? 'Destino final da jornada' : destination.character;
    notice.querySelector('#abLockedDestinationRequirement').textContent = isGate ? `Conclua os ${CASES.length} atendimentos do mapa para entrar no santuário.` : required && typeof destination.build === 'function'
      ? `Conclua o ${required.caso} — ${required.title} para liberar este atendimento.`
      : 'Este atendimento ainda não está disponível.';
    marker.setAttribute('aria-expanded', 'true');
    notice.hidden = false;
    notice.focus({ preventScroll: true });
    notice.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }

  function _abReturnFromSanctuary(){
    showAcidBaseMinigame();
    const overlay = document.getElementById(AB_OVERLAY_ID);
    const overview = overlay?.querySelector('.nql-hub-nav [role="tab"]');
    if (overview?.getAttribute('aria-selected') === 'false') overview.click();
    const gate = overlay?.querySelector('.ab-atlas-gate');
    gate?.focus({ preventScroll: true });
    gate?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }

  function _abEnterSanctuary(overlay, origin){
    const completed = new Set(_loadProgress(overlay._abBinding).completed || []);
    if (!CASES.every(meta => completed.has(meta.id))) {
      if (origin.closest('.ab-campaign-map')) _abInspectLockedDestination(overlay, origin);
      else showAcidBaseMinigame();
      return;
    }
    overlay.dataset.abTela = 'santuario';
    delete overlay.dataset.abCaseId;
    const card = overlay.querySelector('.ab-card');
    _abRenderCard(card, `${_abHeaderHTML()}
      <div class="ab-scroll ab-sanctuary">
        <div class="ab-sanctuary-copy">
          <p class="ab-sanctuary-chapter">Destino final da jornada</p>
          <h1 class="ab-title">Câmara do Equilíbrio</h1>
          <p>Os portões se abriram. Você atendeu os ${CASES.length} pacientes do reino.</p>
          <div class="ab-sanctuary-actions">
            <button type="button" class="ab-btn-primary" data-ab-sanctuary-map>Revisitar o mapa</button>
            <button type="button" class="ab-btn-secondary" data-ab-exit-game>Voltar ao jogo</button>
          </div>
          <div data-ab-flashcard-archive></div>
        </div>
      </div>`);
    window.NQChamberFlashcards?.mountCollection?.(card.querySelector('[data-ab-flashcard-archive]'), CASES);
    window.NQChamberWorkspace?.mount(overlay);
    _abFocar(card, '.ab-title');
  }

  function _abHideMapHint(overlay){
    const hint = overlay.querySelector('.ab-map-hint:not([hidden])');
    if (!hint) return false;
    hint.hidden = true;
    return true;
  }

  function _abShowMapHint(button){
    const map = button.closest('.ab-campaign-map');
    const hint = map?.querySelector('.ab-map-hint');
    if (!hint || map.querySelector('[aria-expanded="true"]')) return;
    hint.querySelector('strong').textContent = button.dataset.abHintTitle;
    hint.querySelector('span').textContent = button.dataset.abHint;
    hint.hidden = false;
    const parent = map.getBoundingClientRect(), anchor = button.getBoundingClientRect();
    const box = hint.getBoundingClientRect();
    const left = anchor.left - parent.left, top = anchor.top - parent.top;
    let x = left + (anchor.width - box.width) / 2;
    let y = top >= box.height ? top - box.height + 1 : top + anchor.height - 1;
    if (button.hasAttribute('data-ab-sanctuary')) {
      const right = left + anchor.width - 1;
      if (left >= box.width || right + box.width <= parent.width) {
        x = left >= box.width ? left - box.width + 1 : right;
        y = top + (anchor.height - box.height) / 2;
      }
    }
    hint.style.left = Math.max(4, Math.min(x, parent.width - box.width - 4)) + 'px';
    hint.style.top = Math.max(2, Math.min(y, parent.height - box.height - 2)) + 'px';
  }

  function showAcidBaseMinigame(){
    if (!window.canEnterChamber()) return;
    const progress = _loadProgress();
    const completed = new Set(progress.completed || []);
    // Display derives from the catalog; it never grants access or writes progress.
    const completedCount = CASES.filter(c => completed.has(c.id)).length;
    const nextCase = CASES.find(c => !completed.has(c.id) && _isPlayable(c, completed));
    // Coordinates are percentages of the tabletop. The same stations follow
    // a shorter, winding itinerary when the atlas is held vertically.
    // Nos trechos quase verticais, reserve pelo menos 30% dos 150px de altura
    // mínima para que os alvos de toque de 44px não se interceptem.
    const landscape = [[5,60],[11,40],[17,38],[23,56],[29,73],[35,77],[41,68],[45,37],[51,24],[57,23],
      [63,24],[67,54],[60,72],[67,84],[74,80],[77,50],[81,20],[87,14],[93,24],[94,56],[96,88]];
    const portrait = [[11,11],[30,9],[49,11],[68,9],[89,11],[89,31],[69,29],[49,31],[30,29],[11,31],
      [11,51],[30,49],[49,51],[68,49],[89,51],[89,71],[69,69],[49,71],[30,69],[11,71],[22,90]];
    const itinerary = points => {
      let path = `M ${points[0].join(' ')}`;
      for (let i = 1; i < points.length; i++) {
        const [x, y] = points[i], [px, py] = points[i - 1];
        const middle = (px + x) / 2;
        path += ` C ${middle} ${py} ${middle} ${y} ${x} ${y}`;
      }
      return path;
    };
    const routeArt = (points, orientation) => {
      const road = itinerary(points);
      const reached = completedCount === CASES.length ? points.length : nextCase ? CASES.indexOf(nextCase) + 1 : completedCount;
      const traveled = reached > 1 ? `<path class="ab-route-traveled" d="${itinerary(points.slice(0, reached))}"/>` : '';
      return `<svg class="ab-atlas-route ab-atlas-route--${orientation}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path class="ab-route-shadow" d="${road}"/><path class="ab-route-ahead" d="${road}"/>${traveled}
      </svg>`;
    };
    const caseStates = new Set();
    const map = CASES.map((c, index) => {
      const done = completed.has(c.id);
      const playable = _isPlayable(c, completed);
      const next = c === nextCase;
      const stateClass = done ? 'is-complete' : next ? 'is-next' : playable ? 'is-available' : 'is-locked';
      caseStates.add(stateClass);
      const status = done ? 'Concluído' : next ? 'Próximo atendimento' : playable ? 'Disponível' : 'Bloqueado';
      const title = c.title.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
      const hint = `data-ab-hint-title="${title}" data-ab-hint="${c.character} · ${status}"`;
      const number = `<span aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>`;
      const label = `aria-label="${c.caso} — ${title} — ${c.character} — ${status}${playable ? '' : ' · Ver requisito'}"`;
      const [x, y] = landscape[index], [tx, ty] = portrait[index];
      const position = `--ab-x:${x}%;--ab-y:${y}%;--ab-tx:${tx}%;--ab-ty:${ty}%`;
      return `<li class="${stateClass}" style="${position}">${playable
        ? `<button class="ab-campaign-node" type="button" data-ab-map-case="${c.id}" ${hint} ${label}${next ? ' aria-current="step"' : ''}>${number}</button>`
        : `<button class="ab-campaign-node" type="button" data-ab-route-locked="${c.id}" ${hint} ${label} aria-controls="abLockedDestination" aria-expanded="false">${number}</button>`}</li>`;
    }).join('');
    const mapKey = [
      ['is-next', 'Próximo'], ['is-complete', 'Concluído'],
      ['is-available', 'Disponível'], ['is-locked', 'Bloqueado']
    ].filter(([state]) => caseStates.has(state))
      .map(([state, label]) => `<li class="${state}">${label}</li>`).join('');
    const nextPortrait = nextCase && window.NQChamberArt?.portraits?.[nextCase.id];
    const portraitHTML = nextPortrait?.approved && nextPortrait.src === nextPortrait.expectedSource ? `
      <figure class="ab-next-portrait" aria-hidden="true">
        <img src="${nextPortrait.src}" alt="" width="${nextPortrait.width}" height="${nextPortrait.height}" decoding="async" loading="lazy">
      </figure>` : '';
    const nextHTML = nextCase ? `
      ${portraitHTML}
      <div class="ab-next-identity">
        <div class="ab-next-label">Próximo atendimento <span class="ab-next-number">${nextCase.caso}</span></div>
        <h2 id="abHubNextTitle">${nextCase.title}</h2>
        <p class="ab-next-patient">${nextCase.character}</p>
      </div>
      <button type="button" class="ab-btn-primary" data-ab-next="${nextCase.id}" aria-describedby="abHubNextTitle">Iniciar caso</button>` : `
      <div class="ab-next-identity">
        <div class="ab-next-label">Percurso concluído</div>
        <h2 id="abHubNextTitle">O equilíbrio foi restaurado</h2>
        <p class="ab-next-patient">Os portões da Câmara estão abertos.</p>
      </div>
      <button type="button" class="ab-btn-primary" data-ab-sanctuary>Entrar na Câmara</button>`;
    try { if (typeof _track === 'function') _track('minigame_acid_base_opened', {}); } catch {}

    const cardsHTML = CASES.map((c, idx) => {
      const isDone = completed.has(c.id);
      const hasBuild = typeof c.build === 'function';
      const playable = _isPlayable(c, completed);
      // Bloqueado por sequência: tem build, mas o caso anterior não foi concluído.
      const lockedBySeq = hasBuild && !playable;
      const stateClass = !playable ? 'ab-case-locked' : (isDone ? 'ab-case-done' : 'ab-case-ready');
      const cta = !hasBuild
        ? '🔒 Em breve'
        : (lockedBySeq ? '🔒 Conclua o caso anterior'
        : (isDone ? '↻ Jogar novamente' : '▶ Jogar'));
      const doneBadge = (playable && isDone) ? '<div class="ab-case-done-flag" title="Concluído" aria-label="Concluído">✓</div>' : '';
      const action = playable ? `data-ab-case="${c.id}"` : '';
      return `
        <button type="button" class="ab-case ${stateClass}" ${action} ${playable?'':'disabled'}>
          ${doneBadge}
          <div class="ab-case-num">${c.caso}</div>
          <div class="ab-case-title">${c.title}</div>
          <div class="ab-case-char">${c.character}</div>
          <div class="ab-case-cta">${cta}</div>
        </button>`;
    }).join('');

    const overlay = _abPagina();
    overlay.dataset.abTela = 'hub';
    delete overlay.dataset.abCaseId;
    overlay.innerHTML = `
      <div class="ab-card">
        ${_abHeaderHTML()}
        <div class="ab-scroll">
          <div class="ab-hub">
            <div class="ab-hub-layout">
            <div class="ab-hub-stage">
            <div class="ab-hub-banner">
            <div class="ab-hub-copy">
            <h1 class="ab-title">Câmara do Equilíbrio</h1>
            <div class="ab-hub-progress">
              <span><strong>${completedCount}</strong> de ${CASES.length} casos concluídos</span>
              <progress max="${CASES.length}" value="${completedCount}" aria-label="Casos concluídos" aria-valuetext="${completedCount} de ${CASES.length}"></progress>
            </div>
            </div>
            ${window.NQChamberArt?.sceneHTML() || ''}
            <div class="ab-hub-opening">
            <aside class="ab-next-case" aria-labelledby="abHubNextTitle">
              ${nextHTML}
            </aside>
            </div>
            </div>
            <nav class="ab-campaign-map" aria-label="Mapa dos casos">
              <div class="ab-atlas-key">
                <h2>Jornada para a Câmara do Equilíbrio</h2>
                <ul aria-label="Legenda dos casos">${mapKey}</ul>
              </div>
              <div class="ab-atlas-land">
                ${routeArt(landscape, 'wide')}${routeArt(portrait, 'touch')}
                <ol class="ab-campaign-track">${map}</ol>
                <button type="button" class="ab-atlas-gate" data-ab-sanctuary
                  aria-label="Câmara do Equilíbrio — destino final — ${completedCount === CASES.length ? 'entrar' : 'ver requisito'}"
                  style="--ab-gate-x:${landscape.at(-1)[0]}%;--ab-gate-y:${landscape.at(-1)[1]}%;--ab-gate-tx:${portrait.at(-1)[0]}%;--ab-gate-ty:${portrait.at(-1)[1]}%"
                  data-ab-hint-title="Câmara do Equilíbrio" data-ab-hint="${completedCount === CASES.length ? 'Portões abertos · Entrar' : 'Conclua os ' + CASES.length + ' casos para entrar'}"
                  ${completedCount === CASES.length ? '' : 'aria-expanded="false" aria-controls="abLockedDestination"'}>
                  <svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5">
                    <path d="M4 33h32M8 31V17l12-11 12 11v14M12 31V18l8-8 8 8v13M20 2v4"/>
                    <path class="ab-gate-leaf ab-gate-leaf--left" d="M13 31V19l6-6v18Zm3-9v6"/>
                    <path class="ab-gate-leaf ab-gate-leaf--right" d="M27 31V19l-6-6v18Zm-3-9v6"/>
                  </svg>
                  <span>Câmara do Equilíbrio</span>
                </button>
              </div>
              <div class="ab-map-hint" aria-hidden="true" hidden><strong></strong><span></span></div>
              <section id="abLockedDestination" class="ab-route-notice" aria-labelledby="abLockedDestinationTitle" aria-describedby="abLockedDestinationPatient abLockedDestinationRequirement" tabindex="-1" hidden>
                <div class="ab-route-notice-heading">
                  <div>
                    <p class="ab-route-notice-status">Destino bloqueado</p>
                    <h3 id="abLockedDestinationTitle"></h3>
                    <p id="abLockedDestinationPatient"></p>
                  </div>
                  <button type="button" data-ab-route-close aria-label="Fechar chamado">Fechar</button>
                </div>
                <p id="abLockedDestinationRequirement"></p>
              </section>
            </nav>
            <div class="ab-hub-heading">
            <details class="ab-hub-about"><summary>O que você vai praticar</summary>
            <p class="ab-lead">${CASES.length} casos clínicos do reino aguardam diagnóstico ácido-base. Domine a fórmula de Winter, o ânion gap (e sua correção pela albumina), a delta ratio, o cloreto e o pH urinário, os distúrbios mistos e triplos e o gap osmolar para restaurar o equilíbrio.</p>
            </details>
            </div>
            </div>
            <div class="ab-collection-heading">
              <h2>Casos clínicos</h2>
            </div>
            <div class="ab-grid">${cardsHTML}</div>
            <p class="ab-desktop-only ab-hub-note">Conclua um caso para liberar o próximo. Os casos concluídos podem ser repetidos com novos valores.</p>
            </div>
          </div>
        </div>
        <span class="ab-scene-passage" aria-hidden="true"></span>
      </div>`;
    overlay.querySelector('.ab-hub-banner [data-ab-lab]')?.insertAdjacentHTML('beforeend', `
      <span class="ab-hub-optics" aria-hidden="true">
        <span class="ab-hub-optics-plane">
          <span class="ab-hub-flask ab-hub-flask--cyan"></span>
          <span class="ab-hub-flask ab-hub-flask--amber"></span>
        </span>
      </span>`);
    _abFocar(overlay, '.ab-title');
    const preview = overlay.querySelector('.ab-next-portrait img');
    if (preview) {
      const removePreview = () => preview.closest('.ab-next-portrait')?.remove();
      if (preview.complete && !preview.naturalWidth) removePreview();
      else preview.addEventListener('error', removePreview, { once: true });
    }
    window.NQChamberArt?.hydrateScenes(overlay);
    window.NQChamberWorkspace?.mount(overlay);
  }

  function _bindOverlayEvents(overlay){
    overlay.addEventListener('pointerover', e => {
      const pin = e.target.closest('[data-ab-hint]');
      // Ao voltar pelo toque, o WebKit pode simular um mouse sobre o mapa recém-criado.
      if (pin && e.pointerType !== 'touch' && matchMedia('(any-hover: hover)').matches) _abShowMapHint(pin);
    });
    overlay.addEventListener('pointerout', e => {
      if (!e.target.closest('[data-ab-hint],.ab-map-hint')) return;
      if (!e.relatedTarget?.closest?.('[data-ab-hint],.ab-map-hint')) _abHideMapHint(overlay);
    });
    overlay.addEventListener('focusin', e => {
      const pin = e.target.closest('[data-ab-hint]');
      if (pin?.matches(':focus-visible')) _abShowMapHint(pin);
      else _abHideMapHint(overlay);
    });
    overlay.addEventListener('focusout', e => {
      if (e.target.closest('[data-ab-hint]')) _abHideMapHint(overlay);
    });
    // Dentro de um caso, fecha SOMENTE pelo botão (sem Escape) para não
    // perder progresso de um ato no meio do raciocínio por engano.
    overlay.addEventListener('click', e => {
      if (!_abCurrent(overlay)) return;
      const t = e.target;
      _abHideMapHint(overlay);
      if (t.closest('[data-ab-sanctuary]')) { _abEnterSanctuary(overlay, t.closest('[data-ab-sanctuary]')); return; }
      if (t.closest('[data-ab-sanctuary-map]')) { _abReturnFromSanctuary(); return; }
      if (t.closest('[data-ab-exit-game]')) { _abFechar(overlay); return; }
      if (t.closest('[data-ab-close]')) { _abFechar(overlay); return; }
      if (t.closest('[data-ab-route-close]')) { _abCloseLockedDestination(overlay); return; }
      const marker = t.closest('[data-ab-route-locked]');
      if (marker) { _abInspectLockedDestination(overlay, marker); return; }
      const caseBtn = t.closest('[data-ab-case], [data-ab-next], [data-ab-map-case]');
      if (caseBtn){
        const id = caseBtn.dataset.abCase || caseBtn.dataset.abNext || caseBtn.dataset.abMapCase;
        const c = CASES.find(x => x.id === id);
        const completed = new Set((_loadProgress(overlay._abBinding).completed) || []);
        if (c && _isPlayable(c, completed)) {
          window.NQChamberWorkspace?.rememberHubOrigin(overlay, caseBtn);
          _startCase(overlay, c);
        }
      }
    });
  }

  // ── UI: Caso (atos sequenciais — nº variável por caso) ──────────────────
  function _startCase(overlay, meta){
    if (!_abCurrent(overlay)) return;
    if (typeof meta.build !== 'function') return;
    // Cada partida sorteia uma instância nova: gas + atos + alvos
    // (Winter, AG) recalculados, mantendo a narrativa e os tipos de acto.
    const instance = meta.build();
    // MC tem uma apresentação por instância/ato. Os objetos autorais continuam
    // ligados ao gabarito; rever um ato reutiliza a mesma ordem e identidade.
    instance.acts = instance.acts.map((act, actIdx) => {
      if (act.kind !== 'mc') return act;
      const authored = {
        id: `${meta.id}:${actIdx}`, q: act.prompt || '',
        o: act.options.map(option => option.label),
        a: act.options.findIndex(option => option.correct), e: act.explainCorrect || ''
      };
      const presentation = window.NQAnswers ? window.NQAnswers.present(authored) : authored;
      if (!presentation) return null;
      const order = presentation._answerPresentation?.order || act.options.map((_, i) => i);
      return {
        ...act,
        options: order.map((authoredIndex, displayIndex) => ({
          ...act.options[authoredIndex], authoredIndex,
          optionId: window.NQAnswers ? window.NQAnswers.optionId(presentation, displayIndex) : null
        })),
        _mcPresentation: presentation
      };
    });
    if (instance.acts.some(act => !act)) {
      if (typeof _toast === 'function') _toast('Não foi possível conferir as alternativas deste caso.', 'warning');
      return;
    }
    // chapter (= "Caso I — Título") + título visível (= personagem) consolidados
    // p/ que o header e o summary continuem usando kase.chapter / kase.title.
    const kase = Object.assign({}, meta, instance, {
      chapter: _chapterOf(meta),
      title: meta.character
    });
    try { if (typeof _track === 'function') _track('minigame_acid_base_case_started', { case: kase.id }); } catch {}
    const sess = { actIdx: 0, grimoireUses: 0, wrongAttempts: 0, numericDrafts: new Map() };
    overlay.dataset.abTela = 'caso';
    overlay.dataset.abCaseId = meta.id;
    _renderIntro(overlay, kase, sess);
  }

  // Header compartilhado: caso + gasometria sempre visível em todas as telas.
  function _contextHeaderHTML(kase){
    const g = kase.gas;
    return `
      <div class="ab-context">
        ${window.NQChamberArt?.sceneHTML(kase.id) || ''}
        <div class="ab-patient-heading">
        ${window.NQChamberArt?.portraitHTML(kase.id) || ''}
        <div class="ab-patient-identity">
        <div class="ab-ornament">${kase.chapter}</div>
        <h1 class="ab-title">${kase.title}</h1>
        </div>
        </div>
        <p class="ab-narrative">${kase.narrative}</p>
        <div class="ab-gas-grid">
          <section class="ab-lab-group" aria-label="Gasometria"><h2>Gasometria</h2>
          <div class="ab-gas"><span>pH</span><strong>${_c(g.pH)}</strong></div>
          <div class="ab-gas"><span>PaCO₂</span><strong>${g.PaCO2}</strong><em>mmHg</em></div>
          <div class="ab-gas"><span>HCO₃⁻</span><strong>${g.HCO3}</strong><em>mEq/L</em></div>
          <div class="ab-gas"><span>BE</span><strong>${g.BE}</strong><em>mEq/L</em></div>
          </section>
          <section class="ab-lab-group" aria-label="Exames complementares"><h2>Exames complementares</h2>
          <div class="ab-gas"><span>Na⁺</span><strong>${g.Na}</strong><em>mEq/L</em></div>
          <div class="ab-gas"><span>Cl⁻</span><strong>${g.Cl}</strong><em>mEq/L</em></div>
          <div class="ab-gas"><span>K⁺</span><strong>${_c(g.K)}</strong><em>mEq/L</em></div>
          <div class="ab-gas"><span>Albumina</span><strong>${_c(g.alb)}</strong><em>g/dL</em></div>
          </section>
        </div>
      </div>`;
  }

  const _ACT_KIND_LABELS = {
    mc: 'Decisão clínica',
    num: 'Análise numérica',
    cards: 'Conselho de Diagnósticos'
  };

  function _renderIntro(overlay, kase, sess){
    if (!_abCurrent(overlay)) return;
    const card = overlay.querySelector('.ab-card');
    // Preview interaction formats only. Clinical headings can reveal earlier answers.
    const route = kase.acts.map((act, index) => `
      <li>
        <span class="ab-intro-step-number" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
        <strong>${_ACT_KIND_LABELS[act.kind]}</strong>
      </li>`).join('');
    _abRenderCard(card, `
      ${_abHeaderHTML()}
      <div class="ab-scroll ab-arrival">
        ${_contextHeaderHTML(kase)}
        <div class="ab-body ab-body--intro">
          <div class="ab-intro-actions">
            <button type="button" class="ab-btn-primary" data-ab-start-acts>Iniciar Diagnóstico em ${kase.acts.length} Atos →</button>
            <button type="button" class="ab-btn-secondary" data-ab-intro-back>Voltar à Câmara</button>
          </div>
        </div>
        <section class="ab-intro-preview" aria-labelledby="abIntroRouteTitle">
          <h2 id="abIntroRouteTitle">Seu percurso</h2>
          <ol class="ab-intro-route">${route}</ol>
        </section>
      </div>`, kase.id);
    const context = card.querySelector('.ab-context');
    const stage = document.createElement('div');
    stage.className = 'ab-arrival-stage';
    stage.append(...context.querySelectorAll(':scope > .ab-case-scene, :scope > .ab-patient-heading, :scope > .ab-narrative'));
    stage.append(card.querySelector('.ab-body--intro'));
    context.prepend(stage);
    window.NQChamberArt?.hydrate(card);
    const back = card.querySelector('[data-ab-intro-back]');
    back.onclick = () => _abReturnToHub(overlay, back, true);
    card.querySelector('[data-ab-start-acts]').onclick = () => _renderAct(overlay, kase, sess);
    _abFocar(card, '.ab-title');
    card.querySelector('[data-ab-close]').onclick = () => _abFechar(overlay);
    window.NQChamberWorkspace?.mount(overlay);
  }

  // One decision at a time. Persist the cursor separately from the scored selection.
  function _councilHTML(act, result) {
    const reviewed = result?.confirmed;
    const selected = new Set(result?.selectedIds);
    const misses = reviewed && act.cards.filter(c => selected.has(c.id) !== c.correct).length;
    return `<section class="ab-council" aria-label="Diagnóstico diferencial">
      <div class="ab-council-head">
        <strong ${reviewed ? 'id="abFeedbackOutcome"' : ''}>${reviewed
          ? (misses ? misses + ' a rever' : 'Todas as decisões corretas')
          : 'Decida uma por vez'}</strong>
        <span class="ab-council-count" role="status" aria-live="polite" aria-atomic="true"></span>
      </div>
      <nav class="ab-council-steps" aria-label="Hipóteses do Conselho">
        ${act.cards.map((_, i) => `<button type="button" data-ab-hypothesis="${i}">${i+1}</button>`).join('')}
      </nav>
      <article class="ab-hypothesis" tabindex="-1" ${reviewed ? 'aria-describedby="abVerdict abFeedbackOutcome"' : ''} aria-labelledby="abHypothesisTitle"></article>
      ${reviewed ? `<div class="ab-council-turn">
          <button type="button" data-ab-prev>← Anterior</button>
          <button type="button" data-ab-forward>Próxima hipótese →</button>
        </div>
        <div data-ab-case-physiology></div>
        <details class="ab-council-report"><summary>Resumo das decisões</summary>${_cardsFeedback(act, result).html}</details>`
        : `<div class="ab-council-decide">
          <button type="button" data-ab-exclude>Descartar</button>
          <button type="button" data-ab-include>Incluir</button>
        </div>
        <div class="ab-council-check">
          <button type="button" data-ab-cards-clear>Recomeçar seleção</button>
          <button type="button" class="ab-btn-primary" data-ab-cards-submit hidden>Conferir Conselho</button>
          <small>${act.instruction || ''}</small>
        </div>`}
    </section>`;
  }

  function _mountCouncil(card, overlay, kase, sess) {
    const index = sess.actIdx;
    const act = kase.acts[index];
    const result = sess.cardResults[index];
    const sel = sess.cardSel[index];
    const deck = card.querySelector('.ab-council');
    const sheet = deck.querySelector('.ab-hypothesis');
    const count = deck.querySelector('.ab-council-count');
    const steps = [...deck.querySelectorAll('[data-ab-hypothesis]')];
    const submit = deck.querySelector('[data-ab-cards-submit]');
    const reviewed = !!result?.confirmed;
    const states = sess.council ||= {};
    const state = states[index] ||= { cursor: 0, decided: new Set() };
    const missed = c => sel.has(c.id) !== c.correct;
    const isCurrent = () => _abCurrent(overlay) && deck.isConnected && sess.actIdx === index;

    function show(i, focus = false) {
      if (!isCurrent() || !act.cards[i]) return;
      state.cursor = i;
      if (reviewed) state.reviewIndex = i;
      const c = act.cards[i];
      const done = state.decided.size === steps.length;
      steps.forEach((button, n) => {
        const {id} = act.cards[n];
        const status = reviewed ? (missed(act.cards[n]) ? 'rever' : 'acerto')
          : !state.decided.has(id) ? 'pendente' : sel.has(id) ? 'incluída' : 'descartada';
        button.dataset.decision = status;
        button.setAttribute('aria-label', `Hipótese ${n + 1}, ${status}`);
        if (n === i) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
      });
      count.textContent = reviewed ? `Hipótese ${i+1} de ${steps.length}` :
        `${state.decided.size} de ${steps.length} avaliadas · ${sel.size} ${sel.size === 1 ? 'incluída' : 'incluídas'}`;
      sheet.dataset.abCardId = c.id;
      const heading = `<h3 id="abHypothesisTitle">${c.title}</h3>`;
      const clues = `<dl><div><dt>Pista clínica</dt><dd>${c.pre.clinical}</dd></div>
        <div><dt>Laboratório</dt><dd>${c.pre.lab}</dd></div></dl>`;
      if (reviewed) {
        const chosen = sel.has(c.id);
        sheet.dataset.result = missed(c) ? 'review' : 'right';
        const verdict = c.correct
          ? (chosen ? 'Incluída corretamente' : 'Faltou incluir')
          : (chosen ? 'Deveria ser descartada' : 'Descartada corretamente');
        // Preserve the authored chain verbatim. Break only at explicit causal arrows.
        const chain = c.reveal.mechanism.split(/\s*→\s*/);
        sheet.innerHTML = `<span id="abVerdict" class="ab-verdict">${verdict}</span>${heading}
          <p class="ab-council-why">${c.reveal.why}</p>
          <h4>Como acontece</h4><ol class="ab-causal-chain">${chain.map(part => `<li>${part}</li>`).join('')}</ol>
          <details><summary>Rever as pistas</summary>${clues}</details>`;
        deck.querySelector('[data-ab-prev]').disabled = i === 0;
        deck.querySelector('[data-ab-forward]').disabled = i === steps.length - 1;
      } else {
        sheet.innerHTML = heading + clues;
        const decided = state.decided.has(c.id);
        deck.querySelector('[data-ab-include]').setAttribute('aria-pressed', String(decided && sel.has(c.id)));
        deck.querySelector('[data-ab-exclude]').setAttribute('aria-pressed', String(decided && !sel.has(c.id)));
        deck.querySelector('[data-ab-cards-clear]').disabled = !state.decided.size;
        submit.hidden = !done;
        deck.querySelector('.ab-council-check small').hidden = done;
      }
      if (focus) {
        sheet.focus({preventScroll: true});
        const bounds = sheet.getBoundingClientRect();
        const actions = deck.querySelector('.ab-council-decide, .ab-council-turn').getBoundingClientRect();
        if (bounds.top < 0 || actions.bottom > innerHeight) {
          sheet.scrollIntoView({block:'start', behavior:'instant'});
        }
      }
    }

    steps.forEach((button, i) => {
      button.onclick = () => show(i, true);
      button.onkeydown = event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const target = {ArrowLeft:i-1, ArrowRight:i+1, Home:0, End:steps.length-1}[event.key];
        if (!steps[target]) return;
        event.preventDefault();
        show(target);
        steps[target].focus();
      };
    });
    if (reviewed) {
      state.reviewIndex ??= Math.max(0, act.cards.findIndex(missed));
      const turn = delta => show(state.cursor + delta, true);
      deck.querySelector('[data-ab-prev]').onclick = () => turn(-1);
      deck.querySelector('[data-ab-forward]').onclick = () => turn(1);
      window.NQChamberFlashcards?.mount(deck.querySelector('[data-ab-case-physiology]'), kase.id);
      _appendNextBtn(card, overlay, kase, sess);
      show(state.reviewIndex);
    } else {
      function decide(include) {
        if (!isCurrent()) return;
        const {id} = act.cards[state.cursor];
        if (include) sel.add(id); else sel.delete(id);
        state.decided.add(id);
        for (let offset = 1; offset < steps.length; offset++) {
          const next = (state.cursor + offset) % steps.length;
          if (!state.decided.has(act.cards[next].id)) return show(next, true);
        }
        show(state.cursor);
        submit.focus();
      }
      // The same buttons remain in place between hypotheses. A double click
      // or a held Enter must not decide the next card or submit the result.
      deck.querySelector('[data-ab-include]').onclick = e => { if (e.detail < 2) decide(true); };
      deck.querySelector('[data-ab-exclude]').onclick = e => { if (e.detail < 2) decide(false); };
      submit.onkeydown = e => { if (e.key === 'Enter' && e.repeat) e.preventDefault(); };
      deck.querySelector('[data-ab-cards-clear]').onclick = () => {
        sel.clear(); state.decided.clear(); show(0, true);
      };
      submit.onclick = () => {
        if (isCurrent() && state.decided.size === steps.length && !sess.cardResults[index]) _handleAnswerCards(overlay, kase, sess);
      };
      show(state.cursor);
    }
  }

  function _renderAct(overlay, kase, sess){
    if (!_abCurrent(overlay)) return;
    const act = kase.acts[sess.actIdx];
    const card = overlay.querySelector('.ab-card');
    const previousReach = sess.reachedAct ?? 0;
    const reached = sess.reachedAct = Math.max(previousReach, sess.actIdx);
    const reviewing = sess.actIdx < reached;
    const progressSteps = kase.acts.map((step,i) => {
      const label = `Ato ${i + 1} — ${_ACT_KIND_LABELS[step.kind]}`;
      const number = `<span aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>`;
      if (i === sess.actIdx) {
        return `<span class="ab-dot current" aria-current="step">${number}<span class="nq-sr-only">${label}</span></span>`;
      }
      if (i > reached) {
        return `<span class="ab-dot">${number}<span class="nq-sr-only">${label}, ainda não aberto</span></span>`;
      }
      const action = i === reached ? 'Retomar' : 'Rever';
      const status = i === reached ? 'frontier' : 'done';
      return `<button type="button" class="ab-dot ${status}" data-ab-goto="${i}" aria-label="${action} ${label}" title="${action} ${label}">${number}</button>`;
    }).join('');

    // Estado de resposta de MC/NUM persistido por actIdx — voltar pela trilha
    // mostra a resposta dada (read-only), sem re-contar erro nem permitir re-responder.
    sess.actResults = sess.actResults || {};
    const actRes = sess.actResults[sess.actIdx];

    let bodyHTML = '';
    if (act.kind === 'mc') {
      bodyHTML = `<div class="ab-options">
        ${act.options.map((o,i) => {
          let cls = '';
          if (actRes) {
            if (i === actRes.pickIdx) cls = actRes.correct ? ' correct' : ' wrong';
            else if (o.correct) cls = ' correct';
          }
          return `<button type="button" class="ab-option${cls}" data-ab-pick="${i}"${actRes?' disabled':''}>${o.label}</button>`;
        }).join('')}
      </div>`;
    } else if (act.kind === 'num') {
      const valAttr = actRes ? ` value="${actRes.value}"` : '';
      const dis = actRes ? ' disabled' : '';
      bodyHTML = `
        <div class="ab-num-row">
          <input type="number" step="0.1" inputmode="decimal" class="ab-num-input" id="abNumInput" placeholder="Digite o valor" aria-label="Valor calculado"${valAttr}${dis}>
          <span class="ab-num-unit">${act.unit||''}</span>
          <button type="button" class="ab-btn-primary" data-ab-num-submit${dis}>Conferir</button>
        </div>`;
    } else if (act.kind === 'cards') {
      // Estado persistido por actIdx (sobrevive a voltar/avançar pelos dots).
      sess.cardSel = sess.cardSel || {};
      sess.cardResults = sess.cardResults || {};
      sess.cardSel[sess.actIdx] ||= new Set();
      bodyHTML = _councilHTML(act, sess.cardResults[sess.actIdx]);
    }

    // O cabeçalho do ato já identifica o Conselho. Preserve o enunciado de cada caso.
    const prompt = act.kind === 'cards'
      ? act.prompt.replace('<strong>Ato IV — O Conselho dos Diagnósticos.</strong><br>', '')
      : act.prompt;
    const grimoireBtn = act.grimoire
      ? `<button type="button" class="ab-grimoire-btn" data-ab-grimoire aria-expanded="false" aria-controls="abGrimoirePanel">📖 Consultar Grimório</button>`
      : '';

    _abRenderCard(card, `
      ${_abHeaderHTML()}
      <div class="ab-scroll ab-investigation">
        ${_contextHeaderHTML(kase)}
        <div class="ab-body ab-act-board" data-ab-act-kind="${act.kind}">
          <header class="ab-act-header">
            <div class="ab-act-count"><strong>Ato ${sess.actIdx + 1} de ${kase.acts.length}</strong><span>${reviewing ? 'Revisão · ' : ''}${_ACT_KIND_LABELS[act.kind]}</span></div>
            <nav class="ab-progress" aria-label="Etapas do caso" data-ab-reached="${reached}"${reached > previousReach ? ' data-ab-advanced' : ''}>${progressSteps}</nav>
          </header>
          <div class="ab-prompt">${prompt}</div>
          ${grimoireBtn}
          <div class="ab-grimoire-panel" id="abGrimoirePanel" hidden></div>
          ${bodyHTML}
          <div class="ab-feedback" id="abFeedback" hidden></div>
        </div>
      </div>`, kase.id);

    card.querySelector('[data-ab-close]').onclick = () => _abFechar(overlay);
    window.NQChamberArt?.hydrate(card);
    card.querySelectorAll('[data-ab-goto]').forEach(b => {
      b.onclick = () => { sess.actIdx = parseInt(b.getAttribute('data-ab-goto'), 10); _renderAct(overlay, kase, sess); };
    });
    const grimBtn = card.querySelector('[data-ab-grimoire]');
    if (grimBtn) grimBtn.onclick = () => {
      if (!_abCurrent(overlay) || !grimBtn.isConnected) return;
      const panel = card.querySelector('#abGrimoirePanel');
      if (!panel.hasAttribute('hidden')) { panel.setAttribute('hidden',''); grimBtn.setAttribute('aria-expanded','false'); return; }
      const physio = _GRIMOIRE_PHYSIO[act.grimoire.title];
      panel.innerHTML = `<div class="ab-grimoire-title">${act.grimoire.title}</div><div class="ab-grimoire-body">${act.grimoire.body}</div>` +
        (physio ? `<div class="ab-grimoire-physio"><p class="ab-grimoire-physio-title">Por trás da fórmula</p><p class="ab-grimoire-physio-body">${physio}</p></div>` : '');
      panel.removeAttribute('hidden');
      grimBtn.setAttribute('aria-expanded','true');
      sess.grimoireUses++;
      if (!actRes && !sess.cardResults?.[sess.actIdx]?.confirmed) {
        (sess.grimoireBeforeAnswer ||= new Set()).add(sess.actIdx);
      }
    };

    if (act.kind === 'mc') {
      if (actRes) {
        const fb = _mcFeedback(act, actRes.pickIdx);
        _showFeedback(card, fb.ok, fb.html);
        _appendNextBtn(card, overlay, kase, sess);
      } else {
        card.querySelectorAll('[data-ab-pick]').forEach(b => {
          b.onclick = () => _handleAnswerMC(overlay, kase, sess, parseInt(b.getAttribute('data-ab-pick'),10));
        });
      }
    } else if (act.kind === 'num') {
      if (actRes) {
        const fb = _numFeedback(act, actRes.value);
        _showFeedback(card, fb.ok, fb.html);
        _appendNextBtn(card, overlay, kase, sess);
      } else {
        const input = card.querySelector('#abNumInput');
        const submit = card.querySelector('[data-ab-num-submit]');
        const actIdx = sess.actIdx;
        input.value = sess.numericDrafts.get(actIdx) ?? '';
        input.addEventListener('input', () => {
          if (!_abCurrent(overlay) || !input.isConnected) return;
          if (Number.isFinite(input.valueAsNumber)) sess.numericDrafts.set(actIdx, input.value);
          else sess.numericDrafts.delete(actIdx);
        });
        const go = () => _handleAnswerNum(overlay, kase, sess, parseFloat(input.value));
        submit.onclick = go;
        input.addEventListener('keydown', ev => { if (ev.key === 'Enter') go(); });
        setTimeout(() => {
          if (!_abCurrent(overlay) || !input.isConnected) return;
          const active = document.activeElement;
          if (active && active !== document.body && active !== document.documentElement &&
              active !== card.querySelector('.ab-prompt')) return;
          input.focus();
        }, 30);
      }
    } else if (act.kind === 'cards') {
      _mountCouncil(card, overlay, kase, sess);
    }
    window.NQChamberWorkspace?.mount(overlay);
    if (act.kind === 'cards' && sess.cardResults[sess.actIdx]) _abFocar(card, '.ab-hypothesis');
    else if (!(act.kind === 'num' && !actRes)) {
      _abFocar(card, '.ab-prompt');
      if (act.kind === 'cards') {
        // Em celulares curtos, mantenha o enunciado e a primeira decisão juntos
        // sempre que couberem. A história e os exames continuam logo acima.
        const actions = card.querySelector('.ab-council-decide');
        const promptEl = card.querySelector('.ab-prompt');
        if (actions && actions.getBoundingClientRect().bottom > innerHeight) {
          promptEl.scrollIntoView({block:'start', behavior:'instant'});
        }
      }
    }
  }

  // Constrói o feedback (reutilizado na 1ª resposta e ao revisitar pelos dots).
  function _mcFeedback(act, pickIdx){
    const picked = act.options[pickIdx];
    if (picked.correct) return { ok: true, html: act.explainCorrect };
    const why = (act.explainWrong && act.explainWrong[picked.label]) || '';
    const correctOpt = act.options.find(o => o.correct);
    return { ok: false, html: `${why} <br><br><strong>Resposta correta:</strong> ${correctOpt.label}.<br>${act.explainCorrect}` };
  }
  function _numFeedback(act, value){
    const ok = Math.abs(value - act.target) <= act.tolerance;
    if (ok) return { ok: true, html: act.explainCorrect };
    return { ok: false, html: `Valor informado: <strong>${_c(value)}</strong>. Resposta esperada: <strong>${_c(act.target)} ${act.unit||''}</strong> (±${act.tolerance}).<br><br>${act.explainWrong}<br><br>${act.explainCorrect}` };
  }

  function _handleAnswerMC(overlay, kase, sess, pickIdx){
    if (!_abCurrent(overlay)) return;
    const act = kase.acts[sess.actIdx];
    if (act.kind !== 'mc' || !Number.isInteger(pickIdx) || pickIdx < 0 || pickIdx >= act.options.length) return;
    sess.actResults = sess.actResults || {};
    if (!sess.actResults[sess.actIdx]) {            // conta o erro só na 1ª resposta
      const picked = act.options[pickIdx];
      if (!picked.correct) sess.wrongAttempts++;
      window.playSound?.(picked.correct ? 'correct' : 'wrong');
      sess.actResults[sess.actIdx] = {
        kind: 'mc', pickIdx, correct: picked.correct,
        authoredChoice: picked.authoredIndex ?? pickIdx,
        optionId: picked.optionId ?? null
      };
    }
    _renderAct(overlay, kase, sess);                // re-renderiza em modo respondido
  }

  function _handleAnswerNum(overlay, kase, sess, value){
    if (!_abCurrent(overlay)) return;
    if (!Number.isFinite(value)) {
      const inp = overlay.querySelector('#abNumInput');
      if (inp) inp.focus();
      if (typeof _toast === 'function') _toast('Digite um valor para conferir.', 'info', 2200);
      return;
    }
    const act = kase.acts[sess.actIdx];
    sess.actResults = sess.actResults || {};
    if (!sess.actResults[sess.actIdx]) {            // conta o erro só na 1ª resposta
      const ok = Math.abs(value - act.target) <= act.tolerance;
      if (!ok) sess.wrongAttempts++;
      window.playSound?.(ok ? 'correct' : 'wrong');
      sess.actResults[sess.actIdx] = { kind: 'num', value, ok };
    }
    _renderAct(overlay, kase, sess);                // re-renderiza em modo respondido
  }

  function _handleAnswerCards(overlay, kase, sess){
    if (!_abCurrent(overlay)) return;
    const act = kase.acts[sess.actIdx];
    const sel = (sess.cardSel && sess.cardSel[sess.actIdx]) || new Set();
    const correctIds = act.cards.filter(c => c.correct).map(c => c.id);

    let correctSel = 0, missed = 0, wrong = 0;
    act.cards.forEach(c => {
      const picked = sel.has(c.id);
      if (c.correct && picked)       correctSel++;
      else if (c.correct && !picked) missed++;
      else if (!c.correct && picked) wrong++;
    });
    const perfect = (missed === 0 && wrong === 0 && correctSel === correctIds.length);
    if (!perfect) sess.wrongAttempts++;
    window.playSound?.(perfect ? 'correct' : 'wrong');

    sess.cardResults = sess.cardResults || {};
    sess.cardResults[sess.actIdx] = { confirmed: true, selectedIds: [...sel], perfect };

    try { if (typeof _track === 'function') _track('minigame_acid_base_cards_checked', {
      case: kase.id, correctCount: correctSel, selectedCount: sel.size, missedCount: missed, wrongCount: wrong, perfect
    }); } catch {}

    // Re-renderiza o ato em modo "julgamento" (mecanismos revelados).
    _renderAct(overlay, kase, sess);
  }

  // Feedback global do Conselho, compartilhado com a revisão da tentativa.
  function _cardsFeedback(act, result){
    const selSet = new Set(result.selectedIds);
    const good   = act.cards.filter(c => c.correct && selSet.has(c.id));
    const missed = act.cards.filter(c => c.correct && !selSet.has(c.id));
    const wrong  = act.cards.filter(c => !c.correct && selSet.has(c.id));
    const head = result.perfect
      ? 'O Conselho aprova seu raciocínio: você reconheceu o padrão e rejeitou as armadilhas.'
      : 'O Conselho aceita o avanço, mas exige revisão: algumas cartas pertenciam ao padrão e outras foram confundidas por semelhança clínica.';
    const _list = (title, items, withWhy) => items.length ? `
      <div class="ab-ddx-feedback-section">
        <div class="ab-ddx-feedback-title">${title}</div>
        ${items.map(c => `<div class="ab-ddx-feedback-item"><strong>${c.title}</strong>${withWhy ? ` — ${c.reveal.why}` : ''}</div>`).join('')}
      </div>` : '';
    const html = `<div class="ab-ddx-feedback">
      ${head}
      ${_list('Corretas selecionadas', good, false)}
      ${_list('Corretas esquecidas', missed, true)}
      ${_list('Armadilhas selecionadas', wrong, true)}
    </div>`;
    return { ok: result.perfect, html };
  }

  function _reviewDecisionsHTML(kase, sess) {
    const entries = kase.acts.map((act, index) => {
      const result = act.kind === 'cards' ? sess.cardResults?.[index] : sess.actResults?.[index];
      if (!result) return '';
      const correct = act.kind === 'cards' ? result.perfect : act.kind === 'num' ? result.ok : result.correct;
      const assisted = sess.grimoireBeforeAnswer?.has(index);
      if (correct && !assisted) return '';

      let feedback, response = '';
      if (act.kind === 'cards') {
        feedback = _cardsFeedback(act, result);
      } else if (act.kind === 'num') {
        feedback = _numFeedback(act, result.value);
        if (correct) response = `${_c(result.value)} ${act.unit || ''}`;
      } else {
        feedback = _mcFeedback(act, result.pickIdx);
        response = act.options[result.pickIdx].label;
      }
      return `<details class="ab-review-act">
        <summary>Ato ${index + 1} · ${_ACT_KIND_LABELS[act.kind]}
          ${correct ? '' : '<span class="ab-review-tag ab-review-tag--missed">A rever</span>'}
          ${assisted ? '<span class="ab-review-tag">Com Grimório</span>' : ''}
        </summary>
        <div class="ab-review-body">
          <p class="ab-review-prompt">${act.prompt}</p>
          ${response ? `<p class="ab-review-response"><strong>Sua resposta</strong> ${response}</p>` : ''}
          <div class="ab-review-feedback">${feedback.html}</div>
        </div>
      </details>`;
    }).join('');
    return entries ? `<section class="ab-summary-review" aria-labelledby="abReviewTitle">
      <h4 id="abReviewTitle">Rever decisões</h4>
      ${entries}
    </section>` : '';
  }

  function _showFeedback(card, ok, html){
    const fb = card.querySelector('#abFeedback');
    fb.className = 'ab-feedback ' + (ok ? 'ok' : 'err');
    fb.innerHTML = `<div class="ab-feedback-icon" aria-hidden="true">${ok ? '✓' : '✗'}</div>
      <div class="ab-feedback-reading">
        <p class="ab-feedback-outcome" id="abFeedbackOutcome">${ok ? 'Correto' : 'A rever'}</p>
        <div class="ab-feedback-body">${html}</div>
      </div>`;
    fb.removeAttribute('hidden');
  }

  function _appendNextBtn(card, overlay, kase, sess){
    // Botão fica FORA do .ab-feedback (que é flex row) para ocupar largura
    // total abaixo, em vez de virar o terceiro item flex e esmagar o texto.
    card.querySelector('.ab-next')?.remove();
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'ab-btn-primary ab-next';
    next.setAttribute('aria-describedby', 'abFeedbackOutcome');
    const isLast = sess.actIdx >= kase.acts.length - 1;
    next.textContent = isLast ? 'Concluir Caso →' : 'Próximo Ato →';
    next.onclick = () => {
      if (!_abCurrent(overlay)) return;
      if (isLast) { _renderSummary(overlay, kase, sess); }
      else { sess.actIdx++; _renderAct(overlay, kase, sess); }
    };
    const fb = card.querySelector('#abFeedback');
    fb.insertAdjacentElement('afterend', next);
    setTimeout(() => {
      if (!_abCurrent(overlay) || !next.isConnected) return;
      const active = document.activeElement;
      if (active && active !== document.body && active !== document.documentElement &&
          active !== card.querySelector('.ab-prompt')) return;
      next.focus();
    }, 30);
  }


  function _appendCaseSources(card, kase) {
    if (typeof refsDB !== 'object' || !refsDB) {
      const section = card.querySelector('.ab-refs'); if (!section) return;
      const item = document.createElement('div'); item.className = 'ab-ref-card';
      const name = document.createElement('div'); name.className = 'ab-ref-name'; name.textContent = 'Fontes clínicas indisponíveis nesta conexão';
      const body = document.createElement('div'); body.className = 'ab-ref-body'; body.textContent = 'As notas didáticas abaixo não substituem as fontes. Conecte-se e tente novamente.';
      const retry = document.createElement('button'); retry.type = 'button'; retry.className = 'ab-btn-secondary';
      retry.dataset.abSourcesRetry = ''; retry.textContent = 'Tentar carregar fontes novamente';
      name.setAttribute('role', 'status'); item.append(name, body, retry); section.querySelector('.ab-refs-title').after(item); return;
    }
    const ids = ['acid_base_achanti_2023'];
    if (kase.id === 'aldric') ids.push('bicaricu2_2025');
    if (kase.id === 'isolde') ids.push('gitelman_kdigo_2017');
    if (['mara', 'isolde', 'nara', 'ivar'].includes(kase.id)) ids.push('metabolic_alkalosis_emmett_2020');
    if (kase.id === 'ivar') ids.push('ats_ohs_2019');
    if (kase.id === 'vorgath') ids.push('extrip_ethylene_glycol');
    if (kase.id === 'borius') ids.push('palmer_rta_2021', 'kdigo_ckd_2024', 'ukka_hyperkalemia_2026');
    if (kase.id === 'vance') ids.push('berend_normal_gap_2017', 'palmer_rta_2021');
    if (kase.id === 'ophelia') ids.push('acmt_salicylate_2015', 'extrip_salicylates_2015');
    if (kase.id === 'mireth') ids.push('ers_ats_niv_2017', 'metabolic_alkalosis_emmett_2020');
    if (kase.id === 'galen') ids.push('surviving_sepsis_2026');
    if (kase.id === 'theron') ids.push('aha_acc_pe_2026');
    if (kase.id === 'helena') ids.push('aasld_ascites_sbp_2021');
    if (kase.id === 'selene') ids.push('hyperglycemic_crises_consensus_2024');
    if (kase.id === 'edrin') ids.push('kdigo_ckd_2024');
    if (kase.id === 'corvin') ids.push('endocrine_society_primary_aldosteronism_2025');
    if (kase.id === 'liora' || kase.id === 'edrin') ids.push('palmer_rta_2021');
    if (kase.id === 'brann') ids.push('d_lactic_kowlgi_2015', 'drug_induced_acidosis_pham_2015');
    if (kase.id === 'maelis') ids.push('drug_induced_acidosis_pham_2015', 'neurocritical_cerebral_edema_2020');
    const section = card.querySelector('.ab-refs');
    if (!section) return;
    const title = section.querySelector('.ab-refs-title');
    const fragment = document.createDocumentFragment();
    ids.forEach(id => {
      const ref = refsDB[id]; if (!ref || !/^https:\/\//.test(ref.url)) return;
      const item = document.createElement('div'); item.className = 'ab-ref-card'; item.dataset.abSourceId = id;
      const name = document.createElement('div'); name.className = 'ab-ref-name';
      const link = document.createElement('a'); link.href = ref.url; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = ref.label;
      name.append(link);
      const body = document.createElement('div'); body.className = 'ab-ref-body'; body.textContent = ref.resumo + ' ' + ref.conclusao;
      item.append(name, body); fragment.append(item);
    });
    title.after(fragment);
  }

  function _abHasMastery(){
    const badges = typeof getUnlockedAchievements === 'function' && getUnlockedAchievements();
    return Array.isArray(badges) && badges.includes('acid_base_master');
  }

  function _abVictoryHTML(earned){
    // Cada estrela do aro representa um caso do catálogo. A conquista é
    // apenas exibida aqui, nunca gravada nem concedida pelo encerramento.
    const stars = CASES.map((_, i) => `<path transform="rotate(${360 * i / CASES.length} 150 150)" d="M150 3l4 8-4 8-4-8Z"/>`).join('');
    return `<section class="ab-victory" aria-labelledby="abVictoryTitle">
      <div class="ab-victory-emblem" aria-hidden="true">
        ${earned ? '<img src="assets/achievements/alquimia.webp" alt="" width="512" height="512">' : `<span>${CASES.length}/${CASES.length}</span>`}
        <svg viewBox="0 0 300 300" focusable="false">
          <circle cx="150" cy="150" r="139" fill="none" stroke="currentColor" stroke-width=".6"/>
          <circle cx="150" cy="150" r="130" fill="none" stroke="currentColor" stroke-dasharray="1 5.8" stroke-width="3"/>
          <g fill="currentColor">${stars}</g>
        </svg>
      </div>
      <div class="ab-victory-copy">
        <p class="ab-victory-kicker">Vitória na Câmara do Equilíbrio</p>
        <h2 id="abVictoryTitle" aria-describedby="abVictoryStatus">${earned ? 'Alquimista Renal' : 'Equilíbrio restaurado'}</h2>
        <p id="abVictoryStatus">${earned ? 'Conquista desbloqueada' : 'Percurso concluído'} · ${CASES.length}/${CASES.length} casos</p>
        <button type="button" class="ab-btn-primary" data-ab-sanctuary>Ir ao Santuário</button>
      </div>
    </section>`;
  }

  async function _renderSummary(overlay, kase, sess){
    if (sess.loadingSummary) return;
    // A late response belongs to this view, never to a revisited act or another case.
    const origin = overlay.querySelector('.ab-body');
    if (!_abCurrent(overlay) || !origin?.isConnected) return;
    // A conclusão é gravada no clique explícito, antes de esperar pelas fontes:
    // sair durante o carregamento não pode desfazer o caso já resolvido.
    if (!sess.completionStored) {
      const previous = _loadProgress(overlay._abBinding).completed;
      if (!_markCompleted(kase.id, sess.grimoireUses, overlay._abBinding)) {
        if (typeof _toast === 'function') _toast('Não foi possível salvar este caso. Tente concluir novamente.', 'warning');
        return;
      }
      sess.completionStored = true;
      sess.newCaseCompleted = !Array.isArray(previous) || !previous.includes(kase.id);
      window.playSound?.('levelup');
    }
    if (typeof refsDB !== 'object' && typeof window.carregarDadosGrimorio === 'function') {
      sess.loadingSummary = true;
      const trigger = overlay.querySelector('[data-ab-sources-retry], .ab-next');
      const label = trigger?.textContent;
      if (trigger) { trigger.disabled = true; trigger.textContent = 'Carregando fontes…'; }
      let deadline;
      try {
        await Promise.race([
          window.carregarDadosGrimorio({ refsOnly: true }),
          new Promise(resolve => { deadline = setTimeout(resolve, 5000); })
        ]);
      } catch {}
      finally {
        clearTimeout(deadline);
        sess.loadingSummary = false;
        if (trigger?.isConnected) { trigger.disabled = false; trigger.textContent = label; }
      }
    }

    if (!_abCurrent(overlay) || !origin?.isConnected) return;
    overlay.dataset.abTela = 'resumo';
    try { if (!sess.completionTracked && typeof _track === 'function') _track('minigame_acid_base_case_completed', {
      case: kase.id, grimoireUses: sess.grimoireUses, wrongAttempts: sess.wrongAttempts
    }); sess.completionTracked = true; } catch {}
    const card = overlay.querySelector('.ab-card');
    const flawless = sess.wrongAttempts === 0;
    const nextCase = CASES[CASES.findIndex(meta => meta.id === kase.id) + 1];
    const completed = new Set(_loadProgress(overlay._abBinding).completed || []);
    const allCompleted = CASES.every(meta => completed.has(meta.id));
    // Com os 20 casos concluídos, em qualquer ordem, o destino é o Santuário.
    const victory = allCompleted && sess.newCaseCompleted && !sess.showSourcesOnSummary;
    const earned = allCompleted && _abHasMastery();
    const canContinue = !allCompleted && !!nextCase && completed.has(kase.id) && _isPlayable(nextCase, completed);
    // Didactic notes remain distinct from traceable clinical sources.
    const refs = (kase.acts || []).filter(a => a.grimoire).map(a => a.grimoire);
    const refsHTML = refs.length ? `
          <div class="ab-refs">
            <div class="ab-refs-title">📖 Fontes e notas do Grimório</div>
            ${refs.map(r => `
              <div class="ab-ref-card">
                <div class="ab-ref-name">Nota didática — ${r.title}</div>
                <div class="ab-ref-body">${r.body}</div>
              </div>`).join('')}
          </div>` : '';
    _abRenderCard(card, `
      ${_abHeaderHTML()}
      <div class="ab-scroll ab-result">
        ${victory ? _abVictoryHTML(earned) : ''}
        ${_contextHeaderHTML(kase)}
        <div class="ab-body ab-summary-view">
          <header class="ab-result-heading">
            <div class="ab-ornament">${kase.chapter}</div>
            <h3 class="ab-summary-title">${flawless ? 'Diagnóstico Impecável' : 'Caso concluído'}</h3>
          </header>
          <div class="ab-summary-text">${kase.summary}</div>
          ${!victory && earned ? '<p class="ab-mastery">Alquimista Renal · Conquista obtida</p>' : ''}
          <div class="ab-summary-stats">
            <div><span>Erros</span><strong>${sess.wrongAttempts}</strong></div>
            <div><span>Grimório</span><strong>${sess.grimoireUses}×</strong></div>
          </div>
          ${_reviewDecisionsHTML(kase, sess)}
          <div data-ab-flashcards></div>
          <div class="ab-summary-actions">
            ${canContinue ? `<button type="button" class="ab-btn-primary ab-continue-case" data-ab-continue-case="${nextCase.id}" aria-labelledby="abResultNextLabel" aria-describedby="abResultNextTitle">
              <span id="abResultNextLabel" class="ab-result-next-label">Próximo caso — ${nextCase.character}</span>
              <span id="abResultNextTitle" class="ab-result-next-title">${nextCase.title}</span>
            </button>` : ''}
            ${allCompleted && !victory ? '<button type="button" class="ab-btn-primary" data-ab-sanctuary>Ir ao Santuário</button>' : ''}
            <button type="button" class="${canContinue || allCompleted ? 'ab-btn-secondary' : 'ab-btn-primary'}" data-ab-back>${allCompleted ? 'Ver percurso concluído' : '← Voltar à Câmara'}</button>
            <button type="button" class="ab-btn-secondary" data-ab-replay>↻ Jogar novamente (novos valores)</button>
          </div>
          ${refsHTML}
        </div>
      </div>`, kase.id);
    card.querySelector('[data-ab-close]').onclick = () => _abFechar(overlay);
    window.NQChamberArt?.hydrate(card);
    _appendCaseSources(card, kase);
    const retry = card.querySelector('[data-ab-sources-retry]');
    if (retry) retry.onclick = () => { sess.showSourcesOnSummary = true; _renderSummary(overlay, kase, sess); };
    const back = card.querySelector('[data-ab-back]');
    back.onclick = () => _abReturnToHub(overlay, back, false);
    const continueButton = card.querySelector('[data-ab-continue-case]');
    if (continueButton) continueButton.onclick = () => {
      if (!_abCurrent(overlay) || !sess.completionStored || !continueButton.isConnected || continueButton.disabled) return;
      const progress = new Set(_loadProgress(overlay._abBinding).completed || []);
      if (!progress.has(kase.id) || !_isPlayable(nextCase, progress)) {
        if (typeof _toast === 'function') _toast('Confira os casos concluídos antes de continuar o percurso.', 'warning');
        return;
      }
      continueButton.disabled = true;
      _startCase(overlay, nextCase);
    };
    card.querySelector('[data-ab-replay]').onclick = () => {
      const meta = CASES.find(c => c.id === kase.id);
      if (meta) _startCase(overlay, meta);
    };
    window.NQChamberFlashcards?.mount(card.querySelector('[data-ab-flashcards]'), kase.id);
    window.NQChamberWorkspace?.mount(overlay);
    // O layout recolhe os exames em telas pequenas. Só então a posição
    // do título corresponde à que o jogador verá ao concluir o caso.
    _abFocar(card, victory ? '#abVictoryTitle' : '.ab-summary-title');
    if (sess.showSourcesOnSummary) {
      card.querySelectorAll('.nql-summary-nav [role=tab]')[1]?.click();
      const firstSource = card.querySelector('[data-ab-source-id] a, [data-ab-sources-retry]');
      if (firstSource && firstSource.getClientRects().length) firstSource.focus();
    }
  }

  // ── Expor entry point ──────────────────────────────────────────────────
  window.showAcidBaseMinigame = showAcidBaseMinigame;
  function refreshChamberAccess(previous, user) {
    const allowed = window.canEnterChamber();
    document.querySelectorAll('[data-mode-route="balance"]').forEach(button => { button.hidden = !allowed; });
    window.dispatchEvent(new Event('nq-chamber-access'));
    const overlay = document.getElementById(AB_OVERLAY_ID);
    if (overlay && (!allowed || previous?.id !== user?.id)) _abFechar(overlay, { restoreFocus: false });
  }
  window._refreshChamberAccess = refreshChamberAccess;
  if (typeof document !== 'undefined' && window.addEventListener) {
    window.addEventListener('nq-experience-change', () => refreshChamberAccess(window.authUser, window.authUser));
    refreshChamberAccess(window.authUser, window.authUser);
  }
  window.NQPilot?.onContextChange(() => {
    const overlay = document.getElementById(AB_OVERLAY_ID);
    if (overlay) _abFechar(overlay, { restoreFocus: false });
  });
})();
