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
    const notice = document.querySelector('#announcer');
    const narrow = matchMedia('(max-width:820px)');
    let index = 0, clock = null, inView = false, focusHeld = false;
    function freezeOrPlay() {
      const playing = inView && !document.hidden && !reduceQuery.matches && !focusHeld;
      hero.classList.toggle('frozen',!playing);
      if (!clock) return;
      if (playing) { if (clock.playState !== 'running') clock.play(); }
      else if (clock.playState === 'running') clock.pause();
    }
    function startClock() {
      if (clock) { clock.onfinish = null; clock.cancel(); clock = null; }
      if (!reduceQuery.matches && typeof Element.prototype.animate === 'function') {
        const bar = tabs[index].querySelector('.bar');
        const timer = bar.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:DURATION,fill:'both',easing:'linear'});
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
      films.forEach((film,n) => {
        // Preserve a posição da câmera até o fim da fusão entre as cenas.
        if (n === i || reduceQuery.matches) film.classList.remove('leaving');
        else if (film.classList.contains('on')) film.classList.add('leaving');
        film.classList.toggle('on', n === i);
      });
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
      if (manual) notice.textContent=active.anatomy+'. '+active.chapter+'. '+active.reward+'.';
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
      const crop = narrow.matches ? 'xMaxYMid slice' : 'xMidYMid slice';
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
        var heading = group.querySelector('h4').textContent;
        var matches = 0;
        group.querySelectorAll('[data-guideline-ref]').forEach(function (row) {
          var label = guidelineWords(heading + ' ' + row.querySelector('[data-guideline-source]').textContent);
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
    var finePointer = window.matchMedia('(pointer: fine)');
    var nativeArchive = window.matchMedia('(max-width: 760px), (pointer: coarse)');
    var archiveCurrent = 0;
    var archiveTarget = 0;
    var archiveStart = 0;
    var archiveEnd = 0;
    var archiveFrame = 0;
    var archiveMeasured = false;
    var activeCoverIndex = -1;

    function usesNativeArchive() {
      return reduced || !finePointer.matches || nativeArchive.matches;
    }

    function clampArchive(value) {
      return Math.max(Math.min(value, archiveStart), archiveEnd);
    }

    function setActiveCover(index) {
      if (index === activeCoverIndex || !guidelineCovers[index]) return;
      activeCoverIndex = index;
      guidelineCovers.forEach(function (cover, coverIndex) {
        cover.classList.toggle('is-center', coverIndex === index);
      });
      if (guidelineActive) guidelineActive.textContent = guidelineCovers[index].getAttribute('data-short-title') || '';
    }

    function updateNativeArchiveFocus() {
      var flowBounds = guidelineFlow.getBoundingClientRect();
      var middle = flowBounds.left + flowBounds.width / 2;
      var nearest = 0;
      var nearestDistance = Infinity;
      guidelineCovers.forEach(function (cover, index) {
        var bounds = cover.getBoundingClientRect();
        var distance = Math.abs(bounds.left + bounds.width / 2 - middle);
        if (distance < nearestDistance) {
          nearest = index;
          nearestDistance = distance;
        }
      });
      setActiveCover(nearest);
    }

    function renderArchive() {
      archiveFrame = 0;
      if (usesNativeArchive() || !archiveMeasured) {
        updateNativeArchiveFocus();
        return;
      }
      archiveCurrent += (archiveTarget - archiveCurrent) * .16;
      if (Math.abs(archiveTarget - archiveCurrent) < .08) archiveCurrent = archiveTarget;
      // Leia a geometria de todas as capas antes de atualizar os estilos da faixa.
      var middle = guidelineFlow.clientWidth / 2;
      var centers = guidelineCovers.map(function (cover) {
        return cover.offsetLeft + cover.offsetWidth / 2 + archiveCurrent;
      });
      guidelineFlow.style.setProperty('--archive-offset', archiveCurrent.toFixed(2) + 'px');
      var nearest = 0;
      var nearestDistance = Infinity;
      guidelineCovers.forEach(function (cover, index) {
        var center = centers[index];
        var distance = Math.max(-1, Math.min(1, (center - middle) / Math.max(1, middle * .82)));
        var magnitude = Math.abs(distance);
        cover.style.setProperty('--cover-rotate', (-distance * 19).toFixed(2) + 'deg');
        cover.style.setProperty('--cover-scale', (1 - magnitude * .13).toFixed(3));
        cover.style.setProperty('--cover-y', (magnitude * 20).toFixed(1) + 'px');
        if (Math.abs(center - middle) < nearestDistance) {
          nearest = index;
          nearestDistance = Math.abs(center - middle);
        }
      });
      setActiveCover(nearest);
      if (Math.abs(archiveTarget - archiveCurrent) >= .08) requestArchiveFrame();
    }

    function requestArchiveFrame() {
      if (!archiveFrame) archiveFrame = window.requestAnimationFrame(renderArchive);
    }

    function measureArchive() {
      if (!guidelineTrack || !guidelineCovers.length) return;
      var first = guidelineCovers[0];
      var last = guidelineCovers[guidelineCovers.length - 1];
      archiveStart = guidelineFlow.clientWidth / 2 - (first.offsetLeft + first.offsetWidth / 2);
      archiveEnd = guidelineFlow.clientWidth / 2 - (last.offsetLeft + last.offsetWidth / 2);
      // Começa no meio do acervo: a primeira capa no centro deixava a metade esquerda vazia.
      if (!archiveMeasured) {
        archiveCurrent = archiveTarget = (archiveStart + archiveEnd) / 2;
        if (usesNativeArchive()) guidelineFlow.scrollLeft = (guidelineFlow.scrollWidth - guidelineFlow.clientWidth) / 2;
      }
      archiveTarget = clampArchive(archiveTarget);
      archiveCurrent = clampArchive(archiveCurrent);
      archiveMeasured = true;
      requestArchiveFrame();
    }

    guidelineFlow.addEventListener('pointermove', function (event) {
      if (usesNativeArchive() || event.pointerType === 'touch') return;
      var bounds = guidelineFlow.getBoundingClientRect();
      var position = Math.max(0, Math.min(1, (event.clientX - bounds.left) / Math.max(1, bounds.width)));
      archiveTarget = archiveStart + (archiveEnd - archiveStart) * position;
      requestArchiveFrame();
    });

    guidelineFlow.addEventListener('scroll', function () {
      if (usesNativeArchive()) window.requestAnimationFrame(updateNativeArchiveFocus);
    }, { passive: true });

    guidelineCovers.forEach(function (cover, index) {
      cover.addEventListener('focus', function () {
        setActiveCover(index);
        if (!usesNativeArchive()) {
          guidelineFlow.scrollLeft = 0;
          archiveTarget = clampArchive(guidelineFlow.clientWidth / 2 - (cover.offsetLeft + cover.offsetWidth / 2));
          requestArchiveFrame();
        } else {
          cover.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
        }
      });
      cover.addEventListener('keydown', function (event) {
        var next = index;
        if (event.key === 'ArrowRight') next = Math.min(guidelineCovers.length - 1, index + 1);
        else if (event.key === 'ArrowLeft') next = Math.max(0, index - 1);
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = guidelineCovers.length - 1;
        else return;
        event.preventDefault();
        if (usesNativeArchive()) guidelineCovers[next].focus();
        else guidelineCovers[next].focus({ preventScroll: true });
      });
    });

    window.addEventListener('resize', measureArchive, { passive: true });
    if (typeof finePointer.addEventListener === 'function') finePointer.addEventListener('change', measureArchive);
    if (typeof nativeArchive.addEventListener === 'function') nativeArchive.addEventListener('change', measureArchive);
    window.requestAnimationFrame(measureArchive);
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
