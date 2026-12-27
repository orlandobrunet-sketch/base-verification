// NefroQuest — Utilities & Spaced-Repetition core
// Loaded before game.js; all declarations become global.

function _nqUtilsProgressStorage() {
  if (typeof window !== 'undefined' && typeof window.nqProgressStorage === 'function') return window.nqProgressStorage();
  if (typeof window !== 'undefined' && window.NQPilot && window.NQPilot.active) throw new Error('Armazenamento do piloto indisponível.');
  return localStorage;
}

// Safari não foca botões tocados ou clicados: document.activeElement fica no body.
// Guarda o último controle acionado para que os diálogos devolvam o foco a ele.
let _nqLastPressedControl = null, _nqLastPressedAt = 0;
if (typeof document !== 'undefined') document.addEventListener('click', event => {
  const target = event.target instanceof Element ? event.target.closest('button, a[href], [role="button"], [tabindex]:not([tabindex="-1"])') : null;
  if (target) { _nqLastPressedControl = target; _nqLastPressedAt = performance.now(); }
}, true);
function dialogReturnTarget() {
  const pressed = _nqLastPressedControl;
  if (pressed?.isConnected && performance.now() - _nqLastPressedAt < 1000) return pressed;
  return document.activeElement;
}

// O chamador encerra o ciclo antes de ocultar a janela ou abrir a próxima.
function manageDialogFocus(dialog, onClose, returnFocus = dialogReturnTarget(), initialFocus = null) {
  if (!returnFocus || returnFocus === document.body) returnFocus = dialogReturnTarget();
  const visible = el => el?.isConnected && el.getClientRects().length && !el.closest('[hidden], [inert]');
  const controls = () => [...dialog.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')].filter(visible);
  const keydown = event => {
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation(); onClose();
    } else if (event.key === 'Tab') {
      const items = controls(), first = items[0], last = items[items.length - 1];
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault(); first.focus();
      }
      event.stopPropagation();
    }
  };
  dialog.addEventListener('keydown', keydown);
  (initialFocus || controls()[0])?.focus({ preventScroll: true });
  return (restore = true) => {
    dialog.removeEventListener('keydown', keydown);
    if (restore && visible(returnFocus)) returnFocus.focus({ preventScroll: true });
  };
}

/* Página própria para fluxos longos (Ritual, minigames): a jornada sai de
 * cena de verdade — escondida e inerte —, o teclado fica com a página (também
 * quando o foco cai no body, que antes devolvia os atalhos de resposta à
 * jornada escondida) e fechar restaura a origem e o foco. Mesmo contrato que
 * a Forja e o Simulado implementaram cada um por conta própria. */
function nqPaginaPropria(id, rotulo, { classe = '', aoTeclar = null } = {}) {
  const binding = window.NQPilot?.captureBinding();
  const current = () => !window.NQPilot || window.NQPilot.matchesBinding(binding);
  document.getElementById(id)?.remove();
  const origem = {
    foco: document.activeElement,
    scroll: window.scrollY,
    elementos: [...document.querySelectorAll('#mainApp, #welcomeScreen')]
      .map(el => ({ el, hidden: el.classList.contains('hidden'), inert: el.inert })),
  };
  origem.elementos.forEach(({ el }) => { el.classList.add('hidden'); el.inert = true; });
  const pagina = document.createElement('section');
  pagina.id = id;
  pagina.className = ('nq-study-surface ' + classe).trim();
  pagina.setAttribute('role', 'main');
  pagina.setAttribute('aria-label', rotulo);
  const noPagina = e => { e.stopPropagation(); aoTeclar?.(e); };
  const foraDaPagina = e => {
    if (!pagina.isConnected || pagina.contains(e.target)) return;
    e.stopPropagation();
    aoTeclar?.(e);
  };
  pagina.addEventListener('keydown', noPagina);
  document.addEventListener('keydown', foraDaPagina, true);
  document.body.appendChild(pagina);
  document.body.classList.add('nq-studying');
  window.scrollTo(0, 0);
  let fechada = false;
  const fechar = (options = {}) => {
    if (fechada) return;
    fechada = true;
    document.removeEventListener('keydown', foraDaPagina, true);
    pagina.remove();
    document.body.classList.remove('nq-studying');
    if (options.restoreOrigin !== false && current()) {
      origem.elementos.forEach(({ el, hidden, inert }) => { el.classList.toggle('hidden', hidden); el.inert = inert; });
      window.scrollTo(0, origem.scroll);
      if (options.restoreFocus !== false && origem.foco?.isConnected) {
        const restaurarFoco = () => {
          if (!origem.foco.isConnected || !origem.foco.getClientRects().length || origem.foco.closest('[hidden], [inert]')) return false;
          origem.foco.focus({ preventScroll: true });
          return document.activeElement === origem.foco;
        };
        if (!restaurarFoco()) {
          // The mobile dock returns in its class MutationObserver, after closing.
          queueMicrotask(() => {
            if (!current()) return;
            const ativo = document.activeElement;
            if (ativo !== document.body && ativo !== document.documentElement) return;
            restaurarFoco();
          });
        }
      }
    }
  };
  return { pagina, fechar };
}

