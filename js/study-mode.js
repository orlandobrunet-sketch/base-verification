// NefroQuest — Study Mode (topic selector, trails, spaced-repetition UI)
// Loaded before game.js. All functions become global.

    let _weakPointPlan = null;
    function closeWeakPointPlan(restoreFocus = true) {
      const plan = _weakPointPlan;
      if (!plan) return;
      _weakPointPlan = null;
      if (restoreFocus) plan.dialog.close();
      plan.dialog.remove();
      if (restoreFocus && plan.origin?.isConnected && plan.origin.getClientRects().length && !plan.origin.closest('[inert]')) plan.origin.focus({preventScroll:true});
    }
    function showWeakPointPlan(axes, stats, start) {
      if (_weakPointPlan) { _weakPointPlan.dialog.querySelector('[data-weak-start]').focus(); return; }
      const binding = _studyCaptureBinding(), origin = document.activeElement;
      const dialog = document.createElement('dialog');
      dialog.id = 'nqWeakPointPlan'; dialog.className = 'nq-weak-plan'; dialog.dataset.nqUi = 'lumen';
      dialog.setAttribute('aria-labelledby','nqWeakPlanTitle'); dialog.setAttribute('aria-describedby','nqWeakPlanDescription');
      dialog.innerHTML = `<header><div><h2 id="nqWeakPlanTitle">Ponto Fraco</h2></div><button type="button" data-weak-close aria-label="Fechar plano de estudo">×</button></header>
        <div class="nq-weak-plan-reading" role="region" aria-label="Plano de estudo" tabindex="0"><p id="nqWeakPlanDescription">Nenhum tema com pelo menos 5 respostas está abaixo de 50% de acerto.</p><h3></h3><ul></ul><p class="nq-weak-plan-count"></p></div>
        <footer><button type="button" data-weak-cancel>Voltar</button><button type="button" data-weak-start>Começar estudo</button></footer>`;
      dialog.querySelector('h3').textContent = axes.length === 1 ? 'Treine o tema com menor acerto' : `Treine os ${axes.length} temas com menor acerto`;
      for (const axis of axes) {
        const data = stats.byCategory[axis.cat], row = document.createElement('li'), name = document.createElement('strong'), detail = document.createElement('span');
        name.textContent = axis.label;
        detail.textContent = `${Math.round(data.correct/data.total*100)}% de acerto · ${data.total} ${data.total === 1 ? 'resposta' : 'respostas'}`;
        row.append(name,detail); dialog.querySelector('ul').append(row);
      }
      const cats = new Set(axes.map(axis=>axis.cat)), count = topics.filter(q=>cats.has(q.cat)).length;
      dialog.querySelector('.nq-weak-plan-count').textContent = `${count} ${count === 1 ? 'questão desse tema' : 'questões desses temas'}, em ordem aleatória. Você pode pausar e retomar o estudo.`;
      dialog.addEventListener('keydown',event=>{
        event.stopPropagation();
        if (event.key !== 'Tab') return;
        const controls = [...dialog.querySelectorAll('button:not([disabled]),[tabindex="0"]')].filter(node=>node.getClientRects().length);
        const first = controls[0], last = controls[controls.length-1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      });
      dialog.addEventListener('cancel',event=>{event.preventDefault();closeWeakPointPlan();});
      dialog.addEventListener('close',()=>{if(_weakPointPlan?.dialog===dialog)closeWeakPointPlan();});
      dialog.querySelectorAll('[data-weak-close],[data-weak-cancel]').forEach(button=>button.addEventListener('click',()=>closeWeakPointPlan()));
      dialog.querySelector('[data-weak-start]').addEventListener('click',event=>{
        if (_weakPointPlan?.dialog !== dialog) return;
        event.currentTarget.disabled = true;
        const current = _studyBindingCurrent(binding);
        closeWeakPointPlan(current);
        if (current) start();
      });
      _weakPointPlan = {dialog,origin}; document.body.append(dialog); dialog.showModal();
      dialog.querySelector('[data-weak-start]').focus({preventScroll:true});
    }

    let _studyProgressBinding = null;
    function _studyCaptureBinding() { return window.NQPilot?.captureBinding() || null; }
    function _studyBindingCurrent(binding = _studyProgressBinding) {
      return !window.NQPilot || window.NQPilot.matchesBinding(binding);
    }
    function _studyProgressStorage() {
      if (typeof window.nqProgressStorage === 'function') return window.nqProgressStorage(_studyProgressBinding || undefined);
      if (window.NQPilot?.active) throw new Error('Armazenamento do piloto indisponível.');
      return localStorage;
    }

    function getSRDueCount() {
      const selectedCats = new Set();
      NEFRO_AXES.forEach(ax => { if (_studySelectedAxes.has(ax.id)) selectedCats.add(ax.cat); });
      return getSRScheduledDueQuestions(topics.filter(q => selectedCats.has(q.cat))).length;
    }
    /* Revisão a partir da Central, sem passar pelo seletor de eixos.
     *
     * `_studySelectedAxes` nasce vazio e só é preenchido quando o seletor abre.
     * Um botão de revisar na Central que chamasse startSRStudyMode() direto
     * cairia no aviso "Selecione pelo menos um eixo" — pedindo uma escolha que
     * a pessoa não fez porque nem viu a tela onde ela existe.
     *
     * Revisão vencida não é recorte temático: é o que a memória pede hoje,
     * venha de onde vier. Aqui todos os eixos entram e a sessão começa. */
    function startSRReviewAll() {
      _studySelectedAxes.clear();
      NEFRO_AXES.forEach(ax => _studySelectedAxes.add(ax.id));
      startSRStudyMode();
    }

    function startSRStudyMode() {
      if (_studySelectedAxes.size === 0) { _toast('Selecione pelo menos um eixo!', 'warning'); return; }
      const selectedCats = new Set();
      NEFRO_AXES.forEach(ax => { if (_studySelectedAxes.has(ax.id)) selectedCats.add(ax.cat); });
      const due = getSRScheduledDueQuestions(topics.filter(q => selectedCats.has(q.cat)));
      if (due.length === 0) {
        _toast('Sem revisões pendentes hoje. Volte amanhã ou use o Estudo Livre.', 'info', 4000);
        return;
      }
      _requestStudyStart({questions: shuffle(due), label: 'revisão agendada', title: 'Revisão agendada'});
    }

    const NEFRO_AXES = [
      { id: 'drc',                  icon: '🪴', label: 'DRC',                      cat: 'drc' },
      { id: 'lra',                  icon: '⚠️', label: 'Lesão Renal Aguda',       cat: 'lra' },
      { id: 'glomerular',           icon: '🔬', label: 'Glomerulopatias',           cat: 'glomerular' },
      { id: 'eletrólitos',          icon: '⚡', label: 'Distúrbios Eletrolíticos',  cat: 'eletrólitos' },
      { id: 'acido_base',           icon: '🧪', label: 'Ácido-Base',               cat: 'acido_base' },
      { id: 'dialise',              icon: '💉', label: 'Diálise',                   cat: 'dialise' },
      { id: 'transplante',          icon: '🫀', label: 'Transplante Renal',         cat: 'transplante' },
      { id: 'hipertensao',          icon: '❤️', label: 'Hipertensão',               cat: 'hipertensao' },
      { id: 'nefropatia_diabetica', icon: '🩸', label: 'Nefropatia Diabética',      cat: 'nefropatia_diabetica' },
      { id: 'infeccao',             icon: '🦠', label: 'Infecção Renal',            cat: 'infeccao' },
      { id: 'litíase',              icon: '💎', label: 'Litíase Renal',             cat: 'litíase' },
      { id: 'farmacologia',         icon: '💊', label: 'Farmacologia',              cat: 'farmacologia' },
      { id: 'genetica',             icon: '🧬', label: 'Genética Renal',            cat: 'genetica' },
      { id: 'uti',                  icon: '🏥', label: 'UTI / Crítico',             cat: 'uti' },
      { id: 'oncologia_renal',      icon: '🎗️', label: 'Oncologia Renal',           cat: 'oncologia_renal' },
      { id: 'nefrologia_geral',     icon: '📚', label: 'Nefrologia Geral',          cat: 'nefrologia_geral' },
    ];

    // Eixos por DOMÍNIO CLÍNICO, não por agrupamento residual de categorias.
    //
    // O recorte anterior produzia três leituras clinicamente falsas: sódio e
    // potássio — as decisões mais tempo-críticas da especialidade — rotulados
    // como "Pesquisa"; LRA, que é uma doença, classificada como "terapia de
    // suporte" ao lado da máquina; e um eixo chamado "Diagnóstico" que media
    // litíase e oncologia, apoiado numa categoria `diagnostico` que não existe
    // no banco (0 questões).
    //
    // Glomerulopatia saiu de junto de transplante: as duas compartilham
    // imunossupressor, não competência — Banff, DSA, fase de CMV e nível de
    // calcineurínico não têm análogo glomerular. E glomerular é a maior
    // categoria do banco (142), não apêndice de um eixo de 44.
    //
    // A soma cobre as 16 categorias reais, sem sobra nem duplicata.
    const CORE_SKILLS = [
      {
        id: 'glomerulopatias',
        label: 'Glomerulopatias',
        categories: ['glomerular'],
        desc: 'Síndromes glomerulares, classificação histológica, imunofluorescência e terapia imunossupressora dirigida.'
      },
      {
        id: 'hidroeletrolitico_acidobase',
        label: 'Hidroeletrolítico e ácido-base',
        categories: ['eletrólitos', 'acido_base'],
        desc: 'Distúrbios do sódio, potássio, cálcio e magnésio; acidoses, alcaloses e interpretação de gasometria.'
      },
      {
        id: 'drc_nefroprotecao',
        label: 'DRC, nefroproteção e HAS',
        categories: ['drc', 'hipertensao', 'nefropatia_diabetica'],
        desc: 'Estadiamento e progressão da doença renal crônica, controle pressórico e terapia de nefroproteção.'
      },
      {
        id: 'nefrologia_geral_diagnostico',
        label: 'Nefrologia geral e diagnóstico',
        categories: ['nefrologia_geral', 'genetica', 'litíase', 'oncologia_renal', 'farmacologia', 'infeccao'],
        desc: 'Propedêutica e biópsia, doenças genéticas e císticas, litíase, oncologia renal, infecção e farmacologia renal.'
      },
      {
        id: 'lra_critico',
        label: 'LRA e paciente crítico',
        categories: ['lra', 'uti'],
        desc: 'Causas e diagnóstico da lesão renal aguda, nefrotoxicidade e manejo renal no paciente crítico.'
      },
      {
        id: 'dialise',
        label: 'Diálise',
        categories: ['dialise'],
        desc: 'Hemodiálise, hemodiafiltração, diálise peritoneal, acesso vascular, adequação e complicações.'
      },
      {
        id: 'transplante',
        label: 'Transplante renal',
        categories: ['transplante'],
        desc: 'Seleção e indução, imunossupressão de manutenção, rejeição, infecções oportunistas e função do enxerto.'
      }
    ];
    window.CORE_SKILLS = CORE_SKILLS;

    function getCoreSkillsStats(detailedStats) {
      // Contar totais do banco
      const totalBankByCat = {};
      if (typeof questionBank !== 'undefined' && Array.isArray(questionBank)) {
        questionBank.forEach(q => {
          const cat = q.c || 'geral';
          totalBankByCat[cat] = (totalBankByCat[cat] || 0) + 1;
        });
      } else {
        // Fallback estático se o banco não estiver carregado (baseado nos 1003 atuais)
        const staticTotals = {
          dialise: 96, hipertensao: 30, nefropatia_diabetica: 46, acido_base: 54,
          drc: 135, glomerular: 209, transplante: 66, 'eletrólitos': 118,
          genetica: 44, lra: 61, oncologia_renal: 8, nefrologia_geral: 37,
          'litíase': 24, farmacologia: 37, infeccao: 21, uti: 17
        };
        Object.assign(totalBankByCat, staticTotals);
      }

      return CORE_SKILLS.map(skill => {
        let correct = 0;
        let wrong = 0;
        let totalAnswered = 0;
        let totalBank = 0;

        skill.categories.forEach(cat => {
          const d = (detailedStats.byCategory || {})[cat] || { correct: 0, wrong: 0 };
          correct += d.correct || 0;
          wrong += d.wrong || 0;
          totalBank += totalBankByCat[cat] || 0;
        });

        totalAnswered = correct + wrong;
        
        // A acurácia das questões respondidas (para os cards de detalhe)
        const accuracy = totalAnswered > 0 ? (correct / totalAnswered * 100) : null;
        
        // A taxa de domínio / progresso sobre o total do jogo (para o gráfico de radar)
        const mastery = totalBank > 0 ? (correct / totalBank * 100) : 0;

        const subcategories = skill.categories.map(cat => {
          const d = (detailedStats.byCategory || {})[cat] || { correct: 0, wrong: 0 };
          const totAnswered = d.correct + d.wrong;
          const totBank = totalBankByCat[cat] || 0;
          const label = NEFRO_AXES.find(a => a.cat === cat)?.label || cat;
          return {
            cat,
            label: label.replace(' & KDIGO', ''),
            correct: d.correct,
            totalAnswered: totAnswered,
            totalBank: totBank,
            accuracy: totAnswered > 0 ? (d.correct / totAnswered * 100) : null,
            mastery: totBank > 0 ? (d.correct / totBank * 100) : 0
          };
        });

        return {
          id: skill.id,
          label: skill.label,
          desc: skill.desc,
          correct,
          wrong,
          totalAnswered,
          totalBank,
          accuracy,
          mastery,
          categories: skill.categories,
          subcategories
        };
      });
    }
    window.getCoreSkillsStats = getCoreSkillsStats;

    function drawRadarChart(container, coreStats) {
      if (!container) return;
      
      function _colorFor(pct) {
        if (pct == null) return 'var(--txt-dim)';
        return pct >= 70 ? '#34d399' : pct >= 50 ? '#fbbf24' : '#fb7185';
      }

      container.innerHTML = '';
      container.className = 'nq-radar-container-wrap';
      container.style.cssText = 'position:relative; width:320px; height:320px; margin:0 auto; display:flex; justify-content:center; align-items:center;';


      // Injetar estilos do Tooltip se não existirem
      if (!document.getElementById('nqRadarTooltipStyles')) {
        const s = document.createElement('style');
        s.id = 'nqRadarTooltipStyles';
        s.textContent = `
          .nq-radar-tooltip {
            position: absolute;
            z-index: 100005;
            background: rgba(10, 15, 30, 0.98);
            border: 1px solid rgba(168, 85, 247, 0.45);
            border-radius: 8px;
            padding: 10px 12px;
            font-size: 0.75rem;
            color: #cbd5e1;
            max-width: 260px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.6);
            pointer-events: none;
            opacity: 0;
            transition: opacity 0.15s ease;
            line-height: 1.4;
          }
          .nq-radar-tooltip.visible {
            opacity: 1;
          }
          .nq-radar-label {
            position: absolute;
            font-size: 0.72rem;
            font-family: 'Cinzel', serif;
            font-weight: bold;
            color: var(--gold);
            white-space: nowrap;
            cursor: help;
            transition: color 0.15s, text-shadow 0.15s;
            text-shadow: 0 1px 2px rgba(0,0,0,0.7);
          }
          .nq-radar-label:hover {
            color: #fff;
            text-shadow: 0 0 8px rgba(255,215,0,0.8);
          }
        `;
        document.head.appendChild(s);
      }

      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 320;
      canvas.style.maxWidth = '320px';
      canvas.style.width = '100%';
      canvas.style.display = 'block';
      container.appendChild(canvas);

      const ctx = canvas.getContext('2d');
      const cx = 160, cy = 160;
      const r = 108; // raio calculado para caber perfeitamente no container de 320px com margem
      const n = coreStats.length;

      ctx.clearRect(0, 0, 320, 320);

      // Anéis concêntricos (25%, 50%, 75%, 100%)
      [0.25, 0.5, 0.75, 1].forEach(pct => {
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 - Math.PI / 2;
          const x = cx + r * pct * Math.cos(a), y = cy + r * pct * Math.sin(a);
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = pct === 1 ? 'rgba(139,92,246,0.35)' : 'rgba(139,92,246,0.12)';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      // Linhas dos eixos (spokes)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
        ctx.strokeStyle = 'rgba(139,92,246,0.18)';
        ctx.stroke();
      }

      // Polígono dos dados
      ctx.beginPath();
      coreStats.forEach((skill, i) => {
        const pct = skill.mastery / 100;
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        const x = cx + r * pct * Math.cos(a), y = cy + r * pct * Math.sin(a);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(168,85,247,0.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(168,85,247,0.85)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Nós de dados (dots)
      coreStats.forEach((skill, i) => {
        const pct = skill.mastery / 100;
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        const dx = cx + r * pct * Math.cos(a), dy = cy + r * pct * Math.sin(a);
        ctx.beginPath();
        ctx.arc(dx, dy, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#a855f7';
        ctx.strokeStyle = '#080d1a';
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
      });

      // Criar rótulos HTML radialmente
      coreStats.forEach((skill, i) => {
        const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        
        const labelR = r + 16;
        const x = cx + labelR * cos;
        const y = cy + labelR * sin;
        
        let translate = 'translate(-50%, -50%)';
        let textAlign = 'center';
        
        if (cos > 0.4) {
          translate = 'translate(0, -50%)';
          textAlign = 'left';
        } else if (cos < -0.4) {
          translate = 'translate(-100%, -50%)';
          textAlign = 'right';
        } else if (sin < -0.8) {
          translate = 'translate(-50%, -100%)';
          textAlign = 'center';
        } else if (sin > 0.8) {
          translate = 'translate(-50%, 0)';
          textAlign = 'center';
        }

        const labelDiv = document.createElement('div');
        labelDiv.className = 'nq-radar-label';
        labelDiv.style.cssText = `position:absolute;left:${x}px;top:${y}px;transform:${translate};text-align:${textAlign};`;
        
        const masteryStr = `${skill.mastery.toFixed(0)}%`;
        labelDiv.textContent = `${skill.label} (${masteryStr})`;
        
        const tooltipHtml = `
          <div style="font-weight:bold;color:var(--gold);margin-bottom:4px;font-family:'Cinzel',serif;">${skill.label}</div>
          <div style="font-size:0.68rem;color:var(--txt-dim);margin-bottom:8px;line-height:1.35;">${skill.desc}</div>
          <div style="font-size:0.72rem;color:#fff;margin-bottom:6px;border-bottom:1px solid rgba(255,255,255,0.08);padding-bottom:6px;line-height:1.4;">
            Domínio: <strong class="nq-text-gold">${skill.mastery.toFixed(0)}%</strong> (${skill.correct}/${skill.totalBank} q.)<br>
            Acurácia: <strong style="color:${_colorFor(skill.accuracy)};">${skill.totalAnswered > 0 ? skill.accuracy.toFixed(0) + '%' : '—'}</strong> (${skill.correct}/${skill.totalAnswered} resp.)
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;min-width:200px;">
            ${skill.subcategories.map(sub => {
              const subPctStr = sub.totalAnswered > 0 ? `${sub.accuracy.toFixed(0)}%` : '—';
              const subCountStr = `(${sub.correct}/${sub.totalBank})`;
              const subColor = sub.totalAnswered > 0 ? _colorFor(sub.accuracy) : 'var(--txt-dim)';
              return `
                <div style="display:flex;justify-content:space-between;gap:12px;font-size:0.72rem;line-height:1.3;">
                  <span style="color:#e2e8f0;">• ${sub.label}</span>
                  <span style="color:#fff;font-weight:bold;">${sub.mastery.toFixed(0)}% <small style="color:var(--txt-dim);font-weight:normal;">${subCountStr}</small> &nbsp;<span style="color:${subColor};font-weight:bold;">${subPctStr}</span></span>
                </div>
              `;
            }).join('')}
          </div>
        `;
        labelDiv.dataset.tooltip = tooltipHtml;
        container.appendChild(labelDiv);
      });

      // Ligar eventos do Tooltip
      container.querySelectorAll('.nq-radar-label').forEach(label => {
        label.addEventListener('mouseenter', (e) => {
          const tooltipHtml = label.dataset.tooltip;
          let tooltip = document.getElementById('nqRadarTooltip');
          if (!tooltip) {
            tooltip = document.createElement('div');
            tooltip.id = 'nqRadarTooltip';
            tooltip.className = 'nq-radar-tooltip';
            document.body.appendChild(tooltip);
          }
          tooltip.innerHTML = tooltipHtml;
          tooltip.classList.add('visible');
        });
        
        label.addEventListener('mousemove', (e) => {
          const tooltip = document.getElementById('nqRadarTooltip');
          if (tooltip) {
            tooltip.style.left = (e.pageX + 15) + 'px';
            tooltip.style.top = (e.pageY + 15) + 'px';
          }
        });
        
        label.addEventListener('mouseleave', () => {
          const tooltip = document.getElementById('nqRadarTooltip');
          if (tooltip) {
            tooltip.classList.remove('visible');
          }
        });
      });

      const obs = new MutationObserver(() => {
        if (!document.contains(container)) {
          const tooltip = document.getElementById('nqRadarTooltip');
          if (tooltip) tooltip.remove();
          obs.disconnect();
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
    window.drawRadarChart = drawRadarChart;

    function getAxisStats(stats) {
      return NEFRO_AXES.map(axis => {
        const d = (stats.byCategory || {})[axis.cat] || { correct: 0, wrong: 0, total: 0 };
        const { correct, wrong, total } = d;
        const accuracy = total > 0 ? ((correct / total) * 100) : null;
        return { ...axis, correct, wrong, total, accuracy };
      }).filter(a => a.total > 0)
        .sort((a, b) => (a.accuracy ?? 100) - (b.accuracy ?? 100)); // piores primeiro
    }

    // ── Notificações de estudo ──────────────────────────────────────────────
    const STUDY_REMINDER_KEY = 'nq_notif_enabled';
    const STUDY_REMINDER_TAG = 'nq-study-reminder';
    let _reminderRevision = 0;

    function studyRemindersEnabled() {
      try {
        return window.Notification?.permission === 'granted' && localStorage.getItem(STUDY_REMINDER_KEY) === '1';
      } catch { return false; }
    }
    function _renderStudyReminders() {
      const on = studyRemindersEnabled();
      if (!on) document.getElementById('studyReminderBanner')?.remove();
      document.querySelectorAll('[data-action="toggleStudyReminders"]').forEach(button => {
        button.setAttribute('aria-pressed', String(on));
        const label = button.querySelector('.nql-reminder-state');
        if (label) label.textContent = on ? 'Ativos' : 'Desativados';
      });
    }
    async function syncStudyReminderSchedule(reg) {
      try {
        if (!('serviceWorker' in navigator)) return true;
        reg ??= await navigator.serviceWorker.ready;
        const sync = reg.periodicSync;
        if (!sync) return true;
        // O worker não lê localStorage. Somente uma autorização explícita permite
        // exibir a tarefa, inclusive quando o navegador demora a cancelá-la.
        const key = '/__nq_preferences__/study-reminder';
        const preferences = await window.caches?.open('nq-preferences').catch(() => null);
        let enabled;
        do {
          enabled = studyRemindersEnabled();
          if (enabled) {
            if (!preferences) return false;
            await preferences.put(key, new Response('1'));
            if (studyRemindersEnabled()) await sync.register(STUDY_REMINDER_TAG, { minInterval: 20 * 60 * 60 * 1000 });
          } else {
            const results = await Promise.allSettled([preferences?.delete(key), sync.unregister(STUDY_REMINDER_TAG)]);
            if (!studyRemindersEnabled() && (!preferences || results.some(r => r.status === 'rejected'))) return false;
          }
          // A última escolha prevalece mesmo se a operação anterior terminar depois.
        } while (enabled !== studyRemindersEnabled());
        return true;
      } catch { return false; }
    }
    document.addEventListener('DOMContentLoaded', _renderStudyReminders);
    document.addEventListener('nq:header-open', event => {
      if (event.detail?.kind === 'profile') _renderStudyReminders();
    });
    window.addEventListener('storage', event => {
      if (event.key !== STUDY_REMINDER_KEY && event.key !== null) return;
      ++_reminderRevision;
      _renderStudyReminders();
    });
    async function enableStudyReminders() {
      if (!('Notification' in window)) {
        _toast('Seu navegador não suporta notificações.', 'error'); return;
      }
      const revision = ++_reminderRevision;
      const owner = window.authUser?.id;
      try {
        const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
        if (revision !== _reminderRevision || window.authUser?.id !== owner) return;
        if (perm !== 'granted') {
          _toast('Permissão negada. Ative nas configurações do navegador.', 'warning'); return;
        }
        localStorage.setItem(STUDY_REMINDER_KEY, '1');
        _renderStudyReminders();
        // Com conta, os lembretes também inscrevem o aparelho nos avisos do NefroQuest.
        const [, pushOk] = await Promise.all([syncStudyReminderSchedule(), window.subscribePush?.()]);
        if (revision !== _reminderRevision || !studyRemindersEnabled()) return;
        _toast(pushOk ? 'Lembretes e avisos do NefroQuest ativados!' : 'Lembretes de estudo ativados!', 'success');
      } catch { _toast('Não foi possível ativar lembretes. Tente novamente.', 'error'); }
    }
    async function disableStudyReminders() {
      const revision = ++_reminderRevision;
      localStorage.removeItem(STUDY_REMINDER_KEY);
      _renderStudyReminders();
      const [scheduled, cancelled] = await Promise.all([syncStudyReminderSchedule(), window.unsubscribePush?.()]);
      if (revision !== _reminderRevision) return;
      if (!scheduled || cancelled === false) _toast('Lembretes desligados no jogo. Vamos tentar cancelar os avisos do navegador ao reabrir.', 'warning');
      else _toast('Lembretes desativados.', 'info');
    }
    function toggleStudyReminders() {
      return studyRemindersEnabled() ? disableStudyReminders() : enableStudyReminders();
    }
    function _checkStudyReminder() {
      if (!studyRemindersEnabled() || document.getElementById('studyReminderBanner')) return;
      const lastStudy = parseInt(_studyProgressStorage().getItem('nq_last_study') || '0');
      const yesterday = Date.now() - 24 * 60 * 60 * 1000;
      if (lastStudy < yesterday) {
        const banner = document.createElement('div');
        banner.id = 'studyReminderBanner';
        banner.style.cssText = 'position:fixed;bottom:calc(80px + env(safe-area-inset-bottom, 0px));left:50%;transform:translateX(-50%);background:rgba(139,92,246,0.95);color:#fff;padding:12px 20px;border-radius:12px;z-index:9999;font-size:0.85rem;text-align:center;box-shadow:0 4px 20px rgba(0,0,0,0.4);max-width:320px;width:90%;';
        banner.innerHTML = '📚 Você não estudou hoje ainda!<br><button data-close-closest="#studyReminderBanner" data-action="showTopicSelector" style="margin-top:8px;background:#fff;color:#7c3aed;border:none;padding:6px 16px;border-radius:8px;font-weight:bold;cursor:pointer;">Estudar agora</button> <button data-close-closest="#studyReminderBanner" style="margin-top:8px;background:transparent;color:#e9d5ff;border:1px solid rgba(255,255,255,0.3);padding:6px 12px;border-radius:8px;cursor:pointer;">Depois</button>';
        document.body.appendChild(banner);
        setTimeout(() => banner.remove(), 15000);
      }
    }

    function showStatsModal() {
      document.querySelectorAll('.stats-popup').forEach(el => el.remove());

      const stats = getDetailedStats();
      const avgTime = stats.timeStats.questionCount > 0 
        ? Math.round(stats.timeStats.totalTime / stats.timeStats.questionCount) 
        : 0;
      const accuracy = stats.totalQuestions > 0 
        ? Math.round((stats.totalCorrect / stats.totalQuestions) * 100) 
        : 0;

      const axisStats = getAxisStats(stats);

      // Todos os tópicos praticados, ordenados por pior desempenho
      const allTopicData = Object.entries(stats.byTopic)
        .map(([topic, data]) => ({
          topic,
          accuracy: data.total > 0 ? ((data.correct / data.total) * 100) : null,
          total: data.total,
          correct: data.correct,
          wrong: data.wrong
        }))
        .filter(t => t.total > 0)
        .sort((a, b) => (a.accuracy ?? 100) - (b.accuracy ?? 100));
      
      const modal = document.createElement('div');
      modal.className = 'modal show stats-popup';
      modal.innerHTML = `
        <div class="modal-content" style="max-width:600px;max-height:88vh;overflow-y:auto;text-align:center;background:linear-gradient(180deg,#12192e,#0b1428);border:2px solid var(--blue-dark);border-radius:14px;padding:24px;box-shadow:0 0 40px rgba(59,130,246,0.3);">
          <h2 style="color:var(--gold);margin-bottom:16px;font-family:'Cinzel',serif;">📊 ESTATÍSTICAS</h2>
          
          <!-- Resumo geral -->
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:20px;">
            <div style="background:rgba(52,211,153,0.12);border:1px solid rgba(52,211,153,0.35);border-radius:10px;padding:12px 6px;">
              <div style="font-size:1.5rem;color:#34d399;font-weight:bold;">${stats.totalQuestions}</div>
              <div style="font-size:0.75rem;color:var(--txt-dim);text-transform:uppercase;letter-spacing:0.5px;">Questões</div>
            </div>
            <div style="background:rgba(52,211,153,0.12);border:1px solid rgba(52,211,153,0.35);border-radius:10px;padding:12px 6px;">
              <div style="font-size:1.5rem;color:#34d399;font-weight:bold;">${accuracy}%</div>
              <div style="font-size:0.75rem;color:var(--txt-dim);text-transform:uppercase;letter-spacing:0.5px;">Acerto</div>
            </div>
            <div style="background:rgba(59,130,246,0.12);border:1px solid rgba(59,130,246,0.35);border-radius:10px;padding:12px 6px;">
              <div style="font-size:1.5rem;color:var(--blue);font-weight:bold;">${avgTime}s</div>
              <div style="font-size:0.75rem;color:var(--txt-dim);text-transform:uppercase;letter-spacing:0.5px;">T. Médio</div>
            </div>
            <div style="background:rgba(251,113,133,0.12);border:1px solid rgba(251,113,133,0.35);border-radius:10px;padding:12px 6px;">
              <div style="font-size:1.5rem;color:#fb7185;font-weight:bold;">${stats.totalWrong}</div>
              <div style="font-size:0.75rem;color:var(--txt-dim);text-transform:uppercase;letter-spacing:0.5px;">Erros</div>
            </div>
          </div>

          <!-- Radar Chart -->
          <div style="text-align:center;margin-bottom:20px;display:flex;flex-direction:column;align-items:center;">
            <h3 class="nq-section-heading">RADAR DE DESEMPENHO</h3>
            <div id="nqRadarChartContainer"></div>
          </div>
          <!-- Desempenho por Eixo -->
          <div style="text-align:left;margin-bottom:16px;">
            <h3 class="nq-section-heading">DESEMPENHO POR EIXO</h3>
            ${axisStats.length > 0 ? `
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${axisStats.map(a => {
                const pct = a.accuracy !== null ? a.accuracy.toFixed(0) : 0;
                const color = a.accuracy >= 70 ? '#34d399' : a.accuracy >= 50 ? '#fbbf24' : '#fb7185';
                const bgColor = a.accuracy >= 70 ? 'rgba(52,211,153,0.08)' : a.accuracy >= 50 ? 'rgba(251,191,36,0.08)' : 'rgba(251,113,133,0.08)';
                const borderColor = a.accuracy >= 70 ? 'rgba(52,211,153,0.3)' : a.accuracy >= 50 ? 'rgba(251,191,36,0.3)' : 'rgba(251,113,133,0.3)';
                return `
                  <div style="background:${bgColor};border:1px solid ${borderColor};border-radius:8px;padding:10px 12px;">
                    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:5px;">
                      <div style="display:flex;align-items:center;gap:8px;">
                        <span style="font-size:1.1rem;">${a.icon}</span>
                        <span style="color:var(--txt);font-size:0.85rem;font-weight:600;">${a.label}</span>
                      </div>
                      <div style="text-align:right;">
                        <span style="color:${color};font-weight:bold;font-size:0.95rem;">${pct}%</span>
                        <span style="color:var(--txt-dim);font-size:0.7rem;margin-left:6px;">${a.correct}/${a.total}</span>
                      </div>
                    </div>
                    <div style="background:rgba(0,0,0,0.4);height:5px;border-radius:3px;overflow:hidden;">
                      <div style="background:${color};height:100%;width:${pct}%;transition:width 0.5s;"></div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
            ` : '<p style="color:var(--txt-dim);text-align:center;padding:16px;font-size:0.85rem;">Jogue para ver seu desempenho por eixo!</p>'}
          </div>

          <!-- Tópicos com pior desempenho -->
          ${allTopicData.length > 0 ? `
          <div style="text-align:left;margin-bottom:16px;">
            <h3 class="nq-section-heading">TÓPICOS A REFORÇAR</h3>
            <div style="display:flex;flex-direction:column;gap:6px;max-height:160px;overflow-y:auto;">
              ${allTopicData.slice(0, 6).map(t => {
                const pct = t.accuracy !== null ? t.accuracy.toFixed(0) : 0;
                const color = t.accuracy >= 70 ? '#34d399' : t.accuracy >= 50 ? '#fbbf24' : '#fb7185';
                return `
                  <div style="display:flex;align-items:center;justify-content:space-between;padding:7px 10px;background:rgba(255,255,255,0.04);border-radius:6px;">
                    <span style="color:var(--txt);font-size:0.78rem;flex:1;">${escapeHtml(t.topic)}</span>
                    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
                      <div style="width:60px;background:rgba(0,0,0,0.4);height:4px;border-radius:2px;overflow:hidden;">
                        <div style="background:${color};height:100%;width:${pct}%;"></div>
                      </div>
                      <span style="color:${color};font-weight:bold;font-size:0.78rem;min-width:32px;text-align:right;">${pct}%</span>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
          ` : ''}
          

          ${(() => {
            const hist = (stats.questionHistory || []).slice().reverse();
            if (hist.length < 3) return '';
            const days = {};
            hist.forEach(h => {
              const d = (h.date || '').slice(0,10);
              if (!d) return;
              if (!days[d]) days[d] = {correct:0,total:0};
              days[d].total++;
              if (h.correct) days[d].correct++;
            });
            const sorted = Object.keys(days).sort().slice(-7);
            if (sorted.length < 2) return '';
            const pts = sorted.map(d => ({ d, pct: Math.round(days[d].correct/days[d].total*100) }));
            const max = 100, h2 = 55, w = 400/(pts.length-1);
            const polyline = pts.map((p,i) => `${(i*w).toFixed(1)},${(h2 - p.pct/max*h2).toFixed(1)}`).join(' ');
            const dots = pts.map((p,i) => `<circle cx="${(i*w).toFixed(1)}" cy="${(h2 - p.pct/max*h2).toFixed(1)}" r="5" fill="${p.pct>=70?'#34d399':p.pct>=50?'#fbbf24':'#fb7185'}" />`).join('');
            const labels = pts.map((p,i) => `<text x="${(i*w).toFixed(1)}" y="${h2+16}" text-anchor="middle" fill="#64748b" font-size="11">${p.d.slice(5)}</text><text x="${(i*w).toFixed(1)}" y="${(h2 - p.pct/max*h2 - 8).toFixed(1)}" text-anchor="middle" fill="${p.pct>=70?'#34d399':p.pct>=50?'#fbbf24':'#fb7185'}" font-size="11" font-weight="bold">${p.pct}%</text>`).join('');
            return '<div style="text-align:left;margin-bottom:16px;">'
              + '<h3 class="nq-section-heading">EVOLUÇÃO (ÚLTIMOS 7 DIAS)</h3>'
              + '<div style="background:rgba(0,0,0,0.25);border:1px solid rgba(255,255,255,0.08);border-radius:8px;padding:10px 12px;">'
              + '<svg viewBox="-8 -14 416 90" style="width:100%;display:block;">'
              + '<polyline points="' + polyline + '" fill="none" stroke="#6366f1" stroke-width="3" stroke-linejoin="round"/>'
              + dots + labels
              + '</svg>'
              + '</div>'
              + '</div>';
          })()}
          <button class="btn sec" data-action="confirmResetProgress"  style="margin-right:8px;background:rgba(251,113,133,0.15);border-color:rgba(251,113,133,0.4);color:#fb7185;font-size:0.78rem;">🗑️ Resetar Progresso</button>
          <button class="btn gold" data-close-closest=".modal">Fechar</button>
        </div>
      `;
      document.body.appendChild(modal);
      const leitura = modal.querySelector('.modal-content');
      leitura.setAttribute('role', 'region');
      leitura.setAttribute('tabindex', '0');
      leitura.setAttribute('aria-label', 'Leitura das estatísticas');
      nqDialogo(modal, { painel: modal });
      leitura.focus({ preventScroll: true });
      const radarContainer = document.getElementById('nqRadarChartContainer');
      if (radarContainer) {
        drawRadarChart(radarContainer, getCoreSkillsStats(stats));
      }
      playSound('click');
    }

    async function confirmResetProgress() {
      if (window.NQPilot?.active) {
        if (!confirm('Apagar somente o progresso deste piloto? O progresso da jornada normal será preservado.')) return;
        if (typeof window.clearLocalProgress === 'function') window.clearLocalProgress('reset');
        return;
      }
      if (!confirm('⚠️ Apagar todo o histórico de estatísticas, questões dominadas e save atual?\n\nEsta ação não pode ser desfeita.')) return;
      if (window.NQ_DURABLE_PROGRESS === true) {
        if (!window.NQNormalProgress && !await _ensureNormalAuthority()) return;
        if (window.clearLocalProgress('reset') === false) return;
        document.querySelectorAll('.stats-popup').forEach(el => el.remove());
        _toast('Progresso resetado. Começando do zero!', 'success');
        return;
      }
      localStorage.removeItem(STATS_STORAGE_KEY);
      localStorage.removeItem(MASTERED_KEY);
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem(STATS_KEY);
      localStorage.removeItem(ACHIEVEMENTS_KEY);
      localStorage.removeItem(STUDY_SAVE_KEY);
      localStorage.removeItem(EXAM_SAVE_KEY);
      localStorage.removeItem('unlockedArticles');
      localStorage.removeItem('nefroquest-arqui-defeated');
      localStorage.removeItem('nefroquest-minigame-notified');
      localStorage.removeItem(SR_KEY);
      unlockedArticles = [];
      _masteredSet = new Set();
      chestCost = 100;
      _invalidateStatsCache();
      document.querySelectorAll('.stats-popup').forEach(el => el.remove());
      _toast('Progresso resetado. Começando do zero!', 'success');
    }

    // ============ MODO DE ESTUDO POR TEMA ============
    let selectedTopic = 'all';
    let studyMode = 'all'; // 'all', 'topic', 'review'
    
    function extractTopics() {
      const topicsSet = new Set();
      topics.forEach(q => {
        if (q.t) topicsSet.add(q.t);
      });
      return Array.from(topicsSet).sort();
    }
    
    // Eixos selecionados no Modo de Estudo
    let _studySelectedAxes = new Set();

    function _studyPopupFocusFallback(returnFocus) {
      if (returnFocus && returnFocus.isConnected && returnFocus.getClientRects().length && !returnFocus.closest('[hidden], [inert]')) {
        return returnFocus;
      }
      const route = [...document.querySelectorAll('[data-action="openDashboard"], [data-action="showTopicSelector"]')]
        .find(element => element.getClientRects().length && !element.closest('[hidden], [inert]'));
      if (route) return route;
      const main = document.getElementById('mainApp');
      return main?.getClientRects().length && !main.inert ? main : null;
    }

    let _studySurfaceOrigin = null;
    let _studyReturnDashboard = null;
    function setStudyReturnDashboard(tab) {
      // A seleção só acompanha esta sessão. Uma nova visita volta a priorizar a área de atenção.
      _studyReturnDashboard = { tab: tab || "overview" };
      if (tab === "skills") {
        _studyReturnDashboard.skillId = document.querySelector('#nqdPane-skills [data-nqs-current]')?.dataset.nqsCurrent;
      }
    }

    function _mountStudySurface(surface, label, returnFocus) {
      if (!_studyProgressBinding) _studyProgressBinding = _studyCaptureBinding();
      if (!_studyBindingCurrent()) return;
      const dashboard = document.getElementById("nqDashboard");
      if (dashboard) {
        setStudyReturnDashboard(dashboard.querySelector('#nqdPane-mapa') ? 'mapa' :
          dashboard.querySelector('[data-dash-tab][aria-selected="true"]')?.dataset.dashTab);
        window.closeDashboard?.({ restoreFocus: false });
      }
      if (!_studySurfaceOrigin) {
        _studySurfaceOrigin = {
          dashboard: _studyReturnDashboard,
          focus: returnFocus || document.activeElement,
          scroll: window.scrollY,
          elements: [...document.querySelectorAll('#mainApp, #welcomeScreen')].map(element => ({
            element, hidden: element.classList.contains('hidden'), inert: element.inert
          }))
        };
      }
      _studyReturnDashboard = null;
      _studySurfaceOrigin.elements.forEach(({ element }) => {
        element.classList.add('hidden');
        element.inert = true;
      });
      surface.classList.remove('modal', 'show');
      surface.classList.add('nq-study-surface');
      surface.removeAttribute('style');
      surface.setAttribute('role', 'main');
      surface.setAttribute('aria-label', label);
      surface.querySelector('.modal-content')?.classList.add('nq-study-content');
      surface.querySelector('.modal-content')?.classList.remove('modal-content');
      surface.addEventListener('keydown', event => {
        // Study owns its keyboard context; campaign shortcuts must not run below it.
        event.stopPropagation();
        const target = event.target;
        const interactiveTarget = target instanceof Element
          ? target.closest('button, a[href], select, summary, [role="button"]')
          : null;
        const studyArea = surface.querySelector('#studyQuestionArea');
        const answerShortcut = !event.ctrlKey && !event.altKey && !event.metaKey && /^[1-4a-d]$/i.test(event.key);
        const editableTarget = target instanceof Element && (target.matches('input, textarea') || target.isContentEditable);
        if (studyArea && answerShortcut && !editableTarget && (!interactiveTarget || interactiveTarget.matches('.study-option-btn'))) {
          const optionIndex = /^[1-4]$/.test(event.key) ? Number(event.key) - 1 : 'ABCD'.indexOf(event.key.toUpperCase());
          const option = studyArea.querySelectorAll('.study-option-btn')[optionIndex];
          if (option && !option.disabled) {
            event.preventDefault();
            option.click();
          }
        }
        if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('[role="button"][data-action]')) {
          event.preventDefault();
          event.target.click();
        }
        if (event.key === 'Escape' && surface.classList.contains('study-mode-popup')) {
          event.preventDefault();
          closeStudySetup();
        }
      });
      document.body.appendChild(surface);
      document.body.classList.add('nq-studying');
      window.scrollTo(0, 0);
      const binding = _studyProgressBinding;
      window.requestAnimationFrame(() => {
        if (_studyBindingCurrent(binding) && surface.isConnected && !surface.contains(document.activeElement)) {
          const target = surface.querySelector('[data-study-resume-choice] button') || surface.querySelector('button, [tabindex="0"]');
          target?.focus({ preventScroll: true });
        }
      });
    }

    function _restoreStudyOrigin(restoreDashboard = true) {
      _stopStudyFeedbackReflow();
      const origin = _studySurfaceOrigin;
      _studySurfaceOrigin = null;
      _studyProgressBinding = null;
      // Após a troca de conta, _stopLocalJourney já escolheu a tela de destino.
      const restoreScreen = restoreDashboard || document.body.classList.contains('nq-studying');
      document.body.classList.remove('nq-studying');
      if (!origin) return;
      origin.elements.forEach(({ element, hidden, inert }) => {
        if (restoreScreen) element.classList.toggle('hidden', hidden);
        element.inert = inert;
      });
      if (restoreScreen) window.scrollTo(0, origin.scroll);
      if (restoreDashboard && origin.dashboard && typeof window.openDashboard === "function") {
        void window.openDashboard(origin.dashboard);
      } else if (restoreDashboard) {
        _studyPopupFocusFallback(origin.focus)?.focus({ preventScroll: true });
      }
    }

    function closeStudySetup() {
      document.querySelectorAll('.study-mode-popup').forEach(element => element.remove());
      _restoreStudyOrigin();
    }

    async function showTopicSelector() {
      const binding = _studyCaptureBinding();
      // Capture before loading so returning can restore the original control.
      const returnFocus = document.activeElement;
      if (typeof topics === 'undefined' || _studyCatalogPending()) {
        _toast('Carregando questões…', 'info', 30000);
        try {
          await window._loadTopics();
          if (!_studyBindingCurrent(binding)) return;
          if (_studyCatalogPending()) throw new Error('Published question catalog is not ready.');
          document.querySelector('.nq-toast')?.remove();
        } catch {
          if (_studyBindingCurrent(binding)) _toast('Erro ao carregar questões. Recarregue a página.', 'error', 5000);
          return;
        }
      }
      if (!_studyBindingCurrent(binding)) return;
      document.querySelectorAll('.study-mode-popup').forEach(el => el.remove());
      _studySelectedAxes.clear();
      NEFRO_AXES.forEach(a => _studySelectedAxes.add(a.id));

      const modal = document.createElement('div');
      modal.className = 'study-mode-popup nq-study-hub';

      // Calcular SR due com todos os temas
      const totalDue = getSRScheduledDueQuestions(topics).length;
      const srLabel = totalDue > 0 ? `${totalDue} ${totalDue > 1 ? 'questões agendadas' : 'questão agendada'} para revisar agora` : 'Nenhuma revisão agendada para agora';

      const saved = _loadStudyState();
      const canResume = saved && !saved.revisionHold && saved.index < saved.questions.length;
      const choiceIcon = (shape) => `<svg class="nq-study-choice-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${shape}</svg>`;
      const themeIcon = choiceIcon('<path d="M3.5 7.5h6l2-2h3l2 2h4v11h-17zM8 12h8m-8 3h5"/>');
      const freeIcon = choiceIcon('<path d="M12 6.5C9.2 4.6 6.5 4.1 3.5 5v13c3-.9 5.7-.4 8.5 1.5 2.8-1.9 5.5-2.4 8.5-1.5V5c-3-.9-5.7-.4-8.5 1.5zm0 0v13"/>');
      const reviewIcon = choiceIcon('<path d="M20 8.5a8.5 8.5 0 1 0 .4 6M20 4v5h-5m-3-1v4l2.5 2"/>');
      modal.innerHTML = `
        <div class="nq-study-content">
          <header class="nq-study-heading">
            <button class="btn sec" data-action="closeStudySetup">← Voltar</button>
        <div><h1>Estudo e Revisão</h1></div>
          </header>
          ${canResume ? '<section class="nq-study-resume"><div><h2>Sessão em andamento</h2><p>Continue de onde parou.</p></div><button class="btn gold" data-action="resumeSavedStudyMode">Retomar estudo</button></section>' : ''}
          ${saved?.revisionHold ? `<section class="nq-study-resume nq-study-resume-note" role="status"><div><h2>Sessão salva preservada</h2><p>Esta sessão foi marcada como concluída. Suas respostas e dados salvos permanecem intactos.</p></div></section>` : ''}
          <div class="nq-study-choices">
            <section>${themeIcon}<div><h2>Por tema</h2><p>Escolha os eixos e pratique até 20 questões dos assuntos selecionados.</p></div><button class="btn gold" data-action="showAxesSelector">Selecionar Temas</button></section>
            <section>${freeIcon}<div><h2>Estudo livre</h2><p>Uma sessão com 20 questões de todos os temas, sem configuração.</p></div><button class="btn sec" data-action="startFreeStudyMode">Iniciar estudo livre</button></section>
            <section>${reviewIcon}<div><h2>Revisão espaçada</h2><p>${totalDue > 0 ? 'Retome questões já respondidas cuja data de revisão chegou.' : 'Suas revisões aparecem aqui quando chega a data. Você pode continuar no Estudo livre.'}</p><strong class="nq-study-due${totalDue > 0 ? ' has-due' : ''}">${srLabel}</strong></div><button class="btn sec" data-action="startSRStudyAllMode" ${totalDue === 0 ? 'disabled' : ''}>Revisar agora</button></section>
          </div>
        </div>
      `;
      _mountStudySurface(modal, 'Escolha o modo de estudo', returnFocus);
      playSound('click');
    }

    function showAxesSelector() {
      const returnFocus = document.activeElement;
      // Combinar áreas vem direto do painel, sem passar pelo menu de estudo.
      const backAction = _studyReturnDashboard || _studySurfaceOrigin?.dashboard
        ? 'closeStudySetup' : 'showTopicSelector';
      document.querySelectorAll('.study-mode-popup').forEach(el => el.remove());
      _studySelectedAxes.clear();
      NEFRO_AXES.forEach(a => _studySelectedAxes.add(a.id));

      const modal = document.createElement('div');
      modal.className = 'study-mode-popup';

      modal.dataset.nqUi = 'lumen';
      modal.classList.add('nqs-temas-pagina');
      modal.innerHTML = `
        <div class="modal-content nqs-temas">
          <header class="nqs-temas-topo">
            <button class="btn sec" data-action="${backAction}">Voltar</button>
            <div>
              <h2>Escolha os temas</h2>
              <p>20 questões serão sorteadas dos temas marcados.</p>
            </div>
          </header>

          <div class="nqs-temas-atalhos" role="group" aria-label="Seleções prontas">
            <button class="btn sec" data-action="_selectTrail" data-arg="residencia">Residência</button>
            <button class="btn sec" data-action="_selectTrail" data-arg="titulo">Título</button>
            <button class="btn sec" data-action="_selectTrail" data-arg="eletrolitos" aria-label="Eletrólitos e ácido-base">Eletrólitos<span class="nqs-so-largo"> e ácido-base</span></button>
            <span class="nqs-temas-separador"></span>
            <button class="btn sec" data-action="_studySelectAll" data-arg="true" data-arg-type="boolean">Todos</button>
            <button class="btn sec" data-action="_studySelectAll" data-arg="false" data-arg-type="boolean">Nenhum</button>
          </div>

          <div id="axisCardList" class="nqs-temas-lista">${_temasHTML()}</div>

          <footer class="nqs-temas-rodape">
            <p id="nqsTemasResumo" aria-live="polite">${_temasResumo()}</p>
            <button class="btn gold" data-action="startStudyMode">Iniciar Sessão</button>
          </footer>
        </div>
      `;
      _mountStudySurface(modal, 'Escolha os temas de estudo', returnFocus);
      playSound('click');
    }

    function _temaHTML(axis, estatisticas) {
      const marcado = _studySelectedAxes.has(axis.id);
      const dado = estatisticas.find(a => a.id === axis.id);
      const total = topics.filter(q => q.cat === axis.cat).length;
      const acerto = dado ? Math.round(dado.accuracy) : null;
      const dominio = acerto === null ? 'novo' : acerto >= 70 ? 'forte' : acerto >= 50 ? 'medio' : 'fraco';
      return `
        <div role="button" tabindex="0" class="nqs-tema" aria-pressed="${marcado}" data-dominio="${dominio}" data-action="_studyToggleAxis" data-arg="${axis.id}" id="axis-card-${axis.id}">
          <span class="nqs-tema-marca" aria-hidden="true"></span>
          <span class="nqs-tema-nome">${axis.label}<small>${total} questões</small></span>
          <span class="nqs-tema-acerto">${acerto === null ? 'Sem respostas' : `${acerto}% de acerto`}<i aria-hidden="true" style="--acerto:${acerto ?? 0}%"></i></span>
        </div>
      `;
    }

    function _temasHTML() {
      const estatisticas = getAxisStats(getDetailedStats());
      return NEFRO_AXES.map(axis => _temaHTML(axis, estatisticas)).join('');
    }

    function _temasResumo() {
      const quantos = _studySelectedAxes.size;
      return quantos === 1 ? '1 tema marcado' : `${quantos} temas marcados`;
    }

    function _redesenharTemas() {
      document.querySelector('[data-study-resume-choice]')?.remove();
      const lista = document.getElementById('axisCardList');
      if (lista) lista.innerHTML = _temasHTML();
      const resumo = document.getElementById('nqsTemasResumo');
      if (resumo) resumo.textContent = _temasResumo();
    }

    function _studyToggleAxis(id) {
      if (_studySelectedAxes.has(id)) _studySelectedAxes.delete(id);
      else _studySelectedAxes.add(id);
      _redesenharTemas();
      document.getElementById(`axis-card-${id}`)?.focus({ preventScroll: true });
    }

    function _studySelectAll(sel) {
      if (sel) NEFRO_AXES.forEach(a => _studySelectedAxes.add(a.id));
      else _studySelectedAxes.clear();
      _redesenharTemas();
    }

    const _TRAILS = {
      residencia:  ['lra', 'eletrólitos', 'hipertensao', 'infeccao', 'glomerular', 'acido_base'],
      titulo:      ['glomerular', 'transplante', 'dialise', 'genetica', 'drc', 'acido_base', 'nefropatia_diabetica', 'farmacologia'],
      eletrolitos: ['eletrólitos', 'acido_base'],
    };

    function _selectTrail(trailId) {
      const ids = _TRAILS[trailId];
      if (!ids) return;
      _studySelectedAxes.clear();
      ids.forEach(id => _studySelectedAxes.add(id));
      _redesenharTemas();
    }

    // Estado do modo de estudo
    const STUDY_SAVE_KEY = 'nefroquest-study-state';

    // O banco permanece autoral. A sessão guarda a apresentação que a pessoa
    // viu, para que pausar ou recarregar não troque a alternativa escolhida.
    let _studyPresentations = [];
    let _studyAnswers = [];
    let _studyRevisions = [];
    let _studyOriginalRaw = null;
    let _studyConsultationOnly = false;
    let _studyResumeSelections = new Map();
    let _studySelectionRaw = null;
    let _studySavedRaw = null;
    let _studyCatalogCache = null;
    function _studyRequiresQuestionRevisions() {
      return ['NQ_REQUIRES_QUESTION_REVISIONS', 'NQQuestionRevisions', 'NQQuestionRevisionManifest',
        'NQQuestionRevisionHistory', 'questionRevisionCatalog'].some(key => typeof window[key] !== 'undefined');
    }
    function _studyCatalogPending() {
      return _studyRequiresQuestionRevisions() && !window.questionRevisionCatalog &&
        (typeof window.NQQuestionRevisions?.createCatalogAsync === 'function' ||
          (window.NQ_REQUIRES_QUESTION_REVISIONS === true && typeof window.NQQuestionRevisions?.createCatalog !== 'function')) &&
        typeof window._loadTopics === 'function';
    }
    function _studyRevisionCatalog() {
      if (window.questionRevisionCatalog) return window.questionRevisionCatalog;
      if (_studyCatalogPending()) return null;
      // Older isolated bundles still validate against their loaded authored bank.
      if (!_studyRequiresQuestionRevisions()) return undefined;
      if (!window.NQQuestionRevisions || !window.NQQuestionRevisionManifest || !Array.isArray(window.NQQuestionRevisionHistory) || typeof topics === 'undefined' || typeof refsDB === 'undefined') return null;
      if (!_studyCatalogCache) {
        try {
          _studyCatalogCache = window.NQQuestionRevisions.createCatalog({
            manifest: window.NQQuestionRevisionManifest, history: window.NQQuestionRevisionHistory || [],
            authors: topics, sources: {study: topics.map(_studyCanonical)}, references: refsDB
          });
        } catch (error) { console.error('[NQ] Study revision catalog unavailable', error); }
      }
      return _studyCatalogCache;
    }
    function _studyQuestionId(q) { return q.qid || q.id || q.q.substring(0, 40); }
    function _studyCanonical(q) {
      return { id: _studyQuestionId(q), q: q.q, o: [...q.opts], a: q.ans, e: q.exp || '', refs: [...(q.refs || [])] };
    }
    function _studyPresent(q, preserveOrder = false) {
      const authored = _studyCanonical(q);
      return window.NQAnswers ? window.NQAnswers.present(authored, { preserveOrder }) : authored;
    }
    function _studyAnswerValid(answer, presentation) {
      if (!answer || !presentation || !Number.isInteger(answer.chosen) || answer.chosen < 0 || answer.chosen >= presentation.o.length) return false;
      if (answer.correct !== (answer.chosen === presentation.a)) return false;
      const authoredChoice = window.NQAnswers ? window.NQAnswers.originalIndex(presentation, answer.chosen) : answer.chosen;
      const optionId = window.NQAnswers ? window.NQAnswers.optionId(presentation, answer.chosen) : null;
      return answer.authoredChoice === authoredChoice && answer.optionId === optionId;
    }

    function _saveStudyState(nextIndex = studyModeIndex) {
      if (!studyModeActive || !studyModeQuestions.length || !_studyBindingCurrent() || _studyConsultationOnly) return false;
      if (_studyPresentations.length !== studyModeQuestions.length || _studyPresentations.some(q => !q)) return false;
      const catalog = _studyRevisionCatalog();
      if (catalog === null) return false;
      if (catalog && _studyPresentations.some((q, i) => !catalog.resolve(q, {profile: 'study', binding: _studyRevisions[i]?.binding}))) return false;
      const binding = _studyProgressBinding, expectedRaw = _studySavedRaw;
      const current = () => _studyBindingCurrent(binding) && _studySavedRaw === expectedRaw;
      let storage, raw, candidateWritten = false;
      try {
        storage = _studyProgressStorage();
        if (!current() || storage.getItem(STUDY_SAVE_KEY) !== expectedRaw) return false;
        raw = JSON.stringify({
          questions: studyModeQuestions.map(q => q.qid || q.id || q.q.substring(0, 40)),
          index: nextIndex,
          correct: studyModeCorrect,
          wrong: studyModeWrong,
          axisStats: _studyAxisStats,
          presentationVersion: 1,
          presentations: studyModeQuestions.map((q, i) => ({
            id: _studyQuestionId(q),
            question: window.NQAnswers ? window.NQAnswers.snapshot(_studyPresentations[i]) : _studyPresentations[i],
            answer: _studyAnswers[i] || null,
            ...(_studyRevisions[i]?.binding ? {revisionBinding: _studyRevisions[i].binding} : {})
          })),
          ...(_studyOriginalRaw ? {revisionOriginRaw: _studyOriginalRaw} : {}),
          savedAt: Date.now()
        });
        if (!current() || storage.getItem(STUDY_SAVE_KEY) !== expectedRaw) return false;
        storage.setItem(STUDY_SAVE_KEY, raw);
        candidateWritten = true;
        if (!current() || storage.getItem(STUDY_SAVE_KEY) !== raw) throw new Error('Study save readback mismatch.');
        _studySavedRaw = raw;
        return true;
      } catch(e) {
        if (candidateWritten) {
          try {
            if (current() && storage.getItem(STUDY_SAVE_KEY) === raw) {
              if (expectedRaw === null) storage.removeItem(STUDY_SAVE_KEY);
              else storage.setItem(STUDY_SAVE_KEY, expectedRaw);
            }
          } catch (_) { /* Do not overwrite a source that cannot be confirmed. */ }
        }
        console.error('[NQ] _saveStudyState failed', e);
        return false;
      }
    }

    function _loadStudyState(includeRaw = false, inspectedRaw = undefined) {
      try {
        const raw = inspectedRaw === undefined ? _studyProgressStorage().getItem(STUDY_SAVE_KEY) : inspectedRaw;
        if (!raw) return null;
        const s = JSON.parse(raw);
        if (!s || typeof s !== 'object' || Array.isArray(s) || !Array.isArray(s.questions)) return null;
        const questions = s.questions.filter(id => typeof id === 'string' || typeof id === 'number');
        const savedAt = Number(s.savedAt);
        // O estudo é livre. A compatibilidade das questões e o vínculo da conta
        // determinam se a sessão pode ser retomada, sem prazo de validade.
        if (!questions.length || !Number.isFinite(savedAt) || savedAt <= 0 || savedAt > Date.now()) return null;
        const requiresRevisions = _studyRequiresQuestionRevisions();

        const rawIndex = Number(s.index);
        const index = Number.isFinite(rawIndex)
          ? Math.max(0, Math.min(Math.trunc(rawIndex), questions.length))
          : 0;
        const axisStats = {};
        if (s.axisStats && typeof s.axisStats === 'object' && !Array.isArray(s.axisStats)) {
          Object.entries(s.axisStats).forEach(([cat, entry]) => {
            if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return;
            axisStats[cat] = {
              correct: Math.max(0, Math.trunc(Number(entry.correct) || 0)),
              wrong: Math.max(0, Math.trunc(Number(entry.wrong) || 0))
            };
          });
        }

        const state = {
          ...s,
          questions,
          index,
          correct: Math.max(0, Math.trunc(Number(s.correct) || 0)),
          wrong: Math.max(0, Math.trunc(Number(s.wrong) || 0)),
          axisStats,
          savedAt,
          ...(requiresRevisions ? {revisionHold: index >= questions.length ? 'complete' : null} : {})
        };
        return includeRaw ? {state, raw} : state;
      } catch(e) { return null; }
    }

    function _clearStudyState(expectedRaw = _studySavedRaw) {
      if (_studyConsultationOnly || !_studyBindingCurrent()) return false;
      const binding = _studyProgressBinding, savedRaw = _studySavedRaw;
      const current = () => _studyBindingCurrent(binding) && _studySavedRaw === savedRaw;
      try {
        const storage = _studyProgressStorage();
        // An old tab may only remove the snapshot it actually loaded or saved.
        if (!current() || storage.getItem(STUDY_SAVE_KEY) !== expectedRaw || !current()) return false;
        storage.removeItem(STUDY_SAVE_KEY);
        if (!current() || storage.getItem(STUDY_SAVE_KEY) !== null) return false;
        _studySavedRaw = null;
        return true;
      } catch(e) { return false; }
    }

    // Lê somente para apresentar a escolha. Não migra nem descarta sessões ao abrir o Átrio.
    function getStudyResumePreview() {
      try {
        const binding = _studyCaptureBinding();
        const storage = window.nqProgressStorage ? window.nqProgressStorage(binding) : _studyProgressStorage();
        const raw = storage.getItem(STUDY_SAVE_KEY);
        const saved = _loadStudyState(false, raw);
        if (!saved || saved.revisionHold || saved.index >= saved.questions.length) return null;
        const { questions, presentations, presentationVersion, index } = saved;
        if (presentationVersion !== undefined && (presentationVersion !== 1 ||
            !Array.isArray(presentations) || presentations.length !== questions.length ||
            presentations.some((entry, i) => !entry?.question || entry.id !== questions[i]))) return null;
        return {
          position: index + 1, total: questions.length,
          answered: index + Number(!!presentations?.[index]?.answer),
          final: index === questions.length - 1 && !!presentations?.[index]?.answer,
          current() {
            try {
              return _studyBindingCurrent(binding) && storage.getItem(STUDY_SAVE_KEY) === raw;
            } catch { return false; }
          }
        };
      } catch { return null; }
    }
    window.getStudyResumePreview = getStudyResumePreview;

    function resumeSavedStudyMode() {
      if (!_studyProgressBinding) _studyProgressBinding = _studyCaptureBinding();
      if (!_studyBindingCurrent()) return false;
      const loaded = _loadStudyState(true);
      const saved = loaded?.state;
      if (!saved) return false;
      if (saved.revisionHold) {
        _toast('A sessão foi marcada como concluída. O estudo salvo foi preservado.', 'info');
        return false;
      }
      if (saved.presentationVersion !== undefined && saved.presentationVersion !== 1) return false;
      if (saved.index >= saved.questions.length) { _clearStudyState(loaded.raw); return false; }
      const catalog = _studyRevisionCatalog();
      if (catalog === null) { _toast('O catálogo de revisões ainda não está disponível. Seu estudo foi preservado.', 'warning'); return false; }
      const byId = new Map(topics.map(question => [_studyQuestionId(question), question]));
      const restoredEntries = saved.questions.map((id, savedIndex) => ({
        question: byId.get(id) || catalog?.retired?.(id, 'study')?.author, savedIndex
      })).filter(entry => entry.question);
      if (!restoredEntries.length) return false;
      if (saved.presentationVersion === 1 && (restoredEntries.length !== saved.questions.length ||
          !Array.isArray(saved.presentations) || saved.presentations.length !== saved.questions.length)) return false;
      const raw = _studyProgressStorage().getItem(STUDY_SAVE_KEY);
      if (raw !== loaded.raw) return false;
      if (_studySelectionRaw !== raw) { _studyResumeSelections.clear(); _studySelectionRaw = raw; }
      const presentations = [], answers = [], revisions = [], authors = [];
      for (const {question, savedIndex} of restoredEntries) {
        let resolved;
        if (saved.presentationVersion === 1) {
          const entry = saved.presentations[savedIndex];
          if (!entry || entry.id !== _studyQuestionId(question)) return false;
          if (catalog) {
            const binding = Object.prototype.hasOwnProperty.call(entry, 'revisionBinding') ? entry.revisionBinding : _studyResumeSelections.get(savedIndex);
            const checked = catalog.inspect(entry.question, {profile: 'study', binding});
            if (checked.status !== 'known') { _showStudyRevisionHold(checked, savedIndex); return false; }
            resolved = checked.value;
          }
          const presentation = resolved?.question || (window.NQAnswers
            ? window.NQAnswers.restore(entry.question, _studyCanonical(question))
            : (!entry.question?._answerPresentation ? entry.question : null));
          if (!presentation || (entry.answer && !_studyAnswerValid(entry.answer, presentation))) return false;
          presentations.push(presentation);
          answers.push(entry.answer || null);
        } else {
          const checked = catalog?.inspectLegacy(_studyQuestionId(question), {profile: 'study', binding: _studyResumeSelections.get(savedIndex)});
          if (checked && checked.status !== 'known') { _showStudyRevisionHold(checked, savedIndex); return false; }
          resolved = checked?.value;
          presentations.push(resolved ? window.NQAnswers.present(resolved.source, {preserveOrder: savedIndex === saved.index}) : _studyPresent(question, savedIndex === saved.index));
          answers.push(null);
        }
        revisions.push(resolved || null);
        authors.push(resolved?.author || question);
      }
      studyModeQuestions = authors;
      _studyPresentations = presentations;
      _studyAnswers = answers;
      _studyRevisions = revisions;
      _studyOriginalRaw = saved.revisionOriginRaw || raw;
      _studySavedRaw = raw;
      _studyConsultationOnly = _studyResumeSelections.size > 0;
      const currentIndex = restoredEntries.findIndex(entry => entry.savedIndex === saved.index);
      studyModeIndex = currentIndex >= 0 ? currentIndex : Math.min(saved.index, authors.length - 1);
      studyModeCorrect = saved.correct;
      studyModeWrong = saved.wrong;
      _studyAxisStats = saved.axisStats;
      studyModeActive = true;
      const upgradeLegacy = saved.presentationVersion === undefined && catalog &&
        restoredEntries.length === saved.questions.length && !_studyConsultationOnly &&
        revisions.every(revision => revision && revision.historical === false);
      if (upgradeLegacy && !_saveStudyState()) {
        studyModeActive = false;
        return false;
      }
      showStudyModePage();
      return true;
    }
    function _showStudyRevisionHold(checked, savedIndex) {
      document.getElementById('studyRevisionHold')?.remove();
      const notice = document.createElement('section');
      notice.id = 'studyRevisionHold';
      notice.setAttribute('role', 'alert');
      notice.innerHTML = '<p>A sessão salva foi preservada. Não foi possível identificar uma única revisão com segurança.</p>' +
        (checked.status === 'ambiguous' ? '<p>Escolha uma versão publicada para consulta, sem alterar respostas ou progresso.</p>' + checked.candidates.map(candidate =>
          `<button class="btn sec" data-action="consultSavedStudyRevision" data-arg="${savedIndex}|${candidate.binding.recordRevision}">${candidate.historical ? 'Consultar versão histórica' : 'Consultar versão atual'} (${escapeHtml(candidate.release)})</button>`).join('') : '<p>O catálogo precisa ser carregado e a fonte salva conferida antes da retomada.</p>');
      (document.querySelector('.nq-study-content') || document.body).appendChild(notice);
    }
    function consultSavedStudyRevision(selection) {
      if (!_studyBindingCurrent() || typeof selection !== 'string') return false;
      const split = selection.indexOf('|'), index = Number(selection.slice(0, split)), revision = selection.slice(split + 1);
      const saved = _loadStudyState(), catalog = _studyRevisionCatalog();
      if (!saved || !catalog || !Number.isInteger(index) || !_studySelectionRaw || _studyProgressStorage().getItem(STUDY_SAVE_KEY) !== _studySelectionRaw) return false;
      const checked = saved.presentationVersion === 1 ? catalog.inspect(saved.presentations?.[index]?.question, {profile: 'study'})
        : catalog.inspectLegacy(saved.questions[index], {profile: 'study'});
      const chosen = checked.candidates?.find(candidate => candidate.binding.recordRevision === revision);
      if (checked.status !== 'ambiguous' || !chosen) return false;
      _studyResumeSelections.set(index, chosen.binding);
      return resumeSavedStudyMode();
    }
    function useCurrentStudyRevision() {
      if (!_studyBindingCurrent() || !studyModeActive || _studyConsultationOnly || _studyAnswers[studyModeIndex]) return false;
      const previous = _studyRevisions[studyModeIndex], catalog = _studyRevisionCatalog();
      if (!previous?.historical || previous.policy.pending !== 'update-required' || !catalog) return false;
      const current = catalog.current(previous.binding.qid, 'study') || catalog.replacement?.(previous.binding.qid, 'study');
      if (!current) return false;
      try { if (_studyProgressStorage().getItem(STUDY_SAVE_KEY) !== _studySavedRaw) return false; }
      catch (_) { return false; }
      const presentation = window.NQAnswers.present(current.source);
      if (!presentation) return false;
      const previousAuthor = studyModeQuestions[studyModeIndex], previousPresentation = _studyPresentations[studyModeIndex];
      studyModeQuestions[studyModeIndex] = current.author;
      _studyPresentations[studyModeIndex] = presentation;
      _studyRevisions[studyModeIndex] = current;
      if (!_saveStudyState()) {
        studyModeQuestions[studyModeIndex] = previousAuthor;
        _studyPresentations[studyModeIndex] = previousPresentation;
        _studyRevisions[studyModeIndex] = previous;
        _toast('Não foi possível confirmar a gravação. A questão original foi preservada.', 'warning');
        return false;
      }
      renderStudyQuestion();
      return true;
    }
    function viewCurrentStudyRevision() {
      if (!_studyBindingCurrent() || !studyModeActive) return;
      const revision = _studyRevisions[studyModeIndex], catalog = _studyRevisionCatalog();
      const qid = _studyQuestionId(studyModeQuestions[studyModeIndex]);
      const current = catalog?.current(qid, 'study') || catalog?.replacement?.(qid, 'study');
      if (!revision || !current) return;
      const replaced = current.binding.qid !== revision.binding.qid;
      document.getElementById('studyCurrentRevision')?.remove();
      const panel = document.createElement('section');
      panel.id = 'studyCurrentRevision';
      panel.innerHTML = `<h3>${replaced ? 'Nova questão publicada' : 'Atualização publicada'} (${escapeHtml(current.release)})</h3><p>${replaced ? 'Esta questão foi substituída. Você pode responder à nova questão; a resposta anterior continua preservada.' : 'Consulta separada; sua avaliação histórica permanece preservada.'}</p><p>${escapeHtml(current.author.q)}</p><p>${escapeHtml(current.source.e || '')}</p>` +
        Object.values(current.references || {}).filter(Boolean).map(ref => `<p>${escapeHtml(ref.label || '')}</p>`).join('');
      document.getElementById('studyQuestionArea')?.appendChild(panel);
    }

    let studyModeActive = false;
    let studyModeQuestions = [];
    let studyModeIndex = 0;
    let studyModeCorrect = 0;
    let studyModeWrong = 0;
    let _studyAxisStats = {};  // { cat: { correct, wrong } } — reset each session

    // ── Mentor quota (free: 5/day) + Diagnosis quota (free: 3/day) ──────────
    const MENTOR_QUOTA_KEY = 'nq-mentor-quota';
    const DIAG_QUOTA_KEY   = 'nq-diag-quota';
    const MENTOR_DAILY_LIMIT = 5;
    const DIAG_DAILY_LIMIT   = 3;
    const AI_RESET_NOTICE = 'O limite é renovado às 00h UTC (21h de Brasília).';
    const AI_SAFETY_NOTICE = 'Limite diário de segurança atingido. ' + AI_RESET_NOTICE;
    const AI_BUSY_NOTICE = 'Limite temporário atingido. Aguarde um pouco e tente novamente.';

    const AI_PENDING_NOTICE = 'Outra consulta ainda pode liberar uma vaga. Tente novamente em alguns segundos.';
    const AI_NEW_DAY_NOTICE = 'Esse limite era do dia anterior. Você já pode tentar novamente.';

    function _aiToday() {
      return new Date().toISOString().slice(0, 10);
    }

    // O banco pode reservar depois da meia-noite mesmo se o envio foi antes.
    // Sem um dia válido do servidor, vale o envio, nunca a chegada da resposta.
    function _aiQuotaDay(body, sentDay) {
      const day = body?.quota_day;
      if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return sentDay;
      const date = new Date(day + 'T00:00:00Z');
      return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day ? day : sentDay;
    }

    function _aiRetryNotice(reason) {
      if (reason === 'pendente') return AI_PENDING_NOTICE;
      if (reason === 'dia-anterior') return AI_NEW_DAY_NOTICE;
      return reason === 'temporario' ? AI_BUSY_NOTICE : '';
    }

    // O código de erro distingue a cota gratuita do teto de segurança e de
    // uma limitação temporária de tráfego. Só o primeiro esgota a cota local.
    function _aiRefusal(status, body, day) {
      if (status === 429 && body?.error === 'ai_quota_pending') return 'pendente';
      if ((status === 503 || status === 429) && body?.error === 'ai_safety_limit') {
        return day === _aiToday() ? 'limite-seguranca' : 'dia-anterior';
      }
      if (status !== 429) return '';
      if (body?.error === 'quota_exceeded' && !isPremium()) return day === _aiToday() ? 'recusado' : 'dia-anterior';
      return 'temporario';
    }

    async function _aiResponseBody(response) {
      try { return await response.json(); }
      catch (error) {
        // Um intermediário pode recusar por tráfego sem enviar JSON.
        if (response.status === 429) return null;
        throw error;
      }
    }

    let _mentorCurrentQ = null;
    let _mentorHistory = [];
    let _mentorContextVersion = 0;
    let _mentorRequestController = null;
    let _mentorContextKey = null;

    // One budget covers authentication, response headers and body. Aborting the
    // transport alone cannot settle an SDK promise that ignores AbortSignal.
    async function _withAIRequestDeadline(controller, request) {
      const signal = controller.signal;
      let timer, onAbort;
      const check = () => {
        if (signal.aborted) throw signal.reason || new DOMException('Consulta cancelada.', 'AbortError');
      };
      const stopped = new Promise((_, reject) => {
        onAbort = () => reject(signal.reason || new DOMException('Consulta cancelada.', 'AbortError'));
        if (signal.aborted) onAbort();
        else {
          signal.addEventListener('abort', onAbort, { once: true });
          timer = setTimeout(() => controller.abort(new DOMException('Prazo da consulta encerrado.', 'TimeoutError')), 30000);
        }
      });
      try {
        return await Promise.race([Promise.resolve().then(() => { check(); return request(check); }), stopped]);
      } finally {
        clearTimeout(timer);
        signal.removeEventListener('abort', onAbort);
      }
    }

    async function startFreeStudyMode() {
      const binding = _studyCaptureBinding();
      const origin = document.querySelector('.study-mode-popup, #nqDashboard');
      const current = () => _studyBindingCurrent(binding) && (!origin || origin.isConnected);
      if (typeof topics === 'undefined' || _studyCatalogPending()) {
        _toast('Carregando questões…', 'info', 30000);
        try {
          await window._loadTopics();
          if (!current()) return;
          if (_studyCatalogPending()) throw new Error('Published question catalog is not ready.');
          document.querySelector('.nq-toast')?.remove();
        } catch {
          if (current()) _toast('Erro ao carregar questões. Recarregue a página.', 'error', 5000);
          return;
        }
      }
      if (!current()) return;
      // Estudo Livre: 20 questões aleatórias de TODOS os temas, sem precisar selecionar eixos
      _requestStudyStart({questions: shuffle([...topics]).slice(0, 20), title: 'Estudo livre',
        axes: NEFRO_AXES.map(a => a.id), binding});
    }

    async function startSRStudyAllMode() {
      const binding = _studyCaptureBinding();
      const origin = document.querySelector('.study-mode-popup, #nqDashboard');
      const current = () => _studyBindingCurrent(binding) && (!origin || origin.isConnected);
      if (typeof topics === 'undefined' || _studyCatalogPending()) {
        _toast('Carregando questões…', 'info', 30000);
        try {
          await window._loadTopics();
          if (!current()) return;
          if (_studyCatalogPending()) throw new Error('Published question catalog is not ready.');
          document.querySelector('.nq-toast')?.remove();
        } catch {
          if (current()) _toast('Erro ao carregar questões. Recarregue a página.', 'error', 5000);
          return;
        }
      }
      if (!current()) return;
      // Revisão Espaçada com todos os temas
      const due = getSRScheduledDueQuestions(topics);
      if (due.length === 0) {
        _toast('Nenhuma revisão pendente hoje. Volte amanhã ou use o Estudo Livre.', 'info', 4000);
        return;
      }
      _requestStudyStart({questions: shuffle(due), label: 'revisão agendada', title: 'Revisão agendada',
        axes: NEFRO_AXES.map(a => a.id), binding});
    }

    async function startScheduledSRStudyMode() {
      const binding = _studyCaptureBinding();
      const origin = document.querySelector('.study-mode-popup, #nqDashboard');
      const current = () => _studyBindingCurrent(binding) && (!origin || origin.isConnected);
      if (typeof topics === 'undefined' || _studyCatalogPending()) {
        _toast('Carregando questões…', 'info', 30000);
        try {
          await window._loadTopics();
          if (!current()) return;
          if (_studyCatalogPending()) throw new Error('Published question catalog is not ready.');
          document.querySelector('.nq-toast')?.remove();
        } catch {
          if (current()) _toast('Erro ao carregar questões. Recarregue a página.', 'error', 5000);
          return;
        }
      }
      if (!current()) return;
      const due = getSRScheduledDueQuestions(topics);
      if (!due.length) {
        _toast('Nenhuma revisão agendada está vencida.', 'info', 4000);
        return;
      }
      _requestStudyStart({questions: shuffle(due), label: 'revisão agendada', title: 'Revisão agendada',
        axes: NEFRO_AXES.map(a => a.id), binding});
    }

    function _aiQuotaStorageKey(base) {
      const owner = typeof authUser === 'undefined' ? null : authUser?.id;
      return owner ? `${base}:${encodeURIComponent(String(owner))}` : null;
    }

    // A resposta do servidor não depende de conseguir gravar este cache.
    // A cópia transitória conserva dono/dia e aceita uma cota maior de outra aba.
    const _aiQuotaMemory = new Map();
    function _readAIQuota(base) {
      const today = _aiToday();
      const key = _aiQuotaStorageKey(base);
      let quota = { date: today, count: 0 };
      try {
        // The old device-wide record has no owner and cannot be safely adopted.
        const stored = JSON.parse((key && localStorage.getItem(key)) || '{}');
        if (stored.date === today) quota = stored;
      } catch {}
      const memory = _aiQuotaMemory.get(key);
      if (memory && memory.date !== today) _aiQuotaMemory.delete(key);
      if (memory?.date === today && memory.count > (quota.count || 0)) return { date: memory.date, count: memory.count };
      return quota;
    }

    function _rememberAIQuota(key, quota, refused = false) {
      _aiQuotaMemory.set(key, { ...quota, refused });
      try { localStorage.setItem(key, JSON.stringify(quota)); } catch {}
    }

    function _aiQuotaReached(base, quota, limit) {
      if (quota.count < limit) return false;
      const key = _aiQuotaStorageKey(base);
      const memory = _aiQuotaMemory.get(key);
      // O contador salvo não estabelece que o plano ainda é gratuito.
      // Nessa situação, a Edge decide e a primeira recusa vale para o dono/dia.
      return !key || _premiumAccessKnown() || (memory?.date === quota.date && memory.refused);
    }

    function _getMentorQuota() {
      return _readAIQuota(MENTOR_QUOTA_KEY);
    }

    function _renderMentorMarkdown(text) {
      // O texto é sempre escapado. Só os blocos gerados aqui acrescentam HTML.
      const inline = line => line.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>');
      const blocks = [];
      let paragraph = [];
      let items = [];
      function flush() {
        if (paragraph.length) blocks.push('<p>' + paragraph.join('<br>') + '</p>');
        if (items.length) blocks.push('<ul>' + items.join('') + '</ul>');
        paragraph = [];
        items = [];
      }
      for (const raw of escapeHtml(text).split(/\r\n?|\n/)) {
        const line = raw.trim();
        if (!line) {
          // Linhas vazias entre itens não dividem uma lista em várias.
          if (paragraph.length) flush();
          continue;
        }
        const heading = line.match(/^(#{1,3})\s+(.+)$/);
        const item = line.match(/^[-*]\s+(.+)$/);
        if (heading) {
          flush();
          const tag = heading[1].length === 3 ? 'h4' : 'h3';
          blocks.push('<' + tag + '>' + inline(heading[2]) + '</' + tag + '>');
        } else if (item) {
          if (paragraph.length) flush();
          items.push('<li>' + inline(item[1]) + '</li>');
        } else {
          if (items.length) flush();
          paragraph.push(inline(line));
        }
      }
      flush();
      return blocks.join('');
    }

    function _canAskMentor() {
      if (isPremium()) return true;
      return !_aiQuotaReached(MENTOR_QUOTA_KEY, _getMentorQuota(), MENTOR_DAILY_LIMIT);
    }

    function _incrementMentorQuota(day) {
      if (isPremium()) return;
      const key = _aiQuotaStorageKey(MENTOR_QUOTA_KEY);
      if (!key) return;
      const q = _getMentorQuota();
      if (q.date !== day) return;
      q.count = (q.count || 0) + 1;
      _rememberAIQuota(key, q);
    }

    /* O contador local não é a verdade — o servidor é.
     *
     * A cota vive em `ai_usage`, por usuário e por dia. Este contador é uma
     * cópia por dispositivo, e ele só sobe quando ESTE aparelho faz a
     * pergunta. Quem gastou as cinco no celular abre o notebook e lê
     * "5/5 perguntas restantes hoje" — e é recusado na primeira.
     *
     * Medido: a barra dizia 5/5 ao lado do aviso "Limite diário atingido",
     * na mesma tela. Quando o servidor recusa por cota, o local passa a
     * refletir isso. */
    function _esgotarMentorQuotaLocal(day) {
      if (isPremium()) return;
      const key = _aiQuotaStorageKey(MENTOR_QUOTA_KEY);
      if (!key) return;
      const q = _getMentorQuota();
      if (q.date !== day) return;
      q.count = MENTOR_DAILY_LIMIT;
      _rememberAIQuota(key, q, true);
      const barra = document.getElementById('mentorQuotaBar');
      if (barra) barra.textContent = _mentorRemainingText();
    }

    function _mentorRemainingText() {
      if (isPremium()) return '';
      const quota = _getMentorQuota();
      const rem = Math.max(0, MENTOR_DAILY_LIMIT - quota.count);
      if (rem === 0 && !_aiQuotaReached(MENTOR_QUOTA_KEY, quota, MENTOR_DAILY_LIMIT)) return '';
      return `${rem}/${MENTOR_DAILY_LIMIT} perguntas restantes hoje`;
    }

    function _diagRemainingText() {
      if (isPremium()) return '';
      const quota = _getDiagQuota();
      const rem = Math.max(0, DIAG_DAILY_LIMIT - quota.count);
      if (rem === 0 && !_aiQuotaReached(DIAG_QUOTA_KEY, quota, DIAG_DAILY_LIMIT)) return '';
      return `${rem}/${DIAG_DAILY_LIMIT} diagnósticos restantes hoje`;
    }

    function _buildAxisBarsHtml() {
      const entries = Object.entries(_studyAxisStats);
      if (entries.length === 0) return '';
      const sorted = entries
        .map(([cat, s]) => {
          const axis = NEFRO_AXES.find(a => a.cat === cat);
          const total = s.correct + s.wrong;
          const pct = total > 0 ? Math.round((s.correct / total) * 100) : 0;
          return { label: axis ? `${axis.icon} ${axis.label}` : cat, pct };
        })
        .sort((a, b) => a.pct - b.pct);
      const bars = sorted.map(({ label, pct }) => {
        const color = pct >= 70 ? '#34d399' : pct >= 50 ? '#fbbf24' : '#fb7185';
        return `
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:5px;">
            <div style="flex:0 0 150px;font-size:0.73rem;color:var(--txt-dim);text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${label}</div>
            <div style="flex:1;background:rgba(255,255,255,0.08);border-radius:4px;height:12px;overflow:hidden;">
              <div style="width:${pct}%;background:${color};height:100%;border-radius:4px;"></div>
            </div>
            <div style="flex:0 0 34px;font-size:0.73rem;color:${color};font-weight:bold;">${pct}%</div>
          </div>`;
      }).join('');
      return `
        <div style="background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.1);border-radius:10px;padding:16px 16px 10px;margin-bottom:20px;text-align:left;">
          <div style="font-size:0.75rem;color:var(--txt-dim);margin-bottom:12px;text-align:center;letter-spacing:0.05em;text-transform:uppercase;">Desempenho por Eixo</div>
          ${bars}
        </div>`;
    }

    function _getDiagQuota() {
      return _readAIQuota(DIAG_QUOTA_KEY);
    }

    function _canRunDiagnosis() {
      if (isPremium()) return true;
      return !_aiQuotaReached(DIAG_QUOTA_KEY, _getDiagQuota(), DIAG_DAILY_LIMIT);
    }

    function _incrementDiagQuota(day) {
      if (isPremium()) return;
      const key = _aiQuotaStorageKey(DIAG_QUOTA_KEY);
      if (!key) return;
      const q = _getDiagQuota();
      if (q.date !== day) return;
      q.count = (q.count || 0) + 1;
      _rememberAIQuota(key, q);
    }

    /* Mesmo contrato do Oráculo: a recusa por cota do servidor é a verdade,
     * e o contador local passa a refleti-la. */
    function _esgotarDiagQuotaLocal(day) {
      if (isPremium()) return;
      const key = _aiQuotaStorageKey(DIAG_QUOTA_KEY);
      if (!key) return;
      const q = _getDiagQuota();
      if (q.date !== day) return;
      q.count = DIAG_DAILY_LIMIT;
      _rememberAIQuota(key, q, true);
    }
    
    function startStudyMode() {
      const selectedAxes = NEFRO_AXES.filter(axis => _studySelectedAxes.has(axis.id));
      if (!selectedAxes.length) {
        _toast('Selecione pelo menos um eixo para estudar!', 'warning');
        return;
      }
      const categories = new Set(selectedAxes.map(axis => axis.cat));
      _requestStudyStart({questions: shuffle(topics.filter(q => categories.has(q.cat))).slice(0, 20),
        title: selectedAxes.map(axis => axis.label).join(', '), thematic: true});
    }

    function _requestStudyStart(intent) {
      if (!intent.questions.length) {
        _toast('Nenhuma questão encontrada para esta sessão.', 'warning');
        return false;
      }
      const binding = intent.binding ?? _studyProgressBinding ?? _studyCaptureBinding();
      if (!_studyBindingCurrent(binding) || !_studyBindingCurrent(_studyProgressBinding ?? binding)) return false;
      const previousBinding = _studyProgressBinding;
      _studyProgressBinding = binding;
      let raw;
      try { raw = _studyProgressStorage().getItem(STUDY_SAVE_KEY); }
      catch (_) {
        _studyProgressBinding = previousBinding;
        _toast('Não foi possível conferir a sessão salva. Tente novamente.', 'warning');
        return false;
      }

      // A result action authorizes replacing only the completed session it displays.
      if (Object.prototype.hasOwnProperty.call(intent, 'completedRaw')) {
        if (raw !== intent.completedRaw) {
          _studyProgressBinding = previousBinding;
          _toast('O estudo salvo mudou em outra aba. Recarregue para conferir a sessão mais recente.', 'warning');
          return false;
        }
        return _commitStudyStart(intent, binding, raw, previousBinding);
      }
      if (raw === null) return _commitStudyStart(intent, binding, raw, previousBinding);
      _showStudyStartChoice(intent, binding, raw);
      return true;
    }

    function _showStudyStartChoice(intent, binding, raw, changed = false) {
      const saved = raw === null ? null : _loadStudyState(false, raw);
      const canResume = saved && !saved.revisionHold && saved.index < saved.questions.length;
      let surface = document.querySelector('.study-mode-popup, #studyModePage');
      const standalone = !surface || surface.classList.contains('nq-study-confirmation');
      if (!surface) {
        surface = document.createElement('div');
        surface.className = 'study-mode-popup nq-study-confirmation';
        surface.innerHTML = `<div class="nq-study-content"><header class="nq-study-heading">
          <button class="btn sec" data-action="closeStudySetup">← Voltar</button>
          <div><h1>Estudo e Revisão</h1></div>
        </header></div>`;
        _mountStudySurface(surface, 'Escolha o modo de estudo', document.activeElement);
      }
      const prior = surface.querySelector('[data-study-resume-choice]');
      const originalFocus = prior?._studyReturnFocus || document.activeElement;
      const notice = document.createElement('section');
      notice.className = 'nq-study-resume nq-study-start-choice';
      notice.dataset.studyResumeChoice = '';
      notice._studyReturnFocus = originalFocus;
      const reason = raw === null ? 'A outra aba removeu a sessão salva.'
        : saved?.revisionHold === 'complete' ? 'Esta sessão está marcada como concluída.'
        : 'Não foi possível verificar se esta sessão pode ser retomada.';
      const count = intent.questions.length;
      notice.innerHTML = `
        <div class="nq-study-start-selection"><span>Nova sessão</span><strong data-study-selected-areas>${escapeHtml(intent.title)}</strong><span>${count} ${count === 1 ? 'questão' : 'questões'}${intent.thematic ? ' dos temas escolhidos' : ''}</span></div>
        <div><h2>${canResume ? 'Você tem um estudo em andamento' : 'Pronto para começar?'}</h2>
          ${changed ? '<p role="status">A sessão salva mudou em outra aba. Confira a situação atual antes de confirmar novamente.</p>' : ''}
          ${canResume ? '<p>Você pode retomar a sessão anterior.</p>' : `${raw !== null ? '<p class="nq-study-saved-status">Sessão salva preservada</p>' : ''}<p>${reason}</p>`}
          <p>${window.NQExperience?.study
            ? (raw === null ? 'Suas estatísticas ficam salvas.' : 'Iniciar outra sessão substitui o estudo salvo. Cancele para mantê-lo.')
            : raw === null ? 'Sua Jornada e suas estatísticas gerais continuam preservadas.' : canResume ? 'A nova sessão substitui somente o estudo salvo; sua Jornada e suas estatísticas gerais continuam preservadas.' : 'Ao confirmar, você substitui somente a sessão salva; sua Jornada e suas estatísticas gerais continuam preservadas. Voltar mantém a sessão salva como está.'}</p>
        </div>
        <div class="nq-study-start-actions">
          ${canResume && surface.id !== 'studyModePage' ? '<button class="btn gold" data-action="resumeSavedStudyMode">Retomar estudo</button>' : ''}
          <button class="btn ${canResume ? 'sec' : 'gold'}" data-study-confirm-start>Iniciar nova sessão</button>
          <button class="btn sec" data-study-cancel-start>Cancelar</button>
        </div>`;
      if (prior) prior.replaceWith(notice);
      else {
        const heading = surface.querySelector('.nq-study-heading');
        if (heading) heading.after(notice);
        else surface.querySelector('.nq-study-content, #studyQuestionArea').prepend(notice);
      }
      const confirm = notice.querySelector('[data-study-confirm-start]');
      confirm.addEventListener('click', () => {
        if (!notice.isConnected || !_studyBindingCurrent(binding) || _studyProgressBinding !== binding) return;
        let current;
        try { current = _studyProgressStorage().getItem(STUDY_SAVE_KEY); }
        catch (_) { _toast('Não foi possível conferir a sessão salva. Tente novamente.', 'warning'); return; }
        // Never borrow consent from a different version of the saved session.
        if (current !== raw) {
          _showStudyStartChoice(intent, binding, current, true);
          return;
        }
        _commitStudyStart(intent, binding, raw, binding);
      });
      notice.querySelector('[data-study-cancel-start]').addEventListener('click', () => {
        if (standalone) closeStudySetup();
        else { notice.remove(); _studyPopupFocusFallback(originalFocus)?.focus({ preventScroll: true }); }
      });
      notice.querySelector('button').focus();
    }

    function _commitStudyStart(intent, binding, raw, previousBinding) {
      // Prepare and verify a complete new state before changing the visible session.
      const previous = [studyModeQuestions, studyModeIndex, studyModeCorrect, studyModeWrong,
        studyModeActive, _studyAxisStats, _studyPresentations, _studyAnswers, _studyRevisions,
        _studyOriginalRaw, _studySavedRaw, _studyConsultationOnly];
      const restore = () => {
        [studyModeQuestions, studyModeIndex, studyModeCorrect, studyModeWrong, studyModeActive,
          _studyAxisStats, _studyPresentations, _studyAnswers, _studyRevisions,
          _studyOriginalRaw, _studySavedRaw, _studyConsultationOnly] = previous;
        _studyProgressBinding = previousBinding;
      };
      let saved = false;
      try {
        const catalog = _studyRevisionCatalog();
        const presentations = intent.questions.map(q => _studyPresent(q));
        const revisions = intent.questions.map(q => catalog?.current(_studyQuestionId(q), 'study') || null);
        if (catalog === null || presentations.some(q => !q) || (catalog && revisions.some(r => !r))) {
          restore();
          _toast('Não foi possível conferir o catálogo desta sessão. Seu estudo salvo foi preservado.', 'warning');
          return false;
        }
        studyModeQuestions = intent.questions;
        studyModeIndex = 0; studyModeCorrect = 0; studyModeWrong = 0; studyModeActive = true;
        _studyAxisStats = {};
        _studyPresentations = presentations;
        _studyAnswers = intent.questions.map(() => null);
        _studyRevisions = revisions;
        _studyOriginalRaw = null;
        _studySavedRaw = raw;
        _studyConsultationOnly = false;
        saved = _saveStudyState();
      } catch (e) { console.error('[NQ] Study entry preparation failed', e); }
      if (!saved) {
        restore();
        _toast('Não foi possível salvar a nova sessão. Confira o estudo salvo e tente novamente.', 'warning');
        return false;
      }
      _studyResumeSelections.clear();
      _studySelectionRaw = null;
      if (intent.axes) _studySelectedAxes = new Set(intent.axes);
      showStudyModePage(intent.label);
      return true;
    }

    function showStudyModePage(sessionLabel) {
      document.querySelectorAll('.study-mode-popup').forEach(element => element.remove());
      
      // Remover página anterior se existir
      _retireStudyDiagnosis();
      document.getElementById('studyModePage')?.remove();
      
      const page = document.createElement('div');
      page.id = 'studyModePage';
      page.dataset.nqUi = 'lumen';
      page.innerHTML = `
        <div class="nq-study-session-shell">
          <header class="nq-study-session-header">
            <button class="btn sec" data-action="exitStudyMode">Pausar e voltar</button>
            <div class="nq-study-session-identity"><svg viewBox="0 0 48 48" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M24 12C18 8 10 8 5 10v27c6-2 13-1 19 3 6-4 13-5 19-3V10c-5-2-13-2-19 2Z"/><path d="M24 12v28M10 16c3-1 6 0 9 1m-9 6c3-1 6 0 9 1m10-7c3-1 6-2 9-1m-9 8c3-1 6-2 9-1"/></svg><h1>${sessionLabel === 'reforço' ? 'Sessão de reforço' : sessionLabel === 'revisão agendada' ? 'Revisão agendada' : 'Estudo e Revisão'}</h1></div>
            <div class="nq-study-session-status"><div class="nq-study-session-progress">Questão <strong id="studyProgress">${studyModeIndex + 1}</strong> de ${studyModeQuestions.length}</div>
            <div class="nq-study-session-score"><span><strong id="studyCorrect">${studyModeCorrect}</strong> acertos</span><span><strong id="studyWrong">${studyModeWrong}</strong> erros</span></div></div>
          </header>
          <section id="studyQuestionArea" class="nq-study-question-card" aria-label="Questão atual"></section>
        </div>
      `;

      _mountStudySurface(page, 'Sessão de estudo', document.activeElement);
      renderStudyQuestion();
    }
    
    let _studyFeedbackReflow = null;
    function _stopStudyFeedbackReflow() {
      const watcher = _studyFeedbackReflow;
      _studyFeedbackReflow = null;
      if (!watcher) return;
      watcher.observer.disconnect();
      window.removeEventListener('resize', watcher.refresh);
      window.removeEventListener('scroll', watcher.trackReading);
      if (watcher.frame) window.cancelAnimationFrame(watcher.frame);
    }

    function _watchStudyFeedbackReflow(feedback) {
      _stopStudyFeedbackReflow();
      const area = feedback.closest('#studyQuestionArea');
      const surface = feedback.closest('#studyModePage');
      if (!area || !surface || typeof ResizeObserver !== 'function') return;
      const binding = _studyProgressBinding;
      const title = feedback.querySelector('.nq-study-feedback-title');
      const watcher = { observer: null, frame: 0 };
      let width = window.innerWidth, height = window.innerHeight, reading = false;
      let titleY = title && title.getBoundingClientRect().top + window.scrollY;
      const current = () => _studyFeedbackReflow === watcher && studyModeActive &&
        _studyProgressBinding === binding && _studyBindingCurrent(binding) &&
        surface.isConnected && feedback.isConnected && document.getElementById('studyFeedback') === feedback;
      watcher.trackReading = () => {
        // A scroll can share a frame with a font change or browser chrome
        // resize. Check both layouts so reflow alone isn't treated as reading.
        if (document.activeElement !== feedback || !title || width !== window.innerWidth) return;
        const heading = title.getBoundingClientRect();
        const previousTop = titleY - window.scrollY;
        if (heading.top >= height && previousTop >= height ||
            heading.bottom <= 0 && previousTop + heading.height <= 0) reading = true;
        else if (heading.top >= 0 && heading.bottom <= window.innerHeight) reading = false;
      };
      watcher.refresh = () => {
        if (!current()) {
          if (_studyFeedbackReflow === watcher) _stopStudyFeedbackReflow();
          return;
        }
        const target = document.activeElement;
        if (!feedback.contains(target) || watcher.frame) return;
        watcher.frame = window.requestAnimationFrame(() => {
          watcher.frame = 0;
          width = window.innerWidth;
          height = window.innerHeight;
          if (!current()) {
            if (_studyFeedbackReflow === watcher) _stopStudyFeedbackReflow();
            return;
          }
          if (document.activeElement !== target || !target.isConnected ||
            target.closest('[hidden], [inert], .hidden') || !target.getClientRects().length) return;
          const bounds = target.getBoundingClientRect();
          if (target === feedback && title) {
            const heading = title.getBoundingClientRect();
            titleY = heading.top + window.scrollY;
            if (reading) return;
            if (bounds.height > height && (heading.top < 0 || heading.bottom > height)) {
              feedback.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
              return;
            }
          }
          const outside = bounds.bottom <= 0 || bounds.top >= window.innerHeight ||
            bounds.right <= 0 || bounds.left >= window.innerWidth ||
            (bounds.height <= window.innerHeight && (bounds.top < 0 || bounds.bottom > window.innerHeight)) ||
            (bounds.width <= window.innerWidth && (bounds.left < 0 || bounds.right > window.innerWidth));
          // Follow only a geometry change and the user's existing focus. Ordinary
          // reading scrolls never run this observer or move focus back to the card.
          if (outside) target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
        });
      };
      watcher.observer = new ResizeObserver(watcher.refresh);
      _studyFeedbackReflow = watcher;
      watcher.observer.observe(area);
      window.addEventListener('resize', watcher.refresh);
      window.addEventListener('scroll', watcher.trackReading, { passive: true });
    }

    function renderStudyQuestion() {
      if (!_studyBindingCurrent() || !studyModeActive) return;
      _stopStudyFeedbackReflow();
      resetMentorQuestion();
      if (studyModeIndex >= studyModeQuestions.length) {
        showStudyModeResults();
        return;
      }
      
      const q = studyModeQuestions[studyModeIndex];
      const presentation = _studyPresentations[studyModeIndex];
      if (!presentation) return;
      const revision = _studyRevisions[studyModeIndex];
      const catalog = revision?.historical ? _studyRevisionCatalog() : null;
      const current = catalog?.current(revision.binding.qid, 'study') || catalog?.replacement?.(revision?.binding.qid, 'study');
      const replaced = !!current && current.binding.qid !== revision.binding.qid;
      const held = _studyConsultationOnly || (revision?.historical && revision.policy.pending === 'update-required' && !_studyAnswers[studyModeIndex]);
      const area = document.getElementById('studyQuestionArea');
      
      area.innerHTML = `
        ${revision?.historical ? `<p role="status">Versão histórica (${escapeHtml(revision.release)}). ${_studyAnswers[studyModeIndex] ? 'Avaliação preservada; esta explicação pertence à versão respondida.' : replaced ? 'Esta questão foi substituída. Confirme a nova questão antes de responder.' : 'Esta questão foi atualizada. Use a versão atual antes de responder.'}</p><button class="btn sec" data-action="viewCurrentStudyRevision">${replaced ? 'Consultar nova questão publicada' : 'Consultar atualização publicada'}</button>` : ''}
        ${_studyConsultationOnly ? '<p role="status">Consulta de uma revisão escolhida. Respostas e progresso da sessão salva permanecem intactos.</p>' : ''}
        ${held && !_studyConsultationOnly ? `<button class="btn gold" data-action="useCurrentStudyRevision">Confirmar troca para a ${replaced ? 'nova questão' : 'versão atual'}, sem consumir resposta</button>` : ''}
        <div class="nq-study-question-meta"><span class="nq-study-topic">${escapeHtml(q.t || 'Geral')}</span><span>Escolha uma alternativa</span></div>
        <h2 class="nq-study-question-title">${escapeHtml(q.q)}</h2>
        <div id="studyOptions">
          ${presentation.o.map((opt, idx) => `
            <button class="study-option-btn" data-action="answerStudyQuestion" data-arg="${idx}" data-arg-type="number" data-kbd-hint="${idx + 1}" ${held ? 'disabled' : ''}>
              <span class="nq-study-option-letter">${String.fromCharCode(65 + idx)})</span> <span class="nq-study-option-text">${escapeHtml(opt)}</span>
            </button>
          `).join('')}
        </div>
        <div id="studyFeedback" tabindex="-1" style="display:none;"></div>
      `;

      document.getElementById('studyProgress').textContent = studyModeIndex + 1;
      const answer = _studyAnswers[studyModeIndex];
      if (answer) _displayStudyAnswer(answer.chosen, answer.correct, false);
    }
    
    function answerStudyQuestion(selectedIdx) {
      if (!_studyBindingCurrent() || !studyModeActive || studyModeIndex >= studyModeQuestions.length || document.querySelector('#studyModePage [data-action="nextStudyQuestion"]')) return;
      const presentation = _studyPresentations[studyModeIndex];
      if (_studyConsultationOnly || (_studyRevisions[studyModeIndex]?.historical && _studyRevisions[studyModeIndex].policy.pending === 'update-required')) return;
      if (_studyAnswers[studyModeIndex] || !presentation || !Number.isInteger(selectedIdx) || selectedIdx < 0 || selectedIdx >= presentation.o.length) return;
      const isCorrect = selectedIdx === presentation.a;
      _studyAnswers[studyModeIndex] = {
        chosen: selectedIdx,
        authoredChoice: window.NQAnswers ? window.NQAnswers.originalIndex(presentation, selectedIdx) : selectedIdx,
        optionId: window.NQAnswers ? window.NQAnswers.optionId(presentation, selectedIdx) : null,
        correct: isCorrect
      };
      _displayStudyAnswer(selectedIdx, isCorrect, true);
    }

    function _displayStudyAnswer(selectedIdx, isCorrect, recordProgress) {
      const q = studyModeQuestions[studyModeIndex];
      const presentation = _studyPresentations[studyModeIndex];
      const revision = _studyRevisions[studyModeIndex];
      if (recordProgress && (_studyConsultationOnly || revision?.historical)) return;
      const referenceCards = revision?.references || refsDB;

      if (recordProgress) {
        const previousCorrect = studyModeCorrect, previousWrong = studyModeWrong;
        const previousAxisStats = _studyAxisStats;
        const answers = _studyAnswers, questions = studyModeQuestions;
        const index = studyModeIndex, binding = _studyProgressBinding;
        const candidateAxisStats = { ...previousAxisStats };
        if (isCorrect) studyModeCorrect++;
        else studyModeWrong++;
        if (q.cat) {
          candidateAxisStats[q.cat] = { ...(previousAxisStats[q.cat] || { correct: 0, wrong: 0 }) };
          candidateAxisStats[q.cat][isCorrect ? 'correct' : 'wrong']++;
        }
        _studyAxisStats = candidateAxisStats;
        if (!_saveStudyState()) {
          answers[index] = null;
          if (_studyAnswers !== answers || studyModeQuestions !== questions || studyModeIndex !== index || _studyProgressBinding !== binding) return;
          studyModeCorrect = previousCorrect;
          studyModeWrong = previousWrong;
          _studyAxisStats = previousAxisStats;
          _studyConsultationOnly = true;
          studyModeActive = false;
          document.querySelectorAll('.study-option-btn').forEach(btn => { btn.disabled = true; });
          const feedback = document.getElementById('studyFeedback');
          feedback.style.display = 'block';
          feedback.innerHTML = '<p role="alert">Não foi possível salvar esta resposta. Recarregue para continuar.</p>';
          return;
        }
        updateSRData(q.qid, isCorrect);
        try { _studyProgressStorage().setItem('nq_last_study', Date.now().toString()); }
        catch (e) { console.warn('[NQ] Last study activity could not be saved', e); }
        if (typeof trackQuestionAnswer === 'function') trackQuestionAnswer(q, isCorrect, 0);
        // A mesma descoberta da Jornada, só depois de persistir a resposta atual.
        if (isCorrect && revision && !revision.historical && !window.isProgressSandbox?.() &&
            _studyBindingCurrent(binding) && typeof _unlockRefsFromQuestion === 'function') {
          const keys = Array.isArray(q.refs) ? q.refs.filter(key =>
            Object.prototype.hasOwnProperty.call(referenceCards, key)) : [];
          _unlockRefsFromQuestion(keys, _studyQuestionId(q));
        }
        document.getElementById('studyCorrect').textContent = studyModeCorrect;
        document.getElementById('studyWrong').textContent = studyModeWrong;
      }
      
      // Desabilitar botões
      document.querySelectorAll('.study-option-btn').forEach((btn, idx) => {
        btn.disabled = true;
        btn.style.cursor = 'default';
        btn.onmouseover = null;
        btn.onmouseout = null;
        btn.classList.toggle('is-correct', idx === presentation.a);
        btn.classList.toggle('is-wrong', idx === selectedIdx && !isCorrect);
        btn.classList.toggle('is-chosen', idx === selectedIdx);
        

      });

      // Feedback visual e tátil
      let clickedBtn = document.querySelectorAll('.study-option-btn')[selectedIdx];
      let x, y;
      if (clickedBtn && typeof clickedBtn.getBoundingClientRect === 'function') {
        const rect = clickedBtn.getBoundingClientRect();
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
      }

      if (recordProgress && !window.NQExperience?.study && isCorrect) {
        if (typeof window.showFloatingFeedback === 'function') {
          window.showFloatingFeedback('✓ Correto!', true, x, y);
        }
        if (typeof window.triggerHapticFeedback === 'function') {
          window.triggerHapticFeedback('correct');
        }
      } else if (recordProgress && !window.NQExperience?.study) {
        if (typeof window.showFloatingFeedback === 'function') {
          window.showFloatingFeedback('✗ Incorreto', false, x, y);
        }
        if (typeof window.triggerHapticFeedback === 'function') {
          window.triggerHapticFeedback('wrong');
        }
      }
      
      // Botão de mentor (apenas em erros)
      let mentorBtnInner = '';
      if (!isCorrect && !revision?.historical && !_studyConsultationOnly) {
        if (_canAskMentor()) {
          mentorBtnInner = `<button class="btn ghost" style="font-size:0.78rem;padding:7px 16px;margin:0;" data-action="openMentorModal" data-pass-this="1">
                🔮 Consultar Oráculo
               </button>`;
        } else {
          mentorBtnInner = `<div style="font-size:0.75rem;color:var(--txt-dim);margin:0;">Limite diário de perguntas atingido. ${AI_RESET_NOTICE}</div>`;
        }
      }

      // Mostrar feedback
      const feedback = document.getElementById('studyFeedback');
      const sources = (q.refs || []).map(key => {
        const card = referenceCards[key];
        const source = window.NQLibraryCatalog?.questionSource?.(key, card);
        if (!source) return window.NQLibraryCatalog || !card?.label ? '' : `<span class="nq-study-source-link">${escapeHtml(card.label)}</span>`;
        return `<a href="${escapeHtml(source.href)}" title="${escapeHtml(source.title)}" target="_blank" rel="noopener noreferrer" class="nq-study-source-link">🔗 ${escapeHtml(card.label)}</a>`;
      }).join('');
      feedback.style.display = 'block';
      feedback.innerHTML = `
        <section class="nq-study-feedback-card ${isCorrect ? 'is-correct' : 'is-wrong'}">
          <div class="nq-study-feedback-title">
            ${isCorrect ? '✓ Correto!' : '✗ Incorreto'}
          </div>
          <div class="nq-study-feedback-copy">
            ${escapeHtml(presentation.e || 'A resposta correta é a alternativa ' + String.fromCharCode(65 + presentation.a) + '.')}
          </div>
          ${sources ? `<div class="nq-study-feedback-sources">${sources}</div>` : ''}
        </section>
        <div class="nq-study-feedback-actions">
          ${mentorBtnInner}
          <button class="btn gold" data-action="nextStudyQuestion" style="margin:0;">
            ${studyModeIndex + 1 < studyModeQuestions.length ? 'Próxima Questão' : 'Ver Resultados'}
          </button>
        </div>
      `;

      // Apenas na resposta recém-gravada. Retomar uma correção não cria outra reflexão.
      if (recordProgress && !isCorrect && !window.isProgressSandbox?.() && typeof renderErrorReflection === 'function') {
        const binding = _studyProgressBinding, answer = _studyAnswers[studyModeIndex], saved = _studySavedRaw;
        renderErrorReflection(_studyQuestionId(q), answer.authoredChoice, {
          feedback,
          isCurrent: () => {
            if (!studyModeActive || _studyConsultationOnly || _studyProgressBinding !== binding ||
                !_studyBindingCurrent(binding) || _studyAnswers[studyModeIndex] !== answer ||
                _studySavedRaw !== saved) return false;
            try { return _studyProgressStorage().getItem(STUDY_SAVE_KEY) === saved; }
            catch { return false; }
          }
        });
      }

      // Guardar questão atual para o mentor
      if (!revision?.historical && !_studyConsultationOnly) {
        const binding = _studyProgressBinding;
        window.setMentorQuestion({
          source: 'study', qid: _studyQuestionId(q), q: presentation.q,
          opts: presentation.o, ans: presentation.a, exp: presentation.e, chosen: selectedIdx,
          isCurrent: () => _studyBindingCurrent(binding) && studyModeActive &&
            studyModeQuestions[studyModeIndex] === q && _studyPresentations[studyModeIndex] === presentation &&
            !_studyConsultationOnly && !_studyRevisions[studyModeIndex]?.historical
        });
      }

      _watchStudyFeedbackReflow(feedback);
      if (recordProgress) {
        feedback.focus({ preventScroll: true });
        feedback.scrollIntoView({ block: 'start' });
        playSound(isCorrect ? 'correct' : 'wrong');
      }
    }
    
    let _loadingStudyNext = false;
    function nextStudyQuestion() {
      if (_loadingStudyNext || !_studyBindingCurrent() || !studyModeActive) return;
      _loadingStudyNext = true;
      const binding = _studyProgressBinding;
      setTimeout(() => { if (_studyBindingCurrent(binding)) _loadingStudyNext = false; }, 400);

      const nextIndex = studyModeIndex + 1;
      if (!_studyConsultationOnly && !_saveStudyState(nextIndex)) {
        _toast('Não foi possível salvar o avanço. Tente novamente ou recarregue para conferir o estudo salvo.', 'warning');
        return;
      }
      studyModeIndex = nextIndex;
      renderStudyQuestion();
      const area = document.getElementById('studyQuestionArea');
      const focusTarget = area?.querySelector('#studyResultsTitle') || area;
      focusTarget?.setAttribute('tabindex', '-1');
      focusTarget?.focus({ preventScroll: true });
      area?.scrollIntoView({ block: 'start' });
    }
    
    function showStudyModeResults() {
      const total = studyModeQuestions.length;
      const accuracy = total > 0 ? Math.round((studyModeCorrect / total) * 100) : 0;
      document.querySelector('#studyModePage [data-action="exitStudyMode"]')?.replaceChildren(document.createTextNode("Voltar"));

      document.getElementById("studyProgress").textContent = total;
      const area = document.getElementById('studyQuestionArea');
      area.removeAttribute('aria-label');
      area.setAttribute('aria-labelledby', 'studyResultsTitle');
      area.innerHTML = `
        <div class="nq-study-results">
          <h2 id="studyResultsTitle">Estudo concluído</h2>
          <p class="nq-study-result-intro">Confira seu resultado e os eixos praticados nesta sessão.</p>
          <dl class="nq-study-result-metrics">
            <div><dt>Questões</dt><dd>${total}</dd></div>
            <div><dt>Acertos</dt><dd>${studyModeCorrect}</dd></div>
            <div><dt>Erros</dt><dd>${studyModeWrong}</dd></div>
            <div><dt>Aproveitamento</dt><dd>${accuracy}%</dd></div>
          </dl>

          ${_buildAxisBarsHtml()}

          ${total > 0 ? `<section id="aiDiagnosisCard" class="ai-diagnosis-card" aria-labelledby="aiDiagnosisTitle" tabindex="-1"></section>` : ''}

          <div style="display:flex;gap:12px;justify-content:center;margin-top:24px;">
            <button class="btn sec" data-action="exitStudyMode">← Voltar</button>
            <button class="btn gold" data-action="restartStudyMode">Estudar Novamente</button>
          </div>
        </div>
      `;

      playSound('victory');

      if (total > 0 && !_studyConsultationOnly) _fetchDiagnosis(total, studyModeCorrect, studyModeWrong, accuracy);
    }

    // ── Diagnóstico da sessão ───────────────────────────────────────────────
    //
    // Antes, uma falha de rede ou do servidor simplesmente APAGAVA o cartão
    // (`card.remove()`): a pessoa não sabia se houve erro ou se não existia
    // diagnóstico. E a cota local era gasta ANTES da chamada — uma falha
    // custava um dos três diagnósticos do dia.
    //
    // Agora cada estado é distinguível (carregando, sem conta, sem cota,
    // recusado pelo servidor, sessão expirada, falha, pronto), a cota local
    // só sobe no sucesso e a recusa do servidor alinha o contador.
    //
    // Um pedido por sessão: o resultado fica guardado pela assinatura da
    // sessão. Redesenhar a tela de resultado reaproveita o que já veio (ou o
    // pedido em andamento) em vez de chamar a IA de novo. Só "Tentar
    // novamente", depois de uma falha, faz um novo pedido.
    const _diagPorSessao = new Map();
    const _studyDiagnosisControllers = new Set();
    let _diagUltimoPedido = null;

    function _retireStudyDiagnosis() {
      _studyDiagnosisControllers.forEach(controller => controller.abort());
      _studyDiagnosisControllers.clear();
      _diagPorSessao.forEach((entry, key) => { if (entry.promessa) _diagPorSessao.delete(key); });
      _diagUltimoPedido = null;
    }

    function _assinaturaDaSessao(correct, wrong) {
      // A distribuição por eixo faz parte da tentativa: o mesmo placar com erros
      // em temas diferentes pede outro diagnóstico.
      const eixos = Object.keys(_studyAxisStats).sort().map(cat => [cat, _studyAxisStats[cat].correct, _studyAxisStats[cat].wrong]);
      return JSON.stringify([studyModeQuestions.map(q => q.qid || q.id || q.q.substring(0, 40)), correct, wrong, eixos]);
    }

    function _desenharDiagnostico(resultado) {
      const card = document.getElementById('aiDiagnosisCard');
      if (!card) return;
      const { estado, texto, motivo } = resultado;
      const cota = !isPremium() && estado !== 'visitante' && estado !== 'limite-seguranca' ? _diagRemainingText() : '';
      const upgrade = `<button type="button" class="mentor-inline-action" data-action="showPaywallModal">faça upgrade para Premium</button>`;
      let corpo = '';
      if (estado === 'carregando') {
        corpo = `<p class="ai-diagnosis-status"><span class="ai-diagnosis-spinner" aria-hidden="true"></span>Analisando os eixos desta sessão…</p>`;
      } else if (estado === 'visitante') {
        corpo = `<p class="ai-diagnosis-status">O diagnóstico de lacunas precisa de uma conta. Crie a sua gratuitamente para receber a análise por IA e treinar seus pontos fracos.</p>
          <div class="ai-diagnosis-actions">
            <button type="button" class="btn gold" data-action="showRegisterFromDiagnosis">Criar conta gratuita</button>
            <button type="button" class="btn sec" data-action="showLoginFromDiagnosis">Entrar</button>
          </div>`;
      } else if (estado === 'limite-seguranca') {
        corpo = `<p class="ai-diagnosis-status">${AI_SAFETY_NOTICE}</p>`;
      } else if (estado === 'sem-cota' || estado === 'recusado') {
        corpo = `<p class="ai-diagnosis-status">Limite diário de ${DIAG_DAILY_LIMIT} diagnósticos atingido. ${AI_RESET_NOTICE}${!isPremium() ? ` Para acessar o banco completo de questões, ${upgrade}.` : ''}</p>`;
      } else if (estado === 'sessao') {
        corpo = `<p class="ai-diagnosis-status">Sua sessão expirou, então o diagnóstico não pôde ser gerado. Entre de novo para recebê-lo.</p>
          <div class="ai-diagnosis-actions"><button type="button" class="btn sec" data-action="showLoginFromDiagnosis">Entrar</button></div>`;
      } else if (estado === 'falha') {
        corpo = `<p class="ai-diagnosis-status ai-diagnosis-erro">${_aiRetryNotice(motivo) || (motivo === 'tempo' ? 'A resposta demorou mais do que o esperado. Você pode tentar novamente.' : 'O diagnóstico não pôde ser gerado agora. Você pode tentar novamente.')}${!isPremium() ? ' Uma nova tentativa pode usar outra consulta do seu limite diário.' : ''}</p>
          <div class="ai-diagnosis-actions"><button type="button" class="btn sec" data-action="tentarDiagnosticoNovamente">Tentar novamente</button></div>`;
      } else if (estado === 'pronto') {
        const weakCats = _getWeakCats();
        corpo = `<div class="ai-diagnosis-body">${_renderMentorMarkdown(texto)}</div>
          ${weakCats.length ? `<div class="ai-diagnosis-actions">
            <button type="button" class="btn reinforcement-btn" data-action="startReinforcementSession">Treinar pontos fracos (${_countReinforcementQuestions(weakCats)} questões)</button>
          </div>` : ''}`;
      }
      card.setAttribute('aria-busy', estado === 'carregando' ? 'true' : 'false');
      card.dataset.estado = estado;
      card.innerHTML = `
        <header class="ai-diagnosis-header">
          <h3 id="aiDiagnosisTitle">Diagnóstico da sessão</h3>
          ${cota ? `<p class="ai-diagnosis-quota">${cota}</p>` : ''}
        </header>
        <div role="status" aria-live="polite">${corpo}</div>`;
    }

    async function _pedirDiagnostico(correct, wrong, accuracy, binding = _studyCaptureBinding(), controller = new AbortController()) {
      const axes = Object.entries(_studyAxisStats).map(([cat, stats]) => {
        const axis = NEFRO_AXES.find(a => a.cat === cat);
        return { name: axis ? axis.label : cat, correct: stats.correct, wrong: stats.wrong };
      });
      try {
        const result = await _withAIRequestDeadline(controller, async check => {
          const _diagToken = (typeof window.getAuthToken === 'function') ? (await window.getAuthToken()) : null;
          check();
          if (!_studyBindingCurrent(binding)) return { estado: 'cancelado' };
          const sentDay = _aiToday();
          const res = await fetch(`${SUPA_URL}/functions/v1/ai-diagnosis`, {
            signal: controller.signal,
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': `Bearer ${_diagToken || SUPA_KEY}` },
            body: JSON.stringify({ axes, totalCorrect: correct, totalWrong: wrong, accuracy }),
          });
          check();
          if (!_studyBindingCurrent(binding)) return { estado: 'cancelado' };
          if (res.status === 429 || res.status === 503) {
            const body = await _aiResponseBody(res);
            check();
            if (!_studyBindingCurrent(binding)) return { estado: 'cancelado' };
            const day = _aiQuotaDay(body, sentDay);
            const estado = _aiRefusal(res.status, body, day);
            if (_aiRetryNotice(estado)) return { estado: 'falha', motivo: estado };
            if (estado) return { estado, diaLimite: day };
          }
          if (res.status === 401) return { estado: 'sessao' };
          if (!res.ok) throw new Error('HTTP ' + res.status);
          const data = await res.json();
          check();
          if (!_studyBindingCurrent(binding)) return { estado: 'cancelado' };
          if (!data?.diagnosis) throw new Error('empty');
          return { estado: 'pronto', texto: data.diagnosis, day: _aiQuotaDay(data, sentDay) };
        });
        if (!_studyBindingCurrent(binding) || controller.signal.aborted) return { estado: 'cancelado' };
        if (result.estado === 'recusado') _esgotarDiagQuotaLocal(result.diaLimite);
        if (result.estado === 'pronto') {
          _incrementDiagQuota(result.day);
          return { estado: 'pronto', texto: result.texto };
        }
        return result;
      } catch (err) {
        if (!_studyBindingCurrent(binding) || (controller.signal.aborted && err?.name !== 'TimeoutError')) return { estado: 'cancelado' };
        _track('error_diagnosis', { msg: String(err) });
        return { estado: 'falha', ...(err?.name === 'TimeoutError' ? { motivo: 'tempo' } : {}) };
      }
    }

    async function _fetchDiagnosis(total, correct, wrong, accuracy, { novaTentativa = false } = {}) {
      const card = document.getElementById('aiDiagnosisCard');
      const binding = _studyCaptureBinding();
      const current = () => _studyBindingCurrent(binding) && card && card === document.getElementById('aiDiagnosisCard');
      if (!current()) return;
      _diagUltimoPedido = { total, correct, wrong, accuracy };

      const isGuest = typeof authUser === 'undefined' || authUser === null;
      if (isGuest) { _desenharDiagnostico({ estado: 'visitante' }); return; }

      const chave = _assinaturaDaSessao(correct, wrong);
      let anterior = _diagPorSessao.get(chave);
      // A recusa expira com o dia UTC. Uma análise já pronta continua válida.
      if (anterior?.diaLimite && anterior.diaLimite !== _aiToday()) anterior = null;
      if (anterior?.promessa) {
        _desenharDiagnostico({ estado: 'carregando' });
        const result = await anterior.promessa;
        if (current()) _desenharDiagnostico(result);
        return;
      }
      // Só uma falha pode ser repetida, e só a pedido.
      if (anterior && !(novaTentativa && anterior.estado === 'falha')) { _desenharDiagnostico(anterior); return; }

      if (!_canRunDiagnosis()) { _desenharDiagnostico({ estado: 'sem-cota' }); return; }

      _desenharDiagnostico({ estado: 'carregando' });
      const controller = new AbortController();
      _studyDiagnosisControllers.add(controller);
      const promessa = _pedirDiagnostico(correct, wrong, accuracy, binding, controller);
      _diagPorSessao.set(chave, { estado: 'carregando', promessa });
      const resultado = await promessa;
      _studyDiagnosisControllers.delete(controller);
      if (!current() || resultado.estado === 'cancelado') return;
      _diagPorSessao.set(chave, resultado);
      _desenharDiagnostico(resultado);
    }

    function tentarDiagnosticoNovamente() {
      const p = _diagUltimoPedido;
      if (!p) return;
      const card = document.getElementById('aiDiagnosisCard');
      const previouslyFocused = document.activeElement;
      const hadFocusInside = card?.contains(previouslyFocused);
      void _fetchDiagnosis(p.total, p.correct, p.wrong, p.accuracy, { novaTentativa: true });
      // O botão some no início do pedido. O cartão permanece no DOM quando a resposta chega.
      if (hadFocusInside && !previouslyFocused.isConnected && document.activeElement === document.body) {
        card.focus({ preventScroll: true });
      }
    }
    window.tentarDiagnosticoNovamente = tentarDiagnosticoNovamente;

    function _getWeakCats() {
      return Object.entries(_studyAxisStats)
        .filter(([, s]) => {
          const total = s.correct + s.wrong;
          return total > 0 && (s.correct / total) < 0.6;
        })
        .map(([cat]) => cat);
    }

    function _countReinforcementQuestions(weakCats) {
      const pool = topics.filter(q => weakCats.includes(q.cat));
      return Math.min(7, pool.length);
    }

    function startReinforcementSession() {
      const weakCats = _getWeakCats();
      if (weakCats.length === 0) {
        _toast('Nenhum ponto fraco identificado — sessão excelente!', 'success');
        return;
      }

      // Filtrar questões das categorias fracas, priorizando revisões pendentes
      const pool = topics.filter(q => weakCats.includes(q.cat));
      const due   = getSRDueQuestions(pool);
      // Se não há revisões pendentes, usa o pool completo
      const source = due.length >= 3 ? due : pool;
      const questions = shuffle(source).slice(0, 7);

      if (questions.length === 0) {
        _toast('Sem questões disponíveis para esses eixos.', 'warning');
        return;
      }

      if (!studyModeActive || studyModeIndex < studyModeQuestions.length) return;
      const intent = { questions, label: 'reforço', title: 'Sessão de reforço' };
      if (!_studyConsultationOnly) intent.completedRaw = _studySavedRaw;
      _requestStudyStart(intent);
    }

    window.startReinforcementSession = startReinforcementSession;
    window.showAxesSelector      = showAxesSelector;
    window.startSRReviewAll      = startSRReviewAll;
    window.startFreeStudyMode    = startFreeStudyMode;
    window.startSRStudyAllMode   = startSRStudyAllMode;
    window.startScheduledSRStudyMode = startScheduledSRStudyMode;
    window.startStudyMode        = startStudyMode;
    window.resumeSavedStudyMode  = resumeSavedStudyMode;
    window.consultSavedStudyRevision = consultSavedStudyRevision;
    window.useCurrentStudyRevision = useCurrentStudyRevision;
    window.viewCurrentStudyRevision = viewCurrentStudyRevision;
    window._studySelectedAxes    = _studySelectedAxes;
    
    function restartStudyMode() {
      if (!_studyBindingCurrent()) return;
      const catalog = _studyRevisionCatalog();
      if (catalog === null) return;
      const current = catalog ? studyModeQuestions.map(q => catalog.current(_studyQuestionId(q), 'study')?.author) : studyModeQuestions;
      if (current.some(q => !q)) return;
      if (!studyModeActive || studyModeIndex < studyModeQuestions.length) return;
      const intent = { questions: shuffle(current), title: 'Estudar novamente' };
      if (!_studyConsultationOnly) intent.completedRaw = _studySavedRaw;
      _requestStudyStart(intent);
    }
    
    function exitStudyMode() {
      _retireStudyDiagnosis();
      resetMentorQuestion();
      const answeredHere = !!document.querySelector('#studyModePage [data-action="nextStudyQuestion"]');
      const isLast = studyModeIndex >= studyModeQuestions.length - 1;
      // Pausar com a última correção aberta guarda a sessão nessa questão:
      // ao voltar, a mesma explicação reaparece e o resultado ainda pode ser aberto.
      const nextIndex = studyModeIndex + (answeredHere && !isLast ? 1 : 0);
      if (_studyConsultationOnly) { /* Read-only consultation preserves the original saved bytes. */ }
      else if (nextIndex >= studyModeQuestions.length) _clearStudyState();
      else _saveStudyState(nextIndex);
      studyModeActive = false;
      document.getElementById('studyModePage')?.remove();
      _restoreStudyOrigin();
      
      // Se não tinha jogo iniciado, mostrar welcome
      if (!state.gameStarted) {
        document.querySelector('.welcome-screen')?.classList.remove('hidden');
        refreshWelcomeSave();
      }
    }

    // ── Oráculo: tela própria, sem reconstruir a questão ao voltar ──────────
    let _mentorOrigemFoco = null;
    let _mentorSurfaceOrigin = null;

    function _mentorContextValid(q = _mentorCurrentQ) {
      return !!q && (typeof q.isCurrent !== 'function' || q.isCurrent());
    }

    function _mentorCaseHTML(q) {
      return `<p class="nq-oracle-case-origin">${q.source === 'study' ? 'Estudo e revisão' : 'Jornada'} · questão respondida</p>
        <h2 id="oracleCaseHeading">Questão em discussão</h2>
        <p class="nq-oracle-question">${escapeHtml(q.q)}</p>
        <ol class="nq-oracle-options">${q.opts.map((option, index) => `<li class="${index === q.ans ? 'is-correct' : ''}">
          <span class="nq-oracle-option-letter" aria-hidden="true">${String.fromCharCode(65 + index)}</span>
          <div>${escapeHtml(option)}${index === q.ans ? '<small>✓ Resposta correta</small>' : ''}${index === q.chosen ? '<small>Sua escolha</small>' : ''}</div>
        </li>`).join('')}</ol>
        ${q.exp ? `<details class="nq-oracle-explanation"><summary>Rever explicação</summary><p>${escapeHtml(q.exp)}</p></details>` : ''}`;
    }

    function openMentorModal(trigger = document.activeElement) {
      if (window.NQGuestJourney?.active) return;
      const q = _mentorCurrentQ;
      if (!_mentorContextValid(q)) { resetMentorQuestion(); return; }
      let view = document.getElementById('oraclePage');
      if (view && !view.hidden) return;
      _mentorOrigemFoco = trigger instanceof HTMLElement ? trigger : null;
      // A rolagem suave do feedback não deve continuar atrás desta tela.
      window.scrollTo({ left: window.scrollX, top: window.scrollY, behavior: 'instant' });

      if (!view) view = _createMentorView(q);
      _mentorSurfaceOrigin = {
        x: window.scrollX, y: window.scrollY, overflow: document.body.style.overflow,
        surfaces: [...document.body.children].filter(el => el instanceof HTMLElement && el !== view &&
          !['SCRIPT', 'STYLE', 'LINK'].includes(el.tagName)).map(el => ({
            el, inert: el.inert, ariaHidden: el.getAttribute('aria-hidden')
          }))
      };
      _mentorSurfaceOrigin.surfaces.forEach(({ el }) => { el.inert = true; el.setAttribute('aria-hidden', 'true'); });
      document.body.style.overflow = 'hidden';
      view.hidden = false;
      view.inert = false;
      const input = view.querySelector('#mentorInput');
      (input && !input.disabled ? input : view.querySelector('button'))?.focus({ preventScroll: true });
    }

    function _createMentorView(q) {
      const isGuest = typeof authUser === 'undefined' || authUser === null;
      const view = document.createElement('section');
      view.id = 'oraclePage';
      view.className = 'nq-oracle-view';
      view.dataset.questionId = String(q.qid || '');
      view.dataset.source = q.source || '';
      view.setAttribute('role', 'main');
      view.setAttribute('aria-labelledby', 'oracleTitle');
      view.innerHTML = `<header class="nq-oracle-heading">
        <button type="button" class="nq-oracle-back" data-action="closeMentorModal"><span aria-hidden="true">←</span> Voltar à questão</button>
        <div><p class="nq-oracle-eyebrow">Aprender com seu raciocínio</p><h1 id="oracleTitle">Oráculo dos Néfrons</h1></div>
        <span class="nq-oracle-seal" aria-hidden="true">✧</span>
      </header>
      <div class="nq-oracle-columns">
        <details class="nq-oracle-case" id="oracleCase">
          <summary>Ver questão e alternativas <span aria-hidden="true">⌄</span></summary>
          <div class="nq-oracle-case-content">${_mentorCaseHTML(q)}</div>
        </details>
        <section id="mentorPanel" class="mentor-panel visible" role="region" aria-label="Conversa com o Oráculo">
        <div class="nq-oracle-chat-heading"><h2>Vamos entender juntos</h2><p>Traga sua dúvida ou explique como chegou à resposta.</p></div>
        <div class="mentor-chat" id="mentorChat" role="log" aria-label="Mensagens da conversa" aria-live="polite" aria-relevant="additions text">
          <p class="nq-oracle-chat-intro">A questão fica ao seu alcance enquanto você conversa. Por onde quer começar?</p>
        </div>
        ${isGuest ? `
          <div class="mentor-access-panel">
            <p>${window.NQExperience?.study
              ? 'Entre na sua conta ou crie uma gratuitamente para salvar seu progresso e tirar dúvidas sobre esta questão com o Oráculo.'
              : 'O Oráculo dos Néfrons precisa de uma conta ativa para analisar suas dúvidas. Crie a sua gratuitamente para salvar o progresso, entrar no ranking e consultar a IA.'}</p>
            <button type="button" class="btn gold" data-action="closeMentorModalAndRegister">Criar conta gratuita</button>
            <span>Já tem conta? <button type="button" class="mentor-inline-action" data-action="closeMentorModalAndLogin">Fazer login</button></span>
          </div>
        ` : `
          <div class="mentor-quota-bar" id="mentorQuotaBar">${_mentorRemainingText()}</div>
          <div class="mentor-input-row">
            <label for="mentorInput">Sua dúvida sobre esta questão</label>
            <textarea id="mentorInput" class="mentor-textarea"
              placeholder="Qual foi seu raciocínio?" rows="2"
              maxlength="400" aria-describedby="oracleInputHint"></textarea>
            <button type="button" class="btn gold mentor-send-btn" data-action="_sendMentorMessage">Enviar</button>
            <small id="oracleInputHint">Enter envia · Shift + Enter cria uma nova linha</small>
          </div>
        `}
        </section>
      </div>`;
      const casePanel = view.querySelector('#oracleCase');
      const mobile = window.matchMedia('(max-width: 760px)');
      const adaptCase = () => { casePanel.open = !mobile.matches; };
      adaptCase();
      mobile.addEventListener('change', adaptCase);
      // O teclado pode encolher apenas a área visível, mantendo o layout intacto.
      // Ajuste só a rolagem do Oráculo e deixe a leitura e o zoom livres.
      const viewport = window.visualViewport;
      const columns = view.querySelector('.nq-oracle-columns');
      const row = view.querySelector('.mentor-input-row');
      let frame = 0;
      function fitComposer() {
        if (view.hidden || !view.isConnected || !row) return;
        const fit = viewport && Math.abs(viewport.scale - 1) < .01;
        view.style.height = fit ? viewport.height + 'px' : '';
        view.style.top = fit ? viewport.offsetTop + 'px' : '';
        const active = document.activeElement;
        if (!row.contains(active) || (viewport && !fit)) return;
        const area = columns.getBoundingClientRect();
        const group = row.getBoundingClientRect();
        // Às vezes só o campo e o envio cabem, sem o rótulo ampliado.
        let target = group;
        if (group.height > area.height) {
          const input = row.querySelector('textarea').getBoundingClientRect();
          const send = row.querySelector('button').getBoundingClientRect();
          target = send.bottom - input.top + 12 <= area.height
            ? { top: input.top - 6, bottom: send.bottom + 6 }
            : active.getBoundingClientRect();
        }
        if (target.bottom > area.bottom) columns.scrollTop += Math.ceil(target.bottom - area.bottom);
        else if (target.top < area.top) columns.scrollTop -= Math.ceil(area.top - target.top);
      }
      function scheduleFit() {
        if (view.hidden || !row) return;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(fitComposer);
      }
      row?.addEventListener('focusin', scheduleFit);
      window.addEventListener('resize', scheduleFit);
      viewport?.addEventListener('resize', scheduleFit);
      viewport?.addEventListener('scroll', scheduleFit);
      const ownKeyboard = event => {
        if (!view.isConnected || view.hidden) return;
        if (event.key === 'Escape') {
          event.preventDefault(); event.stopImmediatePropagation(); closeMentorModal();
        } else if (!(event.target instanceof Node) || !view.contains(event.target)) {
          event.stopImmediatePropagation();
        }
      };
      window.addEventListener('keydown', ownKeyboard, true);
      view._mentorDispose = () => {
        cancelAnimationFrame(frame);
        row?.removeEventListener('focusin', scheduleFit);
        window.removeEventListener('resize', scheduleFit);
        viewport?.removeEventListener('resize', scheduleFit);
        viewport?.removeEventListener('scroll', scheduleFit);
        mobile.removeEventListener('change', adaptCase);
        window.removeEventListener('keydown', ownKeyboard, true);
      };
      view.addEventListener('keydown', (e) => {
        // A tela mantém seu próprio contexto de teclado, sem atalhos da Jornada.
        e.stopPropagation();
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMentorModal(); }
      });
      view.querySelector('#mentorInput')?.addEventListener('keydown', e => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); _sendMentorMessage(); }
      });
      document.body.appendChild(view);
      return view;
    }

    function closeMentorModal(restoreFocus = true) {
      const view = document.getElementById('oraclePage');
      if (!view || view.hidden) return;
      const voltarPara = _mentorOrigemFoco;
      _mentorOrigemFoco = null;
      view.hidden = true;
      view.inert = true;
      const origin = _mentorSurfaceOrigin;
      _mentorSurfaceOrigin = null;
      if (origin) {
        origin.surfaces.forEach(({ el, inert, ariaHidden }) => {
          el.inert = inert;
          if (ariaHidden === null) el.removeAttribute('aria-hidden');
          else el.setAttribute('aria-hidden', ariaHidden);
        });
        document.body.style.overflow = origin.overflow;
        window.scrollTo(origin.x, origin.y);
      }
      if (restoreFocus && voltarPara && voltarPara.isConnected) {
        // A rotação pode trocar o botão da Jornada entre os dois menus.
        const target = !voltarPara.getClientRects().length && voltarPara.matches('[data-action="openOraculoFromJourney"]')
          ? Array.from(document.querySelectorAll('[data-action="openOraculoFromJourney"]')).find(el => el.getClientRects().length)
          : voltarPara;
        target?.focus({ preventScroll: true });
      }
    }

    function resetMentorQuestion() {
      closeMentorModal(false);
      const view = document.getElementById('oraclePage');
      view?._mentorDispose?.();
      view?.remove();
      _mentorRequestController?.abort();
      _mentorRequestController = null;
      _mentorCurrentQ = null;
      _mentorContextKey = null;
      _mentorHistory = [];
      _mentorContextVersion++;
    }

    async function _sendMentorMessage() {
      if (window.NQGuestJourney?.active) return;
      const binding = _studyCaptureBinding();
      const contextVersion = _mentorContextVersion;
      const q = _mentorCurrentQ;
      const input = document.getElementById('mentorInput');
      const chat = document.getElementById('mentorChat');
      if (!input || !chat || input.disabled || document.getElementById('oraclePage')?.hidden) return;
      if (!_mentorContextValid(q)) { resetMentorQuestion(); return; }

      const text = input.value.trim();
      if (!text) return;

      if (!_canAskMentor()) {
        /* O número vinha escrito à mão como 3 — o limite do DIAGNÓSTICO, não o
         * do Oráculo. O contrato real é 5, igual dos dois lados
         * (`MENTOR_DAILY_LIMIT` aqui, `MENTOR_LIMIT` na Edge Function). A
         * barra ao lado já dizia "5/5", então a mesma tela informava dois
         * limites diferentes. Sai da constante para não divergir de novo. */
        _appendMentorMsg(chat, 'system', `Você atingiu o limite diário de ${MENTOR_DAILY_LIMIT} perguntas. ${AI_RESET_NOTICE}`);
        return;
      }

      const sendButton = input.closest('.mentor-panel').querySelector('.mentor-send-btn');
      const restoreInputFocus = document.activeElement === input || document.activeElement === sendButton;
      _appendMentorMsg(chat, 'user', text);
      chat.querySelector('.nq-oracle-chat-intro')?.remove();
      input.value = '';
      input.disabled = true;
      if (sendButton) sendButton.disabled = true;

      const thinkingEl = _appendMentorMsg(chat, 'assistant', 'O Oráculo está preparando uma resposta…');
      thinkingEl.classList.add('mentor-thinking');

      const requestController = new AbortController();
      _mentorRequestController = requestController;
      try {
        const response = await _withAIRequestDeadline(requestController, async check => {
          const _mentorToken = (typeof window.getAuthToken === 'function') ? (await window.getAuthToken()) : null;
          check();
          // A autenticação pode demorar: não enviar se a questão já mudou.
          if (!_studyBindingCurrent(binding) || !_mentorContextValid(q) || contextVersion !== _mentorContextVersion || !input.isConnected) return null;
          const sentDay = _aiToday();
          const res = await fetch(`${SUPA_URL}/functions/v1/ai-mentor`, {
            signal: requestController.signal,
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'apikey': SUPA_KEY, 'Authorization': `Bearer ${_mentorToken || SUPA_KEY}` },
            body: JSON.stringify({
              questionText: q.q,
              options: q.opts,
              correctOption: q.opts?.[q.ans],
              explanation: q.exp,
              userQuestion: text,
              // O servidor aceita até 10 trocas; manda as mais recentes, sempre em pares.
              history: _mentorHistory.slice(-20),
            }),
          });
          check();
          if (!_studyBindingCurrent(binding) || !_mentorContextValid(q) || contextVersion !== _mentorContextVersion || !chat.isConnected) return null;
          const data = await _aiResponseBody(res);
          check();
          return { res, data, day: _aiQuotaDay(data, sentDay) };
        });
        if (!response || requestController.signal.aborted || !_studyBindingCurrent(binding) || !_mentorContextValid(q) || contextVersion !== _mentorContextVersion || !chat.isConnected) return;
        const { res, data, day } = response;
        const refusal = _aiRefusal(res.status, data, day);
        if (refusal) throw Object.assign(new Error(refusal), { refusal, day });
        if (!res.ok || !data?.reply) throw new Error('Oráculo HTTP ' + res.status);

        thinkingEl.classList.remove('mentor-thinking');
        thinkingEl.innerHTML = _renderMentorMarkdown(data.reply);

        // Update history for multi-turn
        _mentorHistory.push({ role: 'user', content: text });
        _mentorHistory.push({ role: 'assistant', content: data.reply });

        _incrementMentorQuota(day);

        const quotaBar = document.getElementById('mentorQuotaBar');
        if (quotaBar) quotaBar.textContent = _mentorRemainingText();

        // Update the mentor button in feedback if quota exhausted
        if (!_canAskMentor()) {
          const trigger = document.querySelector('[data-action="openMentorModal"]');
          if (q.source === 'study' && trigger && _mentorOrigemFoco === trigger) {
            _mentorOrigemFoco = trigger.closest('.nq-study-feedback-actions')
              ?.querySelector('[data-action="nextStudyQuestion"]') || _mentorOrigemFoco;
          }
          trigger?.remove();
        }
      } catch (err) {
        if (!_studyBindingCurrent(binding) || !_mentorContextValid(q) || contextVersion !== _mentorContextVersion || (requestController.signal.aborted && err?.name !== 'TimeoutError')) return;
        _track('error_mentor_send', { msg: String(err) });
        // Keep the failed question ready to edit or send again in this context.
        if (input.isConnected && !input.value) input.value = text;
        thinkingEl.classList.remove('mentor-thinking');
        const retryNotice = _aiRetryNotice(err?.refusal);
        if (err?.refusal === 'limite-seguranca') {
          thinkingEl.textContent = AI_SAFETY_NOTICE;
          const bar = document.getElementById('mentorQuotaBar');
          if (bar) bar.textContent = '';
        } else if (retryNotice) {
          thinkingEl.textContent = retryNotice;
          const bar = document.getElementById('mentorQuotaBar');
          if (bar) bar.textContent = _mentorRemainingText();
        } else if (err?.refusal === 'recusado') {
          // A recusa do servidor é a fonte: alinha o contador local antes de
          // desenhar, senão a barra segue prometendo perguntas que não há.
          _esgotarMentorQuotaLocal(err.day);
          thinkingEl.innerHTML = `Limite diário atingido. ${AI_RESET_NOTICE} <button type="button" class="mentor-inline-action" data-action="closeMentorModalAndUpgrade">Faça upgrade para Premium</button> para acessar o banco completo de questões.`;
        } else {
          thinkingEl.textContent = (err?.name === 'TimeoutError'
            ? 'A resposta demorou mais do que o esperado. Sua dúvida foi preservada. Tente novamente quando quiser.'
            : 'Oráculo indisponível no momento. Tente novamente em instantes.') +
            (!isPremium() ? ' Uma nova tentativa pode usar outra pergunta do limite diário.' : '');
        }
        thinkingEl.style.color = '#fb7185';
      } finally {
        if (_mentorRequestController === requestController) _mentorRequestController = null;
        input.disabled = false;
        if (sendButton) sendButton.disabled = false;
        if (_studyBindingCurrent(binding) && _mentorContextValid(q) && contextVersion === _mentorContextVersion &&
            input.isConnected && !document.getElementById('oraclePage')?.hidden && restoreInputFocus &&
            (document.activeElement === document.body || document.activeElement === input || document.activeElement === sendButton)) {
          input.focus({ preventScroll: true });
        }
      }
    }

    function _appendMentorMsg(chat, role, text) {
      const el = document.createElement('div');
      el.className = `mentor-msg mentor-msg-${role}`;
      el.textContent = text;
      chat.appendChild(el);
      chat.scrollTop = chat.scrollHeight;
      return el;
    }

    function closeMentorModalAndRegister() {
      closeMentorModal(false);
      if (typeof window.openAuthModal === 'function') {
        window.openAuthModal();
        if (typeof window.switchAuthTab === 'function') window.switchAuthTab('cadastrar');
      }
    }
    function closeMentorModalAndLogin() {
      closeMentorModal(false);
      if (typeof window.openAuthModal === 'function') {
        window.openAuthModal();
        if (typeof window.switchAuthTab === 'function') window.switchAuthTab('entrar');
      }
    }
    function showRegisterFromDiagnosis() {
      if (typeof window.openAuthModal === 'function') {
        window.openAuthModal();
        if (typeof window.switchAuthTab === 'function') window.switchAuthTab('cadastrar');
      }
    }
    function showLoginFromDiagnosis() {
      if (typeof window.openAuthModal === 'function') {
        window.openAuthModal();
        if (typeof window.switchAuthTab === 'function') window.switchAuthTab('entrar');
      }
    }

    function closeMentorModalAndUpgrade() {
      closeMentorModal(false);
      if (typeof window.showPaywallModal === 'function') window.showPaywallModal();
    }
    window.closeMentorModalAndUpgrade = closeMentorModalAndUpgrade;

    // Expose to dispatcher
    window.openMentorModal   = openMentorModal;
    window.closeMentorModal  = closeMentorModal;
    window._sendMentorMessage = _sendMentorMessage;
    window.resetMentorQuestion = resetMentorQuestion;
    window.setMentorQuestion = function(q) {
      const opts = q?.opts || q?.o;
      const ans = q?.ans ?? q?.a;
      if (!q || typeof q.q !== 'string' || !Array.isArray(opts) || !Number.isInteger(ans) || ans < 0 || ans >= opts.length) {
        resetMentorQuestion(); return;
      }
      const normalized = { ...q, qid: q.qid ?? q.id, opts: [...opts], ans, exp: q.exp ?? q.e ?? '' };
      const key = JSON.stringify([normalized.source || '', normalized.qid ?? '', normalized.q, opts, ans, normalized.exp, normalized.chosen]);
      if (!_mentorContextValid() || key !== _mentorContextKey) resetMentorQuestion();
      _mentorCurrentQ = normalized;
      _mentorContextKey = key;
    };
    window.closeMentorModalAndRegister = closeMentorModalAndRegister;
    window.closeMentorModalAndLogin = closeMentorModalAndLogin;
    window.showRegisterFromDiagnosis = showRegisterFromDiagnosis;
    window.showLoginFromDiagnosis = showLoginFromDiagnosis;

    // O estudo anterior não pode gravar progresso nem reabrir um painel de outro perfil.
    function _retireStudyContext() {
      resetMentorQuestion();
      _retireStudyDiagnosis();
      _diagPorSessao.clear();
      _diagUltimoPedido = null;
      studyModeActive = false;
      studyModeQuestions = [];
      _studyPresentations = [];
      _studyAnswers = [];
      _studyRevisions = [];
      _studyReturnDashboard = null;
      _studyOriginalRaw = null;
      _studyConsultationOnly = false;
      _studyResumeSelections.clear();
      _studySelectionRaw = null;
      _studySavedRaw = null;
      studyModeIndex = 0;
      _studyAxisStats = {};
      _loadingStudyNext = false;
      _studySelectedAxes.clear();
      document.querySelectorAll('.study-mode-popup, #studyModePage, #studyRevisionHold, .stats-popup').forEach(element => element.remove());
      _restoreStudyOrigin(false);
    }

    window._retireStudyOnOwnerChange = () => {
      // O plano pode estar aberto antes de existir uma sessão de estudo.
      closeWeakPointPlan(false);
      if (_studyProgressBinding || _studySurfaceOrigin || _studyReturnDashboard) _retireStudyContext();
    };

    window.NQPilot?.onContextChange(() => {
      closeWeakPointPlan(false);
      studyModeCorrect = 0;
      studyModeWrong = 0;
      _retireStudyContext();
    });
