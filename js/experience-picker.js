/* O mesmo seletor abre a partir da Home e das duas entradas do aplicativo. */
(function () {
  'use strict';
  const triggers = document.querySelectorAll('[data-choose-mode]');
  if (!triggers.length || typeof window.HTMLDialogElement?.prototype.showModal !== 'function') return;
  const inApp = !!document.getElementById('portalMain');
  const dialog = document.createElement('dialog');
  dialog.id = 'nqModePicker';
  dialog.setAttribute('aria-labelledby', 'nqModeTitle');
  dialog.setAttribute('aria-describedby', 'nqModeHint');
  const modes = [
    {
      id: 'journey', name: 'Modo Jogo', action: 'Jogar',
      summary: 'Responda questões, evolua seu personagem e enfrente o chefe final.',
      icon: 'M12 2 3 5v6c0 5 5 9 9 11 4-2 9-6 9-11V5L12 2Zm0 4v10m-4-6h8',
    },
    {
      id: 'study', name: 'Só estudo', action: 'Estudar',
      summary: 'Pratique por tema, leia resumos e acompanhe seus acertos por área.',
      icon: 'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2Zm0 0v15',
    },
  ];

  function panel({ id, name, action, summary, icon }) {
    const tag = inApp ? 'button' : 'a';
    const target = inApp ? 'type="button"' :
      'href="/jogar/?modo=' + (id === 'study' ? 'estudo' : 'jogo') + '"';
    return `<${tag} ${target} data-mode-option="${id}" aria-labelledby="nqMode-${id}" aria-describedby="nqModeText-${id}">
      <span class="nq-choice-art" aria-hidden="true"></span>
      <span class="nq-choice-name" id="nqMode-${id}">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icon}"/></svg>${name}
      </span>
      <span class="nq-choice-summary" id="nqModeText-${id}">${summary}</span>
      <span class="nq-choice-go" aria-hidden="true">${action}
        <svg viewBox="0 0 24 24"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>
      </span>
    </${tag}>`;
  }

  // Somente constantes deste módulo. Nenhum dado da URL ou do usuário vira HTML.
  dialog.innerHTML = `
    <header>
      <h2 id="nqModeTitle" tabindex="-1" autofocus>Como você quer estudar?</h2>
      <button type="button" aria-label="Fechar" class="nq-choice-close">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M5 19 19 5"/></svg>
      </button>
    </header>
    <div class="nq-choice-spread">${modes.map(panel).join('')}</div>
    <p id="nqModeHint">Você pode trocar de modo sem perder seu progresso.</p>`;
  document.body.appendChild(dialog);
  const choices = dialog.querySelectorAll('[data-mode-option]');
  const close = () => dialog.close();
  dialog.querySelector('.nq-choice-close').addEventListener('click', close);
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) close();
  });
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      choices[event.key === 'ArrowLeft' ? 0 : 1].focus();
    }
  });
  // Um retorno pelo botão Voltar não deve reabrir a escolha anterior.
  window.addEventListener('pagehide', () => { if (dialog.open) close(); });
  let trigger;
  if (inApp) {
    choices.forEach(choice => choice.addEventListener('click', () => {
      close();
      trigger.dispatchEvent(new CustomEvent('nq-select-mode', { bubbles: true, detail: choice.dataset.modeOption }));
    }));
  }
  for (const button of triggers) {
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', dialog.id);
    if (inApp) button.disabled = false;
    button.addEventListener('click', event => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
      event.preventDefault();
      if (dialog.open) return;
      trigger = button;
      button.focus({ preventScroll: true });
      if (inApp) choices.forEach((choice, i) => {
        const current = choice.dataset.modeOption === document.documentElement.dataset.experience;
        choice.setAttribute('aria-pressed', String(current));
        choice.querySelector('.nq-choice-go').firstChild.textContent = current ? 'Modo atual' : modes[i].action;
      });
      dialog.showModal();
      dialog.scrollTop = 0;
    });
  }
})();
