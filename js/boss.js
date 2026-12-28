// NefroQuest — Boss Battle (Confronto Final), Character Selection
// Plain script — shares global scope with game.js

    // ============================================================
    //  CONFRONTO FINAL — BOSS BATTLE MODE
    //  Ativa quando o jogador tem >= 90 acertos corretos
    //  As últimas 10 questões certas derrotam o Arqui-Nefromante
    // ============================================================

    const BOSS_START_CORRECT = 90;   // a partir deste acerto começa a batalha
    const BOSS_END_CORRECT   = 100;  // total de acertos para vencer

    /** Verifica se estamos na fase de Confronto Final */
    function isBossBattle() {
      return state.gameStarted &&
             state.correctTotal >= BOSS_START_CORRECT &&
             !state.gameCompleted;
    }

    /** Quantos ataques foram desferidos no boss (0-10) */
    function getBossProgress() {
      return Math.max(0, Math.min(10, state.correctTotal - BOSS_START_CORRECT));
    }

    /** HP do boss em % (100% → 0%) */
    function getBossHP() {
      return Math.max(0, 100 - getBossProgress() * 10);
    }

    function _getBossNarrText(progress) {
      if (progress >= 9) return '"Não... é impossível! Você vai acabar comigo!"';
      if (progress >= 6) return '"Sua sabedoria me corrói... mas a Uremia Eterna não será derrotada!"';
      if (progress >= 3) return '"Você ousou ferir-me com o conhecimento... Mas seu fim se aproxima!"';
      return '"Após noventa batalhas, você chega ao Trono da Uremia. O Arqui-Nefromante ergue-se diante de você."';
    }

    function syncBossArenaPresentation() {
      try {
        window.NQBossArena?.sync();
      } catch (error) {
        console.warn('[NQ] Boss presentation update skipped', error);
      }
    }

    /**
     * Atualiza TODA a UI do Confronto Final.
     * Chamada após renderQuestion() e após cada resposta.
     */
    function updateBossUI() {
      const inBoss = isBossBattle();

      // ── Modo no body ──
      document.body.classList.toggle('boss-battle-mode', inBoss);
      // Classe especial para as últimas 10 questões (arqui-nefromante-final)
      document.body.classList.toggle('arqui-nefromante-final', inBoss);

      // ── Elementos boss ──
      const elHpBox          = document.getElementById('bossHpContainer');
      const elQNum           = document.getElementById('bossQuestionNum');
      const elBattleScene    = document.getElementById('bossBattleScene');
      const elPartyPanel     = document.getElementById('bossPartyPanel');
      const elHint           = document.getElementById('golpeFinalHint');
      const elStarsTop       = document.getElementById('finalMeterStarsTop');
      const elTitleMobile    = document.getElementById('arquiBossTitleMobile');
      const isMobile         = window.matchMedia('(max-width: 768px)').matches;
      const isArqui          = document.body.classList.contains('arqui-nefromante-final');
      const show = (el, v, disp) => { if(el) el.style.display = v ? (disp||'') : 'none'; };

      show(elHpBox,       inBoss);
      show(elQNum,        inBoss);
      // No modo arqui-nefromante-final, a cena de batalha fica oculta (heróis no painel esquerdo)
      show(elBattleScene, inBoss && !isArqui, 'flex');
      show(elPartyPanel,  false); // oculto — substituído por hero+equip+log no painel esquerdo
      show(elHint,        inBoss);
      // Estrelas no topo: no mobile arqui-nefromante-final ficam abaixo da HP bar (via CSS order)
      // Estrelas no topo: ocultar no desktop arqui-nefromante-final (as estrelas ficam dentro da barra HP)
      show(elStarsTop,    inBoss && !(isArqui && !isMobile), 'flex');
      // Título mobile: visível apenas no mobile em modo arqui-nefromante-final
      show(elTitleMobile, inBoss && isArqui && isMobile);

      if (!inBoss) {
        // Garante que elementos boss ficam ocultos fora do boss mode
        const nb = document.getElementById('bossNarrativeBox');
        const bl = document.getElementById('bossLogSection');
        const mc = document.getElementById('finalMeterContainer');
        const sd = document.getElementById('arquiStarsDesktop');
        const sm = document.getElementById('arquiStarsMobile');
        if (nb) nb.style.display = 'none';
        if (bl) bl.style.display = 'none';
        if (mc) mc.style.display = 'none';
        if (sd) sd.style.display = 'none';
        if (sm) sm.style.display = 'none';
        document.body.classList.remove('boss-battle-mode', 'arqui-nefromante-final');
        syncBossArenaPresentation();
        return;
      }

      const progress = getBossProgress();
      const hp       = getBossHP();

      // ── Narrativa do boss (painel esquerdo) ──
      const bossNarr = document.getElementById('bossNarrativeBox');
      if (bossNarr) {
        bossNarr.innerHTML = `
          <h3>☠ Confronto Final</h3>
          <p id="bossNarrText">${_getBossNarrText(progress)}</p>`;
      }

      // ── Log de batalha (painel esquerdo) ──
      const bossLogEl = document.getElementById('bossLogEntries');
      if (bossLogEl && state.bossLog && state.bossLog.length) {
        bossLogEl.innerHTML = [...state.bossLog].reverse()
          .slice(0, 12)
          .map(e => `<div class="boss-log-entry ${e.cls}">${e.txt}</div>`)
          .join('');
      }

      // ── HP Bar ──
      const hpFill  = document.getElementById('bossHpFill');
      const hpPct   = document.getElementById('bossHpPct');
      if (hpFill) hpFill.style.width = hp + '%';
      if (hpPct)  hpPct.textContent = `HP ${hp}%`;
      const hpTrack = document.getElementById('bossHpTrack');
      if (hpTrack) {
        hpTrack.setAttribute('role', 'progressbar');
        hpTrack.setAttribute('aria-label', 'Vida do Arqui-Nefromante');
        hpTrack.setAttribute('aria-valuemin', '0');
        hpTrack.setAttribute('aria-valuemax', '100');
        hpTrack.setAttribute('aria-valuenow', String(hp));
        hpTrack.setAttribute('aria-valuetext', `HP ${hp}%, ${progress} de 10 golpes concluídos`);
      }

      // Muda cor da barra conforme HP diminui
      if (hpFill) {
        hpFill.classList.toggle('boss-hp-fill--high', hp > 60);
        hpFill.classList.toggle('boss-hp-fill--med',  hp > 30 && hp <= 60);
        hpFill.classList.toggle('boss-hp-fill--low',  hp <= 30);
      }

      // ── Contador de questão ──
      const qNum = progress + 1;
      if (elQNum) {
        elQNum.textContent = progress >= 10
          ? 'FASE FINAL 10/10 — VITÓRIA!'
          : `FASE FINAL ${qNum}/10`;
      }

      // ── Botão Próxima: mantém o título normal "Próxima Carta" também no Confronto Final ──
      const nextBtn = document.getElementById('nextBtn');
      if (nextBtn) nextBtn.textContent = 'Próxima pergunta';

      // ── Hint do botão ──
      if (elHint) {
        elHint.textContent = hp <= 10
          ? 'VITÓRIA GARANTIDA COM RESPOSTA CORRETA'
          : 'ATIVADO APÓS SELECIONAR A RESPOSTA CORRETA';
        elHint.classList.toggle('boss-hint--critical', hp <= 10);
      }

      // ── Medidor de estrelas (topo da página) ──
      const buildStars = (container) => {
        if (!container) return;
        container.setAttribute('role', 'img');
        container.setAttribute('aria-label', `${progress} de 10 golpes concluídos`);
        container.innerHTML = '';
        for (let i = 0; i < 10; i++) {
          const s = document.createElement('span');
          const isLastAndFilled = (i === 9 && progress >= 10);
          if (isLastAndFilled) {
            s.className = 'final-star star-last-gold';
          } else if (i < progress) {
            s.className = 'final-star filled';
          } else {
            s.className = 'final-star';
          }
          s.textContent = '★';
          s.setAttribute('aria-hidden', 'true');
          container.appendChild(s);
        }
      };
      buildStars(elStarsTop);

      // ── Medidor de estrelas mobile (abaixo da HP bar) — oculto no arqui-nefromante-final (stars vão dentro da barra) ──
      const elStarsMobile = document.getElementById('arquiStarsMobile');
      if (elStarsMobile) {
        show(elStarsMobile, false);
      }

      // ── Medidor de estrelas desktop (abaixo da HP bar) ──
      const elStarsDesktop = document.getElementById('arquiStarsDesktop');
      if (elStarsDesktop) {
        buildStars(elStarsDesktop);
      }

      // ── Estrelas HP dentro da barra (desktop e mobile no modo arqui-nefromante-final) ──
      const elHpStarsDesktop = document.getElementById('arquiHpStarsDesktop');
      const elHpTrack = document.getElementById('bossHpTrack');
      if (elHpStarsDesktop && isArqui) {
        // Atualiza a largura do fundo roxo via CSS custom property (100% → 0% conforme progress)
        const hpWidthPct = Math.max(0, 100 - (progress * 10));
        if (elHpTrack) elHpTrack.style.setProperty('--hp-width', hpWidthPct + '%');
        // Renderiza as 10 estrelas + label HP dentro da barra
        elHpStarsDesktop.innerHTML = '';
        // Label HP à esquerda
        const hpLbl = document.createElement('span');
        hpLbl.style.cssText = 'font-family:"Philosopher",sans-serif;font-size:0.72rem;font-weight:700;color:#e9d5ff;letter-spacing:1.5px;position:relative;z-index:2;white-space:nowrap;margin-right:6px;text-shadow:0 0 8px rgba(216,180,254,0.9),0 0 16px rgba(168,85,247,0.6);';
        hpLbl.textContent = 'HP ' + hpWidthPct + '%';
        elHpStarsDesktop.appendChild(hpLbl);
        // Estrelas
        for (let i = 0; i < 10; i++) {
          const s = document.createElement('span');
          s.className = 'arqui-hp-star';
          if (i < progress) {
            s.classList.add('filled');
            if (i === progress - 1) s.classList.add('last-filled');
          }
          s.textContent = '★';
          elHpStarsDesktop.appendChild(s);
        }
      }

      // ── Medidor de estrelas (fundo do painel direito) ──
      const elStarsBottom = document.getElementById('finalMeterStars');
      const elMeterContainer = document.getElementById('finalMeterContainer');
      show(elMeterContainer, inBoss);
      buildStars(elStarsBottom);

      const meterResult = document.getElementById('finalMeterResult');
      if (meterResult) {
        if (progress >= 10) {
          meterResult.textContent = 'FINALIZADO';
          meterResult.classList.add('meter-result--active');
        } else if (hp <= 10) {
          meterResult.textContent = 'VITÓRIA GARANTIDA';
          meterResult.classList.add('meter-result--active');
        } else {
          meterResult.textContent = '';
          meterResult.classList.remove('meter-result--active');
        }
      }
      const meterHint = document.getElementById('finalMeterHint');
      if (meterHint) meterHint.textContent = 'ATIVADO APÓS A RESPOSTA CORRETA';

      // ── Boss image swap ──
      const bossImgEl      = document.getElementById('arquiBossImgEl');
      const bossGolpeText  = document.getElementById('bossGolpeFinalText');
      const bossImgWrapEl  = bossImgEl ? bossImgEl.closest('.boss-img-wrap') : null;
      if (bossImgEl && bossGolpeText) {
        if (progress >= 9) {
          // Última questão: esconde imagem, mostra "GOLPE FINAL"
          if (bossImgWrapEl) bossImgWrapEl.style.display = 'none';
          bossGolpeText.style.display = 'flex';
          // Popup battle_final — exibe apenas uma vez
          if (!state.battleFinalShown) {
            state.battleFinalShown = true;
            setTimeout(() => showBattleFinalPopup(), 200);
          }
        } else if (progress === 8) {
          // Penúltima questão: mostra clash_final
          if (bossImgWrapEl) bossImgWrapEl.style.display = '';
          bossGolpeText.style.display = 'none';
          if (bossImgEl.getAttribute('src') !== 'assets/clash_final.png') {
            bossImgEl.src = 'assets/clash_final.png';
            bossImgEl.style.objectPosition = 'center center';
          }
        } else {
          // Questões normais: mostra nefromancer
          if (bossImgWrapEl) bossImgWrapEl.style.display = '';
          bossGolpeText.style.display = 'none';
          if (bossImgEl.getAttribute('src') !== 'assets/nefromancer.png') {
            bossImgEl.src = 'assets/nefromancer.png';
            bossImgEl.style.objectPosition = 'center 30%';
          }
        }
      }

      // ── Heróis na party panel, battle scene e strip mobile ──
      const heroData = {
        nephros:    { party: 'partyHero1Img', battle: 'battleHero1', strip: 'arquiStripHero1', folder: 'clerigo_renal',        ext: 'webp' },
        aquaria:    { party: 'partyHero2Img', battle: 'battleHero2', strip: 'arquiStripHero2', folder: 'maga_metabolica',      ext: 'webp' },
        glomerulus: { party: 'partyHero3Img', battle: 'battleHero3', strip: 'arquiStripHero3', folder: 'guerreiro_glomerular', ext: 'webp' }
      };
      const selChar = state.character;
      const lv = Math.min(state.level, 10);

      Object.entries(heroData).forEach(([key, info]) => {
        const isSelected = (key === selChar);
        const lvToUse = isSelected ? lv : Math.min(lv, 5);
        const src = `assets/classes-cinema/${info.folder}/nivel_${String(lvToUse).padStart(2, '0')}.${info.ext}?v=15.85`;

        const partyEl  = document.getElementById(info.party);
        const battleEl = document.getElementById(info.battle);
        const stripEl  = document.getElementById(info.strip);
        if (partyEl) {
          partyEl.src = src;
          partyEl.classList.toggle('hero-selected', isSelected);
        }
        if (battleEl) {
          battleEl.src = src;
          battleEl.classList.toggle('hero-selected', isSelected);
        }
        if (stripEl) {
          stripEl.src = src;
          stripEl.classList.toggle('hero-selected', isSelected);
        }
      });

      // Estado crítico de HP
      document.body.classList.toggle('boss-hp-critical', hp <= 30);

      // ── Imagem boss retangular desktop: troca para batalha na questão 9 (progress === 8) ──
      const arquiBossImgEl = bossImgEl; // reutiliza o querySelector já feito acima (L-7)
      if (arquiBossImgEl && isArqui) {
        if (progress >= 9) {
          arquiBossImgEl.src = 'assets/battle_final.webp';
          arquiBossImgEl.style.objectPosition = 'center top';
          arquiBossImgEl.style.clipPath = 'inset(0 0 9% 0)';
        } else {
          arquiBossImgEl.src = 'assets/nefromancer.png';
          arquiBossImgEl.style.objectPosition = 'center 30%';
        }
      }

      // ── Popup Golpe Final na última questão (progress === 9 = questão 10/10) ──
      if (progress === 9 && isArqui) {
        const popup = document.getElementById('arquiQ9Popup');
        if (popup && !popup._shown) {
          popup._shown = true;
          popup.style.display = 'flex';
        }
      }
      // Presentation reads the native HUD after its authoritative updates.
      syncBossArenaPresentation();
    }

    /**
     * Injeta os ícones de letra (A/B/C/D) nas opções em boss mode.
     * Deve ser chamada APÓS renderQuestion() preencher as options.
     */
    function applyBossOptionBadges() {
      // No modo arqui-nefromante-final: garantir que o prefixo A) B) C) D)
      // esteja no texto como texto simples (igual página normal), sem badge circular
      if (!isBossBattle()) return;
      const opts = document.querySelectorAll('#options .option');
      const letters = ['A','B','C','D'];
      opts.forEach((btn, i) => {
        // Remover badge circular caso exista de execução anterior
        btn.querySelectorAll('.boss-letter-badge').forEach(b => b.remove());
        // Garantir que o texto já começa com "A) " — se foi removido, restaurar
        const textNode = [...btn.childNodes].find(n => n.nodeType === 3);
        if (textNode) {
          const prefix = (letters[i] || String.fromCharCode(65+i)) + ') ';
          if (!textNode.textContent.trim().startsWith(prefix.trim())) {
            textNode.textContent = prefix + textNode.textContent.replace(/^[A-D]\)\s*/, '');
          }
        }
      });
    }

    /**
     * Anima a estrela recém-conquistada com efeito "pop".
     * Chamado após acerto correto em boss mode.
     */
    function animateLastBossStar() {
      if (!isBossBattle()) return;
      const progress = getBossProgress();   // já foi incrementado
      const idx = progress - 1;
      // Anima nas três barras (topo, fundo e mobile)
      ['finalMeterStarsTop', 'finalMeterStars', 'arquiStarsMobile', 'arquiStarsDesktop'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const stars = el.querySelectorAll('.final-star');
        if (stars[idx]) {
          stars[idx].classList.add('pop');
          setTimeout(() => stars[idx]?.classList.remove('pop'), 600);
        }
      });
    }

    // ── Demo / Preview mode ─────────────────────────────────────

    /**
     * Inicia diretamente o Confronto Final para revisão rápida.
     * Usa o primeiro personagem, seta correctTotal=90 e salta para o jogo.
     */
    function _bossCatalogPending() {
      return !window.questionRevisionCatalog &&
        (typeof window.NQQuestionRevisions?.createCatalogAsync === 'function' ||
          (window.NQ_REQUIRES_QUESTION_REVISIONS === true && typeof window.NQQuestionRevisions?.createCatalog !== 'function')) &&
        typeof window._loadTopics === 'function';
    }
    async function startBossPreview(options) {
      const opts = options || {};
      const startingOwner = typeof authUser !== 'undefined' ? authUser?.id || null : null;
      const binding = typeof _captureJourneyBinding === 'function' ? _captureJourneyBinding() : null;
      const current = () => startingOwner === (typeof authUser !== 'undefined' ? authUser?.id || null : null) &&
        (!binding || (typeof _matchesJourneyBinding === 'function' && _matchesJourneyBinding(binding)));
      try {
        const loads = [];
        if (!questionBank || _bossCatalogPending()) loads.push(_loadTopics());
        if (typeof carregarDadosGrimorio === 'function') loads.push(carregarDadosGrimorio());
        await Promise.all(loads);
        if (_bossCatalogPending()) throw new Error('Published question catalog is not ready.');
      } catch {
        if (!current()) return;
        _toast('Erro ao carregar a demonstração. Recarregue a página.', 'error', 5000);
        return;
      }
      if (!current()) return;
      beginProgressSandbox('boss-preview');
      // O aviso acompanha a altura real do texto, inclusive com fonte ampliada.
      // Continua sendo o mesmo nó e a mesma ação de saída do sandbox.
      const demoBanner = document.getElementById('progressSandboxBanner');
      const demoApp = document.getElementById('mainApp');
      if (demoBanner && demoApp) demoApp.before(demoBanner);

      if (!opts.preservePlayer) {
        // Cenário completo para o link de desenvolvimento.
        state.character = 'nephros';
        Object.assign(state, {
          level: 12, xp: 0, xpToNext: 500,
          score: 24970, lives: 3, streak: 0, gold: 500,
          current: null, answered: false, bonusUses: 0,
          correctTotal: 90, narrativeShown: 90, bossIntroShown: true,
          battleFinalShown: false, gameOver: false, gameStarted: true,
          extraLifeGiven: false, gameCompleted: false,
          completedGame: false, chestsOpened: 3
        });
        state.equipment = {
          helmet: { n:'Elmo do Filtrador Supremo', rar:'legendary', atk:5, def:5, kno:10, luck:3 },
          glove:  { n:'Luvas de Látex Reforçadas', rar:'common',    atk:1, def:2, kno:0,  luck:0 },
          armor:  { n:'Égide Dialítica',           rar:'epic',      atk:2, def:7, kno:3,  luck:1 },
          weapon: { n:'Lança Glomerular',          rar:'rare',      atk:4, def:1, kno:2,  luck:1 },
          relic:  { n:'Orbe da Cistatina',         rar:'epic',      atk:2, def:2, kno:6,  luck:2 },
          boot:   { n:'Botas da Pressão Controlada', rar:'epic',    atk:1, def:6, kno:2, luck:2 }
        };
        state.heroName = 'Previewer';
      } else {
        // O atalho admin preserva personagem, equipamentos e números do
        // jogador apenas na memória, alterando somente o estágio em revisão.
        if (!state.character) state.character = 'nephros';
        Object.assign(state, {
          current: null, answered: false,
          correctTotal: BOSS_START_CORRECT,
          narrativeShown: BOSS_START_CORRECT,
          bossIntroShown: true, battleFinalShown: false,
          gameOver: false, gameStarted: true,
          gameCompleted: false, completedGame: false
        });
      }

      // Fecha Portal e Átrio. O preview antigo deixava o Portal por cima do
      // jogo quando aberto pelo link de desenvolvimento.
      document.getElementById('landingScreen')?.classList.add('hidden');
      document.getElementById('welcomeScreen')?.classList.add('hidden');
      document.getElementById('mainApp')?.classList.remove('hidden');
      document.getElementById('actionDock')?.classList.remove('hidden');

      ui.journal.innerHTML = '';
      log('⚔️ [PREVIEW] Confronto Final iniciado — correctTotal=90.');

      shuffleQueue();
      renderHUD();
      updateBadges();
      renderQuestion();
      updateBossUI();
      applyBossOptionBadges();

      // Toca som de boss
      setTimeout(() => playSound('boss'), 400);
      if (opts.showIntro) setTimeout(() => showBossIntroPopup(), 50);
    }

    // ============================================================
    // ============ SISTEMA DE NARRATIVA PROGRESSIVA ============
    const narrativeStages = [
      {at:5, ch:"Capítulo I", title:"O Chamado das Águas", text:"Nos corredores sombrios do Hospital dos Néfrons Perdidos, um pergaminho antigo cai em suas mãos. Nele, um alerta: o Arqui-Nefromante está corrompendo os rins do reino, transformando néfrons saudáveis em pedra. Só quem souber ler esse alerta pode impedi-lo. Sua jornada começa agora."},
      {at:10, ch:"Capítulo II", title:"As Criptas da Creatinina", text:"Você desce às Criptas da Creatinina, onde os primeiros sinais da corrupção são visíveis. Túbulos proximais enegrecidos, glomérulos encolhidos... O Arqui-Nefromante deixou rastros de ureia cristalizada. Cada questão que você domina purifica um néfron. Continue — os rins precisam de você."},
      {at:15, ch:"Capítulo III", title:"A Floresta dos Eletrólitos", text:"A Floresta dos Eletrólitos é um lugar traiçoeiro. Sódio e potássio flutuam como espíritos desequilibrados. Você encontra um velho mestre nefrologista que sussurra: 'O equilíbrio ácido-base é a chave. Sem ele, nenhum rim sobrevive.' Suas respostas corretas restauram a harmonia iônica."},
      {at:20, ch:"Capítulo IV", title:"O Lago da Filtração", text:"No Lago da Filtração, a água cristalina está turva. A barreira glomerular foi danificada — proteínas escapam para a urina como ouro derramado. Você precisa reconstruir os podócitos, um por um. Cada acerto é um passo para restaurar a membrana basal. A proteinúria diminui."},
      {at:25, ch:"Capítulo V", title:"As Montanhas do SRAA", text:"As Montanhas do Sistema Renina-Angiotensina-Aldosterona são imponentes. No topo, a angiotensina II sopra ventos de vasoconstrição sobre o reino. Você empunha o Escudo do IECA e avança. Com cada resposta certa, a pressão intraglomerular cede. Os néfrons respiram aliviados."},
      {at:30, ch:"Capítulo VI", title:"O Deserto da Diálise", text:"O Deserto da Diálise é árido e implacável. Aqui vivem os pacientes que perderam a batalha contra a DRC. Mas há esperança: as máquinas de hemodiálise brilham como oásis. Você aprende seus segredos — clearance, Kt/V, ultrafiltração. Cada conhecimento salva uma vida."},
      {at:35, ch:"Capítulo VII", title:"A Caverna dos Imunocomplexos", text:"Nas profundezas da Caverna dos Imunocomplexos, depósitos de IgA e complemento brilham nas paredes como cristais malignos. Glomerulonefrites se escondem em cada sombra. Você identifica padrões — mesangial, membranoso, crescêntico. Seu conhecimento é sua arma mais poderosa."},
      {at:40, ch:"Capítulo VIII", title:"A Torre do Transplante", text:"A Torre do Transplante se ergue no horizonte, brilhante e cheia de promessas. Mas o caminho é guardado por rejeições hiperagudas e crises de ciclosporina. Você estuda compatibilidade HLA, imunossupressão, e infecções oportunistas. Um rim novo aguarda quem provar ser digno."},
      {at:45, ch:"Capítulo IX", title:"O Labirinto Cardiorrenal", text:"O Labirinto Cardiorrenal é onde coração e rim se entrelaçam em destino compartilhado. SGLT2i, finerenona, ARM — as armas modernas estão ao seu alcance. Cada corredor revela uma síndrome diferente. Tipo 1, tipo 2, tipo 3... Você navega com precisão. A tríade terapêutica se completa."},
      {at:50, ch:"Capítulo X", title:"O Vulcão da Rabdomiólise", text:"O Vulcão da Rabdomiólise entra em erupção! Mioglobina incandescente desce pelas encostas, obstruindo túbulos e destruindo néfrons. Você ordena hidratação agressiva, alcalinização da urina, e monitoramento de CPK. A lava esfria. Os rins sobrevivem — por enquanto."},
      {at:55, ch:"Capítulo XI", title:"O Pântano da Acidose", text:"O Pântano da Acidose Tubular é traiçoeiro. pH urinário que não baixa, hipocalemia persistente, nefrocalcinose... Você diferencia tipo 1, tipo 2 e tipo 4 com maestria. Citrato de potássio na mão, bicarbonato no bolso. O equilíbrio ácido-base é restaurado, néfron por néfron."},
      {at:60, ch:"Capítulo XII", title:"As Muralhas de KDIGO", text:"As Muralhas de KDIGO protegem o conhecimento acumulado de gerações de nefrologistas. TFG, albuminúria, mapa de calor de risco — tudo se conecta. Você estuda as diretrizes como um guerreiro estuda mapas de batalha. G1 a G5, A1 a A3. A estratificação é sua bússola."},
      {at:65, ch:"Capítulo XIII", title:"O Templo dos SGLT2i", text:"No Templo dos SGLT2i, os pergaminhos sagrados do DAPA-CKD e EMPA-KIDNEY revelam verdades revolucionárias. Nefroproteção independente de diabetes! O 'dip' inicial da TFG não é dano — é proteção. Você empunha a dapagliflozina como uma espada de luz contra a progressão renal."},
      {at:70, ch:"Capítulo XIV", title:"A Ponte dos Podócitos", text:"A Ponte dos Podócitos conecta o mundo glomerular ao tubular. Cada podócito é um guardião da barreira de filtração. FSGS, nefropatia membranosa, GESF... Você aprende a reconhecer padrões na microscopia eletrônica. PLA2R brilha como um farol diagnóstico. A ponte se fortalece."},
      {at:75, ch:"Capítulo XV", title:"O Abismo da Hipercalemia", text:"O Abismo da Hipercalemia se abre sob seus pés! Ondas T apiculadas, QRS alargado — o coração do reino está em perigo. Gluconato de cálcio para estabilizar, insulina com glicose para redistribuir, resina para eliminar. Você age rápido. O ECG normaliza. O reino respira."},
      {at:80, ch:"Capítulo XVI", title:"A Fortaleza da Finerenona", text:"A Fortaleza da Finerenona é a última adição ao arsenal nefroprotetor. ARM não esteroidal, sem a ginecomastia da espironolactona. FIDELIO-DKD e FIGARO-DKD provam seu valor. A tríade está completa: IECA/BRA + SGLT2i + Finerenona. O Arqui-Nefromante treme."},
      {at:85, ch:"Capítulo XVII", title:"O Santuário da Peritoneal", text:"No Santuário da Diálise Peritoneal, o peritônio é a membrana sagrada. Você aprende sobre trocas osmóticas, icodextrina, peritonite e esclerose encapsulante. Cada paciente é único — adequação, clearance, ultrafiltração. O santuário brilha com conhecimento aplicado."},
      {at:90, ch:"Capítulo XVIII", title:"O Portal do Xenotransplante", text:"Um portal brilhante se abre: o futuro do transplante renal! Rins suínos geneticamente editados, 10 modificações genéticas para vencer a rejeição hiperaguda. Montgomery e Riella mostram o caminho. A fila de transplante pode ter seus dias contados. O futuro é agora."},
      {at:93, ch:"⚡ Feitiço do Arqui-Nefromante", title:"A Névoa da Azotemia", stun:true, text:"O Arqui-Nefromante ergue o cajado e grita: 'AZOTEMIA NEBULOSA!' — um raio de ureia cristalizada te atinge em cheio! A névoa tóxica invade seus sentidos. Seus equipamentos ficam paralisados pelo veneno urêmico... você sente as pernas pesadas, a mente turva. Mas a chama do conhecimento ainda pulsa dentro de você. Resista — a recuperação começa em breve!"},
      {at:98, ch:"⚔️ Recuperação do Herói", title:"A Chama dos Néfrons", stunRecovery:true, text:"O veneno urêmico começa a ser filtrado pelos seus próprios néfrons purificados! A névoa se dissipa. Seus equipamentos voltam a brilhar — a força retorna! O Arqui-Nefromante recua, visivelmente abalado: 'Im-impossível... nenhum nefrologista sobrevive ao meu Feitiço da Azotemia!' Você sorri. Restam apenas 2 acertos. O golpe final está ao alcance — não deixe escapar!"},
      {at:99, ch:"Capítulo XX", title:"A Última Prova", text:"O Arqui-Nefromante ergue seu cajado sombrio. Rins corrompidos orbitam ao seu redor como satélites de pura destruição renal. Seus golens de uremia avançam. Ele ri: 'Você acha que pode me derrotar? Eu sou a Insuficiência Renal Eterna!' Mas você sente o poder de todo o conhecimento acumulado pulsando em suas veias. Uma última questão. Uma última resposta. O destino dos rins do reino depende de você.", boss:true},
      {at:100, ch:"Epílogo", title:"Os Rins Foram Salvos!", text:"Com um último golpe de conhecimento puro, o Arqui-Nefromante é derrotado! Os néfrons do reino voltam a filtrar com perfeição. A creatinina normaliza, a proteinúria desaparece, o equilíbrio hidroeletrolítico é restaurado. Você é coroado(a) como o(a) Grande Guardião(ã) dos Rins. A nefrologia está salva — graças a você!"}
    ];


    // ============================================================
    // ============ BOSS STUN MECHANIC (questões 93–97) ============
    // O Arqui-Nefromante atordoa o herói na questão 93.
    // Equipamentos ficam bloqueados (visual + stats zerados) até a questão 98.
    // ============================================================

    function applyBossStun() {
      state.bossStunActive = true;
      document.body.classList.add('boss-stun-active');
      const app = document.getElementById('mainApp');
      if (app) {
        app.classList.add('boss-stun-shake');
        // Remove a animação de shake após ela completar (não fica tremendo eternamente)
        setTimeout(() => app.classList.remove('boss-stun-shake'), 1200);
      }
      renderEquip();
      if (typeof _toast === 'function')
        _toast('⚡ Atordoado! Equipamentos bloqueados até 98 acertos.', 'warning', 4000);
    }

    function removeStun() {
      state.bossStunActive = false;
      document.body.classList.remove('boss-stun-active');
      const app = document.getElementById('mainApp');
      if (app) app.classList.remove('boss-stun-shake');
      if (typeof renderEquip === 'function') renderEquip();
    }

    // ============ NARRATIVAS DE INÍCIO POR PERSONAGEM ============
    // Escolha provisória: só entra no estado quando o início é confirmado.
    let _lastSelectedCharacter = null;
    let _characterIntroFromWelcome = false;
    function refreshCharacterBenefitPolicy() {
      const hardcore = (window._pendingDiff || state.difficulty) === 'hardcore';
      const notice = document.getElementById('nqcHardcoreNotice');
      if (notice) notice.hidden = !hardcore;
    }
    window.refreshCharacterBenefitPolicy = refreshCharacterBenefitPolicy;
    function refreshCharacterPilotUI() {
      const pilot = window.NQPilot;
      const owner = typeof authUser !== 'undefined' ? authUser?.id || null : null;
      const saved = pilot?.peek(owner);
      const savedCard = document.getElementById('characterPilotSaved');
      const savedDescription = document.getElementById('characterPilotSavedDescription');
      const resume = document.getElementById('resumePilotBtn');
      if (savedCard) savedCard.hidden = !saved?.exists;
      if (savedDescription && saved?.exists) {
        const names = {nephros:'Dr. Nephros', aquaria:'Dra. Aquaria', glomerulus:'Dr. Glomerulus'};
        const modes = {easy:'Fácil', normal:'Médio', hard:'Difícil'};
        savedDescription.textContent = !saved.valid
          ? 'Este piloto salvo não pode continuar. Sua jornada normal permanece disponível.'
          : saved.started === false && !saved.closed
            ? 'Este registro antigo não concluiu o início. Comece uma nova jornada para jogar.'
            : `${names[saved.character] || 'Personagem'} · ${modes[saved.difficulty] || 'Piloto'}${saved.closed ? ' · encerrado' : ''}. Salvo neste navegador, sempre fora do ranking.`;
      }
      if (resume) {
        resume.disabled = saved?.resumable !== true;
        resume.textContent = saved?.closed ? 'Jornada piloto encerrada'
          : saved?.valid && saved.started === false ? 'Piloto não iniciado' : 'Retomar jornada piloto';
      }
      const active = pilot?.active === true && state.gameStarted;
      const banner = document.getElementById('characterPilotBanner');
      if (banner) banner.hidden = !active;
      const progress = document.getElementById('characterPilotProgress');
      if (active && progress) {
        const benefits = pilot.classBenefits;
        if (!benefits || pilot.writable === false) {
          progress.textContent = 'Piloto pausado. Volte ao início para escolher como continuar.';
          return;
        }
        const used = Math.min(20, Math.max(0, Number(benefits.windowAnswers) || 0));
        const details = benefits.lockedClass === 'aquaria'
          ? (benefits.shieldSpent ? 'Proteção de vida usada.' : used >= 20 ? 'Proteção de vida expirada.' : 'Uma proteção de vida disponível.')
          : benefits.lockedClass === 'glomerulus'
            ? `${benefits.goldGranted || 0} de 40 ouro extra aplicado.`
            : `${benefits.xpGranted || 0} de 20 XP extra aplicado.`;
        progress.textContent = `${used < 20 ? `Janela do bônus: ${used}/20 respostas.` : 'Janela do bônus encerrada.'} ${details}`;
      }
    }
    window.refreshCharacterPilotUI = refreshCharacterPilotUI;
    window.addEventListener('pageshow', refreshCharacterPilotUI);
    window.addEventListener('storage', event => {
      if (event.storageArea === localStorage && (event.key === 'nefroquest-pilot-v1' || event.key === null)) refreshCharacterPilotUI();
    });
    window.NQPilot?.onContextChange(refreshCharacterPilotUI);
    refreshCharacterPilotUI();

    const CHARACTER_INTROS = {
      nephros:   { ch: 'Dr. Nephros · Guardião dos Néfrons',   text: 'Os néfrons do reino estão virando pedra. O Arqui-Nefromante corrompe cada túbulo com ignorância clínica — hipercalemia subestimada, DRC diagnosticada tarde, néfrons perdidos para sempre. Cada acerto seu salva um. Cem acertos para salvar o reino.' },
      aquaria:   { ch: 'Dra. Aquaria · Mestra das Águas',      text: 'Onde outros veem números, você vê correntes. O Arqui-Nefromante envenenou as águas do reino — hiponatremia que destrói neurônios, acidose que afoga tecidos. Seu domínio é o equilíbrio hidroeletrolítico. Cem acertos para conter a maré.' },
      glomerulus:{ ch: 'Dr. Glomerulus · Lâmina dos Glomérulos', text: 'A guerra acontece no nível celular. IgA se deposita, podócitos são apagados, glomérulos perdidos não se regeneram. O Arqui-Nefromante semeia imunocomplexos pelo reino e conta com a ignorância dos clínicos. Seu raciocínio é sua arma, as diretrizes são sua armadura. Cem lâminas para vencer a guerra.' }
    };

    const CHARACTER_INITIAL_BONUS_COPY = {
      nephros: '+1 XP por acerto, até 20 XP nas primeiras 20 respostas da campanha.',
      aquaria: 'Uma proteção contra perda de vida nas primeiras 20 respostas da campanha.',
      glomerulus: '+2 ouro por acerto, até 40 ouro nas primeiras 20 respostas da campanha.'
    };

    // Emblemas ornamentais da intro; não representam anatomia ou atributos.
    const CHARACTER_INTRO_EMBLEMS = {
      nephros: '<svg class="nqinicio-emblem nqinicio-emblem--nephros" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle cx="50" cy="50" r="39" opacity=".45"/><path d="M50 19 73 29v19c0 18-11 29-23 35-12-6-23-17-23-35V29Z"/><path d="M50 28 65 35v13c0 12-6 20-15 26-9-6-15-14-15-26V35Z" opacity=".5"/><path d="m50 39 11 11-11 11-11-11Z"/><circle cx="50" cy="50" r="3"/></svg>',
      aquaria: '<svg class="nqinicio-emblem nqinicio-emblem--aquaria" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle cx="50" cy="50" r="39" opacity=".45"/><path d="M50 18C46 28 34 38 34 50a16 16 0 0 0 32 0C66 38 54 28 50 18Z"/><path d="M42 42c-5 8-4 14 3 18" opacity=".55"/><path d="M20 70q8-7 16 0t16 0t16 0t16 0M27 80q6-5 12 0t12 0t12 0t12 0"/></svg>',
      glomerulus: '<svg class="nqinicio-emblem nqinicio-emblem--glomerulus" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle cx="50" cy="50" r="39" opacity=".45"/><ellipse cx="50" cy="50" rx="32" ry="16" transform="rotate(-35 50 50)"/><ellipse cx="50" cy="50" rx="32" ry="16" transform="rotate(35 50 50)" opacity=".45"/><path d="m26 34 19 13 24-20M45 47l27 15-38 11"/><g fill="currentColor" stroke="none"><circle cx="26" cy="34" r="2"/><circle cx="69" cy="27" r="2"/><circle cx="72" cy="62" r="2"/><circle cx="34" cy="73" r="2"/></g><path d="m45 42 5 5-5 5-5-5Z"/></svg>'
    };

    let _characterPreviewStarting = false, _characterPreviewEpoch = 0;
    let _characterPortraitEpoch = 0, _characterPortraitAbort = null, _characterPortraitAnimation = null;
    let _characterPortraitLastReady = '';
    const _characterPreviewReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    function _finishCharacterPortraitMotion(modal) {
      _characterPortraitAnimation?.cancel();
      _characterPortraitAnimation = null;
      const portrait = modal?.querySelector('#nqcProfilePortrait');
      if (portrait) portrait.style.opacity = modal.querySelector('.nqc-portrait-stage')?.dataset.portraitState === 'unavailable' ? '0' : '1';
      const previous = modal?.querySelector('#nqcProfilePrevious');
      if (previous) { previous.hidden = true; previous.removeAttribute('src'); }
    }
    function _setCharacterPreviewPortrait(modal, character, animateSelection) {
      const portrait = modal.querySelector('#nqcProfilePortrait');
      const previous = modal.querySelector('#nqcProfilePrevious');
      const stage = modal.querySelector('.nqc-portrait-stage');
      const status = stage.querySelector('.nqc-portrait-status');
      if (portrait.complete && portrait.naturalWidth > 0) _characterPortraitLastReady = portrait.currentSrc || portrait.src;
      _characterPortraitAbort?.abort();
      const controller = new AbortController(), epoch = ++_characterPortraitEpoch;
      _characterPortraitAbort = controller;
      _finishCharacterPortraitMotion(modal);
      const next = new URL(`assets/classes-cinema/${character.folder}/nivel_01.webp`, document.baseURI).href;
      const changed = portrait.src !== next;
      if (changed && _characterPortraitLastReady) {
        previous.src = _characterPortraitLastReady;
        previous.hidden = false;
      }
      stage.dataset.portraitState = 'loading';
      status.textContent = 'Carregando retrato…';
      status.hidden = false;
      portrait.style.opacity = '0';
      let settled = false;
      const ready = () => {
        if (settled || epoch !== _characterPortraitEpoch) return;
        settled = true;
        _characterPortraitLastReady = portrait.currentSrc || next;
        stage.dataset.portraitState = 'ready';
        status.hidden = true;
        portrait.style.opacity = '1';
        const box = stage.getBoundingClientRect();
        const visible = modal.classList.contains('show') && !document.hidden && box.bottom > 0 && box.top < innerHeight;
        if (animateSelection && changed && !previous.hidden && visible && !_characterPreviewReducedMotion.matches && portrait.animate) {
          const animation = portrait.animate([{opacity: 0}, {opacity: 1}], {duration: 200, easing: 'ease-out'});
          _characterPortraitAnimation = animation;
          animation.finished.then(() => {
            if (epoch === _characterPortraitEpoch) _finishCharacterPortraitMotion(modal);
          }).catch(() => {});
        } else _finishCharacterPortraitMotion(modal);
      };
      portrait.addEventListener('load', ready, {once: true, signal: controller.signal});
      portrait.addEventListener('error', () => {
        if (settled || epoch !== _characterPortraitEpoch) return;
        settled = true;
        _finishCharacterPortraitMotion(modal);
        portrait.style.opacity = '0';
        stage.dataset.portraitState = 'unavailable';
        status.textContent = 'Retrato indisponível';
        status.hidden = false;
      }, {once: true, signal: controller.signal});
      portrait.src = next;
      if (portrait.complete && portrait.naturalWidth > 0) queueMicrotask(ready);
    }
    function previewCharacter(charId, animateSelection = true) {
      const modal = document.getElementById('charSelectModal');
      const character = characters[charId], intro = CHARACTER_INTROS[charId];
      if (!modal || !character || !intro) return false;
      modal.dataset.previewCharacter = charId;
      modal.querySelectorAll('.nqc-card[data-char]').forEach(button => {
        const selected = button.dataset.char === charId;
        button.setAttribute('aria-checked', String(selected));
        button.tabIndex = selected ? 0 : -1;
        const choice = button.querySelector('.nqc-choose');
        if (choice) choice.textContent = selected ? 'Selecionado' : 'Selecionar';
      });
      modal.querySelector('#nqcProfileName').textContent = character.name;
      modal.querySelector('#nqcProfileTitle').textContent = character.title;
      modal.querySelector('#nqcProfileStory').textContent = intro.text;
      modal.dataset.storyExpanded = 'false';
      const storyToggle = modal.querySelector('.nqc-story-toggle');
      storyToggle.setAttribute('aria-expanded', 'false');
      storyToggle.textContent = 'Ler história completa';
      _setCharacterPreviewPortrait(modal, character, animateSelection);
      modal.querySelector('#nqcProfileEmblem').innerHTML = CHARACTER_INTRO_EMBLEMS[charId] || '';
      const attributes = [
        ['bonusAtk', 'Ataque', 'Mais dano ao boss'],
        ['bonusDef', 'Defesa', 'Menos dano do boss'],
        ['bonusKno', 'Conhecimento', 'Mais XP por acerto'],
        ['bonusLuck', 'Sorte', 'Chance de recompensas']
      ];
      modal.querySelector('#nqcAttributes').innerHTML = attributes.filter(([key]) => character[key] > 0)
        .map(([key, label, detail]) => `<li><strong>+${character[key]}</strong><span>${label}<small>${detail}</small></span></li>`).join('');
      const hardcore = (window._pendingDiff || state.difficulty) === 'hardcore';
      modal.querySelector('#nqcInitialBonus').textContent = hardcore
        ? 'Os bônus iniciais não se aplicam no Hardcore. Os atributos originais da classe permanecem.'
        : CHARACTER_INITIAL_BONUS_COPY[charId] + ' A janela conta acertos e erros.';
      modal.querySelector('#nqcPreviewAnnouncement').textContent = character.name + ' em destaque.';
      return true;
    }
    window.toggleCharacterStory = function () {
      const modal = document.getElementById('charSelectModal');
      if (!modal?.classList.contains('show')) return false;
      const expanded = modal.dataset.storyExpanded !== 'true';
      modal.dataset.storyExpanded = String(expanded);
      const button = modal.querySelector('.nqc-story-toggle');
      button.setAttribute('aria-expanded', String(expanded));
      button.textContent = expanded ? 'Recolher história' : 'Ler história completa';
      return true;
    };
    const characterPreviewModal = document.getElementById('charSelectModal');
    const syncCharacterPreviewMotion = () => {
      if (!characterPreviewModal) return;
      characterPreviewModal.dataset.pageHidden = String(document.hidden);
      if (document.hidden || !characterPreviewModal.classList.contains('show') || _characterPreviewReducedMotion.matches) {
        _finishCharacterPortraitMotion(characterPreviewModal);
      }
    };
    document.addEventListener('visibilitychange', syncCharacterPreviewMotion);
    _characterPreviewReducedMotion.addEventListener('change', syncCharacterPreviewMotion);
    if (characterPreviewModal) {
      new MutationObserver(syncCharacterPreviewMotion).observe(characterPreviewModal, {attributes: true, attributeFilter: ['class']});
      if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
        characterPreviewModal.dataset.artVisible = String(entries[0].isIntersecting);
      }).observe(characterPreviewModal.querySelector('.nqc-profile-art'));
      syncCharacterPreviewMotion();
    }
    window.resetCharacterPreview = function () {
      ++_characterPreviewEpoch;
      _lastSelectedCharacter = null;
      const button = document.querySelector('#charSelectModal [data-action="startCharacterPreview"]');
      button.disabled = _characterPreviewStarting;
      button.textContent = _characterPreviewStarting ? 'Carregando questões…' : 'Iniciar Jornada';
      previewCharacter(characters[state.character] ? state.character : 'nephros', false);
    };
    window.cancelCharacterPreview = function () {
      ++_characterPreviewEpoch;
      _lastSelectedCharacter = null;
      window._pendingDiff = null;
    };
    window.startCharacterPreview = async function () {
      const modal = document.getElementById('charSelectModal');
      const charId = modal?.dataset.previewCharacter;
      if (_characterPreviewStarting || !modal?.classList.contains('show') || !characters[charId]) return false;
      _characterPreviewStarting = true;
      const button = modal.querySelector('[data-action="startCharacterPreview"]');
      button.disabled = true;
      button.textContent = 'Carregando questões…';
      button.setAttribute('aria-busy', 'true');
      _lastSelectedCharacter = charId;
      let focusRetry = false;
      try {
        if (_needsJourneyPremiumCheck()) {
          const selectionEpoch = _characterPreviewEpoch;
          const difficulty = window._pendingDiff;
          const binding = _captureJourneyBinding();
          button.textContent = 'Verificando acesso…';
          const access = await _awaitPremiumAccess();
          if (access === 'stale' || selectionEpoch !== _characterPreviewEpoch ||
              !modal.classList.contains('show') || modal.dataset.previewCharacter !== charId ||
              difficulty !== window._pendingDiff || !_matchesJourneyBinding(binding)) return false;
          if (access === 'pending') {
            _toast('Não foi possível verificar seu acesso. Tente novamente.', 'info', 4000);
            focusRetry = document.activeElement === document.body;
            return false;
          }
          if (access === 'free') {
            closeCharSelectModal();
            showPricingModal();
            return false;
          }
          button.textContent = 'Carregando questões…';
        }
        _characterIntroFromWelcome = _charSelectFromWelcome === true;
        closeCharSelectModal(false);
        // Keep the native writer and its cinema wrapper authoritative.
        return await window.startGameWithCharacter();
      } catch (error) {
        console.error('startGameWithCharacter error:', error);
        _toast('Erro ao iniciar o jogo. Recarregue a página.', 'error');
        return false;
      } finally {
        // A reopened scene may preview freely, but cannot submit into the old
        // cinema wrapper's inFlight promise. Release only after it has drained.
        _characterPreviewStarting = false;
        button.disabled = false;
        button.textContent = 'Iniciar Jornada';
        button.removeAttribute('aria-busy');
        if (focusRetry) button.focus({ preventScroll: true });
      }
    };
    const characterRoster = document.querySelector('#charSelectModal .nqc-grid');
    characterRoster?.addEventListener('keydown', event => {
      const buttons = [...characterRoster.querySelectorAll('.nqc-card[data-char]')];
      const index = buttons.indexOf(event.target.closest('.nqc-card'));
      if (index < 0) return;
      const indices = {ArrowDown:(index+1)%buttons.length, ArrowRight:(index+1)%buttons.length,
        ArrowUp:(index+buttons.length-1)%buttons.length, ArrowLeft:(index+buttons.length-1)%buttons.length,
        Home:0, End:buttons.length-1};
      if (!(event.key in indices)) return;
      event.preventDefault();
      const next = buttons[indices[event.key]];
      if (previewCharacter(next.dataset.char)) next.focus();
    });

    function selectCharacter(charId) {
      if (!characters[charId]) return false;
      const selector = document.getElementById('charSelectModal');
      if (selector?.matches('[data-presentation="scene"].show')) return previewCharacter(charId);
      _lastSelectedCharacter = charId;
      _characterIntroFromWelcome = typeof _charSelectFromWelcome !== 'undefined' && _charSelectFromWelcome === true;
      closeCharSelectModal(false);
      showCharacterIntroModal(charId);
    }

    function showCharacterIntroModal(charId) {
      document.getElementById('charIntroOverlay')?.remove();
      const intro = CHARACTER_INTROS[charId];
      const popup = document.createElement('div');
      popup.className = 'narrative-popup';
      popup.id = 'charIntroOverlay';
      const [heroName, heroTitle] = intro.ch.split(' · ');
      const character = characters[charId];
      const extension = 'webp';
      const initialBenefit = (window._pendingDiff || state.difficulty) === 'hardcore'
        ? '<strong>No modo Hardcore, os bônus de personagem não se aplicam.</strong> Este aviso se refere aos bônus iniciais novos. Os atributos originais da classe permanecem.'
        : `<strong>Bônus inicial de classe em novas jornadas em Fácil, Médio e Difícil:</strong> ${CHARACTER_INITIAL_BONUS_COPY[charId]} A janela conta acertos e erros.`;
      popup.classList.add('nqnarr-overlay');
      popup.innerHTML = `
        <section class="nqnarr-card nqinicio-card" aria-describedby="nqIntroStory nqIntroBenefit">
          <div class="nqnarr-reading" role="region" tabindex="0" aria-label="Seu guardião e início da jornada">
            <p class="nqnarr-chapter">Início da Jornada</p>
            <div class="nqinicio-heading"><div class="nqinicio-portrait"><img src="assets/classes-cinema/${character.folder}/nivel_01.${extension}" alt=""></div><div class="nqinicio-identity"><div class="nqinicio-name"><h2>${heroName}</h2><p class="nqinicio-subtitle">${heroTitle}</p></div>${CHARACTER_INTRO_EMBLEMS[charId] || ''}</div></div>
            <div class="nqnarr-story nqinicio-story" id="nqIntroStory">${intro.text}</div>
            <p class="nqnarr-story" id="nqIntroBenefit">${initialBenefit}</p>
          </div>
          <footer class="nqnarr-footer nqinicio-actions"><button type="button" class="nq-pilot-button" data-action="cancelCharacterIntro" aria-label="Fechar introdução e cancelar início">Cancelar</button><button type="button" class="nqnarr-primary nqinicio-primary" data-action="closeIntroAndStart">Iniciar Jornada</button></footer>
        </section>`;
      document.body.appendChild(popup);
      nqDialogo(popup);
      popup.querySelector('[data-action="closeIntroAndStart"]')?.focus();
      playSound('click');
    }

    function cancelCharacterIntro() {
      document.getElementById('charIntroOverlay')?.remove();
      if (window.NQPilot?.active === true) {
        window.cancelPilotGameStart?.();
        window._stopLocalJourney?.();
      } else {
        const welcome = document.getElementById('welcomeScreen');
        if (_characterIntroFromWelcome || !state.gameStarted) {
          document.getElementById('mainApp')?.classList.add('hidden');
          if (welcome) {
            welcome.style.opacity = '';
            welcome.style.transition = '';
            welcome.inert = false;
            welcome.classList.remove('hidden');
          }
        } else {
          welcome?.classList.add('hidden');
          document.getElementById('mainApp')?.classList.remove('hidden');
        }
      }
      _lastSelectedCharacter = null;
      window._pendingDiff = null;
      refreshWelcomeSave();
      refreshCharacterPilotUI();
      const origin = [_characterIntroFromWelcome
        ? document.querySelector('[data-action="startNewFromWelcome"]')
        : document.getElementById('newBtn'),
        ...document.querySelectorAll('[data-action="toggleProfilePopup"]')]
        .find(el => el?.getClientRects().length && !el.closest('[hidden], [inert], .hidden'));
      origin?.focus({preventScroll:true});
    }
    window.cancelCharacterIntro = cancelCharacterIntro;

    function closeIntroAndStart() {
      const overlay = document.getElementById('charIntroOverlay');
      if (overlay) overlay.remove();
      startGameWithCharacter().catch(err => {
        console.error('startGameWithCharacter error:', err);
        _toast('Erro ao iniciar o jogo. Recarregue a página.', 'error');
      });
    }
    
    async function startGameWithCharacter() {
      const selectionEpochAtStart = _characterPreviewEpoch;
      const selectedAtStart = _lastSelectedCharacter;
      const pendingDifficultyAtStart = window._pendingDiff;
      const chosenCharacter = characters[selectedAtStart] ? selectedAtStart
        : characters[state.character] ? state.character : 'nephros';
      const chosenDifficulty = pendingDifficultyAtStart || state.difficulty || 'normal';
      const startingPilot = window.NQPilot?.active === true;
      const startingOwner = typeof authUser !== 'undefined' ? authUser?.id || null : null;
      const journeyBinding = typeof _captureJourneyBinding === 'function' ? _captureJourneyBinding() : null;
      const pilotBinding = window.NQPilot?.captureBinding?.();
      const startupCurrent = () =>
        selectionEpochAtStart === _characterPreviewEpoch &&
        selectedAtStart === _lastSelectedCharacter && pendingDifficultyAtStart === window._pendingDiff &&
        startingOwner === (typeof authUser !== 'undefined' ? authUser?.id || null : null) &&
        startingPilot === (window.NQPilot?.active === true) &&
        (!journeyBinding || (typeof _matchesJourneyBinding === 'function' && _matchesJourneyBinding(journeyBinding))) &&
        (!pilotBinding || window.NQPilot?.matchesBinding?.(pilotBinding) === true);
      const abortPilotStart = () => {
        if (!startingPilot || !startupCurrent()) return;
        if (typeof window.cancelPilotGameStart === 'function') window.cancelPilotGameStart();
        else { window.NQPilot.release(); refreshCharacterPilotUI(); }
      };
      if (isProgressSandbox()) {
        abortPilotStart();
        exitProgressSandbox();
        return;
      }
      // Convidados usam _showGuestHook (convite após a prática), não o paywall global
      let normalQuestionsAnswered = 0;
      try {
        normalQuestionsAnswered = Number(JSON.parse(localStorage.getItem('nefroquest-stats') || '{}').questionsAnsweredAllTime) || 0;
      } catch (error) { /* Same empty normal statistics fallback as getGameStats. */ }
      const entitlementQuestionsAnswered = typeof getEntitlementQuestionsAnswered === 'function'
        ? getEntitlementQuestionsAnswered() : normalQuestionsAnswered;
      if (!_guestMode && !isPremium() && entitlementQuestionsAnswered >= FREE_QUESTIONS_LIMIT) {
        const access = startingOwner ? await _awaitPremiumAccess() : 'free';
        if (!startupCurrent() || access === 'stale') return false;
        if (access === 'free') {
          abortPilotStart();
          showPricingModal();
          return false;
        }
        if (access === 'pending') {
          _toast('Não foi possível verificar seu acesso. Tente novamente.', 'info', 4000);
          return false;
        }
      }
      if (!questionBank || _bossCatalogPending()) {
        _toast('Carregando questões…', 'info', 30000);
        try {
          await _loadTopics();
          if (!startupCurrent()) return;
          if (_bossCatalogPending()) throw new Error('Published question catalog is not ready.');
          document.querySelector('.nq-toast')?.remove();
        } catch {
          if (!startupCurrent()) return;
          abortPilotStart();
          _toast('Erro ao carregar questões. Recarregue a página.', 'error', 5000);
          return;
        }
      }
      if (!startupCurrent()) return;
      let startedPilotBinding = null;
      const pilotStartupCurrent = () => !startingPilot ||
        (window.NQPilot?.active === true && window.NQPilot.writable === true &&
          state.gameStarted === true && state.journeyDomain === 'pilot' &&
          window.NQPilot.matchesBinding(startedPilotBinding));
      const initialize = () => {
        state.questionOrigin = 'campaign';
        state.journeyAnswerOrdinal = 0;
        state.guestJourneyAnswers = 0;
        state.pilotLastAnswer = null;
        state.pilotJourneyAccounted = false;
        window._reloadJourneyCollections?.();
        const char = characters[state.character];

        _sessionWrongAnswers = [];
        _minigameTriggerCount = 0;
        _boardPushedThisSession = false; // reset rate limit a cada novo jogo
        const _diffLives = {easy:5, normal:4, hard:3, hardcore:1};
        const _chosenDiff = state.difficulty || 'normal';
        const _startLives = _diffLives[_chosenDiff] || 3;
        if (startingPilot) {
          // Each pilot starts from its own empty inventory; no normal resources carry over.
          if (_forja) {
            _forja.origem.elementos.forEach(({el, hidden, inert}) => {
              el.classList.toggle('hidden', hidden); el.inert = inert;
            });
            _forja = null;
          }
          ++_forjaSequence;
          document.getElementById('forjaPage')?.remove();
          document.body.classList.remove('nq-studying');
          Object.assign(state, {obtainedItems:[], allItemsCollectedNotified:false, forjaPending:null, chestCorrectCount:0, chestTarget:5});
        }
        Object.assign(state,{level:1,xp:0,xpToNext:200,score:0,lives:_startLives,maxLives:_startLives,streak:0,gold:0,difficulty:_chosenDiff,legendaryAbilityUsed:{},current:null,answered:false,bonusUses:0,correctTotal:0,narrativeShown:0,bossIntroShown:false,battleFinalShown:false,gameOver:false,gameStarted:true,extraLifeGiven:false,gameCompleted:false,completedGame:false,chestsOpened:0,bossLog:[],bossStunActive:false});
        document.body.classList.remove('rd-game-over', 'boss-battle-mode', 'arqui-nefromante-final', 'boss-hp-critical');
        removeStun(); // garante limpeza de resíduo de partida anterior
        if (typeof updateBossUI === 'function') updateBossUI();
        chestCost = 100;
        state.equipment={
          helmet:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0},
          glove:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0},
          armor:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0},
          weapon:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0},
          relic:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0},
          boot:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0}
        };
        ui.journal.innerHTML='';
        const _q9p = document.getElementById('arquiQ9Popup');
        if (_q9p) { _q9p._shown = false; _q9p.style.display = 'none'; }
        log(`🎭 ${char.name}, ${char.title}, inicia sua jornada no Reino Sombrio do Néfron!`);
        shuffleQueue();
        renderHUD();
        updateBadges();
        renderQuestion();
        return pilotStartupCurrent();
      };
      if (startingPilot) {
        const pending=window.NQPilot.peek?.(startingOwner)?.pendingChests || 0;
        const discardPending=pending>0 && confirm(`Há ${pending} baú(s) ainda não aberto(s) neste piloto. Iniciar outro descarta esses baús. Continuar?`);
        if (pending && !discardPending) {abortPilotStart();return false;}
        if (!window.NQPilot.start(chosenCharacter, chosenDifficulty, startingOwner,{discardPending})) {
          abortPilotStart();
          _toast('Não foi possível iniciar o piloto. Sua jornada normal foi preservada.', 'error', 5000);
          return false;
        }
        startedPilotBinding = window.NQPilot.captureBinding();
        state.character = chosenCharacter;
        state.difficulty = chosenDifficulty;
        state.journeyDomain = 'pilot';
        state.classBenefits = window.NQPilot.classBenefits;
        if (initialize() === false) {
          refreshCharacterPilotUI();
          return false;
        }
        saveGame();
      } else {
        if (typeof window._startNormalCharacterJourney !== 'function') {
          _toast('Não foi possível iniciar a jornada. Seu progresso anterior foi preservado.', 'error', 5000);
          return false;
        }
        if (window._startNormalCharacterJourney({character:chosenCharacter,difficulty:chosenDifficulty,initialize}) !== true) return false;
      }
      if (!pilotStartupCurrent()) {
        refreshCharacterPilotUI();
        return false;
      }
      refreshCharacterPilotUI();
      if (!pilotStartupCurrent()) return false;
      _lastSelectedCharacter = null;
      window._pendingDiff = null;
      dismissWelcome();
      // Garantir que a música da jornada está tocando (fallback caso dismissWelcome não tenha iniciado)
      if (musicEnabled && !musicStarted) startBgMusic();
      return true;
    }
