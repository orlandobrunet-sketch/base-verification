/* NefroQuest · Atlas Vivo — progressive interactions */
(function () {
  'use strict';

  var root = document.documentElement;
  var nav = document.getElementById('nav');
  var boss = document.querySelector('.boss');
  var finale = document.querySelector('.finale');
  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduced = reduceQuery.matches;
  var bossVisible = false;
  var finaleVisible = false;
  var scrollTicking = false;

  // Ao expandir no fim da página, mantenha o link do autor ao alcance do toque.
  var credit = document.querySelector('.footer-credit');
  if (credit) credit.addEventListener('toggle', function () {
    if (!credit.open || credit.getBoundingClientRect().bottom <= window.innerHeight) return;
    credit.scrollIntoView({ block: 'nearest', behavior: reduced ? 'instant' : 'smooth' });
  });

  // O menu pode ocupar duas linhas quando o visitante amplia o texto.
  // Seu tamanho real mantém o atlas e os destinos das âncoras abaixo dele.
  if (nav) {
    var syncNavHeight = function () {
      root.style.setProperty('--landing-nav-height', nav.getBoundingClientRect().height + 'px');
    };
    // O observador já mede o cabeçalho na primeira renderização.
    if ('ResizeObserver' in window) new ResizeObserver(syncNavHeight).observe(nav, { box: 'border-box' });
    else {
      syncNavHeight();
      window.addEventListener('resize', syncNavHeight, { passive: true });
    }
  }

  function reveal(element) {
    element.classList.add('in');
  }

  function revealAll() {
    document.querySelectorAll('.reveal, .reveal-up').forEach(reveal);
    document.querySelectorAll('.chat-bubble').forEach(function (bubble) {
      bubble.classList.add('show');
    });
    var typing = document.querySelector('[data-typing]');
    if (typing) typing.classList.add('hide');
  }

  if (!reduced) root.classList.add('motion-ready');

  /* Hero enters as one deliberate opening sequence. */
  var heroReveals = document.querySelectorAll('.hero .reveal');
  window.requestAnimationFrame(function () {
    heroReveals.forEach(reveal);
  });

  /* Mergulho no néfron: a barra visível também é o relógio da cena. */
  const scene = document.getElementById('experiencia');
  if (scene) {
    const DURATION = 7200;
    const sections = [
      { anatomy: 'Glomérulo', chapter: 'Filtra', reward: 'Runa da decisão' },
      { anatomy: 'Túbulo proximal', chapter: 'Interpreta', reward: 'Runa do discernimento' },
      { anatomy: 'Alça de Henle', chapter: 'Retém', reward: 'Runa da memória' },
      { anatomy: 'Ducto coletor', chapter: 'Conquista', reward: 'Brasão de maestria' }
    ];
    const hero = document.querySelector('.hero');
    const films = [...scene.querySelectorAll('[data-film]')];
    const passages = [...scene.querySelectorAll('.passage')];
    const tabs = [...scene.querySelectorAll('[role=tab]')];
    const shards = [...scene.querySelectorAll('.shard')];
    const forward = scene.querySelector('.next');
    const viewer = document.getElementById('nephron-viewer');
    // O passeio é uma seleção de quatro estruturas, não uma lista de todos os segmentos.
    // https://www.niddk.nih.gov/health-information/kidney-disease/kidneys-how-they-work
    // https://openstax.org/books/anatomy-and-physiology-2e/pages/25-6-tubular-reabsorption
    const tour = [
      ['Glomérulo', 'Filtração', 'Água e pequenas moléculas passam do sangue para o filtrado. As células e a maior parte das proteínas ficam nos capilares.'],
      ['Proximal', 'Reabsorção', 'O túbulo devolve ao sangue boa parte da água e do sódio filtrados. Em condições normais, recupera também quase toda a glicose.'],
      ['Alça', 'Gradiente de concentração', 'Na descida, a água sai do túbulo. Na subida, o ramo espesso reabsorve sal sem deixar a água passar. Isso ajuda o rim a concentrar a urina.'],
      ['Coletor', 'Ajuste final', 'A vasopressina aumenta a permeabilidade do ducto à água. Mais água volta ao sangue e a urina fica mais concentrada.']
    ];
    const notice = document.querySelector('#announcer');
    const narrow = matchMedia('(max-width:820px)');
    let index = 0, clock = null, inView = false, focusHeld = false;
    // O texto e os controles respondem imediatamente. A arte só troca quando
    // a próxima imagem está pronta, mesmo que a rede entregue as cenas fora de ordem.
    const frames = films.map(film => film.querySelector('image'));
    function revealFilm(i) {
      if (i !== index) return;
      films.forEach((film,n) => {
        if (n === i || reduceQuery.matches) film.classList.remove('leaving');
        else if (film.classList.contains('on')) film.classList.add('leaving');
        film.classList.toggle('on', n === i);
      });
    }
    function prepareFilm(i) {
      const frame = frames[i];
      const src = frame.dataset.src;
      if (!src) return revealFilm(i);
      if (frame.hasAttribute('href')) return;
      frame.setAttribute('href', src);
    }
    frames.forEach((frame, i) => {
      if (!frame.dataset.src) return;
      frame.addEventListener('load', () => {
        delete frame.dataset.src;
        revealFilm(i);
      });
      // Em caso de falha, mantenha a última cena e permita nova tentativa.
      frame.addEventListener('error', () => frame.removeAttribute('href'));
    });
    let nextFilmTimer;
    function cueNextFilm(playing) {
      clearTimeout(nextFilmTimer);
      if (!playing || document.readyState !== 'complete' || navigator.connection?.saveData) return;
      const next = (index + 1) % films.length;
      if (frames[next].dataset.src) {
        nextFilmTimer = setTimeout(() => prepareFilm(next), 1200);
      }
    }
    window.addEventListener('load', freezeOrPlay, { once: true });
    function freezeOrPlay() {
      const playing = inView && !document.hidden && !reduceQuery.matches && !focusHeld;
      hero.classList.toggle('frozen',!playing);
      cueNextFilm(playing);
      if (!clock) return;
      if (playing) { if (clock.playState !== 'running') clock.play(); }
      else if (clock.playState === 'running') clock.pause();
    }
    function startClock() {
      if (clock) { clock.onfinish = null; clock.cancel(); clock = null; }
      if (!reduceQuery.matches && typeof Element.prototype.animate === 'function') {
        const bar = tabs[index].querySelector('.bar');
        const timer = bar.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:viewer?.open ? 13000 : DURATION,fill:'both',easing:'linear'});
        timer.pause();
        timer.onfinish = () => { if (clock === timer) show((index+1)%sections.length,false); };
        clock = timer;
      }
      freezeOrPlay();
    }
    function show(i,manual) {
      index = i;
      hero.dataset.stage = String(i);
      const active = sections[i];
      prepareFilm(i);
      tabs.forEach((tab,n) => {
        const selected = i===n;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        tab.classList.toggle('visited',n<i);
        passages[n].classList.toggle('active', selected);
        passages[n].setAttribute('aria-hidden', String(!selected));
        shards[n].classList.toggle('lit',n<=i);
      });
      scene.querySelector('.crest-name').textContent=active.reward;
      scene.querySelector('.crest-title').textContent=i===3?'Ciclo completo':'Runas da jornada';
      const following=sections[(i+1)%sections.length];
      forward.setAttribute('aria-label',(i===3?'Recomeçar no glomérulo':'Avançar para '+following.anatomy.toLocaleLowerCase('pt-BR')));
      if (manual) notice.textContent = viewer?.open
        ? active.anatomy + '. ' + tour[i][2]
        : active.anatomy + '. ' + active.chapter + '. ' + active.reward + '.';
      startClock();
    }
    tabs.forEach((tab,n)=>{
      tab.addEventListener('click',()=>show(n,true));
      tab.addEventListener('keydown',e=>{
        const to={ArrowLeft:(n+3)%4,ArrowRight:(n+1)%4,Home:0,End:3}[e.key];
        if(to===undefined)return;
        e.preventDefault();
        focusHeld=true;
        show(to,true);
        tabs[to].focus();
      });
    });
    forward.addEventListener('click',()=>show((index+1)%4,true));
    scene.addEventListener('focusin',e=>{
      focusHeld=e.target.matches(':focus-visible');
      freezeOrPlay();
    });
    scene.addEventListener('focusout',()=>queueMicrotask(()=>{
      focusHeld=scene.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
      freezeOrPlay();
    }));
    scene.addEventListener('pointerdown',()=>{focusHeld=false;freezeOrPlay();});
    // A mesma janela no SVG mantém os pulsos alinhados à arte em cada recorte.
    function frameScene() {
      const crop = narrow.matches && !viewer?.open ? 'xMaxYMid slice' : 'xMidYMid slice';
      films.forEach(film => film.querySelector('svg').setAttribute('preserveAspectRatio', crop));
    }
    // O brilho percorre a arte sem animar as três cenas ocultas.
    films.forEach((film, n) => {
      film.addEventListener('transitionend', e => {
        if (e.target === film && e.propertyName === 'opacity') film.classList.remove('leaving');
      });
      const layer = film.querySelector('g');
      for (let i = 0; i < 12; i++) {
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('class', 'nephron-dust');
        dot.setAttribute('cx', String(100 + (83 * i + n * 11) % 470));
        dot.setAttribute('cy', String(36 + (39 * i + n * 29) % 340));
        dot.setAttribute('r', i % 4 ? '.72' : '1.12');
        dot.style.animationDelay = -(i * .72 + .3) + 's';
        dot.style.animationDuration = (7 + i % 5) + 's';
        layer.append(dot);
      }
    });
    if (narrow.addEventListener) {
      narrow.addEventListener('change', frameScene);
      reduceQuery.addEventListener('change', startClock);
    } else {
      narrow.addListener(frameScene);
      reduceQuery.addListener(startClock);
    }
    document.addEventListener('visibilitychange', freezeOrPlay);
    frameScene();
    hero.style.setProperty('--time', DURATION+'ms');
    show(0, false);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting && entry.intersectionRatio >= .12;
        freezeOrPlay();
      }, {threshold:[0,.12]}).observe(scene);
    } else inView = true;
    freezeOrPlay();

    // A Home e a vista ampliada compartilham os controles e as quatro artes.
    const explore = document.getElementById('explore-nephron');
    if (viewer?.showModal && explore) {
      explore.setAttribute('aria-controls', viewer.id);
      explore.setAttribute('aria-haspopup', 'dialog');
      const reserve = document.createElement('div');
      reserve.setAttribute('aria-hidden', 'true');
      const route = '#experiencia';
      const copy = passages.map((panel, i) => {
        const elements = [tabs[i].querySelector('span'), panel.querySelector('.locator'),
          panel.querySelector('h2'), panel.querySelector('p')];
        const original = elements.map(node => node.textContent);
        const [label, part, description] = tour[i];
        const expanded = [label, '0' + (i + 1) + ' / 04 · ' + part, sections[i].anatomy, description];
        return open => elements.forEach((node, n) => {
          node.textContent = (open ? expanded : original)[n];
        });
      });
      function enterScene() {
        if (viewer.open) return;
        reserve.style.height = scene.offsetHeight + 'px';
        scene.replaceWith(reserve);
        viewer.append(scene);
        copy.forEach(render => render(true));
        viewer.showModal();
        frameScene();
        viewer.scrollTop = 0;
        show(index, true);
      }
      function exitScene() {
        if (scene.parentNode !== viewer) return;
        if (viewer.open) viewer.close();
        copy.forEach(render => render(false));
        notice.textContent = '';
        reserve.replaceWith(scene);
        frameScene();
        if (location.hash === route) {
          if (history.state?.nephronReturn) history.back();
          else history.replaceState(history.state, '', location.pathname + location.search);
        }
        if (!location.hash || location.hash === route) explore.focus({ preventScroll: true });
        startClock();
      }
      explore.addEventListener('click', event => {
        if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (location.hash !== route) {
          history.pushState({nephronReturn: true}, '', route);
        }
        enterScene();
      });
      viewer.addEventListener('close', () => { if (!viewer.open) exitScene(); });
      window.addEventListener('hashchange', () => {
        if (location.hash === route) enterScene();
        else if (viewer.open) exitScene();
      });
      if (location.hash === route) enterScene();
    }
  }

  /* Biblioteca Cinética: o acervo responde à posição do leitor, sem autoplay. */
  var guidelineIndex = document.getElementById('guideline-index');
  if (guidelineIndex) {
    var guidelineSearch = guidelineIndex.querySelector('input[type="search"]');
    var guidelineBody = guidelineIndex.querySelector('.guideline-index__body');
    var guidelineGroups = guidelineIndex.querySelectorAll('[data-guideline-group]');

    function guidelineWords(text) {
      return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    }

    function filterGuidelines() {
      var terms = guidelineWords(guidelineSearch.value.trim()).split(/\s+/);
      var found = false;
      guidelineGroups.forEach(function (group) {
        var matches = 0;
        group.querySelectorAll('[data-guideline-ref]').forEach(function (row) {
          var label = guidelineWords(row.dataset.topic + ' ' + row.querySelector('[data-guideline-source]').textContent);
          row.hidden = !terms.every(function (term) { return label.includes(term); });
          if (!row.hidden) matches++;
        });
        group.hidden = matches === 0;
        if (matches) found = true;
      });
      guidelineIndex.querySelector('[data-guideline-empty]').hidden = found;
      guidelineBody.scrollTop = 0;
    }

    guidelineSearch.addEventListener('input', filterGuidelines);
    document.querySelectorAll('[data-guideline-index]').forEach(function (button) {
      button.addEventListener('click', function () {
        // O WebKit pode abrir o diálogo por toque sem focar o botão.
        // Guarde a origem no próprio fluxo de foco antes de showModal().
        button.focus({ preventScroll: true });
        guidelineSearch.value = '';
        guidelineIndex.showModal();
        filterGuidelines();
      });
    });
    guidelineIndex.addEventListener('click', function (event) {
      if (event.target !== guidelineIndex) return;
      var bounds = guidelineIndex.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) guidelineIndex.close();
    });
  }

  var guidelineFlow = document.querySelector('[data-guideline-flow]');
  if (guidelineFlow) {
    var guidelineTrack = guidelineFlow.querySelector('[data-guideline-track]');
    var guidelineCovers = Array.prototype.slice.call(guidelineFlow.querySelectorAll('[data-guideline-cover]'));
    // A legenda fica fora da área que rola, para não sair da tela junto com as capas.
    var guidelineActive = document.querySelector('[data-guideline-active]');
    var steps = document.querySelectorAll('[data-guideline-step]');
    var activeCoverIndex = -1;
    var archiveFrame = 0;
    var shelfFlat = window.matchMedia('(max-width: 760px), (pointer: coarse)');
    var pendingIndex = null;

    // Uma só rolagem para mouse, teclado e toque. Nenhum movimento por hover.
    function centerOf(cover) {
      return cover.offsetLeft + cover.offsetWidth / 2;
    }

    function moveTo(index, instant) {
      var cover = guidelineCovers[index];
      if (!cover) return;
      var left = centerOf(cover) - guidelineFlow.clientWidth / 2;
      guidelineFlow.scrollTo({ left: left, behavior: instant || reduced ? 'instant' : 'smooth' });
    }

    function updateShelf() {
      archiveFrame = 0;
      var mid = guidelineFlow.clientWidth / 2;
      var center = guidelineFlow.scrollLeft + mid;
      var distances = guidelineCovers.map(function (cover) { return centerOf(cover) - center; });
      var nearest = 0;
      var flat = reduced || shelfFlat.matches;
      distances.forEach(function (px, i) {
        if (Math.abs(px) < Math.abs(distances[nearest])) nearest = i;
        if (flat) return;
        var distance = Math.max(-1, Math.min(1, px / Math.max(1, mid * .82)));
        var style = guidelineCovers[i].style;
        style.setProperty('--cover-rotate', (-distance * 19).toFixed(2) + 'deg');
        style.setProperty('--cover-scale', (1 - Math.abs(distance) * .13).toFixed(3));
        style.setProperty('--cover-y', (Math.abs(distance) * 20).toFixed(1) + 'px');
      });
      if (nearest === pendingIndex) pendingIndex = null;
      if (nearest === activeCoverIndex) return;
      activeCoverIndex = nearest;
      guidelineCovers.forEach(function (cover, i) { cover.classList.toggle('is-center', i === nearest); });
      guidelineActive.textContent = guidelineCovers[nearest].dataset.shortTitle;
      steps[0].setAttribute('aria-disabled', String(nearest === 0));
      steps[1].setAttribute('aria-disabled', String(nearest === guidelineCovers.length - 1));
    }

    function queueShelf() {
      if (!archiveFrame) archiveFrame = window.requestAnimationFrame(updateShelf);
    }

    // Um clique na lateral de uma capa não pode deslocá-la antes do mouseup.
    guidelineFlow.addEventListener('pointerdown', function () { pendingIndex = null; });
    guidelineFlow.addEventListener('wheel', function () { pendingIndex = null; }, { passive: true });
    guidelineFlow.addEventListener('scroll', queueShelf, { passive: true });
    steps.forEach(function (button) {
      button.addEventListener('click', function () {
        var from = pendingIndex === null ? activeCoverIndex : pendingIndex;
        var next = from + Number(button.dataset.guidelineStep);
        if (!guidelineCovers[next]) return;
        pendingIndex = next;
        moveTo(next);
      });
    });
    guidelineCovers.forEach(function (cover, index) {
      cover.addEventListener('focus', function () {
        if (cover.matches(':focus-visible') && !cover.matches(':active')) moveTo(index, true);
      });
      cover.addEventListener('keydown', function (event) {
        var next = index;
        if (event.key === 'ArrowRight') next = Math.min(guidelineCovers.length - 1, index + 1);
        else if (event.key === 'ArrowLeft') next = Math.max(0, index - 1);
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = guidelineCovers.length - 1;
        else return;
        event.preventDefault();
        pendingIndex = null;
        guidelineCovers[next].focus({ preventScroll: true });
        moveTo(next, true);
      });
    });

    if (guidelineTrack && guidelineCovers.length) {
      // Mostra as edições recentes desde a borda esquerda, sem meia faixa vazia.
      var stride = guidelineCovers[1].offsetLeft - guidelineCovers[0].offsetLeft;
      var firstView = Math.floor((guidelineFlow.clientWidth - guidelineCovers[0].offsetWidth) / (2 * Math.max(1, stride)));
      moveTo(Math.min(Math.max(0, firstView), Math.floor(guidelineCovers.length / 2)), true);
      queueShelf();
      window.addEventListener('resize', queueShelf, { passive: true });
    }
  }

  /* Simulação do motor adaptativo: um controle real, não uma precisão fingida. */
  var irtDemo = document.querySelector('[data-irt-demo]');
  if (irtDemo) {
    var irtSlider = irtDemo.querySelector('input[type="range"]');
    var irtState = irtDemo.querySelector('[data-irt-state]');
    function updateIrtDemo() {
      var value = Number(irtSlider.value);
      var next = Math.min(94, value + 8);
      var state = value < 32 ? 'Reforço inteligente' : value > 74 ? 'Desafio de expansão' : 'Sua zona ideal';
      irtDemo.style.setProperty('--irt-user', value + '%');
      irtDemo.style.setProperty('--irt-next', next + '%');
      if (irtState) irtState.textContent = state;
      irtSlider.setAttribute('aria-valuetext', value + ' de 100 — ' + state);
    }
    irtSlider.addEventListener('input', updateIrtDemo);
    updateIrtDemo();
  }

  /* Ambient motion belongs to the part of the atlas the reader can see. */
  var syncChatActivity = function () {};
  var ambientAreas = Array.prototype.slice.call(document.querySelectorAll(
    '.oracle-core, .route, .method-visual, .chat'
  )).map(function (element) {
    return { element: element, visible: !('IntersectionObserver' in window) };
  });

  function syncAmbientActivity() {
    ambientAreas.forEach(function (area) {
      var active = area.visible && !document.hidden && !reduced;
      area.element.style.setProperty('--landing-ambient-play-state', active ? 'running' : 'paused');
      area.element.querySelectorAll('svg').forEach(function (svg) {
        var visible = active && svg.getClientRects().length > 0;
        if (visible && typeof svg.unpauseAnimations === 'function') svg.unpauseAnimations();
        else if (!visible && typeof svg.pauseAnimations === 'function') svg.pauseAnimations();
      });
    });
    if (boss) boss.classList.toggle('is-active', bossVisible && !document.hidden && !reduced);
    if (finale) finale.classList.toggle('is-active', finaleVisible && !document.hidden && !reduced);
  }

  if ('IntersectionObserver' in window) {
    var ambientObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var area = ambientAreas.find(function (candidate) { return candidate.element === entry.target; });
        if (area) area.visible = entry.isIntersecting && entry.intersectionRatio >= .01;
      });
      syncAmbientActivity();
    }, { threshold: [0, .01] });
    ambientAreas.forEach(function (area) { ambientObserver.observe(area.element); });
  }
  syncAmbientActivity();
  document.addEventListener('visibilitychange', function () {
    syncAmbientActivity();
    syncChatActivity();
  });
  window.addEventListener('resize', syncAmbientActivity, { passive: true });

  /* Remaining content reveals only as it becomes relevant. */
  var reveals = document.querySelectorAll('.reveal-up, .finale .reveal');
  if ('IntersectionObserver' in window && !reduced) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        reveal(entry.target);
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -7% 0px' });
    reveals.forEach(function (element) { revealObserver.observe(element); });
  } else {
    reveals.forEach(reveal);
  }

  /* Sticky navigation and reading progress. */
  function updateScrollState() {
    var y = window.scrollY || window.pageYOffset;
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var progress = Math.min(1, Math.max(0, y / max));
    if (nav) {
      nav.classList.toggle('is-stuck', y > 36);
      nav.style.setProperty('--scroll-progress', progress.toFixed(4));
    }

    scrollTicking = false;
  }

  function requestScrollUpdate() {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(updateScrollState);
  }

  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', requestScrollUpdate, { passive: true });
  requestScrollUpdate();

  if (finale && 'IntersectionObserver' in window) {
    var finaleObserver = new IntersectionObserver(function (entries) {
      finaleVisible = entries.some(function (entry) { return entry.isIntersecting; });
      finale.classList.toggle('is-active', finaleVisible && !document.hidden && !reduced);
      requestScrollUpdate();
    }, { threshold: 0.12 });
    finaleObserver.observe(finale);
  }

  if (boss && 'IntersectionObserver' in window) {
    var bossObserver = new IntersectionObserver(function (entries) {
      bossVisible = entries.some(function (entry) { return entry.isIntersecting; });
      boss.classList.toggle('is-active', bossVisible && !document.hidden && !reduced);
      requestScrollUpdate();
    }, { threshold: 0.12 });
    bossObserver.observe(boss);
  }

  /* Current section is reflected in the navigation. */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-links a[href^="#"]'));
  if (navLinks.length && 'IntersectionObserver' in window) {
    var sectionObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var id = '#' + entry.target.id;
        navLinks.forEach(function (link) {
          if (link.getAttribute('href') === id) link.setAttribute('aria-current', 'true');
          else link.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-34% 0px -56% 0px', threshold: 0 });

    navLinks.forEach(function (link) {
      var target = document.querySelector(link.getAttribute('href'));
      if (target) sectionObserver.observe(target);
    });

    [document.querySelector('#duvidas'), finale].forEach(function (target) {
      if (target) sectionObserver.observe(target);
    });
  }

  /* Count only verified inventory values, keeping the written value as fallback. */
  var counters = document.querySelectorAll('[data-count]');
  function countUp(element) {
    var target = parseInt(element.getAttribute('data-count'), 10);
    var suffix = element.getAttribute('data-suffix') || '';
    // O inventário traz o total exato. Com +, exibir apenas os milhares completos.
    if (suffix === '+' && target >= 1000) target = Math.floor(target / 1000) * 1000;
    var duration = 1100;
    var start = null;

    function format(value) {
      return value < 1000 ? String(value) : value.toLocaleString('pt-BR');
    }

    function step(timestamp) {
      if (start === null) start = timestamp;
      var elapsed = Math.min(1, (timestamp - start) / duration);
      var eased = 1 - Math.pow(1 - elapsed, 3);
      element.textContent = format(Math.floor(target * eased)) + suffix;
      if (elapsed < 1) window.requestAnimationFrame(step);
      else element.textContent = format(target) + suffix;
    }

    window.requestAnimationFrame(step);
  }

  if (counters.length && 'IntersectionObserver' in window && !reduced) {
    var countObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        countUp(entry.target);
        countObserver.unobserve(entry.target);
      });
    }, { threshold: 0.55 });
    counters.forEach(function (counter) { countObserver.observe(counter); });
  }

  /* Oracle demonstration: one orchestrated motion instead of scattered effects. */
  var chat = document.querySelector('.chat');
  if (chat) {
    var bubbles = chat.querySelectorAll('.chat-bubble');
    var typing = chat.querySelector('[data-typing]');
    var oracleCore = document.querySelector('.oracle-core');
    var chatVisible = !('IntersectionObserver' in window);
    var chatStep = 0;
    var chatTimer = 0;
    var chatStartedAt = 0;
    var chatRemaining = 420;

    function pauseChat() {
      if (!chatTimer) return;
      window.clearTimeout(chatTimer);
      chatTimer = 0;
      chatRemaining = Math.max(0, chatRemaining - (performance.now() - chatStartedAt));
    }

    function revealChatStep() {
      if (typing) typing.classList.add('hide');
      if (bubbles[chatStep]) bubbles[chatStep].classList.add('show');
      chatStep += 1;
      if (oracleCore) {
        oracleCore.classList.remove('is-thinking');
        oracleCore.classList.add('is-answering');
      }
      chatRemaining = 880;
    }

    syncChatActivity = function () {
      if (reduced) {
        pauseChat();
        while (chatStep < bubbles.length) revealChatStep();
        return;
      }
      if (!chatVisible || document.hidden) { pauseChat(); return; }
      if (chatTimer || chatStep >= bubbles.length) return;
      if (chatStep === 0 && oracleCore) oracleCore.classList.add('is-thinking');
      chatStartedAt = performance.now();
      chatTimer = window.setTimeout(function () {
        chatTimer = 0;
        chatRemaining = 0;
        if (!chatVisible || document.hidden || !chat.isConnected) return;
        revealChatStep();
        syncChatActivity();
      }, chatRemaining);
    };

    if ('IntersectionObserver' in window) {
      var chatObserver = new IntersectionObserver(function (entries) {
        chatVisible = entries.some(function (entry) { return entry.isIntersecting && entry.intersectionRatio >= .3; });
        syncChatActivity();
      }, { threshold: 0.3 });
      chatObserver.observe(chat);
    }
    syncChatActivity();
  }

  /* Parallax sutil nas cenas grandes; o conteúdo não depende do ponteiro. */
  function bindFlowScene(scene, target, strength) {
    if (!scene || !target) return;
    var frame = 0;

    scene.addEventListener('pointermove', function (event) {
      if (reduced || event.pointerType === 'touch' || frame) return;
      frame = window.requestAnimationFrame(function () {
        var rect = scene.getBoundingClientRect();
        var x = ((event.clientX - rect.left) / rect.width) - .5;
        var y = ((event.clientY - rect.top) / rect.height) - .5;
        target.style.setProperty('--flow-x', (x * strength).toFixed(1) + 'px');
        target.style.setProperty('--flow-y', (y * strength * .7).toFixed(1) + 'px');
        frame = 0;
      });
    });

    scene.addEventListener('pointerleave', function () {
      target.style.setProperty('--flow-x', '0px');
      target.style.setProperty('--flow-y', '0px');
    });
  }

  bindFlowScene(boss, boss && boss.querySelector('.boss-backdrop'), 7);
  bindFlowScene(finale, finale && finale.querySelector('.finale-portal'), 14);

  /* Hooks into analytics when the host page provides gtag/dataLayer. */
  document.querySelectorAll('[data-cta]').forEach(function (link) {
    link.addEventListener('click', function () {
      var placement = link.getAttribute('data-cta') || 'unknown';
      var destination = link.getAttribute('href') || '';
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'landing_cta_clicked', {
          cta_placement: placement,
          link_url: destination
        });
      } else if (Array.isArray(window.dataLayer)) {
        window.dataLayer.push({
          event: 'landing_cta_clicked',
          cta_placement: placement,
          link_url: destination
        });
      }
    });
  });

  function onMotionPreferenceChange(event) {
    reduced = event.matches;
    if (reduced) {
      root.classList.remove('motion-ready');
      revealAll();
    } else {
      root.classList.add('motion-ready');
    }
    syncAmbientActivity();
    syncChatActivity();
  }

  if (typeof reduceQuery.addEventListener === 'function') {
    reduceQuery.addEventListener('change', onMotionPreferenceChange);
  }
})();
