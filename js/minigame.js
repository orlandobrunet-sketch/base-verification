// NefroQuest — Minigame: Julgamento Rápido
// Plain script — shares global scope with game.js

    // ===== MINIGAME: JULGAMENTO RÁPIDO =====
    // Data loaded from data/rapid-quiz.js

    let _minigameTriggerCount = 0;
    let _shownMinigameIds = new Set(); // anti-repetição na sessão
    const MINIGAME_TRIGGER_AT = [25, 50, 75]; // 3 triggers GARANTIDOS
    const _minigameTimers = new Set();
    const _minigameClosers = new Set();
    const _pendingMinigameInvites = [];
    const _minigamePilotTransfers = new WeakMap();
    let _minigameInviteWatch = null;

    function _minigameCaptureBinding() {
      return {progress: window.NQPilot?.captureBinding(),
        journey: typeof _captureJourneyBinding === 'function' ? _captureJourneyBinding() : null};
    }
    function _minigameBindingCurrent(binding) {
      return !!binding && (!window.NQPilot || window.NQPilot.matchesBinding(binding.progress)) &&
        (!binding.journey || typeof _matchesJourneyBinding !== 'function' || _matchesJourneyBinding(binding.journey));
    }
    function _minigameProgressStorage(binding) {
      if (!_minigameBindingCurrent(binding)) throw new Error('A jornada deste desafio mudou.');
      if (typeof window.nqProgressStorage === 'function') return window.nqProgressStorage(binding.progress);
      if (window.NQPilot?.active) throw new Error('Armazenamento do piloto indisponível.');
      return localStorage;
    }
    function _minigameDelay(binding, callback, delay) {
      const timer = setTimeout(() => {
        _minigameTimers.delete(timer);
        if (_minigameBindingCurrent(binding)) callback();
      }, delay);
      _minigameTimers.add(timer);
      return timer;
    }
    function _stopMinigameInviteWatch() {
      if (!_minigameInviteWatch) return;
      _minigameInviteWatch.disconnect();
      _minigameInviteWatch = null;
      document.removeEventListener('visibilitychange', _flushMinigameInvites);
      document.removeEventListener('focusin', _flushMinigameInvites);
      document.removeEventListener('transitionend', _flushMinigameInvites);
      window.removeEventListener('pageshow', _flushMinigameInvites);
    }
    function _minigameInviteVisible(element) {
      if (!element?.isConnected || element.closest('.hidden,[hidden],[inert]') || !element.getClientRects().length) return false;
      const style = getComputedStyle(element);
      return style.display !== 'none' && style.visibility !== 'hidden';
    }
    function _watchMinigameInvites() {
      if (!_pendingMinigameInvites.length) { _stopMinigameInviteWatch(); return; }
      if (typeof MutationObserver !== 'function') return;
      if (!_minigameInviteWatch) {
        _minigameInviteWatch = new MutationObserver(_flushMinigameInvites);
        document.addEventListener('visibilitychange', _flushMinigameInvites);
        document.addEventListener('focusin', _flushMinigameInvites);
        document.addEventListener('transitionend', _flushMinigameInvites);
        window.addEventListener('pageshow', _flushMinigameInvites);
      }
      _minigameInviteWatch.disconnect();
      // Observe screen visibility and dialog roots, never the question's text subtree.
      _minigameInviteWatch.observe(document.body, { childList: true });
      const roots = new Set([...document.body.children, document.getElementById('mainApp'),
        ...document.querySelectorAll('[aria-modal="true"],dialog,.modal,[data-nq-dialogo]')]);
      for (const root of [...roots]) {
        for (let parent = root?.parentElement; parent && parent !== document.body; parent = parent.parentElement) roots.add(parent);
      }
      for (const root of roots) {
        if (!root) continue;
        _minigameInviteWatch.observe(root, { attributes: true, attributeFilter: ['class', 'style', 'hidden', 'inert'], childList: true });
      }
    }
    function _flushMinigameInvites() {
      for (let i = _pendingMinigameInvites.length - 1; i >= 0; i--) {
        if (!_minigameBindingCurrent(_pendingMinigameInvites[i].binding)) _pendingMinigameInvites.splice(i, 1);
      }
      const pending = _pendingMinigameInvites[0];
      const main = document.getElementById('mainApp');
      if (pending?.ready && !document.hidden && state.gameStarted && !state.gameOver && _minigameInviteVisible(main)) {
        const dialog = [...document.querySelectorAll('[aria-modal="true"],dialog[open]')].some(_minigameInviteVisible);
        const focused = document.activeElement;
        const otherFocus = focused && focused !== document.body && !main.contains(focused) && _minigameInviteVisible(focused);
        if (!dialog && !otherFocus) {
          _pendingMinigameInvites.shift();
          // Remove this model before focusing the popup; focusin may re-enter here.
          showMinigameIntroPopup(pending.atCorrectTotal, pending.triggerIdx, pending.binding);
        }
      }
      _watchMinigameInvites();
    }
    function _queueMinigameInvite(atCorrectTotal, triggerIdx, binding, delay = 1500) {
      const pending = { atCorrectTotal, triggerIdx, binding, ready: false, readyAt: performance.now() + delay };
      _pendingMinigameInvites.push(pending);
      _minigameDelay(binding, () => { pending.ready = true; _flushMinigameInvites(); }, delay);
      _watchMinigameInvites();
    }
    function _capturePendingMinigamePilotResume() {
      const binding = _minigameCaptureBinding();
      const progress = binding.progress;
      if (progress?.domain !== 'pilot' || binding.journey?.owner !== progress.owner ||
          !_minigameBindingCurrent(binding) || !window.NQPilot.writable) return null;
      const token = Object.freeze({});
      const entries = _pendingMinigameInvites.filter(pending => _minigameBindingCurrent(pending.binding))
        .map(pending => Object.freeze({ atCorrectTotal: pending.atCorrectTotal, triggerIdx: pending.triggerIdx, readyAt: pending.readyAt }));
      _minigamePilotTransfers.set(token, Object.freeze({ owner: progress.owner, journeyId: progress.journeyId,
        generation: progress.generation, epoch: binding.journey?.epoch, count: _minigameTriggerCount, entries: Object.freeze(entries) }));
      return token;
    }
    function _restorePendingMinigamePilotResume(token) {
      const saved = _minigamePilotTransfers.get(token);
      _minigamePilotTransfers.delete(token);
      const binding = _minigameCaptureBinding(), progress = binding.progress;
      if (!saved || progress?.domain !== 'pilot' || !window.NQPilot.writable || !_minigameBindingCurrent(binding) ||
          progress.owner !== saved.owner || binding.journey?.owner !== saved.owner ||
          progress.journeyId !== saved.journeyId || progress.generation <= saved.generation ||
          (saved.epoch !== undefined && !(binding.journey?.epoch > saved.epoch))) return false;
      _minigameTriggerCount = saved.count;
      for (const entry of saved.entries) {
        _queueMinigameInvite(entry.atCorrectTotal, entry.triggerIdx, binding, Math.max(0, entry.readyAt - performance.now()));
      }
      return true;
    }
    window._capturePendingMinigamePilotResume = _capturePendingMinigamePilotResume;
    window._restorePendingMinigamePilotResume = _restorePendingMinigamePilotResume;
    function _minigameFocar(alvo, reiniciarRolagem = false) {
      if (!alvo) return;
      alvo.focus({ preventScroll: true });
      if (reiniciarRolagem) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      const caixa = alvo.getBoundingClientRect();
      if (caixa.top < 0 || caixa.bottom > window.innerHeight) {
        alvo.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
      }
    }
    function _retireMinigameContext() {
      _pendingMinigameInvites.length = 0;
      _stopMinigameInviteWatch();
      _minigameTimers.forEach(timer => clearTimeout(timer));
      _minigameTimers.clear();
      [..._minigameClosers].forEach(close => close({restoreFocus:false, restoreOrigin:false}));
      _minigameTriggerCount = 0;
      _shownMinigameIds.clear();
    }
    window._retireMinigameContext = _retireMinigameContext;
    window.NQPilot?.onContextChange(_retireMinigameContext);

    function maybeTriggerMinigame(atCorrectTotal) {
      if (!MINIGAME_TRIGGER_AT.includes(atCorrectTotal)) return;
      if (_minigameTriggerCount >= MINIGAME_TRIGGER_AT.length) return;
      const triggerIdx = MINIGAME_TRIGGER_AT.indexOf(atCorrectTotal);
      _minigameTriggerCount++;
      const binding = _minigameCaptureBinding();
      _queueMinigameInvite(atCorrectTotal, triggerIdx, binding);
    }

    const _minigameIntros = [
      { title:"A Pedra do Julgamento", icon:"⚡", chapter:"Evento Especial · Capítulo V",
        text:"Ao cruzar as Montanhas do SRAA, uma pedra ancestral emerge das névoas, gravada com runas douradas! Dez afirmações sobre nefrologia aguardam seu julgamento. A Pedra recompensa o sábio — e expõe o ignorante.",
        reward:"Ouro, XP e itens raros para o mestre do conhecimento!" },
      { title:"O Tribunal das Verdades Renais", icon:"⚖️", chapter:"Evento Especial · Capítulo X",
        text:"No Vulcão da Rabdomiólise, um tribunal etéreo se materializa! Espíritos dos grandes nefrologistas exigem que você prove ser digno. Dez verdades e mentiras se misturam — apenas o erudito as separa.",
        reward:"Recompensas elevadas aguardam quem vencer o Tribunal!" },
      { title:"O Oráculo do Abismo", icon:"🔮", chapter:"Evento Especial · Capítulo XV",
        text:"No Abismo da Hipercalemia, um oráculo antigo bloqueia seu avanço rumo ao Arqui-Nefromante! 'Prove o domínio da verdade nefrológica,' ecoa entre as paredes. Este é o último teste antes da batalha final.",
        reward:"O Oráculo oferece o maior tesouro para o digno!" }
    ];

    function showMinigameIntroPopup(atCorrectTotal, triggerIdx, binding = _minigameCaptureBinding()) {
      if (!_minigameBindingCurrent(binding)) return;
      document.getElementById('minigameIntroPopup')?.remove();
      const intro = _minigameIntros[triggerIdx] || _minigameIntros[0];
      const symbols = [
  "<path class=\"nqinvite-rune\" pathLength=\"200\" d=\"m43 10-23 31h16l-7 21 23-32H36Z\"/>",
  "<path class=\"nqinvite-rune\" pathLength=\"200\" d=\"M36 11v44m-17 0h34M16 23h40M23 23l-9 17h18Zm26 0-9 17h18Z\"/>",
  "<circle class=\"nqinvite-rune\" pathLength=\"200\" cx=\"36\" cy=\"29\" r=\"20\"/><path class=\"nqinvite-rune\" pathLength=\"200\" d=\"M24 52h24l5 9H19Zm5-21 5-5 5 5-5 5Zm14-16v9m-5-4h10\"/>"
];
      const popup = document.createElement('div');
      popup.className = 'nq-overlay';
      popup.id = 'minigameIntroPopup';
      popup.innerHTML = `<section class="nqinvite-card" role="dialog" aria-modal="true" aria-labelledby="minigameInviteTitle" aria-describedby="minigameInviteStory">
          <div class="nqinvite-reading" role="region" aria-label="Convite e recompensa" tabindex="0">
          <div class="nqinvite-heading">
          <svg class="nqinvite-seal" viewBox="0 0 72 80" aria-hidden="true">
          <path class="nqinvite-border" d="M15 2h42l13 13v50L57 78H15L2 65V15Z"/>
          <g transform="translate(0 4)">${symbols[triggerIdx] || symbols[0]}</g>
          </svg>
          <div>
          <p class="nqinvite-chapter" >${intro.chapter}</p>
          <h2 id="minigameInviteTitle">${intro.title}</h2>
          </div>
          </div>
          <p class="nqinvite-story" id="minigameInviteStory">${intro.text}</p>
          <div class="nqinvite-reward">
          <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 10h16v10H4Zm-1-4h18v4H3Zm9 0v14M12 6C2 6 5-2 12 6Zm0 0c10 0 7-8 0 0Z"/>
          </svg>
          <div>
          <h3>Prêmio disponível</h3>
          <p >${intro.reward}</p>
          </div>
          </div>
          <p class="nqinvite-progress">
          <span>
          <strong >${state.correctTotal}</strong> acertos</span>
          <span>Nível <strong >${state.level}</strong>
          </span>
          </p>
          </div>
          <footer class="nqinvite-footer">
          <button type="button" class="nqinvite-primary" id="acceptMinigameBtn">Aceitar o desafio!</button>
          <button type="button" class="nqinvite-secondary" data-remove-id="minigameIntroPopup">Continuar jornada</button>
          </footer>
          </section>`;
      document.body.appendChild(popup);
      const close = () => { _minigameClosers.delete(close); popup.remove(); };
      _minigameClosers.add(close);
      nqDialogo(popup, { painel: popup.querySelector('.nqinvite-card') });
      popup.querySelector('#acceptMinigameBtn').addEventListener('click', () => {
        if (!_minigameBindingCurrent(binding)) { close(); return; }
        close();
        showRapidQuizMinigame(false, binding);
      });
    }

    // Julgamento Rápido: página própria.
    //
    // Era uma camada fixa sobre o jogo, com defeitos medidos:
    // - o item conquistado (8+ acertos) só era entregue pelo botão "Continuar";
    //   fechar o resultado pelo ✕ ou pelo Escape perdia o item — nem equipado,
    //   nem vendido — e deixava o HUD com o ouro antigo;
    // - a explicação de cada afirmação sumia em 1 segundo, sem tempo de leitura;
    // - a resposta certa, ao errar, era indicada só por um brilho verde.
    // Agora é página (nqPaginaPropria); o cronômetro corre só enquanto a
    // afirmação está sem resposta, a explicação fica até o jogador avançar, a
    // correção diz em texto e concluir — por qualquer caminho — entrega tudo.
    function showRapidQuizMinigame(standalone, binding = _minigameCaptureBinding()) {
      if (!_minigameBindingCurrent(binding)) return;
      if (document.getElementById('rapidQuizPage')) return;
      standalone = !!standalone;
      const POOL_SIZE = 10;
      // Selecionar 10 questões evitando repetição na sessão
      let availableIdx = RAPID_QUIZ_QUESTIONS.map((_,i)=>i).filter(i => !_shownMinigameIds.has(i));
      if (availableIdx.length < POOL_SIZE) {
        _shownMinigameIds.clear();
        availableIdx = RAPID_QUIZ_QUESTIONS.map((_,i)=>i);
      }
      // Fisher-Yates parcial
      for (let i = availableIdx.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [availableIdx[i], availableIdx[j]] = [availableIdx[j], availableIdx[i]];
      }
      const selectedIdx = availableIdx.slice(0, POOL_SIZE);
      selectedIdx.forEach(i => _shownMinigameIds.add(i));
      const pool = selectedIdx.map(i => RAPID_QUIZ_QUESTIONS[i]);

      let currentIdx = 0;
      let correctCount = 0;
      let timerInterval = null;
      let questionDeadline = 0;
      let monotonicDeadline = 0;
      let remainingMs = 0;
      let _answered = false;
      let resultsShown = false;
      let concluir = null; // definido no resultado: entrega o prêmio e fecha
      const TIME_PER_Q = 12;
      const feedbackEffects = new Set();
      const clearFeedbackEffects = () => {
        feedbackEffects.forEach(effect => effect.remove());
        feedbackEffects.clear();
      };

      const { pagina, fechar } = nqPaginaPropria('rapidQuizPage', 'Julgamento Rápido', {
        classe: 'nq-exam nq-julgamento',
        aoTeclar: e => {
          if (!_minigameBindingCurrent(binding)) return;
          if (e.key === 'Escape') { e.preventDefault(); return concluir ? concluir() : sair(); }
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          if (_answered || concluir) {
            if (!concluir && e.key === 'Enter' && e.target === pagina.querySelector('#mgFeedback')) {
              e.preventDefault(); pagina.querySelector('#mgProxima')?.click();
            }
            return;
          }
          const key = (e.key || '').toUpperCase();
          if (['V', '1', 'T', 'C'].includes(key)) { e.preventDefault(); responder(true); }
          else if (['F', '2', 'E'].includes(key)) { e.preventDefault(); responder(false); }
        },
      });
      const sair = (options = {}) => {
        if (timerInterval) clearInterval(timerInterval);
        timerInterval = null;
        clearFeedbackEffects();
        document.removeEventListener('visibilitychange', conferirRetorno);
        window.removeEventListener('pageshow', atualizarRelogio);
        _minigameClosers.delete(sair);
        fechar(options);
      };
      _minigameClosers.add(sair);
      const current = () => pagina.isConnected && _minigameBindingCurrent(binding);
      const desenhar = (html, foco) => {
        if (!current()) return;
        pagina.innerHTML = `<div class="nq-study-content nq-exam-intro">${html}</div>`;
        _minigameFocar(pagina.querySelector(foco), true);
      };

      function tempoRestante() {
        // O relógio civil conta suspensão; o monotônico impede que um ajuste
        // regressivo conceda tempo extra. O menor saldo nunca volta a crescer.
        remainingMs = Math.max(0, Math.min(remainingMs,
          questionDeadline - Date.now(), monotonicDeadline - performance.now()));
        return remainingMs;
      }

      function atualizarRelogio() {
        if (!current()) { sair({restoreFocus:false, restoreOrigin:false}); return; }
        if (_answered) return;
        const restante = tempoRestante();
        const fill = pagina.querySelector('#mgTimerFill');
        if (fill) fill.style.width = (restante / (TIME_PER_Q * 1000) * 100) + '%';
        const relogio = pagina.querySelector('#mgRelogio');
        if (relogio) {
          relogio.textContent = Math.ceil(restante / 1000) + ' s';
          relogio.classList.toggle('nq-exam-urgente', restante <= 3000);
        }
        if (restante <= 0) responder(null);
      }
      function conferirRetorno() { if (!document.hidden) atualizarRelogio(); }
      document.addEventListener('visibilitychange', conferirRetorno);
      window.addEventListener('pageshow', atualizarRelogio);

      function _renderMinigameQuestion() {
        if (!current()) return;
        clearFeedbackEffects();
        if (currentIdx >= pool.length) { showResults(); return; }
        const q = pool[currentIdx];
        questionDeadline = Date.now() + TIME_PER_Q * 1000;
        monotonicDeadline = performance.now() + TIME_PER_Q * 1000;
        remainingMs = TIME_PER_Q * 1000;
        _answered = false;
        if (timerInterval) clearInterval(timerInterval);

        desenhar(`
          <div class="nq-exam-cabecalho">
            <p class="nq-exam-titulo">Julgamento Rápido · Verdadeiro ou falso? ${TIME_PER_Q} s por afirmação</p>
            <p class="nq-exam-relogio" id="mgRelogio" aria-hidden="true">${TIME_PER_Q} s</p>
            <div class="nq-exam-progresso" aria-hidden="true"><div id="mgTimerFill" style="width:100%"></div></div>
          </div>
          <article class="nq-exam-questao">
            <h1 id="mgQuestao" tabindex="-1">Afirmação ${currentIdx + 1} de ${pool.length}</h1>
            <p class="nq-exam-enunciado" id="mgStmt">${escapeHtml(q.q)}</p>
            <div class="nq-exam-opcoes">
              <button type="button" class="nq-exam-opcao" id="mgTrue"><span class="nq-exam-letra" aria-hidden="true">V</span><span>Verdadeiro</span></button>
              <button type="button" class="nq-exam-opcao" id="mgFalse"><span class="nq-exam-letra" aria-hidden="true">F</span><span>Falso</span></button>
            </div>
            <div id="mgFeedback" class="nq-exam-correcao" role="status" aria-live="polite" tabindex="-1" hidden></div>
            <div class="nq-exam-acoes">
              <button type="button" class="btn sec" id="mgSair">${standalone ? 'Sair' : 'Sair do desafio (sem recompensa)'}</button>
            </div>
          </article>`, '#mgQuestao');
        pagina.querySelector('#mgTrue').addEventListener('click', () => responder(true));
        pagina.querySelector('#mgFalse').addEventListener('click', () => responder(false));
        pagina.querySelector('#mgSair').addEventListener('click', sair);

        timerInterval = setInterval(atualizarRelogio, 100);
      }

      function responder(userAns) {
        if (_answered || !current()) return; // previne double-click / double-fire por timer
        // O prazo vale também antes do próximo tick ou ao voltar de uma aba suspensa.
        if (tempoRestante() <= 0) userAns = null;
        const botaoSair = pagina.querySelector('#mgSair');
        const manterFocoNaSaida = userAns === null && document.activeElement === botaoSair;
        _answered = true;
        if (timerInterval) clearInterval(timerInterval);
        timerInterval = null;
        if (userAns === null) {
          pagina.querySelector('#mgTimerFill').style.width = '0%';
          const relogio = pagina.querySelector('#mgRelogio');
          relogio.textContent = '0 s';
          relogio.classList.add('nq-exam-urgente');
        }
        pagina.querySelector('#mgRelogio')?.style.setProperty('animation', 'none');
        const q = pool[currentIdx];
        const isCorrect = userAns === q.ans;

        const trueBtn = document.getElementById('mgTrue');
        const falseBtn = document.getElementById('mgFalse');
        [trueBtn, falseBtn].forEach(b => { if (b) b.disabled = true; });
        const correctBtn = q.ans ? trueBtn : falseBtn;
        const clickedBtn = userAns === null ? null : (userAns ? trueBtn : falseBtn);
        const marcar = (b, classe, texto) => {
          if (!b) return;
          b.classList.add('nq-exam-opcao-' + classe);
          b.lastElementChild.insertAdjacentHTML('beforeend', `<strong class="nq-exam-marca">${texto}</strong>`);
        };
        marcar(correctBtn, 'certa', isCorrect ? 'Sua escolha — correta' : 'Resposta correta');
        if (clickedBtn && !isCorrect) marcar(clickedBtn, 'errada', 'Sua escolha');

        let x, y;
        if (clickedBtn) {
          const rect = clickedBtn.getBoundingClientRect();
          x = window.innerWidth / 2; // com dois botões lado a lado, o texto vazaria da tela
          y = rect.top + rect.height / 2;
        }
        if (typeof nqRecordAnswer === 'function') nqRecordAnswer(q.qid, isCorrect, q.cat, q.q);
        if (isCorrect) correctCount++;
        if (typeof window.showFloatingFeedback === 'function') {
          const effect = window.showFloatingFeedback(isCorrect ? '✓ Correto!' : userAns === null ? '⏱️ Esgotado' : '✗ Incorreto', isCorrect, x, y, 'nq-rapid-feedback');
          if (typeof effect?.remove === 'function') feedbackEffects.add(effect);
        }
        if (typeof window.triggerHapticFeedback === 'function') {
          window.triggerHapticFeedback(isCorrect ? 'correct' : 'wrong');
        }

        const verdade = `A afirmação é ${q.ans ? 'verdadeira' : 'falsa'}.`;
        const veredito = userAns === null ? `Tempo esgotado. ${verdade}` : isCorrect ? `Correto. ${verdade}` : `Incorreto. ${verdade}`;
        const fb = document.getElementById('mgFeedback');
        if (fb) {
          fb.hidden = false;
          fb.classList.add(isCorrect ? 'nq-exam-acertou' : 'nq-exam-errou');
          fb.innerHTML = `<p class="nq-exam-veredito">${veredito}</p><p>${escapeHtml(q.exp || '')}</p>`;
        }
        if (fb && Array.isArray(q.sources)) {
          for (const card of q.sources) {
            const source = window.NQLibraryCatalog?.questionSource?.('', card);
            if (!source || !card.label) continue;
            const link = document.createElement('a');
            link.href = source.href;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = card.label + ' ↗';
            fb.append(link);
          }
        }
        currentIdx++;
        const ultimo = currentIdx >= pool.length;
        botaoSair?.insertAdjacentHTML('beforebegin',
          `<button type="button" class="btn gold" id="mgProxima">${ultimo ? 'Ver resultado' : 'Próxima afirmação'}</button>`);
        const proxima = pagina.querySelector('#mgProxima');
        proxima.addEventListener('click', _renderMinigameQuestion, { once: true });
        _minigameFocar(manterFocoNaSaida ? botaoSair : fb);
      }

      function _getItemReward(score) {
        if (score < 8) return null;
        const slotKeys = ['weapon','armor','relic'];
        const slot = slotKeys[Math.floor(Math.random() * slotKeys.length)];
        const slotPool = items[slot];
        const tiers = score >= 9 ? ['epic','legendary'] : ['rare','epic'];
        const candidates = slotPool.filter(i => tiers.includes(i.rar));
        const item = candidates.length
          ? candidates[Math.floor(Math.random()*candidates.length)]
          : slotPool[Math.floor(Math.random()*slotPool.length)];
        return { slot, item: Object.assign({}, item) };
      }

      function showResults() {
        if (!current() || resultsShown) return;
        resultsShown = true;
        if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
        const total = pool.length;
        const pct = correctCount / total;
        const baseGold = 30 + correctCount * 20;
        const baseXP   = 10 + correctCount * 8;
        const mult = pct >= 0.8 ? 1.5 : 1;
        const goldReward = standalone ? 0 : Math.round(baseGold * mult);
        const xpReward   = standalone ? 0 : Math.round(baseXP * mult);
        const itemReward = standalone ? null : _getItemReward(correctCount);

        if (!standalone) {
          state.gold += goldReward;
          gainXP(xpReward);
        }

        const msg = correctCount >= 9 ? 'Maestria absoluta! Você domina a nefrologia!' :
                    correctCount >= 7 ? 'Excelente! Conhecimento de mestre!' :
                    correctCount >= 5 ? 'Bom! Continue aprimorando.' :
                    correctCount >= 3 ? 'Pratique mais esses tópicos.' :
                    'Revise os conceitos. Você chega lá!';

        let recorde = '';
        if (standalone) {
          const bestKey = 'nefroquest-minigame-best';
          let prev = 0;
          try { prev = parseInt(_minigameProgressStorage(binding).getItem(bestKey) || '0', 10); } catch (e) {}
          if (correctCount > prev) {
            try {
              _minigameProgressStorage(binding).setItem(bestKey, String(correctCount));
              recorde = '<p class="nq-julgamento-destaque">Novo recorde pessoal!</p>';
            } catch (e) {}
          } else if (prev > 0) {
            recorde = `<p>Recorde pessoal: ${prev} de 10.</p>`;
          }
        }
        if (!current()) return;

        const premio = standalone
          ? '<p>Modo livre: sem recompensas de jogo.</p>'
          : `<p class="nq-julgamento-destaque">+${goldReward} de ouro · +${xpReward} XP</p>` +
            (itemReward ? `<div class="nq-exam-correcao nq-exam-acertou">
              <p class="nq-julgamento-destaque">Item conquistado: ${escapeHtml(itemReward.item.n)}</p>
              <p>${escapeHtml(itemReward.item.rar)} · ATK ${itemReward.item.atk} · DEF ${itemReward.item.def} · KNO ${itemReward.item.kno}</p>
              <p>Ele é equipado ou vendido quando você continua a jornada.</p></div>` : '');

        let concluido = false;
        concluir = () => {
          if (concluido || !current()) return;
          concluido = true;
          sair();
          if (standalone) return;
          ['renderHUD', 'updateBadges', 'saveGame'].forEach(fn => { try { window[fn]?.(); } catch (e) {} });
          if (itemReward) {
            _minigameDelay(binding, () => {
              try { equipOrSell(itemReward.slot, itemReward.item, m => log(m)); } catch(e) { _track('error_equip_item_reward', { msg: String(e) }); }
            }, 400);
          }
        };

        desenhar(`
          <h1 id="mgResultado" tabindex="-1">Resultado do Julgamento Rápido</h1>
          <p>Você acertou <strong>${correctCount} de ${total}</strong>. ${msg}</p>
          ${premio}
          ${recorde}
          <div class="nq-exam-acoes">
            <button type="button" class="btn gold" id="mgContinueBtn">${standalone ? 'Fechar' : 'Continuar a jornada'}</button>
          </div>`, '#mgResultado');
        pagina.querySelector('#mgContinueBtn').addEventListener('click', concluir);

        if (!standalone) {
          log('⚡ Julgamento Rápido: ' + correctCount + '/' + total + ' corretas → +' + goldReward + ' ouro +' + xpReward + ' XP' + (itemReward ? ' + ' + itemReward.item.n : ''));
        }
      }

      _renderMinigameQuestion();
    }
    window.showRapidQuizMinigame = showRapidQuizMinigame;
    window.showStandaloneMinigame = function() { showRapidQuizMinigame(true); };

    /* As etapas do Confronto Final só existem se o Confronto Final existir.
     *
     * Elas eram escolhidas apenas pelo contador de acertos, e o contador pode
     * estar alto sem a batalha estar acontecendo: o atalho de administrador
     * "pular para o chefe" grava correctTotal = 90 no save e reembaralha o
     * baralho, sem tocar em nível nem pontos. A partir daí, três acertos em
     * QUALQUER sessão futura levavam o contador a 93 e o feitiço da Azotemia
     * caía sobre alguém no começo da jornada — com o layout normal na tela,
     * porque isBossBattle() já respondia "não".
     *
     * isBossBattle() sempre soube a resposta certa (jogo começado, contador em
     * 90 ou mais, jornada não concluída). Faltava consultá-la. */
    function _ehEtapaDoConfrontoFinal(stage) {
      return stage.stun === true || stage.stunRecovery === true || stage.boss === true;
    }

    function checkNarrative(){
      const _noConfronto = typeof isBossBattle === 'function' ? isBossBattle() : true;

      // Popup especial de intro do boss ao atingir 90 acertos
      if (state.correctTotal === BOSS_START_CORRECT && !state.bossIntroShown && _noConfronto) {
        state.bossIntroShown = true;
        state.narrativeShown = BOSS_START_CORRECT; // marca capítulo 90 como visto
        _track('boss_entered', { level: state.level, score: state.score, difficulty: state.difficulty });
        showBossIntroPopup();
        return; // não mostra narrativa comum ao mesmo tempo
      }
      // Narrativa de 100 acertos é substituída pelo modal de vitória (checkGameCompletion)
      if (state.correctTotal >= 100) return;
      const stage = narrativeStages.find(s => s.at === state.correctTotal && state.narrativeShown < s.at);
      if(!stage) return;
      // Não marca como vista: se o Confronto Final começar de verdade mais
      // tarde, a etapa ainda tem de poder acontecer.
      if (_ehEtapaDoConfrontoFinal(stage) && !_noConfronto) return;
      state.narrativeShown = stage.at;
      showNarrativePopup(stage);
      // Chance de minigame após narrativa em checkpoints específicos
      maybeTriggerMinigame(stage.at);
    }

    function showBattleFinalPopup() {
      document.getElementById('battleFinalPopup')?.remove();
      const popup = document.createElement('div');
      popup.id = 'battleFinalPopup';
      popup.className = 'nq-overlay';
      popup.innerHTML = `
        <section class="nqfinal-card" role="dialog" aria-modal="true" aria-labelledby="battleFinalTitle" aria-describedby="battleFinalMessage">
          <div class="nqfinal-reading" role="region" aria-label="O momento decisivo" tabindex="0">
            <div class="nqfinal-art">
              <img src="assets/golpe-final-cinematico.webp" alt="Os três guardiões enfrentam o Arqui-Nefromante">
            </div>
            <div class="nqfinal-copy">
              <p class="nqfinal-chapter">Questão final</p>
              <h2 id="battleFinalTitle">Golpe final</h2>
              <p class="nqfinal-message" id="battleFinalMessage">Este é o momento decisivo. Uma única resposta separa a vitória da derrota eterna.</p>
              <p class="nqfinal-destiny">O destino dos rins do reino está em suas mãos.</p>
            </div>
          </div>
          <footer class="nqfinal-footer">
            <button type="button" class="nqfinal-primary" data-remove-id="battleFinalPopup">Enfrentar o destino</button>
          </footer>
        </section>`;
      document.body.appendChild(popup);
      nqDialogo(popup, { painel: popup.querySelector('.nqfinal-card') });
    }

    function showBossIntroPopup() {
      playSound('boss');
      document.getElementById('bossIntroPopup')?.remove();
      const popup = document.createElement('div');
      popup.id = 'bossIntroPopup';
      popup.className = 'nq-overlay';
      popup.innerHTML = `<section class="nqboss-card" role="dialog" aria-modal="true" aria-labelledby="bossIntroTitle" >
          <div class="nqboss-reading" role="region" aria-label="O momento decisivo" tabindex="0">
          <div class="nqboss-art">
          <img src="assets/arqui-nefromante-chegada.webp" alt="O Arqui-Nefromante diante do Trono da Uremia">
          </div>
          <div class="nqboss-copy">
          <p class="nqboss-chapter">Capítulo final</p>
          <h2 id="bossIntroTitle">O Confronto Derradeiro</h2>
          <div id="bossIntroArrival">
          <p class="nqboss-boss-name">Arqui-Nefromante</p>
          <p class="nqboss-story">Após noventa batalhas, você finalmente chega ao <strong>Trono da Uremia</strong> — o coração sombrio do reino corrompido. Diante de você ergue-se o <strong>Arqui-Nefromante</strong>, senhor da insuficiência renal eterna, cujos feitiços de azotemia e hiperfiltração maligna destruíram milhares de néfrons.</p>
          <blockquote>
          <p>Ele sorri com desprezo:</p>
          <p class="nqboss-quote">“Longe demais para quem só tem um diploma. O que você sabe não basta para me derrotar.”</p>
          </blockquote>
          </div>
          <div id="bossIntroChallenge" hidden>
          <p class="nqboss-story">
          <strong class="nqboss-gold">Dez questões</strong> separam a vitória da derrota eterna. Cada resposta correta é um golpe que enfraquece o Arqui-Nefromante. Cada erro, uma abertura para sua magia sombria.</p>
          <p class="nqboss-destiny">O destino dos rins do reino está em suas mãos.</p>
          <dl class="nqboss-stats">
          <div>
          <dt>Acertos</dt>
          <dd>${state.correctTotal}</dd>
          </div>
          <div>
          <dt>Nível</dt>
          <dd>${state.level}</dd>
          </div>
          <div>
          <dt>Pontos</dt>
          <dd>${state.score.toLocaleString('pt-BR')}</dd>
          </div>
          </dl>
          </div>
          </div>
          </div>
          <footer class="nqboss-footer">
          <span class="nqboss-step-indicator" id="bossIntroStep">1 de 2</span>
          <button type="button" class="nqboss-primary" id="bossIntroNext">Avançar</button>
          </footer>
          <button type="button" class="nqboss-close" data-remove-id="bossIntroPopup" aria-label="Fechar apresentação">
          <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 6 12 12M18 6 6 18"/>
          </svg>
          </button>
          </section>`;
      document.body.appendChild(popup);
      nqDialogo(popup, { painel: popup.querySelector('.nqboss-card') });
      const next = popup.querySelector('#bossIntroNext');
      next.addEventListener('click', () => {
        if (popup.querySelector('#bossIntroArrival').hidden) { popup.remove(); return; }
        popup.querySelector('#bossIntroArrival').hidden = true;
        popup.querySelector('#bossIntroChallenge').hidden = false;
        popup.querySelector('#bossIntroStep').textContent = '2 de 2';
        next.textContent = 'Iniciar batalha final';
        popup.querySelector('.nqboss-reading').scrollTop = 0;
        next.focus({ preventScroll: true });
        if (typeof playSound === 'function') playSound('click');
      });
      log('💀 O Arqui-Nefromante aguarda no Trono da Uremia. A batalha final começa!');
    }

    function _chapterOneArt() {
      // Decorative inline scene so the milestone also works without a network request.
      return `<svg class="nqchapter-art" viewBox="0 0 640 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="nqchapter-hall" x2="0" y2="1"><stop stop-color="#142936"/><stop offset="1" stop-color="#08141f"/></linearGradient>
          <radialGradient id="nqchapter-light"><stop stop-color="#d6d6a0" stop-opacity=".48"/><stop offset="1" stop-color="#76b5c9" stop-opacity="0"/></radialGradient>
          <linearGradient id="nqchapter-paper" x2="1" y2="1"><stop stop-color="#b47b40"/><stop offset=".37" stop-color="#fae0a6"/><stop offset=".66" stop-color="#e8c688"/><stop offset="1" stop-color="#ba8650"/></linearGradient>
        </defs>
        <path fill="url(#nqchapter-hall)" d="M0 0h640v150H0z"/>
        <path fill="#2d4655" opacity=".72" d="M0 24h89l164 47v26L0 135zm640 0h-89L387 71v26l253 38z"/>
        <path fill="#0b1925" d="M0 132l263-37h114l263 37v18H0z"/>
        <path fill="none" stroke="#537e91" stroke-opacity=".46" d="M0 137l268-41m-116 54 132-53m-8 53 27-53m61 53-27-53m151 53L356 97m284 40L373 96M96 137h448M178 123h284M230 111h180"/>
        <path fill="#35576a" stroke="#142d3b" stroke-width="2" d="M30 34l42 8v82l-42 7zm538 8 42-8v97l-42-7zM126 48l29 8v55l-29 4zm359 8 29-8v67l-29-4z"/>
        <path fill="#152a37" stroke="#638799" stroke-opacity=".7" d="M33 48l35 7v42l-35 4zm539 7 35-7v53l-35-4zM129 60l22 6v27l-22 2zm360 6 22-6v35l-22-2z"/>
        <path fill="none" stroke="#9bc2cd" stroke-opacity=".68" stroke-width="2" d="M50 64v20m-9-10h18m531-10v20m-9-10h18"/>
        <path fill="#79b3c0" opacity=".56" d="M210 19h84l15 4h-86zm136 0h84l-13 4h-86zm-65 20h78l-10 3h-58z"/>
        <ellipse cx="320" cy="81" rx="180" ry="81" fill="url(#nqchapter-light)"/>
        <g class="nqchapter-scroll-paper">
          <path fill="#1a2530" opacity=".56" d="M221 122l196-5 19 12-230 5z"/>
          <path fill="url(#nqchapter-paper)" stroke="#e8c085" stroke-width="1.4" d="M224 53q22-10 52-7l99-3 42 7-5 54-51 7-90-4-49 7z"/>
          <path fill="none" stroke="#70543a" stroke-opacity=".82" stroke-width="2" d="M261 61q27-4 65-3m-67 12q37-4 89-3m-89 13q38-3 71-2m-70 12q29-2 55-1"/>
          <path fill="#973e41" stroke="#d37262" d="M379 96l-5 19 9-6 6 8 3-19z"/><circle cx="386" cy="95" r="12" fill="#9d4145" stroke="#e17967" stroke-width="1.3"/>
          <path fill="none" stroke="#ffb191" stroke-width="1.15" d="M387 88c-3 4-5 6-5 9a4 4 0 0 0 8 0c0-3-1-5-3-9z"/>
          <path fill="#bd945c" stroke="#ffe2a3" stroke-width="1.25" d="M226 48q-13-8-22 3l-2 60q7 12 19 2l5-10zm189-3q14-7 21 4l-4 53q-7 10-20 4l1-13z"/>
          <path fill="none" stroke="#71543b" d="M204 54q6 5 13 0M202 108q6 4 13-1M421 50q4 5 11 3M418 98q4 5 11 1"/>
        </g>
        <path fill="none" stroke="#c0e8ee" stroke-opacity=".6" stroke-width="1" d="M242 35v8m-4-4h8m193 27v9m-4-5h8M193 84v7m-4-4h8m233 30v8m-4-4h8"/>
      </svg>`;
    }

    function showNarrativePopup(stage){
      const binding = _minigameCaptureBinding();
      const popup = document.createElement('div');
      popup.className='narrative-popup';
      const isFinale = stage.at >= 100;
      const isBoss = stage.boss === true;
      const isStun = stage.stun === true;
      const isStunRecovery = stage.stunRecovery === true;

      const bossImgHtml = isBoss ? `
        <div style="text-align:center;margin:15px 0;">
          <img src="assets/nefromancer.png" alt="Arqui-Nefromante" style="width:100%;max-width:500px;border-radius:12px;border:3px solid #a855f7;box-shadow:0 0 30px rgba(168,85,247,0.6),0 0 60px rgba(168,85,247,0.3);">
        </div>
        <div style="text-align:center;margin-bottom:10px;">
          <span style="font-size:1.5rem;color:#a855f7;font-weight:900;text-shadow:0 0 20px rgba(168,85,247,0.8);letter-spacing:2px;">ARQUI-NEFROMANTE</span>
        </div>` : '';

      // Estilo e emoji por tipo
      const cardStyle = isStun
        ? 'border-color:#ef4444;box-shadow:0 0 40px rgba(239,68,68,0.5);'
        : isStunRecovery
          ? 'border-color:#22c55e;box-shadow:0 0 40px rgba(34,197,94,0.4);'
          : isBoss ? 'border-color:#a855f7;box-shadow:0 0 40px rgba(168,85,247,0.4);' : '';
      const chStyle = isStun ? 'color:#f87171;' : isStunRecovery ? 'color:#4ade80;' : isBoss ? 'color:#a855f7;' : '';
      const textStyle = isStun
        ? 'color:#fecaca;font-style:italic;'
        : isStunRecovery
          ? 'color:#bbf7d0;font-style:italic;'
          : isBoss ? 'style="color:#e9d5ff;font-style:italic;"' : '';
      const headEmoji = isFinale ? '🏆 ' : isStun ? '⚡ ' : isStunRecovery ? '💚 ' : isBoss ? '💀 ' : '📖 ';
      const btnLabel = isFinale ? '🏆 Glória Eterna!'
        : isStun ? '⚡ Suportar o impacto…'
        : isStunRecovery ? '💪 Retomar o combate!'
        : isBoss ? '⚔️ Enfrentar o Arqui-Nefromante!'
        : 'Continuar a Jornada';
      const btnStyle = isStun
        ? 'background:linear-gradient(180deg,#ef4444,#b91c1c);border-color:#991b1b;color:#fff;'
        : isStunRecovery
          ? 'background:linear-gradient(180deg,#22c55e,#15803d);border-color:#166534;color:#fff;'
          : isBoss ? 'background:linear-gradient(180deg,#a855f7,#7c3aed);border-color:#6d28d9;color:#fff;text-shadow:0 0 10px rgba(168,85,247,0.5);' : '';

      // Capítulos e feitiço: recortes visuais aprovados; regras do combate preservadas.
      const proximoCapitulo = (typeof narrativeStages !== 'undefined' ? narrativeStages : []).find(s => s.at > state.correctTotal);
      if (!isFinale && !isBoss && !isStun && !isStunRecovery) {
        popup.classList.add('nqnarr-overlay');
        const firstChapter = stage.at === 5;
        const remaining = proximoCapitulo ? proximoCapitulo.at - state.correctTotal : null;
        const story = firstChapter
          ? stage.text.replace('Sua jornada começa agora.', 'A próxima pista está nas Criptas da Creatinina.')
          : stage.text;
        popup.innerHTML=`
          <section class="nqnarr-card" data-nq-chapter="${stage.at}" aria-describedby="nqNarrativeStory">
            <div class="nqnarr-reading" role="region" tabindex="0" aria-label="Narrativa e progresso">
              <p class="nqnarr-chapter">${stage.ch}${firstChapter ? ' desbloqueado' : ''}</p>
              ${firstChapter ? `<div class="nqchapter-heading"><h2>${stage.title}</h2></div>
                ${_chapterOneArt()}` : `<div class="nqnarr-heading"><svg class="nqnarr-book" viewBox="0 0 80 88" aria-hidden="true"><path class="pages" d="M40 17C29 10 14 13 8 17v51c10-5 22-4 32 2 10-6 22-7 32-2V17c-6-4-21-7-32 0Z"/><path d="M5 22H3v52c13-5 24-4 37 2 13-6 24-7 37-2V22h-2"/><path class="spine" d="M40 19v48"/><path class="water" d="M14 29c7-4 14-3 19 0m-19 9c7-4 14-3 19 0m-19 9c7-4 14-3 19 0m14-18c5-3 12-4 19 0m-19 9c5-3 12-4 19 0m-19 9c5-3 12-4 19 0"/><path d="M30 81h20" opacity=".5"/></svg><h2>${stage.title}</h2></div>`}
              ${firstChapter ? `<ol class="nqchapter-path" role="list" aria-label="Marcos da jornada">
                <li class="nqchapter-current" aria-current="step"><span aria-hidden="true">✓</span><div><strong>${stage.ch}</strong><small>${state.correctTotal} acertos</small></div></li>
                ${proximoCapitulo ? `<li><span aria-hidden="true">◆</span><div><strong>${proximoCapitulo.ch}</strong><small>${remaining === 1 ? 'Falta 1 acerto' : `Faltam ${remaining} acertos`}</small></div></li>` : ''}
              </ol>` : ''}
              <div class="nqnarr-story" id="nqNarrativeStory">${story}</div>
              ${firstChapter ? '' : `<div class="nqnarr-progress">
                <div class="nqnarr-metric"><strong>${state.correctTotal}</strong><span>Acertos</span></div>
                <div class="nqnarr-metric"><strong>${state.level}</strong><span>Nível</span></div>
                ${proximoCapitulo ? `<div class="nqnarr-metric"><strong>${remaining}</strong><span>Acertos até o próximo capítulo</span></div>` : ''}
              </div>`}
            </div>
            <footer class="nqnarr-footer"><button class="nqnarr-primary" data-close-closest=".narrative-popup">Continuar a Jornada</button></footer>
            <button class="nqnarr-close" data-close-closest=".narrative-popup" aria-label="Fechar capítulo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
          </section>
        `;
      } else if (isStun) {
        popup.classList.add('nqnarr-overlay');
        popup.innerHTML=`
          <section class="nqnarr-card nqstun-card" aria-describedby="nqStunStory">
            <div class="nqnarr-reading" role="region" tabindex="0" aria-label="Narrativa e efeito do feitiço">
              <p class="nqnarr-chapter">${stage.ch.replace(/^⚡\s*/, '')}</p>
              <div class="nqnarr-heading"><svg class="nqstun-spell" viewBox="0 0 80 88" aria-hidden="true"><path class="staff" d="m35 36 11 43M34 39l8-2M37 50l7-2M40 61l7-2"/><path class="kidney" d="M34 10c-14-1-21 9-17 21 3 9 12 14 17 9 5-5 3-11-2-13-5-2-2-5 2-7 5-3 5-9 0-10Z"/><path class="mist" d="M7 46c12-7 25 6 36 2s17-9 29-2M11 58c12-7 25 6 36 2s12-7 24-2"/></svg><h2>${stage.title}</h2></div>
              <div class="nqnarr-story" id="nqStunStory">${stage.text}</div>
              <div class="nqstun-effect"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg><div><strong>Equipamentos bloqueados</strong><p>Durante as questões 93 a 97.</p></div></div>
            </div>
            <footer class="nqnarr-footer"><button class="nqnarr-primary" data-close-closest=".narrative-popup">Suportar o impacto…</button></footer>
            <button class="nqnarr-close" data-close-closest=".narrative-popup" aria-label="Fechar aviso de atordoamento"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
          </section>
        `;
      } else if (isStunRecovery) {
        popup.classList.add('nqnarr-overlay');
        popup.innerHTML=`
          <section class="nqnarr-card nqrecover-card" aria-describedby="nqRecoveryStory">
            <div class="nqnarr-reading" role="region" tabindex="0" aria-label="Narrativa e recuperação dos equipamentos">
              <p class="nqnarr-chapter">${stage.ch.replace(/^⚔️\s*/, '')}</p>
              <div class="nqnarr-heading"><svg class="nqrecover-flame" viewBox="0 0 80 88" aria-hidden="true"><path class="halo" d="M40 8C40 24 19 27 19 48c0 16 10 28 23 28 15 0 24-11 24-25 0-9-4-17-12-23 0 10-6 13-10 15 2-13 1-25-4-35Z"/><path class="core" d="M38 41c-9 0-14 7-12 16 2 6 8 10 12 7 4-3 3-7 0-9-4-2-2-4 1-6 3-2 2-6-1-8Z"/><path class="spark" d="M40 2v3m-20 8 3 4m38-5-3 4M9 42l4 1m58 0-4 1"/></svg><h2>${stage.title}</h2></div>
              <div class="nqnarr-story" id="nqRecoveryStory">${stage.text}</div>
              <div class="nqrecover-effect"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8-1m-4 9v2"/></svg><div><strong>Equipamentos restaurados</strong><p>Seus atributos voltam a funcionar.</p></div></div>
            </div>
            <footer class="nqnarr-footer"><button class="nqnarr-primary" data-close-closest=".narrative-popup">Retomar o combate!</button></footer>
            <button class="nqnarr-close" data-close-closest=".narrative-popup" aria-label="Fechar aviso de recuperação"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
          </section>
        `;
      } else if (isBoss && !isFinale) {
        popup.classList.add('nqlast-overlay');
        popup.innerHTML=`
          <section class="nqlast-card" aria-describedby="nqLastStory">
            <div class="nqlast-reading" role="region" tabindex="0" aria-label="O momento decisivo">
              <div class="nqlast-art"><img src="assets/golpe-final-cinematico.webp" alt="Os três guardiões enfrentam o Arqui-Nefromante"></div>
              <div class="nqlast-copy"><p class="nqlast-chapter">${stage.ch}</p><h2>${stage.title}</h2><p class="nqlast-message" id="nqLastStory">${stage.text}</p></div>
            </div>
            <footer class="nqlast-footer"><button class="nqlast-primary" data-close-closest=".narrative-popup">Enfrentar o Arqui-Nefromante!</button></footer>
            <button class="nqlast-close" data-close-closest=".narrative-popup" aria-label="Fechar capítulo final"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
          </section>
        `;
      } else {
        popup.innerHTML=`
          <div class='narrative-card' style="${cardStyle}">
            <button class="popup-x" data-close-closest=".narrative-popup" aria-label="Fechar">✕</button>
            <div class='narr-chapter' style="${chStyle}">${stage.ch}</div>
            <h3>${headEmoji}${stage.title}</h3>
            ${bossImgHtml}
            <div class='narr-text' style="${textStyle}">${stage.text}</div>
            <div class='narr-progress'>
              <strong>${state.correctTotal}</strong> acertos · Nível <strong>${state.level}</strong>
            </div>
            <button class='btn sec' style="${btnStyle}" data-close-closest=".narrative-popup">${btnLabel}</button>
          </div>
        `;
      }
      document.body.appendChild(popup);
      nqDialogo(popup);
      // (fechar-ao-clicar-fora removido — usa o X)

      // Stun: acionar mecânica após popup aparecer
      if (isStun) {
        playSound('wrong');
        _minigameDelay(binding, () => { if (typeof applyBossStun === 'function') applyBossStun(); }, 300);
        log('⚡ Atordoado pelo Arqui-Nefromante! Equipamentos bloqueados (93-97).');
      } else if (isStunRecovery) {
        playSound('levelup');
        _minigameDelay(binding, () => { if (typeof removeStun === 'function') removeStun(); }, 300);
        log('💚 Recuperado! Equipamentos voltaram a funcionar.');
      } else if (isFinale) {
        log('🏆 VITÓRIA! Você derrotou o Arqui-Nefromante e salvou os rins do reino!');
      } else if (isBoss) {
        playSound('boss');
        log(`💀 ${stage.ch}: ${stage.title}`);
      } else {
        log(`📖 ${stage.ch}: ${stage.title}`);
      }
    }


    function resetGame(){
      Object.assign(state,{level:1,xp:0,xpToNext:200,score:0,lives:3,maxLives:3,streak:0,gold:0,difficulty:"normal",legendaryAbilityUsed:{},current:null,answered:false,bonusUses:0,correctTotal:0,narrativeShown:0,gameOver:false,gameStarted:false,extraLifeGiven:false,gameCompleted:false,completedGame:false,chestsOpened:0});
      state.character=null;
      state.equipment={
        helmet:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0},
        glove:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0},
        armor:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0},
        weapon:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0},
        relic:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0},
        boot:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0}
      };
      ui.journal.innerHTML='';
      log('📖 Clique em NOVO JOGO para iniciar sua jornada!');
      shuffleQueue();
      renderHUD();
      updateBadges();
      // Não renderizar questão quando jogo não foi iniciado
      if(state.gameStarted) renderQuestion();
      else { ui.question.textContent=''; ui.options.innerHTML=''; ui.feedback.textContent=''; ui.feedback.className='feedback'; ui.refs.innerHTML=''; ui.nextBtn.classList.add('hidden'); }
    }

    ui.nextBtn.addEventListener('click',() => {
      const mainApp = document.getElementById('mainApp');
      if (!state.answered || !mainApp || mainApp.classList.contains('hidden') || mainApp.inert) return;
      // An accepted answer can advance immediately; a stale click cannot skip.
      clearTimeout(_questionRenderUnlockTimer);
      _questionRenderUnlockTimer = null;
      _loadingNextQuestion = false;
      renderQuestion();
    });
    // Event delegation para opções — 1 listener reutilizado em vez de 4 por pergunta
    ui.options.addEventListener('click', (e) => {
      const btn = e.target.closest('button.option');
      if (!btn || btn.dataset.idx === undefined) return;
      answer(parseInt(btn.dataset.idx), btn);
    });
    ui.newBtn.addEventListener('click',()=>{
      showNewGameConfirm();
    });

    function _difficultyVictoryAchievements(difficulty) {
      // Prévia somente leitura: a vitória real continua sendo registrada pelo jogo.
      try {
        if (typeof isProgressSandbox === 'function' && isProgressSandbox()) return [];
        const ids = difficulty === 'hardcore'
          ? ['arqui_nefromante_slayer', 'hardcore_champion'] : ['arqui_nefromante_slayer'];
        const saved = getUnlockedAchievements();
        const earned = new Set(Array.isArray(saved) ? saved : []);
        return ids.map(id => {
          const achievement = ACHIEVEMENTS_LIST.find(item => item.id === id);
          return achievement ? { id, name: achievement.name, artwork: getAchievementArtwork(id), earned: earned.has(id) } : null;
        }).filter(Boolean);
      } catch (_) { return []; } // Metadados opcionais ainda indisponíveis.
    }

    function showNewGameConfirm(fromWelcome) {
      if (document.getElementById('diffSelectorOverlay')) {
        if (typeof window._closeDifficultySelector === 'function') window._closeDifficultySelector(false);
        else document.getElementById('diffSelectorOverlay')?.remove();
      }
      const returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const overlay = document.createElement('div');
      overlay.id = 'diffSelectorOverlay';
      overlay.className = 'diff-selector-overlay';
      overlay.setAttribute('role', 'presentation');
      overlay.setAttribute('data-nq-ui', 'lumen');
      overlay.setAttribute('data-lumen-state', 'reasoning');

      // Pré-seleciona a dificuldade recomendada pelo Ritual de Iniciação, se houver.
      let _rec = '';
      try { _rec = _minigameProgressStorage(_minigameCaptureBinding()).getItem('nefroquest-recommended-difficulty') || ''; } catch (e) {}
      const difficultyKeys = ['easy','normal','hard','hardcore'];
      const ritualRecommendation = difficultyKeys.includes(_rec) ? _rec : '';
      const currentDifficulty = difficultyKeys.includes(state.difficulty) ? state.difficulty : 'normal';
      let selectedDiff = ritualRecommendation || currentDifficulty;
      // A prévia do Átrio respeita o titular e dá precedência ao registro protegido.
      // As jornadas antigas podem não registrar o número de vidas.
      function updateJourneyWarning() {
        let active = !fromWelcome;
        if (fromWelcome) {
          try {
            const save = _previewNormalSave();
            active = !!save?.character && !save.gameOver && (save.lives > 0 || save.lives === undefined);
          } catch { /* Armazenamento indisponível. */ }
        }
        const warning = overlay.querySelector('#diffSelectorWarning');
        // Com o seletor já aberto, o cabeçalho pode ter saído da área visível.
        if (active && warning.style.display === 'none') {
          overlay.querySelector('.nql-difficulty__footer').prepend(warning);
        } else if (!active && warning.closest('footer')) {
          overlay.querySelector('.nql-difficulty__header').append(warning);
        }
        warning.style.display = active ? '' : 'none';
        overlay.querySelector('[role="dialog"]').setAttribute('aria-describedby',
          active ? 'diffSelectorDesc diffSelectorWarning' : 'diffSelectorDesc');
      }

      const defs = {
        easy: {
          index: '01', name: 'Fácil', role: 'Ritmo de aquecimento', lives: 5,
          mix: [['Fáceis', 40], ['Médias', 40], ['Difíceis', 20]],
          mixShort: '40 · 40 · 20', adaptation: 'Ativo',
          desc: 'Mais margem para testar hipóteses enquanto o motor adaptativo acompanha seu desempenho.'
        },
        normal: {
          index: '02', name: 'Médio', role: 'Equilíbrio clínico', lives: 4,
          mix: [['Fáceis', 20], ['Médias', 40], ['Difíceis', 40]],
          mixShort: '20 · 40 · 40', adaptation: 'Ativo',
          desc: 'Distribuição equilibrada para manter ritmo, revisão e pressão clínica na mesma jornada.'
        },
        hard: {
          index: '03', name: 'Difícil', role: 'Pressão elevada', lives: 3,
          mix: [['Fáceis', 0], ['Médias', 25], ['Difíceis', 75]],
          mixShort: '0 · 25 · 75', adaptation: 'Ativo',
          desc: 'Prioriza decisões difíceis e reduz a margem para erro sem desligar a adaptação clínica.'
        },
        hardcore: {
          index: '04', name: 'Hardcore', role: 'Risco máximo', lives: 1,
          mix: [['Fáceis', 0], ['Médias', 0], ['Difíceis', 100]],
          mixShort: '0 · 0 · 100', adaptation: 'Desativado',
          desc: 'Somente questões difíceis. Um erro encerra a jornada e o motor adaptativo fica desativado.'
        }
      };

      const isolatedBackground = [];
      const isolateBackground = () => {
        Array.from(document.body.children).forEach(element => {
          if (element === overlay || ['SCRIPT', 'STYLE', 'LINK'].includes(element.tagName)) return;
          isolatedBackground.push({
            element,
            inert: Boolean(element.inert),
            ariaHidden: element.getAttribute('aria-hidden')
          });
          element.inert = true;
          element.setAttribute('aria-hidden', 'true');
        });
      };
      const restoreBackground = () => {
        isolatedBackground.splice(0).forEach(({ element, inert, ariaHidden }) => {
          element.inert = inert;
          if (ariaHidden === null) element.removeAttribute('aria-hidden');
          else element.setAttribute('aria-hidden', ariaHidden);
        });
      };

      let selectorClosed = false;
      const closeDifficultySelector = (restoreFocus = true) => {
        if (selectorClosed) return;
        selectorClosed = true;
        if (overlay.isConnected) overlay.remove();
        restoreBackground();
        if (window._closeDifficultySelector === closeDifficultySelector) delete window._closeDifficultySelector;
        window._pendingDiff = '';
        if (restoreFocus && returnFocus?.isConnected) {
          window.requestAnimationFrame(() => returnFocus.focus({ preventScroll: true }));
        }
      };
      window._closeDifficultySelector = closeDifficultySelector;

      function renderDiff() {
        overlay.innerHTML = `
          <div class="difficulty-modal nql-difficulty" role="dialog" aria-modal="true" aria-labelledby="diffSelectorTitle" tabindex="-1">
            <div class="nql-difficulty__content">
            <header class="difficulty-header nql-difficulty__header">
              <div class="nql-difficulty__route" aria-hidden="true"><span>CALIBRAÇÃO</span><span>RITMO CLÍNICO</span></div>
              <h2 class="difficulty-title" id="diffSelectorTitle">Calibre o ritmo da jornada.</h2>
              <p class="difficulty-subtitle" id="diffSelectorDesc">A dificuldade regula suas vidas e a mistura inicial de questões.</p>
              <p class="difficulty-warning" id="diffSelectorWarning" role="status"><strong>Jornada ativa:</strong> ao continuar, o progresso atual será substituído.</p>
            </header>

            <div class="nql-difficulty__body">
              <section class="nql-difficulty__selector" aria-labelledby="diffConduitTitle">
                <div class="nql-difficulty__section-head">
                  <p id="diffConduitTitle">Conduíte de exigência</p>
                  <span>Escolha 1 de 4</span>
                </div>
                <div class="difficulty-grid" role="radiogroup" aria-label="Dificuldade da jornada">
                  <span class="nql-difficulty__corruption" aria-hidden="true"></span>
                  ${Object.entries(defs).map(([k,d]) => {
                    const isRitualRecommendation = ritualRecommendation === k;
                    const isBaseline = !ritualRecommendation && k === 'normal';
                    const marker = isRitualRecommendation ? 'Indicado pelo Ritual' : (isBaseline ? 'Ponto de partida' : '');
                    return `
                    <button type="button" role="radio" aria-checked="${selectedDiff===k?'true':'false'}" tabindex="${selectedDiff===k?'0':'-1'}" class="difficulty-card nql-difficulty__option ${k}${selectedDiff===k?' selected':''}" data-action="_selectDiffCard" data-pass-this="1" data-diff-key="${k}" data-diff-name="${d.name}"${isRitualRecommendation ? ' data-recommended="true"' : ''}>
                      <span class="nql-difficulty__node" aria-hidden="true"><span></span></span>
                      <span class="nql-difficulty__option-copy">
                        <span class="nql-difficulty__option-line">
                          <span class="nql-difficulty__index">${d.index}</span>
                          <span class="difficulty-name">${d.name}</span>
                          ${marker ? `<span class="difficulty-chip${isRitualRecommendation ? ' is-ritual' : ''}">${marker}</span>` : ''}
                        </span>
                        <span class="difficulty-role">${d.role}</span>
                        <span class="difficulty-description">Proporção inicial ${d.mixShort}</span>
                      </span>
                      <span class="nql-difficulty__lives"><strong>${String(d.lives).padStart(2, '0')}</strong><span>${d.lives === 1 ? 'vida' : 'vidas'}</span></span>
                    </button>`;
                  }).join('')}
                </div>
              </section>

              <aside class="nql-difficulty__impact" aria-labelledby="diffImpactTitle">
                <div class="nql-difficulty__section-head">
                  <p id="diffImpactTitle">O que muda nesta jornada</p>
                  <span>Dados do modo</span>
                </div>
                <div class="nql-difficulty__impact-stack">
                  ${Object.entries(defs).map(([k,d]) => `
                    <section class="nql-difficulty__impact-panel ${k}" data-diff-key="${k}" aria-hidden="${selectedDiff===k?'false':'true'}">
                      <div class="nql-difficulty__impact-title">
                        <div><span>${d.role}</span><strong>${d.name}</strong></div>
                        <div><span>Margem de erro</span><strong>${String(d.lives).padStart(2, '0')} ${d.lives === 1 ? 'vida' : 'vidas'}</strong></div>
                      </div>
                      <div class="nql-difficulty__mix" aria-label="Proporção inicial de questões">
                        ${d.mix.map(([label,value]) => `
                          <div class="nql-difficulty__mix-row">
                            <span>${label}</span>
                            <span class="nql-difficulty__bar nql-difficulty__bar--${value}" aria-hidden="true"><i></i></span>
                            <strong>${value}%</strong>
                          </div>`).join('')}
                      </div>
                      <div class="nql-difficulty__adaptation">
                        <span>Motor adaptativo</span>
                        <strong>${d.adaptation}</strong>
                      </div>
                      <p>${d.desc}</p>
                      ${(() => {
                        const achievements = _difficultyVictoryAchievements(k);
                        if (!achievements.length) return '';
                        return `<div class="nql-difficulty__victory">
                          <p class="nql-difficulty__victory-label">Conquistas de vitória</p>
                          <ul aria-label="Conquistas ao vencer em ${d.name}">${achievements.map(item => `
                            <li data-victory-achievement="${item.id}">
                              <img src="${escapeHtml(item.artwork)}" alt="" width="28" height="28" loading="eager" decoding="async">
                              <span>${escapeHtml(item.name)}${item.earned ? '<small>Já conquistada</small>' : ''}</span>
                            </li>`).join('')}
                          </ul>
                          <p class="nql-difficulty__victory-note">Outras conquistas dependem do seu desempenho e histórico.</p>
                        </div>`;
                      })()}
                    </section>`).join('')}
                </div>
              </aside>
            </div>

            </div>

            <footer class="nql-difficulty__footer">
              <p class="nql-difficulty__note">A escolha pode ser refeita ao iniciar uma nova jornada.</p>
              <div class="nql-difficulty__actions">
                <button type="button" class="difficulty-cancel" data-action="_closeDifficultySelector">Cancelar</button>
                <button type="button" class="difficulty-confirm" id="diffConfirmBtn" data-action="_confirmDiff" data-arg="${fromWelcome ? 'true' : 'false'}" data-arg-type="boolean">
                  <span>Continuar com</span><strong data-diff-confirm-name></strong><span aria-hidden="true">→</span>
                </button>
              </div>
            </footer>
            <span class="nql-visually-hidden" id="diffSelectionStatus" role="status" aria-live="polite"></span>
          </div>`;
        window._pendingDiff = selectedDiff;
      }

      function updateDifficultyPreview(key, announce = false) {
        const diff = defs[key] ? key : 'normal';
        const definition = defs[diff];
        selectedDiff = diff;
        overlay.dataset.selectedDifficulty = diff;
        overlay.querySelectorAll('.nql-difficulty__impact-panel').forEach(panel => {
          panel.setAttribute('aria-hidden', panel.dataset.diffKey === diff ? 'false' : 'true');
        });
        const confirm = overlay.querySelector('#diffConfirmBtn');
        const confirmName = confirm?.querySelector('[data-diff-confirm-name]');
        if (confirmName) confirmName.textContent = definition.name;
        if (confirm) confirm.setAttribute('aria-label', `Continuar com dificuldade ${definition.name}`);
        if (announce) {
          const status = overlay.querySelector('#diffSelectionStatus');
          if (status) status.textContent = `${definition.name} selecionado: ${definition.lives} ${definition.lives === 1 ? 'vida' : 'vidas'}.`;
        }
      }

      renderDiff();
      updateJourneyWarning();
      if (fromWelcome) overlay.addEventListener('nq:welcome-save', () => {
        // A restauração da nuvem limpa o estado da jornada em curso. O
        // seletor continua aberto e conserva a escolha visível do titular.
        window._pendingDiff = selectedDiff;
        document.getElementById('welcomeScreen').inert = true;
        updateJourneyWarning();
      });
      document.body.appendChild(overlay);
      updateDifficultyPreview(selectedDiff);
      overlay.querySelector('.difficulty-card[aria-checked="true"]')?.focus({ preventScroll: true });
      isolateBackground();

      overlay.addEventListener('nq:difficulty-change', event => {
        updateDifficultyPreview(event.detail?.difficulty, true);
      });

      overlay.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          closeDifficultySelector(true);
          return;
        }

        const currentCard = event.target.closest('.difficulty-card[role="radio"]');
        const cards = Array.from(overlay.querySelectorAll('.difficulty-card[role="radio"]'));
        if (currentCard && ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
          event.preventDefault();
          event.stopPropagation();
          const currentIndex = cards.indexOf(currentCard);
          let nextIndex = currentIndex;
          if (event.key === 'Home') nextIndex = 0;
          else if (event.key === 'End') nextIndex = cards.length - 1;
          else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (currentIndex + 1) % cards.length;
          else nextIndex = (currentIndex - 1 + cards.length) % cards.length;
          const nextCard = cards[nextIndex];
          window._selectDiffCard(nextCard);
          nextCard.focus();
          return;
        }

        if (event.key === 'Tab') {
          const modal = overlay.querySelector('.difficulty-modal');
          const focusable = Array.from(modal.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href], select:not([disabled]), textarea:not([disabled]), [tabindex="0"]'))
            .filter(element => element.tabIndex >= 0);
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
        }
      });

    }

    // ── Ritual de Iniciação (PED-3) ───────────────────────────────────────
    // Teste adaptativo curto (8 questões) que recomenda a dificuldade da jornada
    // conforme a base atual do usuário. ISOLADO: não afeta jornada, pontuação ou
    // streak. Ao concluir, semeia o FSRS com o resultado de cada questão (PED-3B)
    // para que a revisão espaçada parta de um estado calibrado. Resultado também
    // pré-seleciona o modo no grid de dificuldade.
    const RITUAL_LEN = 8;
    function _ritualEsc(s) {
      return (typeof escapeHtml === 'function') ? escapeHtml(s)
        : String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));
    }
    function _ritualPick(bandWanted, used) {
      const bank = (typeof questionBank !== 'undefined' && Array.isArray(questionBank)) ? questionBank
                 : (typeof topics !== 'undefined' && Array.isArray(topics) ? topics : []);
      const get = band => bank.filter(q => (q._d || q.diff) === band && !used.has(q.qid || q.id) && (q.o || q.opts));
      let pool = get(bandWanted);
      if (!pool.length) pool = get('medium');
      if (!pool.length) pool = get('easy');
      if (!pool.length) pool = get('hard');
      if (!pool.length) return null;
      return pool[Math.floor(Math.random() * pool.length)];
    }

    // ── Ritual de Iniciação: página própria ──────────────────────────────────
    //
    // Era uma camada fixa sobre o jogo, com três defeitos medidos:
    // - depois de responder, as alternativas só bloqueavam o mouse
    //   (pointer-events): pelo teclado dava para responder outra, e a mesma
    //   questão contava duas vezes na recomendação;
    // - uma falha ao baixar o banco era engolida: o Ritual mostrava "0 de 8" e
    //   GRAVAVA "Fácil" como recomendação — falha virando resultado;
    // - a correção era só a cor da borda.
    // Agora é página (nqPaginaPropria), a resposta é única, a falha tem estado
    // próprio com nova tentativa e nada é gravado, e a correção diz em texto.
    async function openRitual() {
      const binding = _minigameCaptureBinding();
      if (typeof playSound === 'function') playSound('click');
      const { pagina, fechar } = nqPaginaPropria('ritualPage', 'Ritual de Iniciação', {
        classe: 'nq-exam nq-ritual',
        aoTeclar: e => {
          if (e.key === 'Escape') { e.preventDefault(); sair(); }
          else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key === 'Enter' && e.target === pagina.querySelector('#ritualVeredito')) {
            e.preventDefault(); pagina.querySelector('#ritualNext')?.click();
          }
        },
      });
      pagina.dataset.nqUi = 'lumen';
      const currentPage = () => pagina.isConnected && _minigameBindingCurrent(binding);
      const sair = (options = {}) => { _minigameClosers.delete(sair); fechar(options); };
      _minigameClosers.add(sair);

      const used = new Set();
      const ritualResults = [];
      let ritualFinished = false;
      let step = 0, band = 'medium', correctCount = 0, hardCorrect = 0, hardFaced = 0, current = null;
      let currentPresentation = null;
      const letras = ['A', 'B', 'C', 'D', 'E'];
      const ritualArt = (compact = false) => `
        <figure class="nql-ritual-art${compact ? ' is-compact' : ''}" aria-hidden="true">
          <svg class="nql-ritual-art-fallback" viewBox="0 0 80 80"><circle cx="40" cy="40" r="32"/><circle cx="40" cy="40" r="23"/><path d="M40 13v10M40 57v10M13 40h10M57 40h10M40 27l9 13-9 13-9-13z"/></svg>
          <img src="assets/scenes/ritual-initiation.webp" alt="" width="1122" height="1402" decoding="async">
        </figure>`;
      const ritualSteps = (answered = 0, active = -1) => `
        <div class="nql-ritual-sequence" aria-hidden="true">${Array.from({ length: RITUAL_LEN }, (_, i) => `<span class="${i < answered ? 'is-complete' : i === active ? 'is-current' : ''}">${String(i + 1).padStart(2, '0')}</span>`).join('')}</div>`;
      const desenhar = (html, foco) => {
        if (!currentPage()) return;
        pagina.innerHTML = `<div class="nq-study-content nq-exam-intro">${html}</div>`;
        pagina.querySelectorAll('.nql-ritual-art img').forEach(image => {
          const fallback = () => { image.hidden = true; image.closest('figure')?.classList.add('is-unavailable'); };
          image.addEventListener('error', fallback, { once: true });
          if (image.complete && !image.naturalWidth) fallback();
        });
        _minigameFocar(pagina.querySelector(foco), true);
      };

      function showIntro(erro = '') {
        if (!currentPage()) return;
        desenhar(`
          <div class="nql-ritual-intro nql-ritual-layout">
            <div class="nql-ritual-copy">
              <header class="nql-ritual-heading">
                <p class="nql-ritual-eyebrow">Seu ponto de partida</p>
                <h1 id="ritualTitulo" tabindex="-1">Ritual de Iniciação</h1>
              </header>
              <p class="nql-ritual-lede">Responda <strong>${RITUAL_LEN} questões</strong> e o Ritual alinha a dificuldade da sua jornada ao seu nível atual: as questões se adaptam às suas respostas.</p>
              ${ritualSteps()}
              <p class="nql-ritual-note">Não conta para a sua jornada, pontuação ou ranking. É só um diagnóstico, e você pode refazer quando quiser.</p>
              ${erro ? `<p class="nq-exam-erro" role="alert">${erro}</p>` : ''}
              <div class="nq-exam-acoes">
                <button type="button" class="btn gold" id="ritualStart">Começar o Ritual</button>
                <button type="button" class="btn sec" id="ritualSair">Agora não</button>
              </div>
              <p id="ritualLoadStatus" class="nq-sr-only" role="status"></p>
            </div>
            ${ritualArt()}
          </div>`, erro ? '#ritualStart' : '#ritualTitulo');
        pagina.querySelector('#ritualStart').addEventListener('click', comecar);
        pagina.querySelector('#ritualSair').addEventListener('click', sair);
      }

      async function comecar() {
        if (!currentPage()) return;
        const botao = pagina.querySelector('#ritualStart');
        if (!botao || botao.getAttribute('aria-disabled') === 'true') return;
        botao.setAttribute('aria-disabled', 'true');
        botao.setAttribute('aria-busy', 'true');
        botao.textContent = 'Preparando as questões…';
        pagina.querySelector('#ritualLoadStatus').textContent = botao.textContent;
        try {
          if (typeof window._loadTopics === 'function') await window._loadTopics();
        } catch (e) {
          showIntro('Não foi possível carregar as questões. Verifique a conexão e tente de novo. Nada foi registrado.');
          return;
        }
        if (!currentPage()) return;
        nextQuestion();
      }

      function nextQuestion() {
        if (!currentPage()) return;
        if (step >= RITUAL_LEN) return showResult();
        current = _ritualPick(band, used);
        if (!current) {
          // Sem nenhuma questão respondida não há diagnóstico: um resultado
          // aqui seria "0 de 8 → Fácil" inventado.
          if (step === 0) return showIntro('Não há questões disponíveis para o Ritual agora. Tente de novo mais tarde. Nada foi registrado.');
          return showResult();
        }
        const opts = current.o || current.opts || [];
        const ans = (current.a !== undefined) ? current.a : current.ans;
        const authored = { id: current.qid || current.id, q: current.q || '', o: [...opts], a: ans, e: current.e || current.exp || '' };
        currentPresentation = window.NQAnswers ? window.NQAnswers.present(authored) : authored;
        if (!currentPresentation) return showIntro('Não foi possível conferir as alternativas. Nada foi registrado.');
        used.add(current.qid || current.id);
        step++;
        if (band === 'hard') hardFaced++;
        const presentation = currentPresentation;
        desenhar(`
          <div class="nql-ritual-session">
            <header class="nql-ritual-session-header">
              ${ritualArt(true)}
              <div class="nql-ritual-session-heading">
                <p class="nql-ritual-eyebrow">Seu ponto de partida</p>
                <p class="nql-ritual-session-name">Ritual de Iniciação</p>
              </div>
              <button type="button" class="btn sec nql-ritual-quit" id="ritualQuit">Sair do Ritual</button>
            </header>
            <div class="nql-ritual-route">
              ${ritualSteps(step - 1, step - 1)}
              <div class="nq-exam-progresso" role="progressbar" aria-label="Progresso do Ritual" aria-valuemin="0" aria-valuemax="${RITUAL_LEN}" aria-valuenow="${step - 1}">
                <div style="width:${((step - 1) / RITUAL_LEN * 100).toFixed(1)}%"></div>
              </div>
            </div>
            <article class="nq-exam-questao">
              <h1 id="ritualQuestao" tabindex="-1">Questão ${step} de ${RITUAL_LEN}</h1>
              <p class="nq-exam-enunciado">${_ritualEsc(current.q || '')}</p>
              <div id="ritualOpts" class="nq-exam-opcoes">
                ${presentation.o.map((opt, i) => `<button type="button" class="nq-exam-opcao" data-i="${i}">
                  <span class="nq-exam-letra" aria-hidden="true">${letras[i]}</span><span>${_ritualEsc(opt)}</span></button>`).join('')}
              </div>
              <p id="ritualVeredito" class="nq-exam-veredito" role="status" aria-live="polite" tabindex="-1"></p>
            </article>
          </div>`, '#ritualQuestao');
        pagina.querySelector('#ritualQuit').addEventListener('click', sair);
        pagina.querySelectorAll('#ritualOpts button').forEach(b =>
          b.addEventListener('click', () => answer(Number(b.dataset.i), presentation), { once: true }));
      }

      function answer(escolha, presentation) {
        if (!currentPage() || ritualFinished) return;
        if (presentation !== currentPresentation || !Number.isInteger(escolha) || escolha < 0 || escolha >= presentation.o.length) return;
        const ans = presentation.a;
        const botoes = [...pagina.querySelectorAll('#ritualOpts button')];
        // Resposta única: desabilitar de verdade, não só para o mouse.
        if (botoes.some(b => b.disabled)) return;
        botoes.forEach(b => { b.disabled = true; });
        const isCorrect = escolha === ans;
        const marcar = (i, classe, texto) => {
          const b = botoes[i];
          if (!b) return;
          b.classList.add('nq-exam-opcao-' + classe);
          b.lastElementChild.insertAdjacentHTML('beforeend', `<strong class="nq-exam-marca">${texto}</strong>`);
        };
        marcar(ans, 'certa', isCorrect ? 'Sua escolha — correta' : 'Resposta correta');
        if (!isCorrect) marcar(escolha, 'errada', 'Sua escolha');
        pagina.querySelector('#ritualVeredito').textContent = isCorrect ? 'Correto.' : `Incorreto. A resposta certa é a ${letras[ans]}.`;
        ritualResults.push({
          qid: current.qid || current.id, isCorrect,
          authoredChoice: window.NQAnswers ? window.NQAnswers.originalIndex(presentation, escolha) : escolha,
          optionId: window.NQAnswers ? window.NQAnswers.optionId(presentation, escolha) : null
        });
        if (isCorrect) {
          correctCount++;
          if (band === 'hard') hardCorrect++;
          if (typeof playSound === 'function') playSound('correct');
          band = (band === 'easy') ? 'medium' : 'hard';
        } else {
          if (typeof playSound === 'function') playSound('wrong');
          band = (band === 'hard') ? 'medium' : 'easy';
        }
        const veredito = pagina.querySelector('#ritualVeredito');
        veredito.insertAdjacentHTML('afterend', `<div class="nq-exam-acoes"><button type="button" class="btn gold" id="ritualNext">${step >= RITUAL_LEN ? 'Ver resultado' : 'Próxima questão'}</button></div>`);
        const next = pagina.querySelector('#ritualNext');
        next.addEventListener('click', nextQuestion, { once: true });
        _minigameFocar(veredito);
        // Quando só a correção cabe, revele a ação sem perder o foco nem
        // deslocar a página se ambos já estiverem visíveis.
        const bottom = next.getBoundingClientRect().bottom;
        if (bottom > window.innerHeight && bottom - veredito.getBoundingClientRect().top <= window.innerHeight) {
          next.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
        }
      }

      function recommend() {
        let rec;
        if (correctCount <= 2) rec = 'easy';
        else if (correctCount <= 5) rec = 'normal';
        else if (correctCount <= 7) rec = 'hard';
        else rec = 'hardcore';
        if ((rec === 'hard' || rec === 'hardcore') && hardFaced === 0) rec = 'normal';
        if (rec === 'hardcore' && hardCorrect < 2) rec = 'hard';
        return rec;
      }

      function showResult() {
        if (!currentPage() || ritualFinished) return;
        ritualFinished = true;
        const rec = recommend();
        try {
          _minigameProgressStorage(binding).setItem('nefroquest-recommended-difficulty', rec);
          _minigameProgressStorage(binding).setItem('nefroquest-ritual-done', String(Date.now()));
        } catch (e) {}
        if (!currentPage()) return;
        // PED-3B: semear FSRS com o resultado de cada questão do Ritual
        if (typeof updateSRData === 'function') {
          ritualResults.forEach(r => { if (r.qid && currentPage()) updateSRData(r.qid, r.isCorrect); });
        }
        if (!currentPage()) return;
        const LABEL = { easy: 'Fácil', normal: 'Médio', hard: 'Difícil', hardcore: 'Hardcore' };
        if (typeof playSound === 'function') playSound('levelup');
        desenhar(`
          <div class="nql-ritual-result nql-ritual-layout">
            <div class="nql-ritual-copy">
              <p class="nql-ritual-eyebrow">Seu ponto de partida</p>
              <h1 id="ritualTitulo" tabindex="-1">Ritual concluído</h1>
              <p>Você acertou <strong>${correctCount} de ${step}</strong>.</p>
              ${ritualSteps(step)}
              <p>Dificuldade recomendada para sua jornada:</p>
              <p class="nq-ritual-recomendacao">${LABEL[rec]}</p>
              <div class="nq-exam-acoes">
                <button type="button" class="btn gold" id="ritualGo">Iniciar jornada nesse nível</button>
                <button type="button" class="btn sec" id="ritualSair">Voltar (a recomendação fica salva)</button>
              </div>
            </div>
            ${ritualArt()}
          </div>`, '#ritualTitulo');
        pagina.querySelector('#ritualGo').addEventListener('click', () => {
          if (!currentPage()) return;
          sair();
          if (typeof startNewFromWelcome === 'function') startNewFromWelcome();
        });
        pagina.querySelector('#ritualSair').addEventListener('click', sair);
      }

      showIntro();
    }
    window.openRitual = openRitual;
    // forgeBtn agora usa data-action="showMobileActionConfirm" data-arg="forge" no HTML
    ui.bonusBtn.addEventListener('click',buyBonusQuestion);
    if (ui.boardBtn) ui.boardBtn.addEventListener('click',()=>{ renderBoard().catch(() => {}); ui.boardModal.classList.remove('hidden'); });
    ui.closeBoard.addEventListener('click',()=>ui.boardModal.classList.add('hidden'));
    const boardRefreshBtn = document.getElementById('boardRefresh');
    if (boardRefreshBtn) boardRefreshBtn.addEventListener('click', () => { renderBoard(true); });

    // Sistema de Registro de Nome
    function saveScore() {
      const playerName = document.getElementById('playerName').value.trim() || 'Anônimo';
      state.lastSubmittedName = playerName;
      
      if (pendingScore) {
        boardPush(pendingScore.score, pendingScore.level, playerName, pendingScore.origin);
        pendingScore = null;
      }
      
      document.getElementById('nameModal').classList.remove('show');
      finishGameUI();
    }
    
    function skipSaveScore() {
      if (pendingScore) {
        boardPush(pendingScore.score, pendingScore.level, 'Anônimo', pendingScore.origin);
        pendingScore = null;
      }
      
      document.getElementById('nameModal').classList.remove('show');
      finishGameUI();
    }
    
    function showSessionWrongAnswers() {
      document.querySelectorAll('.session-review-popup').forEach(el => el.remove());
      const requiresRevisions = ['NQ_REQUIRES_QUESTION_REVISIONS', 'NQQuestionRevisions', 'NQQuestionRevisionManifest',
        'NQQuestionRevisionHistory', 'questionRevisionCatalog'].some(key => typeof window[key] !== 'undefined');
      const catalog = window.NQQuestionRevisions && window.NQQuestionRevisionManifest && window.NQQuestionRevisionHistory
        && typeof window.questionRevisionCatalog?.resolve === 'function' ? window.questionRevisionCatalog : null;
      const wrongs = _sessionWrongAnswers.map(wrong => {
        if (!requiresRevisions) return wrong;
        const { chosen, authoredChoice, selectedOptionId, answerEventId, questionRevisionBinding, ...question } = wrong;
        const checked = catalog?.inspect(question, { profile: 'main', ...(questionRevisionBinding !== undefined ? { binding: questionRevisionBinding } : {}) });
        const q = checked?.status === 'known' ? checked.value.question : null;
        if (!q) return null;
        const hasChoice = Number.isInteger(chosen) && chosen >= 0 && chosen < q.o.length;
        if (!hasChoice) {
          if (authoredChoice !== undefined || selectedOptionId !== undefined) return null;
          return { ...q, revision: checked.value };
        }
        if (chosen === q.a ||
            (authoredChoice !== undefined && authoredChoice !== window.NQAnswers?.originalIndex(q, chosen)) ||
            (selectedOptionId !== undefined && selectedOptionId !== window.NQAnswers?.optionId(q, chosen))) return null;
        return { ...q, chosen, revision: checked.value };
      });
      if (!wrongs.length) return;
      const revisionNotice = (revision, hasChoice) => {
        if (!revision?.historical) return '';
        const current = catalog?.current(revision.binding.qid, 'main')?.source;
        return `<aside class="nqreview-unrecorded" data-question-revision="historical">
          <p>Avaliação registrada na versão ${escapeHtml(revision.release)}. ${hasChoice ? 'A escolha e o resultado daquela resposta foram preservados.' : 'O conteúdo dessa versão foi preservado; a alternativa escolhida não está disponível.'}</p>
          ${current ? `<details><summary>Conteúdo atual, separado da avaliação registrada</summary><p>${escapeHtml(current.q)}</p>
            <ol>${current.o.map((text, index) => `<li>${escapeHtml(text)}${index === current.a ? ' <strong>Resposta correta atual</strong>' : ''}</li>`).join('')}</ol>
            <p>${escapeHtml(current.e || '')}</p></details>` : ''}</aside>`;
      };
      const optLetters = ['A','B','C','D'];
      const modal = document.createElement('div');
      modal.className = 'modal show session-review-popup';
      modal.setAttribute('role', 'presentation');
      modal.innerHTML = `
        <section class="nqreview-card" aria-describedby="sessionReviewCount">
          <header class="nqreview-header">
            <div class="nqreview-emblem" aria-hidden="true"><svg viewBox="0 0 64 64"><path class="nqreview-emblem-ring" d="M32 3 40 8 49 9 54 18 61 25 58 35 58 44 48 49 42 58 32 57 22 58 16 49 6 44 6 35 3 25 10 18 15 9 24 8Z"/><path d="M41 24a11 11 0 1 0 2 9M43 17v8h-8"/><path d="M32 26v7l4 3"/></svg></div>
            <h2 id="sessionReviewTitle">Erros da Jornada</h2>
            <p id="sessionReviewCount">${wrongs.length} ${wrongs.length>1?'questões erradas':'questão errada'} nesta sessão</p>
          </header>
          <div class="modal-scroll-body nqreview-reading" role="region" tabindex="0" aria-label="Revisão dos erros da sessão">
            ${wrongs.map((q, qi) => {
              if (!q) return `<article class="nqreview-question-card"><p class="nqreview-unrecorded" role="alert">A revisão desta resposta está indisponível. O registro original foi preservado.</p></article>`;
              const opts = Array.isArray(q.o) ? [...q.o] : [];
              const hasChoice = Number.isInteger(q.chosen) && q.chosen >= 0 && q.chosen < opts.length;
              return `<article class="nqreview-question-card" aria-labelledby="sessionReviewQuestion${qi}">
                <p class="nqreview-index">Questão ${qi+1} de ${wrongs.length}</p>
                ${revisionNotice(q.revision, hasChoice)}
                <h3 class="nqreview-question" id="sessionReviewQuestion${qi}">${escapeHtml(q.q)}</h3>
                <ol class="nqreview-options" aria-label="Alternativas">
                  ${opts.map((o, i) => {
                    const isCorrect = i === q.a;
                    const isChosen = hasChoice && i === q.chosen;
                    return `<li class="nqreview-option${isCorrect?' is-correct':''}${isChosen?' is-chosen':''}" data-option-index="${i}">
                      <span class="nqreview-letter">${optLetters[i] || String(i+1)}</span>
                      <div class="nqreview-option-content">
                        ${isChosen || isCorrect ? `<div class="nqreview-statuses">${isChosen?'<span class="nqreview-status nqreview-status--chosen">Sua resposta</span>':''}${isCorrect?'<span class="nqreview-status nqreview-status--correct">Resposta correta</span>':''}</div>` : ''}
                        <p class="nqreview-option-text">${escapeHtml(o)}</p>
                      </div>
                    </li>`;
                  }).join('')}
                </ol>
                ${!hasChoice ? '<p class="nqreview-unrecorded">A alternativa escolhida não foi registrada nesta sessão.</p>' : ''}
                ${q.e ? `<section class="nqreview-explanation" aria-labelledby="sessionReviewExplanation${qi}"><h4 id="sessionReviewExplanation${qi}">Explicação</h4><p>${escapeHtml(q.e)}</p></section>` : ''}
              </article>`;
            }).join('')}
          </div>
          <footer class="nqreview-footer"><button class="btn gold" data-close-closest=".modal">Fechar</button></footer>
        </section>`;
      document.body.appendChild(modal);
      nqDialogo(modal, { painel: modal.querySelector('.nqreview-card') });
      modal.querySelector('.nqreview-reading').focus({ preventScroll: true });
    }

    function finishGameUI() {
      document.body.classList.add('rd-game-over');
      ui.question.textContent=`Fim da jornada! Pontos: ${state.score} • Nível: ${state.level}.`;
      ui.options.innerHTML='';
      const cost=bonusCost();
      if(state.gold>=cost && state.bonusUses < 1){
        ui.feedback.className='feedback';
        ui.feedback.textContent=`Você pode gastar ${cost} ouro para comprar 1 Pergunta Bônus e continuar a jornada com 1 vida.`;
        ui.bonusBtn.textContent=`Pergunta bônus (${cost} ouro)`;
        ui.bonusBtn.classList.remove('hidden');
      } else {
        ui.feedback.className='feedback';
        ui.feedback.textContent='Você ficou sem vidas. Junte mais ouro em outra corrida para comprar Perguntas Bônus.';
        ui.bonusBtn.classList.add('hidden');
      }
      // Botão de revisão de erros da sessão
      if (_sessionWrongAnswers.length > 0) {
        const reviewBtn = document.createElement('button');
        reviewBtn.className = 'btn sec';
        reviewBtn.style.cssText = 'margin-top:10px;width:100%;background:rgba(251,113,133,0.12);border-color:rgba(251,113,133,0.35);color:#fb7185;';
        reviewBtn.textContent = `📋 Revisar ${_sessionWrongAnswers.length} erro${_sessionWrongAnswers.length>1?'s':''} da jornada`;
        reviewBtn.onclick = showSessionWrongAnswers;
        ui.options.appendChild(reviewBtn);
      }
      // Botão compartilhar resultado
      const _shareBtn = document.createElement('button');
      _shareBtn.className = 'btn sec';
      _shareBtn.style.cssText = 'margin-top:8px;width:100%;';
      _shareBtn.textContent = '📤 Compartilhar Resultado';
      _shareBtn.onclick = () => _shareResult('campanha', { score: state.score, level: state.level, correct: state.correctTotal, total: state.correctTotal + _sessionWrongAnswers.length, pct: state.correctTotal > 0 ? Math.round((state.correctTotal/(state.correctTotal+_sessionWrongAnswers.length))*100) : 0 }, _shareBtn);
      ui.options.appendChild(_shareBtn);
      // Botões permanecem ativos após fim de jornada — popup informa o estado
      state.gameOver=true;
      // Esconder barra de status mobile quando jogo termina
      const _msbGO = document.getElementById('mobileStatusBar');
      if(_msbGO) _msbGO.classList.remove('active');
      renderRefs(["kdigo_ckd","kdigo_aki","kdigo_gn","kdigo_tx","dapa","empa"]);
      renderHUD();
      updateBadges(); renderBoard().catch(() => {});
      if (_fimPorDerrota()) showDefeatScreen();
    }

    /* Perder abria um formulário de ranking ou deixava só uma linha de texto.
     * O resumo vem antes: quanto a pessoa avançou, o que estudar e como voltar. */
    function showDefeatScreen() {
      document.getElementById('defeatScreen')?.remove();
      const proximoSelo = BADGES.find(badge => state.correctTotal < badge.required);
      const errosPorTema = {};
      _sessionWrongAnswers.forEach(q => {
        const nome = window.NQ_CAT_LABELS?.[q.c || q.cat]?.replace(/^[^\p{L}]+/u, '');
        if (nome) errosPorTema[nome] = (errosPorTema[nome] || 0) + 1;
      });
      const temas = Object.entries(errosPorTema).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([nome]) => nome);
      const cost = bonusCost();
      const podeBonus = state.gold >= cost && state.bonusUses < 1;
      const erros = _sessionWrongAnswers.length;
      const totalVidas = effectiveMaxLives();
      const retrato = document.getElementById('heroImg')?.getAttribute('src');
      const selos = BADGES.filter(badge => state.correctTotal >= badge.required).length;
      const faltam = proximoSelo ? proximoSelo.required - state.correctTotal : 0;
      const progresso = Math.max(0, Math.min(100, state.correctTotal));
      const modal = document.createElement('div');
      modal.id = 'defeatScreen';
      modal.className = 'nqnarr-overlay nqdefeat-overlay';
      modal.setAttribute('role', 'presentation');
      modal.innerHTML = `
        <section class="nqnarr-card nqdefeat-card">
          <div class="nqnarr-reading" role="region" tabindex="0" aria-label="Resumo da jornada">
            <button class="nqnarr-close" data-remove-id="defeatScreen" aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
            <div class="nqdefeat-heading">
              <div class="nqdefeat-scene" aria-hidden="true">
                ${retrato ? `<img src="${escapeHtml(retrato)}" alt="" width="176" height="176">` : ''}
                <i></i><i></i><i></i>
              </div>
              <div class="nqdefeat-result">
                <p class="nqnarr-chapter">Fim da jornada</p>
                <h2 id="nqDefeatTitle">Derrota</h2>
                <p class="nqdefeat-lives">
                  <span class="nqdefeat-hearts" aria-hidden="true">${'<span><svg viewBox="0 0 24 24"><path d="M12 21 4 13C-2 6 6 0 12 6 18 0 26 6 20 13Z"/></svg></span>'.repeat(totalVidas)}</span>
                  <span class="nq-sr-only">As vidas acabaram.</span>
                  <span>0 de ${totalVidas} ${totalVidas === 1 ? 'vida' : 'vidas'}</span>
                </p>
                <dl class="nqdefeat-stats">
                  <div><dt>Nível</dt><dd>${state.level}</dd></div>
                  <div><dt>Pontos</dt><dd>${state.score.toLocaleString('pt-BR')}</dd></div>
                </dl>
              </div>
            </div>
            <div class="nqdefeat-recap">
              <p class="nqdefeat-progress"><span><strong>${state.correctTotal}</strong> de 100 acertos</span><span>${selos} de ${BADGES.length} selos</span></p>
              <ol class="nqdefeat-path" aria-label="Selos da jornada" style="--nqdefeat-fill:${progresso}%">
                ${BADGES.map(badge => {
                  const obtido = state.correctTotal >= badge.required;
                  return `<li class="${obtido ? 'is-earned' : badge === proximoSelo ? 'is-next' : ''}">
                    <img src="assets/badges/badge${badge.id}-384.webp" width="56" height="56" alt="">
                    <span class="nq-sr-only">${escapeHtml(badge.name)}, ${obtido ? 'conquistado' : 'não alcançado'}, </span>${badge.required}<span class="nq-sr-only"> acertos</span>
                  </li>`;
                }).join('')}
              </ol>
              ${proximoSelo ? `<p class="nqdefeat-next">${faltam === 1 ? 'Faltou 1 acerto' : 'Faltaram ' + faltam} para o selo <strong>${escapeHtml(proximoSelo.name)}</strong>.</p>` : ''}
              ${temas.length ? `<p class="nqdefeat-topics"><span>Temas para revisar</span>${temas.map(escapeHtml).join(' · ')}</p>` : ''}
            </div>
            <footer class="nqnarr-footer nqdefeat-actions">
              <button class="nqnarr-primary" data-defeat="restart"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v7h7M3 11a9 9 0 1 1 2 7"/></svg>Tentar de novo</button>
              ${erros ? `<button class="nqdefeat-secondary" data-defeat="review"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/></svg>Revisar ${erros} ${erros > 1 ? 'erros' : 'erro'}</button>` : ''}
              ${podeBonus ? `<button class="nqdefeat-secondary" data-defeat="bonus">Usar pergunta bônus (${cost} ouro)</button>` : ''}
              <button class="nqdefeat-secondary" data-defeat="ranking">${pendingScore ? 'Registrar no ranking' : 'Ver ranking'}</button>
            </footer>
          </div>
        </section>`;
      modal.addEventListener('click', event => {
        const acao = event.target.closest('[data-defeat]')?.dataset.defeat;
        if (!acao) return;
        if (acao === 'review') { showSessionWrongAnswers(); return; }
        modal.remove();
        if (acao === 'restart') ui.newBtn.click();
        else if (acao === 'bonus') ui.bonusBtn.click();
        else if (pendingScore) _abrirRegistroDeNome();
        else ui.boardBtn?.click();
      });
      document.body.appendChild(modal);
      const painel = modal.querySelector('.nqdefeat-card');
      const resumo = painel.querySelector('.nqnarr-reading');
      nqRolagemPorTeclado(resumo);
      nqDialogo(modal, { painel });
      // Em telas baixas o botão pode ficar abaixo da dobra. Comece pelo resumo visível.
      if (painel.querySelector('[data-defeat="restart"]').getBoundingClientRect().bottom > painel.getBoundingClientRect().bottom) {
        resumo.focus({ preventScroll: true });
      }
    }
