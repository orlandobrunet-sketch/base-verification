// NefroQuest — Leaderboard (data layer + render layer)
// Loaded before game.js. Functions become global via hoisting.

    let _boardCache = null;
    let _boardCacheTime = 0;
    let _boardFetchPromise = null; // in-flight lock — evita race condition em fetches paralelos
    const BOARD_CACHE_TTL = 30000; // 30s
    const BOARD_LOCAL_KEY = 'nefroquest-leaderboard';

    let boardPushState = 'idle'; // 'idle' | 'in_flight' | 'done' | 'failed'
    let boardPushTimeout = null;

    function transitionBoardPush(newState) {
      console.log(`[LeaderboardFSM] Push State: ${boardPushState} -> ${newState}`);
      boardPushState = newState;
      if (boardPushTimeout) {
        clearTimeout(boardPushTimeout);
        boardPushTimeout = null;
      }
      
      // Set a defensive timeout of 10 seconds for 'in_flight'
      if (newState === 'in_flight') {
        boardPushTimeout = setTimeout(() => {
          if (boardPushState === 'in_flight') {
            console.warn("[LeaderboardFSM] Push request timed out. Resetting to failed.");
            transitionBoardPush('failed');
          }
        }, 10000);
      }
    }

    Object.defineProperty(window, '_boardPushedThisSession', {
      get: () => (boardPushState === 'in_flight' || boardPushState === 'done'),
      set: (val) => {
        if (!val) {
          transitionBoardPush('idle');
        } else {
          transitionBoardPush('done');
        }
      },
      configurable: true
    });

    async function boardFetch(forceRefresh = false) {
      const now = Date.now();
      if (!forceRefresh && _boardCache && (now - _boardCacheTime) < BOARD_CACHE_TTL) return _boardCache;
      // Deduplica fetches concorrentes: retorna a mesma Promise se já está em voo
      if (_boardFetchPromise) return _boardFetchPromise;
      _boardFetchPromise = _doBoardFetch().finally(() => { _boardFetchPromise = null; });
      return _boardFetchPromise;
    }

    async function _doBoardFetch() {
      const now = Date.now();
      try {
        const res = await fetch(`${SUPA_URL}/rest/v1/leaderboard?select=*&order=score.desc,level.desc&limit=50`, {
          headers: { 'apikey': SUPA_KEY, 'Authorization': `Bearer ${SUPA_KEY}` }
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        _boardCache = data;
        _boardCacheTime = now;
        try { localStorage.setItem(BOARD_LOCAL_KEY, JSON.stringify({ data, ts: now })); } catch(e) {}
        return data;
      } catch(e) {
        if (typeof _reportError === 'function') {
          _reportError(e, { action: 'boardFetch' });
        } else {
          _track('error_leaderboard_fetch', {msg: String(e)});
        }
        if (_boardCache) return _boardCache;
        try {
          const raw = localStorage.getItem(BOARD_LOCAL_KEY);
          if (raw) {
            const { data: localData, ts } = JSON.parse(raw);
            // Usar cache local apenas se < 5 min (stale-while-revalidate offline)
            if (localData && Array.isArray(localData) && (Date.now() - (ts||0)) < 5*60*1000) {
              return localData;
            }
          }
        } catch(e2) {
          if (typeof _reportError === 'function') _reportError(e2, { action: 'boardFetch_parseCache' });
        }
        /* Antes: `return []`.
         *
         * Lista vazia é indistinguível de ranking realmente vazio, e quem
         * recebia dizia a coisa errada com todas as letras — a Central,
         * "Nenhum registro disponível. A primeira partida concluída inicia
         * este registro"; o modal legado, "Seja o primeiro a entrar para a
         * história!". Tudo isso com dezenas de registros no banco, apenas
         * inalcançáveis naquele instante.
         *
         * Falhar é diferente de estar vazio, e só quem falhou sabe disso.
         * Lançar deixa a distinção chegar a quem desenha a tela. */
        throw e instanceof Error ? e : new Error(String(e));
      }
    }

    function _pilotScoreOrigin(origin) {
      return origin?.domain === 'pilot' || origin?.pilot === true;
    }

    function _leaderboardOwner() {
      return typeof _currentSaveOwner === 'function' ? _currentSaveOwner() : authUser?.id || null;
    }

    function _normalScoreLedgerValid(record, owner, journeyId) {
      try {
        const domain = record.journeyDomain ?? record.domain;
        if (domain !== 'normal' || !['easy', 'normal', 'hard'].includes(record.difficulty)) return false;
        const context = {character:record.character, difficulty:record.difficulty, owner};
        if (journeyId !== undefined) context.journeyId = journeyId;
        return !!window.NQCharacterBenefits?.valid(record.classBenefits, context);
      } catch (_) { return false; }
    }

    function _pilotLeaderboardBlocked(record, origin, owner) {
      if (_pilotScoreOrigin(origin) || _pilotScoreOrigin(record) ||
          origin?.journeyDomain === 'pilot' || record?.journeyDomain === 'pilot') return true;
      if ((origin?.domain && origin.domain !== 'normal') ||
          (origin?.journeyDomain && origin.journeyDomain !== 'normal') ||
          (record?.domain && record.domain !== 'normal') ||
          (record?.journeyDomain && record.journeyDomain !== 'normal')) return true;
      if (origin && Object.prototype.hasOwnProperty.call(origin, 'owner') && origin.owner !== owner) return true;
      if (record?.classBenefits != null && !_normalScoreLedgerValid(record, owner)) return true;
      if (origin?.classBenefits != null) {
        if (!['character', 'difficulty', 'owner', 'journeyId'].every(key =>
            Object.prototype.hasOwnProperty.call(origin, key)) ||
            typeof origin.journeyId !== 'string' || !origin.journeyId.trim()) return true;
        return !_normalScoreLedgerValid(origin, owner, origin.journeyId);
      }
      if (origin && Object.prototype.hasOwnProperty.call(origin, 'classBenefits') &&
          origin.classBenefits === null && origin.journeyId != null) return true;
      if (record?.classBenefits && origin?.journeyId != null &&
          !Object.prototype.hasOwnProperty.call(origin, 'classBenefits') &&
          origin.journeyId !== record.classBenefits.journeyId) return true;
      return false;
    }

    async function boardPush(score, level, playerName, origin) {
      // Legacy pilots remain excluded; valid normal ledgers use the normal ranking.
      // Pending dialogs retain the completed journey's class and owner.
      const owner = _leaderboardOwner();
      if (window.NQPilot?.active || _pilotLeaderboardBlocked(state, origin, owner) ||
          window.isProgressSandbox?.() || document.body?.classList?.contains('nq-studying') ||
          (typeof studyModeActive !== 'undefined' && studyModeActive)) return;
      // Rate limiting: 1 push por sessão de jogo
      if (boardPushState === 'in_flight' || boardPushState === 'done') return;
      // Sanity check: score e level devem ser números positivos razoáveis
      if (typeof score !== 'number' || score < 0 || score > 9_999_999) return;
      if (typeof level !== 'number' || level < 1 || level > 999) return;

      transitionBoardPush('in_flight');
      const character = origin?.character ?? state.character;
      const charName = characters[character]?.name || 'Desconhecido';
      const userId = authUser?.id || null;
      const payload = {
        player_name: (playerName || 'Anônimo').substring(0, 40), // limite de tamanho
        character_name: charName,
        score: Math.floor(score),
        level: Math.floor(level),
        chests_opened: Math.max(0, state.chestsOpened || 0),
        best_streak: Math.max(0, state.streak || 0),
        played_at: new Date().toISOString(),
        ...(userId ? { user_id: userId } : {})
      };

      if (!navigator.onLine) {
        try {
          const pending = JSON.parse(localStorage.getItem('nq-pending-leaderboard') || '[]');
          const capturedOrigin = origin || {domain:'normal'};
          const queueOrigin = state.classBenefits && !Object.prototype.hasOwnProperty.call(capturedOrigin, 'classBenefits')
            ? {...capturedOrigin, character:state.character, difficulty:state.difficulty, owner,
              journeyId:state.classBenefits.journeyId, classBenefits:state.classBenefits}
            : capturedOrigin;
          pending.push({...payload, _nqJourney: JSON.parse(JSON.stringify(queueOrigin))});
          localStorage.setItem('nq-pending-leaderboard', JSON.stringify(pending));
          transitionBoardPush('idle'); // permite tentar novamente online
        } catch(e) {
          transitionBoardPush('failed');
        }
        return;
      }

      try {
        // Upsert por user_id quando autenticado (evita entradas duplicadas no ranking)
        const prefer = userId
          ? 'resolution=merge-duplicates,return=minimal'
          : 'return=minimal';
        await fetch(`${SUPA_URL}/rest/v1/leaderboard`, {
          method: 'POST',
          headers: {
            'apikey': SUPA_KEY,
            'Authorization': `Bearer ${await (async()=>{ try { return (await _supaClient?.auth?.getSession())?.data?.session?.access_token || SUPA_KEY; } catch { return SUPA_KEY; } })()}`,
            'Content-Type': 'application/json',
            'Prefer': prefer
          },
          body: JSON.stringify(payload)
        });
        _boardCache = null; // invalidar cache local
        transitionBoardPush('done');
      } catch(e) {
        if (typeof _reportError === 'function') {
          _reportError(e, { action: 'boardPush', score, level });
        } else {
          _track('error_leaderboard_push', {msg: String(e)});
        }
        transitionBoardPush('failed'); // permitir retry em caso de erro de rede
      }
    }

    // ── Perfil Global (DC-4): ranking por desempenho ACUMULADO ──────────────
    let _profileCache = null;

    // Envia (upsert) as estatísticas acumuladas do usuário autenticado.
    async function profileStatsPush() {
      const userId = authUser?.id;
      if (!userId) return; // só autenticados têm perfil global acumulado
      let totalCorrect = 0, totalGames = 0, bestLevel = 1;
      try {
        // Account/nickname saves can call this while a pilot is active.
        // Only normal accumulated metrics belong in the public profile.
        const ds = JSON.parse(localStorage.getItem('nefroquest-detailed-stats') || '{}');
        const gs = JSON.parse(localStorage.getItem('nefroquest-stats') || '{}');
        totalCorrect = Math.max(0, Math.min(100000000, Math.floor(ds.totalCorrect || 0)));
        totalGames   = Math.max(0, Math.min(1000000, Math.floor(gs.gamesPlayed || 0)));
        bestLevel    = Math.max(1, Math.min(999, Math.floor(gs.bestLevel || 1)));
      } catch (e) { return; }
      const playerName = ((typeof _authDisplayName === 'function' && _authDisplayName()) || state.lastSubmittedName || 'Anônimo').substring(0, 40);
      const normalRecord = (() => { try { return JSON.parse(localStorage.getItem('nefroquest-save-v7') || 'null'); } catch { return null; } })();
      const normalCharacter = window.NQPilot?.active || state.journeyDomain === 'pilot'
        ? (normalRecord?.save || normalRecord)?.character : state.character;
      const charName = normalCharacter && characters[normalCharacter] ? characters[normalCharacter].name : null;
      const payload = {
        user_id: userId, player_name: playerName, character_name: charName,
        total_correct: totalCorrect, total_games: totalGames, best_level: bestLevel,
        updated_at: new Date().toISOString()
      };
      if (!navigator.onLine) return;
      try {
        const token = await (async () => { try { return (await _supaClient?.auth?.getSession())?.data?.session?.access_token || SUPA_KEY; } catch { return SUPA_KEY; } })();
        await fetch(`${SUPA_URL}/rest/v1/profiles_stats`, {
          method: 'POST',
          headers: { 'apikey': SUPA_KEY, 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json', 'Prefer': 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(payload)
        });
        _profileCache = null;
      } catch (e) {
        if (typeof _reportError === 'function') _reportError(e, { action: 'profileStatsPush' });
      }
    }
    window.profileStatsPush = profileStatsPush;

    async function _doProfileFetch() {
      try {
        const res = await fetch(`${SUPA_URL}/rest/v1/profiles_stats?select=*&order=total_correct.desc,best_level.desc&limit=50`, {
          headers: { 'apikey': SUPA_KEY, 'Authorization': `Bearer ${SUPA_KEY}` }
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        _profileCache = data;
        return data;
      } catch (e) {
        if (typeof _reportError === 'function') _reportError(e, { action: 'profileFetch' });
        if (_profileCache) return _profileCache;
        throw e instanceof Error ? e : new Error(String(e));
      }
    }
    // Exposto para o dashboard reaproveitar o ranking de Perfil Global.
    window._profileGlobalFetch = _doProfileFetch;

    async function syncPendingLeaderboard() {
      if (!navigator.onLine) return;
      try {
        const pending = JSON.parse(localStorage.getItem('nq-pending-leaderboard') || '[]');
        if (!pending.length) return;
        localStorage.removeItem('nq-pending-leaderboard');
        for (const queued of pending) {
          // Validate each queued snapshot against its own payload owner, independently
          // of the current journey. Historical ordinary records keep their eligibility.
          const owner = queued?.user_id || null;
          if (_pilotLeaderboardBlocked(queued, queued?._nqJourney, owner) ||
              _pilotLeaderboardBlocked(queued, queued?.origin, owner)) continue;
          const {_nqJourney, origin, domain, journeyDomain, classBenefits, character, difficulty, owner: snapshotOwner,
            schemaVersion, pilot, ...payload} = queued;
          const prefer = payload.user_id ? 'resolution=merge-duplicates,return=minimal' : 'return=minimal';
          await fetch(`${SUPA_URL}/rest/v1/leaderboard`, {
            method: 'POST',
            headers: {
              'apikey': SUPA_KEY,
              'Authorization': `Bearer ${await (async()=>{ try { return (await _supaClient?.auth?.getSession())?.data?.session?.access_token || SUPA_KEY; } catch { return SUPA_KEY; } })()}`,
              'Content-Type': 'application/json',
              'Prefer': prefer
            },
            body: JSON.stringify(payload)
          });
        }
        _boardCache = null;
      } catch(e) {
        if (typeof _reportError === 'function') _reportError(e, { action: 'syncPendingLeaderboard' });
      }
    }
    window.syncPendingLeaderboard = syncPendingLeaderboard;

    // Manter compatibilidade com boardGet síncrono (usa cache)
    function boardGet() { return _boardCache || []; }
    function boardSave() {} // no-op, Supabase é o storage

    function mountHardcoreHonorRoll(host) {
      if (!host || host.childElementCount) return;
      host.innerHTML = `
        <details class="nq-honor-roll">
          <summary>Membros honorários</summary>
          <p>Jogadores com uma jornada Hardcore completa e vitória sobre o Arqui-Nefromante verificadas.</p>
          <p class="nq-honor-roll-status" role="status" tabindex="-1"></p>
          <ol class="nq-honor-roll-list" hidden></ol>
        </details>`;
      const details = host.firstElementChild;
      const status = details.querySelector('[role="status"]');
      const list = details.querySelector('ol');
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'nq-honor-roll-retry';
      retry.textContent = 'Tentar novamente';
      const formatDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'America/Sao_Paulo' });
      let activeRequest = null;

      async function load() {
        if (activeRequest || !details.open) return;
        const request = new AbortController();
        activeRequest = request;
        const timeout = setTimeout(() => request.abort(), 8000);
        const hadFocus = document.activeElement === retry;
        if (hadFocus) status.focus({ preventScroll: true });
        retry.remove();
        list.hidden = true;
        status.textContent = 'Carregando membros honorários…';
        try {
          const result = await fetch(
            `${SUPA_URL}/rest/v1/hardcore_honor_roll?select=display_name,completed_at&order=completed_at.desc,display_name.asc&limit=50`,
            { headers: { apikey: SUPA_KEY, Authorization: `Bearer ${SUPA_KEY}` }, cache: 'no-store', signal: request.signal }
          );
          if (!result.ok) throw new Error('Lista indisponível');
          const rows = await result.json();
          if (activeRequest !== request || !details.open || !details.isConnected) return;
          list.replaceChildren();
          for (const row of rows) {
            const time = new Date(row.completed_at);
            const item = document.createElement('li');
            const name = document.createElement('strong');
            const date = document.createElement('time');
            name.textContent = row.display_name;
            date.dateTime = time.toISOString();
            date.textContent = formatDate.format(time);
            item.append(name, date);
            list.append(item);
          }
          list.hidden = !rows.length;
          status.textContent = rows.length
            ? `${rows.length} ${rows.length === 1 ? 'vitória verificada' : 'vitórias verificadas mais recentes'}.`
            : 'Nenhuma vitória verificada foi publicada.';
        } catch {
          if (activeRequest !== request || !details.open || !details.isConnected) return;
          status.textContent = 'Não foi possível carregar os membros honorários.';
          list.before(retry);
        } finally {
          clearTimeout(timeout);
          if (activeRequest === request) activeRequest = null;
        }
      }

      details.addEventListener('toggle', () => {
        if (details.open) {
          load();
          return;
        }
        activeRequest?.abort();
        activeRequest = null;
        list.replaceChildren();
        list.hidden = true;
        status.textContent = '';
        retry.remove();
      });
      retry.addEventListener('click', load);
    }
    window.mountHardcoreHonorRoll = mountHardcoreHonorRoll;

    let _lastBoardFetch = 0;
    let _boardFullData = [];
    let _boardDataMode = null;
    let _boardRequestId = 0;
    let _boardSearchTimer = null;
    let _boardPendingView = null;

    function _boardViewVisible() {
      const root = document.getElementById('boardModal');
      return !!root?.isConnected && !root.classList.contains('hidden');
    }

    function _invalidateBoardView() {
      _finishBoardViewLoad(_boardPendingView);
      ++_boardRequestId;
      _boardDataMode = null;
      _lastBoardFetch = 0;
      clearTimeout(_boardSearchTimer);
      _boardSearchTimer = null;
    }

    function _finishBoardViewLoad(request) {
      if (!request || _boardPendingView !== request) return;
      _boardPendingView = null;
      document.getElementById('boardLoading')?.classList.add('hidden');
      const refresh = document.getElementById('boardRefresh');
      if (refresh) { refresh.disabled = false; refresh.removeAttribute('aria-disabled'); refresh.removeAttribute('aria-busy'); }
      if (request.retry?.isConnected) {
        request.retry.disabled = false;
        request.retry.removeAttribute('aria-busy');
      }
      ui.boardBody.removeAttribute('aria-busy');
    }

    // Modo do quadro: 'record' (recorde por partida) | 'global' (perfil acumulado)
    let _boardMode = 'record';
    const _CHAR_AVATARS = {
      'Dr. Nephros':    'assets/classes-cinema/clerigo_renal/nivel_01.webp',
      'Dra. Aquaria':   'assets/classes-cinema/maga_metabolica/nivel_01.webp',
      'Dr. Glomerulus': 'assets/classes-cinema/guerreiro_glomerular/nivel_01.webp'
    };

    function _setBoardMode(mode) {
      if (mode !== 'record' && mode !== 'global') return;
      if (mode === _boardMode) return;
      _boardMode = mode;
      document.querySelectorAll('.board-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.arg === mode));
      const sub = document.querySelector('.board-subtitle');
      if (sub) sub.textContent = mode === 'global' ? 'Quem mais acertou ao longo da jornada' : 'Os maiores nefrologistas do reino';
      renderBoard(true);
    }
    window._setBoardMode = _setBoardMode;

    function _setBoardHead() {
      const head = document.getElementById('boardHead');
      if (!head) return;
      head.innerHTML = (_boardMode === 'global')
        ? '<tr><th class="col-rank">#</th><th class="col-player">Jogador</th><th class="col-score">Acertos</th><th class="col-level">Nível máx</th><th class="col-chests">Partidas</th></tr>'
        : '<tr><th class="col-rank">#</th><th class="col-player">Jogador</th><th class="col-char">Personagem</th><th class="col-score">Pontos</th><th class="col-level">Nível</th><th class="col-chests">Baús</th><th class="col-date">Data</th></tr>';
    }

    function _renderCurrentRows(query) {
      if (!_boardViewVisible() || _boardDataMode !== _boardMode) return;
      if (_boardMode === 'global') _renderProfileRows(_boardFullData, query);
      else _renderBoardRows(_boardFullData, query);
    }

    // Render do ranking de perfil global (colunas: acertos / nível máx / partidas)
    function _renderProfileRows(data, query) {
      const rankClass = ['r1','r2','r3'];
      const rankLabel = ['🥇','🥈','🥉'];
      const q = (query || '').trim().toLowerCase();
      const filtered = data.map((r, globalIdx) => ({ r, globalIdx }))
        .filter(({ r }) => !q ||
          (r.player_name || '').toLowerCase().includes(q) ||
          (r.character_name || '').toLowerCase().includes(q));
      ui.boardBody.innerHTML = '';
      if (!filtered.length) {
        const trEmpty = document.createElement('tr');
        const tdEmpty = document.createElement('td');
        tdEmpty.colSpan = 5;
        tdEmpty.className = 'board-empty';
        tdEmpty.textContent = q ? 'Nenhum resultado encontrado.' : 'Ninguém montou um perfil ainda. Jogue para acumular acertos!';
        trEmpty.appendChild(tdEmpty);
        ui.boardBody.appendChild(trEmpty);
        return;
      }
      const myId = (typeof authUser !== 'undefined' && authUser) ? authUser.id : null;
      filtered.forEach(({ r, globalIdx }) => {
        const i = globalIdx;
        const rc = i < 3 ? rankClass[i] : 'rn';
        const rl = i < 3 ? rankLabel[i] : (i + 1);
        const avatar = _CHAR_AVATARS[r.character_name] || 'assets/classes-cinema/clerigo_renal/nivel_01.webp';
        const isMe = myId && r.user_id === myId;

        const tr = document.createElement('tr');
        tr.className = `rank-${i < 3 ? i+1 : 'n'}${isMe ? ' rank-me' : ''}`;

        const tdRank = document.createElement('td');
        tdRank.className = 'col-rank';
        const spanRank = document.createElement('span');
        spanRank.className = `rank-badge ${rc}`;
        spanRank.textContent = rl;
        tdRank.appendChild(spanRank);
        tr.appendChild(tdRank);

        const tdPlayer = document.createElement('td');
        tdPlayer.className = 'col-player';
        const divPlayer = document.createElement('div');
        divPlayer.className = 'player-cell';
        const imgAvatar = document.createElement('img');
        imgAvatar.className = 'player-avatar';
        imgAvatar.src = avatar; imgAvatar.alt = ''; imgAvatar.setAttribute('loading', 'lazy');
        const spanName = document.createElement('span');
        spanName.className = 'player-name-text';
        spanName.textContent = r.player_name || 'Anônimo';
        divPlayer.appendChild(imgAvatar); divPlayer.appendChild(spanName);
        tdPlayer.appendChild(divPlayer);
        tr.appendChild(tdPlayer);

        // Perfil Global: sem coluna de personagem — só o apelido identifica.
        const tdCorrect = document.createElement('td');
        tdCorrect.className = 'col-score score-cell';
        tdCorrect.textContent = (r.total_correct || 0).toLocaleString('pt-BR');
        tr.appendChild(tdCorrect);

        const tdLevel = document.createElement('td');
        tdLevel.className = 'col-level level-cell';
        tdLevel.textContent = r.best_level || 1;
        tr.appendChild(tdLevel);

        const tdGames = document.createElement('td');
        tdGames.className = 'col-chests chests-cell';
        tdGames.textContent = r.total_games || 0;
        tr.appendChild(tdGames);

        ui.boardBody.appendChild(tr);
      });
    }

    function _renderBoardRows(data, query) {
      const rankClass = ['r1','r2','r3'];
      const rankLabel = ['🥇','🥈','🥉'];
      const charAvatars = _CHAR_AVATARS;
      const q = (query || '').trim().toLowerCase();
      const filtered = data.map((r, globalIdx) => ({ r, globalIdx }))
        .filter(({ r }) => !q ||
          (r.player_name    || '').toLowerCase().includes(q) ||
          (r.character_name || '').toLowerCase().includes(q)
        );
      ui.boardBody.innerHTML = '';
      if (!filtered.length) {
        const trEmpty = document.createElement('tr');
        const tdEmpty = document.createElement('td');
        tdEmpty.colSpan = 7;
        tdEmpty.className = 'board-empty';
        tdEmpty.textContent = 'Nenhum resultado encontrado.';
        trEmpty.appendChild(tdEmpty);
        ui.boardBody.appendChild(trEmpty);
        return;
      }
      filtered.forEach(({ r, globalIdx }) => {
        const i = globalIdx;
        const rc = i < 3 ? rankClass[i] : 'rn';
        const rl = i < 3 ? rankLabel[i] : (i + 1);
        const avatar = charAvatars[r.character_name] || 'assets/classes-cinema/clerigo_renal/nivel_01.webp';
        const dateStr = r.played_at ? new Date(r.played_at).toLocaleDateString('pt-BR', {day:'2-digit',month:'2-digit',year:'2-digit'}) : '-';
        const isMe = state.lastSubmittedName && r.player_name === state.lastSubmittedName;

        const tr = document.createElement('tr');
        tr.className = `rank-${i < 3 ? i+1 : 'n'}${isMe ? ' rank-me' : ''}`;

        // Rank cell
        const tdRank = document.createElement('td');
        tdRank.className = 'col-rank';
        const spanRank = document.createElement('span');
        spanRank.className = `rank-badge ${rc}`;
        spanRank.textContent = rl;
        tdRank.appendChild(spanRank);
        tr.appendChild(tdRank);

        // Player cell
        const tdPlayer = document.createElement('td');
        tdPlayer.className = 'col-player';
        const divPlayer = document.createElement('div');
        divPlayer.className = 'player-cell';
        
        const imgAvatar = document.createElement('img');
        imgAvatar.className = 'player-avatar';
        imgAvatar.src = avatar;
        imgAvatar.alt = '';
        imgAvatar.setAttribute('loading', 'lazy');
        
        const spanName = document.createElement('span');
        spanName.className = 'player-name-text';
        spanName.textContent = r.player_name || 'Anônimo';
        
        divPlayer.appendChild(imgAvatar);
        divPlayer.appendChild(spanName);
        tdPlayer.appendChild(divPlayer);
        tr.appendChild(tdPlayer);

        // Character cell
        const tdChar = document.createElement('td');
        tdChar.className = 'col-char';
        tdChar.textContent = r.character_name || 'Desconhecido';
        tr.appendChild(tdChar);

        // Score cell
        const tdScore = document.createElement('td');
        tdScore.className = 'col-score score-cell';
        tdScore.textContent = (r.score || 0).toLocaleString('pt-BR');
        tr.appendChild(tdScore);

        // Level cell
        const tdLevel = document.createElement('td');
        tdLevel.className = 'col-level level-cell';
        tdLevel.textContent = r.level || 1;
        tr.appendChild(tdLevel);

        // Chests cell
        const tdChests = document.createElement('td');
        tdChests.className = 'col-chests chests-cell';
        tdChests.textContent = r.chests_opened || 0;
        tr.appendChild(tdChests);

        // Date cell
        const tdDate = document.createElement('td');
        tdDate.className = 'col-date date-cell';
        tdDate.textContent = dateStr;
        tr.appendChild(tdDate);

        ui.boardBody.appendChild(tr);
      });
    }

    async function renderBoard(forceRefresh = false, retryButton = null){
      const requestedOwner = _leaderboardOwner();
      const requestedEpoch = typeof _authSessionEpoch === 'undefined' ? null : _authSessionEpoch;
      if (_boardPendingView?.requestId === _boardRequestId &&
          _boardPendingView.mode === _boardMode && _boardPendingView.owner === requestedOwner &&
          _boardPendingView.epoch === requestedEpoch) return;
      const now = Date.now();
      if (!forceRefresh && now - _lastBoardFetch < 5000) return;
      _lastBoardFetch = now;
      const requestId = ++_boardRequestId;
      const requestedMode = _boardMode;
      const currentView = () => requestId === _boardRequestId && requestedMode === _boardMode && _boardViewVisible();
      const current = () => currentView() && requestedOwner === _leaderboardOwner() &&
        requestedEpoch === (typeof _authSessionEpoch === 'undefined' ? null : _authSessionEpoch);
      const retryHadFocus = retryButton === document.activeElement;
      const canRestoreRetryFocus = () => retryHadFocus &&
        (document.activeElement === document.body || document.activeElement === retryButton);
      const request = { requestId, mode: requestedMode, owner: requestedOwner, epoch: requestedEpoch, retry: retryButton };
      _boardPendingView = request;
      clearTimeout(_boardSearchTimer);
      _boardSearchTimer = null;
      _boardDataMode = null;
      const loading = document.getElementById('boardLoading');
      const updateEl = document.getElementById('boardLastUpdate');
      const searchEl = document.getElementById('boardSearch');
      _setBoardHead();
      // Keep keyboard focus on a stable, editable control before disabling the
      // retry. Otherwise the dialog's focus repair must choose an unrelated tab.
      if (retryHadFocus) searchEl?.focus({ preventScroll: true });
      if (loading) { loading.setAttribute('role', 'status'); loading.classList.remove('hidden'); }
      const refresh = document.getElementById('boardRefresh');
      if (refresh) {
        // Keep the focused refresh as the scroll anchor while its rows are rebuilt.
        // Pending-view deduplication above blocks reactivation; other loads retain native disabled.
        refresh.disabled = document.activeElement !== refresh;
        refresh.setAttribute('aria-disabled', 'true');
        refresh.setAttribute('aria-busy', 'true');
      }
      ui.boardBody.setAttribute('aria-busy', 'true');
      if (retryButton?.isConnected && ui.boardBody.contains(retryButton)) {
        retryButton.disabled = true;
        retryButton.setAttribute('aria-busy', 'true');
      } else ui.boardBody.innerHTML = '';
      /* `boardFetch` agora lança quando não conseguiu dado nenhum. Sem este
       * bloco, a falha deixaria o spinner girando e a tabela vazia — pior que
       * a mensagem errada que existia antes. */
      let data;
      try {
        data = (requestedMode === 'global') ? await _doProfileFetch() : await boardFetch(forceRefresh);
      } catch (erro) {
        if (!current()) return;
        const restoreFocus = canRestoreRetryFocus();
        ui.boardBody.innerHTML = '';
        const linha = document.createElement('tr');
        const celula = document.createElement('td');
        celula.colSpan = (requestedMode === 'global') ? 5 : 7;
        celula.className = 'board-empty';
        const recovery = document.createElement('div');
        recovery.className = 'board-error';
        const message = document.createElement('p');
        message.setAttribute('role', 'alert');
        message.textContent = 'Não foi possível carregar o ranking. Verifique sua conexão e tente novamente.';
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'btn-board-refresh board-retry';
        retry.textContent = 'Tentar novamente';
        retry.addEventListener('click', () => {
          // A new gesture captures the current owner. An old or detached
          // error control cannot restart a view that has already moved on.
          if (_boardViewVisible() && requestedMode === _boardMode && retry.isConnected && ui.boardBody.contains(retry)) renderBoard(true, retry);
        });
        recovery.appendChild(message);
        recovery.appendChild(retry);
        celula.appendChild(recovery);
        linha.appendChild(celula);
        ui.boardBody.appendChild(linha);
        if (updateEl) updateEl.textContent = '';
        if (restoreFocus) retry.focus({ preventScroll: true });
        return;
      } finally {
        _finishBoardViewLoad(request);
      }
      if (!current()) return;
      const restoreFocus = canRestoreRetryFocus();
      _boardFullData = data.slice(0, 50);
      _boardDataMode = requestedMode;
      if (_boardFullData.length === 0) {
        ui.boardBody.innerHTML = '';
        const trEmpty = document.createElement('tr');
        const tdEmpty = document.createElement('td');
        tdEmpty.colSpan = (requestedMode === 'global') ? 5 : 7;
        tdEmpty.className = 'board-empty';
        if (requestedMode === 'global') {
          tdEmpty.appendChild(document.createTextNode('Ninguém montou um perfil ainda.'));
          tdEmpty.appendChild(document.createElement('br'));
          tdEmpty.appendChild(document.createTextNode('Jogue para acumular acertos e aparecer aqui!'));
        } else {
          tdEmpty.appendChild(document.createTextNode('Nenhum aventureiro registrou pontuação ainda.'));
          tdEmpty.appendChild(document.createElement('br'));
          tdEmpty.appendChild(document.createTextNode('Seja o primeiro a entrar para a história!'));
        }
        trEmpty.appendChild(tdEmpty);
        ui.boardBody.appendChild(trEmpty);
      } else {
        _renderCurrentRows(searchEl?.value || '');
      }
      if (updateEl) updateEl.textContent = `Atualizado: ${new Date().toLocaleTimeString('pt-BR', {hour:'2-digit',minute:'2-digit'})}`;
      if (restoreFocus) searchEl?.focus({ preventScroll: true });

      if (searchEl && !searchEl.dataset.wired) {
        searchEl.dataset.wired = '1';
        searchEl.addEventListener('input', () => {
          clearTimeout(_boardSearchTimer);
          const requestId = _boardRequestId;
          const requestedMode = _boardMode;
          _boardSearchTimer = setTimeout(() => {
            _boardSearchTimer = null;
            if (requestId === _boardRequestId && requestedMode === _boardMode) _renderCurrentRows(searchEl.value);
          }, 200);
        });
      }
      const myPosBtn = document.getElementById('boardMyPos');
      if (myPosBtn && !myPosBtn.dataset.wired) {
        myPosBtn.dataset.wired = '1';
        myPosBtn.addEventListener('click', () => {
          if (!_boardViewVisible() || _boardDataMode !== _boardMode) return;
          if (searchEl) { searchEl.value = ''; _renderCurrentRows(''); }
          const myRow = ui.boardBody.querySelector('tr.rank-me');
          if (myRow) myRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
          else _toast('Você ainda não está no ranking. Termine uma partida!', 'info');
        });
      }
    }
    window.renderBoard = renderBoard;

// Keep the existing popup in the DOM when Escape closes it. Without this
// lifecycle, the generic modal handler removed its static panel permanently.
// Fetching, ranking, filters and permissions remain in the data layer above.
(function initBoardDialog() {
  const init = () => {
    const root = document.getElementById('boardModal');
    const panel = root?.querySelector('.board-modal');
    if (!root || !panel) return;
      mountHardcoreHonorRoll(panel.querySelector('[data-hardcore-honor-roll]'));
    const visible = el => el.isConnected && !el.classList.contains('hidden');
    const sync = () => {
      if (!visible(root)) {
        panel.querySelector('.nq-honor-roll')?.removeAttribute('open');
        _invalidateBoardView();
      }
      else if (typeof nqDialogo === 'function') nqDialogo(root, { painel: panel, visivel: visible });
    };
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
    sync();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
