// NefroQuest — Auth (Supabase), Login, Guest, Profile
// Plain script — shares global scope with game.js

    // ============ SUPABASE CONFIG (single source of truth) ============
    // Para futura troca para custom domain (ex: https://auth.nefroquest.com),
    // mudar APENAS esta constante — todo o app referencia via window.NQ_CONFIG
    // ou direto via SUPA_URL no escopo global. Veja docs/AUTH_SETUP.md.
    const SUPA_URL = 'https://wviutasgroltjuyxpevc.supabase.co';
    const SUPA_KEY = 'sb_publishable_kUxWMU36-PEaNuhEqTy3Zw_-A5ep67_';

    // Onde o usuário é redirecionado APÓS completar o login OAuth (Google).
    // - Produção (nefroquest.com): fixa em https://nefroquest.com pra evitar
    //   inconsistências (www vs apex, query params residuais, etc).
    // - Dev local (localhost/127.0.0.1): usa origin atual pra OAuth funcionar
    //   no ambiente de desenvolvimento.
    const AUTH_REDIRECT_URL = (function() {
      const h = location.hostname;
      if (h === 'localhost' || h === '127.0.0.1') return location.origin;
      return 'https://nefroquest.com';
    })();

    // Expor config globalmente — outros módulos podem consultar via
    // window.NQ_CONFIG sem depender da ordem de carregamento dos scripts.
    window.NQ_CONFIG = window.NQ_CONFIG || {};
    window.NQ_CONFIG.SUPA_URL = SUPA_URL;
    window.NQ_CONFIG.SUPA_KEY = SUPA_KEY;
    window.NQ_CONFIG.AUTH_REDIRECT_URL = AUTH_REDIRECT_URL;

    // ===== SUPABASE AUTH =====
    let _supaClient = null;
    let authUser = null;
    let _authSessionEpoch = 0;
    let _authSessionEventGeneration = 0;
    let _explicitLoginIntent = false;
    let _explicitSessionOwner = null;
    let _explicitLogoutMarker = null;
    function _markExplicitLoginIntent(value) {
      _explicitLoginIntent = value;
      try {
        if (value) sessionStorage.setItem('nq-auth-login-intent', '1');
        else sessionStorage.removeItem('nq-auth-login-intent');
      } catch (e) {}
    }
    function _hasExplicitLoginIntent() {
      try { return _explicitLoginIntent || sessionStorage.getItem('nq-auth-login-intent') === '1'; }
      catch (e) { return _explicitLoginIntent; }
    }
    function _acceptSessionUser(candidateUser, event = '') {
      if (candidateUser && (event === 'PASSWORD_RECOVERY' || _hasExplicitLoginIntent())) {
        _explicitSessionOwner = candidateUser.id;
        try {
          const raw = localStorage.getItem(CANONICAL_SAVE_KEY);
          const marker = JSON.parse(raw || 'null');
          _explicitLogoutMarker = marker?.save === null && marker.resetReason === 'logout' && marker.saveOwner === candidateUser.id
            ? { owner: candidateUser.id, raw } : null;
        } catch { _explicitLogoutMarker = null; }
      }
      if (candidateUser && typeof window._signedOutSaveNeedsLogin === 'function' &&
          window._signedOutSaveNeedsLogin(candidateUser.id) && _explicitSessionOwner !== candidateUser.id) return false;
      if (candidateUser) _explicitSessionOwner = candidateUser.id;
      return true;
    }
    function _cancelRapidShortcut() {
      if (window._cancelRapidInvite) return window._cancelRapidInvite();
      // A conta pode mudar antes de o Átrio consumir o atalho.
      if (window.__nqShortcut === 'pending-google' || window.__nqShortcut === 'rapidquiz') delete window.__nqShortcut;
      try { sessionStorage.removeItem('nq-rapid-google'); } catch {}
    }
    // Ao confirmar o cadastro, a aba do link precisa poder abrir o progresso.
    // A aba do formulário recebe a sessão pelo SDK, mas aguarda a pessoa voltar.
    let _passiveSignupOwner = null;
    function _resumeSignupTab() {
      if (!_passiveSignupOwner || _passiveSignupOwner !== authUser?.id) return;
      _passiveSignupOwner = null;
      _loadProgressFromCloud().catch(() => {});
    }
    window.addEventListener('focus', _resumeSignupTab);
    document.addEventListener('nq-select-mode', _resumeSignupTab);
    function _setAuthSessionUser(user, signedOut = false) {
      const previous = authUser;
      const ownerChanged = (previous?.id || null) !== (user?.id || null);
      if (ownerChanged || signedOut) {
        const receivedSignup = user?.id && !previous && !_guestMode && !window.NQNormalProgress &&
          _pendingConfirmation?.field === 'authEmailReg' &&
          user.email?.toLowerCase() === _pendingConfirmation.email.toLowerCase();
        _passiveSignupOwner = receivedSignup ? user.id : null;
      }
      authUser = user;
      if (user && _guestMode) {
        _guestMode = false;
        try { localStorage.removeItem('nq_guest_mode'); } catch { /* Sessão só nesta aba. */ }
      }
      if (!user) _explicitLogoutMarker = null;
      if (ownerChanged || signedOut) {
        window.NQModePicker?.cancel();
        if (previous || signedOut) _cancelRapidShortcut();
        window._closeDifficultySelector?.(false);
        // Uma saída em outra aba pode chegar enquanto ainda aguardamos o cadastro.
        // A renovação da mesma sessão deve preservar o que a pessoa está digitando.
        // Ao sair, abandone também o plano e a verificação que aguardava login.
        // Na entrada, o cadastro ainda pode estar aguardando a resposta do SDK.
        if (!user) closeAuthModal();
        else if (document.getElementById('authModal')?.classList.contains('show')) {
          // Só o envio deste formulário pode retomar o plano. Confirmar em
          // outra aba, inclusive durante a digitação, libera a escolha de modo.
          if (_planFormRevision !== _authFormRevision) window._clearPendingPlan?.();
          _hideAuthModal();
        } else _clearPortalFields();
        if (document.getElementById('updatePasswordModal')?.getAttribute('aria-hidden') === 'false') {
          closeUpdatePasswordModal();
        }
        _closeNicknamePrompt();
        document.getElementById('guestHookDialog')?.remove();
      }
      if (ownerChanged) {
        window.dispatchEvent(new Event('nq-account-changed'));
        window._closeAccountOnOwnerChange?.();
        window._retireStudyOnOwnerChange?.();
        window._resetDashboardContext?.();
        window._resetAchievementContext?.();
      }
      if (ownerChanged) window._retireStalePaymentPreparation?.();
      if (ownerChanged) window._resetCloudSync?.();
      window._refreshChamberAccess?.(previous, user);
    }
    function _showSignedOutPortal() {
      window.NQModePicker?.cancel();
      document.getElementById('welcomeScreen')?.classList.add('hidden');
      document.getElementById('mainApp')?.classList.add('hidden');
      document.getElementById('landingScreen')?.classList.remove('hidden');
    }
    window._retireAuthFromSharedLogout = function (owner, raw) {
      let marker;
      try {
        marker = JSON.parse(raw || 'null');
        if (localStorage.getItem(CANONICAL_SAVE_KEY) !== raw) return false;
      } catch { return false; }
      if (!owner || authUser?.id !== owner || marker?.save !== null ||
          marker.resetReason !== 'logout' || marker.saveOwner !== owner) return false;
      // Explicit login may be awaiting its cloud read when an older storage
      // event arrives. That exact marker was already accepted by this login.
      if (_explicitLogoutMarker?.owner === owner && _explicitLogoutMarker.raw === raw) return false;
      ++_authSessionEpoch;
      _explicitSessionOwner = null;
      _markExplicitLoginIntent(false);
      _setAuthSessionUser(null);
      // The other tab owns shared-storage cleanup. Only retire this tab's
      // accepted session and live controls; a newer owner's data must survive.
      window._stopLocalJourney?.();
      _guestMode = false;
      _invalidatePremiumCache();
      _invalidateStatsCache();
      updateWelcomeUserBadge();
      _showSignedOutPortal();
      _finishAuthStartup();
      return true;
    };
    Object.defineProperty(window, 'authUser', {
      get() { return authUser; },
      set(val) {
        if ((authUser?.id || null) !== (val?.id || null)) ++_authSessionEpoch;
        _setAuthSessionUser(val);
      },
      configurable: true
    });
    let _guestMode = false;
    const GUEST_FREE_LIMIT = 20;
    let _authSessionHandler = null;
    let _authFormRevision = 0;
    let _pendingConfirmation = null;
    let _planFormRevision = null;
    let _turnstileLoadTimer = null;
    // Capture the callback before the SDK removes it. Never echo a URL error message.
    let _expiredAuthLink = [location.search, location.hash].some(part =>
      new URLSearchParams(part.slice(1)).get('error_code') === 'otp_expired');

    function _finishAuthStartup(recovery = false) {
      window.nqMarkOnce?.('auth-ready');
      clearTimeout(window.__nqAuthStartupTimer);
      document.documentElement.classList.remove('nq-auth-pending');
      if (window.__nqShortcut === 'pending-google') {
        // A sessão pode ficar pronta antes ou depois de atrium.js. Nunca retomar em recuperação.
        window.__nqShortcut = !recovery && authUser?.app_metadata?.provider === 'google' ? 'rapidquiz' : null;
        window.dispatchEvent(new Event('nq-shortcut-ready'));
      }
    }

    // O SDK de uma aba antiga pode estar indisponível. Nesse caso ela não
    // recebe o login da outra aba e não pode ler o estudo do novo titular.
    // Não alterar o armazenamento compartilhado nem invalidar um login em curso.
    function retireStaleVisitor() {
      if (!_guestMode || authUser || window.NQ_DURABLE_PROGRESS!==true ||
          window._authLogoutPending || window._guestProgressState?.()==='available') return;
      _guestMode = false;
      _cancelRapidShortcut();
      document.getElementById('guestHookDialog')?.remove();
      window._closeDifficultySelector?.(false);
      window._closeAccountOnOwnerChange?.();
      window._retireStudyOnOwnerChange?.();
      window._resetDashboardContext?.();
      window._resetAchievementContext?.();
      window._stopLocalJourney?.();
      _invalidatePremiumCache();
      _showSignedOutPortal();
      updateWelcomeUserBadge();
    }
    // Rode antes de atualizar o gráfico e o botão de retomada.
    window.addEventListener('storage', event => {
      if (event.key === null || event.key === CANONICAL_SAVE_KEY || event.key === SAVE_KEY ||
          event.key === 'nefroquest-study-state' || event.key === 'nefroquest-detailed-stats' ||
          event.key?.startsWith('nefroquest-owner-authority-v1:')) retireStaleVisitor();
    }, true);
    window.addEventListener('pageshow', retireStaleVisitor);
    window.addEventListener('focus', retireStaleVisitor);
    document.addEventListener('visibilitychange', retireStaleVisitor);

    (function initSupaAuth() {
      try { _guestMode = localStorage.getItem('nq_guest_mode') === '1' &&
        (window.NQ_DURABLE_PROGRESS!==true || window._guestProgressState?.()==='available'); }
      catch { _guestMode = false; }
      if (typeof supabase === 'undefined') {
        _track('error_supabase_missing');
        _finishAuthStartup();
        _consumeLoginIntent();
        return;
      }
      _supaClient = supabase.createClient(SUPA_URL, SUPA_KEY);

      _authSessionHandler = async (event, session) => {
        const eventGeneration=++_authSessionEventGeneration;
        if (event === 'PASSWORD_RECOVERY') _cancelRapidShortcut();
        const candidateUser = session?.user ?? null;
        if (!_acceptSessionUser(candidateUser, event)) {
          _setAuthSessionUser(null);
          if (typeof window._stopLocalJourney === 'function') window._stopLocalJourney();
          updateWelcomeUserBadge();
          if (!_guestMode) _showSignedOutPortal();
          _finishAuthStartup();
          _consumeLoginIntent();
          return;
        }
        const prepareEpoch=_authSessionEpoch;
        const progressReady = window.NQ_DURABLE_PROGRESS===true && typeof window._prepareProgressOwnerAsync==='function'
          ? await window._prepareProgressOwnerAsync(candidateUser?.id || null)
          : typeof window._prepareProgressOwner !== 'function' || window._prepareProgressOwner(candidateUser?.id || null);
        if (_authSessionEpoch!==prepareEpoch || _authSessionEventGeneration!==eventGeneration) return;
        if (window.NQ_DURABLE_PROGRESS===true && !progressReady) {
          _guestMode=false;
          _setAuthSessionUser(null, event === 'SIGNED_OUT');window._stopLocalJourney?.();updateWelcomeUserBadge();_showSignedOutPortal();_finishAuthStartup();_consumeLoginIntent();return;
        }
        if ((authUser?.id || null) !== (candidateUser?.id || null) || event === 'SIGNED_OUT') {
          ++_authSessionEpoch;
          if (typeof window._stopLocalJourney === 'function') window._stopLocalJourney();
        }
        if (event === 'PASSWORD_RECOVERY') {
          _setAuthSessionUser(candidateUser);
          _finishAuthStartup(true);
          showUpdatePasswordModal();
          return;
        }
        _setAuthSessionUser(candidateUser, event === 'SIGNED_OUT');
        if (!authUser) _explicitSessionOwner = null;
        if (authUser) _markExplicitLoginIntent(false);
        if (authUser) {
          _loadPremiumFromDB();
          if (progressReady && _passiveSignupOwner !== authUser.id) _loadProgressFromCloud();
          checkFirstTimeOnboarding();
        } else {
          localStorage.removeItem(PREMIUM_KEY);
          localStorage.removeItem(WHITELIST_KEY);
          localStorage.removeItem('nefroquest-premium-sig');
          localStorage.removeItem('nefroquest-whitelist-sig');
          _invalidatePremiumCache();
        }
        updateWelcomeUserBadge(event);
        if (!authUser && !_guestMode) _showSignedOutPortal();
        _finishAuthStartup();
        // The winning auth event owns startup routing when getSession is stale.
        _consumeLoginIntent();
      };
      _supaClient.auth.onAuthStateChange(_authSessionHandler);

      const initialSessionEpoch = _authSessionEpoch;
      const initialEventGeneration = _authSessionEventGeneration;
      _supaClient.auth.getSession().then(async ({ data: { session } }) => {
        if (_authSessionEpoch !== initialSessionEpoch || _authSessionEventGeneration!==initialEventGeneration) return;
        const candidateUser = session?.user ?? null;
        if (!_acceptSessionUser(candidateUser)) { _setAuthSessionUser(null); updateWelcomeUserBadge(); if (!_guestMode) _showSignedOutPortal(); _finishAuthStartup(); _consumeLoginIntent(); return; }
        const prepareEpoch=_authSessionEpoch;
        const progressReady = window.NQ_DURABLE_PROGRESS===true && typeof window._prepareProgressOwnerAsync==='function'
          ? await window._prepareProgressOwnerAsync(candidateUser?.id || null)
          : typeof window._prepareProgressOwner !== 'function' || window._prepareProgressOwner(candidateUser?.id || null);
        if (_authSessionEpoch!==prepareEpoch || _authSessionEventGeneration!==initialEventGeneration) return;
        if (window.NQ_DURABLE_PROGRESS===true && !progressReady) {
          _guestMode=false;
          _setAuthSessionUser(null);window._stopLocalJourney?.();updateWelcomeUserBadge();_showSignedOutPortal();_finishAuthStartup();return;
        }
        _setAuthSessionUser(candidateUser);
        if (authUser) { _markExplicitLoginIntent(false); _loadPremiumFromDB(); if (progressReady) _loadProgressFromCloud(); }
        else {
          localStorage.removeItem(PREMIUM_KEY);
          localStorage.removeItem('nefroquest-premium-sig');
          localStorage.removeItem('nefroquest-whitelist-sig');
          _invalidatePremiumCache();
        }
        updateWelcomeUserBadge();
        if (!authUser && !_guestMode) _showSignedOutPortal();
        _finishAuthStartup();
        _consumeLoginIntent();
      }).catch(() => {
        updateWelcomeUserBadge();
        _finishAuthStartup();
        _consumeLoginIntent();
      });
    })();

    // ── Apelido (privacidade no ranking) ────────────────────────────────────
    const NICK_ASKED_KEY = 'nq-nickname-asked';

    let _nicknameTimer;
    let _nicknamePrompt;

    function _authKeyIgnored(event) {
      return event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.repeat;
    }

    function _closeNicknamePrompt() {
      clearTimeout(_nicknameTimer);
      const prompt = _nicknamePrompt;
      _nicknamePrompt = null;
      if (!prompt) return;
      prompt.controller?.abort();
      prompt.dialog.close();
      prompt.dialog.remove();
    }

    function _needsNickname() {
      // A sugestão do ranking só pertence ao jogo. A edição em Minha Conta continua disponível.
      if (window.NQExperience?.study || !authUser?.id || _nicknamePrompt || window._accountNickname?.(authUser)) return false;
      // A resposta de uma conta não decide por outra que use o mesmo navegador.
      try { if (localStorage.getItem(NICK_ASKED_KEY) === authUser.id) return false; } catch {}
      return true;
    }

    function _maybePromptNickname() {
      if (!_needsNickname()) return;
      const epoch = _authSessionEpoch;
      clearTimeout(_nicknameTimer);
      _nicknameTimer = setTimeout(() => {
        const ws = document.getElementById('welcomeScreen');
        if (epoch !== _authSessionEpoch || !_needsNickname()) return;
        if (!ws || ws.classList.contains('hidden') || ws.inert || document.getElementById('nqSaveRecovery')) return;
        const busy = [...document.querySelectorAll('dialog[open],[aria-modal="true"],.nq-overlay')]
          .some(el => !el.closest('[inert],[hidden],[aria-hidden="true"]') && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
        if (!busy) _showNicknameModal(true);
      }, 900);
    }
    window._maybePromptNickname = _maybePromptNickname;
    window.addEventListener('nq-experience-change', _maybePromptNickname);

    function _showNicknameModal(firstTime) {
      if (!authUser?.id || _nicknamePrompt) return;
      const dialog = document.createElement('dialog');
      dialog.id = 'nicknameModal';
      dialog.dataset.nqUi = 'lumen';
      dialog.setAttribute('aria-labelledby', 'nickTitle');
      dialog.setAttribute('aria-describedby', 'nickHint');
      dialog.innerHTML = `
        <div class="nql-nick__kicker">
          <svg width="30" height="34" viewBox="0 0 30 34" fill="none" stroke="currentColor" stroke-linejoin="round" aria-hidden="true">
            <path d="M15 1 28 5v10Q28 25 15 33 2 25 2 15V5Z"/>
            <path d="M15 6 17 13 23 15 17 17 15 24 13 17 7 15 13 13Z" fill="currentColor"/>
          </svg>
          Ranking público
        </div>
        <h2 id="nickTitle">Escolha seu apelido</h2>
        <p id="nickHint">Use um nome fictício se quiser. Sem apelido, você aparece como Anônimo.</p>
        <label for="nickInput">Apelido</label>
        <input id="nickInput" type="text" autocomplete="nickname" maxlength="40" placeholder="Ex. Mestre dos Néfrons" autofocus>
        <p id="nickStatus" role="alert"></p>
        <div class="nql-nick__actions">
          <button type="button" id="nickSkip">${firstTime ? 'Agora não' : 'Cancelar'}</button>
          <button type="button" id="nickSave">Salvar apelido</button>
        </div>`;
      const input = dialog.querySelector('#nickInput');
      input.value = window._accountNickname?.(authUser) ?? '';
      const prompt = { dialog, owner: authUser.id, epoch: _authSessionEpoch };
      _nicknamePrompt = prompt;
      const dismiss = () => {
        if (prompt !== _nicknamePrompt || prompt.controller) return;
        if (firstTime && _accountIsCurrent(prompt)) {
          try { localStorage.setItem(NICK_ASKED_KEY, prompt.owner); } catch {}
        }
        _closeNicknamePrompt();
      };
      dialog.querySelector('#nickSkip').addEventListener('click', dismiss);
      dialog.querySelector('#nickSave').addEventListener('click', _saveNicknameFromModal);
      dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
      dialog.addEventListener('keydown', event => {
        if (event.key !== 'Escape' && event.key !== 'Enter') return;
        event.stopPropagation();
        if (_authKeyIgnored(event)) {
          if (event.key === 'Escape' || event.repeat) event.preventDefault();
          return;
        }
        if (event.key === 'Enter' && event.target === input) {
          event.preventDefault();
          _saveNicknameFromModal();
        }
      });
      document.body.appendChild(dialog);
      dialog.showModal();
    }
    window._showNicknameModal = _showNicknameModal;

    async function _saveNicknameFromModal() {
      const prompt = _nicknamePrompt;
      if (!prompt || prompt.controller || !_accountIsCurrent(prompt)) return;
      const { dialog, owner } = prompt;
      const input = dialog.querySelector('#nickInput');
      const status = dialog.querySelector('#nickStatus');
      const save = dialog.querySelector('#nickSave');
      const skip = dialog.querySelector('#nickSkip');
      const nickname = input.value.trim().substring(0, 40);
      if (!nickname) {
        status.textContent = 'Digite um apelido para salvar.';
        input.focus();
        return;
      }
      const current = () => prompt === _nicknamePrompt && _accountIsCurrent(prompt) && dialog.open;
      const controller = new AbortController();
      prompt.controller = controller;
      // O SDK pode demorar antes mesmo de iniciar o envio HTTP.
      const aborted = new Promise((_, reject) => {
        controller.signal.addEventListener('abort', () => reject(new Error('Tempo esgotado')), { once: true });
      });
      const timeout = setTimeout(() => controller.abort(), 15000);
      input.readOnly = save.disabled = skip.disabled = true;
      save.textContent = 'Salvando…';
      status.textContent = '';
      try {
        const session = await Promise.race([_getAccountSession(_supaClient, prompt), aborted]);
        if (!current()) return;
        const previous = session.user.user_metadata?.nickname || '';
        const updatedAt = await Promise.race([_putAccountMetadata(session, { nickname }, controller.signal), aborted]);
        if (!current()) return;
        const data = _readAccountData(owner);
        data.nicknameConfirmation = { previous, value: nickname, updatedAt };
        try {
          localStorage.setItem(_accountKey(owner), JSON.stringify(data));
          localStorage.setItem(NICK_ASKED_KEY, owner);
        } catch {}
        authUser.user_metadata = { ...authUser.user_metadata, nickname };
      } catch {
        if (current()) {
          status.textContent = 'Não foi possível confirmar o apelido. Tente novamente.';
          input.focus();
        }
        return;
      } finally {
        clearTimeout(timeout);
        prompt.controller = null;
        if (current()) {
          input.readOnly = save.disabled = skip.disabled = false;
          save.textContent = 'Salvar apelido';
        }
      }
      _closeNicknamePrompt();
      _syncAccountRanking(prompt, 'Apelido salvo!');
      window.refreshWelcomeSave?.();
    }
    window._saveNicknameFromModal = _saveNicknameFromModal;

    // A sessão pode ser restaurada antes de o seletor terminar de carregar.
    function offerStudyModes() {
      // Primeiro o portal libera o foco e a rota de acesso consome o retorno.
      // Uma troca de conta ou um pedido de redefinição pode ocorrer nesse intervalo.
      const epoch = _authSessionEpoch;
      queueMicrotask(() => {
        if (epoch !== _authSessionEpoch || (!authUser && !_guestMode)) return;
        if (!authUser && (_expiredAuthLink || new URLSearchParams(location.search).get('auth') === 'login')) return;
        if (window._paymentHasPriority?.()) return;
        window.NQModePicker?.offer();
      });
    }
    window.addEventListener('nq-progress-dialog-closed', offerStudyModes);
    document.addEventListener('DOMContentLoaded', offerStudyModes, { once: true });

    function updateWelcomeUserBadge(event) {
      // Itens de admin só aparecem para admin LOGADO. Recalculado sempre —
      // senão, ao sair (ou entrar como visitante) os menus de admin ficavam
      // abertos, parecendo que a conta Google ainda estava logada.
      _syncProfilePopupPermissions();
      if (authUser) {
        const email = authUser.email || '';
        document.querySelectorAll('.profile-btn').forEach(b => b.classList.add('visible'));
        document.querySelectorAll('[id$="ProfileEmail"]').forEach(el => { el.textContent = email; });
        const mobileTopEmail = document.getElementById('mobileTopProfileEmail');
        if (mobileTopEmail) mobileTopEmail.textContent = email;
        const landing = document.getElementById('landingScreen');
        if (landing && !landing.classList.contains('hidden')) {
          landing.classList.add('hidden');
          document.getElementById('welcomeScreen')?.classList.remove('hidden');
          refreshWelcomeSave();
          if (musicEnabled && !welcomeMusicStarted) startWelcomeMusic();
        }
        if (event === 'SIGNED_IN' && document.getElementById('authModal')?.classList.contains('show')) _hideAuthModal();
        if (navigator.onLine && (!event || event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
          window.syncPendingLeaderboard?.().catch(() => {});
        }
        _maybePromptNickname();
      } else if (_guestMode) {
        document.querySelectorAll('.profile-btn').forEach(b => b.classList.add('visible'));
        document.querySelectorAll('[id$="ProfileEmail"]').forEach(el => { el.textContent = '👤 Convidado'; });
        const landing = document.getElementById('landingScreen');
        if (landing && !landing.classList.contains('hidden')) {
          landing.classList.add('hidden');
          document.getElementById('welcomeScreen')?.classList.remove('hidden');
          refreshWelcomeSave();
          if (musicEnabled && !welcomeMusicStarted) startWelcomeMusic();
        }
      } else {
        closeProfilePopup();
        document.querySelectorAll('[id$="ProfileEmail"]').forEach(el => { el.textContent = ''; });
        document.querySelectorAll('.profile-btn').forEach(b => b.classList.remove('visible'));
      }
      window.NQGuestJourney?.refresh();
      offerStudyModes();
    }

    function openAuthModal() {
      _resetAuthFeedback();
      document.getElementById('authModal').classList.add('show');
      _watchTurnstileLoad();
    }
    function closeAuthModal() {
      // Fechar o portal abandona a escolha ou a verificação. No sucesso, só ocultamos o formulário.
      window._clearPendingPlan?.();
      window._cancelWaitingPaymentReturn?.();
      _hideAuthModal();
      offerStudyModes();
    }
    function _clearRegistrationFields() {
      for (const id of ['authDisplayName', 'authSpecialty', 'authEmailReg', 'authPasswordReg', 'authPasswordConfirm']) {
        const field = document.getElementById(id);
        if (field) field.value = '';
      }
    }
    function _clearPortalFields() {
      _clearRegistrationFields();
      for (const id of ['authEmail', 'authPassword', 'authForgotEmail']) {
        const field = document.getElementById(id);
        if (field) field.value = '';
      }
    }
    function _hideAuthModal() {
      _clearPortalFields();
      _resetAuthFeedback();
      clearTimeout(_turnstileLoadTimer);
      const modal = document.getElementById('authModal');
      modal.classList.remove('show');
      if (authUser) queueMicrotask(() => {
        const welcome = document.getElementById('welcomeScreen');
        if (!modal.classList.contains('show') && welcome && !welcome.classList.contains('hidden')) {
          if (!document.querySelector('dialog[open]')) {
            document.getElementById(window.NQExperience?.study ? 'directStudy' : 'atriumMain')?.focus({ preventScroll: true });
          }
        }
      });
    }
    let _windowJustFocused = false;
    window.addEventListener('focus', () => { _windowJustFocused = true; setTimeout(() => { _windowJustFocused = false; }, 300); });
    function closeAuthOutside() {
      // Desativado: o modal fecha só pelo X (clicar fora fechava por acidente).
    }
    function switchAuthTab(tab) {
      const isEntrar = tab === 'entrar';
      if (isEntrar && _pendingConfirmation?.field === 'authEmailReg') {
        // Confirmar em outra janela não transfere a sessão nem a senha.
        document.getElementById('authEmail').value = _pendingConfirmation.email;
        document.getElementById('authPassword').value = '';
      }
      document.getElementById('tabEntrar').classList.toggle('active', isEntrar);
      document.getElementById('tabCadastrar').classList.toggle('active', !isEntrar);
      document.getElementById('authFormEntrar').style.display = isEntrar ? 'block' : 'none';
      document.getElementById('authFormCadastrar').style.display = isEntrar ? 'none' : 'block';
      document.getElementById('authFormForgot').style.display = 'none';
      _resetAuthFeedback();
    }
    function _consumeLoginIntent() {
      const params = new URLSearchParams(location.search);
      const expired = _expiredAuthLink;
      _expiredAuthLink = false;
      if (!expired && params.get('auth') !== 'login') return;

      params.delete('auth');
      let hash = location.hash;
      if (expired) {
        const fragment = new URLSearchParams(hash.slice(1));
        for (const values of [params, fragment]) {
          if (values.get('error_code') !== 'otp_expired') continue;
          for (const key of ['error', 'error_code', 'error_description']) values.delete(key);
          if (values === fragment) hash = fragment.size ? '#' + fragment : '';
        }
      }
      const query = params.toString();
      const cleanUrl = location.pathname + (query ? '?' + query : '') + hash;
      try { history.replaceState(history.state, '', cleanUrl); } catch (e) {}

      if (authUser) return;
      openAuthModal();
      switchAuthTab('entrar');
      if (expired) _setAuthMsg('Este link expirou ou já foi usado. Entre para pedir outra confirmação ou use “Esqueci minha senha”.', 'error');
    }
    function showForgotPassword() {
      document.getElementById('authFormEntrar').style.display = 'none';
      document.getElementById('authFormCadastrar').style.display = 'none';
      document.getElementById('authFormForgot').style.display = 'block';
      _resetAuthFeedback();
    }
    // ── Cloudflare Turnstile (CAPTCHA) ─────────────────────────────────────
    // Com o widget configurado, aguarde a resposta de uso único antes de
    // enviar o formulário. O Supabase continua responsável pela validação.
    // O relógio mede só o carregamento visível. A espera por uma pessoa
    // termina pelos eventos do Turnstile, nunca por um prazo do Portal.
    function _watchTurnstileLoad() {
      clearTimeout(_turnstileLoadTimer);
      const widget = document.getElementById('cfTurnstile');
      if (!widget || !document.getElementById('authModal')?.classList.contains('show')) return;
      if (widget.dataset.state && widget.dataset.state !== 'pending') return;
      _turnstileLoadTimer = setTimeout(() => {
        if (_cfCaptchaToken()) return nqTurnstileReady();
        _setTurnstileState('A verificação está demorando. Aguarde ou tente de novo aqui.', 'slow');
      }, 9000);
    }
    function _cfCaptchaToken() {
      try { return (window.turnstile && window.turnstile.getResponse()) || undefined; }
      catch { return undefined; }
    }
    function _setTurnstileState(message, state) {
      clearTimeout(_turnstileLoadTimer);
      const status = document.getElementById('cfTurnstileStatus');
      const widget = document.getElementById('cfTurnstile');
      const retry = document.getElementById('cfTurnstileRetry');
      if (status) status.textContent = message;
      if (widget) widget.dataset.state = state;
      if (retry) retry.hidden = !['error', 'expired', 'slow'].includes(state);
    }
    function nqTurnstileInteractive() {
      _setTurnstileState('Conclua a verificação acima para continuar.', 'interactive');
    }
    function nqTurnstileReady() {
      _setTurnstileState('Verificação de segurança concluída.', 'ready');
    }
    function nqTurnstileExpired() {
      _setTurnstileState('A verificação expirou. Confirme novamente para continuar.', 'expired');
    }
    function nqTurnstileError(code) {
      const id = String(code || '');
      if (id === '110600' || id === '110620') return nqTurnstileExpired();
      let message = 'Não foi possível carregar a verificação. Confira a conexão e tente de novo.';
      if (!navigator.onLine) {
        message = 'Você está sem conexão. Reconecte-se e tente de novo.';
      } else if (id === '200100') {
        message = 'Confira a data e a hora do aparelho e tente de novo.';
      } else if (['110100', '110110', '110200', '400020', '400021', '400070'].includes(id)) {
        message = 'A verificação está indisponível neste site. Avise o suporte do NefroQuest.';
      } else if (/^(300|600)\d{3}$/.test(id) ||
          (!id && document.getElementById('cfTurnstile')?.dataset.state === 'interactive')) {
        message = 'Não foi possível concluir a verificação. Tente de novo aqui ou abra o Portal no seu navegador habitual.';
      }
      _setTurnstileState(message, 'error');
    }
    const _queuedTurnstileEvents = Array.isArray(window.__nqTurnstileEvents)
      ? window.__nqTurnstileEvents.splice(0)
      : [];
    window.nqTurnstileReady = nqTurnstileReady;
    window.nqTurnstileExpired = nqTurnstileExpired;
    window.nqTurnstileError = nqTurnstileError;
    window.nqTurnstileInteractive = nqTurnstileInteractive;
    _queuedTurnstileEvents.forEach((eventName) => {
      if (eventName === 'ready') nqTurnstileReady();
      else if (eventName === 'expired') nqTurnstileExpired();
      else if (eventName === 'error' || eventName.startsWith('error:')) nqTurnstileError(eventName.slice(6));
      else if (eventName === 'interactive') nqTurnstileInteractive();
    });
    function retryTurnstile() {
      const retry = document.getElementById('cfTurnstileRetry');
      if (!retry || retry.hidden) return;
      if (!navigator.onLine) return nqTurnstileError();
      const message = 'Recarregando a verificação de segurança…';
      if (window.turnstile) {
        _cfCaptchaReset(message);
      } else {
        // Recupere apenas o script externo. O formulário permanece no DOM.
        const previous = document.getElementById('cfTurnstileScript');
        if (!previous) return nqTurnstileError();
        _setTurnstileState(message, 'pending');
        _watchTurnstileLoad();
        const script = document.createElement('script');
        script.id = previous.id;
        script.async = true;
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
        script.addEventListener('error', () => {
          if (script.isConnected && !window.turnstile) nqTurnstileError();
        }, { once: true });
        previous.replaceWith(script);
      }
      if (retry.hidden) document.getElementById('cfTurnstileStatus')?.focus({ preventScroll: true });
    }

    // O servidor valida a resposta. Não consuma a tentativa nem reinicie
    // a caixa enquanto a pessoa ainda está concluindo a verificação.
    function _awaitingTurnstile(token) {
      const widget = document.getElementById('cfTurnstile');
      if (!widget?.dataset?.sitekey) return false;
      const state = widget.dataset.state;
      if (navigator.onLine && token && !['error', 'expired', 'interactive'].includes(state)) return false;
      if (!navigator.onLine) nqTurnstileError();
      else if (state === 'ready') nqTurnstileExpired();
      const retry = document.getElementById('cfTurnstileRetry');
      const target = retry && !retry.hidden ? retry : document.getElementById('cfTurnstileStatus');
      target?.focus({ preventScroll: true });
      // Mantenha a caixa de verificação visível junto com a ação, mesmo com o teclado aberto.
      widget.scrollIntoView({ block: 'center', behavior: 'auto' });
      target?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
      return true;
    }
    function _cfCaptchaReset(message = 'Confirme novamente a verificação de segurança.') {
      if (!window.turnstile) return false;
      // reset() já pode emitir o próximo resultado. Não o sobrescreva.
      _setTurnstileState(message, 'pending');
      _watchTurnstileLoad();
      try {
        window.turnstile.reset();
        return true;
      } catch {
        _setTurnstileState('Não foi possível reiniciar a verificação. Abra o Portal em outra aba ou no navegador habitual.', 'error');
        return false;
      }
    }

    function _isCaptchaFailure(error) {
      return error?.code === 'captcha_failed' || /captcha/i.test(error?.message || '');
    }
    // Mesmos assuntos dos modelos de Authentication → Emails no Supabase.
    const SIGNUP_SUBJECT = 'Confirme seu cadastro no NefroQuest';
    const RESET_SUBJECT = 'Redefina sua senha — NefroQuest';
    function _authRateLimited(error) {
      return error?.status === 429 || error?.code === 'over_email_send_rate_limit' ||
        error?.code === 'over_request_rate_limit';
    }
    function _emailRequestError(error, subject, fallback) {
      if (_isCaptchaFailure(error)) return CAPTCHA_FAILURE_MESSAGE;
      if (_authRateLimited(error)) {
        return 'Aguarde alguns minutos antes de tentar de novo. Procure “' + subject + '” também no spam.';
      }
      return fallback;
    }
    // A verificação seguinte pode já ter sido aprovada no reset automático.
    const CAPTCHA_FAILURE_MESSAGE = 'A verificação de segurança da última tentativa não foi aceita. Tente novamente.';
    async function authForgotPassword() {
      if (!_ensureSupaClient('email')) return;
      const btn = document.getElementById('authForgotBtn');
      if (btn?.disabled) return;
      const revision = _resetAuthFeedback();
      const email = document.getElementById('authForgotEmail').value.trim();
      _clearAuthInvalid(['authForgotEmail']);
      if (!email) {
        _setAuthMsg('Digite seu email.', 'error');
        _markAuthInvalid(['authForgotEmail']);
        return;
      }
      if (!AUTH_EMAIL_PATTERN.test(email)) {
        _setAuthMsg('Digite um email válido.', 'error');
        _markAuthInvalid(['authForgotEmail']);
        return;
      }
      const captchaToken = _cfCaptchaToken();
      if (_awaitingTurnstile(captchaToken)) return;
      btn.disabled = true; btn.textContent = 'Enviando...';
      try {
        const { error } = await _supaClient.auth.resetPasswordForEmail(email, {
          redirectTo: AUTH_REDIRECT_URL,
          ...(captchaToken ? { captchaToken } : {})
        });
        if (revision !== _authFormRevision) return;
        if (error) { _setAuthMsg(_emailRequestError(error, RESET_SUBJECT, 'Não foi possível enviar o link agora. Tente novamente em instantes.'), 'error'); }
        else {
          _setAuthMsg('Se existir uma conta, procure “' + RESET_SUBJECT + '”. Se estiver no spam ou no Lixo Eletrônico, mova a mensagem para a Caixa de Entrada. Use o link mais recente.', 'success');
        }
      } catch { if (revision === _authFormRevision) _setAuthMsg('Erro de conexão. Tente novamente.', 'error'); }
      finally { btn.disabled = false; btn.textContent = 'Enviar Link de Redefinição'; _cfCaptchaReset(); }
    }
    function authKeyPress(e) {
      if (e.key !== 'Enter' || _authKeyIgnored(e)) return;
      const entrarVisible = document.getElementById('authFormEntrar').style.display !== 'none';
      entrarVisible ? authEmailLogin() : authEmailRegister();
    }
    function _setAuthMsg(msg, type) {
      const el = document.getElementById('authMsg');
      el.textContent = msg;
      el.className = 'auth-msg' + (type ? ' ' + type : '');
      el.style.display = msg ? 'block' : 'none';
    }
    function _resetAuthFeedback() {
      ++_authFormRevision;
      if (_pendingConfirmation?.field === 'authEmailReg') {
        const modal = document.getElementById('authModal');
        modal.removeAttribute('data-confirming');
        modal.setAttribute('aria-labelledby', 'authDialogTitle');
        modal.setAttribute('aria-describedby', 'authDialogDescription');
        document.getElementById('authConfirmation').hidden = true;
        document.getElementById('authConfirmationEmail').textContent = '';
      }
      _pendingConfirmation = null;
      const wrap = document.getElementById('authResendWrap');
      if (wrap) wrap.hidden = true;
      _setAuthMsg('', '');
      _clearAuthInvalid(['authEmail', 'authPassword', 'authDisplayName', 'authEmailReg', 'authPasswordReg', 'authPasswordConfirm', 'authForgotEmail']);
      return _authFormRevision;
    }
    function _offerConfirmation(field, email, revision) {
      if (revision !== _authFormRevision || document.getElementById(field).value.trim() !== email) return;
      _pendingConfirmation = { field, email };
      document.getElementById('authResendWrap').hidden = false;
      if (field === 'authEmailReg') {
        _clearRegistrationFields();
        const modal = document.getElementById('authModal');
        modal.setAttribute('data-confirming', '');
        modal.setAttribute('aria-labelledby', 'authConfirmationTitle');
        modal.setAttribute('aria-describedby', 'authMsg authConfirmationHelp');
        document.getElementById('authConfirmationEmail').textContent = email;
        document.getElementById('authConfirmation').hidden = false;
        _setAuthMsg('Abra o link de confirmação em “' + SIGNUP_SUBJECT + '”. Toque em “Confirmar cadastro” e continue na aba que abrir.', 'success');
        document.getElementById('authConfirmationTitle').focus({ preventScroll: true });
        return;
      }
      _setAuthMsg('Procure “' + SIGNUP_SUBJECT + '”. Se estiver no spam ou no Lixo Eletrônico, mova a mensagem para a Caixa de Entrada. Abra o link de confirmação.', 'success');
    }
    async function _finishEmailSession(session, generation, revision) {
      // SIGNED_IN may run before the request resolves. Never replay an old
      // response after another account or a logout superseded it.
      if (revision !== _authFormRevision || generation !== _authSessionEventGeneration) return;
      if (session?.user?.id && _authSessionHandler && authUser?.id !== session.user.id) {
        await _authSessionHandler('SIGNED_IN', session);
      }
      if (revision !== _authFormRevision) return;
      if (authUser && (!session || authUser.id === session.user?.id)) _hideAuthModal();
      else _setAuthMsg('Não foi possível confirmar o acesso. Tente entrar novamente.', 'error');
    }
    function _ensureSupaClient(entry) {
      if (_supaClient) return true;
      const message = 'O acesso está temporariamente indisponível. Recarregue a página e tente novamente.';
      const routeStatus = document.getElementById('portalRouteStatus');
      const modal = document.getElementById('authModal');
      if (modal && !modal.classList.contains('show')) openAuthModal();
      if (routeStatus) routeStatus.textContent = entry === 'google'
        ? 'Google indisponível agora · recarregue e tente novamente'
        : 'Serviço de acesso indisponível · tente novamente';
      _setAuthMsg(message, 'error');
      return false;
    }
    const AUTH_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    function _clearAuthInvalid(ids) {
      ids.forEach(id => {
        const field = document.getElementById(id);
        if (!field) return;
        field.removeAttribute('aria-invalid');
        const describedBy = (field.getAttribute('aria-describedby') || '')
          .split(/\s+/)
          .filter(token => token && token !== 'authMsg');
        if (describedBy.length) field.setAttribute('aria-describedby', describedBy.join(' '));
        else field.removeAttribute('aria-describedby');
      });
    }
    function _markAuthInvalid(ids) {
      ids.forEach(id => {
        const field = document.getElementById(id);
        if (!field) return;
        field.setAttribute('aria-invalid', 'true');
        const describedBy = new Set((field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
        describedBy.add('authMsg');
        field.setAttribute('aria-describedby', Array.from(describedBy).join(' '));
      });
    }
    async function loginWithGoogle() {
      if (!_ensureSupaClient('google')) return;
      const buttons = Array.from(document.querySelectorAll('[data-action="loginWithGoogle"], [data-action="landingLoginGoogle"]'));
      if (buttons.some(button => button.disabled)) return;
      const routeStatus = document.getElementById('portalRouteStatus');
      buttons.forEach(button => { button.disabled = true; button.setAttribute('aria-busy', 'true'); });
      if (routeStatus) routeStatus.textContent = 'Abrindo acesso seguro com Google…';
      try {
        _markExplicitLoginIntent(true);
        // Apenas a intenção de ver o convite nesta aba. A autenticação segue o retorno habitual.
        if (document.getElementById('rapidShortcut')?.hidden === false) {
          try { sessionStorage.setItem('nq-rapid-google', String(Date.now())); } catch {}
        }
        const { error } = await _supaClient.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: AUTH_REDIRECT_URL }
        });
        if (error) {
          try { sessionStorage.removeItem('nq-rapid-google'); } catch {}
          _markExplicitLoginIntent(false);
          openAuthModal();
          _setAuthMsg('Não foi possível abrir o Google agora. Tente novamente.', 'error');
          if (routeStatus) routeStatus.textContent = 'Google indisponível agora · tente novamente';
        }
      } catch {
        try { sessionStorage.removeItem('nq-rapid-google'); } catch {}
        _markExplicitLoginIntent(false);
        openAuthModal();
        _setAuthMsg('Não foi possível abrir o Google agora. Verifique sua conexão e tente novamente.', 'error');
        if (routeStatus) routeStatus.textContent = 'Falha de conexão · tente novamente';
      } finally {
        buttons.forEach(button => { button.disabled = false; button.setAttribute('aria-busy', 'false'); });
      }
    }
    async function authEmailLogin() {
      if (!_ensureSupaClient('email')) return;
      const btn = document.getElementById('authLoginBtn');
      if (btn?.disabled) return;
      const email = document.getElementById('authEmail').value.trim();
      const password = document.getElementById('authPassword').value;
      if (!email || !password) {
        _resetAuthFeedback();
        _setAuthMsg('Preencha email e senha.', 'error');
        _markAuthInvalid([!email ? 'authEmail' : '', !password ? 'authPassword' : ''].filter(Boolean));
        return;
      }
      if (!AUTH_EMAIL_PATTERN.test(email)) {
        _resetAuthFeedback();
        _setAuthMsg('Digite um email válido.', 'error');
        _markAuthInvalid(['authEmail']);
        return;
      }
      const captchaToken = _cfCaptchaToken();
      if (_awaitingTurnstile(captchaToken)) return;
      // O reenvio continua disponível até o login realmente começar.
      const revision = _resetAuthFeedback();
      const generation = _authSessionEventGeneration;
      btn.disabled = true; btn.textContent = 'Entrando...';
      const checkout = window._pendingPlanForLogin?.();
      if (checkout) _planFormRevision = revision;
      try {
        _markExplicitLoginIntent(true);
        const { data, error } = await _supaClient.auth.signInWithPassword({
          email, password,
          ...(captchaToken ? { options: { captchaToken } } : {})
        });
        if (error) {
          _markExplicitLoginIntent(false);
          if (revision !== _authFormRevision) return;
          if (error.code === 'email_not_confirmed' || error.message === 'Email not confirmed') {
            _offerConfirmation('authEmail', email, revision);
            return;
          }
          if (_isCaptchaFailure(error)) return _setAuthMsg(CAPTCHA_FAILURE_MESSAGE, 'error');
          if (_authRateLimited(error)) return _setAuthMsg('Muitas tentativas de acesso. Aguarde alguns minutos e tente de novo.', 'error');
          const msg = error.message === 'Invalid login credentials'
            ? 'Email ou senha incorretos.'
            : 'Não foi possível entrar agora. Tente novamente.';
          _setAuthMsg(msg, 'error');
          _markAuthInvalid(['authEmail', 'authPassword']);
        } else {
          await _finishEmailSession(data?.session, generation, revision);
          window._resumePendingPayment?.(checkout, data?.session?.user?.id);
          if (!authUser) _markExplicitLoginIntent(false);
        }
      } catch { _markExplicitLoginIntent(false); if (revision === _authFormRevision) _setAuthMsg('Erro de conexão. Tente novamente.', 'error'); }
      finally {
        if (_planFormRevision === revision) _planFormRevision = null;
        btn.disabled = false; btn.textContent = 'Entrar no NefroQuest'; _cfCaptchaReset();
      }
    }
    async function authEmailRegister() {
      if (_pendingConfirmation?.field === 'authEmailReg' || !_ensureSupaClient('email')) return;
      const btn = document.getElementById('authRegBtn');
      if (btn?.disabled) return;
      const name = document.getElementById('authDisplayName').value.trim();
      const specialty = document.getElementById('authSpecialty').value;
      const email = document.getElementById('authEmailReg').value.trim();
      const password = document.getElementById('authPasswordReg').value;
      const passwordConfirm = document.getElementById('authPasswordConfirm').value;
      const revision = _resetAuthFeedback();
      const generation = _authSessionEventGeneration;
      if (!name || !email || !password || !passwordConfirm) {
        _setAuthMsg('Preencha todos os campos.', 'error');
        _markAuthInvalid([
          !name ? 'authDisplayName' : '',
          !email ? 'authEmailReg' : '',
          !password ? 'authPasswordReg' : '',
          !passwordConfirm ? 'authPasswordConfirm' : ''
        ].filter(Boolean));
        return;
      }
      if (!AUTH_EMAIL_PATTERN.test(email)) {
        _setAuthMsg('Digite um email válido.', 'error');
        _markAuthInvalid(['authEmailReg']);
        return;
      }
      if (password.length < 6) {
        _setAuthMsg('Senha deve ter pelo menos 6 caracteres.', 'error');
        _markAuthInvalid(['authPasswordReg']);
        return;
      }
      if (password !== passwordConfirm) {
        _setAuthMsg('As senhas não coincidem.', 'error');
        _markAuthInvalid(['authPasswordReg', 'authPasswordConfirm']);
        return;
      }
      const captchaToken = _cfCaptchaToken();
      if (_awaitingTurnstile(captchaToken)) return;
      btn.disabled = true; btn.textContent = 'Criando conta...';
      const checkout = window._pendingPlanForLogin?.();
      if (checkout) _planFormRevision = revision;
      try {
        const { data, error } = await _supaClient.auth.signUp({
          email, password,
          options: {
            data: { nickname: name, specialty },
            emailRedirectTo: AUTH_REDIRECT_URL,
            ...(captchaToken ? { captchaToken } : {})
          }
        });
        if (!error && data?.session?.user?.id) {
          if (revision === _authFormRevision) _clearRegistrationFields();
          await _finishEmailSession(data.session, generation, revision);
          window._resumePendingPayment?.(checkout, data.session.user.id);
        } else if (revision !== _authFormRevision) {
          return;
        } else if (error) {
          if (/already registered|already been registered/i.test(error.message || '') &&
              !_isCaptchaFailure(error) && !_authRateLimited(error)) {
            _setAuthMsg('Este email já possui cadastro. Entre ou redefina sua senha.', 'error');
            _markAuthInvalid(['authEmailReg']);
          } else {
            _setAuthMsg(_emailRequestError(error, SIGNUP_SUBJECT, 'Não foi possível criar a conta agora. Tente novamente.'), 'error');
          }
        } else if (data?.user && !data.session) {
          _offerConfirmation('authEmailReg', email, revision);
        } else {
          _setAuthMsg('Não foi possível confirmar o cadastro. Tente entrar ou redefinir sua senha.', 'error');
        }
      } catch { if (revision === _authFormRevision) _setAuthMsg('Erro de conexão. Tente novamente.', 'error'); }
      finally {
        if (_planFormRevision === revision) _planFormRevision = null;
        btn.disabled = false; btn.textContent = 'Criar conta gratuita'; _cfCaptchaReset();
      }
    }
    async function authResendConfirmation() {
      if (!_ensureSupaClient('email')) return;
      const pending = _pendingConfirmation;
      // O cadastro já foi limpo. No login o endereço continua editável.
      if (!pending || (pending.field === 'authEmail' && document.getElementById(pending.field).value.trim() !== pending.email)) return;
      const btn = document.getElementById('authResendBtn');
      if (btn?.disabled) return;
      const captchaToken = _cfCaptchaToken();
      if (_awaitingTurnstile(captchaToken)) return;
      // O clique no WebKit pode não focar o botão. Mantenha Esc no diálogo durante o envio.
      const targetId = pending.field === 'authEmailReg' ? 'authConfirmationTitle' : 'authMsg';
      document.getElementById(targetId).focus({ preventScroll: true });
      btn.disabled = true; btn.textContent = 'Reenviando...';
      try {
        const { error } = await _supaClient.auth.resend({
          type: 'signup', email: pending.email,
          options: { emailRedirectTo: AUTH_REDIRECT_URL, ...(captchaToken ? { captchaToken } : {}) }
        });
        if (_pendingConfirmation !== pending) return;
        if (error) {
          _setAuthMsg(_emailRequestError(error, SIGNUP_SUBJECT, 'Não foi possível reenviar agora. Tente novamente em instantes.'), 'error');
        } else {
          _setAuthMsg('Se receber outra mensagem com o assunto “' + SIGNUP_SUBJECT + '”, use o novo link.' +
            (pending.field === 'authEmailReg' ? '' : ' Confira também o spam ou o Lixo Eletrônico.'), 'success');
        }
      } catch { if (_pendingConfirmation === pending) _setAuthMsg('Erro de conexão. Tente novamente.', 'error'); }
      finally { btn.disabled = false; btn.textContent = 'Reenviar confirmação'; _cfCaptchaReset(); }
    }
    async function authLogout({ localOnly = false, expectedOwner } = {}) {
      if (window._authLogoutPending) return false;
      window._authLogoutPending = true;
      try {
      window._resetCloudSync?.();
      const client = _supaClient;
      let signOutSdk = !!client;
      if (expectedOwner !== undefined) {
        // Após a exclusão, conferir também a sessão do SDK. O callback de
        // troca de usuário pode ainda não ter atualizado authUser nesta aba.
        const { data, error } = await client.auth.getSession();
        const sdkOwner = data?.session?.user?.id || null;
        if (error || client !== _supaClient || authUser?.id !== expectedOwner || (sdkOwner && sdkOwner !== expectedOwner)) return false;
        signOutSdk = !!sdkOwner;
      }
      const owner = authUser?.id || null;
      if (window.NQ_DURABLE_PROGRESS===true && !window.NQNormalProgress &&
          window.NQNormalAuthority?.peek?.({storage:localStorage,owner}).exists && typeof _ensureNormalAuthority==='function') {
        const beforeEpoch=_authSessionEpoch;
        if (!await _ensureNormalAuthority() || (authUser?.id || null)!==owner || _authSessionEpoch!==beforeEpoch) return false;
      }
      // Retire the current owner lease before advancing its identity generation.
      _explicitSessionOwner = null;
      _explicitLogoutMarker = null;
      _markExplicitLoginIntent(false);
      // Stop local writes before awaiting the SDK, including visitor sessions
      // where the SDK is unavailable or signOut cannot reach the network.
      if (typeof window.clearLocalProgress === 'function' && window.clearLocalProgress('logout') === false) return false;
      const logoutEpoch = ++_authSessionEpoch;
      if (signOutSdk) {
        try {
          const result = await client.auth.signOut(localOnly ? { scope: 'local' } : undefined);
          if (expectedOwner !== undefined && result?.error) return false;
        } catch {
          if (expectedOwner !== undefined) return false;
        }
      }
      // O callback de saída pode limpar authUser enquanto o SDK responde.
      // Uma sessão aceita nesse intervalo pertence a outra operação.
      if (authUser && (authUser.id !== owner || _authSessionEpoch !== logoutEpoch)) return false;
      _setAuthSessionUser(null, true);
      _guestMode = false;
      localStorage.removeItem('nq_guest_mode');
      localStorage.removeItem(PREMIUM_KEY);
      localStorage.removeItem('nefroquest-premium-sig');
      localStorage.removeItem(WHITELIST_KEY);
      localStorage.removeItem('nefroquest-whitelist-sig');
      _invalidatePremiumCache(); _invalidateStatsCache();
      updateWelcomeUserBadge();
      document.getElementById('welcomeScreen')?.classList.add('hidden');
      document.getElementById('landingScreen')?.classList.remove('hidden');
      document.getElementById('mainApp')?.classList.add('hidden');
      } finally {
        window._authLogoutPending = false;
      }
    }

    function playAsGuest() {
      if (window.NQ_DURABLE_PROGRESS===true) {
        const state=window._guestProgressState?.();
        if (state==='handoff') {
          // Mesmo sem iniciar o jogo, o estudo precisa de um marcador próprio
          // antes de gravar estatísticas nas chaves compartilhadas.
          const epoch=_authSessionEpoch;
          return _ensureNormalAuthority().then(ok=>{
            if (ok && epoch===_authSessionEpoch && window._guestProgressState()==='available') _enterVisitor();
          });
        }
        if (state!=='available') {
          _toast('Há uma sessão anterior neste aparelho. Entre na conta e saia dela antes de usar o modo visitante.', 'warning',6000);
          return;
        }
      }
      _enterVisitor();
    }
    function _enterVisitor() {
      _guestMode = true;
      try { localStorage.setItem('nq_guest_mode', '1'); }
      catch {
        const routeStatus = document.getElementById('portalRouteStatus');
        if (routeStatus) routeStatus.textContent = 'Sessão visitante ativa apenas nesta aba';
      }
      const landing = document.getElementById('landingScreen');
      const welcome = document.getElementById('welcomeScreen');
      if (landing) landing.classList.add('hidden');
      if (welcome) welcome.classList.remove('hidden');
      updateWelcomeUserBadge();
    }

    function _showGuestHook() {
      if (!_guestMode || authUser || document.getElementById('guestHookDialog')) return;
      const overlay = document.createElement('div');
      overlay.id = 'guestHookDialog';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-labelledby', 'guestHookTitle');
      overlay.className = 'nq-overlay';
      overlay.innerHTML = `
        <div class="nqg-end">
          <h2 id="guestHookTitle">Treino concluído</h2>
          <p>Crie sua conta para continuar a Jornada.</p>
          <button id="guestHookSignup" type="button">Criar conta</button>
          <button id="guestHookBack" type="button">Voltar ao início</button>
          <button id="guestHookContinue" type="button">Rever a explicação</button>
        </div>`;
      document.body.appendChild(overlay);
      const close = () => { releaseFocus(); overlay.remove(); };
      const releaseFocus = manageDialogFocus(overlay, close);
      document.getElementById('guestHookSignup').onclick = () => {
        close();
        openAuthModal();
        switchAuthTab('cadastrar');
      };
      document.getElementById('guestHookContinue').onclick = close;
      document.getElementById('guestHookBack').onclick = () => { close(); goToWelcomeFromGame(); };
    }

    // ===== REDEFINIÇÃO DE SENHA =====
    let _updatePasswordReturnFocus = null;
    let _passwordDialogRevision = 0;
    let _passwordCloseTimer = null;

    function _clearPasswordFields() {
      document.getElementById('newPassword').value = '';
      document.getElementById('newPasswordConfirm').value = '';
    }

    function _setPasswordBackgroundInert(value) {
      ['landingScreen', 'welcomeScreen', 'mainApp'].forEach(id => {
        const region = document.getElementById(id);
        if (region) region.inert = value;
      });
    }

    function closeUpdatePasswordModal() {
      const modal = document.getElementById('updatePasswordModal');
      if (!modal) return;
      ++_passwordDialogRevision;
      clearTimeout(_passwordCloseTimer);
      _passwordCloseTimer = null;
      _clearPasswordFields();
      const msg = document.getElementById('updatePwMsg');
      msg.textContent = '';
      msg.style.display = 'none';
      const save = document.getElementById('updatePasswordSaveBtn');
      // Uma requisição ainda em curso continua bloqueando o envio se o diálogo reabrir.
      if (save.getAttribute('aria-busy') !== 'true') {
        save.disabled = false;
        save.textContent = 'Salvar nova senha';
      }
      modal.style.display = 'none';
      modal.setAttribute('aria-hidden', 'true');
      modal.inert = true;
      document.body.classList.remove('nql-auth-open');
      _setPasswordBackgroundInert(false);
      if (_updatePasswordReturnFocus && _updatePasswordReturnFocus.isConnected) {
        _updatePasswordReturnFocus.focus({ preventScroll: true });
      }
      _updatePasswordReturnFocus = null;
      offerStudyModes();
    }

    function showUpdatePasswordModal() {
      window.NQModePicker?.cancel();
      _closeNicknamePrompt();
      let modal = document.getElementById('updatePasswordModal');
      if (modal?.getAttribute('aria-hidden') === 'false') return;
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'updatePasswordModal';
        modal.className = 'nq-overlay nq-overlay--top nql-password-reset';
        modal.dataset.nqUi = 'lumen';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'updatePasswordTitle');
        modal.setAttribute('aria-describedby', 'updatePasswordDescription');
        modal.innerHTML = `
          <div class="modal-panel nql-password-reset__panel">
            <button type="button" class="auth-close-btn" data-action="closeUpdatePasswordModal" aria-label="Fechar redefinição de senha">✕</button>
            <p class="nql-password-reset__eyebrow">Recuperação segura · Atlas NQ</p>
            <h2 id="updatePasswordTitle">Defina sua nova senha.</h2>
            <p id="updatePasswordDescription" class="nql-password-reset__description">Crie uma senha com pelo menos 6 caracteres para retomar sua jornada.</p>
            <div class="auth-field">
              <label for="newPassword">Nova senha</label>
              <input id="newPassword" type="password" placeholder="mín. 6 caracteres" autocomplete="new-password" minlength="6" required aria-required="true">
            </div>
            <div class="auth-field">
              <label for="newPasswordConfirm">Confirmar senha</label>
              <input id="newPasswordConfirm" type="password" placeholder="repita a senha" autocomplete="new-password" minlength="6" required aria-required="true">
            </div>
            <div id="updatePwMsg" class="nql-password-reset__message" role="status" aria-live="assertive" aria-atomic="true" tabindex="-1"></div>
            <button type="button" id="updatePasswordSaveBtn" class="auth-submit-btn" data-action="saveNewPassword">Salvar nova senha</button>
          </div>
        `;
        document.body.appendChild(modal);

        modal.addEventListener('keydown', event => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            if (_authKeyIgnored(event)) return;
            event.preventDefault();
            closeUpdatePasswordModal();
            return;
          }
          if (event.key !== 'Tab') return;
          const focusable = Array.from(modal.querySelectorAll('button:not([disabled]), input:not([disabled])'))
            .filter(element => element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden');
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
        });
        ['newPassword', 'newPasswordConfirm'].forEach(id => {
          document.getElementById(id)?.addEventListener('keydown', event => {
            if (event.key === 'Enter' && !_authKeyIgnored(event)) {
              event.preventDefault();
              saveNewPassword();
            }
          });
        });
      }

      _updatePasswordReturnFocus = document.activeElement;
      modal.style.display = 'grid';
      modal.setAttribute('aria-hidden', 'false');
      modal.inert = false;
      document.body.classList.add('nql-auth-open');
      _setPasswordBackgroundInert(true);
      document.getElementById('newPassword')?.focus({ preventScroll: true });
    }

    async function saveNewPassword() {
      if (document.getElementById('updatePasswordModal')?.getAttribute('aria-hidden') !== 'false') return;
      const revision = _passwordDialogRevision;
      const pwd = document.getElementById('newPassword').value;
      const confirm = document.getElementById('newPasswordConfirm').value;
      const msg = document.getElementById('updatePwMsg');
      const btn = document.getElementById('updatePasswordSaveBtn');
      if (btn?.disabled) return;
      const showMsg = (text, ok) => {
        msg.style.display = 'block';
        msg.className = 'nql-password-reset__message ' + (ok ? 'success' : 'error');
        msg.setAttribute('role', ok ? 'status' : 'alert');
        msg.textContent = text;
        msg.focus({ preventScroll: true });
        msg.scrollIntoView({ block: 'nearest', behavior: 'auto' });
      };
      if (pwd.length < 6) { showMsg('Senha deve ter pelo menos 6 caracteres.', false); return; }
      if (pwd !== confirm) { showMsg('As senhas não coincidem.', false); return; }
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      btn.textContent = 'Salvando...';
      // O botão desativado perde o foco. Mantenha Escape e Tab dentro do diálogo.
      msg.style.display = 'block';
      msg.className = 'nql-password-reset__message';
      msg.setAttribute('role', 'status');
      msg.textContent = 'Salvando sua senha…';
      msg.focus({ preventScroll: true });
      try {
        const { error } = await _supaClient.auth.updateUser({ password: pwd });
        if (revision !== _passwordDialogRevision) return;
        if (error) { showMsg('Não foi possível atualizar a senha. Solicite um novo link e tente novamente.', false); }
        else {
          _clearPasswordFields();
          showMsg('Senha atualizada com sucesso!', true);
          _passwordCloseTimer = setTimeout(closeUpdatePasswordModal, 1500);
        }
      } catch {
        if (revision === _passwordDialogRevision) showMsg('Erro de conexão. Tente novamente.', false);
      }
      finally {
        btn.disabled = _passwordCloseTimer !== null;
        btn.setAttribute('aria-busy', 'false');
        btn.textContent = btn.disabled ? 'Senha atualizada' : 'Salvar nova senha';
      }
    }

    // ===== ONBOARDING =====
    const ONBOARDED_KEY = 'nefroquest-onboarded';
    function checkFirstTimeOnboarding() {
      // Popup de onboarding removido — informações exibidas diretamente na tela de login
    }
    function showOnboardingModal() {
      // Popup de onboarding removido — informações exibidas diretamente na tela de login
    }

    // ===== LANDING SCREEN =====
    function landingLoginGoogle() {
      loginWithGoogle();
    }
    function landingLoginEmail() {
      openAuthModal();
      switchAuthTab('entrar');
    }
    // (dead code removido em v10.90: landingPlayGuest — botão usa playAsGuest
    //  direto; showLandingMsg — erros do landing vão pelo _setAuthMsg do modal)

    // ===== PROFILE DISCLOSURE =====
    const _profilePopupIds = {
      game: 'gameProfilePopup', welcome: 'welcomeProfilePopup',
      landing: 'landingProfilePopup', mobile: 'mobileProfilePopup',
      mobileTop: 'mobileTopProfilePopup', chamberPreferences: 'mobileProfilePopup'
    };
    let _profileDisclosure = null;
    let _profilePopupObserver = null;
    function _restoreProfilePopupScope(popup) {
      const previous = popup._profileScopeHeader;
      if (previous) {
        const title = popup.querySelector('.profile-popup-email > strong');
        const email = popup.querySelector('.profile-popup-email > span');
        if (title) title.textContent = previous.title;
        if (email) email.hidden = previous.emailHidden;
        popup._profileScopeHeader = null;
      }
      delete popup.dataset.profileScope;
    }
    function _syncProfilePopupPermissions() {
      const showAdmin = !!authUser && typeof isAdminUser === 'function' && isAdminUser();
      if (!showAdmin) window._retireAdminContext?.();
      document.querySelectorAll('.admin-item').forEach(el => el.classList.toggle('visible', showAdmin));
      document.querySelectorAll('.profile-popup-admin-group').forEach(el => { el.hidden = !showAdmin; });
    }
    function _syncProfilePopupState() {
      document.querySelectorAll('[data-action="toggleProfilePopup"]').forEach(trigger => {
        const id = _profilePopupIds[trigger.dataset.arg] || 'welcomeProfilePopup';
        const popup = document.getElementById(id);
        trigger.setAttribute('aria-controls', id);
        trigger.setAttribute('aria-expanded', popup?.classList.contains('open') ? 'true' : 'false');
      });
      document.querySelectorAll('.profile-popup').forEach(popup => {
        const open = popup.classList.contains('open');
        popup.setAttribute('aria-hidden', open ? 'false' : 'true');
        if (!open) _restoreProfilePopupScope(popup);
      });
      document.querySelectorAll('.profile-popup [data-action="toggleReadingMode"]').forEach(button => {
        button.setAttribute('aria-pressed', document.body.classList.contains('reading-mode') ? 'true' : 'false');
      });
      if (_profileDisclosure && !_profileDisclosure.popup.classList.contains('open')) _profileDisclosure = null;
    }
    function closeProfilePopup(restoreFocus = false) {
      const trigger = _profileDisclosure?.trigger;
      document.querySelectorAll('.profile-popup.open').forEach(popup => popup.classList.remove('open'));
      _profileDisclosure = null; _syncProfilePopupState();
      if (restoreFocus && trigger?.isConnected && trigger.getClientRects().length &&
          !trigger.closest('[hidden], [inert]') && getComputedStyle(trigger).visibility !== 'hidden') {
        trigger.focus({ preventScroll: true });
      }
    }
    function toggleProfilePopup(ctx) {
      const popup = document.getElementById(_profilePopupIds[ctx] || 'welcomeProfilePopup');
      if (!popup) return;
      const wasOpen = popup.classList.contains('open');
      closeProfilePopup(); if (wasOpen) return;
      _syncProfilePopupPermissions();
      if (ctx === 'chamberPreferences') {
        const title = popup.querySelector('.profile-popup-email > strong');
        const email = popup.querySelector('.profile-popup-email > span');
        popup._profileScopeHeader = { title: title?.textContent || 'Conta', emailHidden: !!email?.hidden };
        popup.dataset.profileScope = 'preferences';
        if (title) title.textContent = 'Preferências';
        if (email) email.hidden = true;
      }
      const trigger = [...document.querySelectorAll('[data-action="toggleProfilePopup"]')]
        .find(el => (_profilePopupIds[el.dataset.arg] || 'welcomeProfilePopup') === popup.id &&
          el.getClientRects().length && !el.closest('[hidden], [inert]')) || null;
      document.dispatchEvent(new CustomEvent('nq:header-open', { detail: { kind: 'profile', owner: popup } }));
      popup.classList.add('open'); _profileDisclosure = { popup, trigger }; _syncProfilePopupState();
    }
    document.addEventListener('click', event => {
      const active = _profileDisclosure; if (!active) return;
      const target = event.target instanceof Node ? event.target : null;
      if (target && (active.popup.contains(target) || active.trigger?.contains(target))) return;
      closeProfilePopup();
    });
    document.addEventListener('focusin', event => {
      const active = _profileDisclosure; if (!active) return;
      if (active.popup.contains(event.target) || active.trigger?.contains(event.target)) return;
      closeProfilePopup();
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !_profileDisclosure) return;
      event.preventDefault(); event.stopImmediatePropagation(); closeProfilePopup(true);
    }, true);
    document.addEventListener('nq:header-open', event => {
      if (event.detail?.kind === 'audio') closeProfilePopup();
    });
    function _initProfilePopups() {
      _syncProfilePopupPermissions(); _syncProfilePopupState();
      if (!_profilePopupObserver) {
        _profilePopupObserver = new MutationObserver(() => { _syncProfilePopupPermissions(); _syncProfilePopupState(); });
      }
      document.querySelectorAll('.profile-popup').forEach(popup => {
        // Account/admin/dashboard still close by removing "open" directly.
        _profilePopupObserver.observe(popup, { attributes: true, attributeFilter: ['class'], childList: true });
      });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _initProfilePopups, { once: true });
    else _initProfilePopups();
    window.closeProfilePopup = closeProfilePopup;

    window.saveNewPassword        = saveNewPassword;
    window.closeUpdatePasswordModal = closeUpdatePasswordModal;
    window.openAuthModal          = openAuthModal;
    window.closeAuthModal         = closeAuthModal;
    window.switchAuthTab          = switchAuthTab;
    window.showForgotPassword     = showForgotPassword;
    window.authEmailLogin         = authEmailLogin;
    window.authEmailRegister      = authEmailRegister;
    window.authResendConfirmation = authResendConfirmation;
    window.authLogout             = authLogout;
    window.authKeyPress           = authKeyPress;  // mantido por compat — não mais usado pelo HTML
    window.loginWithGoogle        = loginWithGoogle;
    window.playAsGuest            = playAsGuest;
    window.retryTurnstile         = retryTurnstile;
    window.showUpdatePasswordModal = showUpdatePasswordModal;
    window.toggleProfilePopup     = toggleProfilePopup;
    window.landingLoginGoogle     = landingLoginGoogle;
    window.landingLoginEmail      = landingLoginEmail;

    // ── Bind keypress listeners (substitui onkeypress= inline no HTML) ──
    // auth.js carrega com defer, então DOM está pronto neste ponto.
    (function bindAuthKeypress() {
      ['authEmail', 'authEmailReg', 'authForgotEmail'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', () => {
          _resetAuthFeedback();
        });
      });
      ['authPassword', 'authPasswordConfirm'].forEach(function(id) {
        const el = document.getElementById(id);
        if (el) el.addEventListener('keypress', authKeyPress);
      });
    })();