function nqRolagemPorTeclado(leitura) {
  // A rolagem nativa de End pode terminar depois de um Home rápido.
  // Só o leitor focado trata as teclas simples. Controles internos mantêm o padrão.
  leitura.addEventListener('keydown', event => {
    if (event.target !== leitura || event.defaultPrevented || event.isComposing ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    leitura.scrollTo({ top: event.key === 'Home' ? 0 : leitura.scrollHeight, behavior: 'instant' });
  });
}

/* Popups criados na hora (celebrações, avisos, baús) viravam só uma caixa por
 * cima: sem papel de diálogo, com o foco parado atrás e o Tab escapando para a
 * jornada. Este envoltório reaproveita manageDialogFocus e acrescenta o que
 * eles não tinham: papel e título do diálogo, foco no botão principal, Escape
 * acionando o fechar (quando o popup tem um) e foco devolvido quando o popup
 * some — seja removido do DOM, seja escondido pela classe. */
function nqDialogo(raiz, { painel = null, visivel = el => el.isConnected, origem = null } = {}) {
  if (!raiz || raiz.dataset.nqDialogo) return;
  const binding = window.NQPilot?.captureBinding();
  const current = () => !window.NQPilot || window.NQPilot.matchesBinding(binding);
  raiz.dataset.nqDialogo = '1';
  const caixa = painel || raiz.querySelector('.modal-content, .narrative-card, .forge-card, .chest-content, .brm-box, [class*="card"], [class*="-box"]') || raiz;
  caixa.setAttribute('role', 'dialog');
  caixa.setAttribute('aria-modal', 'true');
  const titulo = caixa.querySelector('h1, h2, h3, [class*="title"]');
  if (titulo) {
    titulo.id ||= 'nqDlg' + Math.random().toString(36).slice(2, 8);
    caixa.setAttribute('aria-labelledby', titulo.id);
  }
  const fechar = () => caixa.querySelector('[data-remove-id], [data-close-closest], .auth-close-btn, [aria-label^="Fechar"], [data-action^="close"]');
  const botoes = [...caixa.querySelectorAll('button:not(:disabled), [role="button"]')];
  const principal = botoes.find(b => !/^[✕×x]$/i.test((b.textContent || '').trim()) && b.getAttribute('aria-label') !== 'Fechar') || botoes[0];
  // Um clique no Safari pode manter o foco no controle anterior, como um <summary>.
  const soltar = manageDialogFocus(raiz, () => fechar()?.click(), origem || document.activeElement, principal);
  const vigia = new MutationObserver(() => {
    if (visivel(raiz)) return;
    vigia.disconnect();
    reparo.disconnect();
    delete raiz.dataset.nqDialogo;
    // O vigia roda depois do fechamento: se nesse meio-tempo outro diálogo
    // abriu e pegou o foco (Paywall → Preços), devolver à origem o roubaria.
    // Só devolve quando o foco se perdeu: no body ou ainda aqui dentro.
    const ativo = document.activeElement;
    soltar(current() && (!ativo || ativo === document.body || raiz.contains(ativo)));
  });
  // Só o que importa: o popup sair do contêiner ou mudar de classe/estilo.
  if (raiz.parentNode) vigia.observe(raiz.parentNode, { childList: true });
  vigia.observe(raiz, { attributes: true, attributeFilter: ['class', 'style'] });
  /* Minigames e o Ritual redesenham o conteúdo a cada etapa: o botão com foco
   * some e o foco cai no body, de onde o Tab escapa para a jornada. Quando o
   * conteúdo muda e o foco saiu, ele volta para o primeiro controle. */
  const reparo = new MutationObserver(() => {
    if (!raiz.isConnected) { reparo.disconnect(); return; }
    const ativo = document.activeElement;
    if (!current() || !visivel(raiz) || raiz.contains(ativo)) return;
    // Repare só o foco perdido; preserve o controle que já recebeu o foco.
    if (ativo && ativo !== document.body && ativo !== document.documentElement) return;
    const alvo = [...raiz.querySelectorAll('button:not(:disabled), [role="button"], a[href], input:not(:disabled), textarea, [tabindex="0"]')]
      .find(el => el.getClientRects().length && !/^[✕×x]$/i.test((el.textContent || '').trim()));
    alvo?.focus({ preventScroll: true });
  });
  reparo.observe(raiz, { childList: true, subtree: true });
}

    // ============ SISTEMA DE STREAK MULTIPLICADOR ============
    function getStreakMultiplier(streak) {
      if (streak >= 15) return { mult: 2.5, label: 'x2.5', css: 'streak-x5', fire: '🔥🔥🔥' };
      if (streak >= 10) return { mult: 2.0, label: 'x2', css: 'streak-x4', fire: '🔥🔥' };
      if (streak >= 7) return { mult: 1.75, label: 'x1.75', css: 'streak-x3', fire: '🔥' };
      if (streak >= 5) return { mult: 1.5, label: 'x1.5', css: 'streak-x2', fire: '🔥' };
      if (streak >= 3) return { mult: 1.25, label: 'x1.25', css: 'streak-x2', fire: '' };
      return { mult: 1, label: '', css: '', fire: '' };
    }

    function _track(event, params = {}) {
      try {
        if (typeof gtag === 'function') {
          // Mensagens de rede podem carregar e-mail, consulta e parâmetros de autenticação.
          if (event.startsWith('error_')) {
            const safe = {};
            if (Number.isInteger(params.line)) safe.line = params.line;
            if (Number.isInteger(params.status)) safe.status = params.status;
            if (event === 'error_reflection' && ['knowledge','between_two','confusion','anchoring','misread','guess'].includes(params.reason)) {
              safe.reason = params.reason;
            }
            params = safe;
          }
          gtag('event', event, params);
        }
        // Nota: _track envia SÓ para o GA4 (gtag). O Sentry é canal separado e
        // captura erros automaticamente (config no <head>). Para debug local:
        // console.debug('[analytics]', event, params);
      } catch(e) { /* silencia erros de analytics */ }
    }

    const _errorActions = new Set([
      'adminAddWhitelist', 'adminRemoveWhitelist', 'adminLoadWhitelist', 'loadAnalyticsData',
      'boardFetch', 'boardFetch_parseCache', 'syncRankingNickname', 'boardPush',
      'profileStatsPush', 'profileFetch', 'syncPendingLeaderboard'
    ]);
    function _reportError(_error, context = {}) {
      const action = _errorActions.has(context?.action) ? context.action : 'unknown';
      console.error('[NQ Error]', action);
      try {
        // Mantém o ponto de chamada, sem a mensagem e o contexto recebidos do servidor.
        window.Sentry?.captureException?.(new Error('NQ: ' + action), { extra: { action } });
      } catch {}
      _track('app_error', { action });
    }
    window._reportError = _reportError;

    // Helper de i18n leve. Uso: t('Texto PT', 'EN text'). Lê o idioma de
    // window.NQ_CONFIG.lang (definido em game.js). Default = PT (fallback seguro
    // — public médico brasileiro). Veja docs/I18N.md para a estratégia completa.
    function t(pt, en) {
      const lang = (window.NQ_CONFIG && window.NQ_CONFIG.lang) || 'pt';
      return (lang === 'en' && typeof en === 'string') ? en : pt;
    }
    window.t = t;

    // Toast centralizado — substitui alert() em toda a aplicação
    let _toastTimer = null;
    function _toast(msg, type = 'info', duration = 3000) {
      const existing = document.querySelector('.nq-toast');
      if (existing) existing.remove();
      if (_toastTimer) clearTimeout(_toastTimer);
      const el = document.createElement('div');
      el.className = 'nq-toast' + (type !== 'info' ? ' ' + type : '');
      el.textContent = msg;
      document.body.appendChild(el);
      _toastTimer = setTimeout(() => {
        el.classList.add('out');
        setTimeout(() => el.remove(), 260);
      }, duration);
    }

    function getTimeAgo(ts) {
      if (!ts) return '';
      const diff = Date.now() - ts;
      const mins = Math.floor(diff / 60000);
      if (mins < 1) return 'agora mesmo';
      if (mins < 60) return `há ${mins} min`;
      const hours = Math.floor(mins / 60);
      if (hours < 24) return `há ${hours}h`;
      const days = Math.floor(hours / 24);
      return `há ${days} dia${days > 1 ? 's' : ''}`;
    }

    function escapeHtml(s) {
      if (s == null) return '';
      return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    }
    function shuffle(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    }

    function _firstSentence(text, maxLen) {
      if (!text) return '';
      maxLen = maxLen || 140;
      const dot = text.search(/\.\s+[A-ZÁÉÍÓÚÀÂÊÔÇÃ]/);
      const cut = dot > 30 && dot < maxLen ? dot + 1 : Math.min(text.length, maxLen);
      return text.substring(0, cut).trim();
    }

    // ── Spaced Repetition (FSRS-4.5) ──────────────────────────────────────
    // Free Spaced Repetition Scheduler — modela Estabilidade (S, dias até a
    // retenção cair a 90%), Dificuldade (D, 1–10) e Retrievability (R). Mantém
    // os campos `interval` (dias) e `due` (timestamp) por compatibilidade com o
    // dashboard. Entrada binária do jogo: acerto→Good(3), erro→Again(1).
    const SR_KEY = 'nefroquest-sr-data';
    const _DAY_MS = 86400000;
    const _FSRS_W = [0.4, 0.6, 2.4, 5.8, 4.93, 0.94, 0.86, 0.01, 1.49, 0.14, 0.94, 2.18, 0.05, 0.34, 1.26, 0.29, 2.61];
    const _FSRS_DECAY = -0.5;
    const _FSRS_FACTOR = 19 / 81;       // = retençãoAlvo^(1/DECAY) − 1 para 0.9
    const _FSRS_RETENTION = 0.9;        // retenção-alvo

    function _loadSRData() {
      try { return JSON.parse(_nqUtilsProgressStorage().getItem(SR_KEY) || '{}'); } catch { return {}; }
    }
    function _saveSRData(d) {
      try { _nqUtilsProgressStorage().setItem(SR_KEY, JSON.stringify(d)); } catch(e) { console.error('[NQ] _saveSRData failed', e); }
    }

    const _clampD = d => Math.min(10, Math.max(1, d));
    const _fsrsInitD = g => _clampD(_FSRS_W[4] - _FSRS_W[5] * (g - 3));
    const _fsrsInitS = g => Math.max(0.1, _FSRS_W[g - 1]);
    const _fsrsR = (t, S) => Math.pow(1 + _FSRS_FACTOR * t / S, _FSRS_DECAY);
    const _fsrsInterval = S => Math.max(1, Math.round((S / _FSRS_FACTOR) * (Math.pow(_FSRS_RETENTION, 1 / _FSRS_DECAY) - 1)));
    const _fsrsNextD = (D, g) => _clampD(_FSRS_W[7] * _fsrsInitD(4) + (1 - _FSRS_W[7]) * (D - _FSRS_W[6] * (g - 3)));
    const _fsrsStabRecall = (D, S, R, g) => {
      const hard = g === 2 ? _FSRS_W[15] : 1;
      const easy = g === 4 ? _FSRS_W[16] : 1;
      return S * (1 + Math.exp(_FSRS_W[8]) * (11 - D) * Math.pow(S, -_FSRS_W[9]) * (Math.exp((1 - R) * _FSRS_W[10]) - 1) * hard * easy);
    };
    const _fsrsStabLapse = (D, S, R) => _FSRS_W[11] * Math.pow(D, -_FSRS_W[12]) * (Math.pow(S + 1, _FSRS_W[13]) - 1) * Math.exp((1 - R) * _FSRS_W[14]);

    function updateSRData(qid, isCorrect) {
      if (!qid) return;
      const data = _loadSRData();
      const today = new Date().setHours(0, 0, 0, 0);
      const g = isCorrect ? 3 : 1; // Good / Again
      let card = data[qid];

      // Migração de cards SM-2 antigos ({ef, interval, reps, due}) → FSRS
      if (card && card.S === undefined) {
        const ef = typeof card.ef === 'number' ? card.ef : 2.5;
        const interval = card.interval || 1;
        card = {
          S: Math.max(0.5, interval),
          D: _clampD(1 + (2.5 - ef) / 1.2 * 9),
          interval,
          due: card.due || today,
          last: card.due ? (card.due - interval * _DAY_MS) : today,
          reps: card.reps || 1,
          lapses: 0
        };
      }

      if (!card || card.S === undefined || !card.reps) {
        // Primeira revisão
        const S = _fsrsInitS(g);
        const D = _fsrsInitD(g);
        const interval = _fsrsInterval(S);
        card = { S, D, interval, due: today + interval * _DAY_MS, last: today, reps: 1, lapses: isCorrect ? 0 : 1 };
      } else {
        const t = Math.max(0, Math.round((today - (card.last || today)) / _DAY_MS));
        const R = _fsrsR(t, card.S);
        const D = _fsrsNextD(card.D, g);
        let S = g === 1 ? _fsrsStabLapse(D, card.S, R) : _fsrsStabRecall(D, card.S, R, g);
        S = Math.max(0.1, S);
        const interval = _fsrsInterval(S);
        card = {
          S, D, interval, due: today + interval * _DAY_MS, last: today,
          reps: (card.reps || 0) + 1, lapses: (card.lapses || 0) + (g === 1 ? 1 : 0)
        };
      }
      data[qid] = card;
      _saveSRData(data);
    }

    function getSRDueQuestions(qs) {
      const data = _loadSRData();
      const today = new Date().setHours(0, 0, 0, 0);
      return qs.filter(q => !q.qid || !data[q.qid] || data[q.qid].due <= today);
    }

    // Named review queues contain persisted schedules only. The broader helper
    // above also introduces unseen questions for other practice flows.
    function getSRScheduledDueQuestions(qs) {
      const data = _loadSRData();
      if (!data || typeof data !== 'object' || Array.isArray(data)) return [];
      const today = new Date().setHours(0, 0, 0, 0);
      return qs.filter(q => {
        const qid = q.qid || q.id;
        if (!qid || !Object.prototype.hasOwnProperty.call(data, qid)) return false;
        const card = data[qid];
        if (!card || typeof card !== 'object' || Array.isArray(card)) return false;
        const due = card.due;
        if (typeof due !== 'number' && (typeof due !== 'string' || !due.trim())) return false;
        const timestamp = Number(due);
        return Number.isFinite(timestamp) && timestamp <= today;
      });
    }

    // ── Modo Leitura (acessibilidade) ─────────────────────────────────────
    const READING_MODE_KEY = 'nefroquest-reading-mode';
    function _syncPreferenceHelpers() {
      document.querySelectorAll('.profile-popup [data-action="toggleReadingMode"]').forEach(button => {
        let help = button.nextElementSibling;
        if (help?.dataset.nqPreferenceHelp !== 'reading') {
          help = document.createElement('div');
          help.className = 'nql-preference-help';
          help.dataset.nqPreferenceHelp = 'reading';
          const state = document.createElement('p');
          state.className = 'nql-preference-state';
          state.dataset.nqPreferenceState = 'reading';
          const preview = document.createElement('details');
          preview.className = 'nql-reading-preview';
          const summary = document.createElement('summary');
          summary.textContent = 'Ver prévia de leitura';
          const sample = document.createElement('p');
          sample.textContent = 'Leia com calma. O texto acompanha o modo escolhido.';
          preview.append(summary, sample);
          help.append(state, preview);
          button.insertAdjacentElement('afterend', help);
        }
        const state = help.querySelector('[data-nq-preference-state]');
        const text = document.body.classList.contains('reading-mode')
          ? 'Aplicado: texto maior e mais contraste.' : 'Aplicado: leitura padrão.';
        if (state.textContent !== text) state.textContent = text;
      });
    }
    document.addEventListener('nq:header-open', event => {
      if (event.detail?.kind === 'profile') _syncPreferenceHelpers();
    });

    function _syncReadingModeButtons(on) {
      document.querySelectorAll('[data-action="toggleReadingMode"]').forEach(b => {
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      _syncPreferenceHelpers();
    }
    function applyReadingMode() {
      let on = false;
      try { on = localStorage.getItem(READING_MODE_KEY) === '1'; } catch (e) {}
      document.body.classList.toggle('reading-mode', on);
      _syncReadingModeButtons(on);
    }
    function toggleReadingMode() {
      const on = !document.body.classList.contains('reading-mode');
      document.body.classList.toggle('reading-mode', on);
      try { localStorage.setItem(READING_MODE_KEY, on ? '1' : '0'); } catch (e) {}
      _syncReadingModeButtons(on);
      if (!document.querySelector('.profile-popup.open [data-nq-preference-state="reading"]') && typeof _toast === 'function')
        _toast(on ? '🔠 Modo leitura ativado — texto maior e mais contraste.' : 'Modo leitura desativado.', 'info', 2500);
      if (typeof playSound === 'function') playSound('click');
    }
    window.toggleReadingMode = toggleReadingMode;
    window.applyReadingMode = applyReadingMode;
    // Aplica a preferência salva assim que o DOM estiver pronto.
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', applyReadingMode, { once: true });
    } else {
      applyReadingMode();
    }

    // ── Grimório de Conhecimento ──────────────────────────────────────────
    let _bibActiveFilter = 'all';

    const BIB_FAV_KEY = 'nq-bib-favorites';
    const _bibArticleData = () => typeof nefroArticles !== 'undefined' && Array.isArray(nefroArticles) ? nefroArticles : [];
    function _getBibFavorites() {
      try { return new Set(JSON.parse(localStorage.getItem(BIB_FAV_KEY) || '[]')); } catch { return new Set(); }
    }
    function _toggleBibFav(key) {
      if (!window.NQLibraryCatalog) return;
      let favs = _getBibFavorites();
      if (window.NQLibraryCatalog?.isRetiredReference?.(key) && !favs.has(key)) return;
      if (window.NQLibraryCatalog) favs = window.NQLibraryCatalog.toggleFavorite(key, favs, _bibArticleData());
      else if (favs.has(key)) { favs.delete(key); } else { favs.add(key); }
      try { localStorage.setItem(BIB_FAV_KEY, JSON.stringify([...favs])); } catch(e) {}
      const searchEl = document.getElementById('bibSearch');
      _bibRenderList(searchEl ? searchEl.value : '');
    }
    window._toggleBibFav = _toggleBibFav;

    function _setBibFilter(filterName, btn) {
      _bibActiveFilter = filterName;
      const filterWrap = document.getElementById('bibFilters');
      if (filterWrap) {
        filterWrap.querySelectorAll('.bib-filter-btn').forEach(b => {
          b.classList.toggle('active', b === btn || b.dataset.arg === filterName);
        });
      }
      const searchEl = document.getElementById('bibSearch');
      _bibRenderList(searchEl ? searchEl.value : '');
      if (typeof playSound === 'function') playSound('click');
    }
    window._setBibFilter = _setBibFilter;

    const rarityColors = {
      comum: { text: '#94a3b8', bg: 'rgba(148,163,184,0.06)', border: 'rgba(148,163,184,0.2)', label: 'Comum' },
      raro: { text: '#38bdf8', bg: 'rgba(14,165,233,0.08)', border: 'rgba(14,165,233,0.3)', label: 'Raro' },
      'épico': { text: '#c084fc', bg: 'rgba(168,85,247,0.09)', border: 'rgba(168,85,247,0.35)', label: 'Épico' },
      'épica': { text: '#c084fc', bg: 'rgba(168,85,247,0.09)', border: 'rgba(168,85,247,0.35)', label: 'Épico' },
      lendário: { text: '#ffd700', bg: 'rgba(255,215,0,0.09)', border: 'rgba(255,215,0,0.6)', label: 'Lendário' },
      lendária: { text: '#ffd700', bg: 'rgba(255,215,0,0.09)', border: 'rgba(255,215,0,0.6)', label: 'Lendário' }
    };
    const rarityScrollIcons = {
      comum: '📜',
      raro: '📜💎',
      'épico': '📜🔮',
      'épica': '📜🔮',
      lendário: '📜👑',
      lendária: '📜👑'
    };
    window.rarityScrollIcons = rarityScrollIcons;
    window.rarityColors = rarityColors;

    let _bibItems = null;
    let _bibVisibleItems = []; // rastreado para openBibResumo
    let _bibProgressBinding = null;
    function _bibEnsureProgressBinding() {
      const pilot = typeof window !== 'undefined' && window.NQPilot;
      if (pilot && typeof pilot.captureBinding === 'function' && typeof pilot.matchesBinding === 'function') {
        if (_bibProgressBinding && pilot.matchesBinding(_bibProgressBinding)) return true;
        _bibProgressBinding = pilot.captureBinding();
      } else {
        if (_bibProgressBinding === null) return true;
        _bibProgressBinding = null;
      }
      _bibItems = null;
      _bibVisibleItems = [];
      return false;
    }
    const UNLOCKED_REFS_KEY = 'nq-unlocked-refs';

    function _getUnlockedArticles() {
      try { return JSON.parse(_nqUtilsProgressStorage().getItem('unlockedArticles') || '[]'); } catch { return []; }
    }

    function _getUnlockedRefs() {
      try { return new Set(JSON.parse(_nqUtilsProgressStorage().getItem(UNLOCKED_REFS_KEY) || '[]')); } catch { return new Set(); }
    }

    function _unlockRefsFromQuestion(keys, qid) {
      if (!Array.isArray(keys) || !keys.length) return;
      let currentReferences = null;
      if (!window.NQLibraryCatalog) {
        try {
          const record = window.NQQuestionRevisionManifest?.current?.[qid];
          const current = window.questionRevisionCatalog?.current?.(qid, 'main');
          if (!record || !current || current.historical || record.recordRevision !== current.binding?.recordRevision ||
              typeof window.NQQuestionRevisions?.digest !== 'function' ||
              window.NQQuestionRevisions.digest({authorRevision: record.authorRevision, referenceRevisions: record.referenceRevisions}) !== record.recordRevision) return;
          currentReferences = record.referenceRevisions;
        } catch (_) { return; }
      }
      const set = _getUnlockedRefs();
      let changed = false;
      keys.forEach(k => {
        const eligible = typeof k === 'string' && k && (window.NQLibraryCatalog
          ? !window.NQLibraryCatalog.isRetiredReference(k)
          : Object.prototype.hasOwnProperty.call(currentReferences, k) && /^sha256:[a-f0-9]{64}$/.test(currentReferences[k]));
        if (eligible && !set.has(k)) { set.add(k); changed = true; }
      });
      if (changed) {
        try { _nqUtilsProgressStorage().setItem(UNLOCKED_REFS_KEY, JSON.stringify([...set])); } catch(e) { console.error('[NQ] _unlockRefsFromQuestion failed', e); }
        _bibItems = null;
      }
    }

    function _buildBibItems() {
      if (!window.NQLibraryCatalog) return [];
      const isUserAdmin = (typeof isAdminUser === 'function' && isAdminUser()) || (typeof window.isAdminUser === 'function' && window.isAdminUser());
      const unlockedIdxs = _getUnlockedArticles();
      const unlockedRefs = _getUnlockedRefs();
      const items = [];

      // refsDB — desbloqueadas conforme aparecem nas referências de questões acertadas
      if (typeof refsDB === 'object' && refsDB !== null) {
        Object.entries(refsDB).forEach(([key, r]) => {
          if (window.NQLibraryCatalog?.isRetiredReference?.(key)) return;
          const isUnlocked = isUserAdmin || unlockedRefs.has(key);
          items.push({
            _bibKey:    key,                                          // chave única para dedup
            kind: 'source', _catalogueTitle: r.label || '', _catalogueSource: r.journal || '', _catalogueYear: r.ano || '',
            _catalogueUrl: r.url || '',
            label:      isUnlocked ? (r.label || '') : 'Referência bloqueada',
            autores:    '',
            jornal:     isUnlocked ? (r.journal || '') : '',
            ano:        isUnlocked ? (r.ano || '') : '',
            tipo:       isUnlocked ? (r.badge || 'REF') : 'REF',
            tipoColor:  r.badgeColor || '#64748b',
            impacto:    isUnlocked ? (r.impacto || '') : '',
            url:        isUnlocked ? (r.url || '') : '',
            icon:       isUnlocked ? (r.icon || '📖') : '🔒',
            locked:     !isUnlocked,
            _lockType:  'ref',
            resumo:     r.resumo || '',
            conclusao:  r.conclusao || '',
            curiosidade: r.curiosidade || '',
          });
        });
      }

      if (window.NQLibraryCatalog) items.push(...window.NQLibraryCatalog.historicalReferenceItems({ unlockedRefs, favorites: _getBibFavorites() }));

      // O Grimório também funciona quando o Painel não está disponível.
      function articleLink(value) {
        if (!value) return '';
        try {
          const url = new URL(value);
          return url.protocol === 'https:' ? url.href : '';
        } catch { return ''; }
      }

      // nefroArticles — desbloqueados conforme baús abertos
      if (typeof nefroArticles !== 'undefined' && Array.isArray(nefroArticles)) {
        const total = nefroArticles.length;
        nefroArticles.forEach((a, idx) => {
          const isUnlocked = isUserAdmin || (window.NQLibraryCatalog
            ? window.NQLibraryCatalog.articleUnlocked(idx, nefroArticles, unlockedIdxs) : unlockedIdxs.includes(idx));
          items.push({
            _bibKey:    `__art_${idx}`,                              // chave única para dedup
            kind: 'scroll', _catalogueTitle: a.titulo || '', _catalogueSource: a.jornal || '', _catalogueYear: a.ano || '',
            _catalogueUrl: a.url || '',
            label:      isUnlocked ? (a.titulo || '') : 'Artigo bloqueado',
            autores:    isUnlocked ? (a.autores || '') : '',
            jornal:     isUnlocked ? (a.jornal  || '') : '',
            ano:        isUnlocked ? (a.ano     || '') : '',
            tipo:       'ARTIGO',
            tipoColor:  '#0e7490',
            impacto:    isUnlocked ? (a.impacto || '') : '',
            url:        isUnlocked ? articleLink(a.url) : '',
            icon:       isUnlocked ? (rarityScrollIcons[a.raridade || 'comum'] || '📜') : '🔒',
            locked:     !isUnlocked,
            _lockType:  'article',
            raridade:   a.raridade || 'comum',
            _totalArticles: total,
            resumo:     isUnlocked ? (a.resumo     || '') : '',
            conclusao:  isUnlocked ? (a.conclusao  || '') : '',
            curiosidade: isUnlocked ? (a.curiosidade || '') : '',
          });
        });
      }

      // De-duplicação por _bibKey (chave única da fonte).
      // Mantém o mais completo quando a mesma chave aparece mais de uma vez
      // (ex: entrada duplicada na refsDB). NÃO faz dedup por journal — journals
      // genéricos como "New England Journal of Medicine" são compartilhados por
      // dezenas de refs distintas e colapsar por journal eliminaria a maioria delas.
      const _score = it => (!it.locked ? 100 : 0) + (it.resumo ? 4 : 0) + (it.conclusao ? 2 : 0) + (it.curiosidade ? 1 : 0);
      const _seen = new Map();
      const deduped = [];
      for (const it of items) {
        const k = it._bibKey;
        if (!_seen.has(k)) {
          _seen.set(k, deduped.length);
          deduped.push(it);
        } else {
          const idx = _seen.get(k);
          if (_score(it) > _score(deduped[idx])) deduped[idx] = it;
        }
      }

      const byAccessAndTitle = (a, b) => {
        if (a.locked !== b.locked) return a.locked ? 1 : -1;
        return (a.displayTitle || a.label).localeCompare(b.displayTitle || b.label, 'pt', { sensitivity: 'base' });
      };
      // Preserve a precedência dos rótulos publicados na seleção de variantes.
      deduped.sort(byAccessAndTitle);
      const contents = window.NQLibraryCatalog
        ? window.NQLibraryCatalog.collapseLibraryItems(deduped, { articles: _bibArticleData(), favorites: _getBibFavorites() })
        : deduped;
      // Os títulos localizados só são atribuídos à variante selecionada.
      return contents.sort(byAccessAndTitle);
    }

    /* O acervo vem de refs.js e articles.js, carregados sob demanda. Sem eles,
     * esta tela dizia "0/0 artigos" e "Nenhuma referência encontrada" — que lê
     * como Grimório vazio, não como catálogo que não chegou. Denominador zero
     * não é um total; é a ausência de total. */
    const _acervoDisponivel = () => !!window.NQLibraryCatalog && (
      (typeof refsDB === 'object' && refsDB !== null) ||
      (typeof nefroArticles !== 'undefined' && Array.isArray(nefroArticles)));

    function _bibEstado(html) {
      const list = document.getElementById('bibList');
      const count = document.getElementById('bibCount');
      if (count) count.textContent = '';
      if (list) list.innerHTML = html;
    }

    function _bibRenderList(query) {
      _bibEnsureProgressBinding();
      if (!_acervoDisponivel()) {
        _bibEstado(`<div class="bib-empty" role="status">O acervo não pôde ser carregado.<br><button type="button" class="bib-retry" data-action="_bibTentarNovamente">Tentar novamente</button></div>`);
        return;
      }
      const items = _buildBibItems();
      const q = (query || '').trim().toLowerCase();

      const unlockedItems = items.filter(it => !it.locked);
      const lockedRefs    = items.filter(it =>  it.locked && it._lockType === 'ref');
      const lockedArts    = items.filter(it =>  it.locked && it._lockType === 'article');
      const historicalItems = items.filter(it => it.retired);

      const filtered = q
        ? [...unlockedItems, ...historicalItems].filter(it =>
            [it.label, it.displayTitle, it.originalTitle, ...(it.aliasTitles || [])].some(title => title?.toLowerCase().includes(q)) ||
            it.autores.toLowerCase().includes(q) ||
            it.jornal.toLowerCase().includes(q) ||
            it.tipo.toLowerCase().includes(q) ||
            it.impacto.toLowerCase().includes(q)
          )
        : unlockedItems;

      const list = document.getElementById('bibList');
      const count = document.getElementById('bibCount');
      if (!list) return;

      if (count) {
        const workCount = values => window.NQLibraryCatalog ? window.NQLibraryCatalog.groupLibraryItems(values.filter(item => !item.retired)).length : values.length;
        count.textContent = q
          ? `${workCount(filtered)} resultado${workCount(filtered) !== 1 ? 's' : ''}`
          : `${workCount(unlockedItems)}/${workCount(items)} obras com conteúdo descoberto`;
        const historicalCount = (q ? filtered : historicalItems).filter(item => item.retired).length;
        if (historicalCount) count.textContent += ` · ${historicalCount} registro${historicalCount === 1 ? '' : 's'} histórico${historicalCount === 1 ? '' : 's'}`;
      }

      // Banner explicativo de como desbloquear (topo da lista, sempre visível)
      const infoBanner = !q
        ? `<div class="bib-info-banner">
  <span class="bib-info-banner-icon">📖</span>
  <span>Artigos são desbloqueados quando você acerta as questões ou abre baús.</span>
</div>`
        : '';

      // Refs bloqueadas: card único de resumo (não lista individual)
      // Usa o total real de refsDB menos as já desbloqueadas para exibir a contagem correta
      const _totalRefsReal = (typeof refsDB === 'object' && refsDB) ? Object.keys(refsDB).filter(key => !window.NQLibraryCatalog?.isRetiredReference?.(key)).length : 0;
      const catalogue = window.NQLibraryCatalog;
      const visibleWorkKeys = new Set(catalogue ? [...unlockedItems, ...lockedArts].map(item => catalogue.workKey(item)) : []);
      const pairedLockedRefs = catalogue ? lockedRefs.filter(item => {
        const key = catalogue.workKey(item);
        return key.startsWith('work:') && visibleWorkKeys.has(key);
      }) : [];
      const _lockedRefsCount = _totalRefsReal - unlockedItems.filter(it => it._lockType === 'ref').length - pairedLockedRefs.length;
      const hintCard = (!q && _lockedRefsCount > 0)
        ? `<div class="bib-card bib-hint-card">
  <div class="bib-card-top">
    <span class="bib-card-icon">🔒</span>
    <span class="bib-card-label">${_lockedRefsCount} referência${_lockedRefsCount !== 1 ? 's' : ''} ainda bloqueada${_lockedRefsCount !== 1 ? 's' : ''}</span>
  </div>
  <div class="bib-unlock-hint">Acerte mais questões para revelar as referências que elas citam</div>
</div>`
        : '';

      // Visíveis: desbloqueados + artigos bloqueados individualmente
      let visibleItems = q ? filtered : [...unlockedItems, ...pairedLockedRefs, ...lockedArts, ...historicalItems];

      if (_bibActiveFilter === 'legendary') {
        visibleItems = visibleItems.filter(it => it.raridade === 'legendary' || it.raridade === 'lendário' || it.raridade === 'lendária');
      } else if (_bibActiveFilter === 'epic') {
        visibleItems = visibleItems.filter(it => it.raridade === 'epic' || it.raridade === 'épico' || it.raridade === 'épica');
      } else if (_bibActiveFilter === 'rare') {
        visibleItems = visibleItems.filter(it => it.raridade === 'rare' || it.raridade === 'raro' || it.raridade === 'uncommon' || it.raridade === 'incomum');
      } else if (_bibActiveFilter === 'guideline') {
        visibleItems = visibleItems.filter(it => it.tipo === 'GUIDELINE' || (it.label && it.label.toLowerCase().includes('kdigo')) || (it.jornal && it.jornal.toLowerCase().includes('kdigo')));
      } else if (_bibActiveFilter === 'favorites') {
        const favs = _getBibFavorites();
        visibleItems = items.filter(it => catalogue ? catalogue.favoriteFor(it._bibKey, favs, _bibArticleData()) : favs.has(it._bibKey));
        if (q) visibleItems = visibleItems.filter(it => [it._catalogueTitle, it.label, it.displayTitle, it.originalTitle, ...(it.aliasTitles || []), it.autores, it.jornal].some(value => String(value || '').toLowerCase().includes(q)));
      }

      _bibVisibleItems = visibleItems;

      if (!visibleItems.length && !hintCard) {
        const emptyMsg = _bibActiveFilter === 'favorites'
          ? '<div class="bib-empty">Nenhum favorito ainda. Clique na ⭐ em qualquer artigo para salvar aqui.</div>'
          : '<div class="bib-empty">Nenhuma referência encontrada.</div>';
        list.innerHTML = infoBanner + emptyMsg;
        return;
      }

      const cards = visibleItems.map(it => {
        if (it.locked) {
          const saved = catalogue ? catalogue.favoriteFor(it._bibKey, _getBibFavorites(), _bibArticleData()) : _getBibFavorites().has(it._bibKey);
          return `<div class="bib-card bib-card-locked">
  <div class="bib-card-top">
    <span class="bib-card-icon">🔒</span>
    <span class="bib-card-label">${it.retired || saved ? escapeHtml(it.displayTitle || it._catalogueTitle || it.label) : it._lockType === 'ref' ? 'Fonte clínica bloqueada' : 'Artigo bloqueado'}</span>
    <span class="bib-badge" style="background:#0e749022;color:#0e7490;border:1px solid #0e749055;">${it.retired ? 'HISTÓRICO' : 'ARTIGO'}</span>
  </div>
  <div class="bib-unlock-hint">${it.retired ? escapeHtml(it.unlockHint) : it._lockType === 'ref' ? 'Acerte uma questão que cite esta fonte para liberar o resumo' : 'Abra mais baús para revelar este artigo no Grimório'}</div>
  ${saved ? `<div class="bib-card-actions"><button class="bib-resumo-btn" disabled aria-disabled="true">🔒 Resumo bloqueado</button><button class="bib-fav-btn active" data-action="_toggleBibFav" data-arg="${escapeHtml(it._bibKey)}" title="Remover dos favoritos" aria-label="Remover dos favoritos">★</button></div>` : ''}
</div>`;
        }
        const displayTitle = escapeHtml(it.displayTitle || it.label);
        const publicationUrl = it.publicationUrl || it.url;
        const authors = it.autores || it.bibliographicAuthors;
        const labelHtml = publicationUrl
          ? `<a href="${escapeHtml(publicationUrl)}" target="_blank" rel="noopener">${displayTitle}</a>`
          : displayTitle;
        const metaParts = [
          it.jornal ? escapeHtml(it.jornal) : '',
          it.ano    ? escapeHtml(String(it.ano)) : '',
        ].filter(Boolean);
        const itemIdx = visibleItems.indexOf(it);
        const isFav = catalogue ? catalogue.favoriteFor(it._bibKey, _getBibFavorites(), _bibArticleData()) : _getBibFavorites().has(it._bibKey);
        let cardStyle = '';
        let rarityLabel = '';
        if (it._lockType === 'article') {
          const rarity = (it.raridade || 'comum').toLowerCase();
          const rInfo = rarityColors[rarity] || rarityColors.comum;
          cardStyle = `background:${rInfo.bg};border-color:${rInfo.border};box-shadow:0 0 10px ${rInfo.border};`;
          rarityLabel = `<span style="background:${rInfo.bg};color:${rInfo.text};border:1px solid ${rInfo.border};padding:2px 8px;border-radius:10px;font-size:0.68rem;font-weight:bold;text-transform:uppercase;margin-left:6px;font-family:'Cinzel',serif;display:inline-block;vertical-align:middle;">${rInfo.label}</span>`;
        }
        return `<div class="bib-card" style="${cardStyle}">
  <div class="bib-card-top">
    <span class="bib-card-icon">${escapeHtml(it.icon)}</span>
    <span class="bib-card-label">${labelHtml}${rarityLabel}</span>
    <span class="bib-badge" style="background:${it.tipoColor}22;color:${it.tipoColor};border:1px solid ${it.tipoColor}55;">${escapeHtml(it.tipo)}</span>
  </div>
  ${authors ? `<div class="bib-card-authors">${escapeHtml(authors)}</div>` : ''}
  ${metaParts.length ? `<div class="bib-card-meta">${metaParts.map(p => `<span>${p}</span>`).join('')}</div>` : ''}
  ${(catalogue?.relatedSources?.(it) || []).map(link => `<div class="bib-card-meta"><a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(link.label)} ↗</a></div>`).join('')}
  ${it.impacto ? `<div class="bib-card-impacto">${escapeHtml(it.impacto)}</div>` : ''}
  <div class="bib-card-actions">
    <button class="bib-resumo-btn" data-action="openBibResumo" data-pass-this="1" data-item-idx="${itemIdx}">📝 Resumo rápido</button>
    <button class="bib-fav-btn${isFav ? ' active' : ''}" data-action="_toggleBibFav" data-arg="${it._bibKey}" title="${isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}" aria-label="${isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}">★</button>
  </div>
</div>`;
      });
      const html = new Map(visibleItems.map((item, index) => [item._bibKey, cards[index]]));
      const grouped = catalogue ? catalogue.groupLibraryItems(visibleItems).map(work => `
        <section class="bib-work${work.variants.length > 1 ? ' has-variants' : ''}" data-bib-work="${escapeHtml(work.key)}">
          ${work.variants.length > 1 ? '<p class="bib-work-heading">Mesma publicação · resumos com acessos separados</p>' : ''}
          ${work.variants.map(item => html.get(item._bibKey)).join('')}
        </section>`).join('') : cards.join('');
      list.innerHTML = infoBanner + grouped + hintCard;
    }

    function openBibliotecaModal() {
      _bibEnsureProgressBinding();
      const binding = _bibProgressBinding;
      const current = () => !window.NQPilot || window.NQPilot.matchesBinding(binding);
      if (typeof window.openDashboard === 'function') {
        return window.openDashboard({ tab: 'library' });
      }
      const modal = document.getElementById('bibliotecaModal');
      if (!modal) return;
      _bibActiveFilter = 'all';
      const filterWrap = document.getElementById('bibFilters');
      if (filterWrap) {
        filterWrap.querySelectorAll('.bib-filter-btn').forEach(b => {
          b.classList.toggle('active', b.dataset.arg === 'all');
        });
      }
      _bibItems = null; // rebuild para refletir baús recém-abertos
      modal.classList.remove('hidden');
      /* Antes esta tela desenhava com o que houvesse na memória. Aberta durante
       * a carga ociosa, mostrava acervo vazio sem dizer que ainda estava
       * carregando; com a rede falhando, mostrava o mesmo vazio para sempre.
       * Agora ela espera o acervo e oferece nova tentativa quando falha. */
      if (!_acervoDisponivel() && typeof carregarDadosGrimorio === 'function') {
        _bibEstado('<div class="bib-empty" role="status">Carregando o acervo…</div>');
        carregarDadosGrimorio()
          .then(() => { if (current() && !modal.classList.contains('hidden')) { _bibItems = null; _bibRenderList(document.getElementById('bibSearch')?.value || ''); } })
          .catch(() => { if (current() && !modal.classList.contains('hidden')) _bibRenderList(''); });
      } else {
        _bibRenderList('');
      }
      const searchEl = document.getElementById('bibSearch');
      if (searchEl) {
        searchEl.value = '';
        searchEl.oninput = () => _bibRenderList(searchEl.value);
        setTimeout(() => { if (current() && !modal.classList.contains('hidden')) searchEl.focus(); }, 80);
      }
      const form = document.getElementById('bibSuggestForm');
      if (form) form.onsubmit = _bibSubmitSuggest;
    }

    function _bibTentarNovamente() {
      _bibEnsureProgressBinding();
      const binding = _bibProgressBinding;
      const current = () => !window.NQPilot || window.NQPilot.matchesBinding(binding);
      if (typeof carregarDadosGrimorio !== 'function') return;
      _bibEstado('<div class="bib-empty" role="status">Carregando o acervo…</div>');
      carregarDadosGrimorio()
        .then(() => { if (current()) { _bibItems = null; _bibRenderList(document.getElementById('bibSearch')?.value || ''); } })
        .catch(() => { if (current()) _bibRenderList(''); });
    }
    window._bibTentarNovamente = _bibTentarNovamente;

    function closeBibliotecaModal(options) {
      if (document.getElementById('nqDashboard') && typeof window.closeDashboard === 'function') {
        window.closeDashboard(options);
      }
      const modal = document.getElementById('bibliotecaModal');
      if (modal) modal.classList.add('hidden');
      // Colapsa o formulário de sugestão ao fechar
      const fields = document.getElementById('bibSuggestFields');
      const btn = document.querySelector('.bib-suggest-toggle');
      if (fields) fields.classList.remove('show');
      if (btn) btn.classList.remove('open');
      if (btn) btn.setAttribute('aria-expanded', 'false');
    }

    if (typeof window !== 'undefined') window.NQPilot?.onContextChange(() => {
      _bibItems = null;
      _bibVisibleItems = [];
      _bibProgressBinding = null;
      closeBibliotecaModal({ restoreFocus: false });
      document.querySelectorAll('.bib-resumo-modal').forEach(element => element.remove());
    });

    // Renderiza o popup de resumo (mesmo visual usado no Grimório) a partir de
    // um item com os textos e metadados já cadastrados da publicação.
    function _showResumoModal(it, origem = null) {
      if (!it) return;
      document.querySelectorAll('.bib-resumo-modal').forEach(el => el.remove());

      const rarity = String(it.raridade || it.rarity || '').trim().toLocaleLowerCase('pt-BR');
      const rarityLabels = { comum: 'Comum', raro: 'Raro', 'épico': 'Épico', 'lendário': 'Lendário' };
      const rarityLabel = Object.prototype.hasOwnProperty.call(rarityLabels, rarity) ? rarityLabels[rarity] : '';
      const badge = String(it.badge || '');
      const type = String(it.tipo || '');
      const sourceType = (badge || type).trim();
      const validType = sourceType && sourceType.length <= 160 && !/[\u0000-\u001f\u007f]/.test(sourceType);
      const accent = String(it.badgeColor || it.tipoColor || '').trim();
      const validAccent = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(accent);
      const metadata = [
        badge ? `<span class="nqreader-badge">${escapeHtml(badge)}</span>` : '',
        rarityLabel ? `<span class="nqreader-rarity">${rarityLabel}</span>` : '',
        type && type !== badge ? `<span class="nqreader-type">${escapeHtml(type)}</span>` : '',
      ].filter(Boolean).join('');
      const sections = [['resumo', 'Resumo'], ['conclusao', 'Conclusão principal'], ['curiosidade', 'Curiosidade'], ['impacto', 'Impacto na nefrologia']];
      const renderSection = ([key, title]) =>
        `<section class="nqreader-section nqreader-${key}"><h3>${title}</h3><p>${escapeHtml(it[key] || 'Esta entrada não possui resumo cadastrado.')}</p></section>`;
      const detailsHtml = sections.slice(1).filter(([key]) => it[key]).map(renderSection).join('');
      const bodyHtml = renderSection(sections[0]) + (detailsHtml ? `<div class="nqreader-details">${detailsHtml}</div>` : '');
      const layout = sections.reduce((length, [key]) => length + String(it[key] || '').length, 0) <= 700 ? 'compact' : 'extended';
      const overlay = document.createElement('div');
      overlay.className = 'bib-resumo-modal nqnarr-overlay nqreader-overlay';
      overlay.innerHTML = `
        <section class="nqnarr-card nqreader-card" data-reader-layout="${layout}"${rarityLabel ? ` data-reader-rarity="${rarity}"` : ''}${validType ? ` data-reader-type="${escapeHtml(sourceType)}"` : ''}${validAccent ? ` style="--nqreader-accent:${accent}"` : ''}>
          <div class="nqnarr-reading" role="region" tabindex="0" aria-label="Resumo e referência do artigo">
            <header class="nqreader-heading">
              <div class="nqreader-emblem" aria-hidden="true">
                <svg viewBox="0 0 64 64" fill="none"><path class="nqreader-seal-ring" d="M32 3 40 8 49 9 54 18 61 25 58 35 58 44 48 49 42 58 32 57 22 58 16 49 6 44 6 35 3 25 10 18 15 9 24 8Z"/><path d="M17 22c6-3 10-2 15 1 5-3 9-4 15-1v23c-6-3-10-2-15 1-5-3-9-4-15-1Z"/><path d="M32 23v23M22 28l5 1M22 34l5 1M37 29l5-1M37 35l5-1"/><path class="nqreader-seal-spark" d="m32 10 2 4 4 2-4 2-2 4-2-4-4-2 4-2Z"/></svg>
              </div>
              <p class="nqnarr-chapter">Resumo científico${it.ano ? ' · ' + escapeHtml(String(it.ano)) : ''}</p>
              <h2>${escapeHtml(it.label || '')}</h2>
              ${metadata ? `<div class="nqreader-meta">${metadata}</div>` : ''}
              ${it.originalTitle ? `<p class="nqreader-reference">Título original · <cite lang="en">${escapeHtml(it.originalTitle)}</cite></p>` : ''}
              ${it.autores || it.jornal ? `<p class="nqreader-reference">${it.autores ? escapeHtml(it.autores) : ''}${it.autores && it.jornal ? '<br>' : ''}${it.jornal ? '<em>' + escapeHtml(it.jornal) + '</em>' : ''}</p>` : ''}
            </header>
            <div class="nqreader-sections">${bodyHtml}</div>
          </div>
          <footer class="nqnarr-footer">
            <span class="nqreader-footer-seal" aria-hidden="true"><span>✧</span> ${rarityLabel ? rarityLabel + ' · ' : ''}Acervo científico</span>
            <button class="nqnarr-primary nqreader-finish" data-action="closeBibResumo"><span class="nqreader-finish-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 4h12a2 2 0 0 1 2 2v14H6a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2Z"/><path d="M6 4v13m-3 0h16M10 9l2 2 4-4"/></svg></span><span>Concluir leitura</span><span class="nqreader-finish-arrow" aria-hidden="true">→</span></button>
          </footer>
        </section>
      `;
      document.body.appendChild(overlay);
      nqDialogo(overlay, { origem });
    }

    function openBibResumo(btn) {
      if (!window.NQLibraryCatalog) return;
      if (!_bibEnsureProgressBinding()) return;
      const idx = parseInt(btn?.dataset?.itemIdx ?? '-1', 10);
      const it = _bibVisibleItems[idx];
      if (!it || it.locked || it.retired || window.NQLibraryCatalog?.isRetiredReference?.(it._bibKey)) return;
      _showResumoModal({ ...it, label: it.displayTitle || it.label, autores: it.autores || it.bibliographicAuthors,
        badge: it._lockType === 'ref' ? it.tipo : '', tipo: it._lockType === 'article' ? 'ARTIGO' : '' }, btn);
    }

    // Guarda apenas a fonte do cartão renderizado, sem alterar o objeto editorial.
    const _refResumoSources = new WeakMap();

    // Questão e Grimório compartilham o leitor em popup. Chamadas legadas por
    // chave continuam válidas; o botão preserva a fonte de uma revisão histórica.
    function openRefResumo(source) {
      if (!window.NQLibraryCatalog) return;
      const key = typeof source === 'string' ? source : source?.dataset?.arg;
      if (window.NQLibraryCatalog?.isRetiredReference?.(key)) return;
      const button = typeof source === 'string'
        ? [...document.querySelectorAll('.ref-resumo-btn[data-action="openRefResumo"]')]
          .find(element => element.dataset.arg === key && element.getClientRects().length)
        : source;
      // Registered question/history buttons retain their editorial snapshot.
      // A catalog key alone does not grant discovery or access to a locked source.
      const registered = button && _refResumoSources.get(button);
      const catalogueAccess = _getUnlockedRefs().has(key)
        || (typeof window.isAdminUser === 'function' && window.isAdminUser());
      const r = registered || (catalogueAccess && typeof refsDB === 'object' && refsDB && refsDB[key]);
      if (!r) return;
      _showResumoModal({
        label:       r.label || '',
        autores:     '',
        jornal:      r.journal || '',
        ano:         r.ano || '',
        resumo:      r.resumo || '',
        conclusao:   r.conclusao || '',
        curiosidade: r.curiosidade || '',
        impacto:     r.impacto || '',
        badge:       r.badge || '',
        tipo:        r.tipo || '',
        badgeColor:  r.badgeColor || '',
      }, button);
      try { if (typeof _track === 'function') _track('ref_resumo_opened', { key }); } catch {}
    }

    function closeBibResumo() {
      document.querySelectorAll('.bib-resumo-modal').forEach(el => el.remove());
    }

    function toggleBibSuggestForm() {
      const fields = document.getElementById('bibSuggestFields');
      const btn = document.querySelector('.bib-suggest-toggle');
      if (!fields) return;
      const isOpen = fields.classList.contains('show');
      fields.classList.toggle('show', !isOpen);
      if (btn) btn.classList.toggle('open', !isOpen);
      if (btn) btn.setAttribute('aria-expanded', String(!isOpen));
      if (!isOpen) {
        nqDialogo(fields, { painel: fields.firstElementChild, visivel: el => el.classList.contains('show') });
        document.getElementById('bibSuggestUrl')?.focus();
      }
    }

    function closeBibliotecaModalOutside() {
      // Desativado: o modal fecha só pelo X (clicar fora fechava por acidente).
    }

    async function _bibSubmitSuggest(e) {
      e.preventDefault();
      const form = e.currentTarget;
      const btn = form.querySelector('.bib-submit-btn');
      if (btn?.disabled) return;
      const campos = ['bibSuggestUrl', 'bibSuggestReason', 'bibSuggestName', 'bibSuggestEmail']
        .map(id => form.querySelector(`#${id}`));
      const valoresBrutos = campos.map(campo => campo?.value ?? '');
      const [urlVal, reasonVal, nomeVal, emailVal] = valoresBrutos.map(valor => valor.trim());
      const msgEl = document.getElementById('bibSuggestMsg');
      msgEl?.setAttribute('role', 'status');
      const recusar = (texto) => {
        if (msgEl) { msgEl.textContent = texto; msgEl.className = 'bib-suggest-msg err'; msgEl.style.display = ''; }
      };
      if (!urlVal && !reasonVal) { recusar('Preencha pelo menos um campo.'); return; }
      /* A função send-contact exige name, email e message não vazios, e valida
       * o e-mail por regex. O formulário mandava apenas subject e message —
       * então TODA sugestão voltava 400, e a tela dizia "Erro ao enviar. Tente
       * novamente", que promete um sucesso que nunca viria.
       *
       * Recusar aqui, com o motivo, evita a viagem inútil e diz o que fazer. */
      if (!nomeVal) { recusar('Informe seu nome para enviarmos a sugestão.'); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) { recusar('Informe um e-mail válido — é como respondemos sobre a sugestão.'); return; }
      if (msgEl) { msgEl.textContent = ''; msgEl.style.display = 'none'; }
      if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.textContent = 'Enviando…'; }
      // Um único prazo inclui a sessão, que pode não responder ao AbortSignal.
      const controller = new AbortController();
      let timer;
      const prazo = new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('Tempo de confirmação esgotado'));
        }, 30000);
      });
      const aguardar = operacao => Promise.race([operacao, prazo]);
      try {
        // SUPA_URL é definida em auth.js no escopo global (plain script).
        // window.NQ_CONFIG.SUPA_URL é fallback caso ordem de carregamento mude.
        const supaUrl = (typeof SUPA_URL !== 'undefined') ? SUPA_URL
          : (window.NQ_CONFIG && window.NQ_CONFIG.SUPA_URL)
          || 'https://wviutasgroltjuyxpevc.supabase.co';
        // Auth obrigatória (verify_jwt) — sem apikey/Authorization o Supabase
        // rejeita com 401. Logado: usa o JWT da sessão; visitante: publishable key.
        const _supaKey = (window.NQ_CONFIG && window.NQ_CONFIG.SUPA_KEY)
          || (typeof SUPA_KEY !== 'undefined' ? SUPA_KEY : '');
        let _authToken = _supaKey;
        try {
          const _sess = await aguardar((typeof _supaClient !== 'undefined' ? _supaClient : null)?.auth?.getSession());
          _authToken = _sess?.data?.session?.access_token || _supaKey;
        } catch (err) { if (controller.signal.aborted) throw err; }
        const res = await aguardar(fetch(supaUrl + '/functions/v1/send-contact', {
          method: 'POST',
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json', apikey: _supaKey, Authorization: `Bearer ${_authToken}` },
          // O contrato é { name, email, message }. `subject` não existe nele e
          // era descartado; o assunto vai no corpo, onde é lido.
          body: JSON.stringify({
            name: nomeVal,
            email: emailVal,
            message: `[Sugestão de artigo]\n\nURL/DOI: ${urlVal || '(não informado)'}\n\nJustificativa: ${reasonVal || '(não informada)'}`,
          }),
        }));
        if (res.ok) {
          if (msgEl) { msgEl.textContent = 'Sugestão enviada! Obrigado pela contribuição.'; msgEl.className = 'bib-suggest-msg ok'; msgEl.style.display = ''; }
          if (campos.every((campo, i) => (campo?.value ?? '') === valoresBrutos[i])) form.reset();
        } else {
          throw new Error('HTTP ' + res.status);
        }
      } catch {
        recusar(controller.signal.aborted
          ? 'Não foi possível confirmar o envio. Sua sugestão continua aqui. Você pode tentar novamente.'
          : 'Erro ao enviar. Tente novamente.');
      } finally {
        clearTimeout(timer);
        if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = 'Enviar sugestão'; }
      }
    }

    // ── Motor Adaptativo de Aprendizado (E1 — IRT leve) ──────────────────
    function calculateUserTheta(cat) {
      let stats = {};
      try {
        const raw = _nqUtilsProgressStorage().getItem('nefroquest-detailed-stats');
        if (raw) stats = JSON.parse(raw) || {};
      } catch (e) {}

      const catStats = stats.byCategory && stats.byCategory[cat];
      
      // 1. Linha de base acumulada
      let theta = 2.0; // Início neutro (médio)
      if (catStats && typeof catStats.total === 'number' && catStats.total > 0) {
        const correct = catStats.correct || 0;
        const total = catStats.total;
        const p = Math.max(0.05, Math.min(0.95, correct / total));
        const logit = Math.log(p / (1 - p));
        theta = 2.0 + logit * 0.5; // p=0.5 -> 2.0, p=0.95 -> 2.94, p=0.05 -> 1.05
      }

      // 2. Refinamento sequencial via SGD no histórico recente (últimas 100 questões)
      const history = stats.questionHistory;
      const bank = (typeof window !== 'undefined' && Array.isArray(window.questionBank))
        ? window.questionBank
        : (typeof questionBank !== 'undefined' && Array.isArray(questionBank) ? questionBank : null);
      if (Array.isArray(history) && history.length > 0 && bank) {
        // Índice id→questão construído uma vez: evita O(histórico × banco) por
        // draw (o banco tem ~1000 questões; isto roda a cada drawQuestion).
        const bankById = new Map();
        for (const item of bank) {
          const key = item.id || item.qid;
          if (key != null && !bankById.has(key)) bankById.set(key, item);
        }
        const relevant = [];
        // Cap defensivo nas últimas 100 (alinha o comentário; o histórico já é
        // capado em 100 na escrita — game.js). Achado Greptile, PR #530.
        const startIdx = Math.max(0, history.length - 100);
        for (let i = history.length - 1; i >= startIdx; i--) {
          const h = history[i];
          if (!h || !h.qid) continue;
          // Localizar questão no banco para extrair categoria e dificuldade nominal
          const q = bankById.get(h.qid);
          if (q && (q.c === cat || q.cat === cat)) {
            const diffStr = q._d || q.diff || 'medium';
            const b = diffStr === 'easy' ? 1.0 : diffStr === 'hard' ? 3.0 : 2.0;
            relevant.push({ isCorrect: !!h.correct, b });
          }
        }

        const alpha = 0.3; // taxa de aprendizado
        for (const step of relevant) {
          const pCorrect = 1 / (1 + Math.exp(-(theta - step.b)));
          const actual = step.isCorrect ? 1.0 : 0.0;
          theta = theta + alpha * (actual - pCorrect);
        }
      }

      // Clampar para faixa de segurança
      return Math.min(3.5, Math.max(0.5, theta));
    }
    window.calculateUserTheta = calculateUserTheta;

    function getAdaptiveTargetDifficulty(theta) {
      if (theta < 1.3) return 'easy';
      if (theta > 2.3) return 'hard';
      return 'medium';
    }
    window.getAdaptiveTargetDifficulty = getAdaptiveTargetDifficulty;


    // ── Dados do Grimório fora do caminho crítico ─────────────────────────
    // `data/refs.js` (471 KB) e `data/articles.js` (149 KB) somam 620 KB que o
    // parser processava ANTES da primeira interação, para servir só ao Grimório
    // e à aba de Conquistas. Medido num celular mediano (CPU 4x), a thread
    // principal ficava travada 1.656 ms depois de a tela já estar pintada: o
    // médico via o app pronto e o toque não respondia.
    //
    // A carga não foi movida para o Grimório, e sim para o tempo ocioso logo
    // após a primeira pintura. Mover para o Grimório mudaria comportamento: a
    // conquista "Coroa de Louros" lê `refsDB` numa condição avaliada durante o
    // jogo, e sem o dado ela responderia "não conquistada" — o app afirmaria ao
    // médico que ele não ganhou algo que ganhou. Aqui nada muda de
    // comportamento; só sai do caminho crítico.
    let _promessaGrimorio = null;
    const _cargasGrimorio = new Map();
    function carregarDadosGrimorio(options = {}) {
      if (_promessaGrimorio && !options?.refsOnly && window.NQLibraryCatalog &&
          typeof refsDB === 'object' && refsDB !== null && typeof nefroArticles !== 'undefined' && Array.isArray(nefroArticles)) return _promessaGrimorio;
      const um = (src, pronto) => {
        if (pronto()) return Promise.resolve();
        if (_cargasGrimorio.has(src)) {
          const existing = _cargasGrimorio.get(src);
          return existing.then(() => {
            if (pronto()) return;
            if (_cargasGrimorio.get(src) === existing) _cargasGrimorio.delete(src);
            return um(src, pronto);
          });
        }
        const tarefa = new Promise((ok, falhou) => {
          const script = document.createElement('script');
          script.src = src;
          const erro = () => {
            script.remove();
            falhou(new Error('Não foi possível carregar ' + src));
          };
          script.onload = () => pronto() ? ok() : erro();
          script.onerror = erro;
          document.head.appendChild(script);
        }).catch(error => {
          _cargasGrimorio.delete(src);
          throw error;
        });
        _cargasGrimorio.set(src, tarefa);
        return tarefa;
      };
      // Consumers needing only bibliography share its existing script promise.
      if (options?.refsOnly) return um('data/refs.js?release=18.51', () => typeof refsDB === 'object' && refsDB !== null);
      const catalogueScript = document.querySelector('script[src*="js/library-catalog.js"]');
      const catalogueSource = catalogueScript?.getAttribute('src');
      _promessaGrimorio = Promise.all([
        window.NQLibraryCatalog ? Promise.resolve() : catalogueSource
          ? um(catalogueSource, () => !!window.NQLibraryCatalog)
          : Promise.reject(new Error('O módulo da biblioteca está indisponível.')),
        um('data/refs.js?release=18.51', () => typeof refsDB === 'object' && refsDB !== null),
        um('data/articles.js?release=18.51', () => typeof nefroArticles !== 'undefined' && Array.isArray(nefroArticles)),
      ]).catch(error => {
        // O arquivo que terminou continua disponível; só a falha é repetida.
        _promessaGrimorio = null;
        throw error;
      });
      return _promessaGrimorio;
    }
    window.carregarDadosGrimorio = carregarDadosGrimorio;

    // Dispara em ociosidade. `requestIdleCallback` não existe no Safari antigo,
    // por isso o recuo para setTimeout — sem ele, iOS nunca carregaria o
    // Grimório e a aba abriria vazia.
    (function agendarGrimorio() {
      const disparar = () => carregarDadosGrimorio().catch(error => {
        console.warn('[NQ] Carga ociosa do Grimório adiada; será repetida ao abrir a Central.', error);
      });
      if (typeof requestIdleCallback === 'function') requestIdleCallback(disparar, { timeout: 4000 });
      else setTimeout(disparar, 1500);
    })();
