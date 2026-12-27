// NefroQuest — Leaderboard (data layer + render layer)
// Loaded before game.js. Functions become global via hoisting.

    let _boardCache = null;
    let _boardRevision = 0;
    let _profileRevision = 0;
    let _boardCacheTime = 0;
    let _boardFetchPromise = null; // in-flight lock — evita race condition em fetches paralelos
    const BOARD_CACHE_TTL = 30000; // 30s
    const BOARD_LOCAL_KEY = 'nefroquest-leaderboard';

    let boardPushState = 'idle'; // 'idle' | 'in_flight' | 'done' | 'failed'
    let boardPushTimeout = null;
    let boardPushRevision = 0;

    function transitionBoardPush(newState) {
      console.log(`[LeaderboardFSM] Push State: ${boardPushState} -> ${newState}`);
      boardPushState = newState;
      const revision = boardPushRevision;
      if (boardPushTimeout) {
        clearTimeout(boardPushTimeout);
        boardPushTimeout = null;
      }
      
      // Set a defensive timeout of 10 seconds for 'in_flight'
      if (newState === 'in_flight') {
        boardPushTimeout = setTimeout(() => {
          if (revision === boardPushRevision && boardPushState === 'in_flight') {
            console.warn("[LeaderboardFSM] Push request timed out. Resetting to failed.");
            transitionBoardPush('failed');
          }
        }, 10000);
      }
    }

    Object.defineProperty(window, '_boardPushedThisSession', {
      get: () => (boardPushState === 'in_flight' || boardPushState === 'done'),
      set: (val) => {
        ++boardPushRevision;
        if (!val) {
          transitionBoardPush('idle');
        } else {
          transitionBoardPush('done');
        }
      },
      configurable: true
    });

    // O prazo inclui a leitura do corpo. Mesmo se o transporte ignorar o
    // cancelamento, apenas a resposta que venceu a corrida pode alterar o cache.
    async function _rankingDeadline(request) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      try {
        const expired = new Promise((_, reject) => {
          controller.signal.addEventListener('abort', () => reject(new Error('Tempo esgotado no Ranking')), {once:true});
        });
        return await Promise.race([request(controller.signal), expired]);
      } finally {
        clearTimeout(timer);
      }
    }

    function _readRanking(url) {
      return _rankingDeadline(async signal => {
        const res = await fetch(url, {
          signal, headers: { 'apikey': SUPA_KEY, 'Authorization': `Bearer ${SUPA_KEY}` }
        });
        if (!res.ok) throw _rankingHttpError(res.status);
        const rows = await res.json();
        if (!Array.isArray(rows)) throw new Error('Resposta do Ranking inesperada');
        return rows;
      });
    }

    // Uma consulta iniciada antes de uma gravação ou troca de apelido não
    // pode repor dados antigos nem segurar a próxima atualização.
    function _invalidateBoardCache() {
      ++_boardRevision;
      _boardFetchPromise = null;
      _boardCache = null;
      try { localStorage.removeItem(BOARD_LOCAL_KEY); } catch {}
    }

    function _invalidateProfileCache() {
      ++_profileRevision;
      _profileCache = null;
    }

    async function boardFetch(forceRefresh = false) {
      const now = Date.now();
      if (!forceRefresh && _boardCache && (now - _boardCacheTime) < BOARD_CACHE_TTL) return _boardCache;
      // Deduplica fetches concorrentes: retorna a mesma Promise se já está em voo
      if (_boardFetchPromise) return _boardFetchPromise;
      const current = _doBoardFetch(_boardRevision).finally(() => {
        if (_boardFetchPromise === current) _boardFetchPromise = null;
      });
      _boardFetchPromise = current;
      return current;
    }

    async function _doBoardFetch(revision) {
      try {
        const data = await _readRanking(`${SUPA_URL}/rest/v1/leaderboard?select=player_name,character_name,score,level,chests_opened,best_streak,played_at,user_id&order=score.desc,level.desc&limit=50`);
        if (revision !== _boardRevision) return _boardCache || data;
        _boardCache = data;
        const now = Date.now();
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

    // O nome de cadastro e o e-mail são privados. Um apelido removido também
    // prevalece sobre os metadados antigos da sessão.
    function _rankingPublicName(user, guestName) {
      const name = user?.id
        ? (window._accountNickname?.(user) ?? user.user_metadata?.nickname)
        : guestName;
      return (typeof name === 'string' && name.trim().substring(0, 40)) || 'Anônimo';
    }

    function _rankingBinding(owner) {
      return {owner, epoch: typeof _authSessionEpoch === 'undefined' ? null : _authSessionEpoch};
    }

    function _requireRankingOwner({owner, epoch}) {
      if (owner && (authUser?.id !== owner || (epoch !== null && epoch !== _authSessionEpoch))) {
        throw new Error('A conta do Ranking mudou');
      }
    }

    function _rankingHttpError(status) {
      return Object.assign(new Error('HTTP ' + status), {status});
    }

    // Ordenar gravações por conta e tabela. Uma edição lenta não pode
    // restaurar o apelido antigo depois que o jogador já o removeu.
    const _rankingWrites = new Map();
    async function _writeRanking(binding, method, path, payload, prefer) {
      const write = () => _rankingDeadline(signal => _sendRanking(binding, method, path, payload, prefer, signal));
      // Uma requisição do visitante também pode ficar sem resposta e reter a fila offline.
      if (!binding.owner) return write();
      const key = binding.owner + ':' + path.split('?')[0];
      const pending = _rankingWrites.get(key);
      const current = pending ? pending.then(write, write) : write();
      _rankingWrites.set(key, current);
      try { return await current; }
      finally { if (_rankingWrites.get(key) === current) _rankingWrites.delete(key); }
    }

    async function _sendRanking(binding, method, path, payload, prefer, signal) {
      const {owner} = binding;
      let token = SUPA_KEY;
      let user = null;
      if (owner) {
        _requireRankingOwner(binding);
        const {data, error} = await _supaClient?.auth?.getSession?.() || {};
        const session = data?.session;
        if (error || !session?.access_token || session.user?.id !== owner) {
          throw new Error('Sessão do Ranking indisponível');
        }
        _requireRankingOwner(binding);
        if (signal.aborted) throw new Error('Tempo esgotado no Ranking');
        token = session.access_token;
        user = Date.parse(session.user.updated_at) > Date.parse(authUser.updated_at) ? session.user : authUser;
      }
      // A fila legada pode conter o nome de cadastro. Recalcular após validar a sessão.
      const player_name = _rankingPublicName(user, payload.player_name);
      const res = await fetch(`${SUPA_URL}/rest/v1/${path}`, {
        method, signal,
        headers: {
          'apikey': SUPA_KEY,
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
          'Prefer': prefer
        },
        body: JSON.stringify({...payload, player_name})
      });
      _requireRankingOwner(binding);
      let rows, code;
      if (res.ok && prefer === 'return=representation') {
        rows = await res.json();
      } else if (owner && method === 'POST' && path === 'leaderboard' && res.status === 409) {
        try { code = (await res.json())?.code; } catch {}
      }
      _requireRankingOwner(binding);
      return {ok:res.ok, status:res.status, rows, code};
    }

    async function _patchRankingRecord(binding, stats = null) {
      if (!binding.owner) throw new Error('Conta do Ranking indisponível');
      let path = 'leaderboard?user_id=eq.' + encodeURIComponent(binding.owner) + '&select=user_id';
      if (stats) {
        const {score,level} = stats;
        if (!Number.isSafeInteger(score) || !Number.isSafeInteger(level)) throw _rankingHttpError(400);
        // O próprio UPDATE compara o recorde, mesmo com outra partida em paralelo.
        path += `&or=(score.lt.${score},and(score.eq.${score},level.lt.${level}))`;
      }
      const res = await _writeRanking(binding, 'PATCH', path, stats || {}, 'return=representation');
      if (!res.ok) throw _rankingHttpError(res.status);
      const {rows} = res;
      _requireRankingOwner(binding);
      if (!Array.isArray(rows) || rows.length > 1 || (rows.length && rows[0]?.user_id !== binding.owner)) {
        throw new Error('Resposta do Ranking inesperada');
      }
      return rows.length === 1;
    }

    async function _postPublicRanking(table, payload) {
      const binding = _rankingBinding(payload.user_id);
      const receipt = !binding.owner && table === 'leaderboard' && payload.guest_entry_id;
      const path = receipt ? 'leaderboard?on_conflict=guest_entry_id' : table;
      const prefer = receipt ? 'resolution=ignore-duplicates,return=minimal'
        : table === 'profiles_stats' ? 'resolution=merge-duplicates,return=minimal' : 'return=minimal';
      const res = await _writeRanking(binding, 'POST', path, payload, prefer);
      if (res.ok) return;
      // A chave primária é id. A restrição única de user_id é um índice parcial.
      if (binding.owner && table === 'leaderboard' && res.status === 409) {
        if (res.code === '23505') {
          const {score, level, character_name, chests_opened, best_streak, played_at} = payload;
          if (await _patchRankingRecord(binding, {score, level, character_name, chests_opened, best_streak, played_at})) return;
          // A partida anterior foi melhor ou empatou. Preservar todos os dados dela.
          if (await _patchRankingRecord(binding)) return;
        }
      }
      throw _rankingHttpError(res.status);
    }

    window.syncRankingNickname = async function () {
      if (!authUser?.id || !navigator.onLine) return false;
      const binding = _rankingBinding(authUser.id);
      // O apelido é independente das partidas. Nunca criar linhas ou publicar
      // totais do aparelho ao editar o nome. Tentar as duas tabelas mesmo se uma falhar.
      const updates = await Promise.allSettled(['leaderboard', 'profiles_stats'].map(async table => {
        const path = table + '?user_id=eq.' + encodeURIComponent(binding.owner);
        const res = await _writeRanking(binding, 'PATCH', path, {}, 'return=minimal');
        if (!res.ok) throw _rankingHttpError(res.status);
      }));
      _invalidateBoardCache();
      _invalidateProfileCache();
      const failed = updates.find(result => result.status === 'rejected');
      if (failed && typeof _reportError === 'function') _reportError(failed.reason, {action:'syncRankingNickname'});
      return !failed;
    };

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

      // O envio pertence à partida que o iniciou, mesmo que uma nova já esteja aberta.
      const revision = ++boardPushRevision;
      transitionBoardPush('in_flight');
      const character = origin?.character ?? state.character;
      const charName = characters[character]?.name || 'Desconhecido';
      const userId = authUser?.id || null;
      const payload = {
        player_name: _rankingPublicName(authUser, playerName),
        character_name: charName,
        score: Math.floor(score),
        level: Math.floor(level),
        chests_opened: Math.max(0, state.chestsOpened || 0),
        best_streak: Math.max(0, state.streak || 0),
        played_at: new Date().toISOString(),
        ...(userId ? { user_id: userId } : {})
      };

      // O transporte pode repetir o POST mesmo online. Guarde o mesmo recibo
      // na fila offline. Clientes antigos sem randomUUID mantêm o formato anterior.
      if (!userId && window.crypto?.randomUUID) payload.guest_entry_id = window.crypto.randomUUID();

      if (!navigator.onLine) {
        try {
          const pending = JSON.parse(localStorage.getItem(PENDING_RANKING_KEY) || '[]');
          const capturedOrigin = origin || {domain:'normal'};
          const queueOrigin = state.classBenefits && !Object.prototype.hasOwnProperty.call(capturedOrigin, 'classBenefits')
            ? {...capturedOrigin, character:state.character, difficulty:state.difficulty, owner,
              journeyId:state.classBenefits.journeyId, classBenefits:state.classBenefits}
            : capturedOrigin;
          pending.push({...payload, _nqJourney: JSON.parse(JSON.stringify(queueOrigin))});
          localStorage.setItem(PENDING_RANKING_KEY, JSON.stringify(pending));
          transitionBoardPush('idle'); // permite tentar novamente online
        } catch(e) {
          transitionBoardPush('failed');
        }
        return;
      }

      try {
        await _postPublicRanking('leaderboard', payload);
        _invalidateBoardCache();
        if (revision === boardPushRevision) transitionBoardPush('done');
      } catch(e) {
        if (typeof _reportError === 'function') {
          _reportError(e, { action: 'boardPush', score, level });
        } else {
          _track('error_leaderboard_push', {msg: String(e)});
        }
        if (revision === boardPushRevision) transitionBoardPush('failed');
      }
    }

    // ── Perfil Global (DC-4): ranking por desempenho ACUMULADO ──────────────
    let _profileCache = null;

    // Envia (upsert) as estatísticas acumuladas do usuário autenticado.
    async function profileStatsPush() {
      const userId = authUser?.id;
      if (!userId) return false; // só autenticados têm perfil global acumulado
      let totalCorrect = 0, totalGames = 0, bestLevel = 1;
      try {
        // Account/nickname saves can call this while a pilot is active.
        // Only normal accumulated metrics belong in the public profile.
        const ds = JSON.parse(localStorage.getItem('nefroquest-detailed-stats') || '{}');
        const gs = JSON.parse(localStorage.getItem('nefroquest-stats') || '{}');
        totalCorrect = Math.max(0, Math.min(100000000, Math.floor(ds.totalCorrect || 0)));
        totalGames   = Math.max(0, Math.min(1000000, Math.floor(gs.gamesPlayed || 0)));
        bestLevel    = Math.max(1, Math.min(999, Math.floor(gs.bestLevel || 1)));
      } catch (e) { return false; }
      const normalRecord = (() => { try { return JSON.parse(localStorage.getItem('nefroquest-save-v7') || 'null'); } catch { return null; } })();
      const normalCharacter = window.NQPilot?.active || state.journeyDomain === 'pilot'
        ? (normalRecord?.save || normalRecord)?.character : state.character;
      const charName = normalCharacter && characters[normalCharacter] ? characters[normalCharacter].name : null;
      const payload = {
        user_id: userId, character_name: charName,
        total_correct: totalCorrect, total_games: totalGames, best_level: bestLevel,
        updated_at: new Date().toISOString()
      };
      if (!navigator.onLine) return false;
      try {
        await _postPublicRanking('profiles_stats', payload);
        _invalidateProfileCache();
        return true;
      } catch (e) {
        if (typeof _reportError === 'function') _reportError(e, { action: 'profileStatsPush' });
        return false;
      }
    }
    window.profileStatsPush = profileStatsPush;

    async function _doProfileFetch() {
      const revision = ++_profileRevision;
      try {
        const data = await _readRanking(`${SUPA_URL}/rest/v1/profiles_stats?select=*&order=total_correct.desc,best_level.desc&limit=50`);
        if (revision !== _profileRevision) return _profileCache || data;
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

    const PENDING_RANKING_KEY = 'nq-pending-leaderboard';
    let _pendingRankingSync = null;

    // game.js sinaliza a conexão antes que auth.js declare a sessão.
    function _rankingSessionOwner() {
      return typeof authUser === 'undefined' ? null : authUser?.id || null;
    }

    function _rankingSessionMatches(binding) {
      return binding.owner === _rankingSessionOwner() &&
        (binding.epoch === null || binding.epoch === _authSessionEpoch);
    }

    function syncPendingLeaderboard() {
      if (!navigator.onLine || window._authLogoutPending) return Promise.resolve();
      const previous = _pendingRankingSync;
      if (previous && _rankingSessionMatches(previous.binding)) return previous.promise;
      const binding = _rankingBinding(_rankingSessionOwner());
      const start = () => _coordinateRankingSync(binding);
      // Um login durante a sincronização precisa de um ciclo próprio, após o anterior.
      const current = {binding, promise:null};
      current.promise = (previous ? previous.promise.then(start, start) : start()).finally(() => {
        if (_pendingRankingSync === current) _pendingRankingSync = null;
      });
      _pendingRankingSync = current;
      return current.promise;
    }

    async function _coordinateRankingSync(binding) {
      const stillCurrent = () => !window._authLogoutPending && _rankingSessionMatches(binding);
      const flush = () => _flushPendingLeaderboard(stillCurrent);
      let entered = false;
      try {
        if (!stillCurrent() || !navigator.onLine || !localStorage.getItem(PENDING_RANKING_KEY)) return;
        if (!navigator.locks?.request) return await flush();
        // A exclusão cobre o reenvio, nunca a gravação síncrona de uma partida.
        // Aguardar a outra aba tem prazo independente do tempo de cada POST.
        const waiting = new AbortController();
        const timer = setTimeout(() => waiting.abort(), 12000);
        try {
          await navigator.locks.request(PENDING_RANKING_KEY, {mode:'exclusive', signal:waiting.signal}, async () => {
            entered = true;
            clearTimeout(timer);
            if (waiting.signal.aborted) return;
            // O Firefox pode propagar a alteração do localStorage só no fim
            // da tarefa corrente. Ceder um turno antes de ler e antes de liberar.
            await new Promise(resolve => setTimeout(resolve, 0));
            await flush();
            await new Promise(resolve => setTimeout(resolve, 0));
          });
        } finally {
          clearTimeout(timer);
        }
      } catch (e) {
        if (!entered && (e?.name === 'SecurityError' || e?.name === 'NotSupportedError')) {
          return flush();
        }
        if (e?.name !== 'AbortError' && typeof _reportError === 'function') _reportError(e, {action:'syncPendingLeaderboard'});
      }
    }

    async function _flushPendingLeaderboard(stillCurrent) {
      const key = PENDING_RANKING_KEY;
      const readQueue = () => JSON.parse(localStorage.getItem(key) || '[]');
      try {
        const pending = readQueue();
        if (!Array.isArray(pending)) return;
        for (const queued of pending) {
          if (!stillCurrent() || !navigator.onLine) return;
          const owner = queued?.user_id || null;
          if (owner && owner !== _rankingSessionOwner()) continue;
          const serialized = JSON.stringify(queued);
          const matches = entry => JSON.stringify(entry) === serialized;
          if (!readQueue().some(matches)) continue;
          // Validar a jornada capturada, independentemente da partida atual.
          if (queued && !_pilotLeaderboardBlocked(queued, queued._nqJourney, owner) &&
              !_pilotLeaderboardBlocked(queued, queued.origin, owner)) {
            const {player_name, character_name, score, level, chests_opened, best_streak, played_at} = queued;
            const receipt = !owner && Object.prototype.hasOwnProperty.call(queued, 'guest_entry_id');
            // Um recibo danificado não autoriza repetir a gravação como se fosse nova.
            if (receipt && (typeof queued.guest_entry_id !== 'string' ||
                !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(queued.guest_entry_id))) continue;
            try {
              await _postPublicRanking('leaderboard', {
                player_name, character_name, score, level, chests_opened, best_streak, played_at,
                ...(receipt ? {guest_entry_id:queued.guest_entry_id} : {}),
                ...(owner ? {user_id:owner} : {})
              });
            } catch (e) {
              // Uma rejeição do registro não deve bloquear os demais. O item
              // fica para nova tentativa. Falhas de sessão, rede e limite pausam a fila.
              if (e.status !== 400 && e.status !== 409) throw e;
              if (typeof _reportError === 'function') _reportError(e, {action:'syncPendingLeaderboard'});
              continue;
            }
            _invalidateBoardCache();
          }
          // Só retirar o item confirmado ou inelegível. Um logout ou outra
          // partida pode ter alterado a fila enquanto o POST estava em curso.
          // Uma queda de rede após o aceite não invalida a confirmação.
          const current = readQueue();
          const index = current.findIndex(matches);
          if (index < 0) continue;
          current.splice(index, 1);
          if (current.length) localStorage.setItem(key, JSON.stringify(current));
          else localStorage.removeItem(key);
        }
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

    // A mesma insígnia no Átrio e no Painel. Só caminhos locais de classes conhecidas.
    function _rankingPortrait(row, level) {
      const avatar = document.createElement('span');
      avatar.className = 'nqd-ranking-avatar';
      avatar.setAttribute('aria-hidden', 'true');
      const initial = () => {
        avatar.textContent = Array.from(String(row.player_name || '').trim())[0]?.toLocaleUpperCase('pt-BR') || 'A';
      };
      if (Object.prototype.hasOwnProperty.call(_CHAR_AVATARS, row.character_name)) {
        const img = document.createElement('img');
        const stage = Math.min(10, Math.max(1, Math.trunc(Number(level) || 1)));
        img.alt = '';
        img.addEventListener('error', initial, { once: true });
        img.src = _CHAR_AVATARS[row.character_name].replace('nivel_01', 'nivel_' + String(stage).padStart(2, '0'));
        avatar.appendChild(img);
      } else initial();
      return avatar;
    }

    function _rankingPodium(rows, isGlobal) {
      const podium = document.createElement('ol');
      podium.className = 'nqd-ranking-podium';
      podium.setAttribute('aria-label', rows.length >= 3 ? 'Três primeiros colocados' : 'Pódio da classificação');
      rows.slice(0, 3).forEach((row, i) => {
        const item = document.createElement('li');
        item.dataset.rank = String(i + 1);
        const rank = document.createElement('span');
        rank.className = 'nqr-place';
        rank.textContent = (i + 1) + 'º';
        const player = document.createElement('strong');
        player.textContent = row.player_name || 'Anônimo';
        const score = document.createElement('small');
        const total = Number(isGlobal ? row.total_correct : row.score) || 0;
        score.textContent = total.toLocaleString('pt-BR') + (isGlobal ? ' acerto' : ' ponto') + (total === 1 ? '' : 's');
        const crest = document.createElement('div');
        crest.className = 'nqr-crest';
        crest.setAttribute('aria-hidden', 'true');
        // Ramos gravados em espelho. Os valores do jogador entram apenas por textContent.
        crest.innerHTML = '<svg viewBox="0 0 160 100" fill="currentColor" focusable="false"><path d="M69 95Q27 91 18 47Q26 84 69 95M19 54Q7 41 19 23Q23 38 19 54M24 67Q8 63 4 45Q17 51 24 67M35 81Q16 79 8 64Q24 67 35 81M51 91Q34 95 20 81Q37 80 51 91M21 60Q21 43 31 38Q30 51 21 60M30 74Q25 59 34 52Q36 65 30 74M43 85Q34 74 39 66Q46 75 43 85"/><path stroke="currentColor" fill="none" d="M68 95Q18 88 18 39"/></svg>';
        crest.append(crest.firstChild.cloneNode(true), _rankingPortrait(row, isGlobal ? row.best_level : row.level));
        item.append(crest, rank, player, score);
        podium.appendChild(item);
      });
      return podium;
    }

    function _setBoardMode(mode) {
      if (mode !== 'record' && mode !== 'global') return;
      if (mode === _boardMode) return;
      _boardMode = mode;
      renderBoard(true);
    }
    window._setBoardMode = _setBoardMode;

    function _setBoardHead() {
      document.querySelectorAll('.board-tab-btn').forEach(btn => {
        const active = btn.dataset.arg === _boardMode;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      const wrap = ui.boardBody.closest('.board-table-wrap');
      wrap.querySelector('.nqd-ranking-podium')?.remove();
      wrap.tabIndex = 0;
      wrap.setAttribute('role', 'region');
      wrap.setAttribute('aria-label', 'Classificação dos jogadores');
      const head = document.getElementById('boardHead');
      if (!head) return;
      head.innerHTML = (_boardMode === 'global')
        ? '<tr><th class="col-rank">#</th><th class="col-player">Jogador</th><th class="col-score">Acertos</th><th class="col-level">Nível máx</th><th class="col-chests">Partidas</th></tr>'
        : '<tr><th class="col-rank">#</th><th class="col-player">Jogador</th><th class="col-char">Personagem</th><th class="col-score">Pontos</th><th class="col-level">Nível</th><th class="col-chests">Baús</th><th class="col-date">Data</th></tr>';
    }

    function _renderCurrentRows(query) {
      if (!_boardViewVisible() || _boardDataMode !== _boardMode) return;
      const wrap = ui.boardBody.closest('.board-table-wrap');
      const podium = wrap.querySelector('.nqd-ranking-podium');
      if ((query || '').trim() || !_boardFullData.length) podium?.remove();
      else if (!podium) wrap.prepend(_rankingPodium(_boardFullData, _boardMode === 'global'));
      wrap.scrollTop = 0;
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
        const isMe = authUser?.id ? r.user_id === authUser.id
          : !r.user_id && state.lastSubmittedName && r.player_name === state.lastSubmittedName;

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
      if (searchEl) searchEl.placeholder = 'Buscar jogador';
      _setBoardHead();
      // Keep keyboard focus on a stable, editable control before disabling the
      // retry. Otherwise the dialog's focus repair must choose an unrelated tab.
      if (retryHadFocus) (searchEl?.closest('[hidden]') ? document.getElementById('boardToolsToggle') : searchEl)?.focus({ preventScroll: true });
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
      // A troca do pódio pelo carregamento altera a altura no zoom de texto.
      // Reposicione apenas o controle que ainda detém o foco.
      const revealFocused = () => {
        const active = document.activeElement;
        if (active && (active === refresh || active === searchEl)) {
          active.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        }
      };
      revealFocused();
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
        if (current()) requestAnimationFrame(() => { if (current()) revealFocused(); });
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
      if (restoreFocus) (searchEl?.closest('[hidden]') ? document.getElementById('boardToolsToggle') : searchEl)?.focus({ preventScroll: true });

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
          if (myRow) myRow.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' });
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
    const toggle = panel.querySelector('#boardToolsToggle');
    const tools = panel.querySelector('#boardTools');
    if (toggle && tools) {
      const syncFilters = () => {
        const query = panel.querySelector('#boardSearch')?.value.trim();
        const filtered = _boardMode === 'global' || !!query;
        toggle.firstChild.nodeValue = tools.hidden && filtered ? 'Filtros ativos' : 'Filtros';
      };
      toggle.addEventListener('click', () => {
        tools.hidden = !tools.hidden;
        toggle.setAttribute('aria-expanded', String(!tools.hidden));
        syncFilters();
      });
    }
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
