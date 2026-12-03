(function () {
  'use strict';

  function element(parent, tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  }

  function renderLink(diagram, link) {
    const path = element(diagram, 'div', 'nqfc-path');
    const directional = link.relation === 'cause' || link.relation === 'compensation';
    path.dataset.relation = directional ? link.relation : 'association';
    const track = element(path, 'div', 'nqfc-track');
    element(track, 'span', 'nqfc-source', link.from);
    const line = element(track, 'span', 'nqfc-line');
    line.setAttribute('aria-hidden', 'true');
    if (directional) element(line, 'i', 'nqfc-signal');
    element(track, 'span', 'nqfc-result', link.to);
    element(path, 'p', 'nqfc-caption', link.caption);
  }

  function enableReplay(figure, caption) {
    if (typeof figure.getAnimations !== 'function') return;
    const replay = element(caption, 'button', 'nqfc-replay', 'Rever animação');
    replay.type = 'button';
    replay.hidden = true;
    const motions = () => figure.getAnimations({ subtree: true }).filter(motion => {
      const duration = motion.effect?.getComputedTiming().activeDuration;
      return Number.isFinite(duration) && duration > 0;
    });
    figure.addEventListener('animationstart', () => {
      if (motions().length) replay.hidden = false;
    });
    replay.addEventListener('click', () => {
      motions().forEach(motion => {
        motion.currentTime = 0;
        motion.play();
      });
    });
  }

  function renderReferences(answer, references) {
    if (!references?.length) return;
    const list = element(answer, 'ul', 'nqfc-references');
    references.forEach(reference => {
      let url;
      try { url = new URL(reference.url); } catch { return; }
      if (url.protocol !== 'https:') return;
      const item = element(list, 'li');
      const link = element(item, 'a', '', reference.label);
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    });
    if (!list.children.length) list.remove();
  }

  function cardsFor(caseId) {
    const catalog = window.NQChamberClinicalReview;
    return catalog?.schema === 1 ? catalog.cases?.[caseId]?.cards : null;
  }

  function mount(host, caseId, embedded = false) {
    const cards = cardsFor(caseId);
    if (!host || !cards?.length || host.children.length) return;

    const deck = element(host, embedded ? 'section' : 'details', embedded ? 'nqfc-deck nqfc-embedded' : 'nqfc-deck');
    if (!embedded) {
      const handle = element(deck, 'summary', 'nqfc-handle');
      element(handle, 'span', 'nqfc-title', 'Flashcards de fisiologia');
      element(handle, 'span', 'nqfc-total', cards.length === 1 ? '1 cartão' : `${cards.length} cartões`);
    }
    const sheet = element(deck, 'div', 'nqfc-sheet');
    const nav = element(sheet, 'nav', 'nqfc-nav');
    nav.setAttribute('aria-label', 'Navegação dos flashcards');
    nav.hidden = cards.length === 1;
    const previous = element(nav, 'button', '', 'Anterior');
    const progress = element(nav, 'span', 'nqfc-position');
    const next = element(nav, 'button', '', 'Próximo');
    const announcement = element(sheet, 'span', 'nq-sr-only');
    announcement.setAttribute('role', 'status');
    const context = element(sheet, 'p', 'nqfc-context');
    const question = element(sheet, 'h4', 'nqfc-question');
    const reveal = element(sheet, 'button', 'nqfc-reveal');
    previous.type = next.type = reveal.type = 'button';
    const reverse = element(sheet, 'div', 'nqfc-reverse');
    reverse.id = embedded ? 'abArchiveFlashcardAnswer' : 'abFlashcardAnswer';
    reveal.setAttribute('aria-controls', reverse.id);
    let index = 0;

    function showAnswer(open) {
      reverse.hidden = !open;
      reveal.setAttribute('aria-expanded', String(open));
      reveal.textContent = open ? 'Ocultar resposta' : 'Ver resposta';
      reverse.replaceChildren();
      if (!open) return;
      const card = cards[index];
      if (card.links?.length) {
        const figure = element(reverse, 'figure', 'nqfc-diagram');
        const caption = element(figure, 'figcaption', '', 'Mecanismo');
        window.NQChamberInstruments?.illustrate(figure, window.NQChamberClinicalReview?.cases?.[caseId]?.motif);
        card.links.forEach(link => renderLink(figure, link));
        enableReplay(figure, caption);
      }
      const explanation = element(reverse, 'div', 'nqfc-explanation');
      // The catalog contains reviewed, built-in editorial fragments.
      element(explanation, 'div', 'nqfc-prose').innerHTML = card.back;
      renderReferences(explanation, card.references);
    }

    function showCard() {
      const card = cards[index];
      const position = `${index + 1} de ${cards.length}`;
      question.textContent = card.front;
      context.textContent = card.context || '';
      context.hidden = !card.context;
      progress.textContent = position;
      previous.setAttribute('aria-disabled', String(index === 0));
      next.setAttribute('aria-disabled', String(index === cards.length - 1));
      announcement.textContent = `Cartão ${position}. ${card.front}`;
      showAnswer(false);
    }

    function advance(direction) {
      const target = index + direction;
      if (target < 0 || target >= cards.length) return;
      index = target;
      showCard();
    }

    previous.addEventListener('click', () => advance(-1));
    next.addEventListener('click', () => advance(1));
    reveal.addEventListener('click', () => showAnswer(reverse.hidden));
    nav.addEventListener('keydown', event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      advance(event.key === 'ArrowLeft' ? -1 : 1);
    });

    showCard();
  }

  function mountCollection(host, cases) {
    if (!host || host.children.length) return;
    const available = cases.filter(entry => cardsFor(entry.id)?.length);
    if (!available.length) return;
    const archive = element(host, 'details', 'nqfc-deck nqfc-archive');
    const handle = element(archive, 'summary', 'nqfc-handle');
    const title = available.length === 1 ? 'Revisar a fisiologia do caso' : `Revisar a fisiologia dos ${available.length} casos`;
    element(handle, 'span', 'nqfc-title', title);
    const field = element(archive, 'label', 'nqfc-case-field', 'Caso para revisar');
    const select = element(field, 'select', 'nqfc-case-select');
    available.forEach(entry => {
      const option = element(select, 'option', '', `${entry.title} · ${entry.character}`);
      option.value = entry.id;
    });
    const slot = element(archive, 'div', 'nqfc-archive-slot');
    function render() {
      slot.replaceChildren();
      mount(slot, select.value, true);
    }
    select.addEventListener('change', render);
    archive.addEventListener('toggle', () => {
      if (archive.open && !slot.children.length) render();
    });
  }

  window.NQChamberFlashcards = Object.freeze({ mount, mountCollection });
})();
