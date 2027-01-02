// NefroQuest — Dashboard do aprendizado
// Página interna, orientada por dados locais reais e pelos contratos existentes do jogo.

(function () {
  'use strict';

  const DASH_TABS = [
    { id: 'overview', label: 'Visão geral' },
    { id: 'skills', label: 'Competências' },
    { id: 'achievements', label: 'Conquistas' },
    { id: 'library', label: 'Grimório' },
    { id: 'ranking', label: 'Ranking' },
  ];

  const directStudy = () => window.NQExperience?.study === true;
  function visibleTabs() {
    return directStudy() ? DASH_TABS.filter(tab => ['overview', 'skills', 'library'].includes(tab.id)) : DASH_TABS;
  }

  const CHARACTER_META = {
    nephros: {
      name: 'Dr. Nephros',
      title: 'Guardião dos Néfrons',
      folder: 'clerigo_renal',
      ext: 'webp',
    },
    aquaria: {
      name: 'Dra. Aquaria',
      title: 'Mestra das Águas',
      folder: 'maga_metabolica',
      ext: 'webp',
    },
    glomerulus: {
      name: 'Dr. Glomerulus',
      title: 'Cientista Renal',
      folder: 'guerreiro_glomerular',
      ext: 'webp',
    },
  };

  const BADGE_MILESTONES = [
    { id: 1, name: 'Vórtice do Néfron', required: 20, image: 'assets/badges/badge1-384.jpg' },
    { id: 2, name: 'Sábio do Microscópio', required: 40, image: 'assets/badges/badge2-384.jpg' },
    { id: 3, name: 'Guardião das Águas', required: 60, image: 'assets/badges/badge3-384.jpg' },
    { id: 4, name: 'Árbitro dos Rins', required: 80, image: 'assets/badges/badge4-384.jpg' },
    { id: 5, name: 'Ascendido do NefroQuest', required: 100, image: 'assets/badges/badge5-384.jpg' },
  ];

  // Artes da galeria. Separadas das regras e dos ícones das notificações:
  // renovar a apresentação não altera condições, IDs ou conquistas salvas.
  const ACHIEVEMENT_ART = {
    hd_master: 'hemodialise',
    nephron_guardian: 'guardiao',
    perfectionist_drc: 'cristal',
    transplant_expert: 'transplante',
    glomerulo_sage: 'microscopio',
    century_club: 'centenario',
    accuracy_master: 'precisao',
    hardcore_champion: 'hardcore',
    acid_base_master: 'alquimia',
    grimoire_master: 'grimorio',
    laurel_wreath_knowledge: 'louros',
    arqui_nefromante_slayer: 'campeao',
  };

  // Conquistas de pressa, madrugada e maratona não são mais rebaixadas aqui —
  // foram removidas de ACHIEVEMENTS_LIST (js/achievements.js). Rebaixar não
  // bastava: elas continuavam sendo avaliadas, celebradas e contadas.

  const ERROR_REASON_LABELS = {
    knowledge: 'Lacuna de conhecimento',
    between_two: 'Discriminação fina',
    confusion: 'Confusão de conceitos',
    anchoring: 'Ancoragem',
    misread: 'Erro de leitura',
    guess: 'Chute',
  };

  let _lastFocusedElement = null;
  let _returnLabel = 'Voltar ao jogo';
  let _previousBodyOverflow = '';
  let _inertedElements = [];
  let _activeTab = 'overview';
  let _librarySuggestionHome = null;
  let _dashboardData = null;
  let _rankingLoaded = false;
  let _rankingRequestId = 0;
  let _libraryCache = null;
  let _libraryReadingContext = null;
  const _libraryCopyResetTimers = new WeakMap();
  const _libraryCopyNotices = new WeakMap();
  let _tabMediaQuery = null;
  let _dashboardBinding = null;
  const _dashboardBindingCurrent = binding => !window.NQPilot || window.NQPilot.matchesBinding(binding);

  function _progressStorage() {
    if (typeof window.nqProgressStorage !== 'function' && window.NQPilot?.active) throw new Error('Armazenamento do piloto indisponível.');
    return typeof window.nqProgressStorage === 'function'
      ? window.nqProgressStorage(_dashboardBinding || undefined) : localStorage;
  }

  const ACID_BASE_CASE_IDS = new Set([
    'aldric', 'mara', 'theron', 'vance', 'kael', 'vorgath', 'selene', 'edrin', 'liora', 'borius',
    'isolde', 'corvin', 'ophelia', 'helena', 'brann', 'nara', 'galen', 'maelis', 'ivar', 'mireth',
  ]);

  function _injectStyles() {
    // O sistema visual vive em styles/lumen/dashboard.css. Mantido por
    // compatibilidade com integrações que chamavam este inicializador.
  }

  function _escape(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function _readJson(key, fallback, normal = false) {
    try {
      const raw = (normal || key === 'nq-bib-favorites' ? localStorage : _progressStorage()).getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function _safeHttpsUrl(value) {
    try {
      const url = new URL(String(value || ''), window.location.href);
      return url.protocol === 'https:' ? url.href : '';
    } catch (error) {
      return '';
    }
  }

  function _safeAccent(value) {
    const color = String(value || '').trim();
    return /^(#[0-9a-f]{3,8}|rgba?\([\d.,%\s]+\)|hsla?\([\d.,%\s]+\))$/i.test(color) ? color : '';
  }

  function _readArray(key) {
    const value = _readJson(key, []);
    return Array.isArray(value) ? value : [];
  }

  function _number(value, fallback) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  function _formatNumber(value) {
    return _number(value, 0).toLocaleString('pt-BR');
  }

  function _meterMarkup(value, max, label, gold) {
    const safeMax = Math.max(1, _number(max, 1));
    const safeValue = Math.max(0, Math.min(_number(value, 0), safeMax));
    const progress = Math.round((safeValue / safeMax) * 10000) / 100;
    return `<div class="nqd-meter${gold ? ' nqd-meter--gold' : ''}" role="progressbar" aria-label="${_escape(label)}" aria-valuemin="0" aria-valuemax="${safeMax}" aria-valuenow="${safeValue}"><span style="--progress:${progress}%"></span></div>`;
  }

  function _localDateKey(date) {
    const d = date || new Date();
    const offset = d.getTimezoneOffset() * 60 * 1000;
    return new Date(d.getTime() - offset).toISOString().slice(0, 10);
  }

  function _startOfToday() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  }

  function _svg(name) {
    const common = 'viewBox="0 0 24 24" aria-hidden="true" focusable="false"';
    const paths = {
      overview: '<path d="M4 5h16v14H4zM8 9h8M8 13h5"/>',
      skills: '<path d="M4 18V9m5 9V5m5 13v-7m5 7V3"/>',
      mapa: '<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14m6-12v14"/>',
      achievements: '<path d="M8 4h8v5a4 4 0 01-8 0zM6 6H4v2a3 3 0 003 3m11-5h2v2a3 3 0 01-3 3M12 13v5m-4 2h8"/>',
      library: '<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM8 4v16"/>',
      publication: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h5"/>',
      ranking: '<path d="M5 20V10h4v10zm5 0V4h4v16zm5 0v-7h4v7"/>',
      back: '<path d="M19 12H5m6-6l-6 6 6 6"/>',
      arrow: '<path d="M5 12h14m-5-5l5 5-5 5"/>',
      check: '<path d="M5 12l4 4L19 6"/>',
      search: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
      lock: '<rect x="6" y="10" width="12" height="10" rx="2"/><path d="M9 10V7a3 3 0 016 0v3"/>',
    };
    return `<svg ${common}>${paths[name] || paths.overview}</svg>`;
  }

  function _readSave() {
    const save = _readJson('nefroquest-save', null);
    if (!save || typeof save !== 'object' || Array.isArray(save) || save.gameOver === true) return null;
    const characterId = save.character || save.selectedCharacter;
    if (!_number(save.level, 0) || !Object.prototype.hasOwnProperty.call(CHARACTER_META, characterId)) return null;
    if (save.lives != null && _number(save.lives, 0) <= 0) return null;
    return save;
  }

  function _emptyStats() {
    return {
      totalQuestions: 0,
      totalCorrect: 0,
      totalWrong: 0,
      byTopic: {},
      byCategory: {},
      questionHistory: [],
      dailyActivity: {},
      timeStats: { totalTime: 0, questionCount: 0 },
      mostMissed: {},
    };
  }

  function _readDetailedStats() {
    try {
      if (typeof getDetailedStats === 'function') {
        const stats = getDetailedStats();
        return stats && typeof stats === 'object' && !Array.isArray(stats) ? stats : _emptyStats();
      }
    } catch (error) {
      // O fallback abaixo mantém o estado vazio explícito.
    }
    const stored = _readJson('nefroquest-detailed-stats', _emptyStats());
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : _emptyStats();
  }

  function _readCoreSkills(stats) {
    try {
      if (typeof window.getCoreSkillsStats === 'function') {
        const skills = window.getCoreSkillsStats(stats);
        return Array.isArray(skills) ? skills : [];
      }
    } catch (error) {
      return [];
    }
    return [];
  }

  function _readAxisStats(stats) {
    const axes = typeof NEFRO_AXES !== 'undefined' && Array.isArray(NEFRO_AXES) ? NEFRO_AXES : [];
    return axes.map(axis => {
      const entry = (stats.byCategory || {})[axis.cat] || {};
      const correct = _number(entry.correct, 0);
      const wrong = _number(entry.wrong, 0);
      const total = _number(entry.total, correct + wrong) || (correct + wrong);
      return {
        id: axis.id,
        cat: axis.cat,
        label: axis.label,
        correct,
        wrong,
        total,
        accuracy: total ? (correct / total) * 100 : null,
      };
    });
  }

  function _readStudyState() {
    // A posição salva pode ser a correção de uma questão já respondida.
    const preview = window.getStudyResumePreview?.();
    return preview ? {
      resultPending: preview.final,
      remaining: preview.total - preview.answered,
      current: preview.current,
    } : null;
  }

  /**
   * Estado de memória a partir do que o FSRS-4.5 já grava por card em
   * `nefroquest-sr-data`: S (estabilidade, em dias até a retenção cair a 90%),
   * `due` e `reps`. Até aqui o dashboard lia apenas `due <= hoje` e descartava
   * o resto.
   *
   * Duas regras de honestidade valem aqui:
   *  - o denominador é sempre "itens já vistos", nunca o banco inteiro. Dizer
   *    "12 de 742" transformaria descoberta em déficit;
   *  - não há série histórica de estabilidade gravada, então nada de
   *    "era X há um mês" — a variação no tempo não é dado que o app possua.
   */
  function _scheduledCardDue(card) {
    if (!card || typeof card !== 'object' || Array.isArray(card)) return NaN;
    const due = card.due;
    if (typeof due !== 'number' && (typeof due !== 'string' || !due.trim())) return NaN;
    const timestamp = Number(due);
    return Number.isFinite(timestamp) ? timestamp : NaN;
  }

  function _memoryState() {
    const cards = _readJson('nefroquest-sr-data', {});
    const bank = Array.isArray(window.questionBank) ? window.questionBank : [];
    const validIds = new Set(bank.map(question => String(question.id || question.qid || '')).filter(Boolean));
    const vazio = { seen: 0, overdue: 0, horizon: [], consolidated: 0, medianS: null };
    if (!validIds.size) return vazio;

    const hoje = _startOfToday();
    const DIA = 86400000;
    const validos = Object.entries(cards || {})
      .filter(([qid, card]) => validIds.has(String(qid)) && card && typeof card === 'object' && !Array.isArray(card))
      .map(([, card]) => card);
    if (!validos.length) return vazio;

    const horizon = Array.from({ length: 7 }, (_, i) => ({ offset: i, count: 0 }));
    let overdue = 0;
    let consolidated = 0;
    const estabilidades = [];

    validos.forEach(card => {
      const due = _scheduledCardDue(card);
      if (Number.isFinite(due)) {
        if (due <= hoje) overdue++;
        else {
          const dias = Math.floor((due - hoje) / DIA);
          if (dias >= 0 && dias < 7) horizon[dias].count++;
        }
      }
      const S = _number(card.S, NaN);
      if (Number.isFinite(S) && S > 0) {
        estabilidades.push(S);
        if (S >= 21) consolidated++;
      }
    });

    estabilidades.sort((a, b) => a - b);
    const meio = Math.floor(estabilidades.length / 2);
    const medianS = estabilidades.length
      ? (estabilidades.length % 2 ? estabilidades[meio] : (estabilidades[meio - 1] + estabilidades[meio]) / 2)
      : null;

    return { seen: validos.length, overdue, horizon, consolidated, medianS };
  }

  function _countOverdueReviews() {
    const cards = _readJson('nefroquest-sr-data', {});
    const boundary = _startOfToday();
    const bank = Array.isArray(window.questionBank) ? window.questionBank : [];
    const validIds = new Set(bank.map(question => String(question.id || question.qid || '')).filter(Boolean));
    if (!validIds.size) return 0;
    return Object.entries(cards || {}).filter(([qid, card]) => {
      if (!validIds.has(String(qid))) return false;
      const due = _scheduledCardDue(card);
      return Number.isFinite(due) && due <= boundary;
    }).length;
  }

  function _eligibleWeakness(coreSkills) {
    return (coreSkills || [])
      .filter(skill => _number(skill.totalAnswered, 0) >= 5 && skill.accuracy != null)
      .sort((left, right) => {
        const accuracyDelta = left.accuracy - right.accuracy;
        if (accuracyDelta) return accuracyDelta;
        return right.totalAnswered - left.totalAnswered;
      })[0] || null;
  }

  function _eligibleAxisWeakness(axisStats) {
    return (axisStats || [])
      .filter(axis => axis.accuracy != null && _number(axis.total, 0) >= 5)
      .sort((left, right) => {
        const accuracyDelta = left.accuracy - right.accuracy;
        if (accuracyDelta) return accuracyDelta;
        return right.total - left.total;
      })[0] || null;
  }

  function _eligibleStrength(coreSkills) {
    return (coreSkills || [])
      .filter(skill => _number(skill.totalAnswered, 0) >= 5 && skill.accuracy != null)
      .sort((left, right) => {
        const accuracyDelta = right.accuracy - left.accuracy;
        if (accuracyDelta) return accuracyDelta;
        return right.totalAnswered - left.totalAnswered;
      })[0] || null;
  }

  /**
   * Resumo do Pulso.
   *
   * O cabeçalho promete "últimos sete dias" e os dois números exibidos eram o
   * acumulado de toda a vida: uma sessão forte de 20 questões movia 96 para
   * 116 e a média vitalícia mal se mexia — o painel cuja função é dizer "você
   * avançou desde ontem" ficava congelado. `days[].correct` já era calculado
   * em _readWeekActivity e nunca renderizado.
   *
   * A janela de sete dias passa ao destaque; o acumulado vira contexto.
   */
  /**
   * O portão real do nível.
   *
   * XP e acertos são requisitos cumulativos. A projeção compartilhada mostra
   * apenas XP aplicado à evolução e mantém o restante guardado. Consultar
   * a próxima forma nunca grava ou consome o saldo do save.
   */
  function _levelGateMarkup(data) {
    const NIVEL_MAXIMO = 10;
    const nivel = Math.max(1, _number(data.level, 1));
    if (nivel >= NIVEL_MAXIMO) return '';

    const acertos = Math.max(0, _number(data.journeyCorrect, 0));
    const exigido = nivel * 10;            // nível N+1 abre em N*10 acertos
    const faltam = Math.max(0, exigido - acertos);
    const progress = data.progression || window.NQProgression.view({ level: nivel, xp: data.xp, xpToNext: data.xpToNext, correctTotal: acertos });

    return `
      <p class="nqd-level-gate${faltam === 0 ? ' is-ready' : ''}">
        <strong>Nível ${nivel + 1} abre em ${_formatNumber(exigido)} acertos</strong>
        ${faltam ? `Faltam ${_formatNumber(faltam)} ${faltam === 1 ? 'acerto' : 'acertos'}.` : 'Acertos completos.'}
        ${progress.missingXp ? ` Faltam ${_formatNumber(progress.missingXp)} XP.` : ''}
        ${_formatNumber(progress.applied)}/${_formatNumber(progress.xpToNext)} XP aplicado.${progress.reserved ? ` ${_formatNumber(progress.reserved)} XP guardados.` : ''}
      </p>`;
  }

  function _pulseSummaryMarkup(data) {
    const semana = (data.weekActivity || []).reduce(
      (acc, dia) => ({
        total: acc.total + _number(dia.count, 0),
        certas: acc.certas + _number(dia.correct, 0),
      }),
      { total: 0, certas: 0 }
    );
    const precisaoSemana = semana.total > 0 ? Math.round((semana.certas / semana.total) * 100) : null;

    return `
      <div class="nqd-summary-strip" style="--columns:2">
        <div class="nqd-metric">
          <strong class="nqd-metric-value">${semana.total > 0 ? _formatNumber(semana.total) : '—'}</strong>
          <small class="nqd-metric-label">respostas nos sete dias</small>
          <small class="nqd-metric-context">${_formatNumber(data.totalQuestions)} desde o início</small>
        </div>
        <div class="nqd-metric">
          <strong class="nqd-metric-value">${precisaoSemana == null ? '—' : `${precisaoSemana}%`}</strong>
          <small class="nqd-metric-label">precisão nos sete dias</small>
          <small class="nqd-metric-context">${data.accuracy == null ? 'sem acumulado ainda' : `${data.accuracy}% no acumulado`}</small>
        </div>
      </div>`;
  }

  /**
   * Evolução no tempo, derivada do que já existe.
   *
   * `dailyActivity` grava {count, correct} por dia e não sofre poda — retém a
   * série inteira desde a primeira partida. Isso basta para comparar a janela
   * de sete dias com os sete anteriores sem coletar nada novo.
   *
   * Regras de honestidade:
   *  - só compara com amostra mínima nas DUAS janelas; abaixo disso a
   *    diferença é ruído e a tela declara que não há base de comparação;
   *  - a variação vem sempre com os dois números e o tamanho de cada amostra,
   *    para o leitor julgar o peso;
   *  - duas janelas não fazem curva: é comparação, não tendência extrapolada.
   */
  function _compareWindows(stats) {
    const MINIMO = 10;
    const atividade = stats && typeof stats.dailyActivity === 'object' && stats.dailyActivity ? stats.dailyActivity : {};

    const janela = (inicio, fim) => {
      let total = 0;
      let certas = 0;
      for (let offset = inicio; offset < fim; offset += 1) {
        const data = new Date();
        data.setHours(12, 0, 0, 0);
        data.setDate(data.getDate() - offset);
        const entrada = atividade[_localDateKey(data)];
        if (!entrada || typeof entrada !== 'object') continue;
        total += Math.max(0, _number(entrada.count, 0));
        certas += Math.max(0, _number(entrada.correct, 0));
      }
      return { total, certas, precisao: total > 0 ? Math.round((certas / total) * 100) : null };
    };

    const agora = janela(0, 7);
    const antes = janela(7, 14);
    const comparavel = agora.total >= MINIMO && antes.total >= MINIMO;

    return { agora, antes, comparavel, minimo: MINIMO, delta: comparavel ? agora.precisao - antes.precisao : null };
  }

  function _evolutionMarkup(stats) {
    const c = _compareWindows(stats);
    if (!c.comparavel) {
      const falta = c.antes.total < c.minimo && c.agora.total >= c.minimo;
      return `<p class="nqd-evolution is-forming">${falta
        ? 'Ainda sem semana anterior comparável — a evolução aparece quando as duas janelas tiverem amostra.'
        : `A comparação entre semanas exige ao menos ${c.minimo} respostas em cada uma.`}</p>`;
    }

    const sinal = c.delta > 0 ? 'sobe' : c.delta < 0 ? 'desce' : 'estavel';
    const texto = c.delta > 0
      ? `Subiu ${c.delta} ponto${c.delta === 1 ? '' : 's'} em relação à semana anterior`
      : c.delta < 0
        ? `Caiu ${Math.abs(c.delta)} ponto${Math.abs(c.delta) === 1 ? '' : 's'} em relação à semana anterior`
        : 'Estável em relação à semana anterior';

    return `
      <p class="nqd-evolution" data-trend="${sinal}">
        <strong>${_escape(texto)}.</strong>
        <span class="nqd-evolution-detail">${c.agora.precisao}% em ${_formatNumber(c.agora.total)} respostas, contra ${c.antes.precisao}% em ${_formatNumber(c.antes.total)}.</span>
      </p>`;
  }

  function _readWeekActivity(stats) {
    const activity = stats.dailyActivity && typeof stats.dailyActivity === 'object' ? stats.dailyActivity : {};
    const days = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setHours(12, 0, 0, 0);
      date.setDate(date.getDate() - offset);
      const key = _localDateKey(date);
      const entry = activity[key] && typeof activity[key] === 'object' ? activity[key] : {};
      const count = Math.max(0, _number(entry.count, 0));
      const correct = Math.max(0, _number(entry.correct, 0));
      days.push({
        key,
        label: date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''),
        count,
        correct,
      });
    }
    return days;
  }

  function _buildActions(data) {
    const actions = [];

    if (data.studyState?.resultPending) {
      actions.push({
        kind: 'study',
        kicker: 'Sessão em andamento',
        title: 'Ver o resultado do estudo',
        detail: 'Todas as questões foram respondidas. A última correção continua salva.',
        action: '_dashContinueStudy',
        actionLabel: 'Abrir correção e resultado',
      });
    } else if (data.studyState && data.studyState.remaining > 0) {
      actions.push({
        kind: 'study',
        kicker: 'Sessão em andamento',
        title: `Retomar ${data.studyState.remaining} ${data.studyState.remaining === 1 ? 'questão restante' : 'questões restantes'}`,
        detail: 'Continue de onde parou.',
        action: '_dashContinueStudy',
        actionLabel: 'Retomar estudo',
      });
    }

    if (!actions.length && data.overdueReviews > 0) {
      actions.push({
        kind: 'review',
        kicker: 'Revisão',
        title: `${data.overdueReviews} ${data.overdueReviews === 1 ? 'questão para revisar' : 'questões para revisar'}`,
        detail: (() => { const minutes = _estimativaDeMinutos(data.stats, data.overdueReviews); return minutes ? `Cerca de ${minutes} min no seu ritmo.` : ''; })(),
        action: '_dashStartSRStudy',
        actionLabel: 'Revisar agora',
      });
    }

    if (!actions.length && data.axisWeakness) {
      const needsAttention = data.axisWeakness.accuracy < 70;
      actions.push({
        kind: 'gap',
        kicker: needsAttention ? 'Ponto de atenção' : 'Manutenção sugerida',
        title: data.axisWeakness.label,
        detail: `${Math.round(data.axisWeakness.accuracy)}% em ${data.axisWeakness.total} respostas${needsAttention ? '' : ' · menor resultado relativo'}`,
        action: '_dashGoAxisWeakness',
        actionLabel: 'Estudar esta área',
      });
    }

    if (!actions.length) actions.push({
      kind: 'practice',
      kicker: 'Estudo direcionado',
      title: 'Por onde quer começar?',
      detail: 'Até 20 questões por área.',
      action: 'openDirectedStudy',
      actionLabel: 'Escolher área',
    });
    return actions.map(action => ({ ...action, primary: true }));
  }

  function _collectData(topicsLoadError) {
    const save = _readSave();
    const stats = _readDetailedStats();
    const coreSkills = _readCoreSkills(stats);
    const axisStats = _readAxisStats(stats);
    const weakness = _eligibleWeakness(coreSkills);
    const axisWeakness = _eligibleAxisWeakness(axisStats);
    const strength = _eligibleStrength(coreSkills);
    const progression = save ? window.projectSavedProgress(save) : null;
    const level = progression ? progression.level : null;
    const xp = progression ? progression.xp : 0;
    const xpToNext = progression ? progression.xpToNext : window.NQProgression.costForLevel(1);
    const totalQuestions = Math.max(0, _number(stats.totalQuestions, 0));
    const totalCorrect = Math.max(0, _number(stats.totalCorrect, 0));
    const characterId = save && CHARACTER_META[save.character || save.selectedCharacter]
      ? (save.character || save.selectedCharacter)
      : null;
    const character = characterId ? CHARACTER_META[characterId] : null;
    const evolutionLevel = Math.min(10, Math.max(1, level || 1));
    const avatar = character
      ? `assets/classes-cinema/${character.folder}/nivel_${String(evolutionLevel).padStart(2, '0')}.${character.ext}`
      : null;
    const nextBadge = BADGE_MILESTONES.find(badge => _number(save && save.correctTotal, 0) < badge.required) || null;

    const data = {
      pilot: !!window.NQPilot?.active,
      save,
      stats,
      coreSkills,
      axisStats,
      weakness,
      axisWeakness,
      strength,
      level,
      xp,
      xpToNext,
      progression,
      totalQuestions,
      totalCorrect,
      accuracy: totalQuestions ? Math.round((totalCorrect / totalQuestions) * 100) : null,
      characterId,
      character,
      avatar,
      nextAvatar: character && level < 10
        ? `assets/classes-cinema/${character.folder}/nivel_${String(evolutionLevel + 1).padStart(2, '0')}.${character.ext}`
        : null,
      nextBadge,
      journeyCorrect: Math.max(0, _number(save && save.correctTotal, 0)),
      studyState: _readStudyState(),
      overdueReviews: _countOverdueReviews(),
      memory: _memoryState(),
      weekActivity: _readWeekActivity(stats),
      evolution: _evolutionMarkup(stats),
      topicsLoadError: !!topicsLoadError,
    };
    data.actions = _buildActions(data);
    return data;
  }

  function _plainUserTitle(totalCorrect) {
    if (totalCorrect >= 1500) return 'Grão-Mestre da Uremia';
    if (totalCorrect >= 800) return 'Conselheiro Renal';
    if (totalCorrect >= 400) return 'Patrono dos Glomérulos';
    if (totalCorrect >= 150) return 'Erudito do Equilíbrio';
    if (totalCorrect >= 50) return 'Escriba dos Rins';
    if (totalCorrect >= 15) return 'Nefro-Iniciado';
    return 'Aspirante da Guilda';
  }

  function _playerName() {
    const user = window.authUser;
    const metadata = user && user.user_metadata;
    return (metadata && (metadata.full_name || metadata.name || metadata.nickname)) || 'Jogador local';
  }

  function _navMarkup() {
    return visibleTabs().map((tab, index) => `
      <button type="button"
        class="nqd-nav-item nq-dash-tab${index === 0 ? ' is-active active' : ''}"
        id="nqdTab-${tab.id}"
        role="tab"
        aria-selected="${index === 0 ? 'true' : 'false'}"
        aria-controls="nqdPane-${tab.id}"
        tabindex="${index === 0 ? '0' : '-1'}"
        data-dash-tab="${tab.id}">
        <span class="nqd-nav-icon">${_svg(tab.id)}</span>
        <span class="nqd-nav-label">${tab.id === 'library' && directStudy() ? 'Biblioteca' : tab.label}</span>
      </button>
    `).join('');
  }

  function _shellMarkup(bodyMarkup, state) {
    const mobileNav = window.matchMedia && window.matchMedia('(max-width: 61.25rem)').matches;
    const profile = state === 'ready' && !directStudy() && _dashboardData?.save
      ? `<div class="nqd-profile">
          <span class="nqd-profile-copy"><strong class="nqd-profile-name">${_escape(_playerName())}</strong><small class="nqd-profile-level">${_escape(_plainUserTitle(_dashboardData.totalCorrect))}</small></span>
        </div>`
      : '';
    if (_activeTab === 'mapa') {
      return `<div class="nqd-shell nqd-directed">
        <main class="nqd-main"><div class="nqd-content">
          <button type="button" class="nqd-back" data-action="closeDashboard">${_svg('back')}<span>${_returnLabel}</span></button>
          ${window.NQPilot?.active ? '<p role="status">Piloto · progresso local</p>' : ''}
          ${bodyMarkup}
        </div></main>
      </div>`;
    }
    return `
      <div class="nqd-shell">
        <aside class="nqd-rail">
          <div class="nqd-rail-header">
            <div class="nqd-brand-row">
              <span class="nqd-brand" aria-label="NefroQuest">Nefro<em>Quest</em></span>
              <span class="nqd-rail-kicker">${window.NQPilot?.active ? 'Painel · Piloto' : 'Painel'}</span>
              <button type="button" class="nqd-brand-close" data-action="closeDashboard" aria-label="${_returnLabel}">${_svg('back')}</button>
            </div>
          </div>
          ${state === 'ready' ? `
            ${profile}
            <nav class="nqd-nav" aria-label="Áreas do Painel" role="navigation">
              <div role="tablist" aria-orientation="${mobileNav ? 'horizontal' : 'vertical'}">${_navMarkup()}</div>
            </nav>
          ` : ''}
          <div class="nqd-rail-footer"><button type="button" class="nqd-back" data-action="closeDashboard">${_svg('back')}<span>${_returnLabel}</span></button></div>
        </aside>
        <main class="nqd-main">
          <div class="nqd-content">${window.NQPilot?.active ? '<p class="nqd-section-copy" role="status" data-pilot-dashboard>Estatísticas e coleção do piloto, salvas apenas neste dispositivo.</p>' : ''}${bodyMarkup}</div>
        </main>
      </div>
    `;
  }

  function _loadingMarkup() {
    return _shellMarkup(`
      <div class="nqd-loading" role="status" aria-live="polite">
        <span class="nqd-loading-line" aria-hidden="true"></span>
        <h2>Preparando seu Painel…</h2>
      </div>
    `, 'loading');
  }

  function _actionsMarkup(actions) {
    const marks = {
      study: '<path d="M7 9c5-2 9-1 13 2v19c-4-3-8-4-13-2zm13 2c4-3 8-4 13-2v19c-5-2-9-1-13 2V11Z"/><path d="M11 14h5m-5 5h5m8-5h5m-5 5h5"/>',
      review: '<path d="M10 11a14 14 0 1 1-3 14M5 11h7v7"/><path d="M20 12v9l6 3"/>',
      gap: '<circle cx="20" cy="20" r="13"/><circle cx="20" cy="20" r="6"/><path d="m20 20 12-12m-2-3 5 0 0 5"/>',
    };
    return actions.map(item => `
      <article class="nqd-next-action${item.primary ? ' is-primary' : ''}" data-action-kind="${_escape(item.kind)}">
        <span class="nqd-action-emblem" aria-hidden="true"><svg viewBox="0 0 40 40" focusable="false"><circle class="nqd-emblem-orbit" cx="20" cy="20" r="19"/>${marks[item.kind === 'practice' ? 'study' : item.kind] || marks.journey}</svg></span>
        <div class="nqd-next-action-copy">
          <small>${_escape(item.kicker)}</small>
          <strong>${_escape(item.title)}</strong>
            ${item.detail ? `<p>${_escape(item.detail)}</p>` : ''}
        </div>
        ${item.action ? `<button type="button" class="${item.primary ? 'nqd-primary-action' : 'nqd-text-action'}" data-action="${item.action}"${item.primary ? ' data-nqd-primary="true"' : ''}><span>${_escape(item.actionLabel)}</span>${_svg('arrow')}</button>` : ''}
      </article>
    `).join('');
  }

  /**
   * Estimativa de duração a partir do ritmo REAL, ou nada.
   *
   * `timeStats` acumula tempo total e número de questões. Com amostra pequena a
   * média é ruído, então abaixo de 10 respostas a estimativa simplesmente não
   * aparece — é a única informação desta seção que projeta futuro, e ela precisa
   * se calar quando não sabe. Nunca um valor padrão "≈ 8 min" que ninguém mediu.
   */
  function _estimativaDeMinutos(stats, quantidade) {
    const t = stats && stats.timeStats;
    const respondidas = _number(t && t.questionCount, 0);
    const segundos = _number(t && t.totalTime, 0);
    if (respondidas < 10 || segundos <= 0 || !quantidade) return null;
    const minutos = Math.round((segundos / respondidas) * quantidade / 60);
    return minutos >= 1 ? minutos : null;
  }

  function _memoryMarkup(memory, stats, reviewPromoted = false) {
    const DIA_LABEL = ['hoje', 'amanhã', 'em 2 dias', 'em 3 dias', 'em 4 dias', 'em 5 dias', 'em 6 dias'];

    if (!memory?.seen) return `
      <details class="nqd-overview-explanation nqd-memory-section" data-overview-section="review">
        <summary>Quando começo a revisar?</summary>
        <p>Depois das primeiras respostas, você verá aqui as próximas revisões.</p>
      </details>`;

    const naSemana = memory.horizon.reduce((soma, dia) => soma + dia.count, 0);
    const pico = Math.max(1, ...memory.horizon.map(dia => dia.count));
    const vencidas = _number(memory.overdue, 0);
    const minutos = _estimativaDeMinutos(stats, vencidas);

    const acoes = `
        <div class="nqd-study-actions">
          <button type="button" class="nqd-text-action nqd-study-primary" data-action="_dashExploreSkills">Combinar áreas${_svg('arrow')}</button>
          ${vencidas > 0 && !reviewPromoted ? `
          <button type="button" class="nqd-study-secondary" data-action="_dashStartSRStudy">
            <strong>Revisar ${_formatNumber(vencidas)} ${vencidas === 1 ? 'vencida' : 'vencidas'}</strong>
            <small>${minutos ? `cerca de ${minutos} min, no seu ritmo` : 'o que a memória pede hoje'}</small>
          </button>` : ''}
        </div>`;

    return `
      <section class="nqd-section nqd-memory-section" data-overview-section="review" aria-labelledby="nqdMemoryTitle">
        <header class="nqd-section-header"><div>
          <h2 class="nqd-section-title" id="nqdMemoryTitle">Agenda de revisão</h2>
        </div></header>
        ${acoes}
        <div class="nqd-summary-strip" style="--columns:2">
          <div class="nqd-metric">
            <strong class="nqd-metric-value">${_formatNumber(memory.overdue)}</strong>
            <small class="nqd-metric-label">${memory.overdue === 1 ? 'questão para revisar agora' : 'questões para revisar agora'}</small>
          </div>
          <div class="nqd-metric">
            <strong class="nqd-metric-value">${_formatNumber(memory.seen)}</strong>
            <small class="nqd-metric-label">${memory.seen === 1 ? 'questão no histórico de revisão' : 'questões no histórico de revisão'}</small>
          </div>
        </div>

        <div class="nqd-memory-horizon" role="group" aria-label="Revisões previstas para os próximos sete dias">
          ${memory.horizon.map((dia, i) => `
            <span class="nqd-memory-day${dia.count ? ' has-due' : ''}" style="--h:${(0.25 + (dia.count / pico) * 1.75).toFixed(2)}rem">
              <i aria-hidden="true"></i>
              <small>${_escape(DIA_LABEL[i])}</small>
              <strong>${dia.count || ''}</strong>
              <span class="nqd-sr-only">${dia.count} ${dia.count === 1 ? 'revisão' : 'revisões'} ${_escape(DIA_LABEL[i])}</span>
            </span>
          `).join('')}
        </div>

        <p class="nqd-memory-note">${naSemana > 0
          ? `${_formatNumber(naSemana)} ${naSemana === 1 ? 'revisão prevista' : 'revisões previstas'} nos próximos sete dias.`
          : vencidas > 0
            ? `Você tem ${_formatNumber(vencidas)} ${vencidas === 1 ? 'questão' : 'questões'} para revisar agora. As próximas datas serão atualizadas conforme você revisar.`
            : 'Nenhuma revisão prevista para os próximos sete dias.'}</p>
        <details class="nqd-overview-explanation"><summary>Como funcionam as revisões?</summary><p>Depois de cada resposta, o NefroQuest sugere uma próxima data para aquela questão. Erros antecipam a revisão; novos acertos podem aumentar o intervalo.</p><p>“Revisar agora” reúne as questões que já chegaram à data, inclusive as atrasadas. O calendário mostra as próximas revisões. As datas são sugestões: você pode estudar quando quiser.</p></details>
      </section>
    `;
  }

  function _weekPulseMarkup(days) {
    const max = Math.max(1, ...(days || []).map(day => day.count));
    return `
      <section class="nqd-pulse-bars" tabindex="0" aria-label="Decisões registradas nos últimos sete dias">
        ${(days || []).map(day => {
          const height = day.count ? Math.max(12, Math.round((day.count / max) * 100)) : 4;
          return `<span class="nqd-pulse-day" style="--pulse:${height}%" title="${_escape(day.label)}: ${day.count} ${day.count === 1 ? 'decisão' : 'decisões'}"><i aria-hidden="true"></i><small>${_escape(day.label)}</small><strong>${day.count}</strong></span>`;
        }).join('')}
      </section>
    `;
  }

  function _formLevels(data) {
    const current = Math.min(10, Math.max(1, Math.floor(_number(data.level, 1))));
    return [current, current + 1, current + 2].filter(level => level <= 10);
  }

  function _formImage(data, level) {
    return `assets/classes-cinema/${data.character.folder}/nivel_${String(level).padStart(2, '0')}.${data.character.ext}`;
  }

  function _formSilhouette(characterId) {
    const shapes = {
      glomerulus: '<path d="M29 9h22l5 17-5 12H29l-5-12zM24 42h32l10 9 5 39H9l5-39zM6 36h5v57H6zM1 44h15v4H1z"/>',
      aquaria: '<path d="M39 3 20 31h37zM27 29h25v9l-8 8 14 14 12 33H10l12-33 13-14-8-8zM68 18h4v76h-4zM64 12a6 6 0 1 1 12 0 6 6 0 0 1-12 0z"/>',
      nephros: '<path d="M39 9c-10 0-16 8-16 18 0 8 4 14 9 17C18 48 12 61 11 85l-3 9h55l-3-9C59 61 53 48 45 44c6-3 10-9 10-17C55 17 49 9 39 9zM68 9h4v85h-4zM61 17h18v4H61z"/>',
    };
    return `<svg class="nqd-form-silhouette" viewBox="0 0 80 100" aria-hidden="true">${shapes[characterId] || shapes.nephros}</svg>`;
  }

  function _formTrailMarkup(data) {
    const levels = _formLevels(data);
    return `
      <ol class="nqd-form-trail" aria-label="Formas de ${_escape(data.character.name)}" style="--form-count:${levels.length}">
        ${levels.map((level, index) => `
          <li class="${index === 0 ? 'is-current' : index === 1 ? 'is-next' : 'is-future'}">
            <button type="button" class="nqd-form-node" data-action="_dashPreviewForm" data-pass-this="1" data-form-level="${level}" aria-label="Ver ${index === 0 ? 'forma atual' : index === 1 ? 'próxima forma' : 'forma seguinte'} de ${_escape(data.character.name)}, nível ${level}">
              <span class="nqd-form-portrait">${index === 2 ? _formSilhouette(data.characterId) : `<img src="${_escape(_formImage(data, level))}" alt="" width="230" height="230" loading="lazy" decoding="async">`}</span>
              <span class="nqd-form-label"><small>${index === 0 ? (level === 10 ? 'Forma máxima' : 'Atual') : index === 1 ? 'Próxima' : 'Adiante'}</small><strong>Nível ${level}</strong></span>
            </button>
          </li>`).join('')}
      </ol>`;
  }

  function _dashPreviewForm(opener) {
    const root = document.getElementById('nqDashboard');
    const data = _dashboardData;
    const level = _number(opener && opener.dataset.formLevel, 0);
    if (!root || !data?.save || !data.character || !_formLevels(data).includes(level) || root.querySelector('.nqd-form-dialog')) return;
    const current = _formLevels(data)[0];
    const requiredCorrect = (level - 1) * 10;
    const remainingCorrect = Math.max(0, requiredCorrect - data.journeyCorrect);
    let requiredXp = 0;
    for (let step = current; step < level; step += 1) {
      if (typeof window.xpForLevel !== 'function') return;
      requiredXp += window.xpForLevel(step);
    }
    const remainingXp = Math.max(0, requiredXp - data.xp);
    const requirement = level === current
      ? (level === 1 ? 'Forma inicial, disponível ao escolher este guardião.' : 'Esta é a forma atual da sua jornada.')
      : `O nível ${level} exige ${_formatNumber(requiredCorrect)} acertos na jornada${remainingCorrect ? ` — faltam ${_formatNumber(remainingCorrect)}` : ' — marco de acertos atingido'}.`;
    const xpRequirement = level === current ? '' : remainingXp
      ? `XP restante até esta forma: ${_formatNumber(remainingXp)}, considerando a barra atual. Acertos e XP precisam estar liberados para a evolução acontecer.`
      : 'O XP necessário já está acumulado. A evolução acontece ao receber XP com o marco de acertos liberado.';
    const dialog = document.createElement('dialog');
    dialog.className = 'nqd-form-dialog';
    dialog.setAttribute('aria-labelledby', 'nqdFormPreviewTitle');
    dialog.setAttribute('aria-describedby', 'nqdFormPreviewRequirement');
    dialog.innerHTML = `
      <header><small>${level === current ? 'Forma atual' : 'Evolução do guardião'}</small><button type="button" class="nqd-form-close" aria-label="Fechar arte ampliada">×</button><h2 id="nqdFormPreviewTitle">${_escape(data.character.name)} · Nível ${level}</h2></header>
      <div class="nqd-form-preview-art"><img src="${_escape(_formImage(data, level))}" alt="${_escape(data.character.name)}, forma do nível ${level}" width="230" height="230"></div>
      <div id="nqdFormPreviewRequirement" class="nqd-form-requirement"><p>${_escape(requirement)}</p>${xpRequirement ? `<p>${_escape(xpRequirement)}</p>` : ''}</div>`;
    dialog.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.key === 'Tab') {
        event.preventDefault();
        dialog.querySelector('.nqd-form-close').focus({ preventScroll: true });
      }
    });
    dialog.querySelector('.nqd-form-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      const bounds = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) dialog.close();
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (opener.isConnected && !opener.closest('[hidden], [inert]')) opener.focus({ preventScroll: true });
    }, { once: true });
    root.appendChild(dialog);
    dialog.showModal();
    dialog.querySelector('.nqd-form-close').focus({ preventScroll: true });
  }

  // A trilha mostra o caminho inteiro de uma vez: é o objetivo do jogo, e por
  // isso abre a sala, no lugar de um cartão só com o próximo selo.
  function _stageMarkup(data) {
    const acertos = Math.min(100, data.journeyCorrect);
    const proximo = data.nextBadge;
    const faltam = proximo ? proximo.required - data.journeyCorrect : 0;
    return `
      <section class="nqd-stage" aria-label="Sua jornada">
        ${data.save ? `<div class="nqd-stage-art"><img src="${_escape(data.avatar)}" alt="" decoding="async"></div>` : ''}
        <div class="nqd-stage-body">
          <p class="nqd-stage-title">${_escape(data.save ? _plainUserTitle(data.totalCorrect) : 'Escolha seu guardião')}</p>
          <h2 class="nqd-stage-name">${_escape(data.save ? _playerName() : 'Novo jogador')}</h2>
          <p class="nqd-stage-meta">${data.save ? `Nível ${_formatNumber(data.level)} · ${_formatNumber(data.journeyCorrect)} de 100 acertos nesta jornada` : 'Sua jornada começa na primeira questão.'}</p>
          <ol class="nqd-stage-trail" style="--acertos:${acertos}%" aria-label="Selos da jornada">
            ${BADGE_MILESTONES.map(selo => {
              const estado = data.journeyCorrect >= selo.required ? 'is-done' : proximo && selo.id === proximo.id ? 'is-next' : '';
              return `<li class="${estado}" style="--pos:${selo.required}%"><img src="assets/badges/badge${selo.id}.webp" alt="" decoding="async"><span>${selo.required}<span class="nqd-sr-only"> acertos: ${_escape(selo.name)}${estado === 'is-done' ? ', conquistado' : ''}</span></span></li>`;
            }).join('')}
          </ol>
          <p class="nqd-stage-next">${proximo ? `Próximo selo: <strong>${_escape(proximo.name)}</strong>, ${faltam === 1 ? 'falta 1 acerto' : `faltam ${_formatNumber(faltam)} acertos`}.` : 'Os cinco selos da jornada são seus.'}</p>
        </div>
      </section>
    `;
  }

  function _tabOverview(data) {
    const reviewPromoted = data.actions.some(action => action.kind === 'review');
    return `
      <section class="nqd-pane nq-dash-pane active" id="nqdPane-overview" role="tabpanel" aria-labelledby="nqdTab-overview" data-dash-pane="overview">
        <h1 class="nqd-title-lg">Visão geral</h1>
        ${data.save && !directStudy() ? `<details class="nqd-overview-explanation"><summary>Minha jornada</summary>${_stageMarkup(data)}</details>` : ''}
        ${data.topicsLoadError ? '<div class="nqd-notice" role="status">Alguns dados não carregaram. Exibindo seu progresso salvo.</div>' : ''}
        <div class="nqd-overview-flow">
          <section class="nqd-next-actions" data-overview-section="now" aria-label="Próximo passo">
            <div class="nqd-next-actions-list">${_actionsMarkup(data.actions)}</div>
          </section>
            <section class="nqd-learning-pulse" data-overview-section="pace">
            <header class="nqd-section-header"><h2 class="nqd-section-title">Últimos sete dias</h2></header>
              ${data.stats.totalQuestions > 0 ? `
                <div class="nqd-pace-summary">${_pulseSummaryMarkup(data)}${_weekPulseMarkup(data.weekActivity)}</div>
                <details class="nqd-overview-explanation"><summary>Ver comparação e histórico</summary>
                  ${data.evolution || ''}
                  ${data.strength ? `<p class="nqd-strength"><span>Melhor desempenho observado</span><strong>${_escape(data.strength.label)}</strong><small>${Math.round(data.strength.accuracy)}% · ${data.strength.totalAnswered} respostas</small></p>` : ''}
                </details>
            ` : '<p class="nqd-empty-learning">Seus acertos e revisões aparecem aqui depois da primeira sessão.</p>'}
            </section>
          ${_memoryMarkup(data.memory, data.stats, reviewPromoted)}
        </div>
      </section>
    `;
  }

  function _errorHistoryMarkup(data) {
    const wrong = data.stats?.totalWrong;
    if (!Number.isSafeInteger(wrong) || wrong <= 0) return '';
    const areas = data.axisStats.filter(axis => Number.isSafeInteger(axis.wrong) && axis.wrong > 0 &&
      Number.isSafeInteger(axis.total) && axis.total >= axis.wrong)
      .sort((a,b) => b.wrong - a.wrong).slice(0,3);
    return `<p class="nqd-error-context"><strong>${_formatNumber(wrong)} ${wrong === 1 ? 'resposta incorreta' : 'respostas incorretas'}</strong> no histórico, incluindo repetições.</p>
      ${areas.length ? `<ul class="nqd-error-areas" aria-label="Áreas com mais respostas incorretas">${areas.map(axis =>
        `<li><span>${_escape(axis.label)}</span><strong>${_formatNumber(axis.wrong)} ${axis.wrong === 1 ? 'erro' : 'erros'} em ${_formatNumber(axis.total)} ${axis.total === 1 ? 'resposta' : 'respostas'}</strong></li>`).join('')}</ul>` : ''}`;
  }

  function _errorPatternsMarkup() {
    const data = _readJson('nefroquest-error-reasons', { counts: {} });
    const counts = data && data.counts;
    const containerValid = counts && typeof counts === 'object' && !Array.isArray(counts);
    const parsed = Object.entries(containerValid ? counts : {}).map(([reason, value]) => [reason,
      typeof value === 'number' || typeof value === 'string' ? _number(value, NaN) : NaN]);
    const incomplete = (counts != null && !containerValid) || parsed.some(([, count]) => !Number.isSafeInteger(count) || count < 0);
    const rows = parsed.filter(([, count]) => Number.isSafeInteger(count) && count > 0)
      .sort((left, right) => right[1] - left[1]);
    const now = Date.now(), monthAgo = now - 30 * 86400000;
    const activity = (Array.isArray(data?.log) ? data.log : []).filter(entry => entry && typeof entry === 'object' && !Array.isArray(entry)
      && typeof entry.qid === 'string' && entry.qid.trim().length > 0
      && typeof entry.reason === 'string' && Number.isSafeInteger(entry.ts) && entry.ts >= monthAgo && entry.ts <= now)
      .sort((left, right) => right.ts - left.ts);

    if (!rows.length) {
      return `<p class="nqd-error-empty">${incomplete ? 'Os motivos registrados não puderam ser exibidos.' : 'Depois de errar na Jornada ou no Estudo direcionado, abra “Refletir sobre o erro”. Ao marcar o motivo, você verá a distribuição aqui neste aparelho.'}</p>`;
    }

    const total = rows.reduce((sum, [, count]) => sum + BigInt(count), 0n);
    return `<p class="nqd-error-context"><strong class="nqd-error-total">${total.toLocaleString('pt-BR')}</strong> ${total === 1n ? 'reflexão registrada' : 'reflexões registradas'}. Distribuição entre os motivos que você informou.</p>
      <div class="nqd-error-ledger" role="list" aria-label="Motivos registrados">${rows.map(([reason, count]) => {
        const share = count / Number(total) * 100;
        const label = share > 0 && share < .1 ? 'menos de 0,1%' : share.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
        const reasonLabel = Object.prototype.hasOwnProperty.call(ERROR_REASON_LABELS, reason) ? ERROR_REASON_LABELS[reason] : reason;
        const recent = activity.filter(entry => entry.reason === reason).slice(0, Math.min(3, count));
        const recentMarkup = recent.length ? `<ol class="nqd-error-activity">${recent.map(entry => {
          const date = new Date(entry.ts);
          return `<li>Reflexão registrada em <time datetime="${date.toISOString()}">${_escape(date.toLocaleString('pt-BR', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}))}</time></li>`;
        }).join('')}</ol>` : '<p>Nenhuma atividade recente disponível para este motivo.</p>';
        return `<div role="listitem"><span>${_escape(reasonLabel)}</span><span class="nqd-error-count"><strong>${_formatNumber(count)}</strong><small>${count === 1 ? 'registro' : 'registros'}</small><span class="nqd-error-share">${label}</span><span class="nqd-sr-only"> dos registros</span></span><div class="nqd-error-bar" aria-hidden="true"><span style="width:${share}%"></span></div><details class="nqd-error-detail"><summary>Ver atividade recente<span class="nqd-sr-only">: ${_escape(reasonLabel)}</span></summary><p>Até três reflexões disponíveis dos últimos 30 dias. A frequência acima inclui todos os registros acumulados.</p>${recentMarkup}</details></div>`;
      }).join('')}</div>
      <div class="nqd-error-study"><p>Escolha uma área para continuar estudando.</p><button type="button" class="nqd-action" data-action="_dashExploreSkills">Escolher uma área de estudo ${_svg('arrow')}</button></div>
      <p class="nqd-error-note">A reflexão é opcional: estes registros não representam todos os seus erros.</p>${incomplete ? '<p class="nqd-error-note">Alguns valores não puderam ser exibidos.</p>' : ''}`;
  }

  function _tabSkills(data, skillId) {
    return `
      <section class="nqd-pane nq-dash-pane" id="nqdPane-skills" role="tabpanel" aria-labelledby="nqdTab-skills" data-dash-pane="skills" hidden>
        ${window.NQDashboardSkills.render(data.coreSkills, skillId)}
        <section class="nqd-section nqd-error-patterns"><header class="nqd-section-header"><div><h2 class="nqd-section-title">Como você erra</h2></div></header>${_errorHistoryMarkup(data)}${_errorPatternsMarkup()}</section>
      </section>
    `;
  }

  function _mapStatus(stat) {
    const total = _number(stat && stat.t, 0);
    const correct = _number(stat && stat.c, 0);
    if (!total) return { key: 'unseen', label: 'Ainda sem respostas', rank: 3 };
    if (total < 5) return { key: 'sample', label: 'Poucas respostas para comparar', rank: 2 };
    const accuracy = correct / total;
    if (accuracy < 0.5) return { key: 'attention', label: 'Menos da metade de acertos', rank: 0 };
    if (accuracy < 0.7 || total < 10) return { key: 'consolidating', label: total < 10 ? 'Resultado de 5 a 9 respostas' : 'De 50% a menos de 70% de acertos', rank: 1 };
    return { key: 'consistent', label: '70% ou mais em 10+ respostas', rank: 4 };
  }

  function _mapStudyPreview(category) {
    const axes = typeof NEFRO_AXES !== 'undefined' && Array.isArray(NEFRO_AXES) ? NEFRO_AXES : [];
    if (typeof topics === 'undefined' || !Array.isArray(topics)) return '';
    // Same read-only category set used by _selectStudyCategories and native Study.
    const selectedCategories = new Set(axes.filter(axis => axis.cat === category).map(axis => axis.cat));
    if (!selectedCategories.size) return '';
    const pool = topics.filter(question => selectedCategories.has(question.cat)).length;
    const session = Math.min(20, pool);
    return `<small class="nqd-map-study-preview" data-map-study-preview data-category="${_escape(category)}" data-pool="${pool}" data-session="${session}">${_formatNumber(pool)} ${pool === 1 ? 'questão disponível' : 'questões disponíveis'} · sessão de ${session}</small>`;
  }

  function _tabMapa() {
    const competencies = typeof NQ_COMPETENCIES !== 'undefined' && Array.isArray(NQ_COMPETENCIES) ? NQ_COMPETENCIES : [];
    const statsRaw = typeof nqGetCompStats === 'function' ? nqGetCompStats() : _readJson('nefroquest-comp-stats', {});
    const stats = statsRaw && typeof statsRaw === 'object' && !Array.isArray(statsRaw) ? statsRaw : {};
    const mappedResponses = Object.values(stats).reduce((sum, entry) => sum + Math.max(0, _number(entry && entry.t, 0)), 0);
    const groups = new Map();
    competencies.forEach(comp => {
      if (!groups.has(comp.cat)) groups.set(comp.cat, []);
      groups.get(comp.cat).push(comp);
    });
    const axisLabels = new Map((_dashboardData.axisStats || []).map(axis => [axis.cat, axis.label]));
    const allAxes = typeof NEFRO_AXES !== 'undefined' && Array.isArray(NEFRO_AXES) ? NEFRO_AXES : [];
    allAxes.forEach(axis => axisLabels.set(axis.cat, axis.label));
    const identityByCategory = new Map();
    const coreSkills = Array.isArray(window.CORE_SKILLS) ? window.CORE_SKILLS : [];
    coreSkills.forEach(skill => {
      (Array.isArray(skill.categories) ? skill.categories : []).forEach(cat => identityByCategory.set(cat, skill.id));
    });

    const groupEntries = [...groups.entries()].map(([cat, comps]) => {
      const ordered = [...comps].sort((left, right) => _mapStatus(stats[left.id]).rank - _mapStatus(stats[right.id]).rank);
      const explored = ordered.filter(comp => _number((stats[comp.id] || {}).t, 0) > 0).length;
      const statuses = [...new Set(ordered.map(comp => _mapStatus(stats[comp.id]).key))];
      const priority = Math.min(...ordered.map(comp => _mapStatus(stats[comp.id]).rank));
      const label = axisLabels.get(cat) || cat;
      const eligible = ordered.filter(comp => _number((stats[comp.id] || {}).t, 0) >= 5);
      const weakest = eligible.sort((left, right) => {
        const a = stats[left.id]; const b = stats[right.id];
        return a.c / a.t - b.c / b.t || b.t - a.t;
      })[0];
      return { cat, label, identity: identityByCategory.get(cat) || '', ordered, explored, statuses, priority, weakest };
    }).sort((left, right) => Number(!!right.weakest) - Number(!!left.weakest) ||
      (left.weakest ? stats[left.weakest.id].c / stats[left.weakest.id].t : Infinity) -
      (right.weakest ? stats[right.weakest.id].c / stats[right.weakest.id].t : Infinity) ||
      left.priority - right.priority ||
      left.label.localeCompare(right.label, 'pt-BR'));

    const recommendation = groupEntries.find(group => group.weakest);
    const withResponses = competencies.filter(comp => _number((stats[comp.id] || {}).t, 0) > 0).length;
    const attentionCount = competencies.filter(comp => _mapStatus(stats[comp.id]).key === 'attention').length;
    const recommendationStat = recommendation && stats[recommendation.weakest.id];
    const mapAction = recommendation ? `
      <aside class="nqd-map-suggestion" aria-label="Sugestão de estudo"><div><strong>Uma área para retomar: ${_escape(recommendation.label)}</strong><p>Em ${_escape(recommendation.weakest.label)}, ${recommendationStat.c} ${recommendationStat.c === 1 ? 'acerto' : 'acertos'} em ${recommendationStat.t} ${recommendationStat.t === 1 ? 'resposta' : 'respostas'}.</p>${_mapStudyPreview(recommendation.cat)}</div><button type="button" class="nqd-action" data-action="_dashTrainCategories" data-arg="${_escape(recommendation.cat)}">Estudar ${_escape(recommendation.label)} ${_svg('arrow')}</button><small>Abre questões de toda a área, não apenas do tema citado.</small></aside>` : '';

    const content = groupEntries.length ? groupEntries.map((group, groupIndex) => {
      const searchable = [group.label, ...group.ordered.map(comp => comp.label)].join(' ').toLocaleLowerCase('pt-BR');
      return `<article class="nqd-map-area" data-map-area aria-labelledby="nqdMapArea-${groupIndex}">
        <div class="nqd-map-area-heading"><div><h3 id="nqdMapArea-${groupIndex}">${_escape(group.label)}</h3><p>${group.ordered.length} ${group.ordered.length === 1 ? 'tema' : 'temas'} nesta área</p>${_mapStudyPreview(group.cat)}</div><button type="button" class="nqd-action" data-action="_dashTrainCategories" data-arg="${_escape(group.cat)}" aria-label="Estudar esta área: ${_escape(group.label)}">Estudar esta área ${_svg('arrow')}</button></div>
        <details class="nqd-map-group" data-map-group data-map-skill="${_escape(group.identity)}" data-map-status="${_escape(group.statuses.join(' '))}" data-map-label="${_escape(group.label.toLocaleLowerCase('pt-BR'))}" data-search="${_escape(searchable)}">
        <summary class="nqd-map-summary">
          <span>Ver respostas por tema</span>
          <span class="nqd-map-summary-state" data-map-summary-count data-default="${group.explored} de ${group.ordered.length} temas com registro">${group.explored} de ${group.ordered.length} temas com registro</span>
        </summary>
        <div class="nqd-map-group-body">
          <div class="nqd-map-nodes">${group.ordered.map(comp => {
          const stat = stats[comp.id] || { c: 0, t: 0 };
          const status = _mapStatus(stat);
          const total = _number(stat.t, 0);
          const correct = _number(stat.c, 0);
          return `
            <article class="nqd-map-node is-${status.key}" data-state="${status.key}" data-search="${_escape(comp.label.toLocaleLowerCase('pt-BR'))}">
              <h4>${_escape(comp.label)}</h4>
              <p>${total ? `${correct} ${correct === 1 ? 'acerto' : 'acertos'} em ${total} ${total === 1 ? 'resposta' : 'respostas'}` : 'Responda questões deste tema para começar.'}</p>
            </article>
          `;
        }).join('')}</div>
        </div>
      </details></article>`;
    }) : [];
    const visibleGroups = content.slice(0, 6).join('');
    const moreGroups = content.slice(6).join('');

    return `
      <section class="nqd-pane nq-dash-pane" id="nqdPane-mapa" aria-labelledby="nqdDirectedTitle" data-dash-pane="mapa" hidden>
        <header class="nqd-section-header">
          <h1 class="nqd-title-lg" id="nqdDirectedTitle" tabindex="-1">Estudo direcionado</h1>
          <button class="nqd-text-action" type="button" data-action="_dashExploreSkills">Combinar áreas${_svg('arrow')}</button>
        </header>
        ${mapAction}
        ${!mappedResponses && _dashboardData && _dashboardData.totalQuestions > 0 ? `
        <p class="nqd-map-history-note" role="status">Seu histórico anterior continua em <strong>Competências</strong>. O detalhamento por tema começa nas novas respostas.</p>` : ''}
        <section class="nqd-map-browse" aria-label="Explorar temas">
        <div class="nqd-map-toolbar">
          <label class="nqd-map-search"><span>Buscar área ou tema</span><input id="nqDashMapSearch" type="search" placeholder="Ex.: diálise, gasometria, DRC" autocomplete="off"></label>
          ${mappedResponses ? `
          <label class="nqd-map-filter"><span>Histórico</span><select id="nqDashMapFilter">
            <option value="all">Todos os temas</option><option value="answered">Com respostas</option><option value="unseen">Ainda sem respostas</option>
          </select></label>` : ''}
        </div>
        <p class="nqd-map-result" id="nqDashMapResult" aria-live="polite" data-total-themes="${competencies.length}" data-total-areas="${groupEntries.length}" data-with-responses="${withResponses}" data-attention="${attentionCount}"></p>
        <div class="nqd-map-route">${content.length ? `${visibleGroups}${moreGroups ? `<details class="nqd-map-more" data-map-more><summary>Ver outras ${content.length - 6} áreas</summary>${moreGroups}</details>` : ''}` : '<div class="nqd-empty"><strong>Mapa indisponível.</strong><p>As competências não puderam ser carregadas neste dispositivo.</p></div>'}</div>
        <details class="nqd-overview-explanation nqd-map-reading-help"><summary>Como ler as respostas por tema</summary><p>${withResponses} de ${competencies.length} temas têm ao menos uma resposta registrada. Cada linha mostra acertos e tentativas, incluindo repetições. Uma resposta pode contar para mais de um tema; por isso, somar as linhas não equivale ao total de questões respondidas.</p></details>
        <div class="nqd-empty" id="nqDashMapEmpty" hidden><strong>Nenhum tema encontrado.</strong><p>Tente outro nome ou altere o estado.</p><button type="button" class="nqd-map-clear" data-action="_dashClearMapSearch">Limpar busca e filtro</button></div>
        </section>
      </section>
    `;
  }

  function _achievementProgress(id, stats) {
    const history = Array.isArray(stats.questionHistory) ? stats.questionHistory.filter(item => item && typeof item === 'object') : [];
    const byTopic = stats.byTopic && typeof stats.byTopic === 'object' && !Array.isArray(stats.byTopic) ? stats.byTopic : {};
    const topicCorrect = matcher => Object.entries(byTopic).reduce((sum, [topic, entry]) => matcher(topic.toLowerCase()) ? sum + _number(entry && entry.correct, 0) : sum, 0);
    // Sem medidores de velocidade, de madrugada ou de maratona: as conquistas
    // que os consumiam foram removidas de ACHIEVEMENTS_LIST por premiarem
    // comportamento nocivo ao aprendizado médico.
    const maps = {
      hd_master: { value: topicCorrect(topic => topic.includes('hemodiálise') || topic.includes('hd')), target: 50 },
      transplant_expert: { value: topicCorrect(topic => topic.includes('transplante')), target: 30 },
      glomerulo_sage: { value: topicCorrect(topic => topic.includes('glomerul') || topic.includes('nefrite')), target: 40 },
      century_club: { value: _number(stats.totalQuestions, 0), target: 100 },
      laurel_wreath_knowledge: { value: _number(_progressStorage().getItem('nefroquest_total_accumulated_knowledge'), 0), target: 1000 },
    };
    if (id === 'nephron_guardian') {
      let current = 0;
      let best = _number(stats.bestStreak, 0);
      history.forEach(item => {
        current = item.correct ? current + 1 : 0;
        best = Math.max(best, current);
      });
      return { value: best, target: 100 };
    }
    if (id === 'acid_base_master') {
      const acid = _readJson('nq-acidbase-progress', {});
      const completed = new Set((Array.isArray(acid.completed) ? acid.completed : []).filter(caseId => ACID_BASE_CASE_IDS.has(caseId)));
      return { value: completed.size, target: ACID_BASE_CASE_IDS.size };
    }
    if (id === 'grimoire_master') {
      return typeof getGrimoireAchievementProgress === 'function' ? getGrimoireAchievementProgress() : null;
    }
    return maps[id] || null;
  }

  function _achievementProgressMarkup(achievement, progress, value, unlocked) {
    // Aquisição é histórica: não inventar contagens atuais a partir do troféu.
    if (unlocked) return `<div class="nqd-achievement-progress" data-complete="true"><span>Requisito cumprido · 100%</span>${_meterMarkup(100, 100, 'Conclusão de ' + achievement.name, true)}</div>`;
    if (!progress || !(progress.target > 0)) return '';
    return `<div class="nqd-achievement-progress"><span>Progresso: ${_formatNumber(value)} / ${_formatNumber(progress.target)}</span>${_meterMarkup(value, progress.target, 'Progresso de ' + achievement.name, true)}</div>`;
  }

  function _achievementCategory(id) {
    if (['hd_master', 'perfectionist_drc', 'transplant_expert', 'glomerulo_sage', 'accuracy_master'].includes(id)) return 'Prática clínica';
    if (['nephron_guardian', 'century_club'].includes(id)) return 'Consistência';
    if (['grimoire_master', 'laurel_wreath_knowledge', 'acid_base_master'].includes(id)) return 'Conhecimento';
    return 'Jornada';
  }

  function _achievementIconMarkup(achievement) {
    const art = achievement && ACHIEVEMENT_ART[achievement.id];
    const source = art ? `assets/achievements/${art}.webp` : achievement && achievement.imgIcon;
    if (source) {
      return `<img src="${_escape(source)}" alt="" loading="lazy" decoding="async" width="512" height="512">`;
    }
    return _svg('achievements');
  }

  function _dashAchievementDetail(button) {
    if (typeof window.showAchievementArtwork !== 'function' || !button) return;
    // No WebKit, toque não dá foco ao acionador antes de abrir o diálogo.
    button.focus({ preventScroll: true });
    const correctTotal = Math.max(0, _number(_dashboardData && _dashboardData.save && _dashboardData.save.correctTotal, 0));
    const badge = BADGE_MILESTONES.find(item => String(item.id) === button.dataset.badgePreview);
    if (badge) {
      const history = _readJson('nefroquest-badge-history', {});
      const memory = history && typeof history === 'object' && !Array.isArray(history) && history[badge.id];
      const journey = memory ? _number(memory.jornada, 0) : 0;
      window.showAchievementArtwork({
        name: badge.name,
        source: `assets/badges/badge${badge.id}.webp`,
        description: `${badge.required} acertos na mesma jornada.${memory ? ` Este selo já é seu${journey ? ` desde a ${journey}ª jornada` : ''}.` : ''}`,
        status: correctTotal >= badge.required ? 'Conquistado nesta jornada' : memory ? 'Seu selo · reconquistando' : 'A conquistar',
        acquired: correctTotal >= badge.required || !!memory,
        progress: { value: correctTotal, target: badge.required },
      });
      return;
    }
    const achievement = window.getVisibleAchievements?.().find(item => item.id === button.dataset.achievementPreview);
    if (!achievement) return;
    const stored = typeof getUnlockedAchievements === 'function' ? getUnlockedAchievements() : [];
    const unlocked = Array.isArray(stored) && stored.includes(achievement.id);
    const progress = _achievementProgress(achievement.id, _dashboardData && _dashboardData.stats || {});
    window.showAchievementArtwork({
      name: achievement.name, description: achievement.description + (!unlocked && progress && progress.note ? ` ${progress.note}` : ''),
      source: `assets/achievements/${ACHIEVEMENT_ART[achievement.id]}.webp`,
      status: unlocked ? 'Conquistada · fica com você' : progress && progress.status ? progress.status : progress && progress.value > 0 ? 'Em progresso' : 'A conquistar',
      acquired: unlocked,
      hardcoreRecord: achievement.id === 'hardcore_champion' ? { correct: window.getHardcoreBestCorrect?.() ?? null } : null,
      progress: unlocked ? { completed: true, value: 100, target: 100 } : progress,
    });
  }
  window._dashAchievementDetail = _dashAchievementDetail;

  /**
   * Trilha dos cinco selos.
   *
   * O selo continua sendo da JORNADA — chegar aos 100 acertos nesta partida é
   * o desafio. Mas quem já o conquistou antes não pode ser rebaixado ao dia
   * zero: `nefroquest-badge-history` (gravado em js/game.js, sobrevive ao
   * deleteSave) diz em que jornada cada um foi ganho pela primeira vez.
   *
   * Antes disso, quem vencia os 100 acertos e recomeçava com outra classe
   * reabria a Central e lia "Próximo selo: faltam 20 acertos", com os cinco
   * travados de novo — no momento em que tinha mais motivo para continuar.
   */
  function _badgePathMarkup(correctTotal) {
    const nextBadge = BADGE_MILESTONES.find(badge => correctTotal < badge.required) || null;
    const bruto = _readJson('nefroquest-badge-history', {});
    const memoria = bruto && typeof bruto === 'object' && !Array.isArray(bruto) ? bruto : {};

    return `
      <ol class="nqd-badge-path" tabindex="0" aria-label="Caminho de cinco selos da jornada">
        ${BADGE_MILESTONES.map(badge => {
          const isUnlocked = correctTotal >= badge.required;
          const isCurrent = nextBadge && badge.id === nextBadge.id;
          const state = isUnlocked ? 'unlocked' : isCurrent ? 'current' : 'locked';
          const jornada = memoria[badge.id] ? _number(memoria[badge.id].jornada, 0) : 0;
          const posse = !!memoria[badge.id] && !isUnlocked;
          return `
            <li class="nqd-badge-node is-${state}${posse ? ' has-memory' : ''}" data-state="${state}" data-acquired="${isUnlocked || posse}"${posse ? ' data-memoria="true"' : ''}${isCurrent ? ' aria-current="step"' : ''}>
              <button type="button" class="nqd-badge-art" data-action="_dashAchievementDetail" data-pass-this="1" data-badge-preview="${badge.id}" aria-label="${_escape(badge.name)} — ${badge.required} acertos — ampliar arte e requisito"><picture><source type="image/webp" srcset="assets/badges/badge${badge.id}-384.webp 384w, assets/badges/badge${badge.id}.webp 512w" sizes="104px"><img src="${badge.image}" srcset="${badge.image} 384w, assets/badges/badge${badge.id}.png 512w" sizes="104px" alt="" decoding="async" width="512" height="512"></picture><span class="nqd-art-expand" aria-hidden="true">${_svg('search')}</span></button>
              <span class="nqd-badge-node-copy"><strong>${_escape(badge.name)}</strong><small>${posse ? `seu${jornada ? ` desde a ${jornada}ª jornada` : ''}` : `${badge.required} acertos`}</small></span>
              <span class="nqd-badge-state" aria-hidden="true">${isUnlocked ? 'Conquistado' : posse ? 'Reconquistando' : isCurrent ? 'Próximo selo' : 'A conquistar'}</span>
              <span class="nqd-sr-only">${isUnlocked ? 'Conquistado nesta jornada' : posse ? `Já conquistado${jornada ? ` na ${jornada}ª jornada` : ''}, sendo reconquistado agora` : isCurrent ? 'Próximo selo' : 'Bloqueado'}</span>
            </li>
          `;
        }).join('')}
      </ol>
    `;
  }

  function _trophyShowcaseKey() {
    const domain = _dashboardBinding?.domain || 'normal';
    const owner = _dashboardBinding?.owner ?? (typeof _currentSaveOwner === 'function' ? _currentSaveOwner() : null);
    return `nq-trophy-showcase:${domain}:${owner || 'visitor'}`;
  }

  function _hiddenTrophies(key) {
    const saved = _readJson(key, [], true);
    return new Set(Array.isArray(saved) ? saved.filter(item => typeof item === 'string') : []);
  }

  function _wireTrophyShowcase(root) {
    const showcase = root.querySelector('.nqd-trophy-showcase');
    if (!showcase) return;
    const binding = _dashboardBinding;
    const choices = [...showcase.querySelectorAll('input[data-trophy-choice]')];
    if (!choices.length) return;
    const key = _trophyShowcaseKey();
    const notice = showcase.querySelector('[role="status"]');
    const editor = showcase.querySelector('#nqdTrophyChoices');
    const toggle = showcase.querySelector('[aria-controls="nqdTrophyChoices"]');
    toggle.addEventListener('click', () => {
      const expanded = editor.hidden;
      editor.hidden = !expanded;
      toggle.setAttribute('aria-expanded', String(expanded));
    });
    showcase.addEventListener('change', event => {
      if (!choices.includes(event.target)) return;
      const choice = event.target;
      if (!_dashboardBindingCurrent(binding) || window.isProgressSandbox?.()) {
        choice.checked = !choice.checked;
        return;
      }
      const hidden = _hiddenTrophies(key);
      if (choice.checked) hidden.delete(choice.dataset.trophyChoice);
      else hidden.add(choice.dataset.trophyChoice);
      try {
        localStorage.setItem(key, JSON.stringify([...hidden]));
      } catch {
        choice.checked = !choice.checked;
        notice.textContent = 'Não foi possível salvar sua seleção neste aparelho.';
        return;
      }
      choices.forEach(item => { item.checked = !hidden.has(item.dataset.trophyChoice); });
      showcase.querySelectorAll('[data-trophy-item]').forEach(item => {
        item.hidden = hidden.has(item.dataset.trophyItem);
      });
      notice.textContent = choices.every(item => !item.checked)
        ? 'Vitrine vazia. Marque um troféu para exibi-lo.'
        : 'Seleção salva neste aparelho.';
    });
  }

  function _tabAchievements(data) {
    const achievements = window.getVisibleAchievements?.() || [];
    const achievementIds = new Set(achievements.map(achievement => achievement.id));
    const storedUnlockedRaw = typeof getUnlockedAchievements === 'function' ? getUnlockedAchievements() : _readArray('nefroquest-achievements');
    const storedUnlocked = storedUnlockedRaw instanceof Set ? [...storedUnlockedRaw] : (Array.isArray(storedUnlockedRaw) ? storedUnlockedRaw : []);
    const unlocked = new Set(storedUnlocked.filter(id => achievementIds.has(id)));
    const correctTotal = Math.max(0, _number(data.save && data.save.correctTotal, 0));
    const nextBadge = BADGE_MILESTONES.find(badge => correctTotal < badge.required) || null;
    const featuredBadge = nextBadge || BADGE_MILESTONES[BADGE_MILESTONES.length - 1];
    const featuredValue = Math.min(correctTotal, featuredBadge.required);
    const remaining = Math.max(0, featuredBadge.required - correctTotal);
    const badgeHistory = _readJson('nefroquest-badge-history', {});
    const featuredOwned = badgeHistory && typeof badgeHistory === 'object' && !Array.isArray(badgeHistory) && !!badgeHistory[featuredBadge.id];

    const cardModels = achievements.map(achievement => {
      const isUnlocked = unlocked.has(achievement.id);
      const progress = _achievementProgress(achievement.id, data.stats);
      const value = progress ? Math.max(0, Math.min(progress.value, progress.target)) : 0;
      const state = isUnlocked ? 'unlocked' : progress && value > 0 ? 'progress' : progress ? 'not-started' : 'special';
      const ratio = progress && progress.target ? value / progress.target : -1;
      return { achievement, isUnlocked, progress, value, state, ratio };
    }).sort((left, right) => {
      // A coleção começa pelo que já foi ganho.
      const order = { unlocked: 0, progress: 1, 'not-started': 2, special: 3 };
      return order[left.state] - order[right.state] || right.ratio - left.ratio;
    });

    const cards = cardModels.length ? cardModels.map(({ achievement, isUnlocked, progress, value, state }) => {
      return `
        <article class="nqd-achievement${isUnlocked ? ' is-unlocked' : ' is-locked'}" data-state="${isUnlocked ? 'unlocked' : state}" data-achievement-id="${achievement.id}" data-achievement-status="${state}" data-achievement-category="${_escape(_achievementCategory(achievement.id))}">
          <button type="button" class="nqd-achievement-mark" data-action="_dashAchievementDetail" data-pass-this="1" data-achievement-preview="${achievement.id}" aria-label="${_escape(achievement.name)} — ampliar arte e requisito">${_achievementIconMarkup(achievement)}<span class="nqd-art-expand" aria-hidden="true">${_svg('search')}</span></button>
          <div class="nqd-achievement-body">
            <span class="nqd-state">${isUnlocked ? '✓ Conquistada' : progress && progress.status ? progress.status : state === 'progress' ? 'Em progresso' : 'A conquistar'}</span>
            <h3 class="nqd-achievement-title">${_escape(achievement.name)}</h3>
            <small class="nqd-achievement-category">${_escape(_achievementCategory(achievement.id))}</small>
            <p class="nqd-achievement-copy">${_escape(achievement.description)}</p>
            ${_achievementProgressMarkup(achievement, progress, value, isUnlocked)}
          </div>
        </article>
      `;
    }).join('') : '<div class="nqd-empty"><strong>Selos indisponíveis.</strong><p>O catálogo de conquistas não pôde ser carregado.</p></div>';

    const ownedBadges = BADGE_MILESTONES.filter(badge => correctTotal >= badge.required ||
      (badgeHistory && typeof badgeHistory === 'object' && !Array.isArray(badgeHistory) && badgeHistory[badge.id]));
    const ownedTrophies = cardModels.filter(model => model.isUnlocked);
    const showcase = [...ownedBadges.map(badge => ({ id: `badge-${badge.id}`, name: badge.name, source: `assets/badges/badge${badge.id}.webp`, attribute: `data-badge-preview="${badge.id}"`, kind: 'Selo da jornada' })),
      ...ownedTrophies.map(({achievement}) => ({ id: `achievement-${achievement.id}`, name: achievement.name, source: `assets/achievements/${ACHIEVEMENT_ART[achievement.id]}.webp`, attribute: `data-achievement-preview="${achievement.id}"`, kind: 'Conquista do perfil' }))];
    const hiddenShowcase = _hiddenTrophies(_trophyShowcaseKey());
    const categories = [...new Set(achievements.map(achievement => _achievementCategory(achievement.id)))];

    return `
      <section class="nqd-pane nq-dash-pane" id="nqdPane-achievements" role="tabpanel" aria-labelledby="nqdTab-achievements" data-dash-pane="achievements" hidden>
        <div class="nqd-section-header"><h1 class="nqd-title-lg">Conquistas</h1></div>

        <section class="nqd-achievement-spotlight${nextBadge ? '' : ' is-complete'}" data-acquired="${!nextBadge || !!featuredOwned}" aria-labelledby="nqdAchievementSpotlightTitle">
          <button type="button" class="nqd-achievement-spotlight-art" data-action="_dashAchievementDetail" data-pass-this="1" data-badge-preview="${featuredBadge.id}" aria-label="${_escape(featuredBadge.name)} — ampliar próximo selo"><picture><source type="image/webp" srcset="assets/badges/badge${featuredBadge.id}-384.webp 384w, assets/badges/badge${featuredBadge.id}.webp 512w" sizes="88px"><img src="${featuredBadge.image}" srcset="${featuredBadge.image} 384w, assets/badges/badge${featuredBadge.id}.png 512w" sizes="88px" alt="" decoding="async" width="512" height="512"></picture></button>
          <div class="nqd-achievement-spotlight-copy">
            <span class="nqd-eyebrow nqd-eyebrow--reward">${nextBadge ? 'Próximo selo da jornada' : 'Trilha de selos completa'}</span>
            <h2 id="nqdAchievementSpotlightTitle">${_escape(featuredBadge.name)}</h2>
            <p>${nextBadge ? `Faltam <strong>${_formatNumber(remaining)} acertos</strong> nesta jornada para ${featuredOwned ? 'reconquistar' : 'revelar'} este selo.` : 'Os cinco selos da jornada foram conquistados.'}</p>
            ${_meterMarkup(featuredValue, featuredBadge.required, `Progresso para ${featuredBadge.name}`, true)}
          </div>
          <button type="button" class="nqd-primary-action" data-action="${data.save ? '_dashResumeJourney' : '_dashStartJourney'}" data-nqd-primary="true">${data.save ? 'Continuar jornada' : 'Começar jornada'}${_svg('arrow')}</button>
        </section>

        <section class="nqd-trophy-showcase" aria-labelledby="nqdTrophyShowcaseTitle">
          <header>
            <h2 id="nqdTrophyShowcaseTitle">Meus Troféus</h2>
            <span>${ownedBadges.length} de 5 selos · ${unlocked.size} de ${achievements.length} conquistas</span>
            ${showcase.length ? '<button type="button" class="nqd-trophy-edit" aria-expanded="false" aria-controls="nqdTrophyChoices">Escolher troféus</button>' : ''}
          </header>
          ${showcase.length ? `
            <div id="nqdTrophyChoices" class="nqd-trophy-choices" hidden>
              ${showcase.map(trophy => `<label><input type="checkbox" data-trophy-choice="${trophy.id}"${hiddenShowcase.has(trophy.id) ? '' : ' checked'}> ${_escape(trophy.name)}</label>`).join('')}
            </div>
            <p class="nqd-trophy-selection-status" role="status">${showcase.every(trophy => hiddenShowcase.has(trophy.id)) ? 'Vitrine vazia. Marque um troféu para exibi-lo.' : ''}</p>
            <ul>${showcase.map(trophy => `<li data-trophy-item="${trophy.id}"${hiddenShowcase.has(trophy.id) ? ' hidden' : ''}><button type="button" data-action="_dashAchievementDetail" data-pass-this="1" ${trophy.attribute} aria-label="${_escape(trophy.name)} — conquistado — ampliar arte e requisito"><img src="${_escape(trophy.source)}" alt="" width="512" height="512" decoding="async"><span>${_escape(trophy.name)}</span><small>${trophy.kind}</small></button></li>`).join('')}</ul>
          ` : '<p class="nqd-trophy-empty">Seu primeiro troféu terá lugar aqui. O próximo selo começa com 20 acertos na mesma jornada.</p>'}
        </section>

        <div class="nqd-badge-path-header"><h2>Caminho dos 100 acertos</h2><span>na jornada atual</span></div>
        ${_badgePathMarkup(correctTotal)}

        <div class="nqd-achievement-catalog-header">
          <div><span class="nqd-eyebrow nqd-eyebrow--reward">Desafios do perfil</span><h2>Conquistas especiais</h2></div>
          <div class="nqd-achievement-summary" aria-label="${unlocked.size} de ${achievements.length} conquistas especiais conquistadas"><strong>${unlocked.size}</strong><span>de ${achievements.length}</span></div>
        </div>
        <div class="nqd-achievement-tools"><div class="nqd-achievement-filters" role="group" aria-label="Filtrar conquistas especiais">
          <button type="button" class="nqd-achievement-filter" data-achievement-filter="unlocked" aria-pressed="false">Conquistadas</button>
          <button type="button" class="nqd-achievement-filter" data-achievement-filter="progress" aria-pressed="false">A conquistar</button>
          <button type="button" class="nqd-achievement-filter is-active" data-achievement-filter="all" aria-pressed="true">Todas</button>
        </div><label class="nqd-achievement-category-filter">Categoria<select id="nqdAchievementCategory"><option value="all">Todas</option>${categories.map(category => `<option value="${_escape(category)}">${_escape(category)}</option>`).join('')}</select></label></div>
        <p class="nqd-sr-only" id="nqdAchievementFilterStatus" role="status" aria-live="polite"></p>
        <div class="nqd-achievement-grid">${cards}</div>
        <div class="nqd-empty" id="nqdAchievementFilterEmpty" hidden><strong>Nenhuma conquista nesta seleção.</strong><p>Escolha outro filtro para ver seus desafios.</p></div>
      </section>
    `;
  }

  function _libraryItems() {
    if (!window.NQLibraryCatalog) return { items: [], favorites: new Set(), unlockedRefs: new Set(), unlockedArticles: new Set(),
      discoveredRefs: new Set(), discoveredArticles: new Set(), totalRefs: 0, totalArticles: 0, totalWorks: 0,
      discoveredWorks: 0, favoriteWorks: 0, adminView: false, unavailable: true };
    if (_libraryCache) return _libraryCache;
    const storedRefs = new Set(_readArray('nq-unlocked-refs'));
    const storedArticles = new Set(_readArray('unlockedArticles'));
    const favorites = new Set(_readArray('nq-bib-favorites'));
    const catalogue = window.NQLibraryCatalog;
    const activeReference = key => !catalogue?.isRetiredReference?.(key);
    const items = [];
    const bank = Array.isArray(window.questionBank) ? window.questionBank : [];
    const axisLabels = new Map((_dashboardData && Array.isArray(_dashboardData.axisStats) ? _dashboardData.axisStats : [])
      .map(axis => [axis.cat, axis.label]));
    const themeFallbacks = {
      acido_base: 'Ácido-Base',
      dialise: 'Diálise & DP',
      diagnostico: 'Diagnóstico',
      drc: 'DRC',
      eletrólitos: 'Distúrbios Eletrolíticos',
      farmacologia: 'Farmacologia',
      genetica: 'Genética Renal',
      glomerular: 'Glomerulopatias',
      hipertensao: 'Hipertensão',
      infeccao: 'Infecção Renal',
      litíase: 'Litíase Renal',
      lra: 'LRA & Nefrotoxicidade',
      nefrologia_geral: 'Nefrologia Geral',
      nefropatia_diabetica: 'Nefropatia Diabética',
      oncologia_renal: 'Oncologia Renal',
      transplante: 'Transplante Renal',
      uti: 'UTI / Crítico',
    };
    const linkedThemes = new Map();
    const reachableRefKeys = new Set();
    bank.forEach(question => {
      const keys = Array.isArray(question.r)
        ? question.r
        : (Array.isArray(question.refs) ? question.refs : []);
      const category = question.c || question.cat || '';
      keys.filter(Boolean).forEach(key => {
        reachableRefKeys.add(key);
        if (!category) return;
        if (!linkedThemes.has(key)) linkedThemes.set(key, new Set());
        linkedThemes.get(key).add(axisLabels.get(category) || themeFallbacks[category] || category);
      });
    });
    const adminView = typeof window.isAdminUser === 'function' && window.isAdminUser();
    const totalRefs = typeof refsDB === 'object' && refsDB ? Object.keys(refsDB).filter(activeReference).length : 0;
    const totalArticles = typeof nefroArticles !== 'undefined' && Array.isArray(nefroArticles) ? nefroArticles.length : 0;
    const discoveredRefs = new Set(typeof refsDB === 'object' && refsDB
      ? [...storedRefs].filter(key => typeof key === 'string' && activeReference(key) && Object.prototype.hasOwnProperty.call(refsDB, key))
      : []);
    const discoveredArticles = new Set(typeof nefroArticles !== 'undefined' && Array.isArray(nefroArticles)
      ? [...storedArticles].filter(index => typeof index === 'number' || (typeof index === 'string' && /^\d+$/.test(index.trim()))).map(Number).filter(index => Number.isInteger(index) && index >= 0 && index < nefroArticles.length)
      : []);
    // O acesso administrativo é uma prévia, não uma descoberta do jogador.
    const unlockedRefs = new Set(adminView && typeof refsDB === 'object' && refsDB ? Object.keys(refsDB).filter(activeReference) : discoveredRefs);
    const unlockedArticles = new Set(adminView && typeof nefroArticles !== 'undefined' && Array.isArray(nefroArticles) ? nefroArticles.map((_, index) => index) : discoveredArticles);

    if (typeof refsDB === 'object' && refsDB) {
      Object.entries(refsDB).forEach(([key, ref]) => {
        if (!activeReference(key)) return;
        const rawType = String(ref.tipo || '').trim();
        const type = /^refer[eê]ncia$/i.test(rawType) || !rawType ? 'Artigo' : rawType;
        const themes = linkedThemes.has(key) ? [...linkedThemes.get(key)] : [];
        items.push({
          key,
          kind: 'source',
          unlocked: unlockedRefs.has(key),
          discovered: discoveredRefs.has(key),
          questionAccess: bank.length ? reachableRefKeys.has(key) : null,
          unlockHint: !bank.length ? 'O banco de questões não está disponível para conferir o acesso por questão.' : reachableRefKeys.has(key) ? 'Acerte uma questão que cite esta publicação para liberar o resumo.' : 'Esta publicação não está vinculada às questões do banco atual.',
          type,
          title: ref.label || key,
          source: ref.journal || '',
          authors: '',
          year: ref.ano || '',
          rarity: '',
          badge: ref.badge || '',
          badgeColor: _safeAccent(ref.badgeColor),
          icon: ref.icon || '📖',
          themes,
          summary: ref.resumo || '',
          conclusion: ref.conclusao || '',
          impact: ref.impacto || '',
          curiosity: ref.curiosidade || '',
          url: _safeHttpsUrl(ref.url),
          _catalogueUrl: ref.url || '',
          favorite: favorites.has(key),
        });
      });
    }

    if (typeof nefroArticles !== 'undefined' && Array.isArray(nefroArticles)) {
      nefroArticles.forEach((article, index) => {
        if (!article) return;
        const key = `__art_${index}`;
        const rarity = String(article.raridade || '').trim().toLocaleLowerCase('pt-BR');
        items.push({
          key,
          kind: 'scroll',
          unlocked: unlockedArticles.has(index),
          discovered: discoveredArticles.has(index),
          type: 'Artigo',
          title: article.titulo || 'Artigo',
          source: article.jornal || article.autores || '',
          authors: article.autores || '',
          year: article.ano || '',
          rarity,
          badge: '',
          badgeColor: '',
          icon: (window.rarityScrollIcons && window.rarityScrollIcons[rarity]) || '📜',
          themes: [],
          summary: article.resumo || '',
          conclusion: article.conclusao || '',
          impact: article.impacto || '',
          curiosity: article.curiosidade || '',
          url: _safeHttpsUrl(article.url),
          _catalogueUrl: article.url || '',
          favorite: favorites.has(key),
        });
      });
    }

    if (catalogue) items.push(...catalogue.historicalReferenceItems({ unlockedRefs: storedRefs, favorites }));
    const articleData = typeof nefroArticles !== 'undefined' && Array.isArray(nefroArticles) ? nefroArticles : [];
    const contents = catalogue ? catalogue.collapseLibraryItems(items, { articles: articleData, favorites }) : items;
    const works = catalogue ? catalogue.readingList(contents) : contents;
    _libraryCache = { items: works, favorites, unlockedRefs, unlockedArticles, discoveredRefs, discoveredArticles, totalRefs, totalArticles, adminView,
      totalWorks: works.filter(item => !item.retired).length,
      discoveredWorks: works.filter(item => !item.retired && item.discovered).length,
      favoriteWorks: works.filter(item => item.favorite).length };
    return _libraryCache;
  }

  function _libraryItem(key) {
    return _libraryItems().items.find(item => item.key === key || (item.aliases || []).includes(key));
  }

  function _libraryArticleData() {
    return typeof nefroArticles !== 'undefined' && Array.isArray(nefroArticles) ? nefroArticles : [];
  }

  function _libraryRarityLabel(value) {
    if (!value) return '';
    const normalized = String(value).toLocaleLowerCase('pt-BR');
    return normalized.charAt(0).toLocaleUpperCase('pt-BR') + normalized.slice(1);
  }

  // Reutilize a ordenação em português ao filtrar as centenas de títulos do acervo.
  const _libraryOrder = new Intl.Collator('pt-BR', { sensitivity: 'base' });
  function _sortLibraryItems(items, mode) {
    const list = [...items];
    const byTitle = (a, b) => _libraryOrder.compare(a.displayTitle || a.title, b.displayTitle || b.title);
    const year = item => {
      const parsed = Number.parseInt(item.year, 10);
      return Number.isFinite(parsed) ? parsed : null;
    };
    list.sort((a, b) => {
      if (mode === 'oldest' || mode === 'recent') {
        const yearA = year(a);
        const yearB = year(b);
        if (yearA == null && yearB != null) return 1;
        if (yearA != null && yearB == null) return -1;
        if (yearA !== yearB) return mode === 'oldest' ? yearA - yearB : yearB - yearA;
      }
      if (mode === 'type') {
        const typeOrder = _libraryOrder.compare(a.type, b.type);
        if (typeOrder) return typeOrder;
      }
      return byTitle(a, b);
    });
    return list;
  }

  // Busca do Grimório: ignora acentos e caixa; siglas valem com ou sem
  // hífen/espaço; o DOI da URL da publicação também é pesquisável.
  function _librarySearchText(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  }
  function _libraryCompactText(value) {
    return String(value || '').replace(/[^a-z0-9]/g, '');
  }
  function _libraryDoi(...values) {
    for (const value of values) {
      const match = String(value || '').match(/10\.\d{4,9}\/[^\s?#"'<>]+/);
      if (match) return match[0];
    }
    return '';
  }

  // Conservar o título bibliográfico na busca, na cópia e na leitura.
  function _libraryListTitle(text) {
    const chapter = /^(\d{1,2})\.\s+(?=.+Standards of Care in Diabetes)/i.exec(text);
    if (chapter) {
      const name = text.slice(chapter[0].length).replace(/:\s*Standards of Care in Diabetes.*$/i, '');
      const edition = text.match(/\b(20\d{2})$/)?.[1];
      return { name: edition ? name + ' · ' + edition : name, note: 'ADA · Cap. ' + chapter[1], edition };
    }
    if (/^2026 ACC\/AHA\/.+ Guideline on the Primary Prevention of Cardiovascular Disease:/i.test(text))
      return { name: 'Prevenção primária de doenças cardiovasculares', note: 'ACC/AHA' };
    const title = text.length > 105 ? text.split(/: (?:A Report|A Scientific Statement|An Official|Executive Summary)\b/i)[0] : text;
    return { name: title, note: '' };
  }

  function _libraryTitleMarkup(text, attrs) {
    const { name } = _libraryListTitle(text);
    const heading = `<h3${attrs}>${_escape(name)}</h3>`;
    if (name === text && text.length <= 105) return heading;
    return heading + `<details class="nqd-library-full-title"><summary>Título completo</summary><p>${_escape(text)}</p></details>`;
  }

  function _libraryCards(items) {
    if (!window.NQLibraryCatalog) return '<p role="status">Biblioteca indisponível neste momento.</p>';
    const cards = items.map((item, index) => {
      const titleId = `nqdLibraryTitle-${index}`;
      const displayTitle = item.displayTitle || item.title;
      const copyTitle = item.originalTitle || item.title;
      const publicationUrl = item.publicationUrl || item.url;
      const authors = item.authors || item.bibliographicAuthors;
      const rarityLabel = directStudy() ? '' : _libraryRarityLabel(item.rarity);
      const listTitle = _libraryListTitle(displayTitle);
      const themes = Array.isArray(item.themes) ? item.themes : [];
      const theme = themes.join(' · ');
      const stateLabel = item.badge === 'GUIDELINE' ? 'Diretriz' : item.badge || item.type || 'Artigo';
      let unlockHint = item.unlockHint;
      if (!item.unlocked && !item.retired) {
        if (item.questionAccess && item.rarities?.length) {
          unlockHint = directStudy() ? 'Acerte uma questão que cite esta publicação para liberar o resumo.'
            : 'Acerte uma questão que cite esta publicação ou encontre-a em um baú.';
        } else if (item.kind === 'scroll' || (item.questionAccess === false && item.rarities?.length)) {
          unlockHint = directStudy() ? 'Resumo exclusivo do Modo Jogo.' : 'Encontre esta publicação em um baú da Jornada.';
        }
      }
      const meta = [
        listTitle.note, item.source, item.previousEdition ? '2026 no resumo' : item.editionNotice,
        item.year && listTitle.edition !== String(item.year) ? String(item.year) : '',
      ].filter(Boolean);
      const accentStyle = item.badgeColor ? ` style="--library-accent:${item.badgeColor}"` : '';
      const guideline = item.badge === 'GUIDELINE' || /kdigo/i.test(`${item.title} ${item.source}`);
      const searchableText = [
        listTitle.name, item.title,
        listTitle.note, stateLabel,
        item.displayTitle,
        item.originalTitle,
        ...(item.publicationSearch || []),
        ...(item.aliasTitles || []),
        item.source,
        item.authors,
        item.year,
        item.type,
        rarityLabel,
        theme,
        item.unlocked ? item.impact : '',
        _libraryDoi(item._catalogueUrl, item.url, item.publicationUrl, item.source),
      ].filter(Boolean).join(' ');
      const searchable = _librarySearchText(searchableText);
      if (!item.unlocked) return `
        <article class="nqd-library-locked-item" data-library-entry data-library-retired="${item.retired ? 'true' : 'false'}" data-library-historical-owned="${item.historicalOwned ? 'true' : 'false'}" data-library-kind="${_escape(item.kind)}" data-library-year="${_escape(item.year)}" data-library-type="${_escape(item.type)}" data-library-rarity="${_escape(item.rarity)}" data-library-theme="${_escape(theme)}" data-library-favorite="${item.favorite ? 'true' : 'false'}" data-library-discovered="false" data-library-title="${_escape(displayTitle)}" data-search="${_escape(searchable)}" hidden>
          <div class="nqd-library-locked-mark" aria-hidden="true">${_svg('lock')}</div>
          <div class="nqd-library-locked-copy" data-library-guideline="${guideline}"><small>${item.retired ? 'Referência retirada · Histórico' : `${directStudy() ? 'Bloqueado' : 'A descobrir'} · ${_escape(stateLabel)}`}</small>${_libraryTitleMarkup(displayTitle, '')}${meta.length ? `<p>${_escape(meta.join(' · '))}</p>` : ''}<p class="nqd-library-unlock-hint">${_escape(unlockHint)}</p><div class="nqd-library-actions"><button type="button" class="nqd-action nqd-library-read-locked" data-library-read-key="${_escape(item.key)}" disabled aria-disabled="true"><span>Resumo bloqueado</span>${_svg('lock')}</button>${item.favorite ? `<button type="button" class="nqd-action is-active" data-action="_dashToggleFavorite" data-pass-this="1" data-library-key="${_escape(item.key)}" aria-pressed="true" aria-label="Remover dos favoritos"><span>★ Salvo</span></button>` : ''}</div></div>
        </article>`;
      return `
      <article class="nqd-library-item" data-library-entry data-library-item data-library-kind="${_escape(item.kind)}" data-library-year="${_escape(item.year)}" data-library-type="${_escape(item.type)}" data-library-rarity="${_escape(item.rarity)}" data-library-theme="${_escape(theme)}" data-library-favorite="${item.favorite ? 'true' : 'false'}" data-library-discovered="${item.discovered ? 'true' : 'false'}" data-library-title="${_escape(displayTitle)}" data-search="${_escape(searchable)}"${accentStyle}>
        <div class="nqd-library-main" data-library-guideline="${guideline}">
          <div>
            <div class="nqd-library-kicker"><span class="nqd-library-insignia" aria-hidden="true">${_svg(item.kind === 'scroll' ? 'library' : 'publication')}</span><span class="nqd-state">${_escape(stateLabel)}</span>${rarityLabel ? `<span class="nqd-library-rarity">${_escape(rarityLabel)}</span>` : ''}</div>
              ${_libraryTitleMarkup(displayTitle, ` class="nqd-library-title" id="${titleId}"`)}
            ${authors ? `<p class="nqd-library-authors">${_escape(authors)}</p>` : ''}
            ${meta.length ? `<p class="nqd-library-publication">${_escape(meta.join(' · '))}</p>` : ''}
            ${theme ? `<p class="nqd-library-theme">${_escape(theme)}</p>` : ''}
          </div>
        </div>
        ${item.impact ? `<div class="nqd-library-impact"><strong>Impacto clínico</strong><p>${_escape(item.impact)}</p></div>` : ''}
        <button type="button" class="nqd-favorite${item.favorite ? ' is-active' : ''}" data-action="_dashToggleFavorite" data-pass-this="1" data-library-key="${_escape(item.key)}" aria-pressed="${item.favorite ? 'true' : 'false'}" aria-label="${item.favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}"><span>${item.favorite ? '★ Salvo' : '☆ Salvar'}</span></button>
        <div class="nqd-library-actions">
          <button type="button" class="nqd-action" data-action="_dashToggleArticle" data-pass-this="1" data-library-read-key="${_escape(item.key)}" aria-haspopup="dialog"><span>Ler resumo</span>${_svg('arrow')}</button>
          <button type="button" class="nqd-action" data-action="_dashCopyTitle" data-pass-this="1" data-copy-title="${_escape(copyTitle)}"${item.originalTitle ? ' title="Copiar título original da publicação"' : ''}>Copiar título</button>
          <a class="nqd-action" href="${_escape(publicationUrl || `https://scholar.google.com/scholar?q=${encodeURIComponent(copyTitle)}`)}" target="_blank" rel="noopener noreferrer" title="${publicationUrl ? 'Abrir publicação em nova aba' : 'Buscar o título no Google Scholar'}">${publicationUrl ? 'Abrir artigo' : 'Buscar artigo'} ↗</a>
          ${(item.publicationLinks || window.NQLibraryCatalog?.relatedSources?.(item) || []).map(link => `<a class="nqd-action" href="${_escape(link.url)}" target="_blank" rel="noopener noreferrer">${_escape(link.label)} ↗</a>`).join('')}
        </div>
      </article>
    `;
    });
    return items.map((item, index) => {
      const title = _escape(item.displayTitle || item.title);
      return `
      <section class="nqd-library-work" data-library-work="${_escape(item.workKey)}" data-library-title="${title}" data-library-year="${_escape(item.year)}" data-library-type="${_escape(item.type)}" aria-label="${title}">
        ${cards[index]}
      </section>`;
    }).join('');
  }

  function _tabLibrary() {
    const lazy = directStudy();
    return `<section class="nqd-pane nq-dash-pane" id="nqdPane-library" role="tabpanel" aria-labelledby="nqdTab-library" data-dash-pane="library"${lazy ? ' data-library-state="idle"' : ''} hidden>${lazy ? '' : _libraryContents()}</section>`;
  }

  function _libraryContents() {
    if (!window.NQLibraryCatalog) return '<div class="nqd-empty" role="status"><strong>Biblioteca indisponível neste momento.</strong><p>Tente abrir a biblioteca novamente em instantes.</p></div>';
    const library = _libraryItems();
    const study = directStudy();
    const totalUnlocked = library.discoveredWorks;
    const favoriteCount = library.favoriteWorks;
    const sortedItems = _sortLibraryItems(library.items, 'recent');
    const themes = [...new Set(library.items.flatMap(item => item.themes || []))].filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const rarities = ['comum', 'raro', 'épico', 'lendário'].filter(rarity => library.items.some(item => item.rarity === rarity));
    return `
        ${study ? `<header class="nqd-reading-header">
          <h1 class="nqd-title-lg">Biblioteca</h1>
          ${totalUnlocked ? `<p>${totalUnlocked} ${totalUnlocked === 1 ? 'obra liberada' : 'obras liberadas'}</p>` : ''}
        </header>` : `
        <header class="nqd-grimoire-header">
          <div class="nqd-grimoire-intro">
            <div class="nqd-grimoire-heading"><h1 class="nqd-title-lg">Grimório</h1></div>
            <p class="nqd-grimoire-rule">Descubra artigos ao acertar questões ou abrir baús.</p>
            <div class="nqd-grimoire-progress">
              <p class="nqd-section-copy nqd-library-summary"><span>Obras com conteúdo descoberto:</span> <strong>${totalUnlocked}/${library.totalWorks}</strong></p>
              <meter class="nqd-grimoire-meter" min="0" max="${Math.max(1, library.totalWorks)}" value="${totalUnlocked}" aria-hidden="true"></meter>
            </div>
          </div>
          <div class="nqd-grimoire-art-region" aria-hidden="true"><img class="nqd-grimoire-art" src="/assets/images/grimoire-banner-1711.webp" width="2172" height="724" alt="" aria-hidden="true" decoding="async"></div>
        </header>`}
        <div class="nqd-library-controls"><div class="nqd-library-toolbar">
          <div class="nqd-library-navigation"><div class="nqd-library-tabs" role="tablist" aria-label="Coleções">
            <button type="button" role="tab" id="nqDashLibraryTab-all" aria-selected="true" aria-controls="nqDashLibraryCollection" tabindex="0" data-library-collection="all"><span>Todos</span><strong data-library-count>${library.totalWorks}</strong></button>
            <button type="button" role="tab" id="nqDashLibraryTab-favorites" aria-selected="false" aria-controls="nqDashLibraryCollection" tabindex="-1" data-library-collection="favorites"><span>Favoritos</span><strong data-library-count>${favoriteCount}</strong></button>
          </div><button type="button" class="nqd-library-filter-toggle" data-library-filter-toggle aria-expanded="false" aria-controls="nqDashLibraryFilters" aria-describedby="nqDashLibraryFiltersStatus"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 17h16M8 4v6M16 14v6"/></svg><span>Filtros</span></button><span id="nqDashLibraryFiltersStatus" class="nqd-sr-only">Nenhum filtro aplicado.</span></div>
          <div class="nqd-library-search-panel">
            <label class="nqd-library-query"><span class="nqd-sr-only">${directStudy() ? 'Buscar na biblioteca' : 'Buscar no Grimório'}</span><span class="nqd-search">${_svg('search')}<input id="nqDashLibrarySearch" type="search" placeholder="Buscar título, autor, tema ou ano" autocomplete="off"></span></label>
            <label class="nqd-library-sort"><span class="nqd-sr-only">Ordenar</span><select id="nqDashLibrarySort">
              <option value="recent" selected>Mais recentes</option><option value="oldest">Mais antigos</option><option value="title">Título A-Z</option><option value="type">Tipo</option>
            </select></label>
          </div></div>
          <section class="nqd-library-explore" id="nqDashLibraryFilters" aria-labelledby="nqDashExploreTitle" data-library-explore hidden>
              <div class="nqd-library-explore-heading"><h2 id="nqDashExploreTitle" class="nqd-sr-only">Filtros de leitura</h2>${study ? '' : '<p id="nqDashExploreHint">Selecione um tema ou uma raridade.</p>'}</div>
            <div class="nqd-library-explore-controls">
              <label class="nqd-library-discovery"><span>${study ? 'Acesso' : 'Descoberta'}</span><select id="nqDashLibraryDiscovery"><option value="all" selected>Todos</option><option value="unlocked">Liberados</option><option value="locked">Bloqueados</option></select></label>
              <label class="nqd-library-filter"><span>Temas</span><select id="nqDashLibraryFilter"${study ? '' : ' aria-describedby="nqDashExploreHint"'}>
                <option value="all">Todos</option>
                <optgroup label="Temas">${themes.map(theme => `<option value="theme:${_escape(theme)}">${_escape(theme)}</option>`).join('')}</optgroup>
              </select></label>
              ${study ? '' : `<fieldset class="nqd-library-rarities" aria-describedby="nqDashExploreHint"><legend>Raridade</legend><div>
                ${rarities.map(rarity => `<button type="button" data-library-rarity-filter="${_escape(rarity)}" aria-pressed="false">${_escape(_libraryRarityLabel(rarity))}</button>`).join('')}
              </div></fieldset>`}
            </div>
            <div class="nqd-library-filter-state"><span data-library-filter-summary aria-live="polite">${study ? '' : 'Todos os temas e raridades'}</span><button type="button" data-library-clear-filter hidden>${study ? 'Limpar filtros' : 'Limpar filtro'}</button></div>
          </section></div>
        <div class="nqd-library-collection" id="nqDashLibraryCollection" role="tabpanel" aria-labelledby="nqDashLibraryTab-all">
          <p class="nqd-library-collection-status" id="nqDashLibraryCollectionCount" aria-live="polite"></p>
          <p class="nqd-sr-only" role="status" data-library-copy-status></p>
          ${!totalUnlocked && !library.adminView ? `<div class="nqd-empty" data-library-empty><strong>${study ? 'Acerte questões para liberar as fontes citadas.' : 'Comece pelas questões para liberar as fontes citadas.'}</strong><button type="button" class="nqd-text-action" data-action="openDirectedStudy">Escolher área${_svg('arrow')}</button></div>` : ''}
          <div class="nqd-library-list" id="nqDashLibraryList">${_libraryCards(sortedItems)}</div>
          <div class="nqd-empty nqd-library-no-results" id="nqDashLibraryNoResults" hidden><strong>Nada encontrado nesta coleção.</strong><p>Tente outro termo, limpe o filtro ou escolha uma coleção diferente.</p></div>
        </div>
        <div class="nqd-library-suggestion" data-library-suggestion></div>
    `;
  }

  function _tabRanking(data) {
    // The public ranking always compares the normal profile, even while the
    // other Dashboard areas show the pilot's separate local collection.
    const gameStats = _readJson('nefroquest-stats', {}, true);
    const normalStats = _readJson('nefroquest-detailed-stats', {}, true);
    const normalCorrect = Math.max(0, _number(normalStats && normalStats.totalCorrect, 0));
    const bestScore = Math.max(0, _number(gameStats && gameStats.bestScore, 0));
    return `
      <section class="nqd-pane nq-dash-pane" id="nqdPane-ranking" role="tabpanel" aria-labelledby="nqdTab-ranking" data-dash-pane="ranking" hidden>
        <div class="nqd-section-header"><h1 class="nqd-title-lg">Ranking da Ordem</h1></div>
        <div class="nqd-ranking-personal">
          <span class="nqd-eyebrow">${data.pilot ? 'Seu registro normal · piloto fora do ranking' : 'Seu registro local'}</span>${bestScore > 0
            ? `<strong>${_formatNumber(bestScore)}</strong><small>melhor pontuação de partida</small><span>${_formatNumber(normalCorrect)} acertos acumulados</span>`
            : `<strong>${_formatNumber(normalCorrect)}</strong><small>acertos acumulados</small><span>nenhuma partida pontuada ainda</span>`}
        </div>
        <div class="nqd-ranking-wrap nqd-ranking-table-wrap" id="nqDashLbWrap"><div class="nqd-ranking-state">O ranking será carregado ao abrir esta área.</div></div>
        <div data-hardcore-honor-roll></div>
      </section>
    `;
  }

  function _readyMarkup(data, skillId) {
    if (_activeTab === 'mapa') return _shellMarkup(_tabMapa(), 'ready');
    const panes = [
      _tabOverview(data),
      _tabSkills(data, skillId),
      directStudy() ? '' : _tabAchievements(data),
      _tabLibrary(),
      directStudy() ? '' : _tabRanking(data),
    ].join('');
    return _shellMarkup(panes, 'ready');
  }

  function _errorMarkup(falhaGrimorio = false) {
    return _shellMarkup(`
      <div class="nqd-error" role="alert">
        <span>Painel indisponível</span>
        <!-- h2, não h1: o estilo destes blocos alcança h2/h3, e o h1 escapava
             para o padrão do navegador (32px). No celular a frase quebrava em
             três linhas, destoando de todos os outros estados da Central. -->
        <h2>${falhaGrimorio ? (directStudy() ? 'Não foi possível carregar a Biblioteca.' : 'Não foi possível carregar o Grimório.') : 'Não foi possível organizar os dados deste dispositivo.'}</h2>
        <p>Seu progresso não foi alterado. Verifique sua conexão e tente novamente.</p>
        <!-- A recuperação é a ação recomendada, então ela é a primária; a saída
             usa o secundário que já existe no sistema. Os dois botões eram
             idênticos — mesmo fundo, mesma cor, mesmo peso — e o marcado como
             primário era o de sair, não o de recuperar. -->
        <button type="button" class="nqd-primary-action" data-action="_dashRetryLoad" data-nqd-primary="true">Tentar novamente</button>
        <button type="button" class="nqd-action" data-action="closeDashboard">${_returnLabel}${_svg('back')}</button>
      </div>
    `, 'error');
  }

  function _lockBackground(root) {
    _previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    _inertedElements = [];
    [...document.body.children].forEach(element => {
      // O popup de sugestão abre por cima do Dashboard e precisa continuar operável.
      if (element === root || element.id === 'bibSuggestFields' || element.tagName === 'SCRIPT' || element.tagName === 'STYLE') return;
      _inertedElements.push({
        element,
        inert: !!element.inert,
        ariaHidden: element.getAttribute('aria-hidden'),
      });
      element.inert = true;
      element.setAttribute('aria-hidden', 'true');
    });
  }

  function _unlockBackground() {
    _inertedElements.forEach(record => {
      record.element.inert = record.inert;
      if (record.ariaHidden == null) record.element.removeAttribute('aria-hidden');
      else record.element.setAttribute('aria-hidden', record.ariaHidden);
    });
    _inertedElements = [];
    document.body.style.overflow = _previousBodyOverflow;
  }

  function _switchTab(tabId, moveFocus) {
    const root = document.getElementById('nqDashboard');
    if (!root || !root.querySelector(`[data-dash-pane="${tabId}"]`)) return;
    // Sair da aba cancela a intenção de estudar, mesmo que a pessoa volte
    // antes de o catálogo terminar de carregar. O carregamento é compartilhado.
    if (_activeTab !== tabId) {
      if (_activeTab === 'library') _rememberLibraryReading(root);
      root.querySelector('.nqd-main')?.scrollTo(0, 0);
      root._studyTabEpoch = (root._studyTabEpoch || 0) + 1;
      root._finishStudyLoad?.();
    }
    const enteringLibrary = tabId === 'library' && _activeTab !== 'library';
    _activeTab = tabId;
    const tabButtons = [...root.querySelectorAll('[data-dash-tab]')];
    tabButtons.forEach(button => {
      const active = button.dataset.dashTab === tabId;
      button.classList.toggle('is-active', active);
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    });
    root.querySelectorAll('[data-dash-pane]').forEach(pane => {
      const active = pane.dataset.dashPane === tabId;
      pane.hidden = !active;
      pane.classList.toggle('active', active);
    });

    const activeButton = tabButtons.find(button => button.dataset.dashTab === tabId && button.offsetParent !== null)
      || tabButtons.find(button => button.dataset.dashTab === tabId);
    if (moveFocus && activeButton) activeButton.focus({ preventScroll: true });
    if (activeButton && window.matchMedia('(min-width: 42.01rem) and (max-width: 61.25rem)').matches) {
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const nav = activeButton.closest('.nqd-nav');
      const irmas = nav ? [...nav.querySelectorAll('[data-dash-tab]')] : [];
      const primeira = irmas[0] === activeButton;
      const ultima = irmas[irmas.length - 1] === activeButton;

      /* Nas pontas, encosta de verdade em vez de centralizar.
       *
       * `inline: 'center'` numa aba que já é a primeira não consegue centralizar
       * — mas para em 11px por causa do recuo lateral do contêiner. Isso deixa
       * `scrollLeft > 0`, o esmaecimento da esquerda continua ligado, e a aba
       * ativa aparece apagada. Medido: overview com scroll=11 e fade=ambos. */
      if (nav && (primeira || ultima)) {
        nav.scrollTo({ left: primeira ? 0 : nav.scrollWidth, behavior: reducedMotion ? 'auto' : 'smooth' });
      } else {
        activeButton.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
      }
      if (nav) setTimeout(() => _sincronizarFadeDasAbas(nav), reducedMotion ? 0 : 420);
    }

    if (tabId === 'ranking' && !_rankingLoaded) _loadRanking(false);
    if (tabId !== 'ranking') root.querySelector('.nq-honor-roll')?.removeAttribute('open');
    if (tabId === 'skills') window.NQDashboardSkills.activate(root);
    window.prepareAchievementCollectionLayout?.(tabId === 'achievements' ? root.querySelector('.nqd-achievement-grid') : null);
    if (tabId === 'library' && (enteringLibrary || root.dataset.libraryRestored !== 'true')) {
      const pane = root.querySelector('#nqdPane-library');
      if (pane.dataset.libraryState === 'idle') return _loadStudyLibrary(root, pane);
      if (pane.querySelector('#nqDashLibraryList')) _restoreLibraryScroll(root);
    }
  }

  function _restoreLibraryScroll(root) {
    root.dataset.libraryRestored = 'true';
    const scroll = _libraryReadingContext?.scroll || 0;
    window.requestAnimationFrame(() => {
      if (root.isConnected && _activeTab === 'library') root.querySelector('.nqd-main').scrollTop = scroll;
    });
  }

  async function _loadStudyLibrary(root, pane) {
    const binding = _dashboardBinding;
    const current = () => {
      if (!pane.isConnected) return false;
      if (_dashboardBindingCurrent(binding) && root.dataset.libraryReader === _libraryReaderIdentity()) return true;
      closeDashboard({ restoreFocus: false });
      return false;
    };
    if (!current()) return;
    if (pane.contains(document.activeElement)) root.querySelector('#nqdTab-library')?.focus({ preventScroll: true });
    pane.dataset.libraryState = 'loading';
    pane.innerHTML = '<div class="nqd-loading" role="status"><span class="nqd-loading-line" aria-hidden="true"></span><h2>Carregando a Biblioteca…</h2></div>';
    try {
      await window.carregarDadosGrimorio();
      if (!current()) return;
      if (!window.NQLibraryCatalog) throw new Error('Biblioteca indisponível');
      pane.innerHTML = _libraryContents();
      _wireLibrary(root);
      pane.dataset.libraryState = 'ready';
      if (_activeTab === 'library') _restoreLibraryScroll(root);
    } catch {
      if (!current()) return;
      _libraryCache = null;
      root._nqdLibraryQueryMedia?.removeEventListener?.('change', root._nqdLibraryQueryListener);
      pane.dataset.libraryState = 'error';
      pane.innerHTML = `<div class="nqd-error" role="alert">
        <h2>Não foi possível carregar a Biblioteca.</h2>
        <p>Verifique sua conexão e tente novamente.</p>
        <button type="button" class="nqd-primary-action">Tentar novamente</button>
      </div>`;
      pane.querySelector('button').addEventListener('click', () => _loadStudyLibrary(root, pane), { once: true });
    }
  }

  function _handleDashboardKeydown(event) {
    // A Central cobre o jogo inteiro; nenhuma tecla pode acionar a pergunta
    // que continua montada atrás desta página interna.
    event.stopPropagation();
    if (event.key === 'Escape') {
      // Esc num campo de busca preenchido limpa o campo — comportamento nativo
      // de input[type=search]. Fechar a Central inteira aqui custava ao usuário
      // a aba e o filtro por um reflexo motor correto.
      const alvo = event.target;
      if (alvo && typeof alvo.matches === 'function' && alvo.matches('input[type="search"]') && alvo.value !== '') {
        event.preventDefault();
        alvo.value = '';
        alvo.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      event.preventDefault();
      closeDashboard();
      return;
    }

    if (event.key === 'Tab') {
      const root = document.getElementById('nqDashboard');
      if (!root) return;
      const focusable = [...root.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])')]
        .filter(element => element.tabIndex >= 0 && element.offsetParent !== null && !element.closest('[hidden]'));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
      return;
    }

    const current = event.target.closest && event.target.closest('[data-dash-tab]');
    if (!current) return;
    const visibleTabs = [...document.querySelectorAll('#nqDashboard [data-dash-tab]')].filter(tab => tab.offsetParent !== null);
    const orientation = current.closest('[role="tablist"]')?.getAttribute('aria-orientation') || 'vertical';
    const index = visibleTabs.indexOf(current);
    if (index < 0) return;
    let nextIndex = null;
    if ((orientation === 'horizontal' && event.key === 'ArrowRight') || (orientation === 'vertical' && event.key === 'ArrowDown')) nextIndex = (index + 1) % visibleTabs.length;
    if ((orientation === 'horizontal' && event.key === 'ArrowLeft') || (orientation === 'vertical' && event.key === 'ArrowUp')) nextIndex = (index - 1 + visibleTabs.length) % visibleTabs.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = visibleTabs.length - 1;
    if (nextIndex == null) return;
    event.preventDefault();
    _switchTab(visibleTabs[nextIndex].dataset.dashTab, true);
  }

  function _setAchievementFilter(root, filter, announce) {
    const allowed = new Set(['unlocked', 'progress', 'all']);
    const selected = allowed.has(filter) ? filter : 'all';
    const category = root.querySelector('#nqdAchievementCategory')?.value || 'all';
    root.dataset.achievementFilter = selected;
    let visible = 0;
    root.querySelectorAll('.nqd-achievement-filter').forEach(button => {
      const active = button.dataset.achievementFilter === selected;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    root.querySelectorAll('[data-achievement-status]').forEach(card => {
      const matchesState = selected === 'all'
        || (selected === 'unlocked' && card.dataset.achievementStatus === 'unlocked')
        || (selected === 'progress' && card.dataset.achievementStatus !== 'unlocked');
      const matches = matchesState && (category === 'all' || card.dataset.achievementCategory === category);
      card.hidden = !matches;
      if (matches) visible += 1;
    });
    const empty = root.querySelector('#nqdAchievementFilterEmpty');
    if (empty) empty.hidden = visible > 0;
    const status = root.querySelector('#nqdAchievementFilterStatus');
    if (status && announce) status.textContent = `${visible} ${visible === 1 ? 'conquista exibida' : 'conquistas exibidas'}.`;
    window.prepareAchievementCollectionLayout?.(root.querySelector('.nqd-achievement-grid'));
  }

  /**
   * O esmaecimento das bordas some do lado onde não há mais o que rolar.
   *
   * A máscara existe para sinalizar "há aba fora da vista" — sem ela, a aba
   * cortada na borda lia como defeito de renderização. Mas ela era aplicada
   * SEMPRE, inclusive já no fim da rolagem: medido em 390px, a aba Ranking
   * ficava sob o esmaecimento da direita com scrollLeft no máximo, e a Visão
   * geral sob o da esquerda. A aba ativa aparecia apagada pela metade, o que é
   * exatamente o que a máscara deveria evitar.
   *
   * Afordância que não desliga vira o defeito que ela ia resolver.
   */
  function _sincronizarFadeDasAbas(nav) {
    if (!nav) return;
    /* A tolerância é o recuo lateral do próprio contêiner, não 1px.
     *
     * A barra usa `scroll-snap-type: x proximity`: pedir scrollLeft = 0 não
     * gruda em zero, o encaixe puxa para o ponto da primeira aba, que fica
     * depois do padding. Medido: 11px com padding de 12px. Comparar contra 1px
     * fazia "primeira aba" parecer "ainda há coisa à esquerda", o esmaecimento
     * ficava ligado e a aba ativa aparecia apagada.
     *
     * O que interessa não é o número ser zero — é não haver nada escondido. */
    const estilo = getComputedStyle(nav);
    const folga = Math.max(2, parseFloat(estilo.paddingLeft) || 0, parseFloat(estilo.paddingRight) || 0);
    const podeEsquerda = nav.scrollLeft > folga;
    const podeDireita = nav.scrollLeft + nav.clientWidth < nav.scrollWidth - folga;
    nav.dataset.fade = podeEsquerda && podeDireita ? 'ambos'
      : podeEsquerda ? 'esquerda'
      : podeDireita ? 'direita'
      : 'nenhum';
  }

  function _libraryReaderIdentity() {
    return JSON.stringify([directStudy(), window.authUser?.id || null, !!(typeof window.isAdminUser === 'function' && window.isAdminUser())]);
  }

  function _rememberLibraryReading(root) {
    if (!root?.querySelector('#nqDashLibraryList') || root.dataset.dashboardState !== 'ready') return;
    if (root.dataset.libraryReader !== _libraryReaderIdentity()) {
      _libraryReadingContext = null;
      return;
    }
    _libraryReadingContext = {
      owner: root.dataset.libraryReader,
      collection: root.querySelector('[data-library-collection][aria-selected="true"]')?.dataset.libraryCollection || 'all',
      search: root.querySelector('#nqDashLibrarySearch')?.value || '',
      filter: _libraryFilterValue(root),
      sort: root.querySelector('#nqDashLibrarySort')?.value || 'recent',
      discovery: root.querySelector('#nqDashLibraryDiscovery')?.value || 'all',
      filtersExpanded: root.dataset.libraryFiltersExpanded === 'true',
      scroll: _activeTab === 'library' ? root.querySelector('.nqd-main').scrollTop : (_libraryReadingContext?.scroll || 0),
    };
  }

  function _restoreLibraryReading(root) {
    const saved = _libraryReadingContext;
    if (!saved || saved.owner !== root.dataset.libraryReader) return;
    root.dataset.libraryFiltersExpanded = String(saved.filtersExpanded);
    const collection = [...root.querySelectorAll('[data-library-collection]')].find(el => el.dataset.libraryCollection === saved.collection);
    _setLibraryCollection(root, collection);
    for (const [id, value] of [['nqDashLibrarySearch', saved.search], ['nqDashLibrarySort', saved.sort], ['nqDashLibraryDiscovery', saved.discovery]]) {
      const control = root.querySelector('#' + id);
      if (!control) continue;
      if (control.tagName !== 'SELECT' || [...control.options].some(option => option.value === value && !option.hidden)) control.value = value;
    }
    _selectLibraryFilter(root, saved.filter);
    _applyLibraryView(root);
  }

  function _wireAchievements(root, filter = 'all') {
    _wireTrophyShowcase(root);
    root.querySelectorAll('.nqd-achievement-filter').forEach(button => {
      button.addEventListener('click', () => _setAchievementFilter(root, button.dataset.achievementFilter, true));
    });
    root.querySelector('#nqdAchievementCategory')?.addEventListener('change', () => _setAchievementFilter(root, root.dataset.achievementFilter || 'all', true));
    _setAchievementFilter(root, filter, false);
  }

  // Uma renovação de sessão pode mudar o acesso enquanto outra aba do painel está aberta.
  window.addEventListener?.('nq-chamber-access', () => {
    const root = document.getElementById('nqDashboard');
    const pane = root?.querySelector('#nqdPane-achievements');
    if (!pane || !_dashboardData || !_dashboardBindingCurrent(_dashboardBinding)) return;
    const showing = !!pane.querySelector('[data-achievement-id="acid_base_master"]');
    if (showing === !!window.canEnterChamber?.()) return;
    window.closeAchievementArtwork?.();
    const restore = pane.contains(document.activeElement);
    const category = pane.querySelector('#nqdAchievementCategory')?.value;
    const template = document.createElement('template');
    template.innerHTML = _tabAchievements(_dashboardData);
    pane.replaceChildren(...template.content.firstElementChild.childNodes);
    const select = pane.querySelector('#nqdAchievementCategory');
    if (select && Array.from(select.options).some(option => option.value === category)) select.value = category;
    _wireAchievements(root, root.dataset.achievementFilter);
    if (restore) pane.querySelector('.nqd-achievement-filter.is-active')?.focus({ preventScroll: true });
  });

  function _wireDashboard(root) {
    if (root.querySelector('#nqdPane-achievements')) _wireAchievements(root);
    const honors = root.querySelector('[data-hardcore-honor-roll]');
    if (honors) window.mountHardcoreHonorRoll?.(honors);
    root.querySelectorAll('[data-dash-tab]').forEach(button => {
      button.addEventListener('click', () => _switchTab(button.dataset.dashTab, false));
    });

    const nav = root.querySelector('.nqd-nav');
    if (nav) {
      const sincronizar = () => _sincronizarFadeDasAbas(nav);
      nav.addEventListener('scroll', sincronizar, { passive: true });
      root._nqdResizeListener = sincronizar;
      window.addEventListener('resize', sincronizar);
      // O scrollIntoView da troca de aba é suave: sincroniza depois de assentar.
      nav.addEventListener('scrollend', sincronizar);
      sincronizar();
    }

    _tabMediaQuery = window.matchMedia('(max-width: 61.25rem)');
    const syncOrientation = () => {
      const tablist = root.querySelector('.nqd-nav [role="tablist"]');
      if (tablist) tablist.setAttribute('aria-orientation', _tabMediaQuery.matches ? 'horizontal' : 'vertical');
    };
    syncOrientation();
    _tabMediaQuery.addEventListener?.('change', syncOrientation);
    root._nqdOrientationListener = syncOrientation;

    root.querySelector('#nqDashMapSearch')?.addEventListener('input', () => _applyMapView(root));
    root.querySelector('#nqDashMapFilter')?.addEventListener('change', () => _applyMapView(root));
    root.querySelectorAll('[data-map-group]').forEach(group => {
      group.addEventListener('toggle', () => {
        if (!group.open) return;
        root.querySelectorAll('[data-map-group][open]').forEach(other => {
          if (other !== group) other.open = false;
        });
      });
    });
    _applyMapView(root);
    if (root.querySelector('#nqDashLibraryList')) _wireLibrary(root);
  }

  function _wireLibrary(root) {
    const librarySearch = root.querySelector('#nqDashLibrarySearch');
    if (librarySearch) {
      librarySearch.addEventListener('input', event => {
        window.clearTimeout(root._nqdQueryTimer);
        // Agrupe apenas digitação contínua. Colar um DOI, apagar, selecionar
        // ou substituir a consulta precisa atualizar a lista no próprio evento.
        if (event.inputType !== 'insertText' || event.data?.length !== 1 ||
            librarySearch.value.length < 2) return _applyLibraryView(root);
        root._nqdQueryTimer = window.setTimeout(() => {
          if (root.isConnected) _applyLibraryView(root);
        }, 100);
      });
      root._nqdLibraryQueryMedia = window.matchMedia('(max-width: 42rem)');
      root._nqdLibraryQueryListener = () => _syncLibrarySearchPlaceholder(root);
      root._nqdLibraryQueryMedia.addEventListener?.('change', root._nqdLibraryQueryListener);
    }

    const librarySort = root.querySelector('#nqDashLibrarySort');
    if (librarySort) {
      librarySort.addEventListener('change', () => _applyLibraryView(root));
    }
    root.querySelector('#nqDashLibraryDiscovery')?.addEventListener('change', () => {
      _syncLibraryFilterDisclosure(root);
      _applyLibraryView(root);
    });

    root.querySelector('[data-library-filter-toggle]')?.addEventListener('click', () => {
      root.dataset.libraryFiltersExpanded = root.dataset.libraryFiltersExpanded !== 'true' ? 'true' : 'false';
      _syncLibraryFilterDisclosure(root);
    });

    const libraryFilter = root.querySelector('#nqDashLibraryFilter');
    if (libraryFilter) libraryFilter.addEventListener('change', () => {
      _selectLibraryFilter(root, libraryFilter.value);
      _applyLibraryView(root);
    });
    root.querySelectorAll('[data-library-rarity-filter]').forEach(button => {
      button.addEventListener('click', () => {
        const value = 'rarity:' + button.dataset.libraryRarityFilter;
        _selectLibraryFilter(root, _libraryFilterValue(root) === value ? 'all' : value);
        _applyLibraryView(root);
      });
    });
    root.querySelector('[data-library-clear-filter]')?.addEventListener('click', () => {
      if (directStudy()) root.querySelector('#nqDashLibraryDiscovery').value = 'all';
      _selectLibraryFilter(root, 'all');
      _applyLibraryView(root);
      // The clear action disappears; return focus to the neutral visible control.
      libraryFilter?.focus({ preventScroll: true });
    });
    const grimoireArt = root.querySelector('.nqd-grimoire-art');
    if (grimoireArt) {
      const hideFailedArt = () => { grimoireArt.hidden = true; grimoireArt.closest('.nqd-grimoire-header').classList.add('has-no-art'); };
      grimoireArt.addEventListener('error', hideFailedArt);
      if (grimoireArt.complete && !grimoireArt.naturalWidth) hideFailedArt();
    }

    const libraryTabs = [...root.querySelectorAll('[data-library-collection]')];
    libraryTabs.forEach((button, index) => {
      button.addEventListener('click', () => _setLibraryCollection(root, button));
      button.addEventListener('keydown', event => {
        let nextIndex = null;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % libraryTabs.length;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + libraryTabs.length) % libraryTabs.length;
        if (event.key === 'Home') nextIndex = 0;
        if (event.key === 'End') nextIndex = libraryTabs.length - 1;
        if (nextIndex == null) return;
        event.preventDefault();
        event.stopPropagation();
        _setLibraryCollection(root, libraryTabs[nextIndex]);
        libraryTabs[nextIndex].focus();
      });
    });

    if (libraryTabs.length) {
      _syncLibraryTools(root, 'all');
      _applyLibraryView(root);
      _restoreLibraryReading(root);
    }
    const suggestion = document.querySelector('#bibliotecaModal .bib-suggest-section');
    const suggestionHost = root.querySelector('[data-library-suggestion]');
    if (suggestion && suggestionHost) {
      _librarySuggestionHome = suggestion.parentElement;
      suggestionHost.appendChild(suggestion);
      const form = document.getElementById('bibSuggestForm');
      if (form && typeof _bibSubmitSuggest === 'function') form.onsubmit = _bibSubmitSuggest;
    }
  }

  function _applyMapView(root) {
    const groups = [...root.querySelectorAll('[data-map-group]')];
    if (!groups.length) return;
    const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
    const query = normalize((root.querySelector('#nqDashMapSearch')?.value || '').trim());
    const filter = root.querySelector('#nqDashMapFilter')?.value || 'all';
    const selected = !!query || filter !== 'all';
    let visibleGroups = 0;
    let visibleNodes = 0;
    groups.forEach(group => {
      const groupLabelMatches = !!query && normalize(group.dataset.mapLabel).includes(query);
      const nodes = [...group.querySelectorAll('.nqd-map-node')];
      let groupVisibleNodes = 0;
      nodes.forEach(node => {
        const matchesQuery = !query || groupLabelMatches || normalize(node.dataset.search).includes(query);
        const matchesFilter = filter === 'all' || (filter === 'answered' ? node.dataset.state !== 'unseen' : node.dataset.state === filter);
        node.hidden = !(matchesQuery && matchesFilter);
        if (!node.hidden) {
          groupVisibleNodes += 1;
          visibleNodes += 1;
        }
      });
      group.hidden = groupVisibleNodes === 0;
      group.closest('[data-map-area]')?.toggleAttribute('hidden', group.hidden);
      if (!group.hidden) visibleGroups += 1;
      const count = group.querySelector('[data-map-summary-count]');
      if (count) count.textContent = selected ? `${groupVisibleNodes} ${groupVisibleNodes === 1 ? 'tema nesta busca' : 'temas nesta busca'}` : count.dataset.default;
    });
    const more = root.querySelector('[data-map-more]');
    if (more) {
      more.hidden = ![...more.querySelectorAll('[data-map-group]')].some(group => !group.hidden);
      if (selected && !more.hidden) more.open = true;
      if (!selected) more.open = false;
    }
    if (selected && visibleGroups && !groups.some(group => !group.hidden && group.open)) {
      const first = groups.find(group => !group.hidden);
      if (first) first.open = true;
    }
    const result = root.querySelector('#nqDashMapResult');
    if (result) {
      if (selected) result.textContent = `${visibleGroups} ${visibleGroups === 1 ? 'área encontrada' : 'áreas encontradas'} · ${visibleNodes} ${visibleNodes === 1 ? 'tema nesta lista' : 'temas nesta lista'}`;
      else {
        const total = Number(result.dataset.totalThemes) || 0;
        const areas = Number(result.dataset.totalAreas) || 0;
        const withResponses = Number(result.dataset.withResponses) || 0;
        const attention = Number(result.dataset.attention) || 0;
        result.innerHTML = `<strong>${areas} áreas para estudar</strong><span>${total} temas listados</span>`;
      }
    }
    const empty = root.querySelector('#nqDashMapEmpty');
    if (empty) empty.hidden = visibleNodes > 0;
  }

  function _dashFocusMapSearch() {
    const search = document.querySelector('#nqDashMapSearch');
    if (search) { search.scrollIntoView({ block: 'center' }); search.focus({ preventScroll: true }); }
  }

  function _dashClearMapSearch() {
    const root = document.querySelector('#nqDashboard');
    if (!root) return;
    const search = root.querySelector('#nqDashMapSearch');
    const filter = root.querySelector('#nqDashMapFilter');
    if (search) search.value = '';
    if (filter) filter.value = 'all';
    _applyMapView(root);
    if (search) search.focus();
  }

  function _setLibraryCollection(root, selected) {
    if (!root || !selected) return;
    root.querySelectorAll('[data-library-collection]').forEach(button => {
      const active = button === selected;
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    });
    const collection = root.querySelector('#nqDashLibraryCollection');
    if (collection) collection.setAttribute('aria-labelledby', selected.id);
    _syncLibraryTools(root, selected.dataset.libraryCollection);
    _applyLibraryView(root);
  }

  function _libraryFilterValue(root) {
    return (root.closest('#nqDashboard') || root).dataset.libraryFilter || 'all';
  }

  function _selectLibraryFilter(root, value) {
    const select = root.querySelector('#nqDashLibraryFilter');
    const rarityButtons = [...root.querySelectorAll('[data-library-rarity-filter]')];
    const sourceOption = [...(select?.options || [])].find(option => option.value === value);
    const rarityButton = rarityButtons.find(button => 'rarity:' + button.dataset.libraryRarityFilter === value);
    root.dataset.libraryFilter = sourceOption || rarityButton ? value : 'all';
    if (select) select.value = sourceOption ? value : 'all';
    rarityButtons.forEach(button => button.setAttribute('aria-pressed', String(button === rarityButton)));
    const summary = root.querySelector('[data-library-filter-summary]');
    if (summary) summary.textContent = rarityButton ? 'Raridade: ' + rarityButton.textContent
      : sourceOption && value !== 'all' ? 'Tema: ' + sourceOption.textContent : directStudy() ? '' : 'Todos os temas e raridades';
    const clear = root.querySelector('[data-library-clear-filter]');
    if (clear) clear.hidden = _libraryFilterValue(root) === 'all';
    _syncLibraryFilterDisclosure(root);
  }

  function _syncLibraryTools(root, collection) {
    _syncLibrarySearchPlaceholder(root, collection);
    _syncLibraryFilterDisclosure(root, collection);
  }

  function _syncLibrarySearchPlaceholder(root, collection) {
    const search = root.querySelector('#nqDashLibrarySearch');
    if (search) {
      const favorites = (collection || root.querySelector('[data-library-collection][aria-selected="true"]')?.dataset.libraryCollection) === 'favorites';
      const compact = root._nqdLibraryQueryMedia?.matches;
      search.placeholder = favorites ? (compact ? 'Buscar favoritos' : 'Buscar nos favoritos')
        : compact ? 'Buscar artigos' : 'Buscar título, autor, tema ou ano';
    }
  }

  function _syncLibraryFilterDisclosure(root, collection) {
    const activeCollection = collection || root.querySelector('[data-library-collection][aria-selected="true"]')?.dataset.libraryCollection || 'all';
    const available = activeCollection !== 'favorites';
    const expanded = available && root.dataset.libraryFiltersExpanded === 'true';
    const toggle = root.querySelector('[data-library-filter-toggle]');
    if (toggle) {
      toggle.hidden = !available;
      toggle.setAttribute('aria-expanded', String(expanded));
      const descriptions = [];
      if (_libraryFilterValue(root) !== 'all') descriptions.push(root.querySelector('[data-library-filter-summary]')?.textContent || 'Tema ou raridade selecionado.');
      const discovery = root.querySelector('#nqDashLibraryDiscovery');
      if (discovery && discovery.value !== 'all') descriptions.push((directStudy() ? 'Acesso · ' : 'Descoberta: ') + discovery.selectedOptions[0].textContent);
      if (directStudy()) {
        const reset = root.querySelector('[data-library-clear-filter]');
        if (reset) reset.hidden = descriptions.length === 0;
      }
      toggle.dataset.filterActive = String(available && descriptions.length > 0);
      const status = root.querySelector('#nqDashLibraryFiltersStatus');
      if (status) status.textContent = available && descriptions.length ? descriptions.join('. ') : 'Nenhum filtro aplicado.';
    }
    const explore = root.querySelector('[data-library-explore]');
    if (explore) explore.hidden = !expanded;
  }

  function _libraryReadBlocked(item, root) {
    if (!window.NQLibraryCatalog) return true;
    if (item?.retired || window.NQLibraryCatalog?.isRetiredReference?.(item?.key)) return true;
    if (!item?.unlocked) return true;
    const pane = root || document.querySelector('#nqdPane-library');
    const collection = pane?.querySelector('[data-library-collection][aria-selected="true"]')?.dataset.libraryCollection || 'all';
    const discovery = pane?.querySelector('#nqDashLibraryDiscovery')?.value || 'all';
    // A prévia administrativa não transforma um item filtrado como bloqueado em descoberta.
    return collection !== 'favorites' && discovery === 'locked' && !item.discovered;
  }

  function _syncLibraryReadAction(button, blocked) {
    if (button.disabled === blocked && button.classList.contains('nqd-library-read-locked') === blocked) return;
    button.disabled = blocked;
    button.classList.toggle('nqd-library-read-locked', blocked);
    if (blocked) button.setAttribute('aria-disabled', 'true');
    else button.removeAttribute('aria-disabled');
    button.innerHTML = `<span>${blocked ? 'Resumo bloqueado' : 'Ler resumo'}</span>${_svg(blocked ? 'lock' : 'arrow')}`;
  }

  function _applyLibraryView(root) {
    if (!root) return;
    window.clearTimeout(root._nqdQueryTimer);
    const list = root.querySelector('#nqDashLibraryList');
    if (!list) return;
    const activeTab = root.querySelector('[data-library-collection][aria-selected="true"]');
    const collection = activeTab ? activeTab.dataset.libraryCollection : 'all';
    const rawQuery = _librarySearchText((root.querySelector('#nqDashLibrarySearch')?.value || '').trim());
    const query = _libraryDoi(rawQuery) || rawQuery;
    const compactQuery = _libraryCompactText(query);
    const sort = root.querySelector('#nqDashLibrarySort')?.value || 'recent';
    const filter = _libraryFilterValue(root);
    const discovery = root.querySelector('#nqDashLibraryDiscovery')?.value || 'all';

    const items = [...list.querySelectorAll('[data-library-entry]')];
    const library = _libraryItems();
    const models = new Map(library.items.flatMap(item => [item.key, ...(item.aliases || [])].map(key => [key, item])));
    // Todos conta o catálogo antes da busca; acesso não equivale a descoberta.
    const allCount = root.querySelector('#nqDashLibraryTab-all [data-library-count]');
    if (allCount) allCount.textContent = String(library.totalWorks);
    const favoriteCount = root.querySelector('#nqDashLibraryTab-favorites [data-library-count]');
    if (favoriteCount) favoriteCount.textContent = String(library.items.filter(item => item.favorite).length);
    const title = item => item.dataset.libraryTitle || '';
    const year = item => {
      const parsed = Number.parseInt(item.dataset.libraryYear, 10);
      return Number.isFinite(parsed) ? parsed : null;
    };
    const compare = (a, b) => {
      if (sort === 'recent' || sort === 'oldest') {
        const aYear = year(a);
        const bYear = year(b);
        if (aYear == null && bYear != null) return 1;
        if (aYear != null && bYear == null) return -1;
        if (aYear !== bYear) return sort === 'oldest' ? aYear - bYear : bYear - aYear;
      }
      if (sort === 'type') {
        const byType = _libraryOrder.compare(a.dataset.libraryType || '', b.dataset.libraryType || '');
        if (byType) return byType;
      }
      return _libraryOrder.compare(title(a), title(b));
    };
    const workElements = [...list.children].filter(item => item.hasAttribute('data-library-work'));
    const sortable = workElements.length ? workElements : items;
    let visible = 0, historicalVisible = 0;
    const applyFilter = (item, index) => {
      const inCollection = collection !== 'favorites' || item.dataset.libraryFavorite === 'true';
      const haystack = item.dataset.search || '';
      const matches = !query || haystack.includes(query)
        || (compactQuery.length >= 3 && _libraryCompactText(haystack).includes(compactQuery));
      const discovered = item.dataset.libraryRetired === 'true' ? item.dataset.libraryHistoricalOwned === 'true' : item.dataset.libraryDiscovered === 'true';
      const matchesDiscovery = collection === 'favorites' || discovery === 'all'
        || (discovery === 'unlocked' ? discovered : !discovered);
      const read = item.querySelector('[data-library-read-key]');
      const model = read && models.get(read.dataset.libraryReadKey);
      if (read) _syncLibraryReadAction(read, _libraryReadBlocked(model, root));
      const matchesFilter = collection === 'favorites' || filter === 'all'
        || (filter.startsWith('rarity:') && (model?.rarities || [item.dataset.libraryRarity]).includes(filter.slice(7)))
        || (filter.startsWith('theme:') && (item.dataset.libraryTheme || '').split(' · ').includes(filter.slice(6)));
      const hidden = !(inCollection && matches && matchesFilter && matchesDiscovery);
      const work = workElements[index];
      if (work && work.hidden !== hidden) work.hidden = hidden;
      if (item.hidden !== hidden) item.hidden = hidden;
      if (!hidden) {
        if (item.dataset.libraryRetired === 'true') historicalVisible += 1;
        else visible += 1;
      }
    };
    // Aplica a busca fora do DOM sem desmontar uma ficha que tenha o foco.
    const anchor = list.contains(document.activeElement) ? null : document.createComment('library');
    if (anchor) list.replaceWith(anchor);
    try {
      items.forEach(applyFilter);
      const orderedItems = [...sortable].sort(compare);
      if (orderedItems.some((item, index) => item !== sortable[index])) orderedItems.forEach(item => list.appendChild(item));
    } finally {
      anchor?.replaceWith(list);
    }

    const labels = { all: ['obra', 'obras'], favorites: ['obra favorita', 'obras favoritas'] };
    const status = root.querySelector('#nqDashLibraryCollectionCount');
    if (status) {
      const label = (labels[collection] || ['item', 'itens'])[visible === 1 ? 0 : 1];
      if (directStudy()) {
        // The tabs already show totals. Keep the live count when a filter changes the list.
        const sameAsTab = collection === 'favorites' || (filter === 'all' && discovery === 'all');
        status.classList.toggle('nqd-sr-only', !query && !historicalVisible && sameAsTab);
      }
      status.textContent = `${visible} ${label}${query ? ' nesta busca' : ''}${historicalVisible ? ` · ${historicalVisible} registro${historicalVisible === 1 ? '' : 's'} histórico${historicalVisible === 1 ? '' : 's'}` : ''}`;
    }
    const empty = root.querySelector('[data-library-empty]');
    if (empty) empty.hidden = !(collection !== 'favorites' && discovery === 'all' && !query && filter === 'all');
    const noResults = root.querySelector('#nqDashLibraryNoResults');
    if (noResults) {
      noResults.hidden = visible + historicalVisible > 0 || !!(empty && !empty.hidden);
      if (!noResults.hidden && directStudy()) {
        const favorites = collection === 'favorites';
        const onlyReleased = !query && filter === 'all' && discovery === 'unlocked';
        const noFavorites = favorites && !query;
        const noUnlocks = !favorites && onlyReleased && !library.discoveredWorks;
        noResults.querySelector('strong').textContent = noFavorites ? 'Nenhum favorito ainda.'
          : noUnlocks ? 'Nenhuma obra liberada ainda.' : 'Nenhum resultado.';
        noResults.querySelector('p').textContent = noFavorites ? 'Use a estrela de um resumo liberado para salvá-lo aqui.'
          : noUnlocks ? 'Acerte uma questão para liberar as fontes citadas.'
          : favorites ? 'Tente outro título, tema ou autor.' : 'Altere a busca ou os filtros.';
      }
    }
  }

  function openDirectedStudy() {
    if (document.getElementById('nqDashboard')) closeDashboard({ restoreFocus: false });
    return openDashboard({ tab: 'mapa' });
  }

  // Demonstração do visitante. O painel real lê o perfil e permite iniciar
  // sessões. Aqui só usamos o cálculo do atlas e a apresentação dos troféus.
  function _guestPanelData() {
    const skills = window.getCoreSkillsStats({ byCategory: {
      glomerular: { correct: 43, wrong: 7 },
      'eletrólitos': { correct: 12, wrong: 5 },
      acido_base: { correct: 5, wrong: 3 },
      drc: { correct: 23, wrong: 7 },
      nefrologia_geral: { correct: 14, wrong: 11 },
      lra: { correct: 9, wrong: 11 },
      dialise: { correct: 54, wrong: 6 },
      transplante: { correct: 32, wrong: 8 },
    } });
    const correct = id => skills.find(skill => skill.id === id).correct;
    const total = skills.reduce((sum, skill) => sum + skill.totalAnswered, 0);
    const hits = skills.reduce((sum, skill) => sum + skill.correct, 0);
    // A amostra de diálise é de hemodiálise. Nenhuma condição de aquisição
    // é executada, nem mesmo para montar a lista de medalhas.
    const awards = [
      ['hd_master', correct('dialise'), 50],
      ['glomerulo_sage', correct('glomerulopatias'), 40],
      ['transplant_expert', correct('transplante'), 30],
      ['century_club', total, 100],
      ['nephron_guardian', 24, 100],
      ['accuracy_master', Math.round(100 * hits / total), 90, '%'],
    ].map(([id, value, goal, unit = '']) => ({
      item: ACHIEVEMENTS_LIST.find(entry => entry.id === id), value, goal, unit,
    })).filter(award => award.item);
    return { skills, awards };
  }

  function _guestTrophies(awards) {
    const buttons = awards.map(({ item, value, goal }) => `
      <button type="button" data-guest-achievement="${item.id}" aria-controls="nqGuestTrophy" aria-pressed="false">
        ${_achievementIconMarkup(item)}
        <span>${_escape(item.name)}<small>${value >= goal ? _svg('check') + ' Obtida' : _svg('lock') + ' Em progresso'}</small></span>
      </button>`).join('');
    return `<div id="nqGuestTrophy" aria-live="polite" aria-atomic="true"></div>
      <div class="nqgp-awards" role="group" aria-label="Selecionar conquista">${buttons}</div>`;
  }

  function _showGuestTrophy(dialog, award) {
    const { item, value, goal, unit } = award;
    dialog.querySelectorAll('[data-guest-achievement]').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.guestAchievement === item.id)));
    dialog.querySelector('#nqGuestTrophy').innerHTML = `
      <span class="nqgp-art">${_achievementIconMarkup(item)}</span>
      <div><small>${_achievementCategory(item.id)}</small><h2>${_escape(item.name)}</h2>
      <p>${_escape(item.description)}</p>
      <strong>${value >= goal ? 'Requisito cumprido' : `${value}${unit} de ${goal}${unit}`}</strong>
      <progress aria-label="Progresso de exemplo" value="${Math.min(value, goal)}" max="${goal}"></progress></div>`;
  }

  let _guestDialog = null;
  function _closeGuestPanel() {
    const dialog = _guestDialog;
    if (!dialog) return;
    _guestDialog = null;
    dialog._nqsSkillsCleanup?.();
    dialog.close();
    dialog.remove();
  }

  function _showGuestTab(dialog, tab) {
    dialog.querySelectorAll('[data-guest-panel-tab]').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.guestPanelTab === tab)));
    dialog.querySelectorAll('[data-guest-pane]').forEach(pane => {
      pane.hidden = pane.dataset.guestPane !== tab;
    });
    if (tab === 'skills') window.NQDashboardSkills.activate(dialog);
    dialog.querySelector('.nqgp-body').scrollTop = 0;
  }

  function _openGuestPanel(tab = 'skills') {
    if (window.NQGuestJourney?.active !== true || !window.isProgressSandbox?.() ||
        !['skills', 'achievements'].includes(tab) || document.getElementById('nqDashboard')) return false;
    if (_guestDialog) {
      _showGuestTab(_guestDialog, tab);
      return true;
    }
    const { skills, awards } = _guestPanelData();
    const dialog = document.createElement('dialog');
    dialog.id = 'nqGuestPanel';
    dialog.dataset.nqUi = 'lumen';
    dialog.setAttribute('aria-label', 'Painel de exemplo');
    dialog.setAttribute('aria-modal', 'true');
    dialog.innerHTML = `
      <header class="nqgp-head">
        <span>Exemplo <b data-guest-panel-level>· Nível ${_number(state.level, 1)}</b></span>
        <div role="group" aria-label="Seções do painel">
          <button type="button" data-guest-panel-tab="skills" aria-controls="nqGuestSkills">${_svg('skills')}Competências</button>
          <button type="button" data-guest-panel-tab="achievements" aria-controls="nqGuestAwards">${_svg('achievements')}Conquistas</button>
        </div>
        <button type="button" data-guest-panel-close aria-label="Voltar à demonstração">${_svg('back')}Voltar</button>
      </header>
      <div class="nqgp-body">
        <div id="nqGuestSkills" data-guest-pane="skills">
          ${window.NQDashboardSkills.render(skills, 'hidroeletrolitico_acidobase')}
        </div>
        <section id="nqGuestAwards" data-guest-pane="achievements" aria-label="Conquistas de exemplo">
          ${_guestTrophies(awards)}
        </section>
      </div>`;
    // Remover as saídas para estudo antes de inserir o atlas no documento.
    dialog.querySelectorAll('.nqs-detail-study, [data-action]').forEach(element => element.remove());
    _showGuestTrophy(dialog, awards[0]);
    _showGuestTab(dialog, tab);
    dialog.querySelector('[aria-pressed="true"][data-guest-panel-tab]').autofocus = true;
    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.addEventListener('cancel', event => { event.preventDefault(); _closeGuestPanel(); });
    dialog.addEventListener('close', () => { if (_guestDialog === dialog) _closeGuestPanel(); });
    dialog.addEventListener('click', event => {
      event.stopPropagation();
      if (window.NQGuestJourney?.active !== true || !window.isProgressSandbox?.() ||
          event.target.closest('[data-guest-panel-close]')) return _closeGuestPanel();
      const button = event.target.closest('button');
      if (button?.dataset.guestPanelTab) _showGuestTab(dialog, button.dataset.guestPanelTab);
      if (button?.hasAttribute('data-nqs-card') && event.detail) {
        dialog.querySelector('[data-nqs-detail]:not([hidden])')?.scrollIntoView({ block: 'nearest' });
      }
      if (button?.dataset.guestAchievement) {
        _showGuestTrophy(dialog, awards.find(({ item }) => item.id === button.dataset.guestAchievement));
        // Ao tocar numa conquista no fim da grade, revele o seu detalhe.
        // Quem usa o teclado mantém o foco e recebe a descrição via aria-live.
        if (event.detail) dialog.querySelector('.nqgp-body').scrollTop = 0;
      }
    });
    document.body.appendChild(dialog);
    _guestDialog = dialog;
    dialog._nqsSkillsCleanup = window.NQDashboardSkills.mount(dialog);
    dialog.showModal();
    return true;
  }

  window.NQGuestPanel = Object.freeze({ open: _openGuestPanel, close: _closeGuestPanel });

  async function openDashboard(options) {
    if (window.NQGuestJourney?.active === true) return _openGuestPanel(options?.tab === 'achievements' ? 'achievements' : 'skills');
    const directed = options?.tab === 'mapa';
    const requestedTab = directed || visibleTabs().some(tab => tab.id === options?.tab) ? options.tab : 'overview';
    _injectStyles();
    if (typeof window.playSound === 'function') window.playSound('click');
    const previous = document.getElementById('nqDashboard');
    if (previous) {
      if (options && options.tab) _switchTab(requestedTab, true);
      previous.querySelector('[role="tab"][aria-selected="true"], [data-action="closeDashboard"]')?.focus({ preventScroll: true });
      return;
    }
    const binding = window.NQPilot?.captureBinding();
    _dashboardBinding = binding || null;
    _lastFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Captura a origem antes de tornar a página de fundo inerte.
    const visible = id => {
      const element = document.getElementById(id);
      return element && element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden';
    };
    _returnLabel = directStudy() ? 'Voltar ao estudo' : visible('welcomeScreen') ? 'Voltar ao Átrio'
      : visible('question') ? 'Voltar à questão' : 'Voltar ao jogo';
    document.querySelectorAll('.profile-popup.open').forEach(popup => popup.classList.remove('open'));
    _activeTab = requestedTab;
    _rankingLoaded = false;
    _libraryCache = null;

    const root = document.createElement('section');
    root.id = 'nqDashboard';
    root.className = 'nq-command-center';
    root.dataset.nqUi = 'lumen';
    root.dataset.dashboardState = 'loading';
    root.dataset.progressDomain = window.NQPilot?.active ? 'pilot' : 'normal';
    root.dataset.libraryReader = _libraryReaderIdentity();
    if (_libraryReadingContext?.owner !== root.dataset.libraryReader) _libraryReadingContext = null;
    root.setAttribute('aria-label', directed ? 'Estudo direcionado' : 'Painel do aprendizado');
    root.innerHTML = _loadingMarkup();
    document.body.appendChild(root);
    root.addEventListener('keydown', _handleDashboardKeydown);
    _lockBackground(root);
    root.querySelector('[data-action="closeDashboard"]')?.focus({ preventScroll: true });

    const study = directStudy();
    const current = () => root.isConnected && _dashboardBindingCurrent(binding)
      && (!study || root.dataset.libraryReader === _libraryReaderIdentity());
    const abandonStale = () => { if (root.isConnected) closeDashboard({ restoreFocus: false }); };

    let topicsLoadError = false;
    let dadosGrimorioCarregados = directed || study;
    try {
      // Só estudo carrega a Biblioteca na própria aba, sem bloquear as outras.
      const load = typeof window._loadTopicIndex === 'function' ? window._loadTopicIndex : window._loadTopics;
      const library = directed || study ? Promise.resolve() : Promise.resolve().then(() => window.carregarDadosGrimorio?.())
        .then(() => { dadosGrimorioCarregados = true; });
      const topicsReady = Promise.resolve().then(() => {
        if (current() && typeof load === 'function') return study ? load({ indexOnly: true }) : load();
      }).catch(() => {
        topicsLoadError = true;
        if (current()) console.error('[NQ] Falha ao atualizar questões para o Dashboard');
      });
      await Promise.all([library, topicsReady]);
      if (!current()) { abandonStale(); return; }
      _dashboardData = _collectData(topicsLoadError);
      root.innerHTML = _readyMarkup(_dashboardData, requestedTab === 'skills' ? options?.skillId : undefined);
      root.dataset.dashboardState = 'ready';
      _wireDashboard(root);
      if (!directed) root._nqsSkillsCleanup = window.NQDashboardSkills.mount(root);
      const tabReady = _switchTab(_activeTab, false);
      window.requestAnimationFrame(() => {
        // O campo de busca já pode estar em uso quando o primeiro quadro chega.
        if (!current() || root.contains(document.activeElement)) return;
        const firstTab = root.querySelector('#nqdDirectedTitle') || root.querySelector('[role="tab"][aria-selected="true"]');
        if (firstTab) firstTab.focus({ preventScroll: true });
      });
      return tabReady;
    } catch (error) {
      if (!current()) { abandonStale(); return; }
      console.error('[NQ] Falha ao montar o Dashboard', error);
      if (!root.isConnected) return;
      root.innerHTML = _errorMarkup(!dadosGrimorioCarregados);
      root.dataset.dashboardState = 'error';
      root.querySelector('[data-action="_dashRetryLoad"]')?.focus({ preventScroll: true });
    }
  }

  function _dashRetryLoad() {
    const returnFocus = _lastFocusedElement;
    const tab = _activeTab;
    closeDashboard({ restoreFocus: false });
    const tentativa = openDashboard({ tab });
    _lastFocusedElement = returnFocus;
    return tentativa;
  }
  window._dashRetryLoad = _dashRetryLoad;

  function closeDashboard(options) {
    const binding = _dashboardBinding || window.NQPilot?.captureBinding();
    window.closeAchievementArtwork?.({ restoreFocus: false });
    window.prepareAchievementCollectionLayout?.(null);
    const root = document.getElementById('nqDashboard');
    if (!root) return;
    _rememberLibraryReading(root);
    root._finishStudyLoad?.();
    const restoreFocus = !(options && options.restoreFocus === false);
    root.removeEventListener('keydown', _handleDashboardKeydown);
    if (root._nqdResizeListener) window.removeEventListener('resize', root._nqdResizeListener);
    root._nqsSkillsCleanup?.();
    _rankingRequestId += 1;
    if (_tabMediaQuery && root._nqdOrientationListener) {
      _tabMediaQuery.removeEventListener?.('change', root._nqdOrientationListener);
    }
    window.clearTimeout(root._nqdQueryTimer);
    root._nqdLibraryQueryMedia?.removeEventListener?.('change', root._nqdLibraryQueryListener);
    _tabMediaQuery = null;
    const suggestion = root.querySelector('.bib-suggest-section');
    if (suggestion && _librarySuggestionHome) _librarySuggestionHome.appendChild(suggestion);
    _librarySuggestionHome = null;
    root.remove();
    _dashboardBinding = null;
    _dashboardData = null;
    _libraryCache = null;
    _unlockBackground();
    const focusTarget = restoreFocus && _lastFocusedElement && _lastFocusedElement.isConnected
      && _lastFocusedElement.getClientRects().length
      && !_lastFocusedElement.closest('[hidden], [inert]')
      ? _lastFocusedElement
      : restoreFocus ? [...document.querySelectorAll('[data-action="openDashboard"]')].find(element => element.getClientRects().length && !element.closest('[hidden], [inert]')) : null;
    _lastFocusedElement = null;
    if (focusTarget) {
      window.requestAnimationFrame(() => { if (_dashboardBindingCurrent(binding)) focusTarget.focus({ preventScroll: true }); });
    }
  }

  function _clickAfterClose(selector) {
    const binding = window.NQPilot?.captureBinding();
    const target = document.querySelector(selector);
    closeDashboard({ restoreFocus: false });
    window.requestAnimationFrame(() => {
      if (window.NQPilot && !window.NQPilot.matchesBinding(binding)) return;
      if (target && target.isConnected) target.click();
      else if (typeof _toast === 'function') _toast('Esta ação não está disponível agora.', 'info');
    });
  }

  function _dashResumeJourney() {
    const mainApp = document.getElementById('mainApp');
    const welcome = document.getElementById('welcomeScreen');
    const gameAlreadyVisible = mainApp
      && !mainApp.classList.contains('hidden')
      && (!welcome || welcome.classList.contains('hidden'));
    if (gameAlreadyVisible) {
      closeDashboard();
      return;
    }
    _clickAfterClose('#welcomeContinueBtn');
  }

  function _dashStartJourney() {
    _clickAfterClose('[data-action="startNewFromWelcome"]');
  }

  function _selectStudyCategories(categories) {
    const selected = window._studySelectedAxes;
    const axes = typeof NEFRO_AXES !== 'undefined' && Array.isArray(NEFRO_AXES) ? NEFRO_AXES : [];
    if (!(selected instanceof Set)) return false;
    selected.clear();
    const categorySet = new Set(categories || []);
    axes.forEach(axis => {
      if (!categorySet.size || categorySet.has(axis.cat)) selected.add(axis.id);
    });
    return selected.size > 0;
  }

  function _focusStudyMode() {
    const binding = window.NQPilot?.captureBinding();
    const surface = document.getElementById('studyModePage');
    window.requestAnimationFrame(() => {
      if (!surface?.isConnected || !_dashboardBindingCurrent(binding)) return;
      surface.querySelector('[data-action="exitStudyMode"], button')?.focus({ preventScroll: true });
    });
  }

  async function _ensureTopics() {
    const root = document.getElementById('nqDashboard');
    const tabEpoch = root?._studyTabEpoch;
    const binding = _dashboardBinding || window.NQPilot?.captureBinding();
    const current = () => root?.isConnected && root === document.getElementById('nqDashboard')
      && root._studyTabEpoch === tabEpoch && _dashboardBindingCurrent(binding);
    const catalogPending = () => !window.questionRevisionCatalog &&
      (typeof window.NQQuestionRevisions?.createCatalogAsync === 'function' ||
        (window.NQ_REQUIRES_QUESTION_REVISIONS === true && typeof window.NQQuestionRevisions?.createCatalog !== 'function')) &&
      typeof window._loadTopics === 'function';
    if (!current()) return false;
    if (typeof topics !== 'undefined' && Array.isArray(topics) && topics.length && !catalogPending()) return true;
    if (typeof window._loadTopics !== 'function') return false;
    try {
      await window._loadTopics();
      return current() && typeof topics !== 'undefined' && Array.isArray(topics) && topics.length > 0 && !catalogPending();
    } catch (error) {
      if (current() && typeof _toast === 'function') _toast('Não foi possível carregar as questões.', 'error');
      return false;
    }
  }

  function _closeDashboardForStudy() {
    const tab = _activeTab;
    if (document.getElementById('nqDashboard')) window.setStudyReturnDashboard?.(tab);
    closeDashboard({ restoreFocus: false });
  }

  function _refreshStudyRecommendation(root) {
    const pane = root.querySelector('#nqdPane-overview');
    const data = _dashboardData;
    if (!pane || !data) return;
    data.studyState = _readStudyState();
    data.actions = _buildActions(data);
    const list = pane.querySelector('.nqd-next-actions-list');
    list.innerHTML = _actionsMarkup(data.actions);
    // Uma revisão promovida a próximo passo não deve aparecer também na agenda.
    if (data.actions.some(action => action.kind === 'review')) {
      pane.querySelector('.nqd-memory-section [data-action="_dashStartSRStudy"]')?.remove();
    }
    const copy = list.querySelector('.nqd-next-action-copy');
    if (data.studyState) copy.querySelector('p')?.remove();
    const notice = document.createElement('p');
    notice.setAttribute('role', 'status');
    copy.append(notice);
    notice.textContent = 'A sessão mudou. Confira onde continuar.';
    list.querySelector('button')?.focus({ preventScroll: true });
  }

  // O catálogo é compartilhado. A decisão de abrir uma sessão pertence a
  // apenas um clique, uma aba e um perfil, inclusive após o último await.
  async function _withStudyIntent(start, { resume = false, review = false } = {}) {
    const root = document.getElementById('nqDashboard');
    if (!root || root._finishStudyLoad) return;
    const binding = _dashboardBinding || window.NQPilot?.captureBinding();
    const preview = resume && _dashboardData?.studyState;
    const button = review ? root.querySelector('[data-action="_dashStartSRStudy"]') : null;
    const label = button?.querySelector('span, strong');
    const original = label?.textContent;
    const finish = () => {
      if (root._finishStudyLoad !== finish) return;
      delete root._finishStudyLoad;
      if (label) label.textContent = original;
      button?.removeAttribute('aria-busy');
      button?.removeAttribute('aria-disabled');
    };
    const current = () => {
      if (root._finishStudyLoad !== finish || !root.isConnected ||
          root !== document.getElementById('nqDashboard') || !_dashboardBindingCurrent(binding) ||
          root.dataset.libraryReader !== _libraryReaderIdentity()) return false;
      if (!resume) return true;
      if (_activeTab !== 'overview' || !preview) return false;
      if (preview.current()) return true;
      _refreshStudyRecommendation(root);
      return false;
    };
    root._finishStudyLoad = finish;
    button?.setAttribute('aria-disabled', 'true');
    button?.setAttribute('aria-busy', 'true');
    if (label) label.textContent = 'Preparando revisão…';
    try {
      if (!current()) return;
      const ready = await _ensureTopics();
      if (current() && ready) await start();
    } finally {
      finish();
    }
  }

  function _dashGoAxisWeakness() {
    const weakness = _eligibleAxisWeakness(_readAxisStats(_readDetailedStats()));
    if (!weakness) {
      if (typeof _toast === 'function') _toast('Ainda não há amostra suficiente para indicar um tema de treino.', 'info');
      return;
    }
    return _dashTrainCategories(weakness.cat);
  }

  const _dashGoWeakness = _dashGoAxisWeakness;

  function _dashTrainCategories(category) {
    return _withStudyIntent(() => {
      if (!_selectStudyCategories([category])) {
        if (typeof _toast === 'function') _toast('O seletor de temas não está disponível agora.', 'error');
        return;
      }
      if (typeof window.startStudyMode !== 'function') {
        if (typeof _toast === 'function') _toast('O modo de estudo não está disponível.', 'error');
        return;
      }
      _closeDashboardForStudy();
      window.startStudyMode();
      _focusStudyMode();
    });
  }

  function _dashExploreSkills() {
    return _withStudyIntent(() => {
      if (typeof window.showAxesSelector !== 'function') {
        if (typeof _toast === 'function') _toast('O seletor de temas não está disponível.', 'error');
        return;
      }
      const binding = _dashboardBinding;
      _closeDashboardForStudy();
      window.showAxesSelector();
      const selector = document.querySelector('.study-mode-popup');
      window.requestAnimationFrame(() => {
        if (!selector?.isConnected || !_dashboardBindingCurrent(binding)) return;
        selector.querySelector('button, [tabindex]:not([tabindex="-1"])')?.focus({ preventScroll: true });
      });
    });
  }

  function _dashContinueStudy() {
    return _withStudyIntent(() => {
      if (typeof window.resumeSavedStudyMode === 'function' && window.resumeSavedStudyMode()) {
        _closeDashboardForStudy();
        _focusStudyMode();
        return;
      }
      if (typeof _toast === 'function') _toast('A sessão salva não pôde ser restaurada.', 'error');
    }, { resume: true });
  }

  function _dashStartSRStudy() {
    if (typeof window.startScheduledSRStudyMode !== 'function') {
      if (typeof _toast === 'function') _toast('A revisão espaçada não está disponível.', 'error');
      return;
    }
    return _withStudyIntent(() => window.startScheduledSRStudyMode(), { review: true });
  }

  async function _dashCopyTitle(button) {
    const title = button?.dataset.copyTitle;
    if (!title || button.disabled || button.getAttribute('aria-disabled') === 'true') return;
    const panel = button.closest('#nqdPane-library');
    const binding = _dashboardBinding;
    const authEpoch = typeof _authSessionEpoch === 'number' ? _authSessionEpoch : null;
    const panelCurrent = () => panel?.isConnected && _dashboardBindingCurrent(binding) &&
      (authEpoch === null || authEpoch === _authSessionEpoch);
    const current = () => panelCurrent() && panel.contains(button);
    if (!current() || !button.getClientRects().length) return;

    window.clearTimeout(_libraryCopyResetTimers.get(button));
    _libraryCopyResetTimers.delete(button);
    const status = panel.querySelector('[data-library-copy-status]');
    const notice = Symbol();
    _libraryCopyNotices.set(panel, notice);
    button.setAttribute('aria-disabled', 'true');
    button.setAttribute('aria-busy', 'true');
    button.textContent = 'Copiando…';
    if (status) status.textContent = 'Copiando título.';

    let copied = false;
    try {
      await navigator.clipboard.writeText(title);
      copied = true;
    } catch (_) { /* Keep the same control available for a retry. */ }
    if (!panelCurrent()) return;

    const attached = panel.contains(button);
    if (attached) {
      button.removeAttribute('aria-disabled');
      button.removeAttribute('aria-busy');
      button.textContent = copied ? 'Copiado' : 'Tentar copiar';
    }
    if (_libraryCopyNotices.get(panel) === notice) {
      _libraryCopyNotices.delete(panel);
      const visible = attached && button.getClientRects().length;
      const message = copied ? 'Título copiado.' : 'Não foi possível copiar o título. Tente novamente.';
      if (status) status.textContent = visible ? message : '';
      if (visible && typeof _toast === 'function') _toast(message, copied ? 'success' : 'error');
    }
    if (attached && copied) {
      _libraryCopyResetTimers.set(button, window.setTimeout(() => {
        _libraryCopyResetTimers.delete(button);
        if (current()) button.textContent = 'Copiar título';
      }, 2500));
    }
  }

  function _dashToggleArticle(element) {
    const key = element?.dataset?.libraryReadKey;
    const item = key && _libraryItem(key);
    if (_libraryReadBlocked(item) || typeof _showResumoModal !== 'function') return;
    _showResumoModal({
      label: item.displayTitle || item.title, originalTitle: item.originalTitle,
      autores: item.authors || item.bibliographicAuthors, jornal: item.source, ano: item.year,
      resumo: item.summary, conclusao: item.conclusion, notes: item.notes, previousEdition: item.previousEdition,
      curiosidade: item.curiosity, impacto: item.impact,
      badge: item.badge, tipo: item.type, rarity: directStudy() ? '' : item.rarity, badgeColor: item.badgeColor,
    }, element);
  }

  function _dashToggleFavorite(element) {
    if (!window.NQLibraryCatalog) return;
    const key = element && element.dataset ? element.dataset.libraryKey : '';
    const model = key && _libraryItem(key);
    if (!model) return;
    const saved = new Set(_readArray('nq-bib-favorites'));
    const favorites = window.NQLibraryCatalog.togglePublicationFavorite(model, saved, _libraryArticleData());
    if (!favorites) return;
    try { localStorage.setItem('nq-bib-favorites', JSON.stringify([...favorites])); } catch (error) { return; }
    const isFavorite = favorites.has(model.key);
    const article = element.closest('[data-library-entry]');
    const focusWasInside = !!(article && article.contains(document.activeElement));
    const removedLockedFavorite = !model.unlocked && !isFavorite;
    element.classList.toggle('is-active', isFavorite);
    element.setAttribute('aria-pressed', String(isFavorite));
    element.disabled = removedLockedFavorite;
    if (removedLockedFavorite) element.setAttribute('aria-disabled', 'true');
    else element.removeAttribute('aria-disabled');
    element.setAttribute('aria-label', removedLockedFavorite ? 'Favorito removido; conteúdo bloqueado' : isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos');
    const label = element.querySelector('span');
    if (label) label.textContent = removedLockedFavorite ? 'Favorito removido' : isFavorite ? '★ Salvo' : '☆ Salvar';
    if (article) article.dataset.libraryFavorite = String(isFavorite);
    if (_libraryCache) {
      _libraryCache.favorites = favorites;
      const item = _libraryItem(key);
      if (item) item.favorite = isFavorite;
    }
    const pane = document.querySelector('#nqdPane-library');
    if (pane) {
      _applyLibraryView(pane);
      if (focusWasInside && (removedLockedFavorite || (article && article.hidden))) {
        pane.querySelector('[data-library-collection][aria-selected="true"]')?.focus({ preventScroll: true });
      } else if (focusWasInside) {
        element.focus({ preventScroll: true });
      }
    }
  }

  function _rankingAvatar(row, nivel) {
    return _rankingPortrait(row, nivel);
  }

  function _renderLbRows(wrap, data) {
    const authId = window.authUser && window.authUser.id;
    wrap.replaceChildren(_rankingPodium(data, false));

    const table = document.createElement('table');
    table.className = 'nqd-ranking-table';
    const caption = document.createElement('caption');
    caption.className = 'nqd-sr-only';
    caption.textContent = 'Ranking por recorde de partida';
    table.appendChild(caption);
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    ['#', 'Jogador', 'Pontos', 'Nível'].forEach(label => {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = label;
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);
    const tbody = document.createElement('tbody');
    data.forEach((row, index) => {
      const originalRank = index + 1;
      const tr = document.createElement('tr');
      tr.dataset.rank = String(originalRank);
      const isCurrentUser = !!(authId && row.user_id === authId);
      if (isCurrentUser) {
        tr.className = 'is-user';
        tr.setAttribute('aria-current', 'true');
      }
      const rank = document.createElement('td');
      rank.textContent = String(originalRank);
      const player = document.createElement('td');
      const playerCopy = document.createElement('span');
      playerCopy.className = 'nqd-ranking-player';
      const playerName = document.createElement('strong');
      playerName.textContent = row.player_name || 'Anônimo';
      playerCopy.appendChild(playerName);
      if (row.character_name) {
        const character = document.createElement('small');
        character.textContent = row.character_name;
        playerCopy.appendChild(character);
      }
      player.append(_rankingAvatar(row, _number(row.level, 1)), playerCopy);
      const score = document.createElement('td');
      score.textContent = _formatNumber(row.score);
      const level = document.createElement('td');
      level.textContent = String(_number(row.level, 1));
      [rank, player, score, level].forEach(cell => tr.appendChild(cell));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
  }

  async function _loadRanking(force) {
    const wrap = document.getElementById('nqDashLbWrap');
    if (!wrap) return;
    const requestId = ++_rankingRequestId;
    wrap.innerHTML = '<div class="nqd-ranking-skeleton" role="status" aria-label="Carregando ranking"><span></span><span></span><span></span></div>';
    try {
      if (typeof boardFetch !== 'function') throw new Error('Ranking indisponível');
      const rows = await boardFetch(!!force);
      if (requestId !== _rankingRequestId || !wrap.isConnected) return;
      _rankingLoaded = true;
      if (Array.isArray(rows) && rows.length) _renderLbRows(wrap, rows.slice(0, 50));
      else wrap.innerHTML = '<div class="nqd-ranking-state"><strong>Nenhum registro disponível.</strong></div>';
    } catch (error) {
      if (requestId !== _rankingRequestId || !wrap.isConnected) return;
      _rankingLoaded = false;
      wrap.innerHTML = '<div class="nqd-ranking-state is-error"><strong>Não foi possível carregar o ranking.</strong><span>Verifique sua conexão e tente atualizar.</span></div>';
    }
  }

  function _dashRefreshRanking() {
    _loadRanking(true);
  }

  function getUserTitle(totalCorrect) {
    if (totalCorrect >= 1500) return 'Grão-Mestre da Uremia 👑';
    if (totalCorrect >= 800) return 'Conselheiro Renal 🫁';
    if (totalCorrect >= 400) return 'Patrono dos Glomérulos 🧪';
    if (totalCorrect >= 150) return 'Erudito do Equilíbrio 📚';
    if (totalCorrect >= 50) return 'Escriba dos Rins ✍️';
    if (totalCorrect >= 15) return 'Nefro-Iniciado 🛡️';
    return 'Aspirante da Guilda 🧭';
  }

  window.openDashboard = openDashboard;
  window.closeDashboard = closeDashboard;
  window._dashRefreshRanking = _dashRefreshRanking;
  window._dashGoWeakness = _dashGoWeakness;
  window._dashGoAxisWeakness = _dashGoAxisWeakness;
  window._dashStartSRStudy = _dashStartSRStudy;
  window._dashToggleArticle = _dashToggleArticle;
  window._dashCopyTitle = _dashCopyTitle;
  window.openDirectedStudy = openDirectedStudy;
  window._dashResumeJourney = _dashResumeJourney;
  window._dashStartJourney = _dashStartJourney;
  window._dashTrainCategories = _dashTrainCategories;
  window._dashFocusMapSearch = _dashFocusMapSearch;
  window._dashClearMapSearch = _dashClearMapSearch;
  window._dashExploreSkills = _dashExploreSkills;
  window._dashContinueStudy = _dashContinueStudy;
  window._dashPreviewForm = _dashPreviewForm;
  window._dashToggleFavorite = _dashToggleFavorite;
  window.getUserTitle = getUserTitle;
  window._resetDashboardContext = () => {
    _closeGuestPanel();
    closeDashboard({ restoreFocus: false });
    _dashboardBinding = null;
    _dashboardData = null;
    _libraryCache = null;
    _libraryReadingContext = null;
    _rankingLoaded = false;
  };
  window.NQPilot?.onContextChange(window._resetDashboardContext);
})();
