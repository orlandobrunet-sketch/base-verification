// A Jornada guiada usa o motor de perguntas e a Forja em memória.
// A conta nunca recebe a fila, o ouro, os troféus ou o gráfico de exemplo.
(() => {
  'use strict';
  const id = name => document.getElementById(name);
  const start = id('guestDemoStart'), welcome = id('welcomeScreen'), app = id('mainApp');
  if (!start || !welcome || !app) return;
  const classic = welcome.querySelector('[data-action="startNewFromWelcome"]');
  if (!classic) return;
  const classicLabel = classic.textContent;
  const count = GUEST_FREE_LIMIT;
  let visit = null, loading = null;
  const eligible = () => _guestMode && !authUser && !isCharacterPilot() && !isProgressSandbox() &&
    !state.gameStarted && !window.NQExperience?.study && welcome.dataset.journeyState !== 'saved' &&
    !welcome.classList.contains('hidden') && !welcome.inert;
  function refresh() {
    const available = eligible();
    start.hidden = !available;
    const label = available ? 'Escolher meu guardião' : classicLabel;
    if (classic.textContent !== label) classic.textContent = label;
    const hint = id('welcomeFirstStep');
    if (hint && !hint.hidden) {
      hint.dataset.original ??= hint.textContent;
      const help = available ? 'Na visita guiada, você pode experimentar sem alterar seu histórico.' : hint.dataset.original;
      if (hint.textContent !== help) hint.textContent = help;
    }
  }

  function unlockControls() {
    for (const { button, disabled, label, title } of visit.locks) {
      button.disabled = disabled;
      if (label === null) button.removeAttribute('aria-label');
      else button.setAttribute('aria-label', label);
      if (title === null) button.removeAttribute('title');
      else button.title = title;
    }
  }
  function retire() {
    if (!visit) return;
    window.NQGuestPanel?.close();
    visit.guide?.remove();
    const dock = id('dockNextBtn');
    if (dock) {
      dock.dataset.tip = 'Próxima Pergunta';
      dock.querySelector('.dock-label').textContent = 'Próxima';
    }
    id('guestDemoEnd')?.remove();
    id('guestGesture')?.remove();
    unlockControls();
    visit = null;
    delete document.body.dataset.guide;
  }
  function leave(signup = false) {
    if (!visit) return;
    _stopLocalJourney(); // encerra pendências, limpa o estado em memória e chama retire
    goToWelcomeFromGame();
    refresh();
    if (signup && _guestMode && !authUser) {
      openAuthModal();
      switchAuthTab('cadastrar');
    } else if (!start.hidden) start.focus();
  }
  function playable() {
    return !!visit && _guestMode && !authUser && _matchesJourneyBinding(visit.binding) &&
      _progressSandboxMode === 'guest' && !app.classList.contains('hidden') && !app.inert &&
      !document.querySelector('dialog[open], #forjaPage, .nqreader-overlay, #equipComparePopup, .modal.show');
  }

  // Rodízio por tema, sem mudar o banco original ou ler o histórico de acertos.
  function sample() {
    const groups = new Map(), seen = new Set();
    for (const q of shuffle(questionBank.slice())) {
      if (!q.id || seen.has(String(q.id))) continue;
      seen.add(String(q.id));
      if (!groups.has(q.c)) groups.set(q.c, []);
      groups.get(q.c).push(q);
    }
    const queue = [];
    for (const list of groups.values()) list.sort((a,b) => (b._d === 'easy') - (a._d === 'easy'));
    while (queue.length < count && groups.size) {
      for (const [key, list] of groups) {
        queue.push(list.shift());
        if (!list.length) groups.delete(key);
        if (queue.length === count) break;
      }
    }
    if (queue.length !== count) throw new Error('Amostra incompleta');
    return queue;
  }

  function buildGuide() {
    const guide = document.createElement('section');
    guide.id = 'guestGuide';
    guide.setAttribute('aria-label', 'Guia da Jornada');
    guide.innerHTML = `
      <div class="nqg-row">
        <strong>Jornada guiada</strong>
        <button type="button" id="guestGuideToggle" aria-controls="guestGuideBody" aria-expanded="true">Ocultar dicas</button>
        <button type="button" id="guestDemoExit">Sair</button>
      </div>
      <div id="guestGuideBody" aria-live="polite">
        <p id="guestGuideStep"></p>
        <button type="button" id="guestGuideForge" aria-controls="forjaPage">Abrir a Forja <span aria-hidden="true">→</span></button>
        <button type="button" id="guestGuidePanel" aria-haspopup="dialog" hidden>Ver Painel <span aria-hidden="true">→</span></button>
      </div>`;
    app.querySelector('.qbox').before(guide);
    id('guestDemoExit').onclick = () => leave();
    id('guestGuideForge').onclick = () => {
      if (playable()) showForjaModal();
    };
    id('guestGuidePanel').onclick = () => {
      if (playable()) window.NQGuestPanel.open('skills');
    };
    id('guestGuideToggle').onclick = () => {
      visit.show = !visit.show;
      updateGuide();
    };
    return guide;
  }

  function updateGuide() {
    const { show, forged } = visit;
    const first = state.idx === 1 && !state.answered;
    const step = first ? (forged ? 'question' : 'forge') :
      (state.idx === 1 || state.idx === 2 && !state.answered ? 'panel' : 'practice');
    const toggle = id('guestGuideToggle');
    id('guestGuideBody').hidden = !show;
    toggle.textContent = show ? 'Ocultar dicas' : 'Ver dicas';
    toggle.setAttribute('aria-expanded', String(show));
    const panel = id('guestGuidePanel'), forgeButton = id('guestGuideForge');
    forgeButton.hidden = step !== 'forge';
    panel.hidden = step !== 'panel';
    document.body.dataset.guide = show ? step : 'off';
    id('guestGuideStep').textContent = ({
      forge: 'Você tem 1.000 de ouro. Experimente forjar um item ou responda à primeira questão.',
      question: 'Agora escolha uma resposta. Cada acerto rende pontos, experiência e ouro.',
      panel: 'Abra o Painel para ver seu nível, explorar as competências e conhecer as conquistas.',
      practice: 'Confira a explicação antes de avançar. Sua última vida está protegida nesta visita.'
    })[step];
    const gesture = id('guestGesture');
    if (gesture) gesture.hidden = !show;
  }

  function question() {
    id('guestGesture')?.remove();
    id('journeyQuestionPosition').textContent = 'Questão ' + state.idx + ' de ' + count;
    visit.guide.querySelector('strong').textContent = 'Guia · ' + state.idx + '/' + count;
    if (state.idx === 3) visit.show = false;
    updateGuide();
  }

  function answered() {
    if (state.idx === count) {
      ui.nextBtn.textContent = 'Ver resultado';
      const dock = id('dockNextBtn');
      if (dock) {
        dock.dataset.tip = 'Ver resultado';
        dock.querySelector('.dock-label').textContent = 'Resultado';
      }
      visit.show = false;
    } else if (state.idx === 1 || state.idx === 2) {
      const tip = document.createElement('div');
      tip.id = 'guestGesture';
      tip.innerHTML = `<span class="nqg-gestures">
          <span><b aria-hidden="true">←</b> Deslize à esquerda para avançar.</span>
          <span><b aria-hidden="true">→</b> À direita, veja o herói e o progresso.</span>
        </span>
        <span>Veja seu nível, suas competências e conquistas no Painel.</span>
        <button type="button" aria-haspopup="dialog">Ver nível no Painel <span aria-hidden="true">→</span></button>`;
      tip.querySelector('button').onclick = () => window.NQGuestPanel.open('skills');
      const verdict = ui.feedback.querySelector('.nql-answer-result');
      if (verdict) verdict.after(tip);
      else ui.feedback.prepend(tip);
    }
    updateGuide();
  }

  function forge() {
    if (!visit || !id('forjaPage')) return;
    if (state.forjaPending || _forja?.ultimo || state.gold < 1000) visit.forged = true;
    updateGuide();
    if (!visit.show) return;
    const box = id('forjaPage').querySelector('.nq-forja-convite');
    if (!box) return;
    box.innerHTML = `
      <h2>${visit.forged ? 'Compare seus atributos' : 'Forje um item por 300 de ouro'}</h2>
      <dl class="nqg-attributes">
        <div><dt>Ataque</dt><dd>Mais pontos por acerto.</dd></div>
        <div><dt>Defesa</dt><dd>Pode evitar a perda de uma vida.</dd></div>
        <div><dt>Conhecimento</dt><dd>Mais experiência para subir de nível.</dd></div>
        <div><dt>Sorte</dt><dd>Mais ouro e chance de itens raros.</dd></div>
      </dl>`;
  }

  function results() {
    if (id('guestDemoEnd')) return;
    const dialog = document.createElement('dialog');
    dialog.id = 'guestDemoEnd';
    dialog.setAttribute('aria-labelledby', 'guestDemoTitle');
    dialog.innerHTML = `
      <img src="assets/achievements/campeao.webp" alt="" width="88" height="88">
      <h2 id="guestDemoTitle">Treino concluído</h2>
      <p><strong>${state.correctTotal} de ${count} acertos</strong> · Nível ${state.level} · ${state.score} pontos</p>
      <p>Esta partida é uma demonstração. Crie uma conta para começar sua própria Jornada e salvar seu progresso.</p>
      <button type="button" id="guestDemoSignup">Criar conta</button>
      <button type="button" id="guestDemoBack">Voltar ao início</button>
      <button type="button" id="guestDemoReview">Rever a explicação</button>`;
    document.body.appendChild(dialog);
    id('guestDemoSignup').onclick = () => leave(true);
    id('guestDemoBack').onclick = () => leave();
    id('guestDemoReview').onclick = () => dialog.close();
    dialog.onclose = () => { dialog.remove(); if (visit) ui.nextBtn.focus(); };
    dialog.showModal();
  }

  function canDraw() {
    if (!playable() || state.current && !state.answered) return false;
    if (state.idx < count) return true;
    results();
    return false;
  }

  async function launch() {
    if (loading || !eligible()) return;
    const binding = _captureJourneyBinding();
    const current = () => loading === binding && _matchesJourneyBinding(binding) &&
      eligible() && !document.querySelector('dialog[open], #authModal.show, #diffSelectorOverlay:not(.hidden), #charSelectModal.show') &&
      (window.NQ_DURABLE_PROGRESS !== true || window._guestProgressState?.() === 'available');
    loading = binding;
    const title = start.querySelector('strong');
    const listeners = new AbortController();
    const cancel = () => {
      listeners.abort();
      if (loading !== binding) return;
      loading = null;
      start.disabled = false;
      title.textContent = 'Jogar com guia';
    };
    const opts = { capture:true, signal:listeners.signal };
    document.addEventListener('click', cancel, opts);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') cancel(); }, opts);
    window.addEventListener('nq-experience-change', cancel, opts);
    window.addEventListener('nq-account-changed', cancel, opts);
    start.disabled = true;
    title.textContent = 'Preparando a jornada…';
    try {
      await _loadTopics();
      if (!current()) return;
      if (_bossCatalogPending()) throw new Error('Catálogo indisponível');
      const queue = sample();
      listeners.abort();
      beginProgressSandbox('guest');
      visit = { binding, show: true, forged: false, locks: [], guide: null };
      visit.guide = buildGuide();
      for (const button of document.querySelectorAll('[data-action="openOraculoFromJourney"]')) {
        visit.locks.push({button, disabled:button.disabled, label:button.getAttribute('aria-label'), title:button.getAttribute('title')});
        button.disabled = true;
        button.title = 'Oráculo bloqueado na demonstração';
        button.setAttribute('aria-label', button.title);
      }
      const equipment = Object.fromEntries(Object.keys(items).map(slot => [slot, {...items[slot][0]}]));
      equipment.weapon = {...items.weapon.find(item => item.rar === 'rare')};
      equipment.armor = {...items.armor.find(item => item.rar === 'rare')};
      Object.assign(state, {
        character: 'nephros', difficulty: 'easy', gold: 1000, equipment, queue, idx: 0, lives: 5, maxLives: 5,
        current: null, answered: false, level: 1, xp: 0, xpToNext: 200, score: 0, streak: 0,
        correctTotal: 0, gameStarted: true, gameOver: false, gameCompleted: false, completedGame: false,
        extraLifeGiven: false, classBenefits: null, journeyAnswerOrdinal: 0, legendaryAbilityUsed: {},
        obtainedItems: [], forjaPending: null, chestsOpened: 0, chestCorrectCount: 0, bonusUses: 0,
        allItemsCollectedNotified: false, bossLog: [], narrativeShown: 0
      });
      ui.journal.replaceChildren();
      dismissWelcome();
      renderHUD();
      updateBadges();
      renderQuestion();
      if (!state.current) throw new Error('Questão indisponível');
      app.focus({preventScroll:true});
      window.scrollTo(0, 0);
    } catch (error) {
      if (loading !== binding) return;
      if (visit) leave();
      console.warn('Falha ao preparar visita', error);
      _toast('Não foi possível abrir a Jornada. Tente novamente.', 'warning', 5000);
    } finally {
      cancel();
    }
  }
  start.addEventListener('click', launch);
  new MutationObserver(refresh).observe(welcome, {attributes:true, attributeFilter:['class','data-journey-state','data-first-access','inert']});
  window.addEventListener('nq-experience-change', refresh);
  window.addEventListener('nq-account-changed', () => {
    if (visit) _stopLocalJourney();
    refresh();
  });
  window.NQGuestJourney = Object.freeze({
    get active() { return !!visit; },
    refresh, retire, leave, playable, canDraw, question, answered, forge
  });
  refresh();
})();
