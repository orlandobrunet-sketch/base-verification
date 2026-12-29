/**
 * NefroQuest — Lúmen Vivo / Página 2: Átrio da Jornada
 * Camada exclusivamente visual e de acessibilidade. A lógica do jogo permanece em game.js.
 */
(function initLumenAtrium() {
  'use strict';

  const ROUTE_COPY = {
    modes: 'Alterne entre a jornada principal, treinos, prova e desafios rápidos.',
    dashboard: 'Leia seus pontos fortes, lacunas e evolução por competência.',
    ritual: 'Responda ao ritual para receber uma dificuldade inicial recomendada.',
    ranking: 'Compare constância, nível e pontuação com outros exploradores.',
    library: 'Consulte referências e materiais para aprofundar o raciocínio clínico.'
  };

  const DEFAULT_STATUS = 'Explore uma rota sem perder o fio da sua jornada.';

  function ready(callback) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', callback, { once: true });
      return;
    }
    callback();
  }

  // Preferência visual deste navegador, fora do progresso e da sincronização.
  const key = 'nq-experience-v1';
  const entry = new URL(location.href);
  const mode = entry.searchParams.get('modo');
  const explicitMode = mode === 'jogo' || mode === 'estudo';
  const shortcut = window.__nqShortcut;
  const pendingGoogle = shortcut === 'pending-google';
  if (!pendingGoogle) delete window.__nqShortcut;
  let rapid = shortcut === 'rapidquiz';
  let study = mode === 'estudo' || shortcut === 'study';
  let hasPreference = false;
  // A sugestão do Ritual pertence à aba em que a pessoa fez a primeira escolha.
  let choiceInOtherTab = null;
  function remember() {
    choiceInOtherTab = null;
    hasPreference = true;
    try { localStorage.setItem(key, study ? 'study' : 'journey'); } catch { /* Somente nesta aba. */ }
  }
  function readPreference() {
    try {
      const saved = localStorage.getItem(key);
      if (saved !== 'study' && saved !== 'journey') return false;
      hasPreference = true;
      study = saved === 'study';
      return true;
    } catch { return false; }
  }
  if (explicitMode || (shortcut && !pendingGoogle)) {
    // Consumir só a escolha explícita. Login, pagamento e fragmento continuam intactos.
    remember();
    if (explicitMode) {
      entry.searchParams.delete('modo');
      try { history.replaceState(history.state, '', entry); } catch { /* Histórico indisponível. */ }
    }
  } else readPreference();
  // A outra aba pode ter concluído o primeiro acesso enquanto o Portal estava aberto.
  // Leia a escolha na entrada. Nunca substitua uma decisão ou uma atividade nesta aba.
  function acceptFirstChoice() {
    if (!window.NQExperience.needsChoice || !readPreference()) return false;
    if (!study) choiceInOtherTab = window.authUser?.id;
    syncExperience();
    return true;
  }
  window.addEventListener('storage', event => {
    if (event.key !== key || event.storageArea !== localStorage) return;
    const inPortal = !document.getElementById('landingScreen')?.classList.contains('hidden');
    const choosing = window.NQModePicker?.choosingFirstMode;
    if (!inPortal && !choosing) return;
    if (acceptFirstChoice() && choosing) window.NQModePicker.finishFirstChoice();
  });
  window.NQExperience = Object.freeze({
    acceptFirstChoice,
    get study() { return study; },
    get needsChoice() { return !hasPreference && !rapid && !pendingGoogle; }
  });
  if (pendingGoogle) {
    window.addEventListener('nq-shortcut-ready', () => {
      rapid = !study && window.__nqShortcut === 'rapidquiz';
      delete window.__nqShortcut;
      syncShortcut();
    }, { once: true });
  }
  function dismissRapid() {
    rapid = false;
    delete window.__nqShortcut;
    try { sessionStorage.removeItem('nq-rapid-google'); } catch {}
  }
  if (rapid || pendingGoogle) {
    window._cancelRapidInvite = () => {
      const visible = rapid;
      dismissRapid();
      if (visible) syncShortcut();
    };
  }
  function syncShortcut() {
    const invite = document.getElementById('rapidShortcut');
    if (invite) invite.hidden = !rapid;
    invite?.dispatchEvent(new Event('nq-rapid-change'));
    const description = document.getElementById('nqExperienceDescription');
    if (description) description.textContent = window.NQExperience.needsChoice
      ? 'Entre na sua conta ou experimente como visitante. Depois, escolha entre Modo Jogo e Modo Estudo.'
      : study
      ? 'Questões comentadas, revisões e resumos por tema, sem o jogo.'
      : rapid ? 'Julgamento Rápido · Entre e escolha quando iniciar. O tempo só começa na primeira afirmação.'
        : 'Entre para continuar no Modo Jogo. Você pode mudar para o Modo Estudo quando quiser.';
  }
  function syncExperience() {
    document.documentElement.dataset.experience = study ? 'study' : 'journey';
    const original = document.getElementById('atriumMain');
    const desk = document.getElementById('directStudy');
    if (!desk || !original) return;
    desk.hidden = !study;
    original.hidden = study;
    syncShortcut();
    const screen = document.getElementById('welcomeScreen');
    const link = screen.querySelector('.nql-skip-link');
    if (link) {
      link.href = study ? '/jogar/#directStudy' : '/jogar/#atriumMain';
      link.textContent = study ? 'Ir para o estudo' : 'Ir para sua jornada';
    }
    const title = document.getElementById('portalTitle');
    // O Portal mantém a leitura limpa inclusive ao voltar com uma preferência salva.
    // Só o convite explícito para o jogo antecipa os retratos dos guardiões.
    const calm = study || (!rapid && mode !== 'jogo');
    document.documentElement.dataset.portal = calm ? 'study' : 'journey';
    if (title) {
      title.querySelector('span').textContent = calm ? 'Estude' : 'Os rins';
      title.querySelector('em').textContent = calm ? 'no seu ritmo.' : 'precisam de você.';
    }
    window.dispatchEvent(new Event('nq-experience-change'));
  }
  syncExperience();
  document.addEventListener('nq-select-mode', event => {
    if (event.detail !== 'study' && event.detail !== 'journey') return;
    const screen = document.getElementById('welcomeScreen');
    if (!screen.contains(event.target) || screen.classList.contains('hidden')) return;
    const changed = study !== (event.detail === 'study');
    study = event.detail === 'study';
    const first = window.NQExperience.needsChoice;
    remember();
    if (!changed && !first) return;
    if (changed) {
      dismissRapid();
      window.closeGameModesPopup?.();
    }
    syncExperience();
    const main = document.getElementById(study ? 'directStudy' : 'atriumMain');
    main.focus({ preventScroll: true });
    screen.scrollTop = 0;
  });
  // Sem suporte ao diálogo nativo ou sem o arquivo do seletor, mantenha a troca direta.
  document.addEventListener('DOMContentLoaded', () => {
    // Aguarde os dois scripts antes de liberar a alternativa direta.
    document.querySelectorAll('[data-choose-mode]').forEach(button => { button.disabled = false; });
    if (!rapid && !pendingGoogle) return;
    const invite = document.getElementById('rapidShortcut');
    if (!invite) return;
    const start = invite.querySelector('[data-action]');
    start.disabled = typeof window.showStandaloneMinigame !== 'function' ||
      typeof RAPID_QUIZ_QUESTIONS === 'undefined' || !RAPID_QUIZ_QUESTIONS.length;
    if (start.disabled) {
      document.getElementById('rapidTiming').textContent = 'O desafio não carregou. Tente abrir o atalho novamente mais tarde.';
    }
    // Ao sair do desafio, devolver o foco ao botão inclusive em navegadores de toque.
    start.addEventListener('click', () => start.focus({ preventScroll: true }));
    invite.querySelector('[data-dismiss-rapid]').addEventListener('click', () => {
      dismissRapid();
      syncShortcut();
      document.getElementById('atriumMain').focus({ preventScroll: true });
    });
  }, { once: true });
  document.addEventListener('click', event => {
    const button = event.target.closest?.('[data-choose-mode]');
    if (!button || event.defaultPrevented || button.hasAttribute('aria-haspopup')) return;
    button.dispatchEvent(new CustomEvent('nq-select-mode', {
      bubbles: true, detail: study ? 'journey' : 'study'
    }));
  });

  // A sessão pertence ao estudo. O atalho nunca grava no histórico nem na Jornada.
  function initStudyResume(screen) {
    const desk = document.getElementById('directStudy');
    const resume = document.getElementById('studyDeskResume');
    if (!desk || !resume) return;
    const title = resume.querySelector('strong');
    const detail = resume.querySelector('span');
    const meter = resume.querySelector('progress');
    const atlas = desk.querySelector('.nq-atlas-preview');
    const summary = desk.querySelector('.nq-atlas-summary');
    function refreshAtlas() {
      atlas.replaceChildren();
      summary.textContent = 'Acertos por área';
      try {
        const skills = window.getCoreSkillsStats(window.getDetailedStats());
        const preview = window.NQDashboardSkills.preview(skills);
        atlas.innerHTML = preview.graph;
        summary.textContent = preview.caption;
      } catch { /* O acesso ao painel independe dos dados do histórico. */ }
    }
    const status = desk.querySelector('[role="status"]');
    const start = desk.querySelector('[data-action="openDirectedStudy"]');
    let pending, preview;
    const visible = () => study && !desk.hidden && !screen.classList.contains('hidden')
      && !desk.closest('[inert]') && !document.hidden;
    function refresh() {
      pending = null;
      resume.removeAttribute('aria-busy');
      status.textContent = '';
      preview = null;
      if (!visible()) {
        atlas.replaceChildren();
        summary.textContent = 'Acertos por área';
        return;
      }
      refreshAtlas();
      const session = window.getStudyResumePreview?.();
      preview = session;
      const lostFocus = !session && document.activeElement === resume;
      resume.hidden = !session;
      resume.classList.toggle('nq-study-primary', !!session);
      start.classList.toggle('nq-study-primary', !session);
      if (!session) {
        if (lostFocus) start.focus({ preventScroll: true });
        return;
      }
      meter.max = session.total;
      meter.value = session.answered;
      title.textContent = session.final ? 'Ver última correção' : 'Retomar estudo';
      detail.textContent = session.final ? 'Confira o resultado da sessão.' :
        'Você respondeu ' + session.answered + ' de ' + session.total;
    }
    resume.addEventListener('click', async () => {
      if (pending || !visible() || resume.hidden) return;
      const session = preview;
      if (!session?.current()) {
        refresh();
        status.textContent = 'A sessão mudou. Confira onde continuar.';
        return;
      }
      const ticket = {};
      pending = ticket;
      const current = () => pending === ticket && visible() && !document.getElementById('nqDashboard') && session.current();
      resume.setAttribute('aria-busy', 'true');
      detail.textContent = 'Carregando questões…';
      try {
        await window._loadTopics();
        if (current() && window.resumeSavedStudyMode()) return;
      } catch {
        // Permite tentar novamente e mantém a cópia original em caso de falha.
      } finally {
        if (pending === ticket) {
          const failed = visible() && !document.querySelector('#studyModePage, #studyRevisionHold');
          const changed = failed && !session.current();
          refresh();
          if (failed) status.textContent = changed
            ? 'A sessão mudou. Confira onde continuar.'
            : 'Não foi possível retomar. Tente novamente ou escolha outra área.';
        }
      }
    });
    // Abrir a escolha já cancela a retomada, mesmo se o usuário só fechar o seletor.
    screen.addEventListener('nq-mode-picker-open', () => { if (pending) refresh(); });
    // Sair para outra tela durante a carga cancela a intenção de retomar.
    const observer = new MutationObserver(refresh);
    observer.observe(screen, { attributes: true, attributeFilter: ['class', 'inert'] });
    window.addEventListener('nq-experience-change', refresh);
    // O primeiro pageshow pode chegar depois do clique. Só atualize ao voltar do cache.
    window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('storage', event => {
      if (event.key === 'nefroquest-detailed-stats' && visible()) refreshAtlas();
      if (event.key === null || event.key === 'nefroquest-study-state') {
        const cancelled = pending && visible();
        refresh();
        if (cancelled) status.textContent = 'A sessão mudou em outra aba. Confira onde continuar.';
      }
    });
    window.NQPilot?.onContextChange?.(refresh);
    refresh();
  }

  // Um convite na própria página, sem modal nem mudança automática de modo.
  // A confirmação por e-mail pode acontecer bem depois da criação da conta.
  function initRitualInvite(screen, journey) {
    const anchor = journey?.querySelector('.nql-atrium__resume-shell');
    if (!anchor) return;
    let invitation = null;
    let owner = null;
    function remove() {
      invitation?.remove();
      invitation = owner = null;
    }
    function firstLogin(user) {
      const signedIn = Date.parse(user.last_sign_in_at);
      const joined = Date.parse(user.email_confirmed_at || user.confirmed_at || user.created_at);
      // A confirmação pode ter ocorrido em outro navegador. O primeiro dia
      // conta a partir dela, sem renovar o convite a cada login com senha.
      const age = Date.now() - joined;
      return age >= -5 * 60000 && age < 24 * 60 * 60000 &&
        signedIn >= joined - 5 * 60000 && signedIn <= Date.now() + 5 * 60000;
    }
    function refresh() {
      const user = window.authUser;
      if (!user?.id || study || rapid || screen.dataset.journeyState === 'saved' ||
          screen.classList.contains('hidden') || journey.hidden) return remove();
      if (owner === user.id) return;
      remove();
      if (choiceInOtherTab === user.id || !firstLogin(user) || !hasPreference || document.hidden || screen.inert ||
          typeof window.openRitual !== 'function' ||
          window._paymentHasPriority?.() || document.querySelector(
            'dialog[open], #authModal.show, #nqSaveRecovery, #cloudProgressConflict, #updatePasswordModal[aria-hidden=false]'
          )) return;
      const marker = 'nq-ritual-offered:' + user.id;
      try {
        const progress = window.nqProgressStorage?.() || localStorage;
        if (localStorage.getItem(marker) || progress.getItem('nefroquest-ritual-done') ||
            progress.getItem('nefroquest-recommended-difficulty')) return;
        localStorage.setItem(marker, '1');
      } catch { return; }
      owner = user.id;
      invitation = document.createElement('div');
      invitation.setAttribute('role', 'group');
      invitation.id = 'welcomeRitualInvite';
      invitation.setAttribute('aria-labelledby', 'ritualInviteTitle');
      invitation.innerHTML = `
        <strong id="ritualInviteTitle">Qual dificuldade escolher?</strong>
        <p>Responda a 8 questões e descubra por onde começar, sem afetar sua pontuação.</p>
        <button type="button" class="nq-experience-link">Fazer o Ritual de iniciação
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>
        </button>
        <button type="button" class="nq-experience-link">Agora não</button>`;
      const start = invitation.querySelector('button');
      invitation.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button || !invitation?.contains(button) || owner !== window.authUser?.id) return;
        remove();
        anchor.querySelector('[data-action="startNewFromWelcome"]').focus({ preventScroll: true });
        if (button === start) window.openRitual();
      });
      anchor.after(invitation);
    }
    let frame;
    function schedule() {
      if (frame) return;
      frame = requestAnimationFrame(() => { frame = null; refresh(); });
    }
    // O script do Ritual vem depois do Átrio na lista de scripts defer.
    document.addEventListener('DOMContentLoaded', schedule, { once: true });
    window.addEventListener('nq-account-changed', schedule);
    window.addEventListener('nq-experience-change', schedule);
    window.addEventListener('nq-progress-dialog-closed', schedule);
    document.addEventListener('visibilitychange', schedule);
    document.addEventListener('close', schedule, true);
    new MutationObserver(schedule).observe(screen, {
      attributes: true, attributeFilter: ['class', 'inert', 'data-journey-state']
    });
    schedule();
  }

  ready(() => {
    const screen = document.getElementById('welcomeScreen');
    if (!screen || screen.dataset.nqUi !== 'lumen') return;

    const journey = document.getElementById('atriumMain');
    const skipLink = screen.querySelector('.nql-skip-link');
    const savedInfo = document.getElementById('welcomeSavedInfo');
    const continueButton = document.getElementById('welcomeContinueBtn');
    const status = document.getElementById('atriumRouteStatus');
    const routeList = screen.querySelector('.nql-atrium__route-list');

    // Reserve the tallest help message without moving routes on hover or focus.
    const statusRow = status?.parentElement;
    if (statusRow) {
      for (const copy of new Set([DEFAULT_STATUS, ...Object.values(ROUTE_COPY)])) {
        const measure = document.createElement('p');
        measure.className = 'nql-atrium__route-measure';
        measure.setAttribute('aria-hidden', 'true');
        measure.dataset.routeCopy = copy;
        statusRow.appendChild(measure);
      }
    }

    let currentRoute = null;

    function isRendered(element) {
      if (!element) return false;
      const style = window.getComputedStyle(element);
      return style.display !== 'none' && style.visibility !== 'hidden';
    }

    function syncJourneyState() {
      const hasSavedJourney = isRendered(savedInfo) || isRendered(continueButton);
      screen.dataset.journeyState = hasSavedJourney ? 'saved' : 'fresh';
    }

    function syncScreenState() {
      const isHidden = screen.classList.contains('hidden');
      screen.setAttribute('aria-hidden', String(isHidden));
      if (!isHidden) window.requestAnimationFrame(syncJourneyState);
    }

    function setRoute(route) {
      if (!route || !status) return;
      currentRoute?.classList.remove('is-current');
      currentRoute = route;
      currentRoute.classList.add('is-current');
      status.textContent = ROUTE_COPY[route.dataset.atriumRoute] || DEFAULT_STATUS;
    }

    function clearRoute(route) {
      if (!route || route !== currentRoute) return;
      route.classList.remove('is-current');
      currentRoute = null;
      if (status) status.textContent = DEFAULT_STATUS;
    }

    skipLink?.addEventListener('click', (event) => {
      event.preventDefault();
      const main = study ? document.getElementById('directStudy') : journey;
      history.replaceState(null, '', '/jogar/#' + main.id);
      main?.focus({ preventScroll: true });
      main?.scrollIntoView({ block: 'start', behavior: 'auto' });
    });

    routeList?.addEventListener('pointerover', (event) => {
      const route = event.target.closest('[data-atrium-route]');
      if (route && routeList.contains(route)) setRoute(route);
    });

    routeList?.addEventListener('pointerout', (event) => {
      const route = event.target.closest('[data-atrium-route]');
      if (!route || route.contains(event.relatedTarget)) return;
      clearRoute(route);
    });

    routeList?.addEventListener('focusin', (event) => {
      const route = event.target.closest('[data-atrium-route]');
      if (route && routeList.contains(route)) setRoute(route);
    });

    routeList?.addEventListener('focusout', (event) => {
      const route = event.target.closest('[data-atrium-route]');
      if (!route || route.contains(event.relatedTarget)) return;
      clearRoute(route);
    });

    const screenObserver = new MutationObserver(syncScreenState);
    screenObserver.observe(screen, { attributes: true, attributeFilter: ['class'] });

    const journeyObserver = new MutationObserver(syncJourneyState);
    if (savedInfo) journeyObserver.observe(savedInfo, { attributes: true, attributeFilter: ['style', 'class'] });
    if (continueButton) journeyObserver.observe(continueButton, { attributes: true, attributeFilter: ['style', 'class'] });

    syncScreenState();
    syncJourneyState();
    initRitualInvite(screen, journey);
    initShowcase(screen);
    initStudyResume(screen);
  });

  // A vitrine alterna a cada 7 s. Só a ação que muda com o slide precisa
  // ficar imóvel sob o ponteiro. As setas e os indicadores são permanentes.
  function initShowcase(screen) {
    const root = document.getElementById('atriumShowcase');
    if (!root) return;
    const allSlides = [...root.querySelectorAll('[data-showcase-slide]')];
    const allDots = [...root.querySelectorAll('[data-showcase-go]')];
    let slides = [], dots = [];
    const toggle = root.querySelector('[data-showcase-toggle]');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let index = 0, timer = 0, paused = reduced.matches, manuallyPaused = false;
    let hoveringAction = false, focused = false;

    function show(next) {
      index = (next + slides.length) % slides.length;
      slides.forEach((slide, i) => {
        const current = i === index;
        slide.hidden = !current;
        slide.classList.toggle('is-current', current);
      });
      dots.forEach((dot, i) => i === index ? dot.setAttribute('aria-current', 'true') : dot.removeAttribute('aria-current'));
    }
    function running() {
      return !study && !paused && !hoveringAction && !focused && !document.hidden &&
        !screen.hidden && !screen.inert && !screen.classList.contains('hidden');
    }
    function schedule() {
      clearTimeout(timer);
      if (running()) timer = setTimeout(() => { show(index + 1); schedule(); }, 7000);
    }
    function syncToggle() {
      root.dataset.showcasePaused = String(paused);
      toggle?.setAttribute('aria-pressed', String(paused));
      toggle?.setAttribute('aria-label', paused ? 'Retomar a apresentação dos modos' : 'Pausar a apresentação dos modos');
    }

    root.addEventListener('click', event => {
      const step = event.target.closest('[data-showcase-step]');
      const go = event.target.closest('[data-showcase-go]');
      if (step) show(index + Number(step.dataset.showcaseStep));
      else if (go) {
        show(dots.indexOf(go));
        // No Safari um toque não entrega o foco ao ponto. Permite continuar pelas setas.
        if (event.detail > 0) go.focus({ preventScroll: true });
      }
      else if (event.target.closest('[data-showcase-toggle]')) {
        paused = !paused;
        manuallyPaused = paused;
        focused = false;
        syncToggle();
      }
      else return;
      // Um clique ou toque deixa o foco no controle em alguns navegadores.
      if (event.detail > 0) focused = false;
      schedule();
    });
    root.querySelectorAll('.nql-showcase__cta').forEach(action => {
      action.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch') return;
        hoveringAction = true;
        schedule();
      });
      action.addEventListener('pointerleave', () => { hoveringAction = false; schedule(); });
    });
    root.addEventListener('focusin', event => {
      focused = event.target.matches('.nql-showcase__cta, :focus-visible');
      schedule();
    });
    root.addEventListener('focusout', event => { if (!root.contains(event.relatedTarget)) { focused = false; schedule(); } });
    root.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (!event.target.closest('.nql-showcase__dots')) return;
      event.preventDefault();
      show(index + (event.key === 'ArrowRight' ? 1 : -1));
      dots[index]?.focus();
    });
    reduced.addEventListener?.('change', () => {
      paused = manuallyPaused || reduced.matches;
      syncToggle();
      schedule();
    });
    document.addEventListener('visibilitychange', schedule);
    new MutationObserver(schedule).observe(screen, { attributes: true, attributeFilter: ['class', 'hidden', 'inert'] });
    function refreshModes() {
      const allowed = !!window.canEnterChamber?.();
      const current = allowed && !slides.includes(allSlides[0]) && !focused && !hoveringAction
        ? allSlides[0] : slides[index];
      slides = [];
      dots = [];
      allSlides.forEach((slide, i) => {
        const excluded = (slide.dataset.showcaseSlide === 'balance' && !allowed) ||
          (slide.dataset.showcaseSlide === 'rapid' && rapid);
        allDots[i].hidden = excluded;
        if (excluded) {
          slide.hidden = true;
          slide.classList.remove('is-current');
          allDots[i].removeAttribute('aria-current');
        } else {
          slides.push(slide);
          dots.push(allDots[i]);
        }
      });
      slides.forEach((slide, i) => slide.setAttribute('aria-label',
        (i + 1) + ' de ' + slides.length + ': ' + dots[i].getAttribute('aria-label')));
      if (!slides.includes(current)) hoveringAction = focused = false;
      show(Math.max(0, slides.indexOf(current)));
      schedule();
    }
    window.addEventListener('nq-chamber-access', refreshModes);
    window.addEventListener('nq-experience-change', schedule);
    // Evite oferecer o Julgamento duas vezes. Ao dispensar o convite, a vitrine volta ao normal.
    if (rapid || pendingGoogle) document.getElementById('rapidShortcut')?.addEventListener('nq-rapid-change', refreshModes);
    refreshModes();
    syncToggle();
  }
})();
