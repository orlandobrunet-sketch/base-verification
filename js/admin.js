// NefroQuest — Admin Panel & Analytics
// Plain script — shares global scope with game.js

    // ============ ADMIN PANEL ============
    async function adminJumpToBoss() {
      if (!isAdminUser()) return;
      document.querySelectorAll('.profile-popup.open').forEach(p => p.classList.remove('open'));

      if (!questionBank) {
        _toast('Carregando questões…', 'info', 30000);
        try { await _loadTopics(); document.querySelector('.nq-toast')?.remove(); }
        catch { _toast('Erro ao carregar questões. Recarregue a página.', 'error', 5000); return; }
      }

      // Um único caminho de preview evita que o atalho administrativo volte a
      // usar o estado persistente da jornada. Personagem e loadout são mantidos
      // apenas para inspeção visual; ao sair, a página recarrega o save real.
      startBossPreview({ preservePlayer: true, showIntro: true });
    }

    // Os painéis de administração eram só caixas por cima: sem papel de diálogo,
    // o foco ficava atrás, o Tab caminhava pela jornada e o Escape não fechava.
    // Agora passam por nqDialogo, como os demais popups.
    const _adminDialogo = modal => nqDialogo(modal, {
      painel: modal.querySelector('.modal-panel'),
      visivel: el => el.isConnected && el.style.display !== 'none',
    });
    const _adminReadTokens = new WeakMap();
    const _adminOpenings = new WeakMap();
    function _captureAdminView(id, reading = false) {
      const modal = document.getElementById(id);
      if (!modal || !isAdminUser() || !_adminOpenings.has(modal)) return null;
      const binding = _captureJourneyBinding();
      const opening = _adminOpenings.get(modal);
      const token = {};
      if (reading) _adminReadTokens.set(modal, token);
      return {
        modal,
        current: () => modal.isConnected && document.getElementById(id) === modal &&
          modal.style.display !== 'none' && isAdminUser() && _matchesJourneyBinding(binding) &&
          _adminOpenings.get(modal) === opening &&
          (!reading || _adminReadTokens.get(modal) === token),
      };
    }
    window._retireAdminContext = function() {
      const retired = ['adminModal', 'analyticsModal', 'pushCampaignModal']
        .map(id => document.getElementById(id));
      retired.forEach(modal => {
        if (!modal) return;
        _adminOpenings.delete(modal);
        _adminReadTokens.delete(modal);
        modal.remove();
      });
    };
    function openAdminPanel() {
      if (!isAdminUser()) return;
      document.querySelectorAll('.profile-popup.open').forEach(p => p.classList.remove('open'));
      let modal = document.getElementById('adminModal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'adminModal';
        modal.className = 'nq-overlay nq-overlay--hidden';
        modal.style.cssText = 'background:rgba(0,0,0,0.88);z-index:9998;backdrop-filter:blur(8px);';
        modal.innerHTML = `
          <div class="modal-panel" style="max-width:500px">
            <button class="modal-panel-x" data-action="closeAdminPanel" aria-label="Fechar">&times;</button>
            <h2>🛡 Administração — Lista de Acesso</h2>
            <p style="color:#a0b8d0;font-size:0.82rem;margin-bottom:14px">Emails com acesso completo (lista de amigos / convidados).</p>
            <div class="whitelist-input-row">
              <input id="wlEmailInput" type="email" placeholder="email@exemplo.com">
              <button class="btn gold" style="white-space:nowrap;padding:8px 16px" data-action="adminAddWhitelist">+ Adicionar</button>
            </div>
            <div id="wlList" class="whitelist-list" role="region" aria-label="E-mails com acesso" tabindex="-1"><div class="whitelist-empty">Carregando...</div></div>
            <div class="modal-actions" style="margin-top:16px;flex-wrap:wrap">
              <button type="button" id="wlRetry" hidden>Tentar novamente</button>
              <button data-action="closeAdminPanel" style="background:rgba(255,255,255,0.06);color:#c8d8f0;border:1px solid var(--blue-dark);">Fechar</button>
            </div>
          </div>
        `;
        modal.querySelector('#wlRetry').addEventListener('click', event => {
          if (event.currentTarget.getAttribute('aria-disabled') !== 'true') adminLoadWhitelist();
        });
        document.body.appendChild(modal);
      }
      _adminOpenings.set(modal, {});
      modal.style.display = 'flex';
      _adminDialogo(modal);
      adminLoadWhitelist();
    }
    function closeAdminPanel() {
      const m = document.getElementById('adminModal');
      if (m) { _adminOpenings.delete(m); m.style.display = 'none'; }
    }

    // ── Analytics Panel ───────────────────────────────────────────────────────
    function openAnalyticsPanel() {
      if (!isAdminUser()) return;
      document.querySelectorAll('.profile-popup.open').forEach(p => p.classList.remove('open'));
      let modal = document.getElementById('analyticsModal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'analyticsModal';
        modal.className = 'nq-overlay nq-overlay--hidden nq-overlay--top';
        modal.style.cssText = 'background:rgba(0,0,0,0.88);z-index:9998;backdrop-filter:blur(8px);padding:20px 16px;';
        modal.innerHTML = `
          <div class="modal-panel" style="max-width:560px;width:100%;margin:auto 0;">
            <button class="modal-panel-x" data-action="closeAnalyticsPanel" aria-label="Fechar">&times;</button>
            <h2>📊 Analytics — NefroQuest</h2>
            <p style="color:#8a9cc0;font-size:0.78rem;margin-bottom:16px;">Dados em tempo real do Supabase + funil de eventos no GA4.</p>

            <!-- Métricas do ranking -->
            <div id="analyticsStats" style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:18px;">
              <div style="background:rgba(255,255,255,0.04);border:1px solid var(--blue-dark);border-radius:10px;padding:12px;text-align:center;">
                <div id="anTotalPlayers" style="font-size:1.6rem;font-weight:700;color:var(--gold);">—</div>
                <div style="font-size:0.68rem;color:#8a9cc0;margin-top:2px;">jogadores</div>
              </div>
              <div style="background:rgba(255,255,255,0.04);border:1px solid var(--blue-dark);border-radius:10px;padding:12px;text-align:center;">
                <div id="anAvgScore" style="font-size:1.6rem;font-weight:700;color:var(--blue);">—</div>
                <div style="font-size:0.68rem;color:#8a9cc0;margin-top:2px;">score médio</div>
              </div>
              <div style="background:rgba(255,255,255,0.04);border:1px solid var(--blue-dark);border-radius:10px;padding:12px;text-align:center;">
                <div id="anMaxScore" style="font-size:1.6rem;font-weight:700;color:var(--ok);">—</div>
                <div style="font-size:0.68rem;color:#8a9cc0;margin-top:2px;">recorde</div>
              </div>
            </div>

            <!-- Distribuição de níveis -->
            <div style="background:rgba(255,255,255,0.03);border:1px solid var(--blue-dark);border-radius:10px;padding:14px;margin-bottom:18px;">
              <div style="font-size:0.72rem;color:#8a9cc0;letter-spacing:1px;text-transform:uppercase;margin-bottom:10px;">Distribuição de Níveis</div>
              <div id="anLevelChart" style="font-size:0.78rem;color:#c8d8f0;">Carregando…</div>
            </div>

            <!-- Top 5 scores -->
            <div style="background:rgba(255,255,255,0.03);border:1px solid var(--blue-dark);border-radius:10px;padding:14px;margin-bottom:18px;">
              <div style="font-size:0.72rem;color:#8a9cc0;letter-spacing:1px;text-transform:uppercase;margin-bottom:10px;">Top 5 Jogadores</div>
              <div id="anTop5" style="font-size:0.82rem;color:#c8d8f0;">Carregando…</div>
            </div>

            <!-- Avaliações das Questões -->
            <div style="background:rgba(255,255,255,0.03);border:1px solid var(--blue-dark);border-radius:10px;padding:14px;margin-bottom:18px;">
              <div style="font-size:0.72rem;color:#8a9cc0;letter-spacing:1px;text-transform:uppercase;margin-bottom:10px;">Avaliações Recentes de Questões</div>
              <div id="anRatingsList" style="font-size:0.78rem;color:#c8d8f0;max-height:220px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:4px;">Carregando…</div>
            </div>

            <!-- Reclassificação de Dificuldade (crowd) -->
            <div style="background:rgba(255,255,255,0.03);border:1px solid var(--blue-dark);border-radius:10px;padding:14px;margin-bottom:18px;">
              <div style="font-size:0.72rem;color:#8a9cc0;letter-spacing:1px;text-transform:uppercase;margin-bottom:6px;">Reclassificação de Dificuldade</div>
              <p style="font-size:0.7rem;color:#8a9cc0;margin-bottom:10px;line-height:1.45;">Questões com ≥5 votos cuja dificuldade percebida pela maioria diverge da atual. Candidatas a reclassificar no banco.</p>
              <div id="anDifficultyList" style="font-size:0.78rem;color:#c8d8f0;max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:4px;">Carregando…</div>
            </div>

            <!-- Link GA4 -->
            <div style="background:rgba(96,165,250,0.06);border:1px solid rgba(96,165,250,0.3);border-radius:10px;padding:14px;margin-bottom:18px;">
              <div style="font-size:0.72rem;color:#8a9cc0;letter-spacing:1px;text-transform:uppercase;margin-bottom:8px;">Funil de Eventos (GA4)</div>
              <p style="font-size:0.78rem;color:#a0b8d0;margin-bottom:10px;line-height:1.5;">
                Eventos instrumentados: <code style="background:rgba(255,255,255,0.08);padding:1px 5px;border-radius:4px;font-size:0.72rem;">game_started</code>
                <code style="background:rgba(255,255,255,0.08);padding:1px 5px;border-radius:4px;font-size:0.72rem;">question_answered</code>
                <code style="background:rgba(255,255,255,0.08);padding:1px 5px;border-radius:4px;font-size:0.72rem;">boss_entered</code>
                <code style="background:rgba(255,255,255,0.08);padding:1px 5px;border-radius:4px;font-size:0.72rem;">game_completed</code>
                <code style="background:rgba(255,255,255,0.08);padding:1px 5px;border-radius:4px;font-size:0.72rem;">paywall_shown</code>
                <code style="background:rgba(255,255,255,0.08);padding:1px 5px;border-radius:4px;font-size:0.72rem;">premium_converted</code>
              </p>
              <a href="https://analytics.google.com" target="_blank" rel="noopener"
                style="display:inline-flex;align-items:center;gap:6px;background:rgba(96,165,250,0.12);border:1px solid rgba(96,165,250,0.4);color:var(--blue);border-radius:8px;padding:8px 14px;font-size:0.78rem;font-weight:600;text-decoration:none;cursor:pointer;">
                🔗 Abrir Google Analytics 4
              </a>
            </div>

            <div class="modal-actions">
              <button data-action="closeAnalyticsPanel" style="background:rgba(255,255,255,0.06);color:#c8d8f0;border:1px solid var(--blue-dark);">Fechar</button>
              <button data-action="loadAnalyticsData" style="background:rgba(96,165,250,0.12);color:var(--blue);border:1px solid rgba(96,165,250,0.4);">↺ Atualizar</button>
            </div>
          </div>
        `;
        document.body.appendChild(modal);
      }
      _adminOpenings.set(modal, {});
      modal.style.display = 'flex';
      _adminDialogo(modal);
      loadAnalyticsData();
    }

    function closeAnalyticsPanel() {
      const m = document.getElementById('analyticsModal');
      if (m) { _adminOpenings.delete(m); m.style.display = 'none'; }
    }

    async function loadAnalyticsData() {
      const view = _captureAdminView('analyticsModal', true);
      if (!view) return;
      const find = id => view.modal.querySelector('#' + id);
      const rankingSummary = ['anTotalPlayers', 'anAvgScore', 'anMaxScore'];
      const rankingDetails = ['anLevelChart', 'anTop5'];
      const showLoadError = (sections, message) => {
        for (const id of sections) {
          const notice = document.createElement('div');
          notice.style.cssText = 'color:#fb7185;font-size:0.78rem;';
          notice.textContent = message;
          find(id)?.replaceChildren(notice);
        }
      };
      try {
        if (!_supaClient) throw new Error('Cliente indisponível.');
        let data, error;
        try {
          ({ data, error } = await _supaClient
            .from('leaderboard')
            .select('player_name, score, level')
            .order('score', { ascending: false })
            .limit(200));
        } catch (queryError) {
          error = queryError;
        }
        if (!view.current()) return;
        if (error) {
          if (typeof _reportError === 'function') _reportError(error, { action: 'loadAnalyticsData', section: 'leaderboard' });
          rankingSummary.forEach(id => { find(id).textContent = '—'; });
          showLoadError(rankingDetails, 'Não foi possível carregar o ranking.');
        } else if (!data || data.length === 0) {
          find('anTotalPlayers').textContent = '0';
          find('anAvgScore').textContent = '0';
          find('anMaxScore').textContent = '0';
          find('anLevelChart').textContent = 'Sem dados ainda.';
          find('anTop5').textContent = 'Sem dados ainda.';
        } else {

        // Métricas gerais
        const total = data.length;
        const avgScore = Math.round(data.reduce((s, r) => s + (r.score || 0), 0) / total);
        const maxScore = data[0].score || 0;
        find('anTotalPlayers').textContent = total.toLocaleString('pt-BR');
        find('anAvgScore').textContent = avgScore.toLocaleString('pt-BR');
        find('anMaxScore').textContent = maxScore.toLocaleString('pt-BR');

        // Distribuição de níveis em faixas
        const bands = [
          { label: 'Lv 1–5',   min: 1,  max: 5  },
          { label: 'Lv 6–10',  min: 6,  max: 10 },
          { label: 'Lv 11–20', min: 11, max: 20 },
          { label: 'Lv 21–50', min: 21, max: 50 },
          { label: 'Lv 51+',   min: 51, max: 999 },
        ];
        const maxBandCount = Math.max(...bands.map(b => data.filter(r => r.level >= b.min && r.level <= b.max).length), 1);
        const chartEl = find('anLevelChart');
        if (chartEl) {
          chartEl.innerHTML = '';
          bands.forEach(b => {
            const count = data.filter(r => r.level >= b.min && r.level <= b.max).length;
            const pct = Math.round(count / maxBandCount * 100);

            const rowDiv = document.createElement('div');
            rowDiv.style.cssText = 'display:flex;align-items:center;gap:8px;margin-bottom:6px;';

            const labelSpan = document.createElement('span');
            labelSpan.style.cssText = 'width:62px;font-size:0.72rem;color:#8a9cc0;flex-shrink:0;';
            labelSpan.textContent = b.label;

            const progressContainer = document.createElement('div');
            progressContainer.style.cssText = 'flex:1;background:rgba(255,255,255,0.05);border-radius:4px;height:14px;overflow:hidden;';

            const progressBar = document.createElement('div');
            progressBar.style.cssText = `width:${pct}%;height:100%;background:linear-gradient(90deg,var(--blue-dark),var(--blue));border-radius:4px;transition:width 0.5s;`;
            progressContainer.appendChild(progressBar);

            const countSpan = document.createElement('span');
            countSpan.style.cssText = 'font-size:0.72rem;color:#c8d8f0;width:28px;text-align:right;';
            countSpan.textContent = count;

            rowDiv.appendChild(labelSpan);
            rowDiv.appendChild(progressContainer);
            rowDiv.appendChild(countSpan);
            chartEl.appendChild(rowDiv);
          });
        }

        // Top 5
        const medals = ['🥇','🥈','🥉','4º','5º'];
        const top5El = find('anTop5');
        if (top5El) {
          top5El.innerHTML = '';
          data.slice(0, 5).forEach((r, i) => {
            const itemDiv = document.createElement('div');
            itemDiv.style.cssText = 'display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,0.05);';

            const spanMedal = document.createElement('span');
            spanMedal.style.cssText = 'width:24px;font-size:0.85rem;';
            spanMedal.textContent = medals[i];

            const spanName = document.createElement('span');
            spanName.style.cssText = 'flex:1;color:#e8efff;';
            spanName.textContent = (r.player_name || 'Anônimo').slice(0, 28);

            const spanScore = document.createElement('span');
            spanScore.style.cssText = 'color:var(--gold);font-weight:700;';
            spanScore.textContent = (r.score || 0).toLocaleString('pt-BR');

            const spanLevel = document.createElement('span');
            spanLevel.style.cssText = 'color:#8a9cc0;font-size:0.72rem;';
            spanLevel.textContent = `Lv${r.level || 1}`;

            itemDiv.appendChild(spanMedal);
            itemDiv.appendChild(spanName);
            itemDiv.appendChild(spanScore);
            itemDiv.appendChild(spanLevel);
            top5El.appendChild(itemDiv);
          });
        }
        }

        // Carregar avaliações das questões do Supabase
        const ratingsEl = find('anRatingsList');
        if (ratingsEl) {
          ratingsEl.innerHTML = '<div style="color:var(--txt-dim); font-size:0.74rem;">Carregando avaliações…</div>';
          try {
            const { data: ratingData, error: ratingError } = await _supaClient
              .from('question_ratings')
              .select('question_id, question_text, rating_quality, rating_learning, created_at')
              .order('created_at', { ascending: false })
              .limit(50);
            if (!view.current()) return;
            if (ratingError) throw ratingError;

            if (!ratingData || ratingData.length === 0) {
              ratingsEl.innerHTML = '<div style="color:var(--txt-dim); font-size:0.74rem; text-align:center; padding:10px 0;">Nenhuma avaliação registrada ainda.</div>';
            } else {
              const stars = (num) => '★'.repeat(num) + '☆'.repeat(5 - num);
              ratingsEl.innerHTML = ratingData.map(r => {
                const dateStr = new Date(r.created_at).toLocaleDateString('pt-BR');
                return `
                  <div style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.05); border-radius:8px; padding:10px; font-size:0.74rem; line-height:1.4;">
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.65rem; color:var(--txt-dim); margin-bottom:4px;">
                      <span>Q#${escapeHtml(r.question_id)}</span>
                      <span>${dateStr}</span>
                    </div>
                    <div style="font-size:0.78rem; color:#fff; font-weight:600; margin-bottom:6px; overflow:hidden; text-overflow:ellipsis; display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical; max-height:2.8em; line-height:1.3;">"${escapeHtml(r.question_text)}"</div>
                    <div style="display:flex; gap:12px; font-size:0.7rem; border-top:1px solid rgba(255,255,255,0.03); padding-top:4px;">
                      <span>Qualidade: <strong style="color:#fbbf24;">${stars(r.rating_quality)}</strong></span>
                      <span>Aprendizado: <strong style="color:#fbbf24;">${stars(r.rating_learning)}</strong></span>
                    </div>
                  </div>
                `;
              }).join('');
            }
          } catch (err) {
            if (!view.current()) return;
            console.error('[NQ] Load ratings error', err);
            ratingsEl.innerHTML = '<div style="color:#fb7185; font-size:0.74rem;">Erro ao carregar avaliações.</div>';
          }
        }

        // Reclassificação de dificuldade — agrega votos da comunidade
        const diffEl = find('anDifficultyList');
        if (diffEl) {
          diffEl.innerHTML = '<div style="color:var(--txt-dim); font-size:0.74rem;">Carregando votos…</div>';
          try {
            const { data: votes, error: vErr } = await _supaClient
              .from('question_difficulty_votes')
              .select('question_id, vote, current_diff')
              .limit(5000);
            if (!view.current()) return;
            if (vErr) throw vErr;

            const LABEL = { easy: 'Fácil', medium: 'Médio', hard: 'Difícil' };
            const agg = {}; // qid -> { easy, medium, hard, current }
            (votes || []).forEach(v => {
              const a = agg[v.question_id] || (agg[v.question_id] = { easy: 0, medium: 0, hard: 0, current: v.current_diff });
              if (a[v.vote] !== undefined) a[v.vote]++;
              if (v.current_diff) a.current = v.current_diff;
            });

            // Candidatas: ≥5 votos e a maioria diverge do _d atual
            const candidates = [];
            Object.keys(agg).forEach(qid => {
              const a = agg[qid];
              const total = a.easy + a.medium + a.hard;
              if (total < 5) return;
              const winner = ['easy', 'medium', 'hard'].reduce((m, k) => a[k] > a[m] ? k : m, 'easy');
              if (a.current && winner !== a.current) {
                candidates.push({ qid, total, winner, current: a.current, a });
              }
            });
            candidates.sort((x, y) => y.total - x.total);

            if (candidates.length === 0) {
              diffEl.innerHTML = '<div style="color:var(--txt-dim); font-size:0.74rem; text-align:center; padding:10px 0;">Nenhuma divergência relevante ainda (precisa de ≥5 votos por questão).</div>';
            } else {
              diffEl.innerHTML = candidates.map(c => `
                <div style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,215,0,0.15); border-radius:8px; padding:10px; font-size:0.74rem; line-height:1.4;">
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                    <span style="font-family:monospace; color:#c8d8f0;">Q#${escapeHtml(c.qid)}</span>
                    <span style="font-size:0.65rem; color:var(--txt-dim);">${c.total} votos</span>
                  </div>
                  <div style="font-size:0.74rem;">
                    Atual: <strong style="color:#94a3b8;">${escapeHtml(LABEL[c.current] || c.current)}</strong>
                    &nbsp;→&nbsp; Comunidade: <strong class="nq-text-gold">${LABEL[c.winner]}</strong>
                  </div>
                  <div style="font-size:0.64rem; color:var(--txt-dim); margin-top:4px;">Fácil ${c.a.easy} · Médio ${c.a.medium} · Difícil ${c.a.hard}</div>
                </div>
              `).join('');
            }
          } catch (err) {
            if (!view.current()) return;
            console.error('[NQ] Load difficulty votes error', err);
            diffEl.innerHTML = '<div style="color:#fb7185; font-size:0.74rem;">Erro ao carregar votos de dificuldade.</div>';
          }
        }

      } catch(e) {
        if (!view.current()) return;
        if (typeof _reportError === 'function') _reportError(e, { action: 'loadAnalyticsData' });
        rankingSummary.forEach(id => { find(id).textContent = '—'; });
        showLoadError([...rankingDetails, 'anRatingsList', 'anDifficultyList'], 'Erro ao carregar dados.');
      }
    }
    // ─────────────────────────────────────────────────────────────────────────
    async function adminLoadWhitelist() {
      const view = _captureAdminView('adminModal', true);
      if (!view) return;
      const list = view.modal.querySelector('#wlList');
      const retry = view.modal.querySelector('#wlRetry');
      if (!list || !retry) return;
      retry.hidden = document.activeElement !== retry;
      retry.setAttribute('aria-disabled', 'true');
      list.innerHTML = '<div class="whitelist-empty" role="status">Carregando...</div>';
      const controller = new AbortController();
      let timer, failed = false;
      try {
        if (!_supaClient) throw new Error('Cliente indisponível.');
        const query = _supaClient
          .from('access_whitelist')
          .select('email, added_at')
          .order('added_at', { ascending: false });
        const read = typeof query.abortSignal === 'function' ? query.abortSignal(controller.signal) : query;
        const deadline = new Promise((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            reject(new Error('Prazo da lista de acesso encerrado.'));
          }, 10000);
        });
        const { data, error } = await Promise.race([read, deadline]);
        if (!view.current()) return;
        if (error) throw error;
        if (!data || data.length === 0) {
          list.innerHTML = '<div class="whitelist-empty">Nenhum email na lista ainda.</div>';
          return;
        }
        list.innerHTML = '';
        data.forEach(r => {
          const item = document.createElement('div');
          item.className = 'whitelist-item';
          const span = document.createElement('span');
          span.textContent = r.email;
          const btn = document.createElement('button');
          btn.textContent = 'Remover';
          btn.addEventListener('click', () => adminRemoveWhitelist(r.email));
          item.appendChild(span);
          item.appendChild(btn);
          list.appendChild(item);
        });
      } catch(e) {
        if (!view.current()) return;
        failed = true;
        if (typeof _reportError === 'function') _reportError(e, { action: 'adminLoadWhitelist' });
        const error = document.createElement('div');
        error.className = 'whitelist-empty';
        error.setAttribute('role', 'status');
        error.textContent = controller.signal.aborted
          ? 'A lista demorou para carregar.' : 'Não foi possível carregar a lista agora.';
        list.replaceChildren(error);
      } finally {
        clearTimeout(timer);
        if (view.current()) {
          retry.removeAttribute('aria-disabled');
          if (!failed && document.activeElement === retry) list.focus({ preventScroll: true });
          retry.hidden = !failed;
        }
      }
    }
    async function adminAddWhitelist() {
      if (!isAdminUser()) return;
      const view = _captureAdminView('adminModal');
      if (!view) return;
      const input = view.modal.querySelector('#wlEmailInput');
      const email = input?.value.trim().toLowerCase();
      if (!email || !email.includes('@')) { _toast('Digite um email válido.', 'error'); return; }
      if (!_supaClient) return;
      if (!_supaClient) { _toast('Cliente Supabase não disponível.', 'error'); return; }
      try {
        const { error } = await _supaClient
          .from('access_whitelist')
          .upsert({ email, added_at: new Date().toISOString() });
        if (!view.current()) return;
        if (error) throw error;
        if (input?.value.trim().toLowerCase() === email) input.value = '';
        _toast('Email adicionado com sucesso!', 'ok');
        adminLoadWhitelist();
      } catch(e) {
        if (!view.current()) return;
        if (typeof _reportError === 'function') _reportError(e, { action: 'adminAddWhitelist' });
        _toast('Não foi possível adicionar o acesso. Tente novamente.', 'error');
      }
    }
    async function adminRemoveWhitelist(email) {
      if (!isAdminUser()) return;
      const view = _captureAdminView('adminModal');
      if (!view) return;
      if (!_supaClient) return;
      if (!confirm(`Remover acesso de ${email}?`)) return;
      if (!view.current()) return;
      try {
        const { error } = await _supaClient
          .from('access_whitelist')
          .delete()
          .eq('email', email);
        if (!view.current()) return;
        if (error) throw error;
        adminLoadWhitelist();
      } catch(e) {
        if (!view.current()) return;
        if (typeof _reportError === 'function') _reportError(e, { action: 'adminRemoveWhitelist' });
        _toast('Não foi possível remover o acesso. Tente novamente.', 'error');
      }
    }

    // ── Campanha de Push (notificações aos assinantes) ──────────────────────
    // Uma solicitação por identidade nesta aba, inclusive após reabrir o painel.
    const _pushCampaignPending = new Map();
    const _pushCampaignReceipts = new Map();
    function _showPushCampaignReceipt(view, receipt) {
      if (!receipt || !view?.current()) return;
      const status = view.modal.querySelector('#pushCampStatus');
      status.style.color = receipt.failed ? '#f87171' : receipt.warning ? '#fbbf24' : '#4ade80';
      status.textContent = receipt.message;
    }
    function _setPushCampaignBusy(view, busy) {
      if (!view?.current()) return;
      const button = view.modal.querySelector('#pushCampSend');
      button.setAttribute('aria-disabled', String(busy));
      button.setAttribute('aria-busy', String(busy));
      button.textContent = busy ? 'Enviando…' : '📣 Enviar campanha';
      if (busy) {
        const status = view.modal.querySelector('#pushCampStatus');
        status.style.color = 'var(--txt-dim)';
        status.textContent = 'Enviando…';
      }
    }
    function openPushCampaign() {
      if (!isAdminUser()) return;
      if (document.activeElement?.closest('.profile-popup.open') && typeof closeProfilePopup === 'function') {
        closeProfilePopup(true);
      } else document.querySelectorAll('.profile-popup.open').forEach(p => p.classList.remove('open'));
      document.getElementById('pushCampaignModal')?.remove();
      const modal = document.createElement('div');
      modal.id = 'pushCampaignModal';
      modal.className = 'nq-overlay';
      modal.style.cssText = 'background:rgba(0,0,0,0.88);z-index:9998;backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;';
      modal.innerHTML = `
        <div class="modal-panel" style="max-width:460px;width:100%;">
          <button class="modal-panel-x" data-action="closePushCampaign" aria-label="Fechar">&times;</button>
          <h2>📣 Campanha (Push)</h2>
          <p style="color:#8a9cc0;font-size:0.78rem;margin-bottom:4px;">Envia uma notificação push para <strong>todos os usuários que ativaram notificações</strong> (não é e-mail; alcança apenas quem deu permissão).</p>
          <div style="display:flex;flex-direction:column;gap:12px;margin-top:14px;">
            <label style="display:flex;flex-direction:column;gap:4px;font-size:0.72rem;color:#a0b8d0;font-weight:600;">
              Título
              <input id="pushCampTitle" type="text" maxlength="60" placeholder="Ex.: Nova questão no NefroQuest!" style="background:rgba(0,0,0,0.3);border:1px solid rgba(255,255,255,0.12);border-radius:8px;color:#fff;padding:9px 12px;font-size:0.85rem;outline:none;font-weight:400;">
            </label>
            <label style="display:flex;flex-direction:column;gap:4px;font-size:0.72rem;color:#a0b8d0;font-weight:600;">
              Mensagem
              <textarea id="pushCampBody" maxlength="160" rows="3" placeholder="Texto da notificação (até 160 caracteres)" style="background:rgba(0,0,0,0.3);border:1px solid rgba(255,255,255,0.12);border-radius:8px;color:#fff;padding:9px 12px;font-size:0.85rem;outline:none;resize:vertical;font-weight:400;"></textarea>
            </label>
            <label style="display:flex;flex-direction:column;gap:4px;font-size:0.72rem;color:#a0b8d0;font-weight:600;">
              Link ao tocar na notificação
              <input id="pushCampUrl" type="text" placeholder="/jogar/" value="/jogar/" style="background:rgba(0,0,0,0.3);border:1px solid rgba(255,255,255,0.12);border-radius:8px;color:#fff;padding:9px 12px;font-size:0.82rem;outline:none;font-weight:400;">
              <span style="font-size:0.66rem;color:var(--txt-dim);font-weight:400;">Para onde o app abre ao clicar. Deixe <code>/jogar/</code> para a tela inicial do jogo.</span>
            </label>
          </div>
          <div id="pushCampStatus" role="status" aria-atomic="true" style="font-size:0.76rem;color:var(--txt-dim);margin-top:12px;min-height:18px;"></div>
          <div class="modal-actions" style="margin-top:14px;display:flex;gap:10px;">
            <button id="pushCampSend" class="btn gold" style="flex:1;" data-action="_sendPushCampaign">📣 Enviar campanha</button>
            <button data-action="closePushCampaign" style="background:rgba(255,255,255,0.06);color:#c8d8f0;border:1px solid var(--blue-dark);">Fechar</button>
          </div>
        </div>`;
      document.body.appendChild(modal);
      _adminOpenings.set(modal, {});
      _adminDialogo(modal);
      const view = _captureAdminView('pushCampaignModal');
      const pending = _pushCampaignPending.get(authUser.id);
      if (pending) {
        pending.view = view;
        modal.querySelector('#pushCampTitle').value = pending.title;
        modal.querySelector('#pushCampBody').value = pending.body;
        modal.querySelector('#pushCampUrl').value = pending.url;
        _setPushCampaignBusy(view, true);
      } else _showPushCampaignReceipt(view, _pushCampaignReceipts.get(authUser.id));
      if (view?.current()) modal.querySelector('#pushCampTitle')?.focus();
    }
    function closePushCampaign() { document.getElementById('pushCampaignModal')?.remove(); }

    function _campaignCountsValid(data, partial) {
      const { sent, failed, stale_removed: stale } = data ?? {};
      if (![sent, failed].every(n => Number.isSafeInteger(n) && n >= 0)) return false;
      // O servidor anterior omitia stale_removed na resposta de lista vazia.
      if (!partial && stale === undefined) return true;
      return Number.isSafeInteger(stale) && stale >= 0 && stale <= failed;
    }
    function _campaignTotals({ sent, failed, stale_removed: stale }) {
      const confirmed = sent === 1 ? '1 envio confirmado' : `${sent} envios confirmados`;
      if (!failed) return sent ? confirmed : 'Nenhum envio confirmado';
      const failures = failed === 1 ? '1 falha' : `${failed} falhas`;
      const totals = sent ? `${confirmed} e ${failures}` : `Nenhum envio confirmado. ${failures}`;
      if (!stale) return totals;
      const removed = stale === 1 ? '1 inscrição expirada removida' : `${stale} inscrições expiradas removidas`;
      return `${totals}, incluindo ${removed}`;
    }
    async function _campaignFailureMessage(error) {
      const fallback = 'Não foi possível confirmar o envio. Verifique o resultado antes de tentar novamente.';
      // O SDK guarda o recibo parcial no Response do erro HTTP. Ignorar
      // texto, endpoints e detalhes internos, mesmo ao reabrir a campanha.
      const response = error?.context;
      if (!(response instanceof Response) || response.status !== 500) return fallback;
      let data;
      try { data = await response.clone().json(); }
      catch { return fallback; }
      if (!['subscription_read_failed', 'unexpected_subscription_page'].includes(data?.error) ||
          !_campaignCountsValid(data, true)) return fallback;
      return `Campanha interrompida. ${_campaignTotals(data)}. Confira o resultado antes de reenviar para evitar duplicatas.`;
    }
    async function _sendPushCampaign() {
      if (!isAdminUser()) return;
      const view = _captureAdminView('pushCampaignModal');
      if (!view || _pushCampaignPending.has(authUser.id)) return;
      const title = (view.modal.querySelector('#pushCampTitle')?.value || '').trim();
      const body  = (view.modal.querySelector('#pushCampBody')?.value || '').trim();
      const url   = (view.modal.querySelector('#pushCampUrl')?.value || '').trim() || '/jogar/';
      const statusEl = view.modal.querySelector('#pushCampStatus');
      if (!title || !body) {
        if (statusEl) { statusEl.style.color = '#fbbf24'; statusEl.textContent = 'Preencha título e mensagem.'; }
        return;
      }
      const pending = { owner: authUser.id, title, body, url, view };
      _pushCampaignPending.set(pending.owner, pending);
      _pushCampaignReceipts.delete(pending.owner);
      _setPushCampaignBusy(view, true);
      try {
        if (typeof _supaClient === 'undefined' || !_supaClient) throw new Error('Sessão indisponível.');
        // functions.invoke já inclui o token do admin logado no Authorization.
        const { data, error } = await _supaClient.functions.invoke('send-push', { body: { title, body, url } });
        if (error) throw error;
        if (data?.error || !_campaignCountsValid(data, false)) throw new Error('Recibo inválido');
        const { sent, failed } = data;
        const complete = sent > 0 && failed === 0;
        const receipt = {
          failed: !sent && failed > 0,
          warning: !complete,
          message: complete ? `✅ Enviado para ${sent} ${sent === 1 ? 'dispositivo' : 'dispositivos'}.`
            : failed ? `${_campaignTotals(data)}.` : 'Nenhuma inscrição para receber a campanha.',
        };
        _pushCampaignReceipts.set(pending.owner, receipt);
        _showPushCampaignReceipt(pending.view, receipt);
        if (complete && pending.view.current() && typeof playSound === 'function') playSound('chest');
      } catch (e) {
        const receipt = { failed: true, message: await _campaignFailureMessage(e) };
        _pushCampaignReceipts.set(pending.owner, receipt);
        _showPushCampaignReceipt(pending.view, receipt);
      } finally {
        _pushCampaignPending.delete(pending.owner);
        _setPushCampaignBusy(pending.view, false);
      }
    }
    window.openPushCampaign       = openPushCampaign;
    window.closePushCampaign      = closePushCampaign;
    window._sendPushCampaign      = _sendPushCampaign;

    window.adminAddWhitelist      = adminAddWhitelist;
    window.openAdminPanel         = openAdminPanel;
    window.adminJumpToBoss        = adminJumpToBoss;
    window.loadAnalyticsData      = loadAnalyticsData;
