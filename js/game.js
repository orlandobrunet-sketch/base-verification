    // Create floating particles
    (function(){
      const c=document.getElementById('particles');
      for(let i=0;i<20;i++){
        const p=document.createElement('div');
        p.className='particle';
        p.style.left=Math.random()*100+'%';
        p.style.top=Math.random()*100+'%';
        p.style.animationDelay=Math.random()*4+'s';
        p.style.animationDuration=(3+Math.random()*4)+'s';
        c.appendChild(p);
      }
    })();

    // ── Audio system ─────────────────────────── js/audio.js ──

    // ── Utility functions ──────────────────────── js/utils.js ──
    

    // ============ SISTEMA DE BADGES ============
    const BADGES = [
      {id: 1, name: 'Vórtice do Néfron', required: 20},
      {id: 2, name: 'Sábio do Microscópio', required: 40},
      {id: 3, name: 'Guardião das Águas', required: 60},
      {id: 4, name: 'Árbitro dos Rins', required: 80},
      {id: 5, name: 'Ascendido do NefroQuest', required: 100}
    ];
    
    function updateBadges() {
      BADGES.forEach(badge => {
        const slots = document.querySelectorAll(`.badge-slot[data-badge="${badge.id}"]`);
        if (state.correctTotal >= badge.required) {
          slots.forEach(slot => {
            if (!slot.classList.contains('unlocked')) {
              slot.classList.add('unlocked');
              const lock = slot.querySelector('.badge-lock');
              if (lock) lock.remove();
            }
          });
        }
      });
      // A demonstração do chefe deve mostrar os selos correspondentes aos
      // 90 acertos fictícios, mas jamais anunciá-los nem registrá-los no perfil.
      if (typeof isProgressSandbox === 'function' && isProgressSandbox()) return;

      const announced = (() => {
        try {
          return JSON.parse(nqProgressStorage().getItem('nefroquest-announced-badges') || '[]');
        } catch (e) {
          return [];
        }
      })();
      let changed = false;
      BADGES.forEach(badge => {
        if (state.correctTotal >= badge.required) {
          if (!announced.includes(badge.id)) {
            announced.push(badge.id);
            changed = true;
            log(`🏆 Badge desbloqueado: ${badge.name}!`);
            playSound('chest');
          }
        }
      });
      if (changed) {
        try {
          nqProgressStorage().setItem('nefroquest-announced-badges', JSON.stringify(announced));
        } catch (e) {}
        // `announced` é apagado por deleteSave() a cada nova jornada — é lista
        // de deduplicação de anúncio, não histórico. Sem um registro que
        // sobreviva, quem venceu os 100 acertos e recomeça com outra classe
        // reabre a Central e vê os cinco selos travados de novo.
        _recordBadgeHistory(announced);
      }
    }

    /**
     * Histórico permanente de selos. Sobrevive a deleteSave() e some apenas em
     * clearLocalProgress() (reset total). Guarda a jornada em que cada selo foi
     * conquistado pela primeira vez, para a Central dizer "seu desde a 1ª
     * jornada" em vez de rebaixar quem já venceu ao dia zero.
     */
    function _recordBadgeHistory(ganhos) {
      try {
        const bruto = JSON.parse(nqProgressStorage().getItem('nefroquest-badge-history') || '{}');
        const historico = bruto && typeof bruto === 'object' && !Array.isArray(bruto) ? bruto : {};
        const jornada = Math.max(1, parseInt(nqProgressStorage().getItem('nefroquest-journey-count') || '1', 10) || 1);
        let mudou = false;
        (ganhos || []).forEach(id => {
          if (!historico[id]) { historico[id] = { jornada: jornada }; mudou = true; }
        });
        if (mudou) nqProgressStorage().setItem('nefroquest-badge-history', JSON.stringify(historico));
      } catch (e) {}
    }
    
    // ── Analytics ────────────────────────────────────────────────────────────
    // Wrapper sobre gtag (GA4). Adicione outros destinos aqui se necessário.
    // Funil principal: game_started → question_answered → boss_entered
    //                  → game_completed / paywall_shown → premium_converted
    // ─────────────────────────────────────────────────────────────────────────

    function checkGameCompletion() {
      if (state.correctTotal >= 100 && !state.gameCompleted) {
        state.gameCompleted = true;
        if (!isProgressSandbox()) {
          nqProgressStorage().setItem('nefroquest-arqui-defeated', '1');
          if (state.difficulty === 'hardcore') {
            nqProgressStorage().setItem('nefroquest-hardcore-completed', '1');
          }
          _track('game_completed', { difficulty: state.difficulty, level: state.level, score: state.score });
          checkAchievements();
        }
        showGameCompletionModal();
      }
    }
    
    function showGameCompletionModal() { return _requestVictoryResults(); }
    function renderVictoryResults() {
      if (!state.gameCompleted || state.correctTotal < 100 || document.getElementById('victoryModal')) return false;
      const awarded = typeof getUnlockedAchievements === 'function' && getUnlockedAchievements().includes('arqui_nefromante_slayer');
      const louros = `<svg class="nqvictory-laurel" viewBox="0 0 152 118" aria-hidden="true">
        <path fill="none" stroke="currentColor" d="M145 106Q38 116 11 11"/>
        <path d="M20 38Q1 27 8 1q14 14 12 37Zm10 21Q7 51 3 32q20 9 27 27Zm17 19Q16 75 9 58q21 2 38 20Zm20 14Q40 96 24 82q22-5 43 10Zm27 10q-23 12-46 1 19-10 46-1Zm30 5q-17 15-43 9 15-11 43-9Z"/>
        <path d="M20 37Q16 17 30 6q5 13-10 31Zm11 21q-4-28 11-36 1 20-11 36Zm17 20Q36 57 51 38q4 24-3 40Zm21 16Q49 78 64 54q7 15 5 40Zm26 8Q74 92 81 68q13 12 14 34Zm29 5q-23-5-20-29 16 11 20 29Z"/>
      </svg>`;
      const modal = document.createElement('div');
      modal.className = 'nq-overlay victory-popup';
      modal.id = 'victoryModal';
      modal.innerHTML = `
        <section class="nqvictory-card" aria-describedby="victoryDescription"><button type="button" class="nqvictory-close" aria-label="Fechar resultados" data-action="closeVictoryResults">×</button>
          <div class="nqvictory-reading" role="region" tabindex="0" aria-label="Resultado da jornada">
            <div class="nqvictory-hero">
              <div class="nqvictory-scene">
                <img class="nqvictory-art" src="assets/victory-jornada.webp" alt="Os três heróis celebram a vitória" width="1402" height="1122">
                <svg class="nqvictory-sparks" aria-hidden="true" viewBox="0 0 600 380" preserveAspectRatio="none">
                  <g fill="#fff7cf">
                    <path d="m43 270 2 8 5 2-5 2-2 8-2-8-5-2 5-2Zm121 49 1 5 4 1-4 1-1 5-1-5-4-1 4-1Zm282-100 2 7 6 2-6 1-2 8-2-8-5-1 5-2Z"/>
                    <circle cx="71" cy="118" r="1.7"/><circle cx="32" cy="353" r="2"/><circle cx="263" cy="299" r="2"/>
                    <circle cx="361" cy="177" r="1.6"/><circle cx="536" cy="116" r="2"/><circle cx="500" cy="318" r="1.5"/>
                  </g>
                  <g fill="#ffd064">
                    <path d="m183 214 2 6 5 2-5 1-2 7-1-7-5-1 5-2Zm150 107 2 8 5 2-5 2-2 8-2-8-5-2 5-2Zm192-67 1 5 4 2-4 1-1 6-1-6-4-1 4-2Z"/>
                    <circle cx="226" cy="168" r="1.5"/><circle cx="75" cy="243" r="2"/><circle cx="103" cy="302" r="1.7"/>
                    <circle cx="390" cy="258" r="2.2"/><circle cx="460" cy="279" r="1.5"/><circle cx="548" cy="160" r="1.5"/>
                  </g>
                </svg>
              </div>
              <div class="nqvictory-identity">
                <p class="nqvictory-intro">Vitória</p>
                <h2 id="victoryTitle">Jornada <em>concluída</em></h2>
                <p class="nqvictory-description" id="victoryDescription">O Arqui-Nefromante caiu. <span>Você purificou o Reino.</span></p>
                ${awarded ? `<div class="nqvictory-champion nqvictory-awarded">
                  <img src="assets/achievements/campeao.webp" width="144" height="144" alt="">
                  <p>Conquista desbloqueada<strong>Campeão da Nefrologia</strong></p>
                </div>` : ''}
              </div>
            </div>
            <dl class="nqvictory-stats">
              <div><dt><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 2 3.1 6.5 7 1-5 5 1.2 7-6.3-3.3-6.3 3.3 1.2-7-5-5 7-1Z"/></svg>Pontos</dt><dd>${state.score.toLocaleString('pt-BR')}</dd></div>
              <div><dt><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m3 11 9-8 9 8-9-3-9 3Zm0 5 9-3 9 3M3 21l9-3 9 3"/></svg>Nível</dt><dd>${state.level}</dd></div>
              <div><dt><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m7 12 3.5 3.5L17 9"/></svg>Acertos</dt><dd>100</dd></div>
              <div><dt><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="m12 6 4 6-4 6-4-6Z"/></svg>Ouro</dt><dd>${state.gold}</dd></div>
            </dl>
          </div>
          <footer class="nqvictory-footer">
            ${louros}
            <div class="nqvictory-actions">
              <button type="button" class="btn nqvictory-continue" data-action="continueAfterCompletion">Continuar jogando</button>
              <button type="button" class="btn nqvictory-share" data-action="shareVictory" data-pass-this="1">Compartilhar</button>
              <button type="button" class="btn nqvictory-finish" data-action="returnHomeAfterVictory">Voltar à tela inicial</button>
              <button type="button" class="btn nqvictory-finish nqvictory-end" data-action="finishGameCompletely">Encerrar jornada</button>
            </div>
            ${louros}
          </footer>
        </section>
      `;
      document.body.appendChild(modal);
      const painel = modal.querySelector('.nqvictory-card');
      nqDialogo(modal, { painel });
      // No celular deitado a cena e o rodapé podem compartilhar a rolagem.
      if (painel.querySelector('.nqvictory-continue').getBoundingClientRect().bottom > painel.getBoundingClientRect().bottom) {
        painel.querySelector('.nqvictory-reading').focus({ preventScroll: true });
      }
      return true;
    }
    function closeVictoryResults() {
      document.getElementById('victoryModal')?.remove();
      renderHUD();
      saveGame();
    }
    function reopenVictoryResults() {
      if (!state.gameCompleted || state.correctTotal < 100 || state.gameOver ||
          document.querySelector('dialog[open], .nq-overlay, .evolution-popup')) return false;
      return _requestVictoryResults();
    }
    function returnHomeAfterVictory() {
      if (!state.gameCompleted || state.correctTotal < 100) return false;
      document.getElementById('victoryModal')?.remove();
      if (!_doSaveGame()) { _toast('Não foi possível salvar. Sua jornada continua aberta.', 'warning', 6000); return false; }
      goToWelcomeFromGame();
      return true;
    }

    function shareVictory(btn) {
      const text = `🏆 Completei o NefroQuest: Ascension!\n\n✅ 100 questões de nefrologia respondidas\n📊 ${state.score} pontos · Nível ${state.level}\n🎮 Derrotei o Arqui-Nefromante!`;
      return _shareResultText(text, btn, 'Resumo da jornada');
    }
    
    function finishGameCompletely() {
      document.getElementById('victoryModal')?.remove();
      if (!isCharacterPilot() && window.NQNormalProgress?.writable &&
          window.NQNormalProgress.chestReceipts().some(receipt => receipt.phase !== 'consumed')) {
        _toast('Abra o baú pendente antes de encerrar a jornada.', 'info');
        _flushChestRewards();
        _retryChestLibrary();
        return;
      }
      state.completedGame = true;
      saveGame();
      document.querySelector('.modal.show')?.remove();
      finishGame();
    }
    
    function continueAfterCompletion() {
      state.completedGame = true;
      document.getElementById('victoryModal')?.remove();
      document.querySelector('.modal.show')?.remove();
      log('🏆 Campeão! Você continua sua jornada lendária!');
      renderHUD();
      saveGame();
    }

    // ============ SISTEMA DE VIDA EXTRA ============
    function announceExtraLife(amount = 1) {
      if (_pilotAnswerTransaction) {
        const binding = _captureJourneyBinding();
        _afterCharacterCommit(() => { if (_matchesJourneyBinding(binding)) showExtraLifeModal(amount); });
      } else showExtraLifeModal(amount);
    }
    function checkExtraLife(announce = true) {
      // Ganha vida extra a cada 5 níveis (5, 10, 15, 20...)
      if (state.level % 5 === 0 && state.lives < effectiveMaxLives() && !state.extraLifeGiven) {
        state.lives++;
        state.extraLifeGiven = true;
        if (announce) announceExtraLife();
        return 1;
      } else if (state.level % 5 !== 0) {
        state.extraLifeGiven = false;
      }
      return 0;
    }
    
    function showExtraLifeModal(amount = 1) {
      const modal = document.createElement('div');
      modal.className = 'nq-overlay extra-life-popup';
      modal.innerHTML = `
        <div class="modal-content nqlife-card">
          <div class="nqlife-reading" role="region" tabindex="0" aria-label="Detalhes da vida extra">
            <p class="nqlife-intro">Vida extra</p>
            <div class="nqlife-reward"><svg class="nqlife-heart" aria-hidden="true" viewBox="0 0 80 80"><path class="nqlife-fill" d="M40 65 14 41C-3 23 20 7 33 21l7 8 7-8C60 7 83 23 66 41Z"/><path class="nqlife-line" d="M40 65 14 41C-3 23 20 7 33 21l7 8 7-8C60 7 83 23 66 41Z"/></svg><h2>+${amount} ${amount === 1 ? 'vida' : 'vidas'}</h2></div>
            <p class="nqlife-celebration">Os Deuses do Néfron reconhecem sua dedicação!</p>
            <p class="nqlife-description">Continue sua jornada com renovada energia e sabedoria.</p>
          </div>
          <footer class="nqlife-footer"><button class="btn gold" data-close-closest=".extra-life-popup">Continuar</button></footer>
        </div>
      `;
      document.body.appendChild(modal);
      nqDialogo(modal);
      playSound('levelup');
    }

    // ============ POPUP DE EVOLUÇÃO DO PERSONAGEM ============
    function showEvolutionPopup(newLevel, newTitle, newImage) {
      // Remover popup anterior se existir
      document.querySelectorAll('.evolution-popup').forEach(el => el.remove());
      const evolutionTexts = {
        2: "A jornada começa a revelar seus segredos. Seus olhos enxergam o que antes era invisível.",
        3: "Suas células começam a brilhar com conhecimento. Você sente o poder da filtração fluindo em suas veias!",
        4: "Cada questão respondida forja sua mente. O Reino Sombrio do Néfron recua diante de sua luz.",
        5: "Os néfrons reconhecem sua maestria! Você transcende para um novo patamar de sabedoria renal.",
        6: "O equilíbrio ácido-base se dobra à sua vontade. Você é mais do que um estudante — é um guardador.",
        7: "As forças da homeostase se curvam diante de você. Seu domínio sobre o equilíbrio é inegável!",
        8: "Os Glomérulos Antigos reconhecem seu poder. Você penetra nos mistérios das glomerulopatias.",
        9: "Sua aura de conhecimento renal irradia por todo o reino. Pacientes e colegas buscam sua sabedoria.",
        10: "Você alcança a harmonia perfeita entre reabsorção e secreção. Os Deuses do Néfron sorriem para você!",
        11: "As trevas da DRC avançada recuam. Você domina diálise, transplante e as fronteiras da nefroproteção.",
        12: "Seu conhecimento sobre diálise e transplante é incomparável. Você é uma lenda viva!",
        13: "O Arqui-Nefromante sente sua presença. Cada resposta correta enfraquece suas defesas.",
        14: "Você está à beira da transcendência. O poder da homeostase absoluta pulsa em suas mãos.",
        15: "O Arqui-Nefromante treme! Você está pronto para o confronto final. Sua ascensão está completa!"
      };
      
      // Narrativas de lore específicas por personagem
      const loreNarratives = {
        2: {
          'nephros': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Os primeiros ritos do Néfron foram superados. Você começa a ver padrões onde outros veem caos.</em>',
          'aquaria': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">As primeiras ondas do saber te envolvem. Sua sensibilidade para o equilíbrio hídrico desperta.</em>',
          'glomerulus': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Os primeiros dados se organizam em sua mente. O método científico começa a guiar seus passos.</em>'
        },
        3: {
          'nephros': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Os antigos pergaminhos se revelam... Você agora compreende os segredos da filtração glomerular.</em>',
          'aquaria': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">As águas ancestrais sussurram seu nome... Você domina os mistérios da homeostase hídrica.</em>',
          'glomerulus': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Os dados se alinham perfeitamente... Sua mente científica alcança novos horizontes.</em>'
        },
        4: {
          'nephros': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">As Cripta da Creatinina revelou seus segredos. Você avance para os domínios da proteinúria e da lesão tubular.</em>',
          'aquaria': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Os rios do sódio e potássio obedecem à sua voz. Você é guaraniã das correntes vitais.</em>',
          'glomerulus': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Seus modelos preditivos começam a ganhar precisão. A ciência renal curva-se à sua mente analítica.</em>'
        },
        5: {
          'nephros': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">O Conselho dos Néfrons reconhece sua dedicação. Você é digno de portar o título de Guardião.</em>',
          'aquaria': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">As correntes vitais fluem através de você. Sua conexão com as águas da vida se fortalece.</em>',
          'glomerulus': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Suas pesquisas revolucionam o campo. A comunidade científica celebra suas descobertas.</em>'
        },
        6: {
          'nephros': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">O Templo do Equilíbrio Ácido-Base abre suas portas. Você lê o pH urinário como um texto sagrado.</em>',
          'aquaria': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">As marés do sódio e do bicarbonato respondem ao seu toque. Você é a guaraniã do equilíbrio.</em>',
          'glomerulus': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Seus algoritmos de classificação renal são adotados por todo o reino. A ciência te reconhece.</em>'
        },
        7: {
          'nephros': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">As forças da natureza renal se curvam à sua vontade. Você transcende os limites do conhecimento comum.</em>',
          'aquaria': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Você dança entre eletrólitos e osmolaridade com graça divina. O equilíbrio é sua essência.</em>',
          'glomerulus': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Seus experimentos desafiam paradigmas. Você está à beira de uma grande revelação.</em>'
        },
        8: {
          'nephros': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">As Catacumbas das Glomerulopatias se abrem. Você decifra biopsias como um arquélogo do rim.</em>',
          'aquaria': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">As águas profundas da síndrome nefrótica revelam seus segredos. Você é a guaraniã da barreira de filtração.</em>',
          'glomerulus': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Seus estudos sobre podocitopatas são citados em todo o reino. A ciência renal te deve uma dívida.</em>'
        },
        9: {
          'nephros': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">O Oraculo do Transplante te convoca. Você domina imunossupressores e rejeicões com mãos firmes.</em>',
          'aquaria': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Você navega pelas águas turvas da diálise peritoneal com destreza. Cada cateter é uma nova história.</em>',
          'glomerulus': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Seus dados sobre sobrevida em diálise redefinem protocolos. O reino renal te ouve com atenção.</em>'
        },
        10: {
          'nephros': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Os Deuses do Néfron concedem sua bênção. Você alcançou a harmonia perfeita entre ciência e arte.</em>',
          'aquaria': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">As águas primordiais reconhecem você como sua mestra. Seu poder é incontestável.</em>',
          'glomerulus': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Sua tese redefine a nefrologia moderna. Você é uma referência mundial.</em>'
        },
        11: {
          'nephros': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">As Fortalezas da DRC Avançada caem diante de você. Cada paciente em diálise é uma vitória da sua dedicação.</em>',
          'aquaria': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Você domina as águas da ultrafiltracão e da osmose. A hemofiltração obedece à sua vontade.</em>',
          'glomerulus': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Seus ensaios clínicos são apresentados em congressos internacionais. O mundo renal te escuta.</em>'
        },
        12: {
          'nephros': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Lendas serão escritas sobre sua jornada. Você domina tanto o coração quanto os rins.</em>',
          'aquaria': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Seu nome ecoa pelos corredores dos hospitais. Você é a esperança dos pacientes renais.</em>',
          'glomerulus': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Prêmios internacionais aguardam por você. Sua contribuição é inestimável.</em>'
        },
        13: {
          'nephros': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">O Arqui-Nefromante enviou seus emissários. Você os derrotou com cada resposta certa. A batalha final se aproxima.</em>',
          'aquaria': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">As águas do destino convergem para você. Você sente o peso e a glória da jornada que percorreu.</em>',
          'glomerulus': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Sua meta-análise final está quase completa. Os dados apontam para uma verdade que mudará a nefrologia.</em>'
        },
        14: {
          'nephros': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Você está à beira da transcendência. O Arqui-Nefromante treme, mas ainda resiste. Prepare-se para o golpe final.</em>',
          'aquaria': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">As águas primordiais cantam seu nome. Você é a encarnação da homeostase perfeita. A vitória é sua.</em>',
          'glomerulus': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">O último dado foi coletado. Sua tese está pronta para mudar o mundo. A defesa é amanhã.</em>'
        },
        15: {
          'nephros': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">O Arqui-Nefromante sente seu poder crescente. O confronto final se aproxima... Você está pronto.</em>',
          'aquaria': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">As forças das trevas tremem diante de sua luz. Você é a última esperança contra o caos renal.</em>',
          'glomerulus': '<em style="color:#a0aec0;font-size:0.85rem;display:block;margin-top:12px;font-style:italic;">Todos os dados convergem para este momento. A batalha final determinará o futuro da nefrologia.</em>'
        }
      };
      
      const charId = state.character || 'nephros';
      const loreText = (loreNarratives[newLevel] && loreNarratives[newLevel][charId]) || '';
      
      const text = evolutionTexts[newLevel] || "Você evoluiu! Continue sua jornada rumo à maestria nefrológica.";
      
      const modal = document.createElement('div');
      modal.className = 'nq-overlay evolution-popup';
      const narrative = loreText ? loreText.replace(/<[^>]*>/g, '') : text;
      // A arte muda até o nível 10; depois não há um "antes" para comparar.
      const arteAntes = newLevel >= 2 && newLevel <= 10
        ? String(newImage).replace(/nivel_\d+/, `nivel_${String(newLevel - 1).padStart(2, '0')}`) : '';
      modal.innerHTML = `
        <div class="modal-content nqevo-card">
          <div class="nqevo-reading" role="region" tabindex="0" aria-label="Detalhes da evolução">
            <p class="nqevo-intro">Evolução concluída</p>
            <div class="nqevo-hero${arteAntes ? ' nqevo-hero--antes' : ''}">
              ${arteAntes ? `<figure class="nqevo-antes"><img src="${escapeHtml(arteAntes)}" alt=""><figcaption>Antes</figcaption></figure>
              <svg class="nqevo-seta" aria-hidden="true" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7"/></svg>` : ''}
              <div class="nqevo-art"><img src="${escapeHtml(newImage)}" alt="">
                <svg class="nqevo-light" aria-hidden="true" viewBox="0 0 180 220" preserveAspectRatio="none"><rect x="2" y="2" width="176" height="216" rx="7"/></svg>
              </div>
              <div class="nqevo-identity"><span class="nqevo-level">Nível ${escapeHtml(String(newLevel))} alcançado</span><h2>${escapeHtml(newTitle)}</h2><p class="nqevo-description">${escapeHtml(narrative)}</p></div>
            </div>
          </div>
          <footer class="nqevo-footer"><button class="btn gold" data-close-closest=".evolution-popup">Continuar</button></footer>
        </div>
      `;
      document.body.appendChild(modal);
      nqDialogo(modal);
    }

    // ============ SISTEMA DE SAVE/LOAD (localStorage) ============
    const SAVE_KEY = 'nefroquest-save';
    // Clients v6 only know SAVE_KEY. The complete transaction lives in one
    // separate, atomic value; the legacy value is only a compatibility mirror.
    const CANONICAL_SAVE_KEY = 'nefroquest-save-v7';
    let _saveBaseline;
    let _saveOwner;
    let _progressEpoch = 0;
    let _cloudLoadSyncTimer = null;
    let _guestRecoveryAccepted = null;
    let _legacySaveBaseline;
    let _saveCleanupBlocked = false;

    // The optional pilot is a distinct local journey. Its permanent marker
    // survives the benefit window and is never promoted to competitive data.
    function isCharacterPilot() {
      return !!window.NQPilot?.active || _stateData.journeyDomain === 'pilot';
    }
    window.isCharacterPilot = isCharacterPilot;
    function _pilotOrigin() {
      if (isCharacterPilot()) return {domain:'pilot',
        journeyId:_stateData.classBenefits?.journeyId || window.NQPilot?.journeyId || null};
      return {domain:'normal', journeyId:_stateData.classBenefits?.journeyId || null,
        character:_stateData.character, difficulty:_stateData.difficulty, owner:_currentSaveOwner(),
        classBenefits:_stateData.classBenefits ? JSON.parse(JSON.stringify(_stateData.classBenefits)) : null};
    }
    function _captureJourneyBinding() {
      return { epoch: _progressEpoch, owner: _currentSaveOwner(),
        pilot: isCharacterPilot(), context: window.NQPilot?.captureBinding() };
    }
    function _matchesJourneyBinding(binding) {
      return !!binding && binding.epoch === _progressEpoch && binding.owner === _currentSaveOwner() &&
        binding.pilot === isCharacterPilot() &&
        (!binding.context || window.NQPilot?.matchesBinding(binding.context));
    }
    function _reloadJourneyCollections() {
      _invalidateStatsCache();
      try { _masteredSet = new Set(JSON.parse(nqProgressStorage().getItem(MASTERED_KEY) || '[]')); }
      catch (error) { _masteredSet = new Set(); }
      try { unlockedArticles = JSON.parse(nqProgressStorage().getItem('unlockedArticles') || '[]'); }
      catch (error) { unlockedArticles = []; }
      try { _goldMilestoneShown = nqProgressStorage().getItem(GOLD_MILESTONE_KEY) === '1'; }
      catch (error) { _goldMilestoneShown = false; }
      _recentIds = [];
    }
    window._reloadJourneyCollections = _reloadJourneyCollections;
    function cancelPilotGameStart() {
      if (!window.NQPilot?.active || state.gameStarted) return;
      window.NQPilot.release();
      _stateData.classBenefits = null;
      _stateData.journeyDomain = 'normal';
      _reloadJourneyCollections();
      window.refreshCharacterPilotUI?.();
    }
    window.cancelPilotGameStart = cancelPilotGameStart;
    function leavePilotGame() {
      if (!isCharacterPilot()) return true;
      if (state.gameStarted && !state.gameOver && !_doSaveGame()) {
        _toast('Não foi possível salvar o piloto. Retome sua versão salva antes de trocar de jornada.', 'warning', 6000);
        return false;
      }
      _stopLocalJourney();
      window.NQPilot?.release();
      _stateData.classBenefits = null;
      _stateData.journeyDomain = 'normal';
      _reloadJourneyCollections();
      refreshWelcomeSave();
      window.refreshCharacterPilotUI?.();
      return true;
    }
    window.leavePilotGame = leavePilotGame;
    window.NQPilot?.onContextChange(context => {
      if (context.domain !== 'pilot' || context.status !== 'paused') return;
      // Storage failures can be raised during an answer. Finish that stack's
      // rollback before retiring its controls and callbacks.
      queueMicrotask(() => {
        if (!window.NQPilot?.active || window.NQPilot.status !== 'paused') return;
        _stopLocalJourney();
        _reloadJourneyCollections();
        refreshWelcomeSave();
        _toast('O piloto foi pausado para proteger os dados. Retome a versão salva.', 'warning', 6000);
      });
    });

    function _currentSaveOwner() { return authUser?.id || null; }
    function _guestSavePair(raw) { return JSON.stringify([raw, localStorage.getItem(SAVE_KEY)]); }
    function _canonicalSaveRecord() {
      try { return JSON.parse(localStorage.getItem(CANONICAL_SAVE_KEY) || 'null'); } catch (e) { return null; }
    }
    function _isSaveTombstone(record) {
      return record === null || (record && Object.prototype.hasOwnProperty.call(record, 'save') && record.save === null);
    }
    function _canSyncLocalProgress(owner) {
      if (window._authLogoutPending || window.NQ_LEGACY_SAVE_PROMOTION === true) return false;
      try {
        if (window.NQNormalProgress) {
          if (!window.NQNormalProgress.writable) return false;
          const e=window.NQNormalProgress.envelope();
          return e.owner===owner && (!e.save || (!!_readQuestionSaveExtras(e.save) && (!e.save.classBenefits || _normalCharacterSaveValid(e.save,owner))));
        }
        const raw = localStorage.getItem(CANONICAL_SAVE_KEY);
        if (raw === null) return true; // stats/study may exist without a journey
        const record = _canonicalSaveRecord();
        if (!record || typeof record !== 'object' || record.saveOwner !== owner || record.resetReason === 'logout') return false;
        // Invalid ledgers stay local for recovery; never upload or replace them with a tombstone.
        return !!_readQuestionSaveExtras(record) &&
          (!(record.schemaVersion === 9 || record.classBenefits != null) || _normalCharacterSaveValid(record, owner));
      } catch {
        // Sem acesso ao registro local, não se pode inferir que a conta está vazia.
        _cloudStatus('Sincronização pendente · confira o armazenamento do navegador');
        _track('error_cloud_storage');
        return false;
      }
    }
    function _writeSaveTombstone(reason, owner = _currentSaveOwner()) {
      const raw = JSON.stringify({schemaVersion:SAVE_SCHEMA_VERSION, saveOwner:owner,
        saveRevision:crypto.randomUUID(), save:null, resetReason:reason});
      localStorage.setItem(CANONICAL_SAVE_KEY, raw);
      _saveBaseline = raw; _saveOwner = owner; _guestRecoveryAccepted = null;
      return raw;
    }
    function _prepareProgressOwner(owner) {
      if (window.NQNormalProgress) {
        if (!window.NQNormalProgress.writable) return false;
        const current=window.NQNormalProgress.envelope().owner;
        if (current!==owner) return clearLocalProgress('logout',current);
      }
      if (window.NQPilot?.active && window.NQPilot.owner !== owner) {
        _stopLocalJourney();
        window.NQPilot.release();
        _reloadJourneyCollections();
      }
      const record = _canonicalSaveRecord();
      const previous = authUser?.id || (typeof record?.saveOwner === 'string' ? record.saveOwner : null);
      // Session callbacks can switch accounts without going through our logout.
      // Never carry A's history into the query/union/upload for B.
      if (previous && previous !== owner) return clearLocalProgress('logout', previous);
      return !_saveCleanupBlocked;
    }
    window._prepareProgressOwner = _prepareProgressOwner;
    // Ausência de sessão não equivale a Sair. Preserve as fontes de uma conta
    // ativa até que ela volte ou outra conta autenticada conclua a troca.
    window._guestProgressState = function() {
      if (window.NQ_DURABLE_PROGRESS!==true) return 'available';
      if (authUser || window._authLogoutPending || _saveCleanupBlocked) return 'blocked';
      try {
        const raw=localStorage.getItem(CANONICAL_SAVE_KEY);
        if (raw===null && window.NQNormalAuthority.unmarkedOwner(localStorage)!==null) return 'blocked';
        const record=JSON.parse(raw ?? localStorage.getItem(SAVE_KEY));
        if (record?.saveOwner!=null) {
          return record.save===null && record.resetReason==='logout' && raw!==null ? 'handoff' : 'blocked';
        }
        return 'available';
      } catch {return 'blocked';}
    };
    // Uma sessão encerrada sem "Sair" (expirou, ou saiu em outra aba) deixa a
    // jornada protegida da conta anterior presa às fontes compartilhadas. Abrir
    // a autoridade dessa conta repete a retirada do "Sair": a cópia dela fica
    // guardada neste aparelho e a próxima conta entra limpa. Outra aba ainda
    // ativa ou fontes divergentes continuam recusadas pela própria autoridade.
    async function _retireUnclosedOwner(previous) {
      if (!window.NQNormalAuthority?.peek?.({storage:localStorage,owner:previous}).exists ||
          window.NQNormalAuthority.retiredSourcesMatch({storage:localStorage,owner:previous})) return;
      const generation=_authSessionEpoch;
      let instance=null;
      try {
        if (window._normalAuthorityRelease) {
          await window._normalAuthorityRelease;
          if (generation !== _authSessionEpoch) return;
        }
        if (window.NQ_REQUIRES_QUESTION_REVISIONS && !Array.isArray(window.NQQuestionRevisionHistory)) {
          await _loadQuestionHistory();
          if (generation !== _authSessionEpoch) return;
        }
        instance=window.NQNormalAuthority.create(_normalAuthorityOptions(previous,()=>previous));
        await instance.bootstrap({archiveStaleLegacy:true});
        if (generation===_authSessionEpoch && instance.writable) instance.retireLegacySources();
      } catch (_) { /* clearLocalProgress mantém a recusa e explica o próximo passo. */ }
      finally { await instance?.release(); }
    }
    window._prepareProgressOwnerAsync = async function(owner) {
      const retryingLegacy = _legacyTabIssue?.owner === owner && _legacyTabIssue?.generation === _authSessionEpoch;
      if (window.NQ_DURABLE_PROGRESS === true && owner && owner === _currentSaveOwner() &&
          (retryingLegacy || (window.NQNormalProgress && !window.NQNormalProgress.writable))) {
        // A progress pause does not invalidate a token refresh for the same account.
        return true;
      }
      if (window.NQ_DURABLE_PROGRESS===true && !window._authLogoutPending && !window.NQNormalProgress) {
        const current = _currentSaveOwner();
        if (current===null && owner===null) {
          const guest=window._guestProgressState();
          if (guest!=='available') return guest==='handoff';
        }
        const preview = window.NQNormalAuthority?.peek?.({storage:localStorage,owner:current});
        // Antes de o SDK restaurar a sessão, current ainda é null. Reabrir o
        // visitante já arquivado disputaria as fontes que a conta recebeu.
        // A validação da conta e a proteção na troca de titular seguem abaixo.
        const archivedGuest = current === null && preview?.exists && window.NQNormalAuthority.guestHandedOff?.(localStorage);
        // Uma segunda notificação do SDK não é uma troca de conta. Se a
        // primeira aba detém a escrita, renovar a sessão não exige retomá-la.
        // Exija o mesmo titular nas fontes compartilhadas, inclusive sem save.
        if (current && current === owner && preview?.exists && !_saveCleanupBlocked) {
          try {
            const raw = localStorage.getItem(CANONICAL_SAVE_KEY);
            const activeOwner = raw === null ? window.NQNormalAuthority.unmarkedOwner(localStorage)
              : JSON.parse(raw)?.saveOwner;
            if (activeOwner === owner) return _prepareProgressOwner(owner);
          } catch { return false; }
        }
        if (preview?.exists && !archivedGuest && !await _ensureNormalAuthority()) return false;
      }
      const record=_canonicalSaveRecord();
      let unmarked=null;
      if (window.NQ_DURABLE_PROGRESS===true && !record && !authUser && !window.NQNormalProgress) {
        unmarked=window.NQNormalAuthority?.unmarkedOwner?.(localStorage);
        if (unmarked===false) return false;
      }
      const previous=authUser?.id || (typeof record?.saveOwner==='string' ? record.saveOwner : unmarked);
      if (window.NQ_DURABLE_PROGRESS===true && !window._authLogoutPending && !window.NQNormalProgress &&
          previous && previous!==owner) {
        const generation=_authSessionEpoch;
        await _retireUnclosedOwner(previous);
        if (generation!==_authSessionEpoch) return false;
        if (unmarked && _canonicalSaveRecord()?.saveOwner!==unmarked) {
          _toast('Não foi possível trocar de conta. Salve seu progresso, feche as outras abas do NefroQuest e recarregue esta página.', 'warning', 8000);
          return false;
        }
      }
      return _prepareProgressOwner(owner);
    };


    function _signedOutSaveNeedsLogin(owner) {
      const record = _canonicalSaveRecord();
      return record?.save === null && record.resetReason === 'logout' && record.saveOwner === owner;
    }
    window._signedOutSaveNeedsLogin = _signedOutSaveNeedsLogin;

    function _stopLocalJourney() {
      const retiredQuestionReport = document.getElementById('flagPopup');
      ++_progressEpoch;
      retiredQuestionReport?.remove();
      _retireChestRewardContext();
      window._retireAdminContext?.();
      window._retireMinigameContext?.();
      window._resetCloudSync?.();
      window.resetMentorQuestion?.();
      _currentQuestionRevision = null; _currentQuestionRevisionOriginRaw = null;
      window.NQPilot?.rollback();
      _pilotAnswerTransaction = null;
      _nextQuestionOrigin = null;
      clearTimeout(_questionRenderUnlockTimer);
      _questionRenderUnlockTimer = null;
      _loadingNextQuestion = false;
      _continueGameCleanup?.(true);
      _continueGamePending = false;
      pendingScore = null;
      _pendingRating = null;
      clearTimeout(_autoSaveTimer);
      clearTimeout(_saveTimer);
      clearTimeout(_cloudSyncTimer);
      clearTimeout(_cloudLoadSyncTimer);
      _autoSaveTimer = _saveTimer = _cloudSyncTimer = _cloudLoadSyncTimer = null;
      if (document.querySelector('.panel.left.mobile-open')) document.getElementById('mobileOverlay')?.click();
      document.getElementById('heroLoreModal')?.remove();
      if (typeof window.closeDashboard === 'function') window.closeDashboard({restoreFocus:false});
      // Bypass the Proxy: cleanup must not schedule a new autosave.
      Object.assign(_stateData, {
        gameStarted: false, gameOver: false, character: null, current: null,
        queue: [], idx: 0, level:1, gold:0, score:0, xp:0, xpToNext:200,
        lives:3, maxLives:3, streak:0, difficulty:'normal', bonusUses:0,
        correctTotal:0, narrativeShown:0, bossIntroShown:false, battleFinalShown:false,
        chestsOpened:0, legendaryAbilityUsed:{}, bossLog:[], answered:false,
        extraLifeGiven:false, chestCorrectCount:0, chestTarget:5,
        gameCompleted:false, completedGame:false, bossStunActive:false,
        selectedCharacter:null, hp:0, maxHp:0,
        classBenefits:null, journeyDomain:'normal', questionOrigin:'campaign',
        pilotLastAnswer:null, characterLastAnswer:null, questionAnswer:null, guestJourneyAnswers:0, journeyAnswerOrdinal:0, pilotJourneyAccounted:false,
        forjaPending: null, obtainedItems: [], allItemsCollectedNotified: false,
        equipment: Object.fromEntries(['helmet', 'glove', 'armor', 'weapon', 'relic', 'boot']
          .map(slot => [slot, {n:'Vazio',rar:'common',atk:0,def:0,kno:0,luck:0}]))
      });
      if (_progressSandboxMode === 'guest') {
        _progressSandboxMode = null;
        delete document.body.dataset.progressSandbox;
      }
      window.NQGuestJourney?.retire?.();
      if (_forja) {
        _forjaLiberarDialogo();
        _forja.origem.elementos.forEach(({ el, hidden, inert }) => {
          el.classList.toggle('hidden', hidden); el.inert = inert;
        });
        _forja = null;
      }
      window._pendingDiff = null;
      document.getElementById('charIntroOverlay')?.remove();
      if (document.getElementById('charSelectModal')) window.closeCharSelectModal?.(false);
      document.getElementById('forjaPage')?.remove();
      document.getElementById('nqSaveRecovery')?.remove();
      document.getElementById('equipComparePopup')?.remove();
      document.getElementById('equipCompareOverlay')?.remove();
      document.getElementById('mobileActionConfirm')?.remove();
      window._mobileActionCallbacks = {};
      if (showActionConfirmPopup._listener) {
        document.removeEventListener('click', showActionConfirmPopup._listener);
        showActionConfirmPopup._listener = null;
      }
      document.getElementById('autoChestPopup')?.remove();
      document.getElementById('goldMilestonePopup')?.remove();
      document.getElementById('defeatScreen')?.remove();
      _pilotRestoredQuestion = false;
      if (window.NQPilot?.active) window.NQPilot.release();
      document.body.classList.remove('nq-studying', 'boss-battle-mode', 'arqui-nefromante-final', 'boss-stun-active', 'boss-hp-critical', 'rd-game-over');
      document.getElementById('mainApp')?.classList.add('hidden');
      const welcome = document.getElementById('welcomeScreen');
      if (welcome) {
        welcome.style.opacity = '';
        welcome.style.transition = '';
        welcome.inert = false;
        welcome.classList.remove('hidden');
      }
      _invalidateStatsCache();
    }
    window._stopLocalJourney = _stopLocalJourney;

    function _mirrorLegacySave(raw) {
      // A mirror failure must never undo a transaction already committed.
      try { localStorage.setItem(SAVE_KEY, raw); } catch (e) { /* canonical save remains valid */ }
    }

    function _showGuestSaveRecovery(raw) {
      if (document.getElementById('nqSaveRecovery')) return;
      window.NQModePicker?.cancel();
      const claimOwner = _currentSaveOwner();
      const dialog = document.createElement('div');
      dialog.id = 'nqSaveRecovery';
      dialog.className = 'nq-overlay';
      dialog.dataset.nqUi = 'lumen';
      dialog.style.cssText = 'position:fixed;inset:0;z-index:10001;display:flex;flex-direction:column;align-items:center;padding:16px;background:rgba(0,0,0,.9);overflow:auto';
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-labelledby', 'nqSaveRecoveryTitle');
      dialog.setAttribute('aria-describedby', 'nqSaveRecoveryDescription');
      dialog.innerHTML = `<div class="modal-content" style="width:100%;max-width:440px;box-sizing:border-box;overflow-wrap:anywhere;flex-shrink:0;margin:auto 0">
        <h2 id="nqSaveRecoveryTitle">Qual jornada deseja continuar?</h2>
        <p id="nqSaveRecoveryDescription">${claimOwner
          ? 'Há uma jornada de visitante protegida neste aparelho. Use-a nesta conta somente se ela for sua. Usar a jornada da conta descarta a jornada deste aparelho, inclusive qualquer escolha da Forja ainda pendente.'
          : 'Há uma jornada protegida neste aparelho e outra aba mudou os dados antigos. Retome a jornada protegida somente se ela for sua. Começar uma nova descarta essa jornada.'}</p>
        <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:20px">
          <button type="button" class="btn" style="max-width:100%;min-height:44px;white-space:normal;overflow-wrap:anywhere" data-recovery="resume">${claimOwner ? 'Usar jornada deste aparelho nesta conta' : 'Retomar jornada protegida'}</button>
          <button type="button" class="btn sec" style="max-width:100%;min-height:44px;white-space:normal;overflow-wrap:anywhere" data-recovery="discard">${claimOwner ? 'Usar jornada da conta' : 'Começar uma nova jornada'}</button>
        </div>
      </div>`;
      dialog.querySelector('[data-recovery="resume"]').onclick = () => {
        // Reconcile again: the choice must not restore an older snapshot.
        if (_currentSaveOwner() !== claimOwner || localStorage.getItem(CANONICAL_SAVE_KEY) !== raw) {
          dialog.remove(); refreshWelcomeSave(); return;
        }
        let adoptedRaw = raw;
        if (claimOwner) {
          const adopted = JSON.parse(raw);
          adopted.saveOwner = claimOwner; adopted.saveRevision = crypto.randomUUID(); adopted.timestamp = Date.now();
          adoptedRaw = JSON.stringify(adopted);
          try { localStorage.setItem(CANONICAL_SAVE_KEY, adoptedRaw); }
          catch (e) { _warnStorageFull(); return; }
          _saveOwner = claimOwner; _saveBaseline = adoptedRaw;
        }
        _mirrorLegacySave(adoptedRaw);
        _guestRecoveryAccepted = _guestSavePair(adoptedRaw);
        _legacySaveBaseline = localStorage.getItem(SAVE_KEY);
        dialog.remove();
        refreshWelcomeSave();
        continueGame();
      };
      dialog.querySelector('[data-recovery="discard"]').onclick = () => {
        if (_currentSaveOwner() !== claimOwner || localStorage.getItem(CANONICAL_SAVE_KEY) !== raw) {
          dialog.remove(); refreshWelcomeSave(); return;
        }
        if (!clearLocalProgress(claimOwner ? 'logout' : 'reset')) return;
        dialog.remove();
        if (claimOwner) {
          _loadProgressFromCloud().then(() => { if (_currentSaveOwner() === claimOwner) refreshWelcomeSave(); });
        } else { refreshWelcomeSave(); startNewFromWelcome(); }
      };
      dialog.addEventListener('keydown', event => {
        if (event.key !== 'Tab') return;
        const buttons = [...dialog.querySelectorAll('button')];
        const next = event.shiftKey ? buttons.at(-1) : buttons[0];
        if ((event.shiftKey && document.activeElement === buttons[0]) ||
            (!event.shiftKey && document.activeElement === buttons.at(-1))) {
          event.preventDefault(); next.focus();
        }
      });
      document.body.appendChild(dialog);
      const backgrounds = [...document.body.children].filter(el => el !== dialog && el.tagName !== 'SCRIPT')
        .map(el => ({el,inert:el.inert}));
      backgrounds.forEach(({el}) => {el.inert = true;});
      const cleanup = new MutationObserver(() => {
        if (dialog.isConnected) return;
        cleanup.disconnect();
        backgrounds.forEach(({el,inert}) => {if (el.isConnected) el.inert = inert;});
        window.dispatchEvent(new Event('nq-progress-dialog-closed'));
      });
      cleanup.observe(document.body,{childList:true});
      dialog.querySelector('button').focus();
    }

    window.addEventListener('storage', event => {
      if (event.storageArea !== localStorage) return;
      if (event.key === CANONICAL_SAVE_KEY && event.newValue &&
          localStorage.getItem(CANONICAL_SAVE_KEY) === event.newValue) {
        const shared = _canonicalSaveRecord();
        if (shared?.save === null && shared.resetReason === 'logout' &&
            window._retireAuthFromSharedLogout?.(shared.saveOwner, event.newValue)) return;
      }
      if (window.NQPilot?.active) return; // The pilot guards its own revision and lease.
      if (window.NQNormalProgress && [null, CANONICAL_SAVE_KEY, SAVE_KEY, 'unlockedArticles',
          'nefroquest_total_accumulated_knowledge'].includes(event.key)) {
        if (!window.NQNormalProgress.writable) {
          _legacyTabIssue = {owner: _currentSaveOwner(), generation: _authSessionEpoch};
          if (state.gameStarted) _stopLocalJourney();
          refreshWelcomeSave();
        }
        return;
      }
      if ((event.key === CANONICAL_SAVE_KEY || event.key === null) &&
          state.gameStarted && localStorage.getItem(CANONICAL_SAVE_KEY) !== _saveBaseline) {
        _stopLocalJourney();
        _toast('A jornada mudou em outra aba. Retome a versão salva para continuar.', 'info', 6000);
        refreshWelcomeSave();
      }
      if (event.key === SAVE_KEY && _currentSaveOwner() === null) {
        const raw = localStorage.getItem(CANONICAL_SAVE_KEY);
        let save = null;
        try { save = JSON.parse(raw || 'null'); } catch (e) {}
        if (save?.saveOwner === null && localStorage.getItem(SAVE_KEY) !== raw) {
          _guestRecoveryAccepted = null;
          if (state.gameStarted) _stopLocalJourney();
          refreshWelcomeSave();
        }
      }
    });
    const STATS_KEY = 'nefroquest-stats';
    const MASTERED_KEY = 'nefroquest-mastered';
    // Schema version — incrementar ao adicionar campos obrigatórios ao saveData
    // Histórico: 1 = original  2 = bossIntroShown + chestsOpened  3 = legendaryAbilityUsed  4 = difficulty + maxLives  5 = relic1 + relic2 double relics  6 = 6-slot diablo grid layout
    const SAVE_SCHEMA_VERSION = 7;

    // ============ FREEMIUM ============
    // Reconhece admin via JWT custom claim (app_metadata.is_admin).
    // Segurança real está no RLS.
    function isAdminUser() {
      if (!authUser) return false;
      if (authUser.app_metadata?.is_admin === true) return true;
      return false;
    }

    const FREE_QUESTIONS_LIMIT = 50;
    const PREMIUM_KEY = 'nefroquest-premium';
    const WHITELIST_KEY = 'nefroquest-whitelist';
    const IDENTITY_KEY = 'nq-identity'; // 'study' | 'combat'
    const _lang = (navigator.language || 'pt').startsWith('pt') ? 'pt' : 'en';
    // Expõe o idioma detectado para outros módulos (single source of truth).
    // Veja o helper t(pt, en) em utils.js para strings bilíngues.
    window.NQ_CONFIG = window.NQ_CONFIG || {};
    window.NQ_CONFIG.lang = _lang;
    // O checkout cobra em reais para todo mundo; mostrar dólar prometia outro preço.
    const PRICE_MONTHLY  = 'R$14,90';
    const PRICE_LIFETIME = 'R$199,00';
    
    // ── Cache de stats (evita JSON.parse a cada resposta) ──
    let _statsCache = null;
    function getGameStats() {
      if (_statsCache) return Object.assign({}, _statsCache);
      const def = {gamesPlayed:0,bestLevel:0,bestScore:0,questionsAnsweredAllTime:0};
      try { _statsCache = Object.assign({}, def, JSON.parse(nqProgressStorage().getItem(STATS_KEY) || '{}')); }
      catch(e) { _statsCache = def; }
      return Object.assign({}, _statsCache);
    }
    function getNormalGameStats() {
      const defaults = {gamesPlayed:0,bestLevel:0,bestScore:0,questionsAnsweredAllTime:0};
      try { return Object.assign(defaults, JSON.parse(localStorage.getItem(STATS_KEY) || '{}')); }
      catch (error) { return defaults; }
    }
    window.getNormalGameStats = getNormalGameStats;
    // O recorde é de acertos em uma única tentativa Hardcore, não da
    // pontuação geral ou da soma de acertos entre jornadas.
    const _hardcoreCorrect = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
    function _hardcoreAttemptCorrect(save) {
      return save?.difficulty === 'hardcore' && save.journeyDomain !== 'pilot' &&
        save.gameStarted === true && Object.prototype.hasOwnProperty.call(characters, save.character)
        ? _hardcoreCorrect(save.correctTotal) : null;
    }
    function _hardcoreSavedCorrect() {
      try {
        const owner = _currentSaveOwner();
        if (window.NQNormalProgress) {
          const save = window.NQNormalProgress.loadSave();
          return save?.saveOwner === owner ? _hardcoreAttemptCorrect(save) : null;
        }
        const canonical = localStorage.getItem(CANONICAL_SAVE_KEY);
        const save = JSON.parse(canonical ?? (owner === null ? localStorage.getItem(SAVE_KEY) : null) ?? 'null');
        if (!save || (canonical !== null ? save.saveOwner !== owner : (save.saveOwner ?? null) !== owner)) return null;
        return _hardcoreAttemptCorrect(save);
      } catch (_) { return null; }
    }
    function _maxHardcoreCorrect(...values) {
      const valid = values.map(_hardcoreCorrect).filter(value => value !== null);
      return valid.length ? Math.max(...valid) : null;
    }
    function _hardcoreRecordFor(stats, owner) {
      const record = stats?.bestHardcoreCorrect;
      return record?.owner === owner ? _hardcoreCorrect(record.correct) : null;
    }
    function _recordHardcoreBest(stats, value, owner = _currentSaveOwner()) {
      const previous = _hardcoreRecordFor(stats, owner);
      const best = _maxHardcoreCorrect(previous, value);
      if (best === null || best === previous) return false;
      stats.bestHardcoreCorrect = { owner, correct: best };
      return true;
    }
    function _persistHardcoreBest(value) {
      if (value === null || isCharacterPilot() || isProgressSandbox()) return;
      const stats = getNormalGameStats();
      if (!_recordHardcoreBest(stats, value)) return;
      try {
        localStorage.setItem(STATS_KEY, JSON.stringify(stats));
        _invalidateStatsCache();
      } catch (_) { _warnStorageFull(); }
    }
    window.getHardcoreBestCorrect = function () {
      if (isCharacterPilot() || isProgressSandbox()) return null;
      return _maxHardcoreCorrect(_hardcoreRecordFor(getNormalGameStats(), _currentSaveOwner()), _hardcoreSavedCorrect());
    };
    function getEntitlementQuestionsAnswered() {
      const normalAnswered = Math.max(0, Number(getNormalGameStats().questionsAnsweredAllTime) || 0);
      if (!isCharacterPilot()) return normalAnswered;
      let pilotAnswered = 0;
      try {
        const pilotStats = JSON.parse(window.NQPilot?.peekProgress(STATS_KEY, _currentSaveOwner()) || '{}');
        pilotAnswered = Math.max(0, Number(pilotStats.questionsAnsweredAllTime) || 0);
      } catch (error) { /* Invalid pilot records cannot supply an entitlement. */ }
      return normalAnswered + pilotAnswered;
    }
    window.getEntitlementQuestionsAnswered = getEntitlementQuestionsAnswered;
    function _saveBeforeDomainSwitch() {
      if (!state.gameStarted || state.gameOver) return true;
      if (isCharacterPilot()) return _doSaveGame();
      const raw = localStorage.getItem(CANONICAL_SAVE_KEY);
      const record = _canonicalSaveRecord();
      if (record?.character && [SAVE_SCHEMA_VERSION,9].includes(record.schemaVersion) &&
          record.saveOwner === _currentSaveOwner() &&
          (_saveBaseline === undefined || _saveBaseline === raw) &&
          (record.saveOwner !== null || localStorage.getItem(SAVE_KEY) === raw)) {
        const unchanged = Object.entries(record).every(([key, value]) => {
          if (['timestamp','schemaVersion','saveOwner','saveRevision'].includes(key)) return true;
          const current = key === 'queueIds' ? state.queue.map(question => question.id)
            : key === 'recentIds' ? _recentIds : key === 'currentQuestionId' ? state.current?.id || null
            : ['questionPresentation','wrongAnswerSnapshots'].includes(key) ? _questionSaveExtras()?.[key] : _stateData[key];
          return JSON.stringify(value) === JSON.stringify(current);
        });
        // Avoid a new timestamp/revision when the normal journey is durable.
        if (unchanged) {
          clearTimeout(_autoSaveTimer); clearTimeout(_saveTimer);
          _autoSaveTimer = _saveTimer = null;
          return true;
        }
      }
      return _doSaveGame();
    }
    function _invalidateStatsCache() { _statsCache = null; }

    let _storageWarnShown = false;
    function _warnStorageFull() {
      if (_storageWarnShown) return;
      _storageWarnShown = true;
      if (typeof _toast === 'function') _toast('Armazenamento cheio — estatísticas podem não ser salvas. Libere espaço no navegador.', 'warning', 7000);
      if (typeof _track === 'function') _track('error_localstorage_full', {});
    }

    function updateGameStats() {
      if (isProgressSandbox()) return;
      const stats = getGameStats();
      stats.gamesPlayed++;
      if (state.level > stats.bestLevel) stats.bestLevel = state.level;
      if (state.score > stats.bestScore) stats.bestScore = state.score;
      if (!isCharacterPilot()) _recordHardcoreBest(stats, _hardcoreAttemptCorrect(state));
      try { nqProgressStorage().setItem(STATS_KEY, JSON.stringify(stats)); } catch(e) { _warnStorageFull(); }
      _invalidateStatsCache();
      _scheduleCloudSync();
    }

    // A sessão só recebe acesso após uma leitura autenticada do servidor.
    // Marcadores antigos não são aceitos, nem quando o navegador fica offline.
    let _verifiedPremium = null;
    let _premiumProfileRevision = 0;
    let _premiumProfileFlight = null;
    let _premiumProfileResolved = null;
    function _premiumOwner() {
      return authUser?.id ? { id: authUser.id, email: authUser.email, epoch: _authSessionEpoch } : null;
    }
    function _premiumOwnerCurrent(owner) {
      return !!owner && authUser?.id === owner.id && authUser.email === owner.email && _authSessionEpoch === owner.epoch;
    }
    function _discardLegacyPremiumFlags() {
      try {
        for (const key of [PREMIUM_KEY, WHITELIST_KEY, 'nefroquest-premium-sig', 'nefroquest-whitelist-sig']) {
          localStorage.removeItem(key);
        }
      } catch { /* Storage indisponível não bloqueia uma confirmação do servidor. */ }
    }
    function _invalidatePremiumCache() {
      ++_premiumProfileRevision;
      _verifiedPremium = _premiumProfileResolved = _premiumProfileFlight = null;
      _discardLegacyPremiumFlags();
    }
    function isPremium() {
      return isAdminUser() || (_premiumOwnerCurrent(_verifiedPremium) &&
        (_verifiedPremium.expiresAt === null || _verifiedPremium.expiresAt > Date.now()));
    }
    window.isPremium = isPremium;
    window._invalidatePremiumCache = _invalidatePremiumCache;

    // Para vitalício, o banco retorna explicitamente null; valores inválidos não
    // podem transformar um mensal em vitalício.
    function _premiumAtivo(profile) {
      return profile?.is_premium === true && (profile.premium_expires_at === null ||
        Date.parse(profile.premium_expires_at) > Date.now());
    }
    window._premiumAtivo = _premiumAtivo;

    function _loadPremiumFromDB() {
      if (!_supaClient || !authUser) return Promise.resolve(false);
      if (isAdminUser()) return Promise.resolve(true);
      const client = _supaClient, owner = _premiumOwner();
      if (!owner) return Promise.resolve(false);
      _discardLegacyPremiumFlags();
      const revision = ++_premiumProfileRevision;
      const current = () => revision === _premiumProfileRevision &&
        _supaClient === client && _premiumOwnerCurrent(owner);
      const flight = { owner, revision, promise: null, startedAt: Date.now() };
      _premiumProfileFlight = flight;
      flight.promise = (async () => {
        try {
          const { data: profile, error } = await client
            .from('profiles').select('is_premium, premium_expires_at').eq('id', owner.id).single();
          // Erro de rede não revoga uma concessão verificada nesta sessão.
          if (error || !current() || typeof profile?.is_premium !== 'boolean' ||
              (profile.is_premium && profile.premium_expires_at !== null &&
                !Number.isFinite(Date.parse(profile.premium_expires_at)))) return false;
          if (_premiumAtivo(profile)) {
            _verifiedPremium = { ...owner, source: 'profile',
              expiresAt: profile.premium_expires_at === null ? null : Date.parse(profile.premium_expires_at) };
            _premiumProfileResolved = { ...owner, source: 'profile', revision };
            return true;
          }
          // Um perfil explicitamente inativo revoga acesso por compra; a lista
          // de acesso é outra fonte e pode estar transitoriamente indisponível.
          if (_premiumOwnerCurrent(_verifiedPremium) && _verifiedPremium.source === 'profile') {
            _verifiedPremium = null;
            _premiumProfileResolved = null;
          }
          const { data: wl, error: wlError } = await client
            .from('access_whitelist').select('email').eq('email', owner.email).maybeSingle();
          if (wlError || !current()) return false;
          _verifiedPremium = wl?.email === owner.email && !!owner.email
            ? { ...owner, source: 'whitelist', expiresAt: null } : null;
          _premiumProfileResolved = { ...owner, revision };
          return !!_verifiedPremium;
        } catch { return false; }
      })().finally(() => { if (_premiumProfileFlight === flight) _premiumProfileFlight = null; });
      return flight.promise;
    }
    function _premiumAccessKnown() {
      return isPremium() || (_premiumOwnerCurrent(_premiumProfileResolved) &&
        _premiumProfileResolved.source !== 'profile');
    }
    const PREMIUM_CHECK_TIMEOUT_MS = 8000;
    async function _awaitPremiumAccess({ refresh = false } = {}) {
      if (isAdminUser()) return 'premium';
      const owner = _premiumOwner();
      if (!owner) return 'free';
      if (!refresh && _premiumAccessKnown()) return isPremium() ? 'premium' : 'free';
      if (!_supaClient) return 'pending';
      const flight = _premiumProfileFlight;
      const reuse = !refresh && _premiumOwnerCurrent(flight?.owner) &&
        Date.now() - flight.startedAt < PREMIUM_CHECK_TIMEOUT_MS;
      const request = reuse ? flight.promise : _loadPremiumFromDB();
      const revision = _premiumProfileFlight?.revision;
      let timer;
      try {
        const completed = await Promise.race([
          request.then(() => true),
          new Promise(resolve => { timer = setTimeout(() => resolve(false), PREMIUM_CHECK_TIMEOUT_MS); })
        ]);
        if (!_premiumOwnerCurrent(owner)) return 'stale';
        if (completed && revision === _premiumProfileResolved?.revision && _premiumAccessKnown()) {
          return isPremium() ? 'premium' : 'free';
        }
        return 'pending';
      } finally {
        clearTimeout(timer);
      }
    }
    function _needsJourneyPremiumCheck() {
      return !_guestMode && !!authUser && !isPremium() && getEntitlementQuestionsAnswered() >= FREE_QUESTIONS_LIMIT;
    }
    let _journeyPremiumCheck = null;
    function _showJourneyPremiumCheck() {
      const owner = _premiumOwner();
      const binding = _captureJourneyBinding();
      const question = state.current;
      const journey = document.getElementById('mainApp');
      if (!journey || journey.inert || journey.classList.contains('hidden')) return;
      if (_premiumAccessKnown()) { showPricingModal(); return; }
      if (_journeyPremiumCheck?.question === question &&
          _premiumOwnerCurrent(_journeyPremiumCheck.owner) &&
          _matchesJourneyBinding(_journeyPremiumCheck.binding)) return;
      // Mantém o controle de próxima questão acessível como nova tentativa
      // sem abrir cobrança antes da resposta do servidor.
      ui.nextBtn.classList.remove('hidden');
      ui.dockNextBtn?.classList.remove('disabled');
      ui.nextBtn.textContent = 'Verificar meu acesso';
      const check = { owner, binding, question };
      _journeyPremiumCheck = check;
      _awaitPremiumAccess().then(access => {
        if (_journeyPremiumCheck !== check) return;
        _journeyPremiumCheck = null;
        if (journey.inert || journey.classList.contains('hidden') || !_matchesJourneyBinding(binding) ||
            !_premiumOwnerCurrent(owner) || state.current !== question || !state.answered) return;
        if (access === 'premium') ui.nextBtn.textContent = 'Próxima pergunta';
        else if (access === 'free') showPricingModal();
        else _toast('Não foi possível verificar seu acesso. Tente novamente.', 'info', 4000);
      });
    }

    function _incrementQuestionsAnswered() {
      if (isProgressSandbox()) return;
      const stats = getGameStats();
      stats.questionsAnsweredAllTime = (stats.questionsAnsweredAllTime || 0) + 1;
      try { nqProgressStorage().setItem(STATS_KEY, JSON.stringify(stats)); } catch(e) { _warnStorageFull(); }
      _invalidateStatsCache();
    }
    
    // Debounce do saveGame para evitar escritas excessivas no localStorage
    let _saveTimer = null;
    let _pilotAnswerTransaction = null;
    let _normalJourneyStaging = false;
    let _normalJourneyDiscardPending = false;
    let _characterCloudConflict = false;
    function _normalBenefitsValid(save = _stateData, owner = _currentSaveOwner()) {
      return save.journeyDomain !== 'pilot' && ['easy','normal','hard'].includes(save.difficulty) &&
        !!window.NQCharacterBenefits?.valid(save.classBenefits,
        {character:save.character, difficulty:save.difficulty, owner});
    }
    function _answerChoice(question, choice) {
      if (!question || !Array.isArray(question.o) || !Number.isSafeInteger(question.a) ||
          question.a < 0 || question.a >= question.o.length || !Number.isSafeInteger(choice) ||
          choice < 0 || choice >= question.o.length) return null;
      const originalChoice = window.NQAnswers ? window.NQAnswers.originalIndex(question, choice)
        : question._answerPresentation ? null : choice;
      const optionId = window.NQAnswers?.optionId(question, choice) ?? null;
      if (originalChoice === null || (question._answerPresentation && optionId === null)) return null;
      return {questionId:String(question.id), choice, originalChoice, optionId, correct:choice === question.a};
    }
    function _answerChoiceMatches(question, result) {
      const expected = result && _answerChoice(question, result.choice);
      return !!expected && ['questionId','choice','originalChoice','optionId','correct']
        .every(key => expected[key] === result[key]);
    }
    let _currentQuestionRevision = null;
    let _currentQuestionRevisionOriginRaw = null;
    let _publishedQuestionVerifier = null;
    function _requiresQuestionRevisionCatalog() {
      return ['NQ_REQUIRES_QUESTION_REVISIONS', 'NQQuestionRevisions', 'NQQuestionRevisionManifest',
        'NQQuestionRevisionHistory', 'questionRevisionCatalog'].some(key => typeof window[key] !== 'undefined');
    }
    function _questionRevisionVerifier() {
      if (!window.NQQuestionRevisions || !window.NQQuestionRevisionManifest || !window.NQQuestionRevisionHistory) return null;
      if (_publishedQuestionVerifier) return _publishedQuestionVerifier;
      try {
        _publishedQuestionVerifier = window.NQQuestionRevisions.createVerifier({
          manifest:window.NQQuestionRevisionManifest, history:window.NQQuestionRevisionHistory});
        return _publishedQuestionVerifier;
      } catch (error) { console.error('[NQ] Published question catalog unavailable', error); return null; }
    }
    function _inspectPublishedQuestion(question, binding) {
      const resolver = window.questionRevisionCatalog || _questionRevisionVerifier();
      return resolver?.inspect(question, {profile:'main', ...(binding !== undefined ? {binding} : {})})
        || {status:'unavailable', candidates:[]};
    }
    function _knownPublishedQuestion(question, binding) {
      // Earlier bundles/isolated legacy fixtures do not define any revision globals.
      // The current HTML declares the requirement even when its script downloads fail.
      if (!_requiresQuestionRevisionCatalog()) {
        const restored = window.NQAnswers?.restore(question);
        return restored ? {question:restored, legacyRuntime:true, historical:false,
          sourceRevision:restored._answerPresentation?.sourceRevision} : null;
      }
      const result = _inspectPublishedQuestion(question, binding);
      return result.status === 'known' ? result.value : null;
    }
    function _wrongAnswerSnapshot(wrong) {
      if (!wrong || typeof wrong !== 'object') return null;
      const {chosen, authoredChoice, selectedOptionId, answerEventId, questionRevisionBinding, ...question} = wrong;
      const snapshot = window.NQAnswers?.snapshot(question);
      const result = snapshot && _answerChoice(snapshot, chosen);
      const revision = snapshot && _knownPublishedQuestion(snapshot, questionRevisionBinding);
      if (!revision || !result || result.correct || (authoredChoice !== undefined && authoredChoice !== result.originalChoice) ||
          (selectedOptionId !== undefined && selectedOptionId !== result.optionId)) return null;
      return {questionPresentation:snapshot, choice:chosen, originalChoice:result.originalChoice,
        optionId:result.optionId, eventId:answerEventId ?? null,
        ...(revision.binding ? {questionRevisionBinding:revision.binding} : {})};
    }
    function _questionSaveExtras() {
      if (!state.current?._answerPresentation) return {};
      const questionPresentation = window.NQAnswers?.snapshot(state.current);
      const existingBinding = _currentQuestionRevision && questionPresentation &&
        _currentQuestionRevision.sourceRevision === questionPresentation._answerPresentation?.sourceRevision
        ? _currentQuestionRevision.binding : undefined;
      const revision = questionPresentation && _knownPublishedQuestion(questionPresentation, existingBinding);
      if (!revision || !questionPresentation || (state.answered && !_answerChoiceMatches(questionPresentation, state.questionAnswer)) ||
          (!state.answered && state.questionAnswer !== null)) return null;
      const wrongs = _sessionWrongAnswers.slice();
      const prospective = _pilotAnswerTransaction?.normal && _pilotAnswerTransaction.prospectiveWrong;
      // Normal answer callbacks run after the durable save; its review belongs in that same candidate.
      if (prospective && !wrongs.some(wrong => wrong.answerEventId === prospective.answerEventId)) wrongs.push(prospective);
      const wrongAnswerSnapshots = wrongs.map(_wrongAnswerSnapshot);
      if (wrongAnswerSnapshots.some(record => record === null)) return null;
      return {questionPresentation, questionAnswer:state.questionAnswer ? {...state.questionAnswer} : null,
        wrongAnswerSnapshots, ...(revision.binding ? {questionRevisionBinding:revision.binding} : {}),
        ...(_currentQuestionRevisionOriginRaw !== null ? {questionRevisionOriginRaw:_currentQuestionRevisionOriginRaw} : {}),
        currentQuestionId:String(state.current.id), answered:!!state.answered};
    }
    function _readQuestionSaveExtras(save) {
      if (!save || typeof save !== 'object' || Array.isArray(save)) return null;
      const keys = ['questionPresentation','questionAnswer','wrongAnswerSnapshots'];
      const has = key => Object.prototype.hasOwnProperty.call(save, key);
      if (!keys.some(has)) return {legacy:true, question:null, result:null, wrongs:[]};
      if (!keys.every(has) || !save.questionPresentation?._answerPresentation ||
          typeof save.answered !== 'boolean' || !Array.isArray(save.wrongAnswerSnapshots) ||
          (has('questionRevisionOriginRaw') && typeof save.questionRevisionOriginRaw !== 'string')) return null;
      const revision = _knownPublishedQuestion(save.questionPresentation, save.questionRevisionBinding);
      const question = revision?.question;
      if (!question || String(question.id) !== save.currentQuestionId ||
          (save.answered ? !_answerChoiceMatches(question, save.questionAnswer) : save.questionAnswer !== null)) return null;
      const result = save.questionAnswer;
      const ledgerResult = save.journeyDomain === 'pilot' ? save.pilotLastAnswer
        : save.classBenefits ? save.characterLastAnswer : null;
      if (save.answered && (save.journeyDomain === 'pilot' || save.classBenefits) &&
          (!ledgerResult || ledgerResult.choice !== result.choice || ledgerResult.correct !== result.correct ||
           ledgerResult.originalChoice !== result.originalChoice || ledgerResult.optionId !== result.optionId)) return null;
      const wrongs = [], events = new Set();
      for (const record of save.wrongAnswerSnapshots) {
        if (!record || (record.eventId !== null && (typeof record.eventId !== 'string' || !record.eventId)) ||
            (record.eventId !== null && events.has(record.eventId))) return null;
        const reviewRevision = _knownPublishedQuestion(record.questionPresentation, record.questionRevisionBinding);
        const review = reviewRevision?.question;
        if (!review || !_answerChoiceMatches(review, {...record, questionId:String(review.id), correct:false})) return null;
        if (record.eventId !== null) events.add(record.eventId);
        wrongs.push({...review, chosen:record.choice, authoredChoice:record.originalChoice,
          selectedOptionId:record.optionId, answerEventId:record.eventId,
          ...(reviewRevision.binding ? {questionRevisionBinding:reviewRevision.binding} : {})});
      }
      return {legacy:false, question, revision, result:result ? {...result} : null, wrongs};
    }
    function _normalCharacterSaveValid(save, owner = _currentSaveOwner()) {
      if (!_readQuestionSaveExtras(save) || !_normalBenefitsValid(save, owner) || save.schemaVersion !== 9 ||
          typeof save.answered !== 'boolean' || !Number.isSafeInteger(save.journeyAnswerOrdinal) ||
          save.journeyAnswerOrdinal < save.classBenefits.windowAnswers ||
          typeof save.currentQuestionId !== 'string' || !save.currentQuestionId) return false;
      if (!save.answered) return save.characterLastAnswer === null;
      const result = save.characterLastAnswer;
      return !!result && result.domain === 'normal' && result.journeyId === save.classBenefits.journeyId &&
        result.questionId === save.currentQuestionId && Number.isSafeInteger(result.choice) && result.choice >= 0 &&
        typeof result.correct === 'boolean' && typeof result.shield === 'boolean' &&
        Number.isSafeInteger(result.xp) && result.xp >= 0 && result.xp <= 1 &&
        Number.isSafeInteger(result.gold) && result.gold >= 0 && result.gold <= 2 &&
        result.windowAnswers === save.classBenefits.windowAnswers &&
        (result.xp === 0 || (save.character === 'nephros' && result.xp <= save.classBenefits.xpGranted)) &&
        (result.gold === 0 || (save.character === 'glomerulus' && result.gold === 2 && result.gold <= save.classBenefits.goldGranted)) &&
        (!result.shield || (save.character === 'aquaria' && save.classBenefits.shieldSpent)) &&
        (!(result.xp || result.gold || result.shield) ||
          save.classBenefits.creditedEvents.at(-1) === `${save.classBenefits.journeyId}:${save.classBenefits.windowAnswers}:${save.currentQuestionId}`) &&
        (!(result.xp || result.gold) || result.correct) && (!result.shield || !result.correct);
    }
    function _afterCharacterCommit(callback) {
      if (_pilotAnswerTransaction?.normal) _pilotAnswerTransaction.callbacks.push(callback);
      else if (_pilotAnswerTransaction) window.NQPilot.afterCommit(callback);
      else callback();
    }
    function _recordCharacterProgress(callback) {
      if (_pilotAnswerTransaction?.normal) _pilotAnswerTransaction.callbacks.push(callback);
      else callback(); // Legacy pilot writes remain inside its own transaction.
    }
    // Selection remains provisional until the whole normal save is durable.
    window._startNormalCharacterJourney = function({character, difficulty, initialize}) {
      if (_normalJourneyStaging || isCharacterPilot() || isProgressSandbox() ||
          !characters[character] || !['easy','normal','hard','hardcore'].includes(difficulty) ||
          typeof initialize !== 'function') return false;
      const pending=window.NQNormalProgress?.writable ? window.NQNormalProgress.chestReceipts().filter(r=>r.phase!=='consumed').length : 0;
      if (pending && !confirm(`Há ${pending} baú(s) ainda não aberto(s). Iniciar outra jornada descarta esses baús. Continuar?`)) return false;
      _normalJourneyDiscardPending = pending > 0;
      const owner = _currentSaveOwner();
      const rawBefore = localStorage.getItem(CANONICAL_SAVE_KEY);
      const legacyBefore = localStorage.getItem(SAVE_KEY);
      const snapshot = JSON.parse(JSON.stringify(_stateData));
      snapshot.queue = state.queue.slice(); snapshot.current = state.current;
      const derived = {recent:_recentIds.slice(), mastered:new Set(_masteredSet), articles:unlockedArticles.slice(),
        errors:_sessionWrongAnswers.slice(), minigames:_minigameTriggerCount, board:_boardPushedThisSession,
        chestCost, goldMilestone:_goldMilestoneShown, accounted:_jornadaJaContabilizada,
        baseline:_saveBaseline, saveOwner:_saveOwner, legacyBaseline:_legacySaveBaseline,
        recovery:_guestRecoveryAccepted, conflict:_characterCloudConflict,
          bodyClass:document.body.className, journal:ui.journal.innerHTML,
          questionRevision:_currentQuestionRevision, questionRevisionOriginRaw:_currentQuestionRevisionOriginRaw};
      const view = [ui.question, ui.options, ui.feedback, ui.refs, ui.nextBtn, ui.bonusBtn]
        .filter(Boolean).map(el => ({el, html:el.innerHTML, className:el.className}));
      _normalJourneyStaging = true;
      let committed = false;
      ++_progressEpoch;
      _retireChestRewardContext();
      window._retireMinigameContext?.();
      window._resetCloudSync?.();
      const epoch = _progressEpoch;
      clearTimeout(_autoSaveTimer); clearTimeout(_saveTimer);
      _autoSaveTimer = _saveTimer = null;
      _loadingNextQuestion = false; _nextQuestionOrigin = null;
      try {
        if (_saveBaseline === undefined) _saveBaseline = rawBefore;
        if (_legacySaveBaseline === undefined) _legacySaveBaseline = legacyBefore;
        if (_saveOwner === undefined) _saveOwner = owner;
          _currentQuestionRevision = null; _currentQuestionRevisionOriginRaw = null;
        Object.assign(_stateData, {character, difficulty, journeyDomain:'normal', characterLastAnswer:null,
          questionAnswer:null,
          obtainedItems:[], allItemsCollectedNotified:false, forjaPending:null, chestCorrectCount:0, chestTarget:5,
          classBenefits:['easy','normal','hard'].includes(difficulty)
            ? window.NQCharacterBenefits.create({character, difficulty, owner, journeyId:crypto.randomUUID()}) : null});
        _stateData.journeyId = _stateData.classBenefits?.journeyId || crypto.randomUUID();
        if (initialize() === false || owner !== _currentSaveOwner() || epoch !== _progressEpoch ||
            localStorage.getItem(CANONICAL_SAVE_KEY) !== rawBefore ||
            localStorage.getItem(SAVE_KEY) !== legacyBefore || !_doSaveGame()) throw new Error('Journey not committed');
        _characterCloudConflict = false;
        committed = true;
        try {
          nqProgressStorage().removeItem('nefroquest-announced-badges');
          const count = Math.max(1, parseInt(nqProgressStorage().getItem('nefroquest-journey-count') || '1', 10) || 1);
          nqProgressStorage().setItem('nefroquest-journey-count', String(count + 1));
        } catch (_) { _warnStorageFull(); }
        return true;
      } catch (_) {
        // Never restore another account's in-memory journey after a context switch.
        if (owner !== _currentSaveOwner() || epoch !== _progressEpoch) {
          _stopLocalJourney(); _reloadJourneyCollections(); refreshWelcomeSave();
        } else {
          ++_progressEpoch;
          _retireChestRewardContext();
          window._retireMinigameContext?.();
          window._resetCloudSync?.();
          Object.assign(_stateData, snapshot);
          _recentIds = derived.recent; _masteredSet = derived.mastered; unlockedArticles = derived.articles;
          _sessionWrongAnswers = derived.errors; _minigameTriggerCount = derived.minigames;
          _currentQuestionRevision = derived.questionRevision; _currentQuestionRevisionOriginRaw = derived.questionRevisionOriginRaw;
          _boardPushedThisSession = derived.board; chestCost = derived.chestCost;
          _goldMilestoneShown = derived.goldMilestone; _jornadaJaContabilizada = derived.accounted;
          _saveBaseline = derived.baseline; _saveOwner = derived.saveOwner;
          _legacySaveBaseline = derived.legacyBaseline; _guestRecoveryAccepted = derived.recovery;
          _characterCloudConflict = derived.conflict;
          document.body.className = derived.bodyClass; ui.journal.innerHTML = derived.journal;
          view.forEach(({el, html, className}) => {el.innerHTML = html; el.className = className;});
          _loadingNextQuestion = false;
          renderHUD(); updateBossUI(); refreshWelcomeSave();
        }
        _toast('Não foi possível confirmar o início. Confira a jornada salva antes de continuar.', 'warning', 6000);
        return false;
      } finally {
        _normalJourneyStaging = false;
        _normalJourneyDiscardPending = false;
        clearTimeout(_autoSaveTimer); clearTimeout(_saveTimer);
        _autoSaveTimer = _saveTimer = null;
        if (committed) _scheduleCloudSync();
      }
    };
    function _savePilotGame() {
      if (!window.NQPilot?.active) return false; // Never fall back to a normal save.
      const save = {
        ...JSON.parse(JSON.stringify(_stateData)),
        schemaVersion: 8,
        journeyDomain: 'pilot',
        queueIds: state.queue.map(question => question.id),
        currentQuestionId: state.current?.id || null,
        recentIds: _recentIds.slice(),
        timestamp: Date.now()
      };
      const presentation = _questionSaveExtras();
      if (!presentation) return false;
      Object.assign(save, presentation);
      if (!save.questionPresentation) delete save.questionAnswer;
      // Queue definitions stay in the bank; the displayed question owns its saved presentation.
      delete save.queue;
      delete save.current;
      return window.NQPilot.save(save, state.classBenefits);
    }
    function _pilotXPProgress() {
      let value = state.xp;
      for (let level = 1; level < state.level; level++) value += xpForLevel(level);
      return value;
    }
    function _beginPilotAnswer(choice) {
      if (isProgressSandbox()) return null;
      const normal = !isCharacterPilot() && (!!state.classBenefits || !!window.NQNormalProgress?.writable);
      if (!isCharacterPilot() && !normal) return null;
      if (normal ? ((state.classBenefits && !_normalBenefitsValid()) ||
          (window.NQNormalProgress?.writable && !window.NQNormalProgress.beginTransaction())) : (!window.NQPilot?.active || !window.NQPilot.beginTransaction())) {
        _stopLocalJourney();
        _reloadJourneyCollections();
        refreshWelcomeSave();
        _toast(normal ? 'O registro desta jornada mudou ou está indisponível. Retome a versão salva.'
          : 'O piloto mudou em outra aba ou perdeu o acesso aos dados. Retome a versão salva.', 'warning', 6000);
        return false;
      }
      const snapshot = JSON.parse(JSON.stringify(_stateData));
      snapshot.queue = state.queue.slice();
      snapshot.current = state.current;
      const transaction = {
        snapshot, mastered: new Set(_masteredSet), articles: unlockedArticles.slice(),
        sessionErrors: typeof _sessionWrongAnswers !== 'undefined' ? _sessionWrongAnswers.length : 0,
        goldMilestoneShown: _goldMilestoneShown,
        epoch: _progressEpoch, owner:_currentSaveOwner(), normal, callbacks:[], choice, xp: 0, gold: 0, shield: false, revive: null,
        eligible: !isProgressSandbox() && state.questionOrigin !== 'bonus' &&
          ['easy', 'normal', 'hard'].includes(state.difficulty) && !isBossBattle() &&
          !document.body.classList.contains('nq-studying') &&
          !(typeof studyModeActive !== 'undefined' && studyModeActive)
      };
      const ledger = normal ? state.classBenefits : window.NQPilot.classBenefits;
      state.classBenefits = ledger ? JSON.parse(JSON.stringify(ledger)) : null;
      const qid = String(state.current.id ?? state.current.qid ?? '');
      transaction.inWindow = transaction.eligible && !!state.classBenefits &&
        state.classBenefits.windowAnswers < 20 && state.classBenefits.lockedClass === state.character;
      transaction.firstQid = transaction.inWindow && !!qid && !state.classBenefits.seenQids.includes(qid);
      if (transaction.eligible) {
        state.journeyAnswerOrdinal = (state.journeyAnswerOrdinal || 0) + 1;
        if (transaction.inWindow) {
          state.classBenefits.windowAnswers++;
          if (transaction.firstQid) state.classBenefits.seenQids.push(qid);
          state.classBenefits.creditedEvents.push(`${state.classBenefits.journeyId}:${state.classBenefits.windowAnswers}:${qid}`);
        }
      }
      transaction.eventId = `${state.classBenefits?.journeyId || ''}:${state.journeyAnswerOrdinal || 0}:${qid}`;
      _pilotAnswerTransaction = transaction;
      return transaction;
    }
    function _commitPilotAnswer(transaction, correct) {
      if (!transaction) return true;
      if (transaction.normal) return _commitNormalCharacterAnswer(transaction, correct);
      if (transaction.epoch !== _progressEpoch) {
        window.NQPilot?.rollback();
        _pilotAnswerTransaction = null;
        return false;
      }
      // Record the complete result and the window in the same atomic envelope.
      state.pilotLastAnswer = { choice: transaction.choice, correct,
        originalChoice:state.questionAnswer?.originalChoice, optionId:state.questionAnswer?.optionId,
        xp: transaction.xp, gold: transaction.gold, shield: transaction.shield,
        baseXP: transaction.baseXP || 0, baseGold: transaction.baseGold || 0,
        blocked: !!transaction.blocked,
        windowAnswers: state.classBenefits?.windowAnswers || 0,
        domain: 'pilot', journeyId: state.classBenefits?.journeyId || window.NQPilot.journeyId };
      _incrementQuestionsAnswered();
      // A fatal answer and its local final statistics are one transaction.
      // A reload cannot turn zero lives into a fresh journey or count it twice.
      if (state.lives <= 0 && !_stateData.pilotJourneyAccounted) {
        updateGameStats();
        _stateData.pilotJourneyAccounted = true;
        _stateData.gameOver = true;
      }
      if (!window.NQPilot.commit(_pilotSavePayload(), state.classBenefits)) {
        window.NQPilot.rollback();
        Object.assign(_stateData, transaction.snapshot);
        _masteredSet = transaction.mastered;
        unlockedArticles = transaction.articles;
        if (typeof _sessionWrongAnswers !== 'undefined') _sessionWrongAnswers.splice(transaction.sessionErrors);
        _goldMilestoneShown = transaction.goldMilestoneShown;
        _invalidateStatsCache();
        _pilotAnswerTransaction = null;
        _stopLocalJourney();
        _reloadJourneyCollections();
        refreshWelcomeSave();
        _toast('Resposta não gravada. Nenhum bônus foi confirmado; retome o piloto salvo.', 'warning', 6000);
        return false;
      }
      _pilotAnswerTransaction = null;
      clearTimeout(_autoSaveTimer); clearTimeout(_saveTimer);
      _autoSaveTimer = _saveTimer = null;
      window.refreshCharacterPilotUI?.();
      return true;
    }
    function _commitNormalCharacterAnswer(transaction, correct) {
      if (!state.classBenefits && window.NQNormalProgress?.writable) {
        const ok=_doSaveGame();
        if (!ok) {window.NQNormalProgress.rollback();Object.assign(_stateData,transaction.snapshot);}
        _pilotAnswerTransaction=null;
        if (ok) { _incrementQuestionsAnswered(); _checkPromoBanner(); for (const callback of transaction.callbacks) callback(); }
        return !!ok;
      }
      const previous = transaction.snapshot.classBenefits;
      const ledger = state.classBenefits;
      const valid = transaction.epoch === _progressEpoch && transaction.owner === _currentSaveOwner() &&
        window.NQCharacterBenefits.valid(ledger, {character:state.character, difficulty:state.difficulty,
          owner:transaction.owner, previous}) &&
        ledger.xpGranted - previous.xpGranted === transaction.xp &&
        ledger.goldGranted - previous.goldGranted === transaction.gold &&
        (!previous.shieldSpent && ledger.shieldSpent) === transaction.shield &&
        (!(transaction.xp || transaction.gold) || correct === true) && (!transaction.shield || correct === false);
      _stateData.characterLastAnswer = {choice:transaction.choice, correct,
        originalChoice:state.questionAnswer?.originalChoice, optionId:state.questionAnswer?.optionId,
        xp:transaction.xp, gold:transaction.gold, shield:transaction.shield,
        baseXP:transaction.baseXP || 0, baseGold:transaction.baseGold || 0,
        blocked:!!transaction.blocked, windowAnswers:ledger?.windowAnswers || 0,
        domain:'normal', journeyId:ledger?.journeyId, questionId:String(state.current.id)};
      if (!valid || !_doSaveGame()) {
        window.NQNormalProgress?.rollback();
        Object.assign(_stateData, transaction.snapshot);
        _masteredSet = transaction.mastered; unlockedArticles = transaction.articles;
        _sessionWrongAnswers.splice(transaction.sessionErrors);
        _goldMilestoneShown = transaction.goldMilestoneShown;
        _pilotAnswerTransaction = null;
        _stopLocalJourney(); _reloadJourneyCollections(); refreshWelcomeSave();
        _toast('Não foi possível confirmar a resposta. Confira a jornada salva antes de continuar.', 'warning', 6000);
        return false;
      }
      _pilotAnswerTransaction = null;
      clearTimeout(_autoSaveTimer); clearTimeout(_saveTimer);
      _autoSaveTimer = _saveTimer = null;
      _incrementQuestionsAnswered();
      _checkPromoBanner();
      for (const callback of transaction.callbacks) {
        if (transaction.epoch !== _progressEpoch || transaction.owner !== _currentSaveOwner()) break;
        try { callback(); } catch (_) { _warnStorageFull(); }
      }
      _scheduleCloudSync();
      window.refreshCharacterPilotUI?.();
      return true;
    }
    function _pilotSavePayload() {
      const payload = { ...JSON.parse(JSON.stringify(_stateData)), schemaVersion: 8,
        journeyDomain: 'pilot', queueIds: state.queue.map(question => question.id),
        currentQuestionId: state.current?.id || null, recentIds: _recentIds.slice(), timestamp: Date.now() };
      const presentation = _questionSaveExtras();
      if (!presentation) return null;
      Object.assign(payload, presentation);
      if (!payload.questionPresentation) delete payload.questionAnswer;
      delete payload.queue; delete payload.current;
      return payload;
    }
    function _pilotAnswerFeedback(transaction) {
      if (!transaction) return '';
      if (transaction.normal || transaction.domain === 'normal') {
        const credit = transaction.xp ? ` +${transaction.xp} XP do personagem.`
          : transaction.gold ? ` +${transaction.gold} ouro do personagem.`
          : transaction.shield ? ' Proteção de Aquaria usada: nenhuma vida perdida.' : '';
        const ledger = state.classBenefits;
        if (!ledger) return credit;
        return credit + (ledger.windowAnswers >= 20 ? ' Bônus inicial encerrado (20/20).'
          : ` Bônus inicial: ${ledger.windowAnswers}/20 respostas.`);
      }
      const credit = transaction.xp ? ` +${transaction.xp} XP do piloto.`
        : transaction.gold ? ` +${transaction.gold} ouro do piloto.`
        : transaction.shield ? ' Escudo do piloto utilizado: nenhuma vida perdida.' : '';
      const ledger = state.classBenefits;
      const window = !ledger ? ' Bônus suspensos: registro do piloto inválido.'
        : ledger.windowAnswers >= 20 ? ' Janela do piloto encerrada (20/20).'
        : ` Piloto: ${ledger.windowAnswers}/20 respostas.${ledger.lockedClass === 'aquaria'
          ? (ledger.shieldSpent ? ' Escudo utilizado.' : ' Escudo disponível.') : ''}`;
      return credit + window + ' Fora do ranking.';
    }
    let _pilotResumePending = false;
    async function resumePilotGame() {
      if (_continueGamePending || _pilotResumePending) return false;
      const saved = window.NQPilot?.peek(_currentSaveOwner());
      if (!saved?.resumable) {
        _toast(saved?.closed ? 'Este piloto já foi encerrado. Comece uma nova jornada.'
          : saved?.valid && !saved.started ? 'O início deste piloto não foi concluído. Comece uma nova jornada.'
          : 'O piloto está indisponível ou pertence a outro usuário.', 'info', 5000);
        refreshWelcomeSave();
        return false;
      }
      _pilotResumePending = true;
      try {
      if (!isCharacterPilot() && !_saveBeforeDomainSwitch()) return false;
      if (isCharacterPilot() && state.gameStarted && !state.gameOver && !_doSaveGame()) return false;
      const pendingMinigameInvite = window._capturePendingMinigamePilotResume?.();
      const pendingChests = _capturePendingChestPilotResume();
      // Retire callbacks from the current domain before obtaining a new lease.
      _stopLocalJourney();
      const resumeEpoch = _progressEpoch;
      const owner = _currentSaveOwner();
      const resumed = await window.NQPilot?.resume(owner);
      const pendingVictoryChest=resumed?.gameCompleted && resumed?.correctTotal>=100 && resumed?.lives>0 && window.NQPilot?.chestReceipts().some(r=>r.phase!=='consumed');
      if (!resumed || resumed.gameStarted !== true || resumed.gameOver || (!pendingVictoryChest && (resumed.gameCompleted ||
          resumed.completedGame)) || resumed.lives === 0 ||
          resumeEpoch !== _progressEpoch || owner !== _currentSaveOwner()) {
        if (resumed) window.NQPilot.release();
        _toast('O piloto está indisponível ou aberto em outra aba.', 'info', 5000);
        _reloadJourneyCollections();
        refreshWelcomeSave();
        return false;
      }
      _stateData.journeyDomain = 'pilot';
      _stateData.classBenefits = window.NQPilot.classBenefits;
      _reloadJourneyCollections();
      window._restorePendingMinigamePilotResume?.(pendingMinigameInvite);
      _restorePendingChestPilotResume(pendingChests);
      return await continueGame(true);
      } finally { _pilotResumePending = false; }
    }
    window.resumePilotGame = resumePilotGame;
    function saveGame() {
      if (isProgressSandbox()) return;
      if (_normalJourneyStaging || _pilotAnswerTransaction?.normal) return;
      if (isCharacterPilot()) {
        if (!_pilotAnswerTransaction) _doSaveGame();
        return;
      }
      if (!state.gameStarted || state.gameOver) return;
      if (_saveTimer) return; // já agendado
      _saveTimer = setTimeout(() => {
        _saveTimer = null;
        _doSaveGame();
      }, 300);
    }
    // O navegador pode congelar a aba antes dos 500 + 300 ms do autosave.
    // Só consome os temporizadores depois da escrita local confirmada.
    function _flushPendingLocalSave() {
      if ((!_autoSaveTimer && !_saveTimer) || !state.gameStarted || state.gameOver ||
          isProgressSandbox() || isCharacterPilot()) return true;
      if (_normalJourneyStaging || _pilotAnswerTransaction || _saveCleanupBlocked ||
          window._authLogoutPending || window.NQ_LEGACY_SAVE_PROMOTION === true ||
          window.NQNormalProgress?.inTransaction ||
          (_characterCloudConflict && _characterCloudConflict.owner === _currentSaveOwner())) return false;
      try {
        if (!_doSaveGame()) return false;
      } catch (_) {
        // A leitura do armazenamento pode falhar. A tentativa agendada continua válida.
        return false;
      }
      clearTimeout(_autoSaveTimer);
      clearTimeout(_saveTimer);
      _autoSaveTimer = _saveTimer = null;
      return true;
    }

    function _doSaveGame() {
      if (isProgressSandbox()) return false;
      if (_saveCleanupBlocked) return false;
      if (!state.gameStarted || (state.gameOver && !isCharacterPilot() && !state.classBenefits && !window.NQNormalProgress)) return false;
      if (isCharacterPilot()) return _savePilotGame();
      if (window.NQNormalProgress && !window.NQNormalProgress.writable) return false;
      if (state.classBenefits && !_normalBenefitsValid()) return false;
      const owner = _currentSaveOwner();
      const currentRaw = localStorage.getItem(CANONICAL_SAVE_KEY);
      const promotingLegacy = window.NQ_LEGACY_SAVE_PROMOTION === true && currentRaw === null &&
        _legacySaveBaseline !== undefined;
      const legacyChanged = () => localStorage.getItem(SAVE_KEY) !== _legacySaveBaseline;
      if (!window.NQNormalProgress && ((_saveOwner !== undefined && _saveOwner !== owner) ||
          (_saveBaseline !== undefined && currentRaw !== _saveBaseline) ||
          (promotingLegacy && legacyChanged()) ||
          (owner === null && currentRaw && currentRaw !== 'null' &&
           _legacySaveBaseline !== undefined && legacyChanged()))) {
        // Also check synchronously: a queued storage event may arrive after a
        // click or an autosave. A stale tab must never resurrect a reset save.
        if (!_normalJourneyStaging) queueMicrotask(() => { _stopLocalJourney(); refreshWelcomeSave(); });
        return false;
      }
      if (!window.NQNormalProgress && currentRaw && !_isSaveTombstone(_canonicalSaveRecord())) {
        try {
          if (JSON.parse(currentRaw).saveOwner !== owner) return false;
        } catch (e) { return false; }
      }
      const saveData = {
        level: state.level,
        xp: state.xp,
        xpToNext: state.xpToNext,
        score: state.score,
        lives: state.lives,
        streak: state.streak,
        gold: state.gold,
        bonusUses: state.bonusUses,
        correctTotal: state.correctTotal,
        narrativeShown: state.narrativeShown,
        bossIntroShown: state.bossIntroShown || false,
        battleFinalShown: state.battleFinalShown || false,
        character: state.character,
        equipment: JSON.parse(JSON.stringify(state.equipment)),
        idx: state.idx,
        queueIds: state.queue.map(q => q.id),
        recentIds: _recentIds,
        chestsOpened: state.chestsOpened,
        obtainedItems: Array.isArray(state.obtainedItems) ? state.obtainedItems.slice() : [],
        allItemsCollectedNotified: !!state.allItemsCollectedNotified,
        forjaPending: state.forjaPending ? JSON.parse(JSON.stringify(state.forjaPending)) : null,
        difficulty: state.difficulty || 'normal',
        maxLives: state.maxLives || 3,
        legendaryAbilityUsed: {...state.legendaryAbilityUsed},
        extraLifeGiven: state.extraLifeGiven || false,
        chestCorrectCount: state.chestCorrectCount || 0,
        chestTarget: state.chestTarget || 5,
        gameStarted: !!state.gameStarted,
        gameOver: !!state.gameOver,
        gameCompleted: !!state.gameCompleted,
        completedGame: !!state.completedGame,
        timestamp: Date.now(),
        schemaVersion: SAVE_SCHEMA_VERSION,
        saveOwner: owner,
        saveRevision: crypto.randomUUID()
      };
      const presentation = _questionSaveExtras();
      if (!presentation) return false;
      Object.assign(saveData, presentation);
      if (!owner && state.guestJourneyAnswers > 0) saveData.guestJourneyAnswers = state.guestJourneyAnswers;
      if (state.classBenefits) {
        Object.assign(saveData, {schemaVersion:9, journeyDomain:'normal', gameStarted:true,
          gameOver:!!state.gameOver, gameCompleted:!!state.gameCompleted, completedGame:!!state.completedGame,
          classBenefits:JSON.parse(JSON.stringify(state.classBenefits)),
          characterLastAnswer:state.characterLastAnswer ? JSON.parse(JSON.stringify(state.characterLastAnswer)) : null,
          journeyAnswerOrdinal:state.journeyAnswerOrdinal || 0, questionOrigin:state.questionOrigin || 'campaign',
          currentQuestionId:state.current?.id == null ? null : String(state.current.id), answered:!!state.answered});
        if (!_normalCharacterSaveValid(saveData, owner)) return false;
      }
      if (window.NQNormalProgress?.writable) {
        try {
          const store=window.NQNormalProgress, prior=store.loadSave();
          saveData.journeyId=state.classBenefits?.journeyId || state.journeyId || prior?.journeyId || crypto.randomUUID();
          if (_normalJourneyStaging) store.startJourney(saveData,{discardPending:_normalJourneyDiscardPending});
          else if (store.inTransaction) store.commit(saveData);
          else store.save(saveData);
          _scheduleCloudSync();return true;
        } catch(error) {return false;}
      }
      // Um salvamento explícito pode ter confirmado a mesma jogada antes
      // do temporizador ou da saída. Não crie um conflito entre abas apenas
      // por alterar a data e a revisão de duas cópias já idênticas.
      if (!state.classBenefits && !_normalJourneyStaging && currentRaw &&
          currentRaw === _saveBaseline && owner === _saveOwner &&
          currentRaw === localStorage.getItem(SAVE_KEY)) {
        const {timestamp, saveRevision} = JSON.parse(currentRaw);
        if (Number.isFinite(timestamp) && typeof saveRevision === 'string' && saveRevision &&
            JSON.stringify({...saveData, timestamp, saveRevision}) === currentRaw) {
          _scheduleCloudSync();
          return true;
        }
      }
      const raw = JSON.stringify(saveData);
      if (state.classBenefits && currentRaw) {
        const durable = JSON.parse(currentRaw);
        const fields = Object.keys(saveData).filter(key => !['timestamp','saveRevision'].includes(key));
        if (durable && Object.keys(durable).filter(key => !['timestamp','saveRevision'].includes(key)).length === fields.length &&
            fields.every(key => JSON.stringify(durable[key]) === JSON.stringify(saveData[key]))) {
          // The answer transaction is already durable. The trailing normal
          // autosave must not create a second revision for identical progress.
          _scheduleCloudSync();
          return true;
        }
      }
      let candidateWritten = false;
      try {
        if (owner !== _currentSaveOwner() || localStorage.getItem(CANONICAL_SAVE_KEY) !== currentRaw ||
            (promotingLegacy && legacyChanged())) return false;
        localStorage.setItem(CANONICAL_SAVE_KEY, raw);
        candidateWritten = true;
        if (localStorage.getItem(CANONICAL_SAVE_KEY) !== raw || (promotingLegacy && legacyChanged())) {
          throw new Error('Save readback mismatch');
        }
      } catch(e) {
        if (candidateWritten) {
          // Compensate only our own candidate; never replace another writer.
          try {
            if (owner === _currentSaveOwner() && localStorage.getItem(CANONICAL_SAVE_KEY) === raw) {
              if (currentRaw === null) localStorage.removeItem(CANONICAL_SAVE_KEY);
              else localStorage.setItem(CANONICAL_SAVE_KEY, currentRaw);
            }
          } catch (_) { /* Confirmation is indeterminate; keep the warning explicit. */ }
        }
        _track('error_localstorage_full', { msg: String(e) });
        _toast('Não foi possível confirmar o salvamento. Confira a jornada salva antes de continuar.', 'warning', 6000);
        return false;
      }
      _saveBaseline = raw;
      _saveOwner = owner;
      _mirrorLegacySave(raw);
      _legacySaveBaseline = localStorage.getItem(SAVE_KEY);
      _guestRecoveryAccepted = _guestSavePair(raw);
      _persistHardcoreBest(_hardcoreAttemptCorrect(saveData));
      _scheduleCloudSync();
      return true;
    }

    function _migrateSave(save) {
      const v = save.schemaVersion || 1;
      // v1 → v2: garantir campos adicionados depois do lançamento
      if (v < 2) {
        save.bossIntroShown  = save.bossIntroShown  ?? false;
        save.chestsOpened    = save.chestsOpened    ?? 0;
        save.schemaVersion   = 2;
      }
      if (v < 3) {
        save.legendaryAbilityUsed = save.legendaryAbilityUsed ?? {};
        save.schemaVersion = 3;
      }
      if (v < 4) {
        save.difficulty = save.difficulty ?? 'normal';
        save.maxLives   = save.maxLives   ?? 3;
        save.schemaVersion = 4;
      }
      if (v < 5) {
        if (save.equipment) {
          const oldRelic = save.equipment.relic || {n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0};
          save.equipment.relic1 = oldRelic;
          save.equipment.relic2 = {n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0};
          delete save.equipment.relic;
        }
        save.schemaVersion = 5;
      }
      if (v < 6) {
        if (save.equipment) {
          const eq = save.equipment;
          const emptyItem = {n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0};
          
          let helmet = {...emptyItem};
          let glove = {...emptyItem};
          let relic = {...emptyItem};
          let armor = eq.armor ? {...eq.armor} : {...emptyItem};
          let weapon = eq.weapon ? {...eq.weapon} : {...emptyItem};
          let boot = {...emptyItem};

          const r1 = eq.relic1 || {...emptyItem};
          const r2 = eq.relic2 || {...emptyItem};

          if (r1.n === 'Elmo do Filtrador Supremo') {
            helmet = r1;
          } else if (r1.n !== 'Vazio') {
            relic = r1;
          }

          if (r2.n === 'Elmo do Filtrador Supremo') {
            helmet = r2;
          } else if (r2.n !== 'Vazio') {
            if (relic.n === 'Vazio') {
              relic = r2;
            }
          }

          if (armor.n === 'Luvas de Látex Reforçadas') {
            glove = armor;
            armor = {...emptyItem};
          }

          save.equipment = { helmet, glove, armor, weapon, relic, boot };
        }
        save.schemaVersion = 6;
      }
      if (v < 7) {
        save.forjaPending = null;
        save.schemaVersion = 7;
      }
      save.forjaPending = save.forjaPending ?? null;
      return save;
    }

    let _normalAuthorityOpening = null;
    let _legacyTabIssue = null;
    function _normalAuthorityOptions(owner, currentOwner) {
      return {storage:localStorage,locks:navigator.locks,createAuthority:window.NQOwnerAuthority?.createAuthority,
        owner,currentOwner,identityGeneration:()=>_authSessionEpoch,sourceEvents:window,newJourneyId:()=>crypto.randomUUID(),
        validateReceipt:r=>r.phase==='earned'||_validDurableChestReward(r.reward),
        validateSave:(save,owner)=>save.saveOwner===owner && !!save.character &&
          (save.classBenefits ? _normalCharacterSaveValid(save,owner) : save.schemaVersion===7)};
    }
    async function _ensureNormalAuthority() {
      if (window.NQ_DURABLE_PROGRESS!==true) return true;
      if (window.NQNormalProgress?.writable) return true;
      const owner=_currentSaveOwner(),generation=_authSessionEpoch;
      if (_normalAuthorityOpening) {
        const opening=_normalAuthorityOpening;
        if (opening.owner===owner && opening.generation===generation) return opening.promise;
        await opening.promise;
        if (_currentSaveOwner()!==owner || _authSessionEpoch!==generation) return false;
        return _ensureNormalAuthority();
      }
      const opening={owner,generation,promise:_openNormalAuthority()};
      _normalAuthorityOpening=opening;
      try {return await opening.promise;}
      finally {if (_normalAuthorityOpening===opening) _normalAuthorityOpening=null;}
    }
    async function _openNormalAuthority() {
      if (window.NQ_DURABLE_PROGRESS !== true) return true;
      if (window.NQNormalProgress?.writable) return true;
      const owner = _currentSaveOwner();
      const generation = _authSessionEpoch;
      const current = () => owner === _currentSaveOwner() && generation === _authSessionEpoch;
      try {
        if (window._normalAuthorityRelease) {
          await window._normalAuthorityRelease;
          if (!current()) return false;
        }
        const previous = window.NQNormalProgress;
        if (previous) {
          window.NQNormalProgress = null;
          await previous.release();
        }
        if (!current()) return false;
        if (window.NQ_REQUIRES_QUESTION_REVISIONS && !Array.isArray(window.NQQuestionRevisionHistory)) {
          const preview = window.NQNormalAuthority.peek({storage:localStorage, owner});
          if ((preview.exists && !preview.unused) || _canonicalSaveRecord()?.character) {
            await _loadQuestionHistory();
            if (!current()) return false;
          }
        }
        const instance = window.NQNormalAuthority.create(_normalAuthorityOptions(owner,_currentSaveOwner));
        await instance.bootstrap({archiveStaleLegacy: true});
        if (!current()) { await instance.release(); return false; }
        window.NQNormalProgress = instance;
        _legacyTabIssue = null;
        _reloadJourneyCollections();
        _renderLegacyTabRecovery();
        return true;
      }
      catch(error) {
        if (current()) {
          if (error?.code === 'LEGACY_CONFLICT' || _legacyTabIssue?.owner === owner) {
            _legacyTabIssue = {owner, generation};
            _renderLegacyTabRecovery();
          }
          _toast(error?.code === 'LEASE_UNAVAILABLE'
            ? 'Não foi possível abrir a jornada nesta aba. Feche as outras abas do NefroQuest e recarregue. Seu progresso foi preservado.'
            : 'Não foi possível recuperar a jornada. As cópias do progresso foram preservadas.', 'warning', 6000);
        }
        return false;
      }
    }
    function _renderLegacyTabRecovery() {
      const panel = document.getElementById('legacyTabRecovery');
      if (!panel) return;
      const retry = document.getElementById('legacyTabRecoveryRetry');
      const archives = document.getElementById('legacyTabRecoveryArchives');
      const owner = _currentSaveOwner();
      const generation = _authSessionEpoch;
      const paused = _legacyTabIssue?.owner === owner && _legacyTabIssue.generation === generation;
      const normal = window.NQNormalProgress;
      let source;
      try { if (!paused && !isCharacterPilot() && normal?.writable) source = normal.envelope().source; }
      catch (_) { /* A storage event will refresh the panel after a concurrent write. */ }
      const hasOldCopy = !!source?.legacySourceArchives?.length;
      const hasArchive = hasOldCopy || (!!owner && !!source?.authoritySelections?.length);
      const message = document.getElementById('legacyTabRecoveryMessage');
      panel.hidden = !paused && !hasArchive;
      retry.hidden = !paused;
      archives.hidden = !hasArchive;
      const count = archives.querySelector('[data-archive-count]');
      if (count) count.textContent = String((source?.legacySourceArchives?.length || 0) +
        (owner ? source?.authoritySelections?.length || 0 : 0));
      message.hidden = !paused && !hasOldCopy;
      message.textContent = paused
        ? 'A Jornada foi pausada após uma gravação em outra aba. Feche a aba antiga e recupere a Jornada.'
        : hasOldCopy ? 'Sua Jornada protegida está disponível. A cópia da aba antiga foi guardada neste aparelho.' : '';
      retry.onclick = async () => {
        if (retry.disabled || owner !== _currentSaveOwner() || generation !== _authSessionEpoch) return;
        retry.disabled = true;
        try {
          if (!await _ensureNormalAuthority() || owner !== _currentSaveOwner() || generation !== _authSessionEpoch) return;
          refreshWelcomeSave();
          const resume = document.getElementById('welcomeContinueBtn');
          if (resume && resume.style.display !== 'none') resume.focus();
          else archives.focus();
        } finally { retry.disabled = false; }
      };
      archives.onclick = _showArchivedAuthorityBranches;
    }
    function loadGame() {
      if (_saveCleanupBlocked) return null;
      if (!window.NQPilot?.active && window.NQNormalProgress) return window.NQNormalProgress.writable ? window.NQNormalProgress.loadSave() : null;
      if (window.NQPilot?.active) return window.NQPilot.load();
      if (window.NQ_DURABLE_PROGRESS===true && window.NQNormalAuthority?.peek) {
        const preview=window.NQNormalAuthority.peek({storage:localStorage,owner:_currentSaveOwner()});
        if (preview.exists) return preview.save ? _migrateSave(preview.save) : null;
      }
      const canonicalRaw = localStorage.getItem(CANONICAL_SAVE_KEY);
      // A null payload is a tombstone, not a missing key. Read it before any
      // migration; late v6 writes must never resurrect logout/reset progress.
      if (canonicalRaw !== null && _isSaveTombstone(_canonicalSaveRecord())) {
        if (!state.gameStarted) { _saveBaseline = canonicalRaw; _saveOwner = _currentSaveOwner(); }
        return null;
      }
      const raw = canonicalRaw ?? localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      try {
        const save = JSON.parse(raw);
        if (!save || typeof save !== 'object' || !save.character) return null;
        if ((canonicalRaw !== null || Object.prototype.hasOwnProperty.call(save, 'saveOwner')) &&
            save.saveOwner !== _currentSaveOwner()) {
          if (canonicalRaw !== null && save.saveOwner === null && _currentSaveOwner()) _showGuestSaveRecovery(canonicalRaw);
          return null;
        }
        if (canonicalRaw !== null && save.saveOwner === null &&
            localStorage.getItem(SAVE_KEY) !== canonicalRaw && _guestRecoveryAccepted !== _guestSavePair(canonicalRaw)) {
          // An old guest logout/reset is indistinguishable from overwrite.
          // Keep the paid transaction intact and require an explicit choice.
          _showGuestSaveRecovery(canonicalRaw);
          return null;
        }
        if (!state.gameStarted) {
          _saveBaseline = canonicalRaw; _saveOwner = _currentSaveOwner();
          _legacySaveBaseline = canonicalRaw === null ? raw : localStorage.getItem(SAVE_KEY);
        }
        return _migrateSave(save);
      } catch(e) {
        _track('error_save_corrupt', {msg: String(e)});
        // Keep the canonical key present even if its payload is corrupt.
        try { localStorage.setItem(CANONICAL_SAVE_KEY, 'null'); } catch (error) {}
        localStorage.removeItem(SAVE_KEY);
        return null;
      }
    }

    function _previewNormalSave() {
      if (window.NQ_DURABLE_PROGRESS===true && window.NQNormalAuthority?.peek) {
        const preview=window.NQNormalAuthority.peek({storage:localStorage,owner:_currentSaveOwner()});
        if (preview.exists) return preview.save ? _migrateSave(preview.save) : null;
      }
      try {
        const canonical = localStorage.getItem(CANONICAL_SAVE_KEY);
        const save = JSON.parse(canonical ?? localStorage.getItem(SAVE_KEY) ?? 'null');
        if (!save || typeof save !== 'object' || !save.character || _isSaveTombstone(save)) return null;
        if ((canonical !== null || Object.prototype.hasOwnProperty.call(save, 'saveOwner')) &&
            save.saveOwner !== _currentSaveOwner()) return null;
        return _migrateSave(save);
      } catch (error) { return null; }
    }
    
    function deleteSave() {
      if (isProgressSandbox()) return;
      if (isCharacterPilot()) {
        clearTimeout(_autoSaveTimer); clearTimeout(_saveTimer);
        _autoSaveTimer = _saveTimer = null;
        return true; // A pilot never writes a competitive tombstone or mirror.
      }
      const durable = !!window.NQNormalProgress;
      if (durable) {
        const wasOver = state.gameOver;
        _stateData.gameOver = true;
        const saved = _doSaveGame();
        _stateData.gameOver = wasOver;
        if (!saved) { _warnStorageFull(); return false; }
      }
      clearTimeout(_autoSaveTimer); clearTimeout(_saveTimer); clearTimeout(_cloudSyncTimer); clearTimeout(_cloudLoadSyncTimer);
      _autoSaveTimer = _saveTimer = _cloudSyncTimer = _cloudLoadSyncTimer = null;
      ++_progressEpoch;
      _retireChestRewardContext();
      window._retireMinigameContext?.();
      window._resetCloudSync?.();
      const previousHardcore = _hardcoreSavedCorrect();
      if (!durable) {
        try { _writeSaveTombstone('journey'); } catch (e) {
          _warnStorageFull(); return false;
        }
        localStorage.removeItem(SAVE_KEY);
        _legacySaveBaseline = null;
      }
      _persistHardcoreBest(previousHardcore);
      _stateData.forjaPending = null;
      _stateData.gameStarted = false;
      nqProgressStorage().removeItem('nefroquest-announced-badges');
      // Conta a jornada que começa, para o histórico de selos poder dizer em
      // qual delas cada um foi conquistado. Não some com deleteSave.
      try {
        const atual = Math.max(1, parseInt(nqProgressStorage().getItem('nefroquest-journey-count') || '1', 10) || 1);
        nqProgressStorage().setItem('nefroquest-journey-count', String(atual + 1));
      } catch (e) {}
      _scheduleCloudSync();
      return true;
    }

    function clearLocalProgress(reason = 'reset', owner = _currentSaveOwner()) {
      if (!isCharacterPilot() && !window.NQNormalProgress && reason==='logout' && window.NQ_DURABLE_PROGRESS===true &&
          window.NQNormalAuthority?.peek?.({storage:localStorage,owner}).exists &&
          !window.NQNormalAuthority.retiredSourcesMatch({storage:localStorage,owner})) {
        _toast('A jornada da conta anterior ainda está aberta em outra aba. Feche as outras abas do NefroQuest e tente de novo; nenhum dado foi apagado.', 'warning',6000);
        return false;
      }
      const authorityOwnedSources=!isCharacterPilot() && (!!window.NQNormalProgress ||
        (reason==='logout' && window.NQ_DURABLE_PROGRESS===true && window.NQNormalAuthority?.retiredSourcesMatch?.({storage:localStorage,owner})));
      if (!isCharacterPilot() && window.NQNormalProgress) {
        try {
          if (reason === 'reset') window.NQNormalProgress.reset();
          else {
            const old=window.NQNormalProgress;
            old.retireLegacySources();
            window.NQNormalProgress=null;
            // No Firefox a liberação da trava desta aba pode terminar depois
            // que o SDK já iniciou a abertura da próxima conta.
            const releasing=old.release();
            window._normalAuthorityRelease=releasing;
            const done=()=>{if(window._normalAuthorityRelease===releasing)window._normalAuthorityRelease=null;};
            releasing.then(done,done);
          }
        } catch(error) {_toast('Não foi possível confirmar a limpeza do progresso.', 'warning');return false;}
      }
      if (isCharacterPilot() && reason === 'reset') {
        const reset = window.NQPilot?.reset();
        if (reset === false) return false;
        _stopLocalJourney();
        _reloadJourneyCollections();
        refreshWelcomeSave();
        window.refreshCharacterPilotUI?.();
        return true;
      }
      _stopLocalJourney();
      for (const id of ['welcomeSavedInfo', 'welcomeStats', 'welcomeContinueBtn']) {
        const element = document.getElementById(id);
        if (element) element.style.display = 'none';
      }
      let markerWritten = authorityOwnedSources;
      try { if (!authorityOwnedSources) {_writeSaveTombstone(reason, owner); markerWritten = true;} } catch (e) {
        // Free account history first, then retry the small marker. If writes
        // remain unavailable, logout must stop before changing identity.
      }
      const keys = [
        SAVE_KEY,
        STATS_KEY,
        MASTERED_KEY,
        'nefroquest-detailed-stats',
        'nefroquest-achievements',
        'unlockedArticles',
        'nq-unlocked-refs',
        'nq-acidbase-progress',
        'nefroquest-sr-data',
        'nefroquest-arqui-defeated',
        'nefroquest-hardcore-completed',
        'nefroquest-minigame-best',
        'nefroquest-announced-badges',
        // Sobrevivem a deleteSave (nova jornada), mas não a um reset total.
        'nefroquest-badge-history',
        'nefroquest-journey-count',

        // Dados pedagógicos e de perfil que ficavam para trás no logout: quem
        // entrasse depois na mesma máquina herdava o histórico de quem saiu.
        // 'nq-pending-leaderboard' era o pior deles — uma pontuação não
        // enviada da conta anterior seria publicada no ranking pela próxima.
        'nefroquest-all-answered-qids',
        'nefroquest-mastered-ids',
        'nefroquest-difficulty-votes',
        'nefroquest-error-reasons',
        'nefroquest-rated-questions',
        'nefroquest-recommended-difficulty',
        'nefroquest-ritual-done',
        'nefroquest_total_accumulated_knowledge',
        'nefroquest-minigame-notified',
        'nq-bib-favorites',
        'nq-pending-leaderboard',
        'nq-nickname-asked',
        'nefroquest-study-state',
        'nefroquest-offline-study-state',
        'nefroquest-exam-state',
        'nq_last_study'
      ];
      keys.forEach(k => {if (!authorityOwnedSources || ![SAVE_KEY,'unlockedArticles','nefroquest_total_accumulated_knowledge'].includes(k)) localStorage.removeItem(k);});
      unlockedArticles = [];
      _masteredSet = new Set();
      _recentIds = [];
      pendingScore = null;
      _progressSandboxMode = null;
      delete document.body.dataset.progressSandbox;
      document.getElementById('progressSandboxBanner')?.remove();
      if (!markerWritten) {
        try { _writeSaveTombstone(reason, owner); markerWritten = true; } catch (e) {}
      }
      _saveCleanupBlocked = !markerWritten;
      if (markerWritten) {
        _guestRecoveryAccepted = null;
        if (_characterCloudConflict?.owner === owner) _characterCloudConflict = false;
      } else {
        _toast('Não foi possível limpar a jornada. Libere espaço no navegador e tente sair novamente.', 'error', 7000);
      }
      _invalidateStatsCache();
      return markerWritten;
    }
    window.clearLocalProgress = clearLocalProgress;

    /* Preferências do APARELHO, não da conta — sobrevivem ao logout de
     * propósito: volume e mute de música/efeitos, dispensa do convite de
     * instalar o PWA e o interruptor de notificações. Trocar de conta não
     * deveria devolver o som no volume máximo. A lista existe nomeada para o
     * teste 37 poder afirmar as duas metades: o que some e o que fica. */
    window.NQ_DEVICE_KEYS = [
      'nefroquest-music',
      'nefroquest-music-vol',
      'nefroquest-sound',
      'nefroquest-sfx-vol',
      'nefroquest-audio-preferences-version',
      'nq_notif_enabled',
      'nq-experience-v1',
      'pwa-dismissed',
      // Qual versão do app este navegador tem em cache. Apagar no logout faria
      // a próxima sessão achar que é uma instalação nova e disparar a rotina de
      // limpeza de cache sem motivo.
      'nq-sw-version',
      'nq-public-version'
    ];

    // ============ CLOUD SYNC (progresso na nuvem para usuários logados) ============
    let _cloudSyncTimer = null;
    let _cloudReadFlight = null;
    let _pendingCloudHistory = null;
    let _cloudWriteFlight = null;
    let _cloudConflict = null;
    let _cloudConflictFocus = null;
    let _archiveDialogFocus = null;
    let _legacyCloudResolutionPending = false;
    const _authorityCloudDeferred = new Map();

    function _cloudBinding() {
      return { owner: authUser?.id, authEpoch: _authSessionEpoch, progressEpoch: _progressEpoch, client: _supaClient };
    }
    function _cloudBindingCurrent(binding) {
      return !window._authLogoutPending && binding.owner && authUser?.id === binding.owner && _authSessionEpoch === binding.authEpoch &&
        _progressEpoch === binding.progressEpoch && _supaClient === binding.client && !isCharacterPilot();
    }
    function _cloudStatus(text) {
      const status = document.getElementById('cloudSyncStatus');
      if (!status) return;
      status.hidden = !authUser;
      status.textContent = authUser ? text : '';
      _renderLegacyTabRecovery();
    }
    function _cloudJourneyFingerprint(save) {
      if (!save?.character) return null;
      const snapshot = _migrateSave(JSON.parse(JSON.stringify(save)));
      delete snapshot.timestamp;
      delete snapshot.saveRevision;
      delete snapshot.saveOwner;
      return window.NQQuestionRevisions.digest(snapshot);
    }
    function _cloudFingerprint(progress) {
      const snapshot = { ...progress, save: _cloudJourneyFingerprint(progress.save) };
      delete snapshot.updatedAt;
      if (progress.ownerAuthority?.state) snapshot.ownerAuthority={...progress.ownerAuthority.state,
        save:_cloudJourneyFingerprint(progress.ownerAuthority.state.save)};
      return window.NQQuestionRevisions.digest(snapshot);
    }
    function _cloudCheckpointKey(owner) {
      // Older tabs still write their own last-seen cloud revision.
      const prefix = window.NQNormalProgress ? 'nefroquest-authority-cloud-v1:' : 'nefroquest-cloud:';
      return prefix + owner;
    }
    function _cloudCheckpoint(owner) {
      try {
        const checkpoint = JSON.parse(localStorage.getItem(_cloudCheckpointKey(owner)) || 'null');
        return Number.isSafeInteger(checkpoint?.version) && checkpoint.version >= 0 ? checkpoint : null;
      } catch { return null; }
    }
    function _rememberCloudProgress(owner, remote, {confirmedRead=false}={}) {
      localStorage.setItem(_cloudCheckpointKey(owner), JSON.stringify({ version: remote.version,
        authorityBase: remote.progress.ownerAuthority ? window.NQCloudAuthority.fingerprint(remote.progress.ownerAuthority.state) : null,
        journey: _cloudJourneyFingerprint(remote.progress.save), payload: _cloudFingerprint(remote.progress) }));
      if (confirmedRead && remote.progress.ownerAuthority) {
        // Cleanup is optional after checkpoint persistence; failure retains the
        // proof journal and must not pretend the confirmed checkpoint failed.
        try { window.NQNormalProgress?.authority.acknowledgeCloud?.(remote.progress.ownerAuthority.state); }
        catch(error) { console.warn('[NQ] Confirmed cloud checkpoint; transition journal retained', error); }
      }
    }
    async function _readCloudProgress(binding) {
      const { data, error } = await binding.client.from('profiles')
        .select('game_progress,game_progress_version').eq('id', binding.owner).single();
      if (error || !data || !Number.isSafeInteger(data.game_progress_version) || data.game_progress_version < 0) {
        throw new Error('Não foi possível conferir o progresso da conta');
      }
      if (data.game_progress !== null && (typeof data.game_progress !== 'object' || Array.isArray(data.game_progress))) {
        throw new Error('Progresso remoto inválido');
      }
      const progress = data.game_progress || {};
      if (progress.save != null && (typeof progress.save !== 'object' || Array.isArray(progress.save) ||
          !Object.prototype.hasOwnProperty.call(characters, progress.save.character))) {
        throw new Error('Jornada remota inválida');
      }
      if (window.NQ_REQUIRES_QUESTION_REVISIONS && !Array.isArray(window.NQQuestionRevisionHistory)) {
        const remote = progress.ownerAuthority;
        // Uma raiz vazia pode ser escrita e relida antes do primeiro jogo.
        // Uma transição, mesmo entre duas raízes vazias, pode envolver questões.
        const empty = remote?.state?.save === null && remote.state.resetEpoch === 0 &&
          remote.state.tombstone?.reason === 'empty' && remote.transitionPath === undefined;
        if (progress.save || (remote && !empty) || _canonicalSaveRecord()?.character) {
          // A jornada já existe. Falha de rede no histórico não significa que a conta está vazia.
          if (_cloudBindingCurrent(binding)) _pendingCloudHistory = binding;
          await _loadQuestionHistory();
        }
      }
      if (window.NQ_REQUIRES_QUESTION_REVISIONS && _cloudBindingCurrent(binding)) _pendingCloudHistory = null;
      return { version: data.game_progress_version, progress: { ...progress, save: progress.save ?? null } };
    }
    function _adoptFreshCloudProgress(binding, remote, authority) {
      if (!_cloudBindingCurrent(binding) || state.gameStarted || _cloudConflict || _cloudCheckpoint(binding.owner) ||
          !Number.isSafeInteger(remote.version) || remote.version < 2 || window.NQ_OWNER_CLOUD_GUARD_VERIFIED !== true || !window.NQAuxiliaryProgress?.project ||
          !authority.adoptFreshCloud) return false;
      try {
        const projection = window.NQAuxiliaryProgress.project(remote.progress);
        if (!authority.adoptFreshCloud(remote.progress.ownerAuthority, projection)) return false;
      } catch (error) {
        if (authority.load().source.auxiliaryProjection) {
          _cloudStatus('Jornada da nuvem preservada · recarregue para concluir a recuperação');
          return null;
        }
        return false;
      }
      _stopLocalJourney();binding.progressEpoch = _progressEpoch;
      _rememberCloudProgress(binding.owner, remote, {confirmedRead:true});
      _reloadJourneyCollections();refreshWelcomeSave();_invalidateStatsCache();
      binding.adoptedFreshCloud = true;
      return true;
    }
    // Uma preferência de interface nunca autoriza uma gravação. A conta, a
    // jornada e a cópia remota precisam ser as mesmas da escolha confirmada.
    function _activeJourneyPreference(conflict) {
      const owner=conflict.binding.owner;
      const local=conflict.authorityToken.local;
      const save=local.save;
      const id=save?.journeyId || save?.classBenefits?.journeyId;
      if (!owner || local.owner!==owner || !save?.character || !Number.isSafeInteger(local.resetEpoch) ||
          typeof id!=='string' || !id || (save.classBenefits?.journeyId && save.classBenefits.journeyId!==id) ||
          conflict.authorityToken.remote.owner!==owner || conflict.remote.version!==conflict.authorityToken.version) return null;
      try {
        const digest=window.NQQuestionRevisions.digest;
        return {
          key:'nefroquest-active-journey-v1:'+owner,
          value:digest([owner,local.resetEpoch,id,save.character,save.difficulty ?? null,conflict.remote])
        };
      } catch { return null; }
    }
    function _keepLocalJourney(conflict) {
      const preference=_activeJourneyPreference(conflict);
      if (!preference) return;
      _authorityCloudDeferred.set(conflict.binding.owner,preference.value);
      try { localStorage.setItem(preference.key,preference.value); }
      catch { /* Sem espaço, a escolha só dura nesta aba. */ }
    }
    function _forgetLocalJourney(owner) {
      _authorityCloudDeferred.delete(owner);
      try { localStorage.removeItem('nefroquest-active-journey-v1:'+owner); }
      catch { /* O salvamento e o arquivo são independentes desta preferência. */ }
    }
    function _hasChosenLocalJourney(conflict) {
      const owner=conflict.binding.owner;
      const preference=_activeJourneyPreference(conflict);
      if (!preference) return false;
      let previous=_authorityCloudDeferred.get(owner);
      try { previous=localStorage.getItem(preference.key) || previous; }
      catch { /* Usa a preferência da aba se o armazenamento estiver bloqueado. */ }
      if (previous!==preference.value) {
        if (previous) _forgetLocalJourney(owner);
        return false;
      }
      _authorityCloudDeferred.set(owner,previous);
      return true;
    }
    // A versão é a da linha autenticada da conta. Relógios dos aparelhos,
    // pontos e XP não estabelecem a ordem entre duas jornadas.
    function _resumeAccountJourney(binding, remote, authority, checkpoint) {
      const normal = window.NQNormalProgress;
      const payload = remote.progress.ownerAuthority;
      const local = authority.load(), next = payload?.state;
      if (!_cloudBindingCurrent(binding) || !normal.writable || normal.inTransaction ||
          window.NQ_OWNER_CLOUD_GUARD_VERIFIED !== true || !window.NQAuxiliaryProgress?.project ||
          _continueGamePending || _normalJourneyStaging || _pilotAnswerTransaction || _loadingNextQuestion || _forja ||
          local.source.cloudSyncHold || local.source.legacySelection?.intent ||
          !Number.isSafeInteger(remote.version) || remote.version < 1 || (checkpoint && remote.version <= checkpoint.version) ||
          payload?.format !== 'nq-owner-authority-v1' || next?.owner !== binding.owner || next.protocol !== 1 ||
          !next.save?.journeyId || next.save.saveOwner !== binding.owner || next.save.journeyDomain === 'pilot' ||
          !Object.hasOwn(characters,next.save.character) || ![7,9].includes(next.save.schemaVersion) ||
          !Number.isSafeInteger(next.resetEpoch) || next.resetEpoch < 0 ||
          (next.resetEpoch > 0 && (next.tombstone?.reason !== 'journey' || next.tombstone.epoch !== next.resetEpoch)) ||
          !Array.isArray(next.receipts) || !next.collections || !_readQuestionSaveExtras(next.save) ||
          next.save.forjaPending || local.save?.forjaPending || !_validCloudPresentation(next.save) ||
          remote.progress.save || (local.save ? !local.save.journeyId : local.tombstone?.reason !== 'empty') ||
          document.getElementById('cloudProgressConflict')) return false;
      const project = window.NQAuxiliaryProgress.project;
      // Não confundir uma falha parcial de persistência com duas jornadas.
      project(remote.progress);
      if (checkpoint?.authorityBase === authority.fingerprint() && next.save.journeyId === local.save?.journeyId &&
          local.resetEpoch === next.resetEpoch && payload.transitionPath === undefined) {
        if (!authority.catchUpJourney(payload,checkpoint,remote.version,_validCloudPresentation)) return false;
        _stopLocalJourney();
        binding.progressEpoch = _progressEpoch;
        _reloadJourneyCollections();
        refreshWelcomeSave();
        if (!_mergeCloudProgress(remote.progress,{remoteVersion:remote.version})) return null;
      } else {
        // Duas partidas independentes. Arquivar integralmente a cópia
        // local antes da troca, inclusive baús e revisões.
        if (!authority.validAccountBranch(payload)) return false;
        if (next.save.journeyId === local.save?.journeyId && (next.resetEpoch !== local.resetEpoch ||
            next.save.character !== local.save.character || next.save.difficulty !== local.save.difficulty)) return false;
        const archived = _buildCloudProgress({forLocalArchive:true});
        const token = window.NQAuthorityCloudDecision.prepare(authority,remote,{localProgress:archived});
        window.NQAuthorityCloudDecision.choose(authority,token,'remote',remote,{project});
        _stopLocalJourney();
        binding.progressEpoch = _progressEpoch;
        _reloadJourneyCollections();
        refreshWelcomeSave();
      }
      _forgetLocalJourney(binding.owner);
      _rememberCloudProgress(binding.owner,remote,{confirmedRead:true});
      _invalidateStatsCache();
      _renderWelcomeStats();
      binding.adoptedFreshCloud = true;
      return true;
    }
    function _reconcileCloudProgress(binding, remote, preferLocal = false) {
      if (!_cloudBindingCurrent(binding)) return false;
      if ((_saveTimer || _autoSaveTimer) && state.gameStarted) {
        clearTimeout(_saveTimer); clearTimeout(_autoSaveTimer);
        _saveTimer = _autoSaveTimer = null;
        if (!_doSaveGame()) return false;
      }
      if (window.NQNormalProgress) {
        const checkpoint=_cloudCheckpoint(binding.owner);
        const authority=window.NQNormalProgress.authority;
        if (authority.load().source.cloudSyncHold?.reason==='authority-branch-selection') {
          _cloudStatus('Jornada selecionada salva neste aparelho · sincronização pausada para conferir as estatísticas');
          return false;
        }
        if (remote.progress.ownerAuthority && authority.load().source.legacySelection?.intent && window.NQLegacyCloudDecision) {
          const intent=authority.load().source.legacySelection.intent;
          if (remote.version===intent.expectedVersion && authority.fingerprint()===intent.localFingerprint &&
              authority.fingerprint()!==window.NQCloudAuthority.fingerprint(intent.payload.state)) {
            window.NQLegacyCloudDecision.recover(authority,remote);
            _stopLocalJourney();binding.progressEpoch=_progressEpoch;
            _reloadJourneyCollections();refreshWelcomeSave();
            _rememberCloudProgress(binding.owner,remote,{confirmedRead:true});return true;
          }
        }
        if (checkpoint && remote.version<checkpoint.version) throw Error('Leitura de progresso desatualizada');
        const confirmedMigratedUpload = _matchesMigratedFirstUpload(authority, remote, checkpoint);
        // An untouched Atrium may have missed a question render followed by
        // its answer. Only the bound read can supply a trusted revision pair.
        const catchUp = !preferLocal && checkpoint?.authorityBase && remote.version === checkpoint.version + 2 &&
          typeof remote.progress.ownerAuthority?.base === 'string' && remote.progress.ownerAuthority.transitionPath === undefined &&
          !confirmedMigratedUpload && !remote.progress.save &&
          window.NQ_OWNER_CLOUD_GUARD_VERIFIED === true && !window.NQNormalProgress.inTransaction &&
          !_cloudConflict && !_authorityCloudDeferred.has(binding.owner) && !_continueGamePending &&
          !_normalJourneyStaging && !_pilotAnswerTransaction && !_loadingNextQuestion && !_forja &&
          document.getElementById('welcomeScreen')?.classList.contains('hidden') === false &&
          document.getElementById('mainApp')?.classList.contains('hidden')
          ? {checkpoint, version:remote.version, validatePresentation:_validCloudPresentation,
             digest:window.NQQuestionRevisions?.digest} : null;
        if (authority.load().source.cloudSyncHold?.reason==='restored-archive' ||
            !_mergeCloudProgress(remote.progress, {remoteVersion:remote.version, confirmedMigratedUpload, catchUp})) {
          if (!preferLocal && !checkpoint && remote.progress.ownerAuthority) {
            const adopted = _adoptFreshCloudProgress(binding, remote, authority);
            if (adopted !== false) return adopted === true;
          }
          if (remote.progress.ownerAuthority && window.NQ_OWNER_CLOUD_GUARD_VERIFIED===true && window.NQAuthorityCloudDecision) {
            try {
              if (!preferLocal && authority.load().source.cloudSyncHold?.reason !== 'restored-archive') {
                if (!_cloudBindingCurrent(binding) || (binding.localAtRead && binding.localAtRead !== authority.fingerprint()) ||
                    (binding.auxiliaryAtRead && binding.auxiliaryAtRead !== authority.auxiliaryFingerprint())) {
                  _cloudStatus('Sincronização pendente · progressos preservados');
                  return false;
                }
                const resumed = _resumeAccountJourney(binding,remote,authority,checkpoint);
                if (resumed !== false) return resumed === true;
              }
              const token=window.NQAuthorityCloudDecision.prepare(authority,remote,{localProgress:_buildCloudProgress({forLocalArchive:true})});
              _cloudConflict={binding,remote,authorityToken:token};
              const restored = authority.load().source.cloudSyncHold?.reason === 'restored-archive';
              const deferred = _hasChosenLocalJourney(_cloudConflict);
              // Um arquivo restaurado manualmente continua sob controle do usuário.
              // Em uma leitura incerta, conservar ambas as cópias sem interromper o jogo.
              if ((restored && !deferred) || document.getElementById('cloudProgressConflict')) _showCloudProgressConflict();
              else _offerDeferredAuthorityChoice(deferred ? undefined : 'Sincronização pendente · cópias preservadas');
            } catch(error){
              if (!window.NQNormalProgress.writable) _stopLocalJourney();
              _cloudStatus('Sincronização pendente · progressos preservados');
            }
          }
          if (!remote.progress.ownerAuthority && window.NQ_OWNER_CLOUD_GUARD_VERIFIED===true && window.NQLegacyCloudDecision) {
            try {
              const authority=window.NQNormalProgress.authority;
              const token=window.NQLegacyCloudDecision.prepare(authority,remote,{normalizeLegacy:(progress,owner)=>{
                let save=progress.save ? JSON.parse(JSON.stringify(progress.save)) : null;
                if (save) {
                  if (save.saveOwner!==undefined && save.saveOwner!==owner) throw Error('INVALID_OWNER');
                  save.saveOwner=owner;save=_migrateSave(save);
                  if (!save || !_readQuestionSaveExtras(save) || (save.classBenefits && !_normalCharacterSaveValid(save,owner))) throw Error('INVALID_REMOTE_SAVE');
                  save.journeyId=save.classBenefits?.journeyId || save.journeyId || crypto.randomUUID();
                }
                const articles=progress.unlockedArticles || [];
                if (!Array.isArray(articles) || articles.some(x => !Number.isSafeInteger(x) || x < 0) ||
                    new Set(articles).size !== articles.length) throw Error('INVALID_ARTICLES');
                return {save,collections:{articles,knowledge:authority.load().collections.knowledge},
                  knowledgePolicy:'O histórico de conhecimento deste aparelho será preservado: a nuvem antiga não armazenava esse total.'};
              }});
              _cloudConflict={binding,remote,legacyToken:token};
              if (authority.load().save || remote.progress.save) {
                const pending = _cloudConflict;
                _cloudStatus('Migração pendente · cópias preservadas');
                const status = document.getElementById('cloudSyncStatus');
                if (status) {
                  const review = document.createElement('button');
                  review.type = 'button';
                  review.className = 'btn sec';
                  review.textContent = 'Ver detalhes';
                  review.onclick = () => {
                    if (_cloudConflict === pending && _cloudBindingCurrent(binding)) _showCloudProgressConflict();
                  };
                  status.appendChild(review);
                }
              } else _showCloudProgressConflict();
            } catch(error){_cloudStatus('Migração requer revisão dos dados · originais preservados');}
          }
          return false;
        }
        binding.progressEpoch=_progressEpoch;
        if (!_cloudBindingCurrent(binding)) return false;
        _rememberCloudProgress(binding.owner,remote,{confirmedRead:true});
        _renderWelcomeStats();
        if (confirmedMigratedUpload) _toast('Jornada recuperada e salva na nuvem.', 'success', 6000);
        return true;
      }
      const local = _buildCloudProgress();
      const localJourney = _cloudJourneyFingerprint(local.save);
      const remoteJourney = _cloudJourneyFingerprint(remote.progress.save);
      const checkpoint = _cloudCheckpoint(binding.owner);
      const marker = _canonicalSaveRecord();
      const explicitReset = _isSaveTombstone(marker) && ['reset', 'journey'].includes(marker?.resetReason);
      if (checkpoint && remote.version < checkpoint.version) throw new Error('Leitura de progresso desatualizada');
      const sameRemote = checkpoint && remote.version === checkpoint.version && remoteJourney === checkpoint.journey;
      const localUnchanged = checkpoint && localJourney === checkpoint.journey && !explicitReset;
      const differentJourneys = localJourney !== remoteJourney;
      const keepLocal = preferLocal || !differentJourneys ||
        (sameRemote && (localJourney !== null || explicitReset)) ||
        (remoteJourney === null && (checkpoint ? checkpoint.journey === null : remote.version === 0));
      const needsChoice = differentJourneys && !keepLocal && !localUnchanged && (localJourney !== null || explicitReset);
      if (needsChoice) {
        _cloudConflict = { binding, remote, localRaw: localStorage.getItem(CANONICAL_SAVE_KEY) };
        _cloudStatus('Escolha a jornada para sincronizar');
        _showCloudProgressConflict();
        return false;
      }
      if (!_mergeCloudProgress(remote.progress, { keepSave: keepLocal, replaceSave: !keepLocal })) {
        _cloudStatus('Sincronização pausada para conferir a jornada');
        return false;
      }
      // Importing a complete remote journey retires the old live game binding.
      binding.progressEpoch = _progressEpoch;
      if (!_cloudBindingCurrent(binding)) return false;
      _rememberCloudProgress(binding.owner, remote,{confirmedRead:true});
      if (!preferLocal) {
        _cloudConflict = null;
        _closeCloudProgressConflict(false);
      }
      _refreshWelcomeStats();
      return true;
    }
    function _validCloudPresentation(save, previous) {
      if (save.schemaVersion === 7) return !save.classBenefits && !!_readQuestionSaveExtras(save);
      return !!save.classBenefits && window.NQCharacterBenefits?.valid(save.classBenefits, {
        character:save.character, owner:save.saveOwner, difficulty:save.difficulty, journeyId:save.journeyId,
        ...(previous ? {previous:previous.classBenefits} : {})
      });
    }
    function _matchesMigratedFirstUpload(authority, remote, checkpoint) {
      // A successful read at the expected revision can confirm a lost response.
      if ((checkpoint?.version ?? 0) >= remote.version ||
          window.NQ_OWNER_CLOUD_GUARD_VERIFIED !== true) return false;
      const outbound = remote.progress.ownerAuthority;
      const local = authority.load();
      const pending = local.source.migratedFirstUpload;
      if (pending?.version !== remote.version || local.source.cloudSyncHold || local.resetEpoch !== 1 || !local.save?.journeyId ||
          outbound?.format !== 'nq-owner-authority-v1' || outbound.state?.owner !== local.owner ||
          outbound.state.resetEpoch !== local.resetEpoch || outbound.state.save?.journeyId !== local.save.journeyId) return false;
      return pending.digest === window.NQQuestionRevisions.digest(outbound);
    }
    function _closeCloudProgressConflict(restoreFocus = true) {
      _cloudConflictFocus?.(restoreFocus);
      _cloudConflictFocus = null;
      const dialog = document.getElementById('cloudProgressConflict');
      if (dialog) {
        dialog.remove();
        window.dispatchEvent(new Event('nq-progress-dialog-closed'));
      }
    }
    function _closeArchivedAuthorityBranches(restoreFocus=true) {
      const release=_archiveDialogFocus;_archiveDialogFocus=null;
      release?.(restoreFocus);
      document.getElementById('authorityArchiveDialog')?.remove();
    }
    function _showArchivedAuthorityBranches() {
      const normal=window.NQNormalProgress,binding=_cloudBinding();
      const owner = _currentSaveOwner();
      const usable = () => normal === window.NQNormalProgress && normal?.writable && !isCharacterPilot() &&
        !window._authLogoutPending && owner === _currentSaveOwner() &&
        binding.authEpoch === _authSessionEpoch && binding.progressEpoch === _progressEpoch;
      if (!usable()) return;
      _closeArchivedAuthorityBranches(false);
      const dialog=document.createElement('div');dialog.id='authorityArchiveDialog';dialog.className='nq-overlay';dialog.dataset.nqUi='lumen';
      dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','authorityArchiveTitle');
      dialog.setAttribute('aria-describedby','authorityArchiveHint');
      dialog.innerHTML=`<div class="archive-panel">
        <header>
          <span class="archive-origin"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h18v5H3zM5 9v11h14V9M10 13h4"/></svg>Neste aparelho</span>
          <h2 id="authorityArchiveTitle">Jornadas arquivadas</h2>
          <button type="button" aria-label="Fechar" data-archive-close><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
        </header>
        <div class="archive-body">
          <p id="authorityArchiveHint"></p>
          <div data-archive-list></div>
          <div id="authorityArchivePreview" data-archive-preview></div>
          <p role="status"></p>
          <div data-archive-older-tab></div>
        </div>
      </div>`;
      const close=()=>{if(document.getElementById('authorityArchiveDialog')===dialog)_closeArchivedAuthorityBranches();};
      dialog.querySelector('[data-archive-close]').onclick=close;
      const current=()=>usable() && dialog.isConnected;
      const status=dialog.querySelector('[role="status"]'),list=dialog.querySelector('[data-archive-list]');
      const details = branch => {
        const correct = branch.save?.correctTotal || 0;
        const pending = branch.receipts.filter(r => r.phase !== 'consumed').length;
        const level = branch.save?.level;
        return [level ? 'Nível ' + level : '', branch.save ? `${correct} ${correct === 1 ? 'acerto' : 'acertos'}` : '',
          pending ? `${pending} ${pending === 1 ? 'baú pendente' : 'baús pendentes'}` : 'Sem baús pendentes'].filter(Boolean).join(' · ');
      };
      const entries=_cloudBindingCurrent(binding) && window.NQAuthorityCloudDecision ? (normal.authority.load().source.authoritySelections || []) : [];
      const olderTabs = normal.legacySourceArchives?.() || [];
      dialog.querySelector('#authorityArchiveHint').textContent = entries.length
        ? 'Abra um arquivo para conferir os detalhes antes de restaurar.'
        : 'As cópias ficam salvas apenas neste aparelho.';
      if (!entries.length && !olderTabs.length) list.textContent = 'Nenhuma jornada arquivada neste aparelho.';
      const preview = dialog.querySelector('[data-archive-preview]');
      let selected = null;
      entries.forEach((entry,index)=>{
        const save = entry.local.save;
        const hero = typeof characters !== 'undefined' && Object.hasOwn(characters, save?.character) ? characters[save.character] : null;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'archive-entry';
        button.setAttribute('aria-expanded','false');
        button.setAttribute('aria-controls','authorityArchivePreview');
        button.innerHTML = `<span class="archive-portrait" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M4 4h7l1 2 1-2h7v15h-6l-2 2-2-2H4zM12 6v14"/></svg></span>
          <span class="archive-entry-copy"><small></small><strong></strong><span></span></span>
          <svg class="archive-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>`;
        const label = 'Arquivo ' + String(index + 1).padStart(2,'0');
        const name = hero?.name || (save ? 'Jornada salva' : 'Sem jornada em andamento');
        button.querySelector('small').textContent = label;
        button.querySelector('strong').textContent = name;
        button.querySelector('.archive-entry-copy span').textContent = details(entry.local);
        if (hero) {
          const portrait = document.createElement('img');
          const level = Math.min(10, Math.max(1, Math.trunc(Number(save.level)) || 1));
          portrait.alt = '';
          portrait.loading = 'lazy';
          portrait.onerror = () => portrait.remove();
          portrait.src = `assets/classes-cinema/${hero.folder}/nivel_${String(level).padStart(2,'0')}.webp?v=15.85`;
          button.querySelector('.archive-portrait').appendChild(portrait);
        }
        button.onclick=()=>{
          if(!current() || !_cloudBindingCurrent(binding)){close();return;}
          status.textContent = '';
          preview.replaceChildren();
          const collapse = selected === button;
          selected?.setAttribute('aria-expanded','false');
          selected = null;
          if (collapse) { button.focus({preventScroll:true}); return; }
          try {
            const token=window.NQAuthorityCloudDecision.prepareRestore(normal.authority,index,{currentProgress:_buildCloudProgress({forLocalArchive:true})});
            selected = button;
            button.setAttribute('aria-expanded','true');
            const description = document.createElement('div');
            description.id = 'archiveRestoreSummary';
            description.tabIndex = -1;
            const heading = document.createElement('strong');
            heading.textContent = 'Restaurar o ' + label.toLowerCase() + '?';
            const warning = document.createElement('p');
            warning.textContent = token.warning;
            description.appendChild(heading);
            description.appendChild(warning);
            preview.appendChild(description);
            const confirm=document.createElement('button');confirm.type='button';confirm.textContent='Confirmar restauração deste arquivo';preview.appendChild(confirm);
            confirm.setAttribute('aria-describedby','archiveRestoreSummary');
            description.focus?.({preventScroll:true});
            preview.scrollIntoView?.({block:'nearest'});
            confirm.onclick=()=>{
              if(confirm.disabled || selected !== button || !confirm.isConnected)return;
              if(!current() || !_cloudBindingCurrent(binding)){close();return;}
              confirm.disabled=true;
              try {
                window.NQAuthorityCloudDecision.restore(normal.authority,token,{project:window.NQAuxiliaryProgress?.project});
                _forgetLocalJourney(binding.owner);
                close();_stopLocalJourney();_invalidateStatsCache();_reloadJourneyCollections();refreshWelcomeSave();
                _cloudStatus('Arquivo restaurado neste aparelho · escolha como continuar antes de sincronizar');
                // Fetch only. The restored-archive hold forces an explicit choice;
                // no restored branch is ever uploaded over a divergent cloud.
                const restoredBinding=_cloudBinding();
                Promise.resolve(_loadProgressFromCloud()).catch(()=>{if(_cloudBindingCurrent(restoredBinding))_cloudStatus('Arquivo restaurado · nuvem indisponível, sincronização pausada');});
              } catch(error) {
                if(!normal.writable){close();_stopLocalJourney();_cloudStatus('Restauração preservada · recarregue para concluir a recuperação com segurança');return;}
                status.textContent=error?.code==='STALE_AUTHORITY_DECISION' ? 'O progresso mudou. Abra o resumo novamente antes de confirmar.' : 'Não foi possível restaurar. Os progressos foram preservados.';
                confirm.disabled=false;
              }
            };
          } catch(error){status.textContent='Este arquivo não pôde ser preparado. Nenhum progresso foi alterado.';}
        };
        list.appendChild(button);
      });
      if (olderTabs.length) {
        const section = dialog.querySelector('[data-archive-older-tab]');
        const heading = document.createElement('h3');
        heading.textContent = 'Cópias de abas antigas';
        section.appendChild(heading);
        olderTabs.forEach((copy, index) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'archive-download';
          button.textContent = `Baixar cópia da aba antiga ${index + 1}`;
          button.onclick = () => {
            if (!current()) { close(); return; }
            const blob = new Blob([JSON.stringify(copy, null, 2)], {type: 'application/json'});
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `nefroquest-copia-aba-antiga-${index + 1}.json`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          };
          section.appendChild(button);
        });
      }
      document.body.appendChild(dialog);_archiveDialogFocus=manageDialogFocus(dialog,close);
    }
    function _offerDeferredAuthorityChoice(message='Jornada ativa neste aparelho · sincronização pausada') {
      _cloudStatus(message);
      const status=document.getElementById('cloudSyncStatus');
      if (!status || !_cloudConflict?.authorityToken) return;
      const button=document.createElement('button');button.type='button';button.className='btn sec';
      button.textContent='Rever escolha';button.onclick=async()=>{
        if(button.disabled)return;button.disabled=true;
        try{await _reopenAuthorityCloudChoice(_cloudConflict);}
        finally{button.disabled=false;}
      };status.appendChild(button);
    }
    async function _reopenAuthorityCloudChoice(conflict) {
      if (!conflict?.authorityToken || _cloudConflict!==conflict || !_cloudBindingCurrent(conflict.binding)) return false;
      const normal=window.NQNormalProgress;
      try {
        const remote=await _readCloudProgress(conflict.binding);
        if (_cloudConflict!==conflict || !_cloudBindingCurrent(conflict.binding) || window.NQNormalProgress!==normal) return false;
        if (window.NQ_OWNER_CLOUD_GUARD_VERIFIED!==true) throw Error('CLOUD_GUARD_REQUIRED');
        const token=window.NQAuthorityCloudDecision.prepare(normal.authority,remote,{localProgress:_buildCloudProgress({forLocalArchive:true})});
        _cloudConflict={binding:conflict.binding,remote,authorityToken:token};
        _showCloudProgressConflict();
        _cloudStatus('Progressos atualizados · confira e confirme sua escolha novamente');
        return true;
      } catch(error) {
        if (_cloudConflict===conflict && _cloudBindingCurrent(conflict.binding)) _offerDeferredAuthorityChoice('Não foi possível atualizar a escolha · progressos preservados · tente Rever escolha');
        return false;
      }
    }
    function _showCloudProgressConflict() {
      const conflict = _cloudConflict;
      if (!conflict || !_cloudBindingCurrent(conflict.binding)) return;
      window._closeDifficultySelector?.(false);
      window.NQModePicker?.cancel();
      _closeCloudProgressConflict(false);
      const dialog = document.createElement('div');
      dialog.id = 'cloudProgressConflict';
      dialog.className = 'nq-overlay';
      dialog.dataset.nqUi = 'lumen';
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-labelledby', 'cloudConflictTitle');
      dialog.setAttribute('aria-describedby', 'cloudConflictHint');
      dialog.innerHTML = `<div class="modal-content cloud-conflict-card">
        <h2 id="cloudConflictTitle" tabindex="-1">Sincronização da jornada</h2>
        <p id="cloudConflictHint">Há duas versões da jornada. Escolha qual deseja continuar.</p>
        <div class="cloud-copies">
          <div class="cloud-copy">
            <div class="cloud-copy-origin">
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2M8 17v4m-4 0h7"/><rect x="14" y="9" width="8" height="13" rx="1.5"/><path d="M17.5 19h1"/></svg>
              Neste aparelho
            </div>
            <div id="cloudLocalSave" data-cloud-summary="local"></div>
            <button type="button" class="btn" data-cloud-choice="local" aria-describedby="cloudLocalSave">Usar jornada deste aparelho</button>
          </div>
          <div class="cloud-copy">
            <div class="cloud-copy-origin">
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 19a5 5 0 0 1-1-9.9 6.5 6.5 0 0 1 12.6 1.5A4.2 4.2 0 0 1 18 19Z"/></svg>
              Na nuvem
            </div>
            <div id="cloudRemoteSave" data-cloud-summary="remote"></div>
            <button type="button" class="btn sec" data-cloud-choice="remote" aria-describedby="cloudRemoteSave">Usar jornada da nuvem</button>
          </div>
        </div>
        <p role="status"></p></div>`;
      function showCopy(origin, save) {
        const summary = dialog.querySelector(`[data-cloud-summary="${origin}"]`);
        if (!save?.character) {
          summary.textContent = 'Sem jornada em andamento';
          return;
        }
        const name = document.createElement('strong');
        name.textContent = characters[save.character]?.name || 'Jornada salva';
        const details = document.createElement('span');
        const correct = save.correctTotal || 0;
        details.textContent = `Nível ${save.level} · ${correct} ${correct === 1 ? 'acerto' : 'acertos'} · ${save.xp || 0} XP`;
        summary.append(name, ' ', details);
        const stats = [];
        if (Number.isSafeInteger(save.lives)) stats.push(`${save.lives} ${save.lives === 1 ? 'vida' : 'vidas'}`);
        if (Number.isSafeInteger(save.gold)) stats.push(`${save.gold} de ouro`);
        if (stats.length) {
          const resources = document.createElement('small');
          resources.textContent = stats.join(' · ');
          summary.append(' ', resources);
        }
      }
      showCopy('local', conflict.authorityToken ? conflict.authorityToken.local.save : conflict.legacyToken?.local.save || _buildCloudProgress().save);
      showCopy('remote', conflict.authorityToken ? conflict.authorityToken.remote.save : conflict.remote.progress.save);
      if (conflict.authorityToken) {
        dialog.querySelector('p').textContent=conflict.authorityToken.warning;
        dialog.querySelector('[data-cloud-choice="local"]').textContent='Manter neste aparelho';
      }
      if (conflict.legacyToken) dialog.querySelector('p').textContent=conflict.legacyToken.warning+' '+conflict.legacyToken.remote.knowledgePolicy;
      for (const button of dialog.querySelectorAll('[data-cloud-choice]')) {
        button.onclick = () => _resolveCloudProgressConflict(conflict, button.dataset.cloudChoice === 'local', dialog);
      }
      document.body.appendChild(dialog);
      const heading = dialog.querySelector('h2');
      heading.addEventListener('keydown', event => {
        if (event.key === 'Tab' && event.shiftKey) {
          event.preventDefault();
          dialog.querySelector('[data-cloud-choice="remote"]').focus();
        }
      });
      _cloudConflictFocus = manageDialogFocus(dialog, _closeCloudProgressConflict, undefined, heading);
    }
    async function _resolveCloudProgressConflict(conflict, preferLocal, dialog) {
      if (_legacyCloudResolutionPending) return;
      if (_cloudConflict !== conflict || !_cloudBindingCurrent(conflict.binding)) {
        if (dialog.isConnected) _closeCloudProgressConflict(false);
        return;
      }
      const buttons = [...dialog.querySelectorAll('button')];
      if (buttons.some(button => button.disabled)) return;
      buttons.forEach(button => { button.disabled = true; });
      const status = dialog.querySelector('[role="status"]');
      try {
        if (preferLocal && !conflict.authorityToken && !_canSyncLocalProgress(conflict.binding.owner)) {
          status.textContent = 'A jornada deste aparelho precisa ser conferida antes de sincronizar.';
          return;
        }
        const remote = await _readCloudProgress(conflict.binding);
        if (!_cloudBindingCurrent(conflict.binding) || _cloudConflict !== conflict) return;
        if (conflict.authorityToken) {
          if (window.NQ_OWNER_CLOUD_GUARD_VERIFIED!==true) throw Error('CLOUD_GUARD_REQUIRED');
          const authority=window.NQNormalProgress.authority;
          // Synchronous atomic archive+adoption after the awaited refetch; no
          // rewards are replayed and no cloud update or collection union occurs.
          window.NQAuthorityCloudDecision.choose(authority,conflict.authorityToken,preferLocal?'local':'remote',remote,{project:window.NQAuxiliaryProgress?.project});
          if (preferLocal) {
            _keepLocalJourney(conflict);
            _closeCloudProgressConflict();_offerDeferredAuthorityChoice();return;
          }
          _forgetLocalJourney(conflict.binding.owner);
          _stopLocalJourney();conflict.binding.progressEpoch=_progressEpoch;
          _rememberCloudProgress(conflict.binding.owner,remote,{confirmedRead:true});_reloadJourneyCollections();refreshWelcomeSave();
          _cloudConflict=null;_closeCloudProgressConflict(false);
          _invalidateStatsCache();
          _cloudStatus('Jornada da nuvem selecionada · estatísticas conferidas · ramo anterior disponível em Jornadas arquivadas');return;
        }
        if (conflict.legacyToken) {
          if (window.NQ_OWNER_CLOUD_GUARD_VERIFIED!==true) throw Error('CLOUD_GUARD_REQUIRED');
          const authority=window.NQNormalProgress.authority;
          if (remote.progress.ownerAuthority && authority.load().source.legacySelection?.intent) {
            window.NQLegacyCloudDecision.recover(authority,remote);
            _stopLocalJourney();conflict.binding.progressEpoch=_progressEpoch;
            _rememberCloudProgress(conflict.binding.owner,remote,{confirmedRead:true});_reloadJourneyCollections();refreshWelcomeSave();
            _cloudConflict=null;_closeCloudProgressConflict(false);_cloudStatus('Migração recuperada e confirmada');return;
          }
          const plan=window.NQLegacyCloudDecision.choose(authority,conflict.legacyToken,preferLocal?'local':'remote',remote);
          _legacyCloudResolutionPending=true;
          _stopLocalJourney();conflict.binding.progressEpoch=_progressEpoch;_cloudConflict=conflict;
          _cloudStatus('Confirmando migração escolhida…');
          const progress={...remote.progress,ownerAuthority:plan.ownerAuthority};
          delete progress.save;delete progress.unlockedArticles;delete progress.knowledge;
          const {data,error}=await conflict.binding.client.from('profiles')
            .update({game_progress:progress,game_progress_version:plan.expectedVersion+1})
            .eq('id',conflict.binding.owner).eq('game_progress_version',plan.expectedVersion)
            .select('game_progress_version').maybeSingle();
          if (!_cloudBindingCurrent(conflict.binding)) return;
          if (error || data?.game_progress_version!==plan.expectedVersion+1) throw Error('A nuvem mudou. Nenhum dado local foi substituído.');
          const confirmed=await _readCloudProgress(conflict.binding);
          if (!_cloudBindingCurrent(conflict.binding)) return;
          window.NQLegacyCloudDecision.finalize(authority,plan,confirmed);
          _rememberCloudProgress(conflict.binding.owner,confirmed,{confirmedRead:true});_reloadJourneyCollections();refreshWelcomeSave();
          _cloudConflict=null;_closeCloudProgressConflict(false);_cloudStatus('Migração confirmada · retome a jornada escolhida');return;
        }

        if (remote.version !== conflict.remote.version || localStorage.getItem(CANONICAL_SAVE_KEY) !== conflict.localRaw) {
          _closeCloudProgressConflict(false);
          _reconcileCloudProgress(conflict.binding, remote);
          return;
        }
        const selected = preferLocal
          ? _reconcileCloudProgress(conflict.binding, remote, true)
          : _mergeCloudProgress(remote.progress, { replaceSave: true });
        conflict.binding.progressEpoch = _progressEpoch;
        if (!selected || !_cloudBindingCurrent(conflict.binding)) return;
        if (preferLocal) {
          const result = await _commitCloudProgress(conflict.binding, remote.version, _buildCloudProgress());
          if (result === 'conflict') {
            _cloudConflict = null;
            _closeCloudProgressConflict(false);
            await _loadProgressFromCloud();
            return;
          }
          if (result !== 'saved') return;
        } else {
          _rememberCloudProgress(conflict.binding.owner, remote,{confirmedRead:true});
          _cloudStatus('Salvo na nuvem');
          _scheduleCloudSync();
        }
        _cloudConflict = null;
        _closeCloudProgressConflict(preferLocal);
        _refreshWelcomeStats();
        if (!preferLocal) {
          const resume = document.getElementById('welcomeContinueBtn');
          (resume?.getClientRects().length ? resume : document.getElementById('atriumMain'))?.focus();
        }
      } catch(error) {
        if (conflict.authorityToken && window.NQNormalProgress && !window.NQNormalProgress.writable) {
          _stopLocalJourney();_closeCloudProgressConflict(false);
          _cloudStatus('Troca preservada · recarregue a página para concluir a recuperação com segurança');return;
        }
        if (conflict.authorityToken && error?.code==='STALE_AUTHORITY_DECISION') {
          await _reopenAuthorityCloudChoice(conflict);
          return;
        }
        if (_cloudBindingCurrent(conflict.binding)) {
          status.textContent = 'Não foi possível confirmar a sincronização. Tente novamente.';
          _cloudStatus('Salvo neste aparelho · sincronização pendente');
        }
      } finally {
        _legacyCloudResolutionPending=false;
        if (conflict.legacyToken && _cloudConflict===conflict && !dialog.isConnected && _cloudBindingCurrent(conflict.binding)) _showCloudProgressConflict();
        if (dialog.isConnected) buttons.forEach(button => { button.disabled = false; });
      }
    }
    window._resetCloudSync = function () {
      _closeArchivedAuthorityBranches(false);
      // O token da decisão nunca atravessa sessões. Só uma nova leitura
      // autenticada das duas cópias pode revalidar a preferência local.
      _authorityCloudDeferred.clear();
      _pendingCloudHistory = null;
      _cloudConflict = null;
      _closeCloudProgressConflict(false);
      _cloudStatus('Sincronização pendente');
    };

    function _scheduleCloudSync() {
      if (isCharacterPilot()) return;
      if (_authorityCloudDeferred.has(_currentSaveOwner())) { _offerDeferredAuthorityChoice(); return; }
      if (window.NQNormalProgress?.writable && window.NQNormalProgress.authority.load().source.cloudSyncHold?.reason==='authority-branch-selection') {
        _cloudStatus('Jornada selecionada salva neste aparelho · sincronização pausada para conferir as estatísticas');
        return;
      }
      if (_normalJourneyStaging || _pilotAnswerTransaction?.normal || _characterCloudConflict?.owner === _currentSaveOwner()) return;
      if (isProgressSandbox()) return;
      if (_saveCleanupBlocked) return;
      if (!authUser || !_supaClient) return;
      if (!_canSyncLocalProgress(authUser.id)) return;
      if (_cloudSyncTimer) clearTimeout(_cloudSyncTimer);
      _cloudStatus('Salvo neste aparelho · sincronização pendente');
      _cloudSyncTimer = setTimeout(_syncProgressToCloud, 1500);
    }

    function _buildCloudProgress() {
      if (window.NQNormalProgress?.authority.load().source.cloudSyncHold && !arguments[0]?.forLocalArchive) {
        throw Object.assign(Error('Auxiliary progress needs review after branch selection'),{code:'AUTHORITY_SYNC_HOLD'});
      }
      let achievements = [], mastered = [], unlockedArticles = [], detailedStats = {}, save = null;
      let unlockedRefs = [], acidBaseProgress = {}, srData = {};
      try { achievements    = JSON.parse(localStorage.getItem('nefroquest-achievements') || '[]'); } catch(e) {}
      try { mastered        = JSON.parse(localStorage.getItem(MASTERED_KEY) || '[]'); } catch(e) {}
      try { unlockedArticles= JSON.parse(localStorage.getItem('unlockedArticles') || '[]'); } catch(e) {}
      try { detailedStats   = JSON.parse(localStorage.getItem(STATS_STORAGE_KEY || 'nefroquest-detailed-stats') || '{}'); } catch(e) {}
      try {
        const canonical = localStorage.getItem(CANONICAL_SAVE_KEY);
        const r = canonical ?? localStorage.getItem(SAVE_KEY);
        save = r ? JSON.parse(r) : null;
        if (_isSaveTombstone(save)) save = null;
        if (canonical !== null && save?.saveOwner !== _currentSaveOwner()) save = null;
      } catch(e) {}
      try { unlockedRefs    = JSON.parse(localStorage.getItem('nq-unlocked-refs') || '[]'); } catch(e) {}
      try { acidBaseProgress= JSON.parse(localStorage.getItem('nq-acidbase-progress') || '{}'); } catch(e) {}
      try { srData          = JSON.parse(localStorage.getItem('nefroquest-sr-data') || '{}'); } catch(e) {}
      const stats = getNormalGameStats();
      // Uma conta não importa/exporta o recorde que ficou no perfil visitante.
      if (_hardcoreRecordFor(stats, _currentSaveOwner()) === null) delete stats.bestHardcoreCorrect;
      const progress = {
        stats,
        achievements,
        mastered,
        unlockedArticles,
        unlockedRefs,
        arquiDefeated:    !!localStorage.getItem('nefroquest-arqui-defeated'),
        hardcoreCompleted:!!localStorage.getItem('nefroquest-hardcore-completed'),
        detailedStats,
        save,
        acidBaseProgress,
        srData,
        updatedAt:        new Date().toISOString()
      };
      if (window.NQNormalProgress) return window.NQCloudAuthority.build(window.NQNormalProgress,progress,{
        serverGuardVerified:window.NQ_OWNER_CLOUD_GUARD_VERIFIED === true,
        base:arguments[0]?.forLocalArchive ? null : _cloudCheckpoint(_currentSaveOwner())?.authorityBase || null});
      return progress;
    }

    async function _commitCloudProgress(binding, version, progress) {
      if (!_cloudBindingCurrent(binding) || !_canSyncLocalProgress(binding.owner)) return 'obsolete';
      if (progress.save?.classBenefits && !_normalCharacterSaveValid(progress.save, binding.owner)) {
        throw new Error('Jornada local inválida');
      }
      const outbound = progress.ownerAuthority;
      const transition = outbound?.transitionPath?.length && window.NQNormalProgress?.envelope().source.transitionJournal?.[0];
      const migratedUpload = transition?.migratedFirstUpload === true && outbound.state.resetEpoch === 1 &&
        outbound.state.save?.journeyId === transition.after.save?.journeyId &&
        outbound.base === window.NQCloudAuthority.fingerprint(transition.before);
      if (migratedUpload) {
        const checkpoint = _cloudCheckpoint(binding.owner);
        if (checkpoint?.version !== version || checkpoint.authorityBase !== outbound.base) return 'conflict';
        const frozen = window.NQNormalProgress.authority.freezeMigratedFirstUpload(version + 1, outbound, window.NQQuestionRevisions.digest);
        progress = {...progress, ownerAuthority:frozen};
      }
      const { data, error } = await binding.client.from('profiles')
        .update({ game_progress: progress, game_progress_version: version + 1 })
        .eq('id', binding.owner).eq('game_progress_version', version)
        .select('game_progress_version').maybeSingle();
      if (!_cloudBindingCurrent(binding)) return 'obsolete';
      if (error?.code === 'PT409' || error?.code === '40001' || (!error && !data)) return 'conflict';
      if (error || data.game_progress_version !== version + 1) throw new Error('Gravação do progresso não confirmada');
      _rememberCloudProgress(binding.owner, { version: data.game_progress_version, progress });
      _cloudStatus('Salvo na nuvem');
      if (migratedUpload) _toast('Jornada recuperada e salva na nuvem.', 'success', 6000);
      if (_cloudFingerprint(_buildCloudProgress()) !== _cloudFingerprint(progress)) _scheduleCloudSync();
      return 'saved';
    }
    async function _pushCloudProgress(flightBinding) {
      const owner = authUser?.id;
      const authEpoch = _authSessionEpoch;
      for (let attempt = 0; attempt < 2; attempt++) {
        if (!await _loadProgressFromCloud({ forSync: true })) return false;
        const binding = _cloudBinding();
        if (binding.owner !== owner || binding.authEpoch !== authEpoch || !_cloudBindingCurrent(binding)) return false;
        flightBinding.progressEpoch = binding.progressEpoch;
        if (!_canSyncLocalProgress(owner) || _characterCloudConflict?.owner === owner) return false;
        const checkpoint = _cloudCheckpoint(owner);
        const progress = _buildCloudProgress();
        if (!checkpoint) throw new Error('Revisão do progresso indisponível');
        if (_cloudFingerprint(progress) === checkpoint.payload) {
          _cloudStatus('Salvo na nuvem');
          return true;
        }
        _cloudStatus('Salvando na nuvem…');
        const result = await _commitCloudProgress(binding, checkpoint.version, progress);
        if (result !== 'conflict') return result === 'saved';
      }
      _cloudStatus('Sincronização pendente · tente novamente');
      return false;
    }
    async function _syncProgressToCloud() {
      if (window.NQGuestJourney?.active) return;
      clearTimeout(_cloudSyncTimer);
      _cloudSyncTimer = null;
      if (isCharacterPilot()) return;
      if (_normalJourneyStaging || _pilotAnswerTransaction?.normal || _characterCloudConflict?.owner === _currentSaveOwner()) return;
      if (!authUser || !_supaClient || _saveCleanupBlocked) return;
      if (!_canSyncLocalProgress(authUser.id)) return;
      if ((_saveTimer || _autoSaveTimer) && state.gameStarted) {
        clearTimeout(_saveTimer); clearTimeout(_autoSaveTimer);
        _saveTimer = _autoSaveTimer = null;
        if (!_doSaveGame()) return false;
      }
      const binding = _cloudBinding();
      if (_cloudWriteFlight && _cloudBindingCurrent(_cloudWriteFlight.binding)) return _cloudWriteFlight.promise;
      const flight = { binding, promise: null };
      // Quem chega durante a operação deve receber o mesmo resultado já tratado.
      _cloudWriteFlight = flight;
      flight.promise = _pushCloudProgress(binding).catch(e => {
        if (_cloudBindingCurrent(binding)) _cloudStatus('Salvo neste aparelho · sincronização pendente');
        _track('error_cloud_sync', { msg: String(e) });
        return false;
      }).finally(() => {
        if (_cloudWriteFlight === flight) _cloudWriteFlight = null;
      });
      return flight.promise;
    }

    /* Fusão de estatísticas detalhadas entre dois aparelhos.
     *
     * REGRA: o histórico nunca anda para trás. Toda operação aqui é monotônica
     * — máximo para contadores, união para conjuntos — e comutativa: fundir A
     * com B dá o mesmo que fundir B com A. Dois aparelhos convergem para o
     * mesmo resultado, em qualquer ordem de sincronização.
     *
     * POR QUE MÁXIMO E NÃO SOMA nos contadores: os dois aparelhos partem de uma
     * base comum sincronizada, então somar contaria duas vezes o que ambos já
     * tinham. Somar inflaria o histórico — e inventar progresso é pior que
     * perder um pouco. O máximo subestima quando há trabalho realmente
     * disjunto, mas nunca mente para cima e nunca rebaixa o que já existia.
     *
     * A soma correta exige identidade por evento em TODOS os contadores, e não
     * há: só o questionHistory carrega qid e data. Ali dá para fazer certo, e é
     * o que se faz abaixo — união por evento, não máximo de tamanho. */
    function _maxNumero(a, b) {
      const na = Number(a), nb = Number(b);
      return Math.max(Number.isFinite(na) ? na : 0, Number.isFinite(nb) ? nb : 0);
    }

    function _mergeMapaDeContadores(local, cloud) {
      const fundido = {};
      // Chaves em ordem canônica: sem isso o resultado depende de qual lado é o
      // local, e a fusão deixa de ser determinística entre os dois aparelhos.
      for (const chave of [...new Set([...Object.keys(local || {}), ...Object.keys(cloud || {})])].sort()) {
        const a = (local || {})[chave];
        const b = (cloud || {})[chave];
        if (_isDetailedStatsRecord(a) || _isDetailedStatsRecord(b)) {
          // Balde por tópico/categoria: { correct, wrong, ... } — máximo campo a campo.
          const interno = {};
          for (const k of [...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].sort()) {
            interno[k] = _maxNumero((a || {})[k], (b || {})[k]);
          }
          fundido[chave] = interno;
        } else {
          fundido[chave] = _maxNumero(a, b);
        }
      }
      return fundido;
    }

    function _mergeHistoricoDeQuestoes(local, cloud) {
      // qid + data identificam a resposta. É a única parte do payload com
      // identidade de evento, então aqui a união é exata: nada é contado duas
      // vezes e nada de nenhum dos dois aparelhos se perde.
      const porEvento = new Map();
      for (const item of [...(Array.isArray(cloud) ? cloud : []), ...(Array.isArray(local) ? local : [])]) {
        if (!_isDetailedStatsRecord(item)) continue;
        porEvento.set(`${item.qid ?? ''}|${item.date ?? ''}`, item);
      }
      return [...porEvento.values()]
        .sort((x, y) => String(y.date ?? '').localeCompare(String(x.date ?? ''))
          || String(x.qid ?? '').localeCompare(String(y.qid ?? '')))
        .slice(0, 100); // mesmo teto que trackQuestionAnswer aplica
    }

    function _mergeDetailedStats(local, cloud) {
      const a = _isDetailedStatsRecord(local) ? local : {};
      const b = _isDetailedStatsRecord(cloud) ? cloud : {};
      if (!Object.keys(a).length) return b;
      if (!Object.keys(b).length) return a;

      return {
        schemaVersion:  Math.max(Number(a.schemaVersion) || 0, Number(b.schemaVersion) || 0) || DETAILED_STATS_SCHEMA_VERSION,
        totalQuestions: _maxNumero(a.totalQuestions, b.totalQuestions),
        totalCorrect:   _maxNumero(a.totalCorrect,   b.totalCorrect),
        totalWrong:     _maxNumero(a.totalWrong,     b.totalWrong),
        byTopic:        _mergeMapaDeContadores(a.byTopic,       b.byTopic),
        byCategory:     _mergeMapaDeContadores(a.byCategory,    b.byCategory),
        dailyActivity:  _mergeMapaDeContadores(a.dailyActivity, b.dailyActivity),
        mostMissed:     _mergeMapaDeContadores(a.mostMissed,    b.mostMissed),
        timeStats: {
          totalTime:     _maxNumero(a.timeStats?.totalTime,     b.timeStats?.totalTime),
          questionCount: _maxNumero(a.timeStats?.questionCount, b.timeStats?.questionCount)
        },
        questionHistory: _mergeHistoricoDeQuestoes(a.questionHistory, b.questionHistory),
        syncedMastered:  [...new Set([
          ...(Array.isArray(a.syncedMastered) ? a.syncedMastered : []),
          ...(Array.isArray(b.syncedMastered) ? b.syncedMastered : [])
        ])].sort()
      };
    }
    window._mergeDetailedStats = _mergeDetailedStats;

    function _mergeCloudProgress(cloud, { keepSave = false, replaceSave = false, remoteVersion = null,
      confirmedMigratedUpload = false, catchUp = null } = {}) {
      if (isCharacterPilot()) return false;
      if (!cloud || typeof cloud !== 'object' || _saveCleanupBlocked) return false;
      if (window.NQNormalProgress && !window.NQNormalProgress.writable) return false;
      if (window.NQNormalProgress?.writable) {
        try {
          const before=window.NQNormalProgress.authority.fingerprint();
          const remote=cloud.ownerAuthority;
          const known=_cloudCheckpoint(_currentSaveOwner())?.authorityBase;
          const remoteFingerprint=remote ? window.NQCloudAuthority.fingerprint(remote.state) : null;
          if (!remote) {
            if (window.NQ_OWNER_CLOUD_GUARD_VERIFIED !== true) throw Error('CLOUD_GUARD_REQUIRED');
            const source=window.NQNormalProgress.envelope().source;
            const initial=source.saveRaw ? JSON.parse(source.saveRaw) : null;
            const initialArticles=initial?.character && initial.saveOwner===_currentSaveOwner() && source.articlesRaw ? JSON.parse(source.articlesRaw) : [];
            const remoteArticles=cloud.unlockedArticles || [];
            if (_cloudJourneyFingerprint(cloud.save)!==_cloudJourneyFingerprint(initial?.save===null?null:initial) ||
                JSON.stringify([...remoteArticles].sort((a,b)=>a-b))!==JSON.stringify([...initialArticles].sort((a,b)=>a-b))) throw Error('CLOUD_MIGRATION_CONFLICT');
            // Only a verified identical legacy ancestor can be upgraded. No union
            // or timestamp selection is allowed for this first authority push.
            cloud={...cloud};delete cloud.save;delete cloud.unlockedArticles;delete cloud.knowledge;
          } else if (confirmedMigratedUpload || (known && remoteFingerprint===known) ||
              (!known && _prepareFirstJourneyCloudUpload(remote, remoteFingerprint, remoteVersion))) {
            // Keep the newer local journey so the normal versioned write can send it.
            cloud={...cloud};delete cloud.ownerAuthority;delete cloud.save;delete cloud.unlockedArticles;delete cloud.knowledge;
          } else {
            cloud=window.NQCloudAuthority.merge(window.NQNormalProgress,cloud,{
              serverGuardVerified:window.NQ_OWNER_CLOUD_GUARD_VERIFIED === true, catchUp
            }).remaining;
            if (window.NQNormalProgress.authority.fingerprint() !== before) {
              _stopLocalJourney();_reloadJourneyCollections();refreshWelcomeSave();
            }
          }
        }
        catch(error){_cloudStatus('Conflito no progresso · dados locais preservados');return false;}
      }
      const canonicalRecord = _canonicalSaveRecord();
      if (canonicalRecord?.character && canonicalRecord.saveOwner !== _currentSaveOwner()) return false;
      let persisted = true;

      // Verify every question revision before importing any part of this payload.
      // A rejected journey must not leave its counters/rewards mixed into local data.
      if (cloud.save?.character) {
        const invalidOwner = Object.prototype.hasOwnProperty.call(cloud.save, 'saveOwner') &&
          cloud.save.saveOwner !== _currentSaveOwner();
        const invalidDomain = cloud.save.journeyDomain === 'pilot' ||
          (cloud.save.classBenefits && !_normalCharacterSaveValid(cloud.save, _currentSaveOwner()));
        if (invalidOwner || invalidDomain) {
          _characterCloudConflict = {owner:_currentSaveOwner(), journeyId:canonicalRecord?.classBenefits?.journeyId || null};
          clearTimeout(_cloudSyncTimer); _cloudSyncTimer = null;
          _toast('A jornada da nuvem precisa ser conferida. A sincronização foi pausada.', 'warning', 7000);
          return false;
        }
        const presentation = _readQuestionSaveExtras(cloud.save);
        const requiresCatalog = _requiresQuestionRevisionCatalog();
        const verifier = requiresCatalog ? _questionRevisionVerifier() : null;
        const requiresLegacyRevision = requiresCatalog && presentation?.legacy && !!cloud.save.currentQuestionId;
        const legacy = requiresLegacyRevision ? verifier?.inspectLegacy(cloud.save.currentQuestionId, {profile:'main'}) : null;
        if (!presentation || (requiresCatalog && !verifier) || (requiresLegacyRevision && legacy?.status !== 'known')) {
          _characterCloudConflict = {owner:_currentSaveOwner(), journeyId:canonicalRecord?.classBenefits?.journeyId || null};
          clearTimeout(_cloudSyncTimer); _cloudSyncTimer = null;
          _toast('A versão das perguntas desta jornada precisa ser conferida. Os dados locais foram preservados e a importação foi pausada.', 'warning', 7000);
          return false;
        }
      }

      // Stats: máximo por campo
      if (cloud.stats && typeof cloud.stats === 'object') {
        const local = getGameStats();
        const merged = {
          gamesPlayed:            Math.max(local.gamesPlayed || 0,            cloud.stats.gamesPlayed || 0),
          bestLevel:              Math.max(local.bestLevel || 0,              cloud.stats.bestLevel || 0),
          bestScore:              Math.max(local.bestScore || 0,              cloud.stats.bestScore || 0),
          questionsAnsweredAllTime: Math.max(local.questionsAnsweredAllTime || 0, cloud.stats.questionsAnsweredAllTime || 0)
        };
        const owner = _currentSaveOwner();
        const hardcore = _maxHardcoreCorrect(_hardcoreRecordFor(local, owner), _hardcoreRecordFor(cloud.stats, owner),
          _hardcoreSavedCorrect(), cloud.save?.saveOwner === owner ? _hardcoreAttemptCorrect(cloud.save) : null);
        if (hardcore !== null) merged.bestHardcoreCorrect = { owner, correct: hardcore };
        try { localStorage.setItem(STATS_KEY, JSON.stringify(merged)); } catch(e) { persisted = false; console.error('[NQ] saveStats failed', e); }
        _invalidateStatsCache();
      }

      // Conquistas, questões dominadas, artigos — união dos dois sets
      const _mergeArray = (key, cloud) => {
        if (!Array.isArray(cloud) || !cloud.length) return;
        let local = [];
        try { local = JSON.parse(localStorage.getItem(key) || '[]'); } catch(e) {}
        const merged = [...new Set([...local, ...cloud])];
        try { localStorage.setItem(key, JSON.stringify(merged)); } catch(e) { persisted = false; console.error('[NQ] _mergeArray write failed', e); }
      };
      _mergeArray('nefroquest-achievements', cloud.achievements);
      _mergeArray(MASTERED_KEY,              cloud.mastered);
      _mergeArray('unlockedArticles',        cloud.unlockedArticles);
      _mergeArray('nq-unlocked-refs',        cloud.unlockedRefs);

      // Flags booleanas: OR (true prevalece)
      try {
        if (cloud.arquiDefeated) localStorage.setItem('nefroquest-arqui-defeated', '1');
        if (cloud.hardcoreCompleted) localStorage.setItem('nefroquest-hardcore-completed', '1');
      } catch (e) { persisted = false; }

      // Stats detalhadas: fusão campo a campo, monotônica.
      //
      // Antes: "local prevalece se existir". Bastava o segundo aparelho ter uma
      // única questão respondida para DESCARTAR inteiro o histórico da nuvem —
      // e o sync seguinte subia a versão pobre por cima da rica. Dois aparelhos
      // apagavam o melhor histórico, que é o defeito nomeado no NQ-01.
      if (cloud.detailedStats && typeof cloud.detailedStats === 'object') {
        let local = {};
        try { local = JSON.parse(localStorage.getItem('nefroquest-detailed-stats') || '{}'); } catch(e) {}
        const fundido = _mergeDetailedStats(local, cloud.detailedStats);
        try { localStorage.setItem('nefroquest-detailed-stats', JSON.stringify(fundido)); } catch(e) { persisted = false; console.error('[NQ] saveDetailedStats (cloud merge) failed', e); }
      }

      // Save em andamento: um cliente antigo não pode apagar a decisão paga.
      if (!keepSave && cloud.save && typeof cloud.save === 'object' && cloud.save.character) {
        const owner = _currentSaveOwner();
        const canonical = localStorage.getItem(CANONICAL_SAVE_KEY);
        let local = null;
        try { local = JSON.parse(canonical ?? localStorage.getItem(SAVE_KEY) ?? 'null'); } catch(e) {}
        const tombstone = canonical !== null && _isSaveTombstone(local);
        const restoreAfterLogout = tombstone && local?.resetReason === 'logout';
        const restoreEmpty = tombstone && local?.resetReason === 'empty' && local.saveOwner === owner;
        const correctOwner = canonical === null || local?.saveOwner === owner || restoreAfterLogout;
        const remoteOwnerMatches = !Object.prototype.hasOwnProperty.call(cloud.save, 'saveOwner') || cloud.save.saveOwner === owner;
        const wouldLosePaidChoice = !!local?.forjaPending && Number(cloud.save.schemaVersion || 1) < 7;
        const localBenefits = local?.classBenefits;
        const remoteBenefits = cloud.save.classBenefits;
        const remotePresentationValid = !!_readQuestionSaveExtras(cloud.save);
        const wouldLosePresentation = !!local?.questionPresentation &&
          !Object.prototype.hasOwnProperty.call(cloud.save, 'questionPresentation') &&
          (cloud.save.timestamp || 0) > (local?.timestamp || 0);
        const remoteBenefitsValid = !remoteBenefits || _normalCharacterSaveValid(cloud.save, owner);
        const sameHistory = !localBenefits || (!!remoteBenefits && _normalBenefitsValid(local, owner) &&
          remoteBenefits.journeyId === localBenefits.journeyId &&
          remoteBenefits.windowAnswers >= localBenefits.windowAnswers &&
          remoteBenefits.xpGranted >= localBenefits.xpGranted &&
          remoteBenefits.goldGranted >= localBenefits.goldGranted &&
          (!localBenefits.shieldSpent || remoteBenefits.shieldSpent) &&
          localBenefits.creditedEvents.every((event, index) => remoteBenefits.creditedEvents[index] === event));
        const benefitConflict = cloud.save.journeyDomain === 'pilot' || !remoteBenefitsValid ||
          !remotePresentationValid || (!replaceSave && (wouldLosePresentation || (!!localBenefits && !sameHistory)));
        if (correctOwner && remoteOwnerMatches && benefitConflict) {
          // Keep complete snapshots together. An old client or a diverging
          // journey must not reset the bonus window or replace its resources.
          _characterCloudConflict = {owner, journeyId:localBenefits?.journeyId || null};
          clearTimeout(_cloudSyncTimer); _cloudSyncTimer = null;
          _toast('Há versões diferentes da jornada neste dispositivo e na nuvem. O save local foi preservado; a sincronização da jornada foi pausada.', 'warning', 7000);
          return false;
        } else if (correctOwner && wouldLosePaidChoice && !replaceSave) {
          _scheduleCloudSync();
        } else if ((!tombstone || restoreAfterLogout || restoreEmpty || replaceSave) && correctOwner && remoteOwnerMatches &&
                   (replaceSave || (cloud.save.timestamp || 0) > (local?.timestamp || 0))) {
          const imported = _migrateSave(JSON.parse(JSON.stringify(cloud.save)));
          imported.saveOwner = owner;
          imported.saveRevision = crypto.randomUUID();
          const raw = JSON.stringify(imported);
          try {
            localStorage.setItem(CANONICAL_SAVE_KEY, raw);
            if (state.gameStarted) _stopLocalJourney();
            _saveBaseline = raw; _saveOwner = owner;
            _mirrorLegacySave(raw);
          } catch(e) { console.error('[NQ] saveSave (cloud merge) failed', e); return false; }
        }
      } else if (!keepSave && replaceSave && cloud.save === null && canonicalRecord?.character) {
        try {
          _writeSaveTombstone('empty');
          _stopLocalJourney();
        } catch (e) { _warnStorageFull(); return false; }
      }

      // Uma Câmara nunca aberta é enviada como {}. Materializar listas vazias
      // na releitura mudaria o conteúdo local e dispararia outra sincronização.
      if (cloud.acidBaseProgress && typeof cloud.acidBaseProgress === 'object' &&
          (Array.isArray(cloud.acidBaseProgress.completed) ||
           (cloud.acidBaseProgress.grimoireUses && typeof cloud.acidBaseProgress.grimoireUses === 'object'))) {
        let local = {};
        try { local = JSON.parse(localStorage.getItem('nq-acidbase-progress') || '{}'); } catch(e) {}
        const localCompleted = Array.isArray(local.completed) ? local.completed : [];
        const cloudCompleted = Array.isArray(cloud.acidBaseProgress.completed) ? cloud.acidBaseProgress.completed : [];
        const mergedCompleted = [...new Set([...localCompleted, ...cloudCompleted])];

        const localUses = local.grimoireUses && typeof local.grimoireUses === 'object' ? local.grimoireUses : {};
        const cloudUses = cloud.acidBaseProgress.grimoireUses && typeof cloud.acidBaseProgress.grimoireUses === 'object' ? cloud.acidBaseProgress.grimoireUses : {};
        const mergedUses = { ...localUses };
        Object.keys(cloudUses).forEach(k => {
          mergedUses[k] = Math.max(localUses[k] || 0, cloudUses[k] || 0);
        });

        const mergedAB = {
          completed: mergedCompleted,
          grimoireUses: mergedUses
        };
        try { localStorage.setItem('nq-acidbase-progress', JSON.stringify(mergedAB)); } catch(e) { persisted = false; console.error('[NQ] saveAcidBase (cloud merge) failed', e); }
      }

      // Dados de repetição espaçada (Spaced Repetition)
      if (cloud.srData && typeof cloud.srData === 'object') {
        let local = {};
        try { local = JSON.parse(localStorage.getItem('nefroquest-sr-data') || '{}'); } catch(e) {}
        const mergedSR = { ...cloud.srData, ...local };
        Object.keys(cloud.srData).forEach(qid => {
          const lCard = local[qid];
          const cCard = cloud.srData[qid];
          if (lCard && cCard) {
            const tied = Number.isSafeInteger(lCard.reps) && lCard.reps >= 0 && lCard.reps === cCard.reps;
            if (cCard.reps > lCard.reps || (tied && _preferRemoteSRTie(lCard, cCard))) {
              mergedSR[qid] = cCard;
            }
          } else if (cCard) {
            mergedSR[qid] = cCard;
          }
        });
        try { localStorage.setItem('nefroquest-sr-data', JSON.stringify(mergedSR)); } catch(e) { persisted = false; console.error('[NQ] saveSRData (cloud merge) failed', e); }
      }
      return persisted;
    }

    // Uma revisão guarda um estado inteiro do agendador. Em empate, nunca
    // some tentativas nem combine S/D de uma resposta com o prazo da outra.
    function _preferRemoteSRTie(local, remote) {
      // A fila aceita timestamps numéricos legados. Não converta null, booleanos
      // ou listas em datas e não perca um agendamento por um prazo corrompido.
      const timestamp = value => {
        if (typeof value === 'string' && value.trim()) value = Number(value);
        return Number.isSafeInteger(value) && value >= 0 && value <= 8640000000000000 ? value : null;
      };
      const aDue = timestamp(local.due), bDue = timestamp(remote.due);
      if ((aDue === null) !== (bDue === null)) return bDue !== null;
      const aLast = timestamp(local.last), bLast = timestamp(remote.last);
      if (aLast !== bLast) return (bLast ?? -1) > (aLast ?? -1);
      // last registra meia-noite. Respostas no mesmo dia podem divergir:
      // prefira revisar antes, sem adiar a questão que teve uma falha.
      if (aDue !== bDue) return bDue < aDue;
      const lapses = card => Number.isSafeInteger(card.lapses) && card.lapses >= 0 &&
        card.lapses <= card.reps ? card.lapses : -1;
      const delta = lapses(remote) - lapses(local);
      if (delta) return delta > 0;
      // Normalmente são duas cópias idênticas, só com as chaves reordenadas.
      const keys = Object.keys(local);
      if (keys.length === Object.keys(remote).length && keys.every(key => local[key] === remote[key])) return false;
      const fingerprint = window.NQCloudAuthority?.fingerprint || JSON.stringify;
      return fingerprint(remote) < fingerprint(local);
    }

    function _prepareFirstJourneyCloudUpload(remote, remoteFingerprint, remoteVersion) {
      const owner = _currentSaveOwner();
      if (!owner || window.NQ_OWNER_CLOUD_GUARD_VERIFIED !== true ||
          remote.format !== 'nq-owner-authority-v1') return false;

      const fingerprint = window.NQCloudAuthority.fingerprint;
      const empty = {protocol:1, owner, resetEpoch:0, save:null, collections:{articles:[], knowledge:0},
        receipts:[], tombstone:{reason:'empty', epoch:0}};
      if (remoteFingerprint !== fingerprint(empty)) return false;

      // The empty write can reach the server after starting a journey invalidates
      // its response. Only reuse an ancestor proved by the original local transition.
      const progress = window.NQNormalProgress;
      const first = progress.envelope().source.transitionJournal?.[0];
      if (first?.after?.tombstone?.reason === 'journey' && fingerprint(first.before) === remoteFingerprint) {
        const {transitionPath} = progress.exportCloud({base:remoteFingerprint});
        return Array.isArray(transitionPath) && transitionPath.length > 0;
      }
      if (!Number.isSafeInteger(remoteVersion) || remoteVersion < 1 || progress.inTransaction ||
          Object.prototype.hasOwnProperty.call(remote, 'transitionPath')) return false;

      // Publishing other progress can advance the row revision without starting
      // a journey. A later empty state must name the same untouched root as its base.
      const fromEmptyRoot = remoteVersion === 1 ? remote.base === null :
        typeof remote.base === 'string' && fingerprint(JSON.parse(remote.base)) === remoteFingerprint;
      return fromEmptyRoot && progress.authority.prepareMigratedJourneyUpload(remote.state);
    }
    window._mergeCloudProgress = _mergeCloudProgress;

    async function _loadProgressFromCloud({ forSync = false } = {}) {
      if (window.NQGuestJourney?.active) return;
      if (window._authLogoutPending || isCharacterPilot() || !authUser || !_supaClient || _saveCleanupBlocked ||
          _normalJourneyStaging || _pilotAnswerTransaction?.normal) return false;
      if (window.NQ_LEGACY_SAVE_PROMOTION === true) {
        _cloudStatus('Progresso neste aparelho · recarregue após retomar para sincronizar');
        return false;
      }
      if (window.NQ_DURABLE_PROGRESS===true) {
        const owner=authUser.id,epoch=_authSessionEpoch;
        if (!await _ensureNormalAuthority() || authUser?.id!==owner || _authSessionEpoch!==epoch) return false;
        if (window.NQ_OWNER_CLOUD_GUARD_VERIFIED!==true) {_cloudStatus('Salvo neste aparelho · migração da nuvem ainda não ativada');return false;}
      }
      const binding = _cloudBinding();
      const before = _canonicalSaveRecord();
      if (before?.character && before.saveOwner !== binding.owner) {
        if (before.saveOwner === null) _showGuestSaveRecovery(localStorage.getItem(CANONICAL_SAVE_KEY));
        return false;
      }
      if (_cloudReadFlight && _cloudBindingCurrent(_cloudReadFlight.binding)) return _cloudReadFlight.promise;
      const flight = { binding, promise: null };
      // Quem chega durante a operação deve receber o mesmo resultado já tratado.
      _cloudReadFlight = flight;
      _cloudStatus('Conferindo progresso…');
      flight.promise = (async () => {
        const authority = window.NQNormalProgress?.authority;
        const baseline = authority?.fingerprint();
        const auxiliary = authority?.auxiliaryFingerprint?.();
        const remote = await _readCloudProgress(binding);
        if (!_cloudBindingCurrent(binding)) return false;
        const wasPlaying = !forSync && authority && state.gameStarted && !_progressSandboxMode &&
          !_continueGamePending && document.getElementById('mainApp')?.classList.contains('hidden') === false;
        binding.localAtRead = baseline;
        binding.auxiliaryAtRead = auxiliary;
        if (!_reconcileCloudProgress(binding, remote)) return false;
        const after = wasPlaying ? authority.load().save : _canonicalSaveRecord();
        if (!window.NQNormalProgress && after?.save === null && after.resetReason === 'logout' && !remote.progress.save?.character) {
          _writeSaveTombstone('empty', binding.owner);
        }
        if (wasPlaying && after?.character && !state.gameStarted && !document.hidden &&
            _cloudBindingCurrent(binding) && !after.gameCompleted && !after.completedGame &&
            !after.gameOver && after.lives > 0 && !document.getElementById('cloudProgressConflict')) {
          // A leitura terminou. Retomar a pergunta não deve esperar a própria promessa.
          if (_cloudReadFlight === flight) _cloudReadFlight = null;
          await continueGame();
          if (!_cloudBindingCurrent(binding)) return false;
        }
        if (!forSync && !binding.adoptedFreshCloud) {
          clearTimeout(_cloudLoadSyncTimer);
          _cloudLoadSyncTimer = setTimeout(() => {
            _cloudLoadSyncTimer = null;
            if (_cloudBindingCurrent(binding)) _syncProgressToCloud().catch(() => {});
          }, 2000);
        }
        _cloudStatus(_cloudFingerprint(_buildCloudProgress()) === _cloudCheckpoint(binding.owner)?.payload
          ? 'Salvo na nuvem' : 'Salvo neste aparelho · sincronização pendente');
        return true;
      })().catch(e => {
        if (_cloudBindingCurrent(binding)) _cloudStatus('Salvo neste aparelho · sincronização pendente');
        _track('error_cloud_load', { msg: String(e) });
        return false;
      }).finally(() => {
        if (_cloudReadFlight === flight) _cloudReadFlight = null;
      });
      return flight.promise;
    }

    // O Átrio pode continuar aberto na troca de conta. Substitua também os
    // zeros, sem aproveitar o recorde do ranking nem a estatística do piloto.
    function _renderWelcomeStats() {
      const rail = document.getElementById('welcomeStats');
      if (!rail) return;
      const stats = getNormalGameStats();
      rail.style.removeProperty('display');
      rail.dataset.empty = String(!stats.bestScore && !stats.gamesPlayed && !stats.bestLevel);
      document.getElementById('wsBestScore').textContent = stats.bestScore || 0;
      document.getElementById('wsGamesPlayed').textContent = stats.gamesPlayed || 0;
      document.getElementById('wsBestLevel').textContent = stats.bestLevel || 0;
    }
    window.addEventListener('nq-account-changed', _renderWelcomeStats);

    function _refreshWelcomeStats() {
      const ws = document.getElementById('welcomeScreen');
      if (ws && !ws.classList.contains('hidden')) refreshWelcomeSave();
    }

    let _pilotRestoredQuestion = false;
    function restoreGame(selectedSave) {
      const save = selectedSave || loadGame();
      if (!save || !save.character) return false;
      if (window.NQNormalProgress && !isCharacterPilot() && (save.gameOver || save.lives === 0)) return false;
      const presentation = _readQuestionSaveExtras(save);
      if (!presentation) {
        _toast('As alternativas salvas não podem ser retomadas com segurança. O save foi preservado.', 'warning', 6000);
        return false;
      }
      let legacyCurrent = null, legacyChoice = null;
      if (presentation.legacy && (window.NQPilot?.active || save.classBenefits) && save.currentQuestionId) {
        if (_requiresQuestionRevisionCatalog()) {
          const inspected = (window.questionRevisionCatalog || _questionRevisionVerifier())?.inspectLegacy(save.currentQuestionId, {profile:'main'});
          if (inspected?.status !== 'known') {
            _toast('Esta jornada não registra uma versão inequívoca da pergunta. Seus dados foram preservados.', 'warning', 6000);
            return false;
          }
          presentation.revision = inspected.value;
        }
        const authored = questionBank.find(question => String(question.id) === save.currentQuestionId);
        legacyCurrent = authored && (window.NQAnswers ? window.NQAnswers.present(authored, {preserveOrder:true}) : authored);
        const result = window.NQPilot?.active ? save.pilotLastAnswer : save.characterLastAnswer;
        legacyChoice = save.answered && _answerChoice(legacyCurrent, result?.choice);
        if (!legacyCurrent || (save.answered && (!legacyChoice || legacyChoice.correct !== result?.correct))) {
          _toast('A pergunta salva não corresponde ao banco atual. O save foi preservado.', 'warning', 6000);
          return false;
        }
      }
      if ((window.NQPilot?.active || save.journeyDomain === 'pilot') &&
          (save.gameStarted !== true || save.gameOver ||
          ((save.gameCompleted || save.completedGame) && !(save.correctTotal>=100 && window.NQPilot.chestReceipts().some(r=>r.phase!=='consumed'))) || save.lives === 0)) return false;
      if (!window.NQPilot?.active && save.classBenefits &&
          (!_normalCharacterSaveValid(save) || save.gameOver || (save.completedGame && !(save.gameCompleted === true && save.correctTotal >= 100)) || save.lives === 0)) {
        _toast('O registro desta jornada não pode ser retomado com segurança. O save foi preservado.', 'warning', 6000);
        return false;
      }
      if (!window.NQPilot?.active && save.classBenefits) {
        const question = presentation.question || questionBank.find(q => String(q.id) === save.currentQuestionId);
        const result = save.characterLastAnswer;
        if (!question || (save.answered && (result.choice >= question.o.length || result.correct !== (result.choice === question.a)))) {
          _toast('A pergunta salva não corresponde ao banco atual. O save foi preservado.', 'warning', 6000);
          return false;
        }
      }
      _currentQuestionRevision = presentation.revision || null;
      _currentQuestionRevisionOriginRaw = typeof save.questionRevisionOriginRaw === 'string' ? save.questionRevisionOriginRaw : null;
      const previousRestoreStaging = _normalJourneyStaging;
      _normalJourneyStaging = true;
      try {
      resetGuardianFeedback();
      const restoredProgress = projectSavedProgress(save);
      
      state.character = save.character;
      state.level = restoredProgress.level;
      state.xp = restoredProgress.xp;
      state.xpToNext = restoredProgress.xpToNext;
      state.score = save.score || 0;
      state.lives = restoredProgress.lives;
      state.streak = save.streak || 0;
      state.gold = save.gold || 0;
      state.bonusUses = save.bonusUses || 0;
      state.correctTotal = save.correctTotal || 0;
      state.narrativeShown = save.narrativeShown || 0;
      state.bossIntroShown = save.bossIntroShown || false;
      state.battleFinalShown = save.battleFinalShown || false;
      state.chestsOpened = save.chestsOpened || 0;
      state.obtainedItems = Array.isArray(save.obtainedItems) ? save.obtainedItems.slice() : [];
      state.allItemsCollectedNotified = !!save.allItemsCollectedNotified;
      state.difficulty = save.difficulty || 'normal';
      state.maxLives = save.maxLives || 3;
      chestCost = Math.min(100 + state.chestsOpened * 15, 250);
      state.legendaryAbilityUsed = save.legendaryAbilityUsed || {};
      state.extraLifeGiven = restoredProgress.extraLifeGiven;
      state.journeyId = save.journeyId || save.classBenefits?.journeyId || null;
      state.chestCorrectCount = save.chestCorrectCount || 0;
      state.chestTarget = save.chestTarget || (Math.floor(Math.random() * 3) + 5);
      state.gameCompleted = (window.NQPilot?.active || save.classBenefits) ? !!save.gameCompleted
        : !!nqProgressStorage().getItem('nefroquest-arqui-defeated');
      state.completedGame = (window.NQPilot?.active || save.classBenefits) ? !!save.completedGame : !!save.completedGame && !!save.gameCompleted && save.correctTotal >= 100;
      state.gameOver = false;
      state.gameStarted = true;
      if (window.NQNormalProgress && !isCharacterPilot() && state.bonusUses > 0) _jornadaJaContabilizada = true;
      state.answered = false;
      state.current = null;
      state.journeyDomain = window.NQPilot?.active ? 'pilot' : 'normal';
      state.classBenefits = window.NQPilot?.active ? window.NQPilot.classBenefits
        : save.classBenefits ? JSON.parse(JSON.stringify(save.classBenefits)) : null;
      state.questionOrigin = save.questionOrigin || 'campaign';
      state.journeyAnswerOrdinal = save.journeyAnswerOrdinal || 0;
      state.guestJourneyAnswers = Number.isSafeInteger(save.guestJourneyAnswers) && save.guestJourneyAnswers >= 0
        ? save.guestJourneyAnswers : state.journeyAnswerOrdinal;
      state.pilotLastAnswer = save.pilotLastAnswer || null;
      state.characterLastAnswer = save.characterLastAnswer || null;
      state.questionAnswer = presentation.legacy ? legacyChoice || null : presentation.result;
      if (legacyChoice && window.NQPilot?.active) state.pilotLastAnswer = {...state.pilotLastAnswer,
        originalChoice:legacyChoice.originalChoice, optionId:legacyChoice.optionId};
      else if (legacyChoice && save.classBenefits) state.characterLastAnswer = {...state.characterLastAnswer,
        originalChoice:legacyChoice.originalChoice, optionId:legacyChoice.optionId};
      _sessionWrongAnswers = presentation.wrongs;
      state.pilotJourneyAccounted = !!save.pilotJourneyAccounted;

      // Atordoamento do Arqui-Nefromante é estado de COMBATE, não de progresso:
      // não é gravado no save e não pode atravessar uma restauração. Sem isto,
      // quem foi atordoado e depois restaurou a jornada volta com a tarja de
      // equipamentos bloqueados e o tremor de tela num nível em que o chefe nem
      // entrou em cena. O início de partida (boss.js) já fazia essa limpeza; a
      // restauração era o único caminho que esquecia.
      state.bossStunActive = false;
      document.body.classList.remove('boss-stun-active');
      document.getElementById('mainApp')?.classList.remove('boss-stun-shake');

      if (save.equipment) {
        state.equipment = save.equipment;
      }
      state.forjaPending = save.forjaPending ? JSON.parse(JSON.stringify(save.forjaPending)) : null;
      
      // Restore queue order
      if (save.queueIds && save.queueIds.length > 0) {
        const bankMap = {};
        questionBank.forEach(q => bankMap[q.id] = q);
        state.queue = save.queueIds.map(id => bankMap[id]).filter(Boolean);
        // Retiring an identity must not shift the cursor past the next eligible item.
        state.idx = save.queueIds.slice(0, save.idx || 0).filter(id => bankMap[id]).length;
        if (save.recentIds) _recentIds = save.recentIds.slice(-HISTORY_SIZE);
        if ((window.NQPilot?.active || save.classBenefits) && save.currentQuestionId && bankMap[save.currentQuestionId] && presentation.legacy) {
          state.current = legacyCurrent;
          state.answered = !!save.answered;
          _pilotRestoredQuestion = true;
        }
      } else {
        shuffleQueue();
      }
      if (!presentation.legacy) {
        state.current = presentation.question;
        state.answered = save.answered;
        _pilotRestoredQuestion = true;
      }
      
      return true;
      } finally { _normalJourneyStaging = previousRestoreStaging; }
    }
    
    // Auto-save via Proxy debounce (500ms) — sem setInterval redundante

    // ============ WELCOME SCREEN LOGIC ============
    function initWelcomeScreen() {
      // Gerar partículas flutuantes animadas
      (function spawnParticles() {
        const container = document.getElementById('welcomeParticles');
        if (!container) return;
        const colors = ['gold','blue','white','purple'];
        const sizes = [6,8,10,12,16,20];
        const count = 28;
        for (let i = 0; i < count; i++) {
          const p = document.createElement('div');
          const color = colors[Math.floor(Math.random()*colors.length)];
          const size = sizes[Math.floor(Math.random()*sizes.length)];
          const left = Math.random()*100;
          const delay = Math.random()*12;
          const duration = 6 + Math.random()*10;
          const drift = (Math.random()-0.5)*120;
          p.className = `wp ${color}`;
          p.style.cssText = `width:${size}px;height:${size}px;left:${left}%;bottom:-${size}px;` +
            `--drift:${drift}px;animation-duration:${duration}s;animation-delay:${delay}s;`;
          container.appendChild(p);
        }
      })();

      // Os rótulos de versão são atualizados pela política única do beacon.
      refreshWelcomeSave();
    }

    // ── IDENTITY CHOOSER ────────────────────────────────────────────────────
    function _identityStorageKey(owner = _currentSaveOwner()) {
      return owner ? IDENTITY_KEY + ':' + owner : IDENTITY_KEY;
    }
    function _getIdentity() { return localStorage.getItem(_identityStorageKey()); }

    function _showIdentityChooser() {
      if (_getIdentity()) return;
      const overlay = document.createElement('div');
      overlay.id = 'identityOverlay';
      overlay.className = 'identity-overlay nqpath-overlay';
      overlay.innerHTML = `
        <section class="nqpath-card" role="dialog" aria-modal="true" aria-labelledby="identityTitle" aria-describedby="identitySubtitle" tabindex="0">
          <p class="nqpath-chapter">Reino dos Néfrons</p>
          <h2 id="identityTitle">Como você chega hoje?</h2>
          <p class="nqpath-subtitle" id="identitySubtitle">Sua escolha define o ponto de partida. Você pode mudar quando quiser nas configurações.</p>
          <div class="nqpath-paths">
            <button class="nqpath-path study" data-action="_pickIdentity" data-arg="study">
              <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 9c-6-4-14-3-14-3v26s8-1 14 3c6-4 14-3 14-3V6s-8-1-14 3Zm0 0v26M10 13h6m-6 6h6m8-6h6m-6 6h6"/></svg>
              <span class="nqpath-name">Estudar<span class="nqpath-arrow" aria-hidden="true">↗</span></span>
              <span class="nqpath-desc">Revisar tópicos, trilhas temáticas e desafios rápidos</span>
            </button>
            <button class="nqpath-path combat" data-action="_pickIdentity" data-arg="combat">
              <svg viewBox="0 0 40 40" aria-hidden="true"><path d="m8 32 22-22m-7-4h11v11M7 24l9 9m-8-1-4 4M24 27l7 7m-4-8 6-6M10 6l8 8m-8-8H5v5l8 8"/></svg>
              <span class="nqpath-name">Combater<span class="nqpath-arrow" aria-hidden="true">↗</span></span>
              <span class="nqpath-desc">Avançar na jornada, subir de nível e derrotar o Arqui-Nefromante</span>
            </button>
          </div>
        </section>
      `;
      document.body.appendChild(overlay);
      nqDialogo(overlay, { painel: overlay.querySelector('.nqpath-card') });
      requestAnimationFrame(() => overlay.classList.add('visible'));
    }

    window._pickIdentity = function(v) {
      localStorage.setItem(_identityStorageKey(), v);
      const overlay = document.getElementById('identityOverlay');
      if (overlay) {
        overlay.classList.remove('visible');
        setTimeout(() => overlay.remove(), 300);
      }
      if (v === 'study') {
        playSound('click');
        setTimeout(() => showTopicSelector().catch(err => console.error('showTopicSelector:', err)), 350);
      } else {
        playSound('click');
      }
    };

    function _syncWelcomeProgress(resumeShell, progress) {
      if (!resumeShell) return;

      const previousRaw = resumeShell.dataset.savedProgress;
      const previous = previousRaw === undefined ? null : Number(previousRaw);
      const shouldReward = previous === null || (Number.isFinite(previous) && progress > previous);
      const initialProgress = previous === null || !Number.isFinite(previous) ? 0 : previous;

      resumeShell.dataset.savedProgress = String(progress);
      resumeShell.classList.remove('is-rewarding');
      const pulse = resumeShell.querySelector('.wsaved-flow-pulse');
      pulse?.setAttribute('stroke-dashoffset', String(100 - progress));

      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!shouldReward || reduceMotion) {
        resumeShell.style.setProperty('--nql-saved-progress', String(progress));
        return;
      }

      resumeShell.style.setProperty('--nql-saved-progress', String(initialProgress));
      const rewardToken = `${progress}-${Date.now()}`;
      resumeShell.dataset.rewardToken = rewardToken;
      const startReward = () => {
        if (resumeShell.dataset.rewardToken !== rewardToken) return;
        resumeShell.classList.add('is-rewarding');
        resumeShell.style.setProperty('--nql-saved-progress', String(progress));
        const clearReward = () => {
          if (resumeShell.dataset.rewardToken !== rewardToken) return;
          resumeShell.classList.remove('is-rewarding');
          delete resumeShell.dataset.rewardToken;
        };
        pulse?.addEventListener('animationend', clearReward, { once: true });
        window.setTimeout(clearReward, 1200);
      };
      (window.requestAnimationFrame || window.setTimeout)(startReward);
    }

    // Presentation only. A missing resumable save is not proof of a new player.
    // Retain raw records (including tombstones/foreign owners) without reading,
    // migrating or claiming their contents, and wait for authentication startup.
    let _welcomeFirstAccessObserver = null;
    function _syncWelcomeFirstAccess() {
      const screen = document.getElementById('welcomeScreen');
      const actions = screen?.querySelector('.nql-atrium__primary-actions');
      if (!screen || !actions || screen.dataset.nqUi !== 'lumen') return;
      let fresh = false;
      try {
        const historyKeys = [SAVE_KEY, CANONICAL_SAVE_KEY, STATS_KEY, MASTERED_KEY,
          'nefroquest-pilot-v1', 'nefroquest-detailed-stats', 'nefroquest-all-answered-qids',
          'nefroquest-sr-data', 'nefroquest-achievements', 'nefroquest-badge-history',
          'nefroquest-journey-count', 'nefroquest-study-state', 'nefroquest-exam-state',
          'nq-acidbase-progress', 'nefroquest-minigame-best', 'nefroquest-ritual-done',
          'nefroquest-comp-stats', 'nefroquest-error-reasons', 'nefroquest-arqui-defeated',
          'nefroquest-hardcore-completed', 'nefroquest_total_accumulated_knowledge',
          'nq-unlocked-refs', 'unlockedArticles', 'nq_last_study'];
        const hasStoredSession = Array.from({length:localStorage.length}, (_, index) => localStorage.key(index))
          .some(key => /^sb-.*-auth-token(?:[.].*)?$/.test(key || ''));
        fresh = !authUser && !hasStoredSession && !document.documentElement.classList.contains('nq-auth-pending') &&
          !isCharacterPilot() && historyKeys.every(key => localStorage.getItem(key) === null);
      } catch (error) { /* An unreadable history cannot establish a first visit. */ }
      screen.dataset.firstAccess = String(fresh);
      let hint = screen.querySelector('.nql-atrium__first-step');
      if (fresh && !hint) {
        hint = document.createElement('p');
        hint.className = 'nql-atrium__first-step';
        hint.id = 'welcomeFirstStep';
        hint.textContent = 'Seu primeiro passo: escolha um guardião e o ritmo da jornada.';
        actions.insertAdjacentElement('afterend', hint);
      }
      if (hint) hint.hidden = !fresh;
      const start = actions.querySelector('[data-action="startNewFromWelcome"]');
      if (start) {
        const ids = new Set((start.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
        fresh ? ids.add('welcomeFirstStep') : ids.delete('welcomeFirstStep');
        ids.size ? start.setAttribute('aria-describedby', [...ids].join(' ')) : start.removeAttribute('aria-describedby');
      }
      if (!_welcomeFirstAccessObserver) {
        _welcomeFirstAccessObserver = new MutationObserver(_syncWelcomeFirstAccess);
        _welcomeFirstAccessObserver.observe(document.documentElement, {attributes:true, attributeFilter:['class']});
        _welcomeFirstAccessObserver.observe(screen, {attributes:true, attributeFilter:['class']});
      }
    }

    function refreshWelcomeSave() {
      _renderWelcomeStats();
      // The normal resume card always previews its own domain. This read must
      // not migrate, claim, or repair normal storage while a pilot is active.
      const save = isCharacterPilot() ? _previewNormalSave() : loadGame();
      window.refreshCharacterPilotUI?.();
      const savedInfoEl = document.getElementById('welcomeSavedInfo');
      const continueBtn = document.getElementById('welcomeContinueBtn');
      const resumeShell = document.querySelector('.nql-atrium__resume-shell');
      if (save && save.character && save.lives > 0 && !save.gameOver) {
        if (continueBtn) continueBtn.style.removeProperty('display');
        const charData = characters[save.character];
        if (resumeShell) resumeShell.dataset.character = charData ? save.character : 'nephros';
        const charName = charData ? charData.name : 'Desconhecido';
        const charTitle = charData ? charData.title : 'Jornada em curso';
        const savedProgress = projectSavedProgress(save);
        const level = Math.min(10, savedProgress.level);
        const xpToNext = savedProgress.xpToNext;
        const xp = savedProgress.applied;
        const score = Math.max(0, Math.floor(Number(save.score) || 0));
        const lives = savedProgress.lives;
        const correctTotal = Math.max(0, Math.floor(Number(save.correctTotal) || 0));
        const isMaxLevel = level >= 10;
        const xpLabel = isMaxLevel ? 'Domínio máximo alcançado' : `${xp}/${xpToNext} XP`;
        const progress = savedProgress.percent;
        const timeAgo = getTimeAgo(save.timestamp) || '';
        const difficultyLabels = { easy: 'Fácil', normal: 'Médio', hard: 'Difícil', hardcore: 'Hardcore' };
        const difficulty = difficultyLabels[save.difficulty] || difficultyLabels.normal;

        document.getElementById('wsSavedChar').textContent = charName;
        document.getElementById('wsSavedCharacterTitle').textContent = charTitle;
        document.getElementById('wsSavedDifficulty').textContent = difficulty;
        document.getElementById('wsSavedLevel').textContent = String(level).padStart(2, '0');
        document.getElementById('wsSavedLives').textContent = String(lives);
        document.getElementById('wsSavedLivesLabel').textContent = lives === 1 ? 'vida' : 'vidas';
        document.getElementById('wsSavedScore').textContent = score.toLocaleString('pt-BR');
        document.getElementById('wsSavedTime').textContent = timeAgo ? `Última atualização ${timeAgo}` : '';
        document.getElementById('wsSavedNextLevel').textContent = isMaxLevel ? 'Domínio máximo' : `Nível ${level + 1}`;
        document.getElementById('wsSavedXpText').textContent = xpLabel;
        const missingXp = savedProgress.missingXp;
        const missingCorrect = savedProgress.missingCorrect;
        document.getElementById('wsSavedMilestone').textContent = isMaxLevel
          ? `${Math.min(100, correctTotal)} de 100 acertos na jornada`
          : savedProgress.levelsGained > 0 ? `Evolução conquistada: nível ${level}. Retome a jornada.`
          : missingXp > 0 && missingCorrect > 0
            ? `Faltam ${missingXp} XP e ${missingCorrect} ${missingCorrect === 1 ? 'acerto' : 'acertos'}`
            : missingCorrect > 0
              ? `${missingCorrect} ${missingCorrect === 1 ? 'acerto para evoluir' : 'acertos para evoluir'}`
              : missingXp > 0 ? `Acertos completos · faltam ${missingXp} XP` : 'Requisitos completos · retome a jornada';
        const marker = document.getElementById('wsSavedXpMarker');
        if (marker) marker.setAttribute('cx', String(8 + 5.84 * progress));

        const progressEl = document.getElementById('wsSavedProgress');
        if (progressEl) {
          progressEl.setAttribute('aria-valuenow', String(progress));
          progressEl.setAttribute('aria-valuetext', isMaxLevel
            ? xpLabel
            : `${progress}% da evolução para o nível ${level + 1}. ${xpLabel}.`);
        }
        _syncWelcomeProgress(resumeShell, progress);

        if (charData) {
          const ext = 'webp';
          const lvNum = level;
          document.getElementById('wsSavedAvatar').src = `assets/classes-cinema/${charData.folder}/nivel_${String(lvNum).padStart(2,'0')}.${ext}?v=15.85`;
          document.getElementById('wsSavedAvatar').alt = charName;
        }
        if (savedInfoEl) {
          savedInfoEl.style.display = 'block';
          savedInfoEl.style.opacity = '1';
        }
      } else {
        if (savedInfoEl) savedInfoEl.style.display = 'none';
        if (continueBtn) continueBtn.style.display = 'none';
        if (resumeShell) {
          resumeShell.style.setProperty('--nql-saved-progress', '0');
          resumeShell.classList.remove('is-rewarding');
          resumeShell.removeAttribute('data-character');
          delete resumeShell.dataset.savedProgress;
          delete resumeShell.dataset.rewardToken;
        }
      }
      _syncWelcomeFirstAccess();
      _renderLegacyTabRecovery();
      // A nuvem pode restaurar a jornada depois de o seletor de dificuldade abrir.
      document.getElementById('diffSelectorOverlay')?.dispatchEvent(new Event('nq:welcome-save'));
    }

    
    function dismissWelcome() {
      _track('game_started', { difficulty: state.difficulty || 'normal', character: state.selectedCharacter });
      const ws = document.getElementById('welcomeScreen');
      const mainApp = document.getElementById('mainApp');
      // Complete the route now; a delayed reveal can replace a mode opened next.
      ws.style.opacity = '';
      ws.style.transition = '';
      ws.classList.add('hidden');
      mainApp.inert = false;
      mainApp.classList.remove('hidden');
      document.getElementById('actionDock').classList.remove('hidden');
      if (!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
        mainApp.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
      }
      // Para welcome music imediatamente (cancela qualquer play() pendente via _wmStopRequested)
      // e inicia bg music no contexto de gesto do usuário (sem delay de callback)
      stopWelcomeMusic(false);
      if (musicEnabled && !musicStarted) startBgMusic();
    }
    
    let _continueGamePending = false;
    let _continueGameCleanup = null;
    async function continueGame(pilotResume = false) {
      // Uma leitura iniciada no login ou ao voltar à aba pode trocar o save.
      // Aguardar antes de capturar a jornada que o botão vai retomar.
      if (pilotResume !== true && _cloudReadFlight && _cloudBindingCurrent(_cloudReadFlight.binding)) {
        const owner = authUser.id, epoch = _authSessionEpoch;
        const read = _cloudReadFlight.promise;
        let timer;
        try {
          await Promise.race([read, new Promise(resolve => {timer=setTimeout(resolve,4000);})]);
        } finally { clearTimeout(timer); }
        if (owner !== authUser?.id || epoch !== _authSessionEpoch || window._authLogoutPending ||
            document.getElementById('cloudProgressConflict') || document.getElementById('welcomeScreen')?.classList.contains('hidden')) return false;
      }
      if (_continueGamePending) return false;
      if (pilotResume !== true && isCharacterPilot() && !leavePilotGame()) return false;

      const continueBtn = document.getElementById('welcomeContinueBtn');
      const titleEl = continueBtn?.querySelector('strong');
      const detailEl = continueBtn?.querySelector('small');
      const originalTitle = titleEl?.textContent || 'Retomar jornada';
      const originalDetail = detailEl?.textContent || 'Continuar sua jornada salva';
      let didResume = false;
      let restoreButtonFocus = false;
      _continueGamePending = true;
      const resumeEpoch = _progressEpoch;
      const resumeBinding = _captureJourneyBinding();
      if (continueBtn) {
        continueBtn.disabled = true;
        continueBtn.setAttribute('aria-busy', 'true');
        continueBtn.classList.add('is-busy');
      }
      if (titleEl) titleEl.textContent = 'Carregando jornada…';
      if (detailEl) detailEl.textContent = 'Preparando questões e progresso';

      const announceError = message => {
        if (!_matchesJourneyBinding(resumeBinding)) return;
        restoreButtonFocus = true;
        _toast(message, 'error', 5000);
        const toast = document.querySelector('.nq-toast');
        if (toast) {
          toast.setAttribute('role', 'alert');
          toast.setAttribute('aria-live', 'assertive');
          toast.setAttribute('aria-atomic', 'true');
        }
        const atriumStatus = document.getElementById('atriumRouteStatus');
        if (atriumStatus) atriumStatus.textContent = message;
      };
      const clearPendingState = (stopping = false) => {
        if (_continueGameCleanup !== clearPendingState ||
            (!stopping && !_matchesJourneyBinding(resumeBinding))) return;
        _continueGameCleanup = null;
        _continueGamePending = false;
        if (continueBtn) {
          continueBtn.disabled = false;
          continueBtn.removeAttribute('aria-busy');
          continueBtn.classList.remove('is-busy');
        }
        if (titleEl) titleEl.textContent = originalTitle;
        if (detailEl) detailEl.textContent = originalDetail;
        if (!stopping && restoreButtonFocus && continueBtn?.isConnected) {
          window.requestAnimationFrame(() => {
            if (!_matchesJourneyBinding(resumeBinding) || _continueGameCleanup || _continueGamePending) return;
            continueBtn.focus({ preventScroll: true });
          });
        }
      };
      _continueGameCleanup = clearPendingState;

      try {
        // Revalida premium do servidor a cada sessão — impede bypass via localStorage
        _loadPremiumFromDB().catch(() => {});

        if (window.NQ_DURABLE_PROGRESS === true && pilotResume !== true && !await _ensureNormalAuthority()) return;
        const save = loadGame();
        if (!save) {
          if (document.getElementById('nqSaveRecovery')) return;
          startNewFromWelcome();
          return;
        }

        const needsQuestions = !questionBank;
        if (needsQuestions) _toast('Carregando questões…', 'info', 30000);
        try {
          await _loadTopics();
          if (needsQuestions) document.querySelector('.nq-toast')?.remove();
        } catch (error) {
          console.error('continueGame: falha ao carregar questões', error);
          announceError('Não foi possível carregar as questões. Tente novamente.');
          return;
        }

        if (resumeEpoch !== _progressEpoch || (pilotResume === true && !window.NQPilot?.writable)) {
          announceError('A jornada mudou durante a retomada. Selecione novamente a versão salva.');
          return;
        }

        if (!restoreGame(save)) {
          announceError('Não foi possível restaurar esta jornada. Comece uma nova jornada.');
          return;
        }

        window.refreshCharacterPilotUI?.();
        dismissWelcome();
        didResume = true;
        ui.journal.innerHTML = '';
        log(`🔄 Jornada restaurada! ${characters[state.character]?.name || 'Personagem'}, Nível ${state.level}.`);
        renderHUD();
        updateBadges();
        renderQuestion();
        // Se retomou no Confronto Final, ativa o modo boss imediatamente
        updateBossUI();
        applyBossOptionBadges();
        playSound('click');
        if (state.forjaPending) {
          showForjaModal();
          _forjaFocarResultado();
        } else {
          document.getElementById('mainApp').focus({ preventScroll: true });
        }
        _flushChestRewards(); // Fresh documents must attach the durable reward scheduler.
        if (state.gameCompleted && state.correctTotal>=100 &&
            _durableChestStore()?.chestReceipts?.().some(receipt=>receipt.phase!=='consumed')) _requestVictoryResults();
      } catch (error) {
        console.error('continueGame: falha inesperada', error);
        announceError('Não foi possível retomar a jornada. Tente novamente.');
      } finally {
        if (didResume) window.setTimeout(() => clearPendingState(), 520);
        else clearPendingState();
      }
    }
    
    function startNewFromWelcome() {
      playSound('click');
      // Mostra seletor de dificuldade sem fechar a welcome ainda
      // O confirm button do overlay faz dismissWelcome + deleteSave
      showNewGameConfirm(true /* fromWelcome */);
    }
    
    function showLeaderboardFromWelcome() {
      playSound('click');
      renderBoard().catch(() => {});
      ui.boardModal.classList.remove('hidden');
    }

    // Data loaded from data/refs.js

    // Artigos de nefrologia para os baús
    // Data loaded from data/articles.js
    
    // Estado dos baús desbloqueados
    let unlockedArticles = (() => { try { return JSON.parse(nqProgressStorage().getItem('unlockedArticles') || '[]'); } catch(e) { return []; } })();

    // Data loaded from data/topics.js
    const items = {
      helmet:[
        {n:"Touca Plissada",rar:"common",atk:0,def:1,kno:1,luck:0},
        {n:"Máscara Tripla",rar:"common",atk:0,def:2,kno:0,luck:1},
        {n:"Viseira Facial",rar:"common",atk:0,def:1,kno:0,luck:1},
        {n:"Gorro de CTI",rar:"rare",atk:0,def:3,kno:1,luck:1},
        {n:"Máscara N95",rar:"epic",atk:0,def:5,kno:2,luck:1},
        {n:"Elmo do Filtrador Supremo",rar:"legendary",atk:5,def:5,kno:10,luck:3}
      ],
      glove:[
        {n:"Luvas de Látex Reforçadas",rar:"common",atk:1,def:2,kno:0,luck:0},
        {n:"Luvas Nitrílicas",rar:"common",atk:0,def:1,kno:0,luck:1},
        {n:"Luva Estéril de Cirurgia",rar:"rare",atk:2,def:2,kno:1,luck:1},
        {n:"Manopla de Diálise",rar:"epic",atk:3,def:4,kno:2,luck:1},
        {n:"Manoplas da Homeostase",rar:"legendary",atk:5,def:5,kno:4,luck:3}
      ],
      armor:[
        {n:"Jaleco de Plantão",rar:"common",atk:0,def:2,kno:1,luck:0},
        {n:"Avental Protetor",rar:"common",atk:0,def:1,kno:1,luck:1},
        {n:"Manto Renocortical",rar:"rare",atk:1,def:4,kno:2,luck:1},
        {n:"Égide Dialítica",rar:"epic",atk:2,def:7,kno:3,luck:1},
        {n:"Armadura Primeva",rar:"legendary",atk:3,def:11,kno:4,luck:2},
        {n:"Armadura da Homeostase Perfeita",rar:"legendary",atk:4,def:12,kno:5,luck:3}
      ],
      weapon:[
        {n:"Bisturi de Plantão",rar:"common",atk:1,def:0,kno:1,luck:0},
        {n:"Lâmina da Alça",rar:"common",atk:2,def:0,kno:1,luck:0},
        {n:"Estilete Tubular",rar:"common",atk:2,def:1,kno:0,luck:0},
        {n:"Lança Glomerular",rar:"rare",atk:4,def:1,kno:2,luck:1},
        {n:"Espada Nefroprotetora",rar:"epic",atk:7,def:2,kno:3,luck:2},
        {n:"Excalibur do Néfron",rar:"legendary",atk:11,def:3,kno:4,luck:3},
        {n:"Cetro do Néfron Eterno",rar:"legendary",atk:12,def:2,kno:5,luck:4}
      ],
      relic:[
        {n:"Anel Albuminúrico",rar:"common",atk:0,def:0,kno:2,luck:1},
        {n:"Estetoscópio Básico",rar:"common",atk:0,def:1,kno:2,luck:0},
        {n:"Prancheta Clínica",rar:"common",atk:1,def:0,kno:2,luck:0},
        {n:"Termômetro Digital",rar:"common",atk:0,def:0,kno:1,luck:2},
        {n:"Sigilo KDIGO",rar:"rare",atk:1,def:1,kno:4,luck:1},
        {n:"Orbe da Cistatina",rar:"epic",atk:2,def:2,kno:6,luck:2},
        {n:"Relíquia do Título",rar:"legendary",atk:3,def:3,kno:8,luck:4},
        {n:"Amuleto do Rim Imortal",rar:"legendary",atk:4,def:4,kno:9,luck:5},
        {n:"Ressurreição Plena",rar:"mythic",atk:3,def:3,kno:7,luck:4}
      ],
      boot:[
        {n:"Propés Descartáveis",rar:"common",atk:0,def:1,kno:0,luck:1},
        {n:"Galocha de CTI",rar:"common",atk:0,def:2,kno:0,luck:0},
        {n:"Tamanco Hospitalar",rar:"rare",atk:0,def:3,kno:0,luck:2},
        {n:"Botas da Pressão Controlada",rar:"epic",atk:1,def:6,kno:2,luck:2},
        {n:"Botas do Caminho Saudável",rar:"legendary",atk:2,def:9,kno:3,luck:4}
      ]
    };

    const rarityWeight=["common","common","common","rare","rare","epic","legendary"];
    const rarityPower={common:1,rare:2,epic:3,legendary:4};

    function buildDeck() {
      const deck=[];
      for(let i=0;i<topics.length;i++){
        const t=topics[i];
        const sourceIndex=window.NQQuestionSourcePositions ? window.NQQuestionSourcePositions.position(t.qid,i) : i;
        const d=t.diff==='hard'?Math.min(12,8+Math.floor(sourceIndex/30)):Math.min(12,4+Math.floor(sourceIndex/25));
        // Usar campos completos: opts, ans, exp (não abreviados)
        const opts = (t.opts || t.o || []).slice();
        const ans  = (t.ans !== undefined) ? t.ans : (t.a !== undefined ? t.a : 0);
        const exp  = t.exp || t.e || '';
        // The bank stays authored; each eligible current presentation owns its option mapping.
        deck.push({id:t.qid||(String(i+1)),d,_d:t.diff||t.d||'medium',q:t.q,o:opts,a:ans,e:exp,r:t.refs||t.r||[],c:t.cat||t.c||'geral'});
      }
      return deck;
    }

    let questionBank = null;
    let _questionStartTime = 0;


    // ── Lazy loading do topics.js (1.4 MB) ─────────────────────────────────
    let _topicsPromise = null;
    // O Portal abre sem o arquivo de revisões. O jogo e a validação de
    // jornadas compartilham uma única leitura, com nova tentativa após falha.
    let _historyPromise = null;
    function _loadQuestionHistory() {
      if (!_requiresQuestionRevisionCatalog() || Array.isArray(window.NQQuestionRevisionHistory)) return Promise.resolve();
      if (_historyPromise) return _historyPromise;
      const script = document.createElement('script');
      script.src = 'data/question-revision-history.js?release=18.82';
      _historyPromise = new Promise((resolve, reject) => {
        const fail = () => {
          script.remove();
          reject(new Error('Histórico de questões indisponível. Tente novamente.'));
        };
        script.onload = () => Array.isArray(window.NQQuestionRevisionHistory) ? resolve() : fail();
        script.onerror = fail;
        document.head.appendChild(script);
      }).finally(() => { _historyPromise = null; });
      return _historyPromise;
    }
    let _questionRevisionCatalogPromise = null;
    function _initializeQuestionRevisionCatalog() {
      if (window.questionRevisionCatalog) return;
      if (!_requiresQuestionRevisionCatalog()) return;
      if (_questionRevisionCatalogPromise) return _questionRevisionCatalogPromise;
      if (!window.NQQuestionRevisions || !window.NQQuestionRevisionManifest || !window.NQQuestionRevisionHistory) {
        throw new Error('Published question revision files unavailable.');
      }
      window.nqMarkOnce?.('catalog-start');
      const revisions = window.NQQuestionRevisions;
      const options = {
        manifest:window.NQQuestionRevisionManifest, history:window.NQQuestionRevisionHistory,
        authors:topics, references:refsDB, sources:{main:questionBank, exam:questionBank,
          study:topics.map(_studyCanonical), offline:topics.map(q =>
            ({id:q.qid,q:q.q,o:[...q.opts],a:q.ans,e:q.exp || q.e || ''}))}};
      // All callers share the same complete validation. Yielding during its
      // construction must never expose a partial catalog to play or resume.
      const pending = Promise.resolve().then(() =>
        typeof revisions.createCatalogAsync === 'function'
          ? revisions.createCatalogAsync(options) : revisions.createCatalog(options)
      ).then(catalog => {
        // O catálogo já validou o histórico completo. Compartilhe-o também com
        // a importação da nuvem, inclusive se o login usou o verificador inicial.
        _publishedQuestionVerifier = catalog;
        window.questionRevisionCatalog = catalog;
        window.nqMarkOnce?.('catalog-ready');
      }).finally(() => {
        if (_questionRevisionCatalogPromise === pending) _questionRevisionCatalogPromise = null;
      });
      _questionRevisionCatalogPromise = pending;
      return pending;
    }
    function _loadTopics(options) {
      // Todos os caminhos de jogo aguardam a validação integral das questões.
      return Promise.all([_loadTopicIndex(), _loadQuestionHistory()]).then(_initializeQuestionRevisionCatalog);
    }
    function _loadTopicIndex({ indexOnly = false } = {}) {
      // Só estudo pode exibir o painel sem referências. A primeira questão
      // ainda aguarda refsDB via _loadTopics, mesmo com o índice em memória.
      const referencesReady = indexOnly ? Promise.resolve() : carregarDadosGrimorio({refsOnly:true});
      if (questionBank) return referencesReady;
      if (!_topicsPromise) _topicsPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        // The older worker canonicalizes only ?v=; ?release= also bypasses its
        // unversioned data cache during the first visit after an update.
        s.src = 'data/topics.js?release=18.82';
        s.onload  = () => {
          questionBank = buildDeck();
          // E1/IRT: expõe o banco para o calculateUserTheta (utils.js está fora
          // desta IIFE e só alcança o banco via window). Sem isto, o refinamento
          // SGD do motor adaptativo nunca executa em produção.
          window.questionBank = questionBank;
          HISTORY_SIZE = Math.max(30, Math.floor(questionBank.length * 0.20));
          syncMasteredToDetailedStats();
          if (typeof nqBuildCompIndex === 'function') nqBuildCompIndex();
          resolve();
        };
        // Sem zerar a promessa, uma falha de rede ficava guardada e toda nova
        // tentativa falhava de novo sem nem pedir o arquivo.
        s.onerror = () => { _topicsPromise = null; s.remove(); reject(new Error('Falha ao carregar questões')); };
        document.head.appendChild(s);
      });
      // Uma falha nas referências não descarta o download de questões em andamento.
      return Promise.all([_topicsPromise, referencesReady]);
    }
    window._loadTopicIndex = _loadTopicIndex;
    window._loadTopics = _loadTopics;
    // Aquece a jornada quando há intenção de jogar; acesso e navegação não
    // precisam construir o banco e seu catálogo de revisões no thread principal.
    function warmQuestionsForPlay(event) {
      const trigger = event.target instanceof Element ? event.target.closest('[data-action]') : null;
      if (!trigger || !['playAsGuest', 'continueGame', 'startNewFromWelcome', 'startCharacterPreview'].includes(trigger.dataset.action)) return;
      document.removeEventListener('pointerdown', warmQuestionsForPlay);
      _loadTopics().catch(() => {});
    }
    document.addEventListener('pointerdown', warmQuestionsForPlay, { passive: true });
    // ────────────────────────────────────────────────────────────────────────

    // Definições de Personagens
    const characters = {
      nephros: {
        id: 'nephros',
        name: 'Dr. Nephros',
        title: 'Guardião dos Néfrons',
        folder: 'clerigo_renal',
        bonusAtk: 0, bonusDef: 0, bonusKno: 2, bonusLuck: 0
      },
      aquaria: {
        id: 'aquaria',
        name: 'Dra. Aquaria',
        title: 'Mestra das Águas',
        folder: 'maga_metabolica',
        bonusAtk: 0, bonusDef: 2, bonusKno: 0, bonusLuck: 0
      },
      glomerulus: {
        id: 'glomerulus',
        name: 'Dr. Glomerulus',
        title: 'Lâmina dos Glomérulos',
        folder: 'guerreiro_glomerular',
        bonusAtk: 2, bonusDef: 0, bonusKno: 1, bonusLuck: 0
      }
    };

    // ============ STATE — Schema centralizado ============
    // Ao adicionar campos: 1) adicione aqui  2) incremente SAVE_SCHEMA_VERSION
    //                      3) adicione migração em _migrateSave()
    //
    // Campo              Tipo          Descrição
    // ─────────────────────────────────────────────────────
    // level              number        Nível atual do jogador (1–∞)
    // xp                 number        XP acumulado no nível atual
    // xpToNext           number        XP necessário para o próximo nível
    // score              number        Pontuação total da sessão
    // lives              number        Vidas restantes
    // maxLives           number        Vidas máximas (ajustado por dificuldade)
    // streak             number        Sequência atual de acertos
    // gold               number        Ouro acumulado
    // difficulty         string        'easy'|'normal'|'hard'|'hardcore'
    // legendaryAbilityUsed object      Habilidades lendárias usadas (por equipamento)
    // current            object|null   Questão atual renderizada
    // answered           boolean       Se a questão atual já foi respondida
    // queue              array         Fila de questões embaralhadas
    // idx                number        Índice na fila
    // bonusUses          number        Usos de pergunta bônus restantes
    // correctTotal       number        Total de acertos corretos acumulados
    // narrativeShown     number        Último checkpoint narrativo exibido
    // bossIntroShown     boolean       Se o popup de intro do boss já foi exibido
    // gameOver           boolean       Se o jogo terminou (sem vidas)
    // bossLog            array         Log de eventos da batalha final
    // gameStarted        boolean       Se o jogo foi iniciado
    // chestsOpened       number        Total de baús abertos na sessão
    // character          string|null   ID do personagem selecionado
    // equipment          object        Seis espaços de equipamento com atributos
    // forjaPending       object|null   Sorteio pago, recuperável até equipar ou vender
    // selectedCharacter  string|null   Alias de character (usado em alguns fluxos)
    // hp/maxHp           number        HP do boss (usado em boss mode)
    // ─────────────────────────────────────────────────────
    // A2: Reactive state store — Proxy auto-invalidates stats cache and
    // debounces saveGame() 500 ms after the last mutation, so rapid bursts
    // (Object.assign, level-up sequences) collapse into a single write.
    let _autoSaveTimer = null;
    function _runProxyAutosave() {
      _autoSaveTimer = null;
      saveGame();
    }
    let _progressSandboxMode = null;
    const _stateData = {
      level:1,xp:0,xpToNext:200,score:0,lives:3,maxLives:3,streak:0,gold:0,difficulty:"normal",legendaryAbilityUsed:{},
      current:null,answered:false,queue:[],idx:0,bonusUses:0,
      correctTotal:0, narrativeShown:0, bossIntroShown:false, battleFinalShown:false, gameOver:false, bossLog:[],
      gameStarted: false, chestsOpened:0, obtainedItems:[], allItemsCollectedNotified:false, forjaPending:null,
      chestCorrectCount:0,
      chestTarget: Math.floor(Math.random() * 3) + 5,
      character: null,
      journeyDomain:'normal', classBenefits:null, questionOrigin:'campaign',
      guestJourneyAnswers:0, journeyAnswerOrdinal:0, pilotLastAnswer:null, characterLastAnswer:null, questionAnswer:null, pilotJourneyAccounted:false,
      equipment:{
        helmet:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0},
        glove:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0},
        armor:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0},
        weapon:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0},
        relic:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0},
        boot:{n:"Vazio",rar:"common",atk:0,def:0,kno:0,luck:0}
      }
    };
    /* Uma jornada só pode ser contabilizada uma vez. Ver finishGame().
     *
     * A trava mora aqui, e não em cada função que inicia jornada, porque são
     * quatro caminhos hoje (restaurar, continuar, reiniciar e as duas entradas
     * do Confronto Final) e nada impede um quinto amanhã. Toda escrita de
     * estado atravessa este Proxy, então marcar a jornada como em andamento no
     * próprio `gameStarted = true` cobre qualquer caminho, inclusive os que
     * ainda não existem. */
    let _jornadaJaContabilizada = false;

    const state = new Proxy(_stateData, {
      set(target, key, value) {
        if (key === 'gameStarted' && value === true) _jornadaJaContabilizada = false;
        target[key] = value;
        _invalidateStatsCache();
        // A inicialização do Átrio não pode agendar uma gravação na jornada que for retomada depois.
        if (target.gameStarted && !_progressSandboxMode && !_normalJourneyStaging && !_pilotAnswerTransaction?.normal) {
          clearTimeout(_autoSaveTimer);
          _autoSaveTimer = setTimeout(_runProxyAutosave, 500);
        }
        return true;
      }
    });

    function isProgressSandbox() {
      return _progressSandboxMode !== null;
    }

    /**
     * Isola demonstrações administrativas do progresso real.
     *
     * Antes de ativar o sandbox, consolida qualquer mutação legítima ainda
     * pendente. Depois disso o Proxy continua movendo a UI em memória, mas
     * save, perfil pedagógico, conquistas e sincronização ficam suspensos.
     */
    function beginProgressSandbox(mode) {
      if (_progressSandboxMode) return;

      clearTimeout(_autoSaveTimer);
      _autoSaveTimer = null;
      if (_saveTimer) {
        clearTimeout(_saveTimer);
        _saveTimer = null;
      }
      if (state.gameStarted && !state.gameOver) _doSaveGame();

      _progressSandboxMode = mode || 'preview';
      document.body.dataset.progressSandbox = _progressSandboxMode;
      document.getElementById('progressSandboxBanner')?.remove();

      if (mode === 'guest') return; // O guia tem controles de saída próprios.
      const banner = document.createElement('div');
      banner.id = 'progressSandboxBanner';
      banner.className = 'progress-sandbox-banner';
      banner.setAttribute('role', 'status');
      banner.setAttribute('aria-label', 'Modo de demonstração');
      banner.innerHTML =
        '<span><strong>Demonstração</strong> · seu progresso real está protegido</span>' +
        '<button type="button" data-action="exitProgressSandbox">Sair da demonstração</button>';
      document.body.appendChild(banner);
    }

    function exitProgressSandbox() {
      if (!isProgressSandbox()) return;
      const cleanUrl = new URL(window.location.href);
      cleanUrl.searchParams.delete('boss');
      cleanUrl.searchParams.delete('dev');
      window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
      window.location.reload();
    }

    window.isProgressSandbox = isProgressSandbox;
    window.beginProgressSandbox = beginProgressSandbox;
    window.exitProgressSandbox = exitProgressSandbox;
    // Exposto SÓ fora de produção (testes E2E rodam em localhost). Em produção,
    // expor o Proxy permitiria trapaça via DevTools (ex.: state.lives = 999,
    // state.correctTotal = 100) com persistência via saveGame. (Achado Greptile, PR #530.)
    if (location.hostname !== 'nefroquest.com' && location.hostname !== 'www.nefroquest.com') {
      window.state = state;
    }

    const $=id=>document.getElementById(id);
    // Escapa caracteres HTML para evitar XSS em innerHTML com dados dinâmicos

    // ── Study-mode helpers ──────────────────── js/study-mode.js ──

    const ui={
      heroImg:$("heroImg"),heroArchetype:$("heroArchetype"),heroClass:$("heroClass"),heroTitle:$("heroTitle"),xpFill:$("xpFill"),xpTxt:$("xpTxt"),
      storyTitle:$("storyTitle"),storyGoal:$("storyGoal"),
      level:$("level"),score:$("score"),lives:$("lives"),gold:$("gold"),streak:$("streak"),
      equipList:$("equipList"),journal:$("journal"),question:$("question"),options:$("options"),feedback:$("feedback"),refs:$("refs"),
      oraculoBtn:$("oraculoBtn"),nextBtn:$("nextBtn"),newBtn:$("newBtn"),forgeBtn:$("forgeBtn"),bonusBtn:$("bonusBtn"),boardBtn:$("boardBtn"),
      boardModal:$("boardModal"),boardBody:$("boardBody"),closeBoard:$("closeBoard"),
      dockForgeBtn:$("forgeBtn"),dockChestBtn:$("chestBtn"),dockLegBtn:$("legendaryForgeBtn"),dockChestCost:$("chestCostBadge"),actionDock:$("actionDock"),
      dockNextBtn:$("dockNextBtn")
    };

    // Feedback só entre dois estados da mesma jornada. Restaurar/iniciar ou
    // trocar de personagem estabelece uma nova base, sem simular recompensas.
    let _guardianHudSnapshot = null;
    let _guardianEquipSnapshot = null;
    const _guardianEffects = new Map();
    const _guardianReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function cancelGuardianEffects() {
      for (const effect of [..._guardianEffects.values()]) effect.cancel();
    }

    function resetGuardianFeedback() {
      _guardianHudSnapshot = null;
      _guardianEquipSnapshot = null;
      cancelGuardianEffects();
    }

    function guardianMotionVisible() {
      if (_guardianReducedMotion.matches || !state.gameStarted
        || document.hidden || document.body.matches('.boss-battle-mode, .arqui-nefromante-final')
        || (typeof isBossBattle === 'function' && isBossBattle())) return false;
      const shell = ui.heroImg?.closest('#mainApp[data-nq-ui="lumen"] .nql-loadout-shell');
      if (!shell || !shell.getClientRects().length) return false;
      if (shell.checkVisibility && !shell.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
      const rect = shell.getBoundingClientRect();
      return rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
    }

    function guardianContext() {
      return { character: state.character, equipment: state.equipment,
        level: state.level, correct: state.correctTotal, visible: guardianMotionVisible() };
    }

    function sameGuardianJourney(previous, current) {
      return previous && previous.character === current.character
        && previous.equipment === current.equipment
        && current.level >= previous.level && current.correct >= previous.correct;
    }

    function animateGuardian(element, name, frames, duration = 850, cleanup = () => {}) {
      const id = 'nq-guardian-' + name;
      _guardianEffects.get(id)?.cancel();
      if (!element?.isConnected || !element.animate || !guardianMotionVisible()) { cleanup(); return; }
      const animation = element.animate(frames, { id, duration, easing: 'cubic-bezier(.2,.65,.3,1)' });
      const finish = () => {
        if (_guardianEffects.get(id)?.animation === animation) _guardianEffects.delete(id);
        cleanup();
      };
      _guardianEffects.set(id, { element, animation, cancel() { animation.cancel(); finish(); } });
      animation.finished.then(finish, finish);
    }

    function renderGuardianProgressFeedback() {
      const current = { ...guardianContext(), xp: state.xp, limit: state.xpToNext };
      const previous = _guardianHudSnapshot;
      _guardianHudSnapshot = current;
      if (!sameGuardianJourney(previous, current)) { cancelGuardianEffects(); return; }
      if (!current.visible) { cancelGuardianEffects(); return; }
      if (current.level !== previous.level || current.xp !== previous.xp || current.correct !== previous.correct) {
        for (const name of ['xp-fill', 'xp-gain', 'xp-hint', 'evolution-portrait', 'evolution-title']) {
          _guardianEffects.get('nq-guardian-' + name)?.cancel();
        }
      }
      if (current.level > previous.level) {
        animateGuardian(ui.heroImg, 'evolution-portrait', [
          { opacity: .65, filter: 'brightness(1.18)' }, { opacity: 1, filter: 'brightness(1)' }
        ], 1100);
        animateGuardian(ui.heroClass, 'evolution-title', [
          { opacity: .45, transform: 'translateY(3px)' }, { opacity: 1, transform: 'translateY(0)' }
        ], 800);
        return;
      }
      const before = window.NQProgression.view({ level: previous.level, xp: previous.xp, xpToNext: previous.limit, correctTotal: previous.correct }).fraction * 100;
      const after = window.NQProgression.view({ level: current.level, xp: current.xp, xpToNext: current.limit, correctTotal: current.correct }).fraction * 100;
      if (current.limit === previous.limit && after > before) {
        animateGuardian(ui.xpFill, 'xp-fill', [{ width: before + '%' }, { width: after + '%' }], 650);
        const gain = document.createElement('span');
        gain.className = 'nql-xp-gain';
        gain.setAttribute('aria-hidden', 'true');
        gain.style.cssText = 'position:absolute;inset-block:0;pointer-events:none;transform-origin:left;background:#fff0b8;';
        gain.style.left = before + '%';
        gain.style.width = (after - before) + '%';
        ui.xpFill.parentElement.appendChild(gain);
        animateGuardian(gain, 'xp-gain', [
          { transform: 'scaleX(0)', opacity: .9 },
          { transform: 'scaleX(1)', opacity: .85, offset: .6 },
          { transform: 'scaleX(1)', opacity: 0 }
        ], 1100, () => gain.remove());
      } else if (before >= 100 && after >= 100 && current.correct > previous.correct
        && $('guardianXpHint')?.textContent) {
        const hint = $('guardianXpHint');
        animateGuardian(hint, 'xp-hint', [
          { color: '#f2d78f' }, { color: getComputedStyle(hint).color }
        ], 1000);
      }
    }

    function renderGuardianEquipmentFeedback(stats) {
      // A Forja pode renderizar duas vezes na mesma ação. Transferir o efeito
      // ao nó novo preserva o tempo já percorrido, sem repetir a recompensa.
      for (const effect of [..._guardianEffects.values()]) {
        if (effect.element.isConnected) continue;
        const id = effect.animation.id;
        let target = null;
        if (id.startsWith('nq-guardian-equip-')) {
          target = ui.equipList.querySelector('[data-slot="' + id.slice('nq-guardian-equip-'.length) + '"]');
        } else if (id.startsWith('nq-guardian-stat-')) {
          target = ui.equipList.querySelector('[data-stat="' + id.slice('nq-guardian-stat-'.length) + '"] .nql-stat-value');
        }
        if (target && effect.animation.effect) {
          effect.animation.effect.target = target;
          effect.element = target;
        } else {
          effect.cancel();
        }
      }
      const slots = ['helmet', 'glove', 'armor', 'weapon', 'relic', 'boot'];
      const current = { ...guardianContext(), stats: { ...stats },
        slots: Object.fromEntries(slots.map(slot => [slot, JSON.stringify(state.equipment[slot])])) };
      const previous = _guardianEquipSnapshot;
      _guardianEquipSnapshot = current;
      if (!sameGuardianJourney(previous, current)) { cancelGuardianEffects(); return; }
      if (!current.visible) return;
      const changed = slots.filter(slot => current.slots[slot] !== previous.slots[slot]);
      if (!changed.length) return;
      for (const slot of changed) {
        animateGuardian(ui.equipList.querySelector('[data-slot="' + slot + '"]'), 'equip-' + slot, [
          { outline: '1px solid rgba(226,193,111,.7)', outlineOffset: '2px' },
          { outline: '1px solid rgba(226,193,111,0)', outlineOffset: '2px' }
        ]);
      }
      for (const stat of ['atk', 'def', 'kno', 'luck']) {
        if (current.stats[stat] === previous.stats[stat]) continue;
        const value = ui.equipList.querySelector('[data-stat="' + stat + '"] .nql-stat-value');
        if (value) animateGuardian(value, 'stat-' + stat, [
          { color: '#f2d78f' }, { color: getComputedStyle(value).color }
        ], 1000);
      }
    }

    _guardianReducedMotion.addEventListener('change', () => {
      if (_guardianReducedMotion.matches) cancelGuardianEffects();
    });


    // === SUPABASE LEADERBOARD ===

    // ── Leaderboard ──────────────────────────── js/leaderboard.js ──
    const best = () => { const s = getGameStats(); return s.bestScore || 0; };

    function log(m) {
  const p = document.createElement('p');
  const texto = String(m ?? '');
  let inicio = 0;
  for (const trecho of texto.matchAll(/\*\*([^*]+)\*\*/g)) {
    p.appendChild(document.createTextNode(texto.slice(inicio, trecho.index)));
    const forte = document.createElement('strong');
    forte.textContent = trecho[1];
    p.appendChild(forte);
    inicio = trecho.index + trecho[0].length;
  }
  p.appendChild(document.createTextNode(texto.slice(inicio)));
  ui.journal.prepend(p);
  while (ui.journal.children.length > 4) ui.journal.lastChild.remove();
}
    function total(){
      // Durante stun do boss, equipamentos ficam paralisados — apenas bônus do personagem contam
      const base = state.bossStunActive
        ? {atk:0, def:0, kno:0, luck:0}
        : Object.values(state.equipment).reduce((a,i)=>(a.atk+=i.atk,a.def+=i.def,a.kno+=i.kno,a.luck+=i.luck,a),{atk:0,def:0,kno:0,luck:0});
      if(state.character && characters[state.character]){
        const c=characters[state.character];
        base.atk+=c.bonusAtk||0; base.def+=c.bonusDef||0;
        base.kno+=c.bonusKno||0; base.luck+=c.bonusLuck||0;
      }
      return base;
    }
    function legendaryCount(){return Object.values(state.equipment).filter(i=>i.rar==='legendary').length;}

    function heroMeta(){
      // Títulos personalizados por personagem com gênero correto
      const charTitles = {
        nephros: {
          16: ["Arquimago do Néfron", '', 'l5', "O Soberano da Homeostase"],
          12: ["Lenda Cardiorrenal", '', 'l4', "O Mestre do Equilíbrio Vital"],
          8:  ["Mestre das Glomerulopatias", '', 'l3', "O Guardador dos Glomérulos"],
          5:  ["Guardião da Nefroproteção", '', 'l2', "O Defensor dos Néfrons"],
          3:  ["Sacerdote Renal", '', 'l1', "O Curandeiro dos Túbulos"],
          1:  ["Noviço da Filtração", '', '', "O Iniciante das Águas"]
        },
        aquaria: {
          16: ["Arquimaga do Néfron", '', 'l5', "A Soberana da Homeostase"],
          12: ["Lenda Cardiorrenal", '', 'l4', "A Mestra do Equilíbrio Vital"],
          8:  ["Mestra das Glomerulopatias", '', 'l3', "A Guardiã dos Glomérulos"],
          5:  ["Guardiã da Nefroproteção", '', 'l2', "A Defensora dos Néfrons"],
          3:  ["Sacerdotisa das Águas", '', 'l1', "A Curandeira dos Túbulos"],
          1:  ["Noviça da Filtração", '', '', "A Iniciante das Águas"]
        },
        glomerulus: {
          16: ["Arquicientista do Néfron", '', 'l5', "O Soberano da Ciência Renal"],
          12: ["Lenda da Pesquisa Renal", '', 'l4', "O Mestre da Análise Vital"],
          8:  ["Doutor das Glomerulopatias", '', 'l3', "O Decodificador dos Glomérulos"],
          5:  ["Pesquisador da Nefroproteção", '', 'l2', "O Investigador dos Néfrons"],
          3:  ["Cientista Renal Júnior", '', 'l1', "O Analista dos Túbulos"],
          1:  ["Estudante de Nefrologia", '', '', "O Aprendiz da Ciência Renal"]
        }
      };
      
      const charId = state.character || 'nephros';
      const titles = charTitles[charId] || charTitles.nephros;
      
      // Calcular imagem de evolução baseada no nível (1-10)
      const char = characters[charId];
      const evolutionLevel = Math.min(10, Math.max(1, state.level));
      const ext = 'webp';
      const charImg = `assets/classes-cinema/${char.folder}/nivel_${evolutionLevel.toString().padStart(2,'0')}.${ext}?v=15.85`;
      
      // Subtítulo ÚNICO por nível (índice = nível; índice 0 não usado).
      // O rank (data[0]) continua por faixa; o subtítulo muda a cada nível.
      const charSubtitles = {
        nephros: ['',
          "O Iniciante das Águas","O Aprendiz dos Túbulos","O Curandeiro dos Túbulos",
          "O Zelador do Filtrado","O Defensor dos Néfrons","O Sentinela do Glomérulo",
          "O Guardião da Homeostase","O Guardador dos Glomérulos","O Protetor do Equilíbrio",
          "O Senhor da Filtração","O Arauto da Depuração","O Mestre do Equilíbrio Vital",
          "O Conselheiro dos Rins","O Sábio da Nefroproteção","O Soberano da Homeostase"],
        aquaria: ['',
          "A Iniciante das Águas","A Aprendiz das Marés","A Curandeira dos Túbulos",
          "A Canalizadora do Sódio","A Defensora dos Néfrons","A Domadora dos Eletrólitos",
          "A Tecelã do Equilíbrio","A Guardiã dos Glomérulos","A Senhora das Marés Renais",
          "A Feiticeira da Osmolaridade","A Arauta da Diurese","A Mestra do Equilíbrio Vital",
          "A Vidente do Potássio","A Sábia da Homeostase","A Soberana da Homeostase"],
        glomerulus: ['',
          "O Aprendiz da Ciência Renal","O Estudante dos Glomérulos","O Analista dos Túbulos",
          "O Investigador da Creatinina","O Investigador dos Néfrons","O Decifrador da Proteinúria",
          "O Estrategista da TFG","O Decodificador dos Glomérulos","O Erudito da Função Renal",
          "O Mestre dos Biomarcadores","O Arauto da Evidência","O Mestre da Análise Vital",
          "O Pioneiro da Nefrologia","O Sábio da Ciência Renal","O Soberano da Ciência Renal"]
      };
      const subs = charSubtitles[charId] || charSubtitles.nephros;
      const lvSubtitle = subs[Math.min(Math.max(1, state.level | 0), subs.length - 1)];

      let chosen = titles[1];
      for(const [lv, data] of Object.entries(titles).sort((a,b) => b[0]-a[0])) {
        if(state.level >= parseInt(lv)) { chosen = data; break; }
      }
      chosen[1] = charImg;
      if (lvSubtitle) chosen[3] = lvSubtitle;
      return chosen;
    }

    // Capítulos baseados em level (1-10) — Atualiza a narrativa conforme sobe de nível.
    const chapters = [
      { lvl:1, title:"Prólogo — O Chamado das Águas",            goal:"Domine os fundamentos da nefrologia e sobreviva às primeiras questões da jornada." },
      { lvl:2, title:"Capítulo I — As Criptas da Creatinina",    goal:"Interprete função renal, creatinina e os marcadores básicos de lesão." },
      { lvl:3, title:"Capítulo II — O Vale da Albuminúria",      goal:"Consolide a estratificação de risco renal e a terapia nefroprotetora essencial." },
      { lvl:4, title:"Capítulo III — Torre das Glomerulopatias", goal:"Domine os sinais de gravidade glomerular e decisões de intervenção com precisão." },
      { lvl:5, title:"Capítulo IV — O Deserto da Diálise",       goal:"Entenda diálise, clearance, Kt/V e adequação terapêutica." },
      { lvl:6, title:"Capítulo V — Trono Cardiorrenal",          goal:"Integre as terapias do eixo cardiorrenal e a nefrologia avançada." },
      { lvl:7, title:"Capítulo Final — O Arqui-Nefromante",      goal:"Alcance o domínio supremo da nefrologia e derrote o Arqui-Nefromante." }
    ];

    function chapterMeta(){
      let current=chapters[0];
      for(const c of chapters){ if((state.level||1)>=c.lvl) current=c; }
      // O título segue os acertos, como o popup de capítulo (boss.js); pelo
      // nível, o topo dizia "Capítulo IV" enquanto o popup anunciava o II.
      const etapas = typeof narrativeStages !== 'undefined' ? narrativeStages : [];
      const etapa = etapas.filter(s => s.at <= (state.correctTotal || 0)).pop();
      return etapa ? { ...current, title: `${etapa.ch} — ${etapa.title}` } : { ...current, title: chapters[0].title };
    }

    const itemIcons = {
      // Armas
      'Bisturi de Plantão':            'assets/items/bisturi_plantao.png',
      'Lâmina da Alça':                'assets/items/lamina_alca.png',
      'Estilete Tubular':              'assets/items/estilete_tubular.png',
      'Lança Glomerular':              'assets/items/lanca_glomerular.png',
      'Espada Nefroprotetora':         'assets/items/espada_nefroprotetora.png',
      'Excalibur do Néfron':           'assets/items/excalibur_nefron.png',
      'Cetro do Néfron Eterno':        'assets/items/cetro_nefron.png',
      // Armaduras
      'Jaleco de Plantão':             'assets/items/jaleco_plantao.png',
      'Avental Protetor':              'assets/items/avental_protetor.png',
      'Manto Renocortical':            'assets/items/manto_renocortical.png',
      'Égide Dialítica':               'assets/items/egide_dialitica.png',
      'Armadura Primeva':              'assets/items/armadura_primeva.png',
      'Armadura da Homeostase Perfeita':'assets/items/armadura_homeostase_perfeita.png',
      // Relíquias
      'Anel Albuminúrico':             'assets/items/anel_albuminurico.png',
      'Estetoscópio Básico':           'assets/items/estetoscopio_basico.png',
      'Prancheta Clínica':             'assets/items/prancheta_clinica.png',
      'Termômetro Digital':            'assets/items/termometro_digital.png',
      'Sigilo KDIGO':                  'assets/items/sigilo_kdigo.png',
      'Orbe da Cistatina':             'assets/items/orbe_cistatina.png',
      'Relíquia do Título':            'assets/items/reliquia_titulo.png',
      'Amuleto do Rim Imortal':        'assets/items/amuleto_rim.png',
      // Capacetes (Elmos / Máscaras)
      'Touca Plissada':                'assets/items/touca_plissada.png',
      'Máscara Tripla':                'assets/items/mascara_tripla.png',
      'Viseira Facial':                'assets/items/viseira_facial.png',
      'Gorro de CTI':                  'assets/items/gorro_cti.png',
      'Máscara N95':                   'assets/items/mascara_n95.png',
      'Elmo do Filtrador Supremo':     'assets/items/elmo_filtrador_supremo.png',
      // Luvas
      'Luvas de Látex Reforçadas':     'assets/items/luvas_latex_reforcadas.png',
      'Luvas Nitrílicas':              'assets/items/luvas_nitrilicas.png',
      'Luva Estéril de Cirurgia':      'assets/items/luva_esteril_cirurgia.png',
      'Manopla de Diálise':            'assets/items/manopla_dialise.png',
      'Manoplas da Homeostase':        'assets/items/manopla_homeostase.png',
      // Botas
      'Propés Descartáveis':           'assets/items/propes_descartaveis.png',
      'Galocha de CTI':                'assets/items/galocha_cti.png',
      'Tamanco Hospitalar':            'assets/items/tamanco_hospitalar.png',
      'Botas da Pressão Controlada':   'assets/items/botas_pressao_controlada.png',
      'Botas do Caminho Saudável':     'assets/items/botas_caminho_saudavel.png'
    };
    const itemDescriptions = {
      "Bisturi de Plantão": "O bisturi básico de todo interno. Com ele, você corta através da confusão clínica e inicia sua jornada na nefrologia.",
      "Lâmina da Alça": "Forjada na Alça de Henle, esta arma canaliza o poder da concentração urinária para atacar os males renais.",
      "Lança Glomerular": "Imbuída com a força dos glomérulos, perfura as barreiras da doença com precisão cirúrgica.",
      "Espada Nefroprotetora": "Uma lâmina de luz que protege os néfrons nas batalhas mais difíceis.",
      "Excalibur do Néfron": "A arma suprema dos guardiões renais. Apenas os mais sábios podem empunhar seu poder de cura absoluta.",
      "Túnica de Residência": "O manto básico de todo residente. Oferece proteção mínima, mas representa o início da jornada.",
      "Jaleco de Plantão": "Testado em incontáveis plantões, absorve o cansaço e protege contra os golpes da exaustão.",
      "Manto Renocortical": "Tecido com fibras do córtex renal, oferece defesa contra toxinas e agressões metabólicas.",
      "Égide Dialítica": "Armadura forjada nas chamas da diálise. Purifica ataques tóxicos antes que atinjam seu portador.",
      "Armadura Primeva": "A armadura ancestral dos Nefromantes. Concede imunidade contra todas as formas de injúria renal aguda.",
      "Armadura da Homeostase Perfeita": "A armadura suprema dos mestres da nefrologia. Forjada com cristais de equilíbrio eletrolítico, mantém a homeostase perfeita em qualquer batalha.",
      "Insígnia do Plantão": "Um símbolo de dedicação médica. Aumenta o conhecimento através da experiência clínica diária.",
      "Anel Albuminúrico": "Detecta a presença de proteinúria no ar. Quanto maior a albuminúria, mais brilha sua gema.",
      "Sigilo KDIGO": "Selo sagrado das diretrizes KDIGO. Concede sabedoria ancestral sobre manejo de doença renal crônica.",
      "Orbe da Cistatina": "Uma esfera cristalina que mede a verdadeira filtração glomerular. Revela segredos ocultos da função renal.",
      "Relíquia do Título": "O cálice sagrado dos nefrologistas titulados. Concede maestria absoluta sobre todos os mistérios renais.",
      // Novos itens
      "Touca Plissada": "Proteção básica para os cabelos, mantendo o campo de batalha livre de contaminação.",
      "Máscara Tripla": "Filtração bacteriana simples contra gotículas infecciosas e névoas de toxinas.",
      "Viseira Facial": "Barreira física transparente que protege os olhos e o rosto de respingos biológicos.",
      "Gorro de CTI": "Gorro confortável e higiênico, usado por médicos em ambientes críticos.",
      "Máscara N95": "A barreira máxima contra aerossóis. Filtra 95% das partículas e ameaças aéreas.",
      "Elmo do Filtrador Supremo": "Elmo glorioso que aumenta drasticamente a taxa de filtração de recursos.",
      "Luvas de Látex Reforçadas": "Luvas flexíveis e aderentes, fornecendo excelente tato e destreza cirúrgica básica.",
      "Luvas Nitrílicas": "Luvas azuis resistentes e livres de látex, ideais para pacientes com alergias.",
      "Luva Estéril de Cirurgia": "Garante assepsia absoluta durante os procedimentos nefrológicos mais delicados.",
      "Manopla de Diálise": "Canaliza os fluxos de purificação diretamente nas mãos do portador.",
      "Manoplas da Homeostase": "Lendárias manoplas que controlam o equilíbrio de fluidos e eletrólitos com um toque.",
      "Propés Descartáveis": "Sapatilhas que cobrem os calçados para não levar impurezas ao templo da saúde.",
      "Galocha de CTI": "Calçado de borracha ultra resistente, impermeável a fluidos corporais e poções.",
      "Tamanco Hospitalar": "Ergonômico e lavável, ideal para longas caminhadas nas enfermarias.",
      "Botas da Pressão Controlada": "Equipadas com sensores que mantêm a circulação e o foco ideais sob pressão.",
      "Botas do Caminho Saudável": "Calçado sagrado que guia o médico e o paciente rumo à reabilitação renal completa."
    };
    const slotLabels = { helmet: 'Capacete', glove: 'Luva', armor: 'Armadura', weapon: 'Arma', relic: 'Relíquia', boot: 'Bota' };
    const defaultIcons = {
      helmet: 'assets/images/elmo_filtrador.png',
      glove: 'assets/images/luvas_latex.png',
      armor: 'assets/items/egide_dialitica.jpg',
      weapon: 'assets/items/caneta_interno.jpg',
      relic: 'assets/items/insignia_plantao.jpg',
      boot: 'assets/items/jaleco_plantao.jpg'
    };

    function getItemIcon(itemName, slotName) {
      if (!itemName || itemName === 'Vazio') return '';
      let icon = itemIcons[itemName] || defaultIcons[slotName] || '';
      if (slotName === 'armor' && icon) {
        const _charId = state.character || (state.selectedCharacter) || 'glomerulus';
        if (_charId === 'aquaria') {
          // Resolve a versão feminina da armadura substituindo a extensão
          icon = icon.replace(/\.(png|jpg|jpeg)$/, '_female.$1');
        }
      }
      return icon;
    }
    // Ícones TEMPORÁRIOS (emoji) para capacete/luva/bota sem arte própria —
    // evita imagem repetida/inadequada (ex.: bota usando a imagem do jaleco)
    // enquanto as imagens reais não são criadas. Mantém a arte só nos itens
    // cujo nome casa com a imagem existente. Ver ROADMAP "Arte de Equipamentos".
    const _TEMP_SLOT_EMOJI = { helmet: '⛑️', glove: '🧤', boot: '🥾' };
    const _ITEMS_KEEP_ART = new Set(['Elmo do Filtrador Supremo', 'Luvas de Látex Reforçadas']);
    // Equipamento inicial PADRÃO, ESPECÍFICO POR PERSONAGEM: os slots começam
    // visualmente "equipados" com gear gasto temático da classe (em vez do "?"),
    // com tooltip só do nome. Logicamente o slot continua vazio — a 1ª forja
    // substitui sem popup ("vai trocando"). Sem efeito em stats.
    // Propriedade 'img': caminho para arte real; 'e': emoji fallback.
    const STARTER_SETS = {
      glomerulus: { // Cientista Renal — guerreiro/cirurgião
        helmet: { n: 'Óculos de Proteção Simples', e: '👓', img: 'assets/items/starter/glom_helmet.png' },
        glove:  { n: 'Luvas de Látex Estéreis',    e: '🧤', img: 'assets/items/starter/glom_glove.png' },
        armor:  { n: 'Jaleco de Estudante',        e: '🥼', img: 'assets/items/starter/glom_armor.png' },
        weapon: { n: 'Bisturi de Luz Descalibrado', e: '🔪', img: 'assets/items/starter/glom_weapon.png' },
        relic:  { n: 'Crachá de Estudante',        e: '📛', img: 'assets/items/starter/glom_relic.png' },
        boot:   { n: 'Tênis de Plantão Confortável', e: '👟', img: 'assets/items/starter/glom_boot.png' },
      },
      aquaria: { // Mestra das Águas — maga metabólica (feminina)
        helmet: { n: 'Tiara de Linho Úmida',     e: '💧', img: 'assets/items/starter/aqua_helmet.png' },
        glove:  { n: 'Luvas de Seda Puídas',     e: '🧤', img: 'assets/items/starter/aqua_glove.png' },
        armor:  { n: 'Túnica Encharcada',        e: '🧥', img: 'assets/items/starter/aqua_armor.png' },
        weapon: { n: 'Cetro de Fluxo Simples',   e: '🪄', img: 'assets/items/starter/aqua_weapon.png' },
        relic:  { n: 'Frasco de Essência Vazio', e: '🔮', img: 'assets/items/starter/aqua_relic.png' },
        boot:   { n: 'Sandálias Surradas',       e: '👡', img: 'assets/items/starter/aqua_boot.png' },
      },
      nephros: { // Guardião dos Néfrons — clérigo/erudito
        helmet: { n: 'Capuz Puído',              e: '🧢', img: 'assets/items/starter/neph_helmet.png' },
        glove:  { n: 'Luvas de Lã Furadas',      e: '🧤', img: 'assets/items/starter/neph_glove.png' },
        armor:  { n: 'Manto de Noviço',          e: '🥋', img: 'assets/items/starter/neph_armor.png' },
        weapon: { n: 'Martelo de Reflexo Gasto', e: '🔨', img: 'assets/items/starter/neph_weapon.png' },
        relic:  { n: 'Manuscrito de Noviço',     e: '📜', img: 'assets/items/starter/neph_relic.png' },
        boot:   { n: 'Sandálias de Couro Gastas', e: '🥾', img: 'assets/items/starter/neph_boot.png' },
      },
    };

    const statTips = {
      atk: {icon:'⚔️', name:'Ataque', desc:'Aumenta pontos ganhos por acerto. Quanto maior, mais pontos por questão correta.'},
      def: {icon:'🛡️', name:'Defesa', desc:'Pode evitar a perda de uma vida e reduz os pontos perdidos ao errar.'},
      kno: {icon:'📚', name:'Conhecimento', desc:'A cada 3 pontos de conhecimento, você ganha 1 XP base a mais por acerto.'},
      luck: {icon:'🍀', name:'Sorte', desc:'Aumenta ouro ganho e chance de itens raros na forja e drops.'}
    };

    // ── Galeria de Assets (admin) — audita TODAS as imagens do jogo ──────────
    function openAssetGallery() {
      if (typeof isAdminUser === 'function' && !isAdminUser()) return;
      document.getElementById('assetGalleryModal')?.remove();

      const rarMap = {
        common:    { label:'Comum',    color:'#94a3b8', bg:'rgba(148,163,184,0.10)', border:'rgba(148,163,184,0.35)' },
        rare:      { label:'Raro',     color:'#38bdf8', bg:'rgba(56,189,248,0.10)',  border:'rgba(56,189,248,0.45)' },
        epic:      { label:'Épico',    color:'#c084fc', bg:'rgba(192,132,252,0.10)', border:'rgba(192,132,252,0.45)' },
        legendary: { label:'Lendário', color:'#ffd700', bg:'rgba(255,215,0,0.10)',   border:'rgba(255,215,0,0.55)' }
      };
      // Títulos por nível (mesmos tiers de charTitles; níveis de evolução vão até 10)
      const charTiers = {
        nephros:    [[8,'Mestre das Glomerulopatias'],[5,'Guardião da Nefroproteção'],[3,'Sacerdote Renal'],[1,'Noviço da Filtração']],
        aquaria:    [[8,'Mestra das Glomerulopatias'],[5,'Guardiã da Nefroproteção'],[3,'Sacerdotisa das Águas'],[1,'Noviça da Filtração']],
        glomerulus: [[8,'Doutor das Glomerulopatias'],[5,'Pesquisador da Nefroproteção'],[3,'Cientista Renal Júnior'],[1,'Estudante de Nefrologia']]
      };
      const tierFor = (cid, lv) => { for (const [thr,name] of (charTiers[cid]||charTiers.nephros)) if (lv >= thr) return name; return ''; };
      const _imgTag = (src, alt) => `<img class="ag-img" src="${src}" alt="${alt}" loading="lazy">`;

      let charsHtml = '';
      for (const cid of Object.keys(characters)) {
        const c = characters[cid];
        const ext = 'webp';
        let cards = '';
        for (let lv = 1; lv <= 10; lv++) {
          const path = `assets/classes-cinema/${c.folder}/nivel_${String(lv).padStart(2,'0')}.${ext}`;
          cards += `<div class="ag-card">${_imgTag(path, c.name+' nível '+lv)}
            <div class="ag-card-body">
              <div class="ag-card-title">Nível ${lv}</div>
              <div class="ag-card-sub">${tierFor(cid, lv)}</div>
              <div class="ag-path">${path}</div>
            </div></div>`;
        }
        charsHtml += `<div class="ag-section">
          <h3 class="ag-h3">${c.name} — <span class="ag-dim">${c.title}</span></h3>
          <div class="ag-meta">pasta <code>${c.folder}</code> · ext <code>.${ext}</code> · bônus ATK ${c.bonusAtk} / DEF ${c.bonusDef} / CONH ${c.bonusKno} / SORTE ${c.bonusLuck}</div>
          <div class="ag-grid">${cards}</div></div>`;
      }

      let equipHtml = '';
      let totalItems = 0;
      for (const slot of ['helmet', 'glove', 'armor', 'weapon', 'relic', 'boot']) {
        let cards = '';
        for (const it of items[slot]) {
          totalItems++;
          const path = itemIcons[it.n] || defaultIcons[slot] || '';
          const r = rarMap[it.rar] || rarMap.common;
          const desc = itemDescriptions[it.n] || '<span class="ag-nodesc">(sem descrição)</span>';
          const hasIcon = !!itemIcons[it.n];

          let imgHtml = '';
          let pathHtml = '';
          if (slot === 'armor' && path) {
            const femalePath = path.replace(/\.(png|jpg|jpeg)$/, '_female.$1');
            imgHtml = `
              <div class="ag-armor-imgs-container" style="display:flex; border-bottom:1px solid rgba(255,255,255,0.06);">
                <div style="flex:1; position:relative; border-right:1px solid rgba(255,255,255,0.06);">
                  ${_imgTag(path, it.n)}
                  <span style="position:absolute; bottom:2px; left:4px; font-size:9px; background:rgba(0,0,0,0.6); padding:1px 3px; border-radius:2px; color:#94a3b8;">Masc</span>
                </div>
                <div style="flex:1; position:relative;">
                  ${_imgTag(femalePath, it.n + ' (Feminina)')}
                  <span style="position:absolute; bottom:2px; left:4px; font-size:9px; background:rgba(0,0,0,0.6); padding:1px 3px; border-radius:2px; color:#c084fc;">Fem</span>
                </div>
              </div>`;
            pathHtml = `
              <div class="ag-path">Masc: ${path}${hasIcon ? '' : ' <span class="ag-nodesc">(padrão)</span>'}</div>
              <div class="ag-path" style="margin-top:2px; border-top:none; padding-top:0;">Fem: ${femalePath}${hasIcon ? '' : ' <span class="ag-nodesc">(padrão)</span>'}</div>`;
          } else {
            const displayPath = getItemIcon(it.n, slot);
            imgHtml = _imgTag(displayPath, it.n);
            pathHtml = `<div class="ag-path">${displayPath}${hasIcon ? '' : ' <span class="ag-nodesc">(ícone padrão)</span>'}</div>`;
          }

          cards += `<div class="ag-card" style="border-color:${r.border};">${imgHtml}
            <div class="ag-card-body">
              <div class="ag-card-title">${it.n}</div>
              <span class="ag-rar" style="color:${r.color};background:${r.bg};border-color:${r.border};">${r.label}</span>
              <div class="ag-stats">⚔️ ${it.atk} · 🛡️ ${it.def} · 📚 ${it.kno} · 🍀 ${it.luck}</div>
              <div class="ag-desc">${desc}</div>
              ${pathHtml}
            </div></div>`;
        }
        equipHtml += `<div class="ag-section">
          <h3 class="ag-h3">${slotLabels[slot]} <span class="ag-dim">(${items[slot].length})</span></h3>
          <div class="ag-grid">${cards}</div></div>`;
      }

      const modal = document.createElement('div');
      modal.id = 'assetGalleryModal';
      modal.style.cssText = 'position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,0.9);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);display:flex;align-items:flex-start;justify-content:center;padding:20px 14px calc(env(safe-area-inset-bottom,0px)+40px);overflow-y:auto;box-sizing:border-box;';
      modal.innerHTML = `
        <div class="modal-panel" style="max-width:940px;width:100%;margin:auto 0;">
          <button class="modal-panel-x" data-action="closeAssetGallery" aria-label="Fechar">&times;</button>
          <h2>🖼 Galeria de Assets (Admin)</h2>
          <p style="color:#8a9cc0;font-size:0.78rem;margin-bottom:18px;">Personagens (3 classes × 10 evoluções) e equipamentos (${totalItems} itens). Imagens ausentes aparecem destacadas em vermelho.</p>
          <h2 class="ag-section-h">⚔️ Personagens &amp; Evoluções</h2>
          ${charsHtml}
          <h2 class="ag-section-h">🛡 Equipamentos</h2>
          ${equipHtml}
          <div class="modal-actions" style="margin-top:18px;"><button data-action="closeAssetGallery" style="background:rgba(255,255,255,0.06);color:#c8d8f0;border:1px solid var(--blue-dark);">Fechar</button></div>
        </div>`;
      document.body.appendChild(modal);
      // Diálogo de verdade: foco dentro, Tab preso, Escape fecha pelo ✕.
      nqDialogo(modal, { painel: modal.querySelector('.modal-panel') });
      // (fechar-ao-clicar-fora removido — usa o X do painel)
    }
    function closeAssetGallery() { document.getElementById('assetGalleryModal')?.remove(); }
    window.openAssetGallery = openAssetGallery;
    window.closeAssetGallery = closeAssetGallery;
    const _ACTIVE_LEGS = new Set(['Excalibur do Néfron','Armadura Primeva','Amuleto do Rim Imortal','Relíquia do Título','Máscara N95','Ressurreição Plena','Espada Nefroprotetora','Orbe da Cistatina']);
    const _PASSIVE_LEGS = new Set(['Cetro do Néfron Eterno','Armadura da Homeostase Perfeita','Elmo do Filtrador Supremo','Égide Dialítica']);
    // PR C — itens com bônus passivo de +1 vida máxima. effectiveMaxLives() =
    // base (state.maxLives) + bônus do equipamento; usado só na exibição/limite
    // (NÃO no save/load, que guardam a base).
    const _LIFE_BONUS_ITEMS = new Set(['Égide Dialítica']);
    function _equipLifeBonus(equipment = state.equipment) {
      const eq = equipment || {};
      let bonus = 0;
      for (const slot in eq) { if (eq[slot] && _LIFE_BONUS_ITEMS.has(eq[slot].n)) bonus++; }
      return bonus;
    }
    function effectiveMaxLives() { return (state.maxLives || 3) + _equipLifeBonus(); }
    // Reusa o registro persistente de efeitos por jornada, sem mudar o formato do save.
    const _EGIDE_FIRST_LIFE = 'egide-first-life-v1';
    function _equipJourneyItem(slot, item) {
      const hadLifeBonus = _LIFE_BONUS_ITEMS.has(state.equipment?.[slot]?.n);
      const getsLifeBonus = _LIFE_BONUS_ITEMS.has(item?.n);
      // Trocar um item mantém o mesmo equipamento da jornada para o HUD.
      _stateData.equipment[slot] = { ...item };
      if (getsLifeBonus && !hadLifeBonus && !state.legendaryAbilityUsed?.[_EGIDE_FIRST_LIFE] &&
          state.gameStarted && !state.gameOver && state.lives > 0) {
        _stateData.legendaryAbilityUsed = { ...state.legendaryAbilityUsed, [_EGIDE_FIRST_LIFE]: true };
        _stateData.lives = Math.min(effectiveMaxLives(), state.lives + 1);
      } else if (hadLifeBonus && !getsLifeBonus) {
        _stateData.lives = Math.min(effectiveMaxLives(), state.lives);
      }
    }
    const _LEG_LABELS = {
      'Excalibur do Néfron':'⚔️ Anula 1 dano',
      'Armadura Primeva':'🛡️ Salva última vida',
      'Amuleto do Rim Imortal':'💜 Revive 1×',
      'Relíquia do Título':'📖 Pular 1 questão',
      'Cetro do Néfron Eterno':'💰 +30 de ouro a partir do 5º acerto seguido',
      'Armadura da Homeostase Perfeita':'🛡️ Aumenta a chance de bloqueio por ponto de defesa',
      'Elmo do Filtrador Supremo':'✨ +25% de ouro por acerto',
      'Máscara N95':'🧪 1º erro não tira vida',
      'Ressurreição Plena':'👑 Revive com vida cheia',
      'Espada Nefroprotetora':'🎯 Elimina duas alternativas erradas em uma questão difícil',
      'Orbe da Cistatina':'🔮 Dica do Oráculo em uma questão difícil',
      'Égide Dialítica':'❤️ +1 vida máxima · a vida extra vem cheia na primeira vez em que for equipada na jornada',
    };

    function renderEquip(){
      const st=total();
      const slotsHTML = ['helmet', 'glove', 'armor', 'weapon', 'relic', 'boot'].map(k => {
        const v = state.equipment[k];
        const isEmpty = !v || v.n === 'Vazio';
        const icon = isEmpty ? '' : getItemIcon(v.n, k);
        const desc = isEmpty ? 'Slot vazio. Forje itens para equipar!' : (itemDescriptions[v.n] || '');
        const ability = !isEmpty && _dadosEfeitoEquipamento(v.n);
        // Mantém o brilho lendário mesmo após usar.
        const glowCls = (!isEmpty && v.rar==='legendary') ? (ability?.passivo ? 'legendary-passive' : (ability?.usado ? 'legendary-used' : 'legendary-active')) : '';
        
        const slotLabel = slotLabels[k] || k;
        
        let slotInnerHtml = '';
        if (isEmpty) {
          // Item inicial gasto (visual) temático da classe — tooltip só do nome.
          const _charId = state.character || (state.selectedCharacter) || 'glomerulus';
          const _set = STARTER_SETS[_charId] || STARTER_SETS.glomerulus;
          const _starter = _set[k] || { n: slotLabel, e: '?' };
          const _sName = _starter.n;
          const _sEmoji = _starter.e;
          const _sImg = _starter.img;
          const details = `data-item-name="${escapeHtml(_sName)}" data-item-desc="" data-slot-label="${escapeHtml(slotLabel)}"`;
          const _starterIcon = _sImg
            ? `<img class="slot-diablo-icon slot-starter-icon item-with-tooltip" loading="lazy" src="${_sImg}?v=11.98" alt="${escapeHtml(_sName)}" ${details} data-starter-fallback="${escapeHtml(_sEmoji)}" />`
            : `<div class="slot-diablo-icon slot-temp-emoji slot-starter-icon item-with-tooltip" ${details}>${escapeHtml(_sEmoji)}</div>`;
          slotInnerHtml = `
            <div class="slot-diablo-filled slot-starter">
              ${_starterIcon}
            </div>`;
        } else {
          // O tooltip legado recebe a descrição completa. A inspeção separa a história do efeito.
          const tipDesc = ability ? [desc, `${ability.status} · ${ability.efeito}`].filter(Boolean).join(' — ') : desc;
          const lore = ability ? ` data-item-lore="${escapeHtml(desc)}"` : '';
          const _iconData = `data-item-name="${escapeHtml(v.n)}" data-item-desc="${escapeHtml(tipDesc)}"${lore} data-item-atk="${v.atk}" data-item-def="${v.def}" data-item-kno="${v.kno}" data-item-luck="${v.luck}" data-item-rarity="${v.rar}" data-slot-label="${escapeHtml(slotLabel)}" data-item-img="${escapeHtml(icon)}"`;
          const _useTemp = _TEMP_SLOT_EMOJI[k] && !icon && !_ITEMS_KEEP_ART.has(v.n);
          const _iconEl = _useTemp
            ? `<div class="slot-diablo-icon slot-temp-emoji item-with-tooltip" ${_iconData}>${_TEMP_SLOT_EMOJI[k]}</div>`
            : `<img class="slot-diablo-icon item-with-tooltip" loading="lazy" src="${icon}" alt="${escapeHtml(v.n)}" ${_iconData} />`;
          slotInnerHtml = `
            <div class="slot-diablo-filled rar-border-${v.rar} ${glowCls}">
              ${_iconEl}
            </div>`;
        }
        
        const isDouble = (k === 'armor' || k === 'weapon') ? 'double' : 'relic';
        return `<div class="slot-diablo ${isDouble} ${isEmpty ? 'filled starter' : 'filled'}" data-slot="${k}" role="group" tabindex="0" aria-label="${escapeHtml(slotLabel)}">
          ${slotInnerHtml}
        </div>`;
      }).join('');

      const totalHTML = `<strong class='nq-text-gold'>Atributos Totais:</strong>
        <button type='button' class='stat-badge' data-stat='atk' aria-label='${statTips.atk.name}: ${st.atk}' aria-describedby='nqStatTipAtk'><span class='nql-stat-value'><span class='nql-stat-legacy' aria-hidden='true'>⚔️</span><svg class='nql-stat-icon' viewBox='0 0 24 24' aria-hidden='true'><path d='M4 20 18 6m-5-2h7v7M4 14l6 6m-7 1 3-3'/></svg><span class='nql-stat-number'>${st.atk}</span></span><span class='nql-stat-label' aria-hidden='true'>Ataque</span><span id='nqStatTipAtk' class='stat-tip' role='tooltip'><strong>${statTips.atk.icon} ${statTips.atk.name}</strong><br>${statTips.atk.desc}</span></button>
        <button type='button' class='stat-badge' data-stat='def' aria-label='${statTips.def.name}: ${st.def}' aria-describedby='nqStatTipDef'><span class='nql-stat-value'><span class='nql-stat-legacy' aria-hidden='true'>🛡️</span><svg class='nql-stat-icon' viewBox='0 0 24 24' aria-hidden='true'><path d='M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z'/></svg><span class='nql-stat-number'>${st.def}</span></span><span class='nql-stat-label' aria-hidden='true'>Defesa</span><span id='nqStatTipDef' class='stat-tip' role='tooltip'><strong>${statTips.def.icon} ${statTips.def.name}</strong><br>${statTips.def.desc}</span></button>
        <button type='button' class='stat-badge' data-stat='kno' aria-label='${statTips.kno.name}: ${st.kno}' aria-describedby='nqStatTipKno'><span class='nql-stat-value'><span class='nql-stat-legacy' aria-hidden='true'>📚</span><svg class='nql-stat-icon' viewBox='0 0 24 24' aria-hidden='true'><path d='M3 4h5c3 0 4 2 4 3v14c0-3-4-4-9-3zM21 4h-5c-3 0-4 2-4 3v14c0-3 4-4 9-3z'/></svg><span class='nql-stat-number'>${st.kno}</span></span><span class='nql-stat-label' aria-hidden='true'>Conhec.</span><span id='nqStatTipKno' class='stat-tip' role='tooltip'><strong>${statTips.kno.icon} ${statTips.kno.name}</strong><br>${statTips.kno.desc}</span></button>
        <button type='button' class='stat-badge' data-stat='luck' aria-label='${statTips.luck.name}: ${st.luck}' aria-describedby='nqStatTipLuck'><span class='nql-stat-value'><span class='nql-stat-legacy' aria-hidden='true'>🍀</span><svg class='nql-stat-icon' viewBox='0 0 24 24' aria-hidden='true'><path d='M12 12C2-3-4 16 12 12C27 2 8-4 12 12C22 27 28 8 12 12C-3 22 16 28 12 12M12 12l5 9'/></svg><span class='nql-stat-number'>${st.luck}</span></span><span class='nql-stat-label' aria-hidden='true'>Sorte</span><span id='nqStatTipLuck' class='stat-tip' role='tooltip'><strong>${statTips.luck.icon} ${statTips.luck.name}</strong><br>${statTips.luck.desc}</span></button>`;

      // Synergy banner when all 6 slots are legendary
      const _synergyActive = legendaryCount()===6;
      const synergyBanner = _synergyActive
        ? `<div style='text-align:center;margin-top:6px;padding:5px 10px;background:linear-gradient(135deg,rgba(255,215,0,0.15),rgba(255,140,0,0.1));border-radius:8px;border:1px solid rgba(255,215,0,0.5);font-size:0.7rem;color:#ffd700;animation:legendaryPassiveGlow 3s ease-in-out infinite'>✨ Sinergia Lendária — +20% XP</div>`
        : '';
      // Banner de stun: sobrepõe equipamentos quando o boss atordoou o herói
      const stunBanner = state.bossStunActive
        ? `<div class="equip-stun-overlay">⚡ Equipamentos paralisados pelo veneno urêmico!<br><span style="font-size:0.72rem;opacity:0.8;">Recuperação na questão 98</span></div>`
        : '';

      ui.equipList.innerHTML = stunBanner + `
        <div class="equip-grid-row">
          ${slotsHTML}
        </div>
        <div class="equip-total-attributes">
          ${totalHTML}
        </div>
        ${synergyBanner}
      `;
      renderGuardianEquipmentFeedback(st);
    }

    function renderHUD(){
      const [c,img,cls,title]=heroMeta();
      const chapter=chapterMeta();
      if(ui.heroArchetype) ui.heroArchetype.textContent = (characters[state.character] || characters.nephros).title;
      ui.heroClass.textContent=c;
      ui.heroTitle.textContent=title;
      // Badge de campeão ao lado do nome quando completou o jogo
      const existingChampBadge = document.getElementById('championBadgeHUD');
      if(state.completedGame || state.gameCompleted) {
        if(!existingChampBadge) {
          const champBadge = document.createElement('img');
          champBadge.id = 'championBadgeHUD';
          champBadge.src = 'assets/badges/champion.png';
          champBadge.alt = 'Campeão';
          champBadge.title = 'Campeão do NefroQuest';
          champBadge.style.cssText = 'width:28px;height:28px;border-radius:50%;border:2px solid var(--gold);box-shadow:0 0 10px rgba(218,165,32,0.5);position:absolute;top:5px;right:5px;';
          const heroCard = ui.heroImg.closest('.hero-card');
          if(heroCard) { heroCard.style.position='relative'; heroCard.appendChild(champBadge); }
        }
      } else if(existingChampBadge) { existingChampBadge.remove(); }
      let resultsButton = document.getElementById('victoryResultsBtn');
      if (state.gameCompleted && state.correctTotal >= 100) {
        if (!resultsButton) {
          resultsButton = document.createElement('button');resultsButton.id='victoryResultsBtn';resultsButton.type='button';
          resultsButton.className='btn nq-victory-results-trigger';resultsButton.dataset.action='reopenVictoryResults';
          resultsButton.textContent='Ver resultado da vitória';
          document.getElementById('mainApp')?.querySelector('.game-title')?.append(resultsButton);
        }
      } else resultsButton?.remove();
      ui.heroImg.src=img; ui.heroImg.className=`portrait ${cls}`;
      const loadoutShell = ui.heroImg.closest('.nql-loadout-shell');
      if(loadoutShell) {
        loadoutShell.dataset.character = characters[state.character] ? state.character : 'nephros';
      }
      $('guardianLevelLabel').textContent = `Nível ${state.level}`;
      const _xpProgress = window.NQProgression.view(state);
      const _xpNumber = value => Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
      const _xpLabel = _xpProgress.max
        ? `${_xpNumber(state.xp)} XP acumulados`
        : `${_xpNumber(_xpProgress.applied)}/${_xpNumber(_xpProgress.xpToNext)} XP`;
      $('guardianXpAmount').textContent = _xpLabel;
      ui.storyTitle.textContent=chapter.title;
      ui.storyGoal.textContent=`Objetivo: ${chapter.goal}`;
      const _capituloEl = document.getElementById('questionChapter');
      if (_capituloEl) _capituloEl.textContent = chapter.title;
      ui.level.textContent=state.level; ui.score.textContent=state.score;
      const _ml=effectiveMaxLives();
      const _livesHtml = Array.from({ length: _ml }, (_, index) => `<span class="nql-life${index < Math.max(0, state.lives) ? '' : ' is-empty'}">❤</span>`).join('');
      if(ui.lives.innerHTML!==_livesHtml) ui.lives.innerHTML=_livesHtml;
      $('guardianLivesCount').textContent = `${Math.max(0, state.lives)}/${_ml}`;
      $('guardianVitality').setAttribute('aria-label', `Vidas: ${Math.max(0, state.lives)} de ${_ml}`);
      ui.gold.textContent=state.gold;
      const streakTile = ui.streak.closest('.tile');
      if(streakTile) {
        streakTile.className = 'tile tile-streak';
        ui.streak.textContent = state.streak;
      } else {
        ui.streak.textContent = state.streak;
      }
      ui.xpFill.style.width=`${_xpProgress.fraction * 100}%`;
      const _qDone = state.idx;
      const _qTotal = state.queue.length;
      const _xpRequirements = [];
      if (_xpProgress.missingCorrect) _xpRequirements.push(`${_xpProgress.missingCorrect} ${_xpProgress.missingCorrect === 1 ? 'acerto' : 'acertos'}`);
      if (_xpProgress.missingXp) _xpRequirements.push(`${_xpNumber(_xpProgress.missingXp)} XP`);
      const _xpHint = _xpProgress.max ? 'Nível máximo alcançado' : _xpRequirements.length ? `Faltam ${_xpRequirements.join(' e ')} para evoluir` : 'Requisitos completos';
      $('guardianXpHint').textContent = _xpHint;
      const _xpBar = $('guardianEvolutionProgress');
      _xpBar.setAttribute('aria-valuenow', String(_xpProgress.percent));
      _xpBar.setAttribute('aria-label', _xpProgress.max ? 'Nível máximo' : `Evolução para o nível ${state.level + 1}`);
      _xpBar.setAttribute('aria-valuetext', _xpProgress.max ? `${_xpHint}. ${_xpLabel}.` : `${_xpLabel}. ${_xpHint}.`);
      const _qCtr = document.getElementById('questionCounterTxt');
      if (_qCtr) {
        const _proximoSelo = BADGES.find(badge => state.correctTotal < badge.required);
        _qCtr.textContent = window.NQGuestJourney?.active ? state.correctTotal + '/' + state.queue.length + ' acertos' : state.correctTotal < 100
          ? `${state.correctTotal}/100 acertos · selo aos ${_proximoSelo.required}`
          : `${state.correctTotal} acertos`;
      }
      // Barra de progresso do ciclo
      const _cpf = document.getElementById('cycleProgressFill');
      const _cpt = document.getElementById('cycleProgressTxt');
      if (_cpf) _cpf.style.width = (_qTotal > 0 ? (_qDone/_qTotal*100).toFixed(1) : 0) + '%';
      if (_cpt) _cpt.textContent = `Questão ${_qDone} de ${_qTotal}`;
      renderEquip();
      renderGuardianProgressFeedback();
      // Atualizar dock de ações (usando elementos cacheados no objeto ui)
      const {dockForgeBtn:forgeBtn, dockChestBtn:chestBtn, dockLegBtn:legBtn, dockChestCost:chestCostBadge} = ui;
      // Botões sempre ativos — popup de confirmação informa custo e disponibilidade
      if(forgeBtn){ forgeBtn.classList.remove('disabled'); }
      if(legBtn){ legBtn.classList.remove('disabled'); }
      if(chestBtn){ chestBtn.classList.remove('disabled'); }

      // Badges ! removidos — popup de confirmação já informa custo e disponibilidade

      // === BARRA DE STATUS MOBILE (ouro/streak/vidas) ===
      const msbGoldEl = document.getElementById('msbGold');
      const msbStreakEl = document.getElementById('msbStreak');
      const msbLivesEl = document.getElementById('msbLivesIcons');
      if(msbGoldEl) msbGoldEl.textContent = state.gold;
      if(msbStreakEl) msbStreakEl.textContent = state.streak;
      _renderSequencia();
      const msbCorrectEl = document.getElementById('msbCorrect');
      if(msbCorrectEl) msbCorrectEl.textContent = window.NQGuestJourney?.active ? state.correctTotal + '/' + state.queue.length : state.correctTotal < 100 ? `${state.correctTotal}/100` : state.correctTotal;
      if(msbLivesEl) {
        const lives = Math.max(0, state.lives);
        const maxLives = effectiveMaxLives();
        const msbHtml = '<span style="color:#ef4444">❤</span>'.repeat(Math.min(lives, maxLives)) +
          '<span style="color:#555">♡</span>'.repeat(Math.max(0, maxLives - lives));
        if(msbLivesEl.innerHTML !== msbHtml) msbLivesEl.innerHTML = msbHtml;
      }
    }

     // ── Sistema de randomização com histórico ──────────────────────────────
    // Mantém os IDs das últimas N questões vistas para impedir repetição
    // mesmo na virada de ciclo. Tamanho do histórico = 20% do banco.
    let HISTORY_SIZE = 30; // atualizado após topics.js carregar
    let _recentIds = []; // fila circular dos últimos IDs vistos
    // Instante em que a explicação foi revelada. Ver o guarda no atalho de
    // Enter/Espaço mais abaixo.
    let _revelouEm = 0;

    let _masteredSet = (() => {
      try {
        const raw = JSON.parse(nqProgressStorage().getItem(MASTERED_KEY) || "[]");
        // Migração: IDs antigos eram number — descartar apenas tipos não-string
        const valid = raw.filter(id => typeof id === "string" && id.length > 0);
        return new Set(valid);
      }
      catch(e) { return new Set(); }
    })();


    function shuffleQueue() {
      if (!questionBank) return; // topics ainda não carregou
      // Separar por dificuldade e embaralhar cada grupo
      // Dentro de cada grupo: não-dominadas primeiro, dominadas por último
      function splitMastered(arr) {
        const fresh    = shuffle(arr.filter(q => !_masteredSet.has(q.id)));
        const mastered = shuffle(arr.filter(q =>  _masteredSet.has(q.id)));
        return [...fresh, ...mastered];
      }
      const easy   = splitMastered(questionBank.filter(q => q._d === 'easy'));
      const medium = splitMastered(questionBank.filter(q => q._d === 'medium'));
      const hard   = splitMastered(questionBank.filter(q => q._d === 'hard'));
      // Proporção por dificuldade do modo de jogo
      // easy:     2e:2m:1h | normal: 1e:2m:2h | hard: 0e:1m:3h | hardcore: somente hard
      const diff = state.difficulty || 'normal';
      const interleaved = [];
      const ei = [...easy], mi = [...medium], hi = [...hard];
      if (diff === 'hardcore') {
        // Somente questões difíceis
        interleaved.push(...hi);
      } else {
        while ((diff !== 'hard' && ei.length) || mi.length || hi.length) {
          if (diff === 'easy') {
            if (ei.length) interleaved.push(ei.shift());
            if (ei.length) interleaved.push(ei.shift());
            if (mi.length) interleaved.push(mi.shift());
            if (mi.length) interleaved.push(mi.shift());
            if (hi.length) interleaved.push(hi.shift());
          } else if (diff === 'hard') {
            if (mi.length) interleaved.push(mi.shift());
            if (hi.length) interleaved.push(hi.shift());
            if (hi.length) interleaved.push(hi.shift());
            if (hi.length) interleaved.push(hi.shift());
          } else {
            // normal
            if (ei.length) interleaved.push(ei.shift());
            if (mi.length) interleaved.push(mi.shift());
            if (hi.length) interleaved.push(hi.shift());
            if (mi.length) interleaved.push(mi.shift());
            if (hi.length) interleaved.push(hi.shift());
          }
        }
      }
      // Mover para o final qualquer questão que esteja no histórico recente
      // (evita repetição imediata na virada de ciclo)
      const blocked = new Set(_recentIds);
      const front = interleaved.filter(q => !blocked.has(q.id));
      const back  = shuffle(interleaved.filter(q =>  blocked.has(q.id)));
      state.queue = [...front, ...back];
      state.idx = 0;
    }

    function drawQuestion() {
      if (state.idx >= state.queue.length) { finishDeck(); return null; }

      // E1: Adaptação de dificuldade por IRT leve (somente jornada principal, fora do hardcore e boss)
      const isAdaptiveActive = state.gameStarted && 
                               state.difficulty !== 'hardcore' && 
                               !(typeof isBossBattle === 'function' && isBossBattle()) &&
                               !(typeof studyModeActive !== 'undefined' && studyModeActive);

      if (isAdaptiveActive) {
        const nextQ = state.queue[state.idx];
        if (nextQ) {
          const targetCat = nextQ.c || nextQ.cat || 'geral';
          const theta = typeof calculateUserTheta === 'function' ? calculateUserTheta(targetCat) : 2.0;
          const targetDiff = typeof getAdaptiveTargetDifficulty === 'function' ? getAdaptiveTargetDifficulty(theta) : 'medium';
          const curDiff = nextQ._d || nextQ.diff || 'medium';

          if (curDiff !== targetDiff) {
            // Tenta achar uma questão da mesma categoria com a dificuldade alvo na janela lookahead (30 questões)
            const windowSize = 30;
            const endIdx = Math.min(state.queue.length, state.idx + windowSize);
            let swapIdx = -1;

            // Busca 1: Mesma categoria, dificuldade ideal
            for (let i = state.idx + 1; i < endIdx; i++) {
              const qCand = state.queue[i];
              if (qCand && (qCand.c === targetCat || qCand.cat === targetCat)) {
                const candDiff = qCand._d || qCand.diff || 'medium';
                if (candDiff === targetDiff) {
                  swapIdx = i;
                  break;
                }
              }
            }

            // Busca 2: Mesma categoria, dificuldade alternativa mais próxima (se não achou a ideal)
            if (swapIdx === -1) {
              const diffOrder = ['easy', 'medium', 'hard'];
              const targetRank = diffOrder.indexOf(targetDiff);
              
              let closestDist = 99;
              for (let i = state.idx + 1; i < endIdx; i++) {
                const qCand = state.queue[i];
                if (qCand && (qCand.c === targetCat || qCand.cat === targetCat)) {
                  const candDiff = qCand._d || qCand.diff || 'medium';
                  const candRank = diffOrder.indexOf(candDiff);
                  const dist = Math.abs(candRank - targetRank);
                  if (dist < closestDist) {
                    closestDist = dist;
                    swapIdx = i;
                  }
                }
              }
            }

            // Se encontrou um candidato elegível, faz o swap!
            if (swapIdx !== -1) {
              const temp = state.queue[state.idx];
              state.queue[state.idx] = state.queue[swapIdx];
              state.queue[swapIdx] = temp;
            }
          }
        }
      }

      const q = state.queue[state.idx++];
      // Registrar no histórico recente
      _recentIds.push(q.id);
      if (_recentIds.length > HISTORY_SIZE) _recentIds.shift();
      return q;
    }
    // Raridade derivada do tipo de evidência (badge) da referência.
    // GUIDELINE → Lendário · RCT/META → Épico · COORTE/REVIEW/REVISÃO → Raro · resto → Comum
    function _refRarity(badge) {
      const b = (badge || '').toUpperCase();
      if (b === 'GUIDELINE') return { id:'legendary', label:'Lendário', color:'#ffd700', bg:'rgba(255,215,0,0.10)',  border:'rgba(255,215,0,0.55)' };
      if (b === 'RCT' || b === 'META') return { id:'epic', label:'Épico', color:'#c084fc', bg:'rgba(192,132,252,0.10)', border:'rgba(192,132,252,0.45)' };
      if (b === 'COORTE' || b === 'COHORT' || b === 'REVIEW' || b === 'REVISÃO') return { id:'rare', label:'Raro', color:'#38bdf8', bg:'rgba(56,189,248,0.10)', border:'rgba(56,189,248,0.45)' };
      return { id:'common', label:'Comum', color:'#94a3b8', bg:'rgba(148,163,184,0.10)', border:'rgba(148,163,184,0.35)' };
    }

    function renderRefs(keys, references = refsDB){
      if (!window.NQLibraryCatalog) { ui.refs.innerHTML = '<div class="ref-card" role="status">Fontes indisponíveis neste momento. Você pode continuar a jornada.</div>'; return; }
      const list = [...new Set(keys)].map(k => ({ key: k, ref: references[k] || (window.NQLibraryCatalog?.isRetiredReference?.(k) ? {} : null) })).filter(x => x.ref);
      if(!list.length){ ui.refs.innerHTML=''; return; }

      // Determinar cor de acento baseada no badge dominante
      const hasRCT = list.some(x => x.ref.badge === 'RCT');
      const accentColor = hasRCT ? '#10b981' : '#6366f1';

      /**
       * Fundo do crachá escurecido até o branco ser legível sobre ele.
       *
       * O crachá é `color: #fff` fixo sobre uma cor que vem dos dados da
       * referência. Em fundos claros isso desaba: "RCT", sobre o verde
       * esmeralda, ficava em 2,54:1.
       *
       * Trocar a TINTA não resolve: em cores de luminância média — o índigo,
       * o roxo, o vermelho — nem o branco nem o quase-preto chegam a 4,5:1.
       * Quem tem de ceder é o FUNDO. Escurecer preserva o matiz, então o
       * crachá continua dizendo o tipo pela cor, e vale para qualquer cor de
       * crachá, inclusive as que ainda não existem nos dados.
       */
      const _fundoDeCracha = (cor) => {
        const m = String(cor).match(/^#?([0-9a-f]{6})$/i);
        if (!m) return cor;
        const rgb = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16));
        const lum = (c) => {
          const [r, g, b] = c.map(v => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const contraBranco = (c) => 1.05 / (lum(c) + 0.05);
        let atual = rgb;
        // Passos de 6% em direção ao preto; para no primeiro que passa.
        for (let i = 0; i < 20 && contraBranco(atual) < 4.6; i++) atual = atual.map(v => v * 0.94);
        return '#' + atual.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
      };

      /**
       * O mesmo acento, clareado até servir como TEXTO sobre o fundo escuro.
       *
       * O ano da referência é pintado com `--ref-accent` cru. Alguns tipos
       * trazem acentos escuros — o cinza-ardósia dava 3,9:1 e o roxo 4,39:1
       * num texto de 11px. O acento continua cru na borda e no filete, onde
       * contraste de texto não se aplica; só o ano sobe até o mínimo.
       */
      const _acentoLegivel = (cor) => {
        const m = String(cor).match(/^#?([0-9a-f]{6})$/i);
        if (!m) return cor;
        const FUNDO = [11, 15, 24];
        const lumDe = (c) => {
          const [r, g, b] = c.map(v => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const razao = (c) => (lumDe(c) + 0.05) / (lumDe(FUNDO) + 0.05);
        let atual = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16));
        // Clareia em direção ao branco, preservando o matiz.
        for (let i = 0; i < 24 && razao(atual) < 4.6; i++) atual = atual.map(v => v + (255 - v) * 0.06);
        return '#' + atual.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
      };

      const cardsHTML = list.map(({ key, ref }) => {
        const retirement = window.NQLibraryCatalog?.retiredReferences?.find(item => item.id === key);
        if (retirement) return `
          <div class="ref-card" data-ref-retired="true" style="--ref-accent:#64748b">
            <div class="ref-card-top"><span class="ref-icon" aria-hidden="true">🔒</span><span class="ref-title">${escapeHtml(retirement.title)}</span><span class="ref-badge">HISTÓRICO</span></div>
            <div class="ref-meta">Referência retirada</div><div class="ref-impacto">${escapeHtml(retirement.reason)}</div>
            <div class="ref-actions"><button class="ref-resumo-btn" data-arg="${escapeHtml(key)}" disabled aria-disabled="true"><span data-ref-summary-label>Resumo retirado</span></button></div>
          </div>`;
        const accent = ref.badgeColor || '#6366f1';
        const impactoClass = (ref.impacto && (ref.impacto.includes('↓') || ref.impacto.includes('superior') || ref.impacto.includes('reduz'))) ? 'green' :
                             (ref.impacto && (ref.impacto.includes('não') || ref.impacto.includes('n\u00e3o'))) ? 'amber' : '';
        const copyText = [ref.label, ref.journal, ref.ano].filter(Boolean).join('. ');
        const source = window.NQLibraryCatalog.questionSource?.(key, ref);
        const rar = _refRarity(ref.badge);
        return `
          <div class="ref-card" data-ref-rarity="${rar.id}" style="--ref-accent:${accent};--ref-accent-texto:${_acentoLegivel(accent)}">
            <div class="ref-card-top">
              <span class="ref-icon">${ref.icon || '📄'}</span>
              ${source ? `<a class="ref-title" href="${escapeHtml(source.href)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(source.title)}" style="color:inherit;text-decoration:none;"><span class="ref-title-label">${escapeHtml(ref.label)}</span><span class="ref-title-arrow" aria-hidden="true">↗</span></a>`
                : `<span class="ref-title">${escapeHtml(ref.label)}</span>`}
              <span class="ref-rarity" style="color:${rar.color};background:${rar.bg};border:1px solid ${rar.border};">${rar.label}</span>
              <span class="ref-badge" style="background:${_fundoDeCracha(accent)}">${escapeHtml(ref.badge || 'REF')}</span>
            </div>
            <div class="ref-meta">
              <span class="ref-journal">${escapeHtml(ref.journal || '')}</span>
              ${ref.ano ? `<span class="ref-year">${escapeHtml(String(ref.ano))}</span>` : ''}
              ${ref.tipo ? `<span class="ref-tipo">${escapeHtml(ref.tipo)}</span>` : ''}
            </div>
            ${ref.impacto ? `<div class="ref-impacto ${impactoClass}">${escapeHtml(ref.impacto)}</div>` : ''}
            <div class="ref-actions">
              <button class="ref-resumo-btn" data-action="openRefResumo" data-pass-this="1" data-arg="${escapeHtml(key)}" aria-haspopup="dialog">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                <span data-ref-summary-label>${usesLumenDebrief() ? 'Ler resumo' : 'Ver resumo'}</span>
              </button>
              <button class="ref-copy-btn" data-action="_copyRefBtn" data-pass-this="1" data-copy-text="${escapeHtml(copyText)}">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                ${usesLumenDebrief() ? 'Copiar referência' : 'copiar'}
              </button>
            </div>
          </div>`;
      }).join('');

      ui.refs.innerHTML = `
        <div class="refs-header">${usesLumenDebrief() ? 'Fontes desta questão' : 'Evidência Científica'}</div>
        <div class="ref-cards">${cardsHTML}</div>
      `;
      // A leitura histórica deve abrir a mesma referência exibida no cartão,
      // mesmo quando o catálogo atual já contém outra revisão dessa fonte.
      ui.refs.querySelectorAll('.ref-resumo-btn').forEach((button, index) => {
        if (!window.NQLibraryCatalog?.isRetiredReference?.(list[index].key)) _refResumoSources.set(button, list[index].ref);
      });
    }

    function setLumenEvidenceAvailable(isAvailable) {
      const app = document.querySelector('#mainApp[data-nq-ui="lumen"]');
      const isBoss = isBossBattle() ||
                     document.body.classList.contains('boss-battle-mode') ||
                     document.body.classList.contains('arqui-nefromante-final');
      const cards = ui.refs.querySelector('.ref-cards');
      if (!app || !cards) return;
      if (isBoss) {
        cards.inert = false;
        cards.removeAttribute('aria-hidden');
        return;
      }
      cards.inert = !isAvailable;
      if (isAvailable) cards.removeAttribute('aria-hidden');
      else cards.setAttribute('aria-hidden', 'true');
    }

    function _copyRef(btn, text) {
      navigator.clipboard.writeText(text).then(() => {
        btn.innerHTML = '✓ copiado';
        btn.classList.add('ref-copy-btn--copied');
        setTimeout(() => {
          btn.innerHTML = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> copiar';
          btn.classList.remove('ref-copy-btn--copied');
        }, 2000);
      }).catch(() => {});
    }

    function _renderOptions(q) {
      ui.options.innerHTML = '';
      if (!q.o || !Array.isArray(q.o)) return;
      q.o.forEach((opt, i) => {
        const b = document.createElement('button');
        b.className = 'option'; b.type = 'button';
        b.dataset.idx = i;
        b.setAttribute('data-kbd-hint', i + 1);
        const keySpan = document.createElement('span');
        keySpan.className = 'opt-key';
        keySpan.textContent = String.fromCharCode(65 + i);
        b.setAttribute('aria-keyshortcuts', (i + 1) + ' ' + String.fromCharCode(65 + i));
        const shortcut = document.createElement('kbd');
        shortcut.className = 'nq-option-shortcut';
        shortcut.textContent = i + 1;
        shortcut.setAttribute('aria-hidden', 'true');
        const bodySpan = document.createElement('span');
        bodySpan.className = 'opt-body';
        bodySpan.textContent = opt;
        b.appendChild(keySpan);
        b.appendChild(bodySpan);
        b.appendChild(shortcut);
        [['correct', 'Resposta correta'], ['wrong', 'Sua escolha: incorreta']].forEach(([result, label]) => {
          const statusSpan = document.createElement('span');
          statusSpan.className = 'opt-result-label opt-result-label-' + result;
          statusSpan.textContent = label;
          b.appendChild(statusSpan);
        });
        ui.options.appendChild(b);
      });
    }

    // Lifelines de itens ÉPICOS (uso único/jogo), disparados automaticamente
    // na 1ª questão DIFÍCIL em que o item estiver equipado. Sem botão extra —
    // o efeito acontece sozinho e o jogo flui.
    function _applyEpicLifelines(q) {
      if (!q || q._d !== 'hard') return;
      // 🎯 Filtro Glomerular (50/50) — Espada Nefroprotetora (épica): elimina 2 erradas
      if (state.equipment?.weapon?.n === 'Espada Nefroprotetora' && !state.legendaryAbilityUsed?.['Espada Nefroprotetora']) {
        const wrong = [];
        (q.o || []).forEach((_, i) => { if (i !== q.a) wrong.push(i); });
        let removed = 0;
        while (removed < 2 && wrong.length) {
          const idx = wrong.splice(Math.floor(Math.random() * wrong.length), 1)[0];
          const btn = ui.options.querySelector(`.option[data-idx="${idx}"]`);
          if (btn) { btn.disabled = true; btn.classList.add('opt-eliminated'); removed++; }
        }
        if (removed > 0) {
          state.legendaryAbilityUsed['Espada Nefroprotetora'] = true;
          renderEquip();
          if (typeof _toast === 'function') _toast('🎯 Filtro Glomerular: 2 alternativas erradas eliminadas! (1× por jogo)', 'success', 4000);
        }
      }
      // 🔮 Visão do Oráculo — Orbe da Cistatina (épica): revela uma pista antes de responder
      if (state.equipment?.relic?.n === 'Orbe da Cistatina' && !state.legendaryAbilityUsed?.['Orbe da Cistatina']) {
        const hint = (typeof _firstSentence === 'function') ? _firstSentence(q.e || '', 160) : (q.e || '').slice(0, 160);
        if (hint) {
          ui.feedback.className = 'feedback';
          ui.feedback.innerHTML = `<strong style="color:#c084fc;">🔮 Visão do Oráculo:</strong> ${escapeHtml(hint)}`;
          state.legendaryAbilityUsed['Orbe da Cistatina'] = true;
          renderEquip();
          if (typeof _toast === 'function') _toast('🔮 Visão do Oráculo revelou uma pista! (1× por jogo)', 'success', 4000);
        }
      }
    }

    function _updateSkipButton() {
      const existing = document.getElementById('skipQuestionBtn');
      const hasRelic = state.equipment?.relic?.n === 'Relíquia do Título';
      const alreadyUsed = state.legendaryAbilityUsed?.['Relíquia do Título'];
      if (hasRelic && !alreadyUsed && !window.NQGuestJourney?.active) {
        if (!existing) {
          const sb = document.createElement('button');
          sb.id = 'skipQuestionBtn';
          sb.className = 'skip-question-btn visible';
          sb.innerHTML = '📖 Pular esta questão (Relíquia do Título — 1×)';
          sb.onclick = () => {
            state.legendaryAbilityUsed['Relíquia do Título'] = true;
            sb.remove();
            log('📖 Relíquia do Título usada — questão pulada sem penalidade.');
            renderEquip();
            renderQuestion();
          };
          ui.options.parentElement.insertBefore(sb, ui.options.nextSibling);
        } else {
          existing.classList.add('visible');
        }
      } else if (existing) {
        existing.remove();
      }
    }

    let _loadingNextQuestion = false;
    let _questionRenderUnlockTimer = null;
    /* A explicação nasce no fim da tela, e só o celular rolava até ela. Respeita
     * movimento reduzido e deixa a escolha de rolar de lado com o Oráculo aberto. */
    function _revealFeedback() {
      const question = state.current;
      setTimeout(() => {
        // Não desloque o controle que o jogador já escolheu, como Voltar aos modos.
        if (state.current !== question || !state.answered) return;
        const active = document.activeElement;
        if (active && active !== document.body && !ui.feedback.contains(active)) return;
        if (document.getElementById('oraclePage')?.hidden === false) return;
        const reduz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        ui.feedback.scrollIntoView({ behavior: reduz ? 'auto' : 'smooth', block: 'nearest' });
      }, 80);
    }

    function usesLumenDebrief() {
      return !!document.querySelector('#mainApp[data-nq-ui="lumen"]') &&
        !isBossBattle() && !document.body.classList.contains('arqui-nefromante-final') &&
        !document.body.classList.contains('boss-battle-mode');
    }

    function renderLumenAnswerFeedback(correct, consequenceHTML = '') {
      if (!usesLumenDebrief()) return false;
      document.getElementById('mainApp').setAttribute('data-lumen-debrief', 'true');
      ui.feedback.innerHTML = `
        <h2 class="nql-answer-result"><span class="nql-answer-icon" aria-hidden="true">${correct ? '✓' : '×'}</span>${correct ? 'Resposta correta' : 'Resposta incorreta'}</h2>
        <span class="fb-snip">${escapeHtml(state.current.e || '')}</span>
        ${consequenceHTML ? `<p class="nql-answer-consequence">${consequenceHTML}</p>` : ''}`;
      const instruction = document.querySelector('.nql-choice-instruction');
      if (instruction) instruction.textContent = 'Sua resposta está marcada abaixo.';
      return true;
    }

    function appendQuestionReviewPanel(content, kind, label, iconPath) {
      if (!usesLumenDebrief()) {
        ui.feedback.appendChild(content);
        return;
      }
      let actions = document.getElementById('nqlQuestionReview');
      if (!actions) {
        actions = document.createElement('section');
        actions.id = 'nqlQuestionReview';
        actions.setAttribute('aria-label', 'Ações opcionais da questão');
        actions.innerHTML = '<div class="nql-review-tools"><button type="button" class="nql-review-report" data-action="flagQuestion">Reportar problema</button></div>';
        ui.feedback.after(actions);
      }
      const id = kind === 'rating' ? 'nqlQuestionRating' : 'nqlQuestionReflection';
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.id = id + 'Toggle';
      toggle.dataset.action = 'toggleQuestionReview';
      toggle.dataset.passThis = '1';
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-controls', id);
      toggle.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPath}</svg>${label}`;
      const tools = actions.querySelector('.nql-review-tools');
      tools.insertBefore(toggle, kind === 'rating' ? tools.firstChild : tools.querySelector('.nql-review-report'));
      const panel = document.createElement('div');
      panel.id = id;
      panel.className = 'nql-review-panel';
      panel.hidden = true;
      panel.setAttribute('role', 'region');
      panel.setAttribute('aria-labelledby', toggle.id);
      panel.appendChild(content);
      if (kind === 'rating') tools.after(panel);
      else actions.appendChild(panel);
    }

    window.toggleQuestionReview = function(button) {
      const panel = document.getElementById(button.getAttribute('aria-controls'));
      if (!panel || !panel.closest('#nqlQuestionReview')) return;
      const expanded = button.getAttribute('aria-expanded') !== 'true';
      button.setAttribute('aria-expanded', String(expanded));
      panel.hidden = !expanded;
    };

    function _campaignQuestionRevisionRaw() {
      if (isCharacterPilot()) return localStorage.getItem(window.NQPilot.KEY);
      return localStorage.getItem(CANONICAL_SAVE_KEY) ?? localStorage.getItem(SAVE_KEY);
    }
    function _renderCampaignQuestionRevisionNotice(wasAnswered) {
      document.getElementById('campaignQuestionRevisionNotice')?.remove();
      const revision = _currentQuestionRevision;
      if (!revision?.historical) return;
      const notice = document.createElement('section');
      notice.id = 'campaignQuestionRevisionNotice';
      notice.className = 'nq-version-notice';
      notice.setAttribute('role', 'status');
      notice.style.cssText = 'margin:16px 0;padding:16px;border:1px solid var(--blue);border-radius:12px;line-height:1.6;overflow-wrap:anywhere';
      const catalog = window.questionRevisionCatalog, qid = String(state.current.id);
      const current = catalog?.current(qid, 'main') || catalog?.replacement?.(qid, 'main');
      const replacement = !!current && current.binding.qid !== qid;
      if (wasAnswered) {
        notice.innerHTML = `<strong>Avaliação registrada na versão ${escapeHtml(revision.release)}.</strong>
          <p>Sua escolha, avaliação e recursos foram mantidos.</p>
          ${current?.source ? `<details><summary>${replacement ? 'Consultar nova questão, sem alterar a avaliação anterior' : 'Ver conteúdo atual da questão'}</summary>
            <p>${escapeHtml(current.source.q)}</p>
            <p><strong>Resposta na versão atual:</strong> ${escapeHtml(current.source.o[current.source.a])}</p>
            <p>${escapeHtml(current.source.e || '')}</p>
          </details>` : '<p>A versão atual não está disponível para consulta.</p>'}`;
        if (ui.oraculoBtn) ui.oraculoBtn.classList.add('hidden');
        window.resetMentorQuestion?.();
      } else {
        notice.innerHTML = `<strong>${replacement ? 'Esta pergunta foi substituída.' : 'Esta pergunta foi atualizada.'}</strong>
          <p>A versão ${escapeHtml(revision.release)} permanece aqui para consulta. ${replacement ? 'Você pode responder à nova questão; a resposta anterior continua preservada.' : 'Use a versão atual antes de responder.'} Esta troca não consome resposta, vida ou benefício.</p>
          <button type="button" class="btn gold" data-action="useCurrentCampaignQuestionRevision">${replacement ? 'Responder nova questão' : 'Usar versão atual'}</button>`;
        notice.querySelector('button').disabled = !current?.source;
        [...ui.options.querySelectorAll('.option')].forEach(option => { option.disabled = true; });
        ui.feedback.textContent = 'Confira a versão atual para responder.';
      }
      ui.question.insertAdjacentElement('beforebegin', notice);
    }
    function useCurrentCampaignQuestionRevision() {
      if (!state.gameStarted || state.answered || isProgressSandbox() ||
          !_currentQuestionRevision?.historical || _currentQuestionRevision.policy.pending !== 'update-required') return false;
      const binding = _captureJourneyBinding();
      const catalog = window.questionRevisionCatalog, qid = String(state.current.id);
      const current = catalog?.current(qid, 'main') || catalog?.replacement?.(qid, 'main');
      const next = current?.source && window.NQAnswers?.present(current.source);
      if (!next) return false;
      let expectedRaw;
      try {
        expectedRaw = _campaignQuestionRevisionRaw();
        if (!expectedRaw || (!isCharacterPilot() && localStorage.getItem(CANONICAL_SAVE_KEY) === null &&
            _legacySaveBaseline !== undefined && localStorage.getItem(SAVE_KEY) !== _legacySaveBaseline)) return false;
      } catch (_) { return false; }
      const previous = {question:state.current, answer:state.questionAnswer, recent:_recentIds.slice(),
        revision:_currentQuestionRevision, origin:_currentQuestionRevisionOriginRaw};
      const previousStaging = _normalJourneyStaging;
      _normalJourneyStaging = true;
      let committed = false;
      try {
        if (!_matchesJourneyBinding(binding) || _campaignQuestionRevisionRaw() !== expectedRaw) return false;
        _stateData.current = next;
        _stateData.questionAnswer = null;
        _currentQuestionRevision = current;
        _currentQuestionRevisionOriginRaw = previous.origin || expectedRaw;
        if (String(next.id) !== qid) {
          _recentIds.push(next.id);
          if (_recentIds.length > HISTORY_SIZE) _recentIds.shift();
        }
        committed = _doSaveGame() === true && _matchesJourneyBinding(binding);
        return committed;
      } finally {
        if (!committed) {
          _stateData.current = previous.question; _stateData.questionAnswer = previous.answer;
          _recentIds = previous.recent;
          _currentQuestionRevision = previous.revision; _currentQuestionRevisionOriginRaw = previous.origin;
        }
        _normalJourneyStaging = previousStaging;
        if (committed) {
          _pilotRestoredQuestion = true;
          _loadingNextQuestion = false;
          renderQuestion();
          _scheduleCloudSync();
        } else if (!_matchesJourneyBinding(binding)) {
          _stopLocalJourney(); refreshWelcomeSave();
        } else {
          _toast('A atualização não foi confirmada. A pergunta anterior permanece nesta tela.', 'warning', 6000);
        }
      }
    }
    window.useCurrentCampaignQuestionRevision = useCurrentCampaignQuestionRevision;

    function renderQuestion(){
      if (window.NQGuestJourney?.active && !window.NQGuestJourney.canDraw()) return;
      if (_loadingNextQuestion) return;
      // A contagem da visita independe dos bônus de classe, ausentes no Hardcore.
      if (_guestMode && !authUser && state.gameStarted && state.answered && !_pilotRestoredQuestion &&
          !isCharacterPilot() && !isProgressSandbox() && state.guestJourneyAnswers >= GUEST_FREE_LIMIT) {
        _showGuestHook();
        return;
      }
      if (state.answered && !_pilotRestoredQuestion && _needsJourneyPremiumCheck()) {
        _showJourneyPremiumCheck();
        return;
      }
      clearTimeout(_questionRenderUnlockTimer);
      _loadingNextQuestion = true;
      const questionBinding = _captureJourneyBinding();
      _questionRenderUnlockTimer = setTimeout(() => {
        _questionRenderUnlockTimer = null;
        if (_matchesJourneyBinding(questionBinding)) _loadingNextQuestion = false;
      }, 400);

      // A consulta pertence à questão respondida, nunca à próxima carta.
      window.resetMentorQuestion?.();
      document.getElementById('mainApp')?.setAttribute('data-lumen-state', 'reasoning');
      document.getElementById('mainApp')?.removeAttribute('data-lumen-debrief');
      document.getElementById('nqlQuestionReview')?.remove();
      const instruction = document.querySelector('.nql-choice-instruction');
      if (instruction) instruction.textContent = 'Escolha uma alternativa.';
      ui.nextBtn.textContent = 'Próxima pergunta';

      // Envia a avaliação da questão anterior antes de carregar a próxima.
      flushPendingRating();

      _questionStartTime = Date.now();
      const _msb = document.getElementById('mobileStatusBar');
      if (_msb) _msb.classList.add('active');
      const restoringPilot = _pilotRestoredQuestion;
      const previousRenderStaging = _normalJourneyStaging;
      if (restoringPilot) _normalJourneyStaging = true;
      try {
      const wasAnswered = restoringPilot && state.answered;
      const drawn = restoringPilot ? state.current :
        window.NQGuestJourney?.active ? state.queue[state.idx++] : drawQuestion();
      const q = restoringPilot ? drawn : drawn && (window.NQAnswers ? window.NQAnswers.present(drawn) : drawn);
      _pilotRestoredQuestion = false;
      state.answered = !!wasAnswered;
      if (!q) {
        if (drawn) {
          _stopLocalJourney(); refreshWelcomeSave();
          _toast('Não foi possível apresentar as alternativas com segurança. O save foi preservado.', 'warning', 6000);
        }
        return;
      }
      state.current = q;
      const position = document.getElementById('journeyQuestionPosition');
      if (position) position.textContent = state.idx > 0 ? 'Questão ' + state.idx : '';
      if (!restoringPilot) {
        if (!isProgressSandbox()) _currentQuestionRevision =
          (window.questionRevisionCatalog || _questionRevisionVerifier())?.current(String(q.id), 'main') || null;
        state.questionOrigin = _nextQuestionOrigin || 'campaign';
        _nextQuestionOrigin = null;
        state.pilotLastAnswer = null;
        state.characterLastAnswer = null;
        state.questionAnswer = null;
      }
      ui.question.textContent = q.q;
      ui.feedback.className = 'feedback';
      ui.feedback.textContent = 'Escolha a melhor alternativa clínica.';
      renderRefs(q.r, _currentQuestionRevision?.historical ? _currentQuestionRevision.references || {} : refsDB);
      setLumenEvidenceAvailable(false);
      ui.nextBtn.classList.add('hidden');
      ui.dockNextBtn?.classList.add('disabled');
      ui.bonusBtn.classList.add('hidden');
      if (ui.oraculoBtn) ui.oraculoBtn.classList.add('hidden');
      _renderOptions(q);
      if (window.nqMarkOnce?.('first-options')) {
        requestAnimationFrame(() => requestAnimationFrame(() => window.nqMarkOnce?.('first-question-frame')));
      }
      if (!restoringPilot && !window.NQGuestJourney?.active) _applyEpicLifelines(q);
      _updateSkipButton();
      updateBossUI();
      applyBossOptionBadges();
      if (wasAnswered) {
        const result = isCharacterPilot() ? state.pilotLastAnswer : state.characterLastAnswer || state.questionAnswer;
        [...ui.options.querySelectorAll('.option')].forEach((option, index) => {
          option.disabled = true;
          if (index === q.a) option.classList.add('correct');
          if (result && !result.correct && index === result.choice) option.classList.add('wrong');
        });
        const correct = !!result?.correct;
        document.getElementById('mainApp')?.setAttribute('data-lumen-state', correct ? 'mastery' : 'corruption');
        const base = correct ? `+${result?.baseXP || 0} XP base, +${result?.baseGold || 0} ouro base.` : '';
        renderLumenAnswerFeedback(correct, base +
          ((isCharacterPilot() || state.classBenefits) ? _pilotAnswerFeedback(result) : ''));
        setLumenEvidenceAvailable(true);
        ui.nextBtn.classList.remove('hidden');
        ui.dockNextBtn?.classList.remove('disabled');
      }
      _renderCampaignQuestionRevisionNotice(wasAnswered);
      if (window.NQGuestJourney?.active) window.NQGuestJourney.question();
      // Só a jornada visível pode reposicionar a janela. O fim do baralho
      // também prepara a próxima carta enquanto outro modo está aberto.
      const campaignSurface = document.getElementById('mainApp');
      if (!wasAnswered && window.scrollY > 0 && campaignSurface && !campaignSurface.hidden &&
          !campaignSurface.inert && !campaignSurface.classList.contains('hidden')) {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
      if (!isProgressSandbox() && (isCharacterPilot() || !!state.classBenefits || !!q._answerPresentation) &&
          !_normalJourneyStaging && !restoringPilot && !wasAnswered && !_doSaveGame()) {
        _stopLocalJourney(); _reloadJourneyCollections(); refreshWelcomeSave();
        _toast('Não foi possível gravar a pergunta. Retome a jornada salva.', 'warning', 6000);
      }
      } finally { _normalJourneyStaging = previousRenderStaging; }
    }

    function flagQuestion() {
      const q = state.current;
      if (!q) return;
      document.getElementById('flagPopup')?.remove();
      const qNum = q.id || '?';
      const qText = (q.q || '').substring(0, 300);
      const popup = document.createElement('div');
      popup.id = 'flagPopup';
      popup.className = 'nqnarr-overlay nqflag-overlay';
      popup._flagBinding = _captureJourneyBinding();
      const categories = [['resposta_incorreta','Resposta incorreta'], ['desatualizada','Desatualizada'], ['ambigua','Ambígua'], ['erro_texto','Erro de texto'], ['outra','Outra']];
      popup.innerHTML = `
        <section class="nqnarr-card nqflag-card" aria-labelledby="nqFlagTitle">
          <div class="nqnarr-reading" role="region" tabindex="0" aria-label="Questão e relato de erro">
            <p class="nqnarr-chapter">Revisão da questão</p>
            <h2 id="nqFlagTitle">Sinalizar erro na questão</h2>
            <div class="nqflag-question">
              <p class="nqflag-ref">Questão #${escapeHtml(String(qNum))} · trecho do enunciado</p>
              <blockquote>${escapeHtml(qText)}</blockquote>
            </div>
            <fieldset class="nqflag-fields">
              <legend>Tipo de problema</legend>
              <div class="nqflag-categories" id="flagCategoryChips">
                ${categories.map(([value,label],i) => `<label class="nqflag-category"><input type="radio" name="nqFlagCategory" value="${value}" ${i === 0 ? 'checked' : ''}><span>${label}</span></label>`).join('')}
              </div>
            </fieldset>
            <label class="nqflag-comment-label" for="flagComment">Descreva o problema</label>
            <textarea id="flagComment" class="nqflag-comment" rows="3" placeholder="Ex: A alternativa B está incorreta pois... / O gabarito deveria ser..." aria-describedby="nqFlagHint"></textarea>
            <p class="nqflag-hint" id="nqFlagHint">Para “Outra”, descreva o problema com pelo menos 10 caracteres.</p>
          </div>
          <footer class="nqnarr-footer nqflag-footer">
            <div id="flagStatus" class="flag-status" role="status" aria-live="polite"></div>
            <button class="nqflag-cancel" data-remove-id="flagPopup">Cancelar</button>
            <button class="nqnarr-primary" data-action="submitFlag" data-arg="${qNum}" id="flagSendBtn">Enviar</button>
          </footer>
        </section>`;
      document.body.appendChild(popup);
      nqDialogo(popup);
      // popup.addEventListener('click', e => { if(e.target===popup) popup.remove(); });
      const commentInput = popup.querySelector('#flagComment');
      const initialFocus = document.activeElement;
      setTimeout(() => {
        if (popup.isConnected && document.getElementById('flagPopup') === popup &&
            _matchesJourneyBinding(popup._flagBinding) &&
            (document.activeElement === initialFocus || document.activeElement === document.body)) {
          commentInput?.focus({ preventScroll: true });
          commentInput?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
        }
      }, 100);
    }

    async function submitFlag(qNum) {
      const popup = document.getElementById('flagPopup');
      const btn = popup?.querySelector('#flagSendBtn');
      const status = popup?.querySelector('#flagStatus');
      if (!popup || !btn || !status || btn.getAttribute('aria-disabled') === 'true') return;
      const isCurrent = () => popup.isConnected && document.getElementById('flagPopup') === popup &&
        _matchesJourneyBinding(popup._flagBinding);
      if (!isCurrent()) return;
      const comment = (popup.querySelector('#flagComment')?.value || '').trim();
      const selectedCat = popup.querySelector('#flagCategoryChips input:checked')?.value || 'outra';
      const catLabels = { resposta_incorreta:'Resposta incorreta', desatualizada:'Desatualizada', ambigua:'Ambígua', erro_texto:'Erro de texto', outra:'Outra' };
      const catLabel = catLabels[selectedCat] || 'Outra';
      const q = state.current;
      const qText = (q?.q || '').substring(0, 500);

      if (selectedCat === 'outra' && comment.length < 10) {
        status.className = 'flag-status flag-status--error';
        status.textContent = '❌ Para "Outra", descreva o problema (mín. 10 caracteres).';
        return;
      }
      if (!navigator.onLine) {
        status.className = 'flag-status flag-status--error';
        status.textContent = '📵 Sem conexão. Verifique sua rede e tente novamente.';
        return;
      }

      // Keep the submit action focused while guarding every repeated activation.
      btn.setAttribute('aria-disabled', 'true');
      btn.textContent = 'Enviando...';
      status.className = 'flag-status flag-status--pending';
      status.textContent = 'Aguardando confirmação do envio…';

      const body = {
        subject: `[NefroQuest] ${catLabel} — Questão #${qNum}`,
        message:
          `Questão #${qNum}\n\n` +
          `Tipo: ${catLabel}\n\n` +
          `ENUNCIADO:\n"${qText}"\n\n` +
          `COMENTÁRIO DO JOGADOR:\n${comment || '(sem comentário adicional)'}`,
      };

      // One deadline covers session lookup, delivery and response body. Aborting
      // a request does not prove that the server did not receive the report.
      const controller = new AbortController();
      let deadlineTimer;
      const deadline = new Promise((_, reject) => {
        deadlineTimer = setTimeout(() => {
          controller.abort();
          reject(new Error('Report confirmation timed out'));
        }, 30000);
      });
      const waitFor = operation => Promise.race([operation, deadline]);
      try {
        // Headers de auth obrigatórios (verify_jwt): sem apikey/Authorization o
        // Supabase rejeita com 401 antes de chegar na função. Quando logado,
        // envia o JWT da sessão (passa no verify_jwt mesmo que a função exija);
        // visitante cai na publishable key (requer verify_jwt=false na função).
        const _supaKey = (window.NQ_CONFIG && window.NQ_CONFIG.SUPA_KEY)
          || (typeof SUPA_KEY !== 'undefined' ? SUPA_KEY : '');
        let _authToken = _supaKey;
        try {
          const _sess = await waitFor((typeof _supaClient !== 'undefined' ? _supaClient : null)?.auth?.getSession());
          _authToken = _sess?.data?.session?.access_token || _supaKey;
        } catch (err) { if (controller.signal.aborted) throw err; }
        if (!isCurrent()) return;
        const res = await waitFor(fetch(`${SUPA_URL}/functions/v1/send-flag`, {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            apikey: _supaKey,
            Authorization: `Bearer ${_authToken}`,
          },
          body: JSON.stringify(body),
        }));
        let data = {};
        try { data = await waitFor(res.json()); } catch (err) { if (controller.signal.aborted) throw err; }
        if (!isCurrent()) return;
        if (res.ok && data.success) {
          status.className = 'flag-status flag-status--success';
          status.textContent = '✅ Erro enviado! Obrigado pelo feedback.';
          setTimeout(() => { if (isCurrent()) popup.remove(); }, 2000);
          log('🚩 Erro na questão #' + qNum + ' sinalizado com sucesso!');
        } else {
          // Mostra o motivo real para diagnosticar (config/auth/serviço de e-mail).
          const code = res.status;
          const reason = (data && (data.error || data.message)) || '';
          let hint = 'Tente novamente em instantes.';
          if (code === 401 || code === 403) hint = 'Autenticação recusada pelo servidor.';
          else if (code === 500 && /config/i.test(reason)) hint = 'Serviço de e-mail não configurado (WEB3FORMS_KEY).';
          else if (code === 502) hint = 'Serviço de e-mail rejeitou o envio.';
          else if (code === 429) hint = 'Muitos envios em pouco tempo. Tente de novo mais tarde.';
          status.className = 'flag-status flag-status--error';
          status.textContent = `❌ Falha ao enviar (${code}). ${hint}`;
          btn.removeAttribute('aria-disabled');
          btn.textContent = '📧 Enviar';
          _track('error_flag_submit', { status: code, reason });
        }
      } catch (err) {
        if (!isCurrent()) return;
        // Erro de rede / função inexistente / CORS bloqueado.
        status.className = 'flag-status flag-status--error';
        status.textContent = controller.signal.aborted
          ? 'Não foi possível confirmar o envio. Seu texto foi mantido. Você pode tentar novamente.'
          : '❌ Falha de conexão com o servidor. Verifique sua rede.';
        btn.removeAttribute('aria-disabled');
        btn.textContent = '📧 Enviar';
        _track('error_flag_submit', { msg: String(err) });
      } finally {
        clearTimeout(deadlineTimer);
      }
    }

    const MAX_LEVEL = 10;
    function projectSavedProgress(save) {
      return window.NQProgression.fromSave(save, (Number(save.maxLives) || 3) + _equipLifeBonus(save.equipment || {}));
    }
    window.projectSavedProgress = projectSavedProgress;
    function xpForLevel(lv) {
      // xpToNext = 200 * 1.15^(lv-1), garante ~10 questões no nível 1
      return window.NQProgression.costForLevel(lv);
    }
    // Teto de nível conforme o progresso (correctTotal). Garante que o nível
    // máximo (10) só é atingido em 90 acertos — exatamente quando a batalha do
    // boss começa (BOSS_START_CORRECT=90), 10 questões antes da vitória (100).
    // Cadência: 1 nível a cada 10 acertos (L1 em 0, L2 em 10, … L10 em 90).
    // O XP continua preenchendo a barra dentro de cada nível, mas não permite
    // ultrapassar o teto do progresso — evita "subir nível fácil demais".
    function levelCapForCorrect(correctTotal) {
      return window.NQProgression.levelCapForCorrect(correctTotal);
    }
    function levelCapForProgress() {
      return levelCapForCorrect(state.correctTotal || 0);
    }
    window.xpForLevel = xpForLevel;
    window.levelCapForCorrect = levelCapForCorrect;
    function gainXP(x){
      const next = window.NQProgression.advance(state, x);
      const initialLevel = state.level;
      let extraLives = 0;
      state.xp = next.xp;
      for (let level = initialLevel + 1; level <= next.level; level++) {
        state.level = level;
        state.xpToNext = xpForLevel(level);
        state.extraLifeGiven = false;
        extraLives += checkExtraLife(false);
        const difficulty = state.difficulty;
        const announce = () => {
          _track('level_up', { level, difficulty });
        };
        if (_pilotAnswerTransaction) _afterCharacterCommit(announce);
        else announce();
      }
      state.xpToNext = next.xpToNext;
      if (extraLives) announceExtraLife(extraLives);
      return next.levelsGained;
    }

    function allItemsMaxed(){
      // Verifica se todos os 6 slots têm qualquer item legendary equipado
      const slots = ['helmet', 'glove', 'armor', 'weapon', 'relic', 'boot'];
      return slots.every(slot => state.equipment[slot]?.rar === 'legendary');
    }

     function _markObtained(name){
      if(!Array.isArray(state.obtainedItems)) state.obtainedItems=[];
      if(!state.obtainedItems.includes(name)) state.obtainedItems=[...state.obtainedItems,name];
    }

     function rollItem(diff,luck,registrar=true){
      // Itens já vistos (equipados ou obtidos antes) nunca devem repetir
      const equipped = Object.values(state.equipment).map(e=>e.n);
      const obtained = Array.isArray(state.obtainedItems) ? state.obtainedItems : [];
      const seen = new Set([...equipped, ...obtained]);

      // Tentar até 20 vezes respeitando a raridade sorteada, sem repetir
      for(let attempt=0; attempt<20; attempt++){
        const slots=Object.keys(items),slot=slots[Math.floor(Math.random()*slots.length)];
        const bonus=Math.min(2,Math.floor((luck+diff)/8));
        const pool=[...rarityWeight,...(bonus?["rare","epic"].slice(0,bonus):[])];
        const rar=pool[Math.floor(Math.random()*pool.length)];
        const cand=items[slot].filter(i=>i.rar===rar && !seen.has(i.n));
        if(cand.length>0){
          const item=cand[Math.floor(Math.random()*cand.length)];
          if(registrar) _markObtained(item.n);
          return{slot,item:{...item}};
        }
      }
      // Fallback: qualquer item ainda não visto, em qualquer slot/raridade
      const fresh=[];
      Object.keys(items).forEach(slot=>{
        items[slot].forEach(i=>{ if(!seen.has(i.n)) fresh.push({slot,item:i}); });
      });
      if(fresh.length>0){
        const pick=fresh[Math.floor(Math.random()*fresh.length)];
        if(registrar) _markObtained(pick.item.n);
        return {slot:pick.slot,item:{...pick.item}};
      }
      // Pool de 23 itens esgotado: libera repetição (somente o que não está equipado)
      // Notifica o jogador uma única vez para que ele saiba que coletou tudo.
      if(registrar && !state.allItemsCollectedNotified){
        state.allItemsCollectedNotified = true;
        try { log('🏆 Você coletou todos os equipamentos do reino! Forjas agora podem repetir itens.'); } catch {}
        try { if (typeof _toast === 'function') _toast('🏆 Coleção completa! Todos os 23 equipamentos já foram forjados.', 'success', 5000); } catch {}
        try { _track('all_items_collected', { correctTotal: state.correctTotal }); } catch {}
      }
      const allFree=[];
      Object.keys(items).forEach(slot=>{
        items[slot].forEach(i=>{ if(!equipped.includes(i.n)) allFree.push({slot,item:i}); });
      });
      const finalPool = allFree.length>0 ? allFree : Object.keys(items).map(slot=>({slot,item:items[slot][0]}));
      const finalPick=finalPool[Math.floor(Math.random()*finalPool.length)];
      return {slot:finalPick.slot,item:{...finalPick.item},collectionComplete:true};
    }

    const _rarSellVal = {common:20,uncommon:40,rare:80,epic:150,legendary:300};
    const _rarLabel = {common:'Comum',uncommon:'Incomum',rare:'Raro',epic:'Épico',legendary:'Lendário',mythic:'Mítico'};
    function _itemSellVal(it){ return _rarSellVal[it.rar]||20; }

    /* Decisão curta no meio da jornada (baú de equipamento, minigame): continua
     * sendo diálogo, mas com o padrão da Forja — o recém-obtido em destaque com
     * selo "Novo", uma frase que resume os atributos e botões com os nomes.
     * Antes, os dois cartões tinham o mesmo peso e os botões diziam só
     * "SUBSTITUIR" / "MANTER ATUAL". Também não havia papel de diálogo, foco
     * inicial nem foco contido: o Tab escapava para a jornada por trás. */
    function showEquipComparePopup(slot, oldItem, newItem, onReplace, onKeep) {
      const binding = _captureJourneyBinding();
      document.getElementById('equipCompareOverlay')?.remove();
      const origem = document.activeElement;
      const overlay = document.createElement('div');
      overlay.className = 'equip-compare-overlay';
      overlay.id = 'equipCompareOverlay';
      const atributos = [['atk', 'Ataque'], ['def', 'Defesa'], ['kno', 'Conhecimento'], ['luck', 'Sorte']];
      const identidade = (item, novo) => {
        const arte = getItemIcon(item.n, slot);
        return `<article class="nqec-item ${novo ? 'nqec-new' : 'nqec-current'}" data-rarity="${escapeHtml(item.rar)}">
          <div class="nqec-art">${arte ? `<img src="${escapeHtml(arte)}" alt="">` : `<span aria-hidden="true">${_TEMP_SLOT_EMOJI[slot] || '·'}</span>`}</div>
          <div><small>${novo ? 'Novo equipamento' : 'Equipado agora'}</small><h3>${escapeHtml(item.n)}</h3><span class="nqec-rarity">${_rarLabel[item.rar] || escapeHtml(item.rar)}</span>
            ${_efeitoEquipamento(item)}
          </div>
        </article>`;
      };
      overlay.innerHTML = `
        <div class="equip-compare-card nq-comparar" role="dialog" aria-modal="true" aria-labelledby="ecpTitulo" aria-describedby="ecpResumo">
          <div class="nqec-scroll" tabindex="0" role="region" aria-label="Comparação dos equipamentos">
            <p class="nqec-intro">Equipamento encontrado</p>
            <h2 id="ecpTitulo">Escolha ${slot === 'helmet' || !slotLabels[slot] ? 'seu' : 'sua'} ${escapeHtml((slotLabels[slot] || 'equipamento').toLowerCase())}</h2>
            <p id="ecpResumo">Escolha qual fica com você. O outro será convertido em ouro.</p>
            <div class="nqec-items">${identidade(oldItem, false)}${identidade(newItem, true)}</div>
            <table class="nqec-comparison"><caption>O que muda ao equipar · ${escapeHtml(slotLabels[slot] || slot)}</caption>
              <thead><tr><th scope="col">Atributo</th><th scope="col">Atual</th><th scope="col">Novo</th><th scope="col">Diferença</th></tr></thead>
              <tbody>${atributos.map(([key, label]) => {
                const atual = oldItem[key] || 0; const novo = newItem[key] || 0; const diferenca = novo - atual;
                return `<tr><th scope="row">${label}</th><td data-label="Atual">${atual}</td><td data-label="Novo">${novo}</td><td data-label="Diferença" class="${diferenca > 0 ? 'nqec-gain' : diferenca < 0 ? 'nqec-loss' : 'nqec-equal'}">${diferenca > 0 ? '+' : ''}${diferenca}</td></tr>`;
              }).join('')}</tbody>
            </table>
            <p class="nqec-verdict">${_forjaVeredito(newItem, oldItem)} Os valores acima são os bônus de cada equipamento.</p>
          </div>
          <footer class="nqec-footer"><div class="nqec-actions">
            <button type="button" class="btn gold" id="ecpReplace" aria-label="Equipar novo: ${escapeHtml(newItem.n)}; vender ${escapeHtml(oldItem.n)} por ${_itemSellVal(oldItem)} de ouro">Equipar novo<span>Vender atual por ${_itemSellVal(oldItem)} de ouro</span></button>
            <button type="button" class="btn sec" id="ecpKeep" aria-label="Manter atual: ${escapeHtml(oldItem.n)}; vender ${escapeHtml(newItem.n)} por ${_itemSellVal(newItem)} de ouro">Manter atual<span>Vender novo por ${_itemSellVal(newItem)} de ouro</span></button>
          </div><p class="nqec-note">Escolha um equipamento para continuar.</p></footer>
        </div>`;
      document.body.appendChild(overlay);
      const dialogo = overlay.querySelector('[role="dialog"]');
      const botoes = [...overlay.querySelectorAll('.nqec-scroll, button')];
      // A decisão é obrigatória (o item já foi obtido): sem Escape, e o Tab
      // circula entre a comparação e as duas escolhas.
      dialogo.addEventListener('keydown', e => {
        e.stopPropagation();
        if (e.key !== 'Tab') return;
        const i = botoes.indexOf(document.activeElement);
        const proximo = botoes[(i + (e.shiftKey ? -1 : 1) + botoes.length) % botoes.length];
        e.preventDefault();
        proximo.focus();
      });
      const decidir = acao => () => {
        overlay.remove();
        if (!_matchesJourneyBinding(binding)) return;
        acao();
        if (origem instanceof HTMLElement && origem.isConnected) origem.focus({ preventScroll: true });
      };
      overlay.querySelector('#ecpReplace').onclick = decidir(onReplace);
      overlay.querySelector('#ecpKeep').onclick = decidir(onKeep);
      overlay.querySelector('#ecpReplace').focus({ preventScroll: true });
    }

    /* `decidir` mostra a escolha Substituir/Manter. Por padrão é o popup de
     * comparação; a página da Forja passa a sua própria, no fluxo. */
    function equipOrSell(slot, item, onDone, decidir = showEquipComparePopup) {
      const binding = _captureJourneyBinding();
      item = { ...item };
      let resolvido = false;
      const currentItem = state.equipment[slot];
      if (!currentItem || currentItem.n === 'Vazio') {
        // Baú e Julgamento mantêm o salvamento normal da jornada. No Piloto,
        // a recompensa precisa passar pela transação do progresso isolado.
        if (isCharacterPilot()) {
          if (!_forjaTransacao(() => { _equipJourneyItem(slot, item); })) return;
        } else _equipJourneyItem(slot, item);
        const msg = `⬆️ Equipou **${item.n}** (${_rarLabel[item.rar] || item.rar}) no slot ${slotLabels[slot]||slot}.`;
        if (onDone) onDone(msg, { choice: 'equip' });
        renderHUD(); updateBadges(); saveGame();
        return;
      }
      
      decidir(slot, currentItem, item,
        () => {
          if (resolvido || !_matchesJourneyBinding(binding)) return;
          resolvido = true;
          const val = _itemSellVal(currentItem);
          if (isCharacterPilot()) {
            if (!_forjaTransacao(() => {
              _stateData.gold += val;
              _equipJourneyItem(slot, item);
            })) return;
          } else {
            state.gold += val;
            _equipJourneyItem(slot, item);
          }
          const msg = `⬆️ ${slotLabels[slot]}: **${currentItem.n}** → **${item.n}**. ${currentItem.n} convertido em ${val}💰.`;
          if (onDone) onDone(msg, { choice: 'equip', previous: currentItem });
          renderHUD(); updateBadges(); saveGame();
        },
        () => {
          if (resolvido || !_matchesJourneyBinding(binding)) return;
          resolvido = true;
          const val = _itemSellVal(item);
          if (isCharacterPilot()) {
            if (!_forjaTransacao(() => { _stateData.gold += val; })) return;
          } else state.gold += val;
          const msg = `💰 ${item.n} (${_rarLabel[item.rar] || item.rar}) vendido por ${val}💰 — ${slotLabels[slot]} atual mantida.`;
          if (onDone) onDone(msg, { choice: 'sell', previous: currentItem });
          renderHUD(); updateBadges(); saveGame();
        }
      );
    }


    // Reinicia uma animação de CSS: tirar e pôr a classe no mesmo quadro não repete.
    function _pulsar(el, classe) {
      if (!el) return;
      el.classList.remove(classe);
      void el.offsetWidth;
      el.classList.add(classe);
    }

    // A sequência ganha peso a partir de 3 acertos, quando o multiplicador começa.
    let _sequenciaVista = 0;
    function _renderSequencia() {
      const sequencia = isBossBattle() ? 0 : state.streak;
      const nivel = sequencia >= 10 ? 3 : sequencia >= 5 ? 2 : sequencia >= 3 ? 1 : 0;
      if (nivel) document.body.dataset.nqStreak = nivel;
      else delete document.body.dataset.nqStreak;
      const mult = document.getElementById('msbMult');
      if (mult) mult.textContent = getStreakMultiplier(sequencia).label.replace('.', ',');
      if (nivel && sequencia > _sequenciaVista) {
        _pulsar(document.getElementById('msbStreak'), 'msb-subiu');
        _pulsar(document.getElementById('streak'), 'msb-subiu');
      }
      _sequenciaVista = sequencia;
    }

    function _sentirErro() {
      if (isBossBattle()) return;
      _pulsar(document.getElementById('options'), 'nql-erro');
      _pulsar(document.querySelector('.msb-lives'), 'msb-perdeu');
      _pulsar(document.getElementById('lives'), 'msb-perdeu');
    }

    // No celular o ganho flutuava sobre a explicação; a faixa não cobre o texto.
    let _ganhoTimer = null;
    function _mostrarGanho(texto) {
      const el = document.getElementById('msbGain');
      if (!el || !el.offsetParent) return false;
      el.textContent = texto;
      el.classList.add('is-on');
      clearTimeout(_ganhoTimer);
      _ganhoTimer = setTimeout(() => el.classList.remove('is-on'), 1600);
      return true;
    }

    function showFloatingFeedback(text, isCorrect, x, y, presentationClass = '') {
      try { if (window.NQBossArena?.presentNativeFeedback(text, isCorrect)) return; }
      catch (error) { console.warn('[NQ] Boss feedback skipped', error); }
      const el = document.createElement('div');
      el.className = 'floating-text ' + (isCorrect ? 'correct' : 'wrong') + (presentationClass ? ' ' + presentationClass : '');
      el.textContent = text;
      if (x === undefined || y === undefined) {
        el.style.left = '50%';
        el.style.top = '40%';
      } else {
        el.style.left = x + 'px';
        el.style.top = y + 'px';
      }
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 1600);
      return el;
    }
    window.showFloatingFeedback = showFloatingFeedback;

    function triggerScreenShake() {
      try { if (window.NQBossArena?.active) return; } catch (_) { /* Native feedback remains available. */ }
      const app = document.getElementById('mainApp');
      if (!app) return;
      app.classList.remove('shake-screen');
      void app.offsetWidth; // forçar reflow
      app.classList.add('shake-screen');
      setTimeout(() => {
        app.classList.remove('shake-screen');
      }, 500);
    }
    window.triggerScreenShake = triggerScreenShake;

    function triggerHapticFeedback(type) {
      if (!navigator.vibrate) return;
      try {
        if (type === 'correct') {
          navigator.vibrate([40, 30, 40]);
        } else if (type === 'wrong') {
          navigator.vibrate(300);
        } else if (type === 'levelup') {
          navigator.vibrate([60, 40, 120, 40, 220]);
        }
      } catch (e) {}
    }
    window.triggerHapticFeedback = triggerHapticFeedback;


    // Cosmetic observer only: run after the native answer finishes resolving.
    function _notifyBossArenaOutcome(before, correct, blocked) {
      if (!before) return;
      const event = {
        wasBoss: true, accepted: true, answerIdentity: state.questionAnswer,
        contextEpoch: before.epoch, correct, blocked,
        progressBefore: before.progress, progressAfter: getBossProgress(),
        hpBefore: before.hp, hpAfter: getBossHP(),
        livesBefore: before.lives, livesAfter: state.lives
      };
      try { window.NQBossArena?.prepareOutcome(event); }
      catch (error) { console.warn('[NQ] Boss scene preparation skipped', error); }
      queueMicrotask(() => {
        if (before.epoch !== _progressEpoch) return;
        try {
          window.NQBossArena?.outcome({...event,
            livesAfter: state.lives,
            gameCompleted: !!state.gameCompleted, gameOver: !!state.gameOver
          });
        } catch (error) { console.warn('[NQ] Boss scene update skipped', error); }
      });
    }

    function answer(i,btn){
      if (window.NQGuestJourney?.active && !window.NQGuestJourney.playable()) return;
      if(!state.gameStarted) return;
      if(state.answered) return;
      if(!state.current) return;
      if (!isProgressSandbox() && (_currentQuestionRevision?.historical &&
          _currentQuestionRevision.policy.pending === 'update-required')) return;
      if (!isProgressSandbox() && _requiresQuestionRevisionCatalog() &&
          !_knownPublishedQuestion(state.current, _currentQuestionRevision?.binding)) return;
      const choiceResult = _answerChoice(state.current, i);
      if (!choiceResult) return;
      const pilotAnswer = _beginPilotAnswer(i);
      if (pilotAnswer === false) return;
      let bossArenaBefore = null;
      try {
        if (window.NQBossArena?.active && isBossBattle())
          bossArenaBefore = {epoch: _progressEpoch, progress: getBossProgress(), hp: getBossHP(), lives: state.lives};
      } catch (error) { console.warn('[NQ] Boss presentation capture skipped', error); }
      state.questionAnswer = choiceResult;
      state.answered=true;

      const timeSpent = _questionStartTime > 0 ? Math.floor((Date.now() - _questionStartTime) / 1000) : 0;
      const isCorrect = i === state.current.a;
      const recordsProgress = !isProgressSandbox();
      if (recordsProgress && _guestMode && !authUser && !isCharacterPilot()) {
        state.guestJourneyAnswers = (state.guestJourneyAnswers || 0) + 1;
      }
      document.getElementById('mainApp')?.setAttribute('data-lumen-state', isCorrect ? 'mastery' : 'corruption');
      setLumenEvidenceAvailable(true);
      
      // Tracking de estatísticas
      if (recordsProgress) {
        const answered = state.current;
        _recordCharacterProgress(() => trackQuestionAnswer(answered, isCorrect, timeSpent));
      }

      // Acumular erros da sessão para revisão no fim de partida
      if (recordsProgress && !isCorrect && state.current && typeof _sessionWrongAnswers !== 'undefined') {
        const question = window.NQAnswers?.snapshot(state.current) || JSON.parse(JSON.stringify(state.current));
        const wrong = {...question, chosen:i, authoredChoice:choiceResult.originalChoice,
            selectedOptionId:choiceResult.optionId, answerEventId:pilotAnswer?.eligible ? pilotAnswer.eventId : crypto.randomUUID(),
            ...(_currentQuestionRevision?.binding ? {questionRevisionBinding:_currentQuestionRevision.binding} : {})};
        if (pilotAnswer?.normal) pilotAnswer.prospectiveWrong = wrong;
        _recordCharacterProgress(() => _sessionWrongAnswers.push(wrong));
      }

      // Marcar questão como dominada após resposta correta
      if (recordsProgress && isCorrect && state.current && state.current.id) {
        const qid = state.current.id;
        _recordCharacterProgress(() => {
          _masteredSet.add(qid);
          try { nqProgressStorage().setItem(MASTERED_KEY, JSON.stringify([..._masteredSet])); } catch(e) { console.error('[NQ] saveMastered failed', e); }
        });
      }

      // Desbloquear refs do Grimório ao acertar
      if (recordsProgress && isCorrect && state.current?.r?.length) {
        if (typeof _unlockRefsFromQuestion === 'function') {
          const refs = state.current.r;
          const qid = state.current.id;
          _recordCharacterProgress(() => _unlockRefsFromQuestion(refs, qid));
        }
      }
      const st=total();
      const all=[...ui.options.querySelectorAll('.option')];
      all.forEach(b=>b.disabled=true);
      // Desabilitar o botão que estava focado devolve o foco ao <body>, e nada
      // o recoloca. Medido: depois de responder, document.activeElement é BODY
      // por 2s. Dois efeitos, ambos ruins:
      //  - o leitor de tela perde a posição e precisa navegar do zero até a
      //    explicação, que é justamente o conteúdo pedagógico;
      //  - com o foco no body, um Enter avança a questão. Quem responde com
      //    Enter e reflexivamente aperta de novo PULA a explicação inteira.
      // Mover o foco para o cartão de feedback resolve os dois: o leitor passa
      // a ler a partir do veredito, e o Enter deixa de cair no atalho global.
      _revelouEm = Date.now();
      if (ui.feedback) {
        ui.feedback.setAttribute('tabindex', '-1');
        try { ui.feedback.focus({ preventScroll: true }); } catch (e) { ui.feedback.focus(); }
      }
      const c=state.current.a;
      all[c].classList.add('correct');

      if(i===c){
        state.streak++;
        state.correctTotal++;
        state.chestCorrectCount = (state.chestCorrectCount || 0) + 1;
        if (!window.NQGuestJourney?.active && state.chestCorrectCount >= state.chestTarget) {
          state.chestCorrectCount = 0;
          state.chestTarget = Math.floor(Math.random() * 3) + 5;
          const chestBinding = _captureChestRewardBinding();
          const chestReadyAt = performance.now() + 1200;
          const durableReceipt = _durableChestStore()?.writable ? _durableChestStore().stageChest?.() : null;
          _afterCharacterCommit(() => {
            if (_chestRewardCurrent(chestBinding)) _queueChestReward(chestBinding, chestReadyAt, durableReceipt || Object.freeze({}));
          });
        }
        const sm = getStreakMultiplier(state.streak);
        const baseXp=5+state.current.d*2+Math.min(state.streak,5)*1+Math.floor(st.kno/3);
        let xp=Math.floor(baseXp * sm.mult);
        const baseG=8+state.current.d*3+Math.floor(st.luck/3);
        let g=Math.floor(baseG * sm.mult);
        // Legendary passive: Elmo do Filtrador Supremo +25% gold
        if(state.equipment?.helmet?.n==='Elmo do Filtrador Supremo') g=Math.floor(g*1.25);
        // Legendary passive: Cetro do Néfron Eterno - streak bonus gold
        if(state.equipment?.weapon?.n==='Cetro do Néfron Eterno' && state.streak>=5) g+=30;
        // Legendary synergy: all 6 slots legendary = +20% XP
        const _synergy = legendaryCount()===6;
        if(_synergy) xp=Math.floor(xp*1.2);
        Object.assign(state.questionAnswer, {baseXP:xp, baseGold:g});
        const baseScore=80+state.current.d*15+state.streak*5+st.atk;
        state.score+=Math.floor(baseScore * sm.mult);
        const prevGold = state.gold;
        state.gold+=g;
        const prevLevel = state.level;
        let lv=gainXP(xp);
        if (pilotAnswer?.firstQid) {
          const ledger = state.classBenefits;
          if (ledger.lockedClass === 'nephros' && ledger.xpGranted < 20) {
            const progress = _pilotXPProgress();
            lv += gainXP(1);
            pilotAnswer.xp = Math.max(0, _pilotXPProgress() - progress);
            ledger.xpGranted += pilotAnswer.xp;
          } else if (ledger.lockedClass === 'glomerulus' && ledger.goldGranted < 40) {
            pilotAnswer.gold = Math.min(2, 40 - ledger.goldGranted);
            state.gold += pilotAnswer.gold;
            ledger.goldGranted += pilotAnswer.gold;
          }
        }
        if (!window.NQGuestJourney?.active) checkGoldMilestone(prevGold, !!lv);
        if (pilotAnswer) {
          pilotAnswer.baseXP = xp; pilotAnswer.baseGold = g;
          if (lv) checkExtraLife();
        }
        if (!_commitPilotAnswer(pilotAnswer, true)) return;
        _notifyBossArenaOutcome(bossArenaBefore, true, false);

        if(state.level>=MAX_LEVEL&&legendaryCount()>=2){
          log('👑 Objetivo final desbloqueado! Você está pronto para vencer o Arqui-Nefromante.');
        }
        ui.feedback.className='feedback good';
        const multText = sm.label ? ` (${sm.label})` : '';
        const synergyText = _synergy ? ' ✨+20% sinergia' : '';
        { const _full = escapeHtml(state.current.e || '');
          const consequence = `+${xp} XP${multText}${synergyText}, +${g} ouro.${lv ? ` <strong>Level up x${lv}!</strong>` : ''}${_pilotAnswerFeedback(pilotAnswer)}`;
          if (!renderLumenAnswerFeedback(true, consequence)) {
            ui.feedback.innerHTML = `<strong>✅ Correto!</strong> ${consequence}<br><span class="fb-snip">${_full}</span>`;
          }
          _revealFeedback();
        }
        // Feedback de dano/XP flutuante
        let x, y, rewardPresentation = '';
        if (btn && typeof btn.getBoundingClientRect === 'function') {
          const rect = btn.getBoundingClientRect();
          x = rect.left + rect.width / 2;
          y = rect.top + rect.height / 2;
        }
        // Na Câmara de Conduta, a recompensa volta ao Arsenal Hilar:
        // o ganho clínico alimenta visualmente o personagem sem cobrir a resposta.
        if (!isBossBattle() && window.innerWidth > 768) {
          const loadout = document.querySelector('#mainApp[data-nq-ui="lumen"] .nql-loadout-shell');
          if (loadout && typeof loadout.getBoundingClientRect === 'function') {
            const rect = loadout.getBoundingClientRect();
            x = rect.left + rect.width * .5;
            y = rect.top + rect.height * .79;
            const vitality = loadout.querySelector('#guardianVitality');
            const progress = loadout.querySelector('.nql-hero-progress');
            if (vitality && progress) {
              const livesRect = vitality.getBoundingClientRect();
              const progressRect = progress.getBoundingClientRect();
              const inWindow = bounds => bounds.width > 0 && bounds.height > 0 &&
                bounds.top >= 0 && bounds.bottom <= window.innerHeight &&
                bounds.left >= 0 && bounds.right <= window.innerWidth;
              if (inWindow(livesRect) && inWindow(progressRect) && progressRect.top > livesRect.bottom &&
                  getComputedStyle(vitality).visibility === 'visible' && getComputedStyle(progress).visibility === 'visible') {
                x = progressRect.left + progressRect.width / 2;
                y = (livesRect.bottom + progressRect.top) / 2;
                rewardPresentation = 'nql-arsenal-reward';
              }
            }
          }
        }
        const naFaixa = !isBossBattle() && window.innerWidth <= 768 && _mostrarGanho(`+${xp} XP · +${g} ouro`);
        if (!naFaixa) showFloatingFeedback(`+${xp} XP  +${g}💰`, true, x, y, rewardPresentation);

        // Boss log & damage animation
        if (isBossBattle()) {
          const dmg = Math.floor(st.atk * 8 + st.kno * 5 + state.streak * 5);
          
          // Dano flutuante sobre a imagem do Nefromante
          const bossImg = document.getElementById('arquiBossImgEl');
          let bx, by;
          if (bossImg && typeof bossImg.getBoundingClientRect === 'function') {
            const rect = bossImg.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              bx = rect.left + rect.width / 2 + window.scrollX;
              by = rect.top + rect.height / 2 + window.scrollY;
            }
          }
          if (bx !== undefined && by !== undefined) {
            showFloatingFeedback(`-${dmg} HP`, true, bx, by);
          } else {
            showFloatingFeedback(`-${dmg} HP`, true, x, y);
          }

          const hpBefore = Math.min(100, getBossHP() + 10);
          const hpAfter  = getBossHP();
          
          let attackAction = 'Você atacou';
          const cat = state.current.c || state.current.cat || 'geral';
          if (cat === 'glomerular') attackAction = 'Você conjurou Lâmina dos Glomérulos';
          else if (cat === 'eletrólitos') attackAction = 'Você manipulou a Corrente de Eletrólitos';
          else if (cat === 'acido_base') attackAction = 'Você equilibrou o pH com Feitiço Ácido-Base';
          else if (cat === 'dialise') attackAction = 'Você ativou a Barreira Dialítica';
          else if (cat === 'transplante') attackAction = 'Você canalizou a União de Enxerto HLA';
          else if (cat === 'drc') attackAction = 'Você lançou a Barreira de Retardo de DRC';
          else if (cat === 'lra') attackAction = 'Você mitigou a Injúria Renal Aguda (LRA)';
          else if (cat === 'hipertensao') attackAction = 'Você empunhou o Escudo de Controle Pressórico';
          else if (cat === 'nefropatia_diabetica') attackAction = 'Você anulou a Glicotoxicidade';
          else if (cat === 'litíase') attackAction = 'Você pulverizou os Cálculos Renais';
          else if (cat === 'farmacologia') attackAction = 'Você infundiu Nefroproteção Farmacológica';
          else if (cat === 'infeccao') attackAction = 'Você expurgou a Infecção Urinária';
          else if (cat === 'genetica') attackAction = 'Você decodificou a Síndrome Genética Renal';
          else if (cat === 'uti') attackAction = 'Você estabilizou o Rim Crítico na UTI';
          else attackAction = 'Você atacou com precisão clínica';

          state.bossLog = state.bossLog || [];
          state.bossLog.push({cls:'hit', txt:`⚔️ ${attackAction} e causou <strong>${dmg} de dano!</strong>`});
          state.bossLog.push({cls:'', txt:`HP: ${hpBefore}% → ${hpAfter}%`});
          const loreLines = ['😤 "Fraco demais para derrotar a Azotemia Eterna!"','😠 "Impossível... como você conhece os néfrons?"','😡 "Sua sabedoria me enfraquece... mas não me vencerá!"','😰 "N-não... meu poder está se dissipando!"','💀 "Você... venceu. Mas a Uremia... sempre volta..."'];
          if (state.bossLog.length % 4 === 0) state.bossLog.push({cls:'lore', txt: loreLines[Math.floor(state.bossLog.length/4) % loreLines.length]});
          
          // Animação visual de impacto no Boss
          const bossImgBox = document.querySelector('.battle-boss-side');
          if (bossImgBox) {
            bossImgBox.classList.add('boss-damaged');
            setTimeout(() => bossImgBox.classList.remove('boss-damaged'), 400);
          }
        }
        // Sons e popup de evolução
        if(lv && !window.NQGuestJourney?.active) {
          playSound('levelup');
          triggerHapticFeedback('levelup');
          // Verificar se houve mudança de imagem/título
          const [newClass, newImg, newCls, newTitle] = heroMeta();
          const evolutionEpoch = _progressEpoch;
          const evolutionLevel = state.level;
          setTimeout(() => { if (evolutionEpoch === _progressEpoch && state.gameStarted) showEvolutionPopup(evolutionLevel, newTitle, newImg); }, 600);
          // Verificar vida extra
          if (!pilotAnswer) checkExtraLife();
        } else {
          // A sequência ganha um motivo próprio só quando o multiplicador sobe.
          const newMultiplier = sm.mult > getStreakMultiplier(state.streak - 1).mult;
          playSound(newMultiplier ? 'streak' : 'correct');
          triggerHapticFeedback('correct');
        }
        // Verificar narrativa a cada 5 acertos
        if (!window.NQGuestJourney?.active) checkNarrative();
        // Auto-save após acerto
        saveGame();
        checkGameCompletion();
      } else {
        state.streak=0;
        btn.classList.add('wrong');
        // Tremor de tela e vibrar erro (apenas se for boss)
        if (typeof isBossBattle === 'function' && isBossBattle()) {
          triggerScreenShake();
        }
        triggerHapticFeedback('wrong');

        let x, y;
        if (btn && typeof btn.getBoundingClientRect === 'function') {
          const rect = btn.getBoundingClientRect();
          x = rect.left + rect.width / 2;
          y = rect.top + rect.height / 2;
        }

        // Legendary passive: Armadura da Homeostase Perfeita: DEF 2.0% vs 1.4%
        const defMult = (state.equipment?.armor?.n==='Armadura da Homeostase Perfeita') ? 0.020 : 0.014;
        const shield=Math.min(.50, st.def * defMult);
        let blocked=Math.random()<shield;
        let legendaryBlockMsg = '';
        // Legendary active: Excalibur do Néfron (auto-blocks 1st life loss)
        if(!blocked && state.equipment?.weapon?.n==='Excalibur do Néfron' && !state.legendaryAbilityUsed?.['Excalibur do Néfron']) {
          state.legendaryAbilityUsed['Excalibur do Néfron'] = true;
          blocked = true;
          legendaryBlockMsg = '⚔️ Excalibur do Néfron anulou o dano! (1× por jogo)';
          renderEquip();
        }
        // Legendary active: Armadura Primeva (blocks hit when on last life)
        if(!blocked && state.lives<=1 && state.equipment?.armor?.n==='Armadura Primeva' && !state.legendaryAbilityUsed?.['Armadura Primeva']) {
          state.legendaryAbilityUsed['Armadura Primeva'] = true;
          blocked = true;
          legendaryBlockMsg = '🛡️ Armadura Primeva salvou sua última vida! (1× por jogo)';
          renderEquip();
        }
        // Epic active: Máscara N95 (Segunda Chance — 1º erro não tira vida)
        if(!blocked && state.equipment?.helmet?.n==='Máscara N95' && !state.legendaryAbilityUsed?.['Máscara N95']) {
          state.legendaryAbilityUsed['Máscara N95'] = true;
          blocked = true;
          legendaryBlockMsg = '🧪 Máscara N95: Segunda Chance — seu 1º erro não tirou vida! (1× por jogo)';
          renderEquip();
        }
        if (!blocked && pilotAnswer?.firstQid && state.classBenefits.lockedClass === 'aquaria' && !state.classBenefits.shieldSpent) {
          state.classBenefits.shieldSpent = true;
          pilotAnswer.shield = true;
          blocked = true;
          legendaryBlockMsg = pilotAnswer.normal ? 'Proteção de Aquaria: perda de vida prevenida.'
            : 'Escudo do piloto: perda de vida prevenida.';
        }
        if (!blocked && window.NQGuestJourney?.active && state.lives === 1) {
          blocked = true;
          legendaryBlockMsg = 'O guia protegeu sua última vida.';
        }
        if(!blocked) state.lives--;
        state.score=Math.max(0,state.score-(28-Math.min(20,st.def)));
        if (pilotAnswer) {
          pilotAnswer.blocked = blocked;
          if (state.lives <= 0) {
            const relic = state.equipment?.relic?.n;
            if (relic === 'Ressurreição Plena' && !state.legendaryAbilityUsed?.[relic]) {
              state.legendaryAbilityUsed[relic] = true;
              state.lives = effectiveMaxLives();
              pilotAnswer.revive = 'mythic';
            } else if (relic === 'Amuleto do Rim Imortal' && !state.legendaryAbilityUsed?.[relic]) {
              state.legendaryAbilityUsed[relic] = true;
              state.lives = 1;
              pilotAnswer.revive = 'amulet';
            }
          }
        }
        if (!_commitPilotAnswer(pilotAnswer, false)) return;
        _notifyBossArenaOutcome(bossArenaBefore, false, blocked);

        let lx, ly;
        const livesEl = document.getElementById('lives') || document.getElementById('msbLivesIcons');
        if (livesEl && typeof livesEl.getBoundingClientRect === 'function') {
          const rect = livesEl.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            lx = rect.left + rect.width / 2 + window.scrollX;
            ly = rect.top + rect.height / 2 + window.scrollY;
          }
        }
        if (lx === undefined || ly === undefined) {
          lx = x;
          ly = y;
        }

        if (blocked) {
          showFloatingFeedback('🛡️ Absorvido', true, lx, ly);
        } else {
          showFloatingFeedback('-1 ❤️', false, lx, ly);
          _sentirErro();
        }

        ui.feedback.className='feedback bad';
        { const _prefix = legendaryBlockMsg || (blocked ? '🛡️ Errou, mas sua defesa absorveu.' : '❌ Incorreta.');
          const _full2 = escapeHtml(state.current.e || '');
          if (!renderLumenAnswerFeedback(false, (legendaryBlockMsg || blocked ? escapeHtml(_prefix) : '') + _pilotAnswerFeedback(pilotAnswer))) {
            ui.feedback.innerHTML = `<strong>${escapeHtml(_prefix)}</strong><br><span class="fb-snip">${_full2}</span>`;
          }
          _revealFeedback();
        }
        if (recordsProgress) renderErrorReflection(state.current.id, choiceResult.originalChoice);
        log('⚠️ Você falhou nessa questão. Ajuste a estratégia e continue.');
        playSound('wrong');
        // Boss log para erro
        if (isBossBattle()) {
          state.bossLog = state.bossLog || [];
          state.bossLog.push({cls:'miss', txt:`❌ Resposta errada!`});
          if (blocked) {
            if (legendaryBlockMsg) {
              state.bossLog.push({cls:'lore', txt: `${legendaryBlockMsg}`});
            } else {
              state.bossLog.push({cls:'lore', txt: `🛡️ O dano foi bloqueado!`});
            }
          } else {
            state.bossLog.push({cls:'miss', txt:`💥 O Nefromante contra-atacou!`});
            // Animação de dano no Herói (painel esquerdo)
            const leftPanel = document.querySelector('.panel.left');
            if (leftPanel) {
              leftPanel.classList.add('player-damaged');
              setTimeout(() => leftPanel.classList.remove('player-damaged'), 500);
            }
          }
        }
        saveGame();
        // Oráculo button: set journey question context for mentor, show button
        if (!window.NQGuestJourney?.active && typeof window.setMentorQuestion === 'function') {
          window.setMentorQuestion(_mentorJourneyQuestion());
        }
        if (!window.NQGuestJourney?.active && ui.oraculoBtn) ui.oraculoBtn.classList.remove('hidden');
      }

      if (recordsProgress && !pilotAnswer) {
        _incrementQuestionsAnswered();
        _checkPromoBanner();
      }
      // ── Analytics: question answered ──
      if (recordsProgress) {
        _track('question_answered', {
          correct: i === state.current.a,
          difficulty: state.current.d,
          is_boss: isBossBattle(),
          boss_progress: isBossBattle() ? getBossProgress() : undefined,
          streak: state.streak,
          level: state.level,
        });
      }
      renderHUD();
      updateBadges();
      if(state.lives<=0 || pilotAnswer?.revive) {
        // Mythic active: Ressurreição Plena - revive com VIDA CHEIA (prioridade sobre o Amuleto)
        const hasMythicRevive = state.equipment?.relic?.n === 'Ressurreição Plena';
        if(pilotAnswer?.revive === 'mythic' || (hasMythicRevive && !state.legendaryAbilityUsed?.['Ressurreição Plena'])) {
          state.legendaryAbilityUsed['Ressurreição Plena'] = true;
          state.lives = effectiveMaxLives();
          renderEquip();
          const mrev = document.createElement('div');
          mrev.style.cssText='position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:9990;background:linear-gradient(135deg,#1a1a2a,#3a3050);border:2px solid #fff;border-radius:16px;padding:24px 28px;text-align:center;animation:scaleIn 0.4s;box-shadow:0 0 60px rgba(255,255,255,0.4);';
          mrev.innerHTML='<div style="font-size:2rem;margin-bottom:8px">👑</div><div style="color:#fff;font-family:Cinzel,serif;font-size:1rem;margin-bottom:6px">Ressurreição Plena</div><div style="color:#e8e8f0;font-size:0.82rem">Você renasceu com VIDA CHEIA!<br><span style="color:#94a3b8;font-size:0.72rem">(1× por jogo)</span></div>';
          document.body.appendChild(mrev);
          setTimeout(()=>mrev.remove(), 3000);
          renderHUD(); saveGame(); return;
        }
        // Legendary active: Amuleto do Rim Imortal - revive once
        const hasAmulet = state.equipment?.relic?.n === 'Amuleto do Rim Imortal';
        if(pilotAnswer?.revive === 'amulet' || (hasAmulet && !state.legendaryAbilityUsed?.['Amuleto do Rim Imortal'])) {
          state.legendaryAbilityUsed['Amuleto do Rim Imortal'] = true;
          state.lives = 1;
          renderEquip();
          const revNotif = document.createElement('div');
          revNotif.style.cssText='position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:9990;background:linear-gradient(135deg,#1a0a2a,#2a1040);border:2px solid var(--gold);border-radius:16px;padding:24px 28px;text-align:center;animation:scaleIn 0.4s;box-shadow:0 0 50px rgba(255,215,0,0.3);';
          revNotif.innerHTML='<div style="font-size:2rem;margin-bottom:8px">💜</div><div style="color:var(--gold);font-family:Cinzel,serif;font-size:1rem;margin-bottom:6px">Amuleto do Rim Imortal</div><div style="color:#c8d8f0;font-size:0.82rem">Você foi revivido com 1 vida!<br><span style="color:#64748b;font-size:0.72rem">(1× por jogo)</span></div>';
          document.body.appendChild(revNotif);
          setTimeout(()=>revNotif.remove(), 3000);
          renderHUD(); saveGame(); return;
        }
        finishGame();
      } else if (_needsJourneyPremiumCheck()) {
        _showJourneyPremiumCheck();
      } else {
        ui.nextBtn.classList.remove('hidden');
        if (ui.dockNextBtn) {
          ui.dockNextBtn.classList.remove('disabled');
          ui.dockNextBtn.classList.add('dock-next-ready');
          setTimeout(() => ui.dockNextBtn.classList.remove('dock-next-ready'), 600);
        }
        // ── Confronto Final: atualiza barra de HP, estrelas e botão ──
        updateBossUI();
        animateLastBossStar();
        // Botão mantém o título normal ("Próxima Carta") também no Confronto Final.
        if (isBossBattle()) ui.nextBtn.textContent = 'Próxima pergunta';
      }

      if (typeof checkAchievements === 'function') {
        checkAchievements();
      }

      if (window.NQGuestJourney?.active) window.NQGuestJourney.answered();
      if (recordsProgress) {
        const answeredQuestion = state.current;
        const answerBinding = _captureJourneyBinding();
        setTimeout(() => {
          if (_matchesJourneyBinding(answerBinding) && state.answered && state.current === answeredQuestion) renderQuestionRatingUI();
        }, 50);
      }
    }

    // ── Avaliação 5★ por questão (qualidade + aprendizado) ──────────────
    // Comportamento: estrelas escuras → preenchem ao passar o mouse (amarelo
    // para qualidade, azul para aprendizado) → cor fixada ao clicar.
    // A escolha fica local até o envio diferido ao avançar ou sair da página;
    // falhas ficam pendentes e uma nova tentativa exige ação explícita.
    const RATING_COLOR = { quality: '#fbbf24', learning: '#38bdf8' };
    const RATING_DARK = 'rgba(255,255,255,0.22)';
    let _pendingRating = null; // saved means no fresh edit is awaiting the normal flush.
    const _ratingInFlight = new Map();

    function _readQuestionRatingStore() {
      try {
        const records = JSON.parse(localStorage.getItem('nefroquest-rated-questions') || '{}');
        return records && typeof records === 'object' && !Array.isArray(records) ? records : {};
      } catch { return {}; }
    }

    function _questionRatingPrefix(owner) { return 'scope:' + JSON.stringify(owner) + ':'; }

    function _readQuestionRatings(owner = _currentSaveOwner()) {
      const store = _readQuestionRatingStore(), records = {};
      const prefix = _questionRatingPrefix(owner);
      // Unowned historical notes remain read-only until a fresh choice. They
      // do not authorize a retry, and another account's pending notes stay out.
      for (const [qid, record] of Object.entries(store)) {
        if (!qid.startsWith('scope:') && record && typeof record === 'object' &&
            (!Object.prototype.hasOwnProperty.call(record, 'owner') || record.owner === owner)) records[qid] = record;
      }
      for (const [key, record] of Object.entries(store)) {
        if (key.startsWith(prefix) && record?.owner === owner) records[key.slice(prefix.length)] = record;
      }
      return records;
    }

    function _writeQuestionRatings(records, owner = _currentSaveOwner()) {
      const store = _readQuestionRatingStore(), prefix = _questionRatingPrefix(owner);
      for (const [qid, record] of Object.entries(records)) {
        if (record?.owner === owner) store[prefix + qid] = record;
      }
      // Keep the existing top-level key so logout/reset retain their cleanup
      // contract while edits from different accounts cannot replace each other.
      try { localStorage.setItem('nefroquest-rated-questions', JSON.stringify(store)); } catch {}
    }

    function _ratingRequestKey(owner, qid) { return JSON.stringify([owner, String(qid)]); }

    function _paintQuestionRatingDelivery() {
      const pending = _pendingRating;
      const panel = document.getElementById('qRatingContainer');
      if (!pending || !panel || panel.dataset.qid !== String(pending.qid) ||
          !_matchesJourneyBinding(pending.binding)) return;
      const status = panel.querySelector('#nqlRatingDeliveryStatus');
      const retry = panel.querySelector('[data-action="_retryQuestionRating"]');
      const record = _readQuestionRatings()[pending.qid];
      retry.hidden = true;
      status.hidden = false;
      if (!pending.saved) {
        status.textContent = pending.quality > 0 && pending.learning > 0
          ? 'Suas notas serão enviadas ao avançar.' : 'Escolha as duas notas para enviar sua avaliação.';
      } else if (record?.delivery === 'pending') {
        if (record.owner !== _currentSaveOwner()) {
          status.textContent = 'Há uma avaliação pendente de outra conta.';
        } else {
          const busy = _ratingInFlight.has(_ratingRequestKey(record.owner, pending.qid));
          status.textContent = busy ? 'Há uma avaliação em andamento.'
            : 'Não foi possível confirmar o envio. Sua avaliação foi mantida.';
          retry.hidden = false;
          retry.disabled = busy;
        }
      } else if (record?.delivery === 'confirmed' && record.owner === _currentSaveOwner()) {
        status.textContent = 'Avaliação enviada.';
      } else if (record) {
        // Legacy records do not prove a remote acknowledgement or authorize a retry.
        status.textContent = 'Notas mantidas.';
      } else {
        status.textContent = '';
        status.hidden = true;
      }
    }

    window._retryQuestionRating = async function(button) {
      const panel = button?.closest('#qRatingContainer');
      const pending = _pendingRating;
      if (!panel?.isConnected || button.disabled || !pending || !pending.saved ||
          panel !== document.getElementById('qRatingContainer') || !_matchesJourneyBinding(pending.binding)) return;
      const record = _readQuestionRatings()[pending.qid];
      if (record?.delivery !== 'pending' || record.owner !== _currentSaveOwner() ||
          _ratingInFlight.has(_ratingRequestKey(record.owner, pending.qid))) return;
      await submitQuestionRating(pending.qid, pending.qtext, record.quality, record.learning, pending.binding);
      if (!button.isConnected || !_matchesJourneyBinding(pending.binding) || !panel.getClientRects().length ||
          panel.closest('[hidden], [inert]') ||
          (document.activeElement !== button && document.activeElement !== document.body)) return;
      const target = button.hidden ? panel.querySelector('#nqlRatingDeliveryStatus') : button;
      target?.focus({ preventScroll: true });
    };

    async function flushPendingRating() {
      if (isProgressSandbox() || isCharacterPilot()) {
        _pendingRating = null;
        return;
      }
      const p = _pendingRating;
      if (!p) return;
      const current = _matchesJourneyBinding(p.binding);
      const panel = document.getElementById('qRatingContainer');
      if (!current || !panel?.isConnected || panel.dataset.qid !== String(p.qid)) _pendingRating = null;
      else queueMicrotask(() => {
        // Legacy cards are removed later in the render stack. Never retire a
        // newer model or the same card kept while the page is in background.
        if (_pendingRating === p && !panel.isConnected) _pendingRating = null;
      });
      if (p.saved || !current) return;
      // A tabela exige ambas as notas (1–5). Só persiste quando as duas existem.
      if (p.quality > 0 && p.learning > 0) {
        p.saved = true; // visibilitychange and pagehide may flush the same card.
        await submitQuestionRating(p.qid, p.qtext, p.quality, p.learning, p.binding);
      }
    }

    function renderQuestionRatingUI() {
      if (isCharacterPilot()) return;
      const q = state.current;
      if (!q || !state.answered || document.getElementById('qRatingContainer')) return;
      const debrief = usesLumenDebrief();
      const qid = q.qid || q.id;
      if (!qid) return;

      const rated = _readQuestionRatings();
      const prev = rated[qid] || null;

      let diffVotes = {};
      try { diffVotes = JSON.parse(localStorage.getItem('nefroquest-difficulty-votes') || '{}'); } catch (e) {}
      const prevDiff = diffVotes[qid] || '';
      const curDiff = q._d || q.diff || 'medium';

      _pendingRating = {
        qid,
        qtext: (q.q || '').substring(0, 200),
        quality: prev ? (prev.quality || 0) : 0,
        learning: prev ? (prev.learning || 0) : 0,
        saved: !!prev,
        binding: _captureJourneyBinding()
      };

      const ratingDiv = document.createElement('div');
      ratingDiv.id = 'qRatingContainer';
      ratingDiv.dataset.qid = String(qid);
      ratingDiv.className = 'q-rating-container';
      const starsFor = (label) => [1,2,3,4,5].map(v => debrief
        ? `<button type="button" class="star-rating nql-rating-star" data-value="${v}" aria-label="${label}: ${v} de 5" aria-pressed="false">★</button>`
        : `<span class="star-rating" data-value="${v}">★</span>`).join('');
      const diffBtn = (v, label) => `<button type="button" class="qr-diff-btn${prevDiff === v ? ' selected' : ''}" data-diff="${v}">${label}</button>`;
      ratingDiv.innerHTML = `
        <div class="qr-left">
          <div class="qr-title">Avalie esta questão</div>
          <div class="qr-sub">(feedback opcional)</div>
          <p class="q-rating-delivery-status" id="nqlRatingDeliveryStatus" role="status" tabindex="-1" hidden></p>
          <button type="button" class="q-rating-retry" data-action="_retryQuestionRating" data-pass-this="1" hidden>Tentar enviar novamente</button>
          <div class="qr-diff">
            <div class="qr-diff-btns" role="group" aria-label="Dificuldade">${diffBtn('easy','Fácil')}${diffBtn('medium','Médio')}${diffBtn('hard','Difícil')}</div>
          </div>
        </div>
        <div class="qr-right">
          <div class="qr-line">
            <span class="qr-label">Qualidade:</span>
            <div class="stars-row" data-rating-type="quality" role="group" aria-label="Qualidade">${starsFor('Qualidade')}</div>
          </div>
          <div class="qr-line">
            <span class="qr-label">Aprendizado:</span>
            <div class="stars-row" data-rating-type="learning" role="group" aria-label="Aprendizado">${starsFor('Aprendizado')}</div>
          </div>
          <button type="button" class="q-flag-link" data-action="flagQuestion">sinalizar questão problemática</button>
        </div>
      `;
      if (debrief) ratingDiv.querySelector('.q-flag-link').remove();
      appendQuestionReviewPanel(ratingDiv, 'rating', 'Avaliar questão', '<path d="m12 3 2.8 5.7 6.3.9-4.5 4.4 1.1 6.3-5.7-3-5.7 3 1.1-6.3L3.2 9.6l6.3-.9Z"/>');
      _paintQuestionRatingDelivery();

      ratingDiv.querySelectorAll('.stars-row').forEach(row => {
        const type = row.dataset.ratingType;
        const color = RATING_COLOR[type];
        const stars = [...row.querySelectorAll('.star-rating')];

        const paint = (n) => stars.forEach((s, i) => {
          const on = i < n;
          s.style.color = on ? color : (debrief ? 'var(--nql-text-muted)' : RATING_DARK);
          s.style.textShadow = !debrief && on ? `0 0 6px ${color}88` : 'none';
          if (debrief) s.setAttribute('aria-pressed', String(i + 1 === (_pendingRating?.[type] || 0)));
        });
        const selected = () => _pendingRating ? (_pendingRating[type] || 0) : 0;

        paint(selected());

        stars.forEach(star => {
          const val = parseInt(star.dataset.value);
          star.addEventListener('mouseenter', () => paint(val));
          star.addEventListener('click', () => {
            if (_pendingRating) { _pendingRating[type] = val; _pendingRating.saved = false; }
            paint(val);
            _paintQuestionRatingDelivery();
          });
        });
        row.addEventListener('mouseleave', () => paint(selected()));
        if (debrief) row.addEventListener('focusout', () => paint(selected()));
      });

      // Classificação de dificuldade pelo usuário (alimenta a reclassificação do banco)
      const diffBtns = [...ratingDiv.querySelectorAll('.qr-diff-btn')];
      diffBtns.forEach(btn => {
        if (debrief) btn.setAttribute('aria-pressed', String(btn.classList.contains('selected')));
        btn.addEventListener('click', () => {
          const vote = btn.dataset.diff;
          diffBtns.forEach(b => {
            b.classList.toggle('selected', b === btn);
            if (debrief) b.setAttribute('aria-pressed', String(b === btn));
          });
          submitDifficultyVote(qid, vote, curDiff);
        });
      });
    }

    // ── PED-1: Raciocínio guiado no erro ──────────────────────────────────
    // Ao errar na jornada, o jogador pode nomear o PRÓPRIO erro de raciocínio
    // (metacognição). Categorias universais — não exigem metadados por questão.
    // O registro (local + Supabase) alimenta o card "Padrões de Raciocínio" no
    // dashboard e, agregado por questão/distrator no admin, prepara o
    // mapeamento automático de distratores no futuro.
    const ERROR_REASONS = {
      knowledge:   { chip: '🧠 Não sabia o conteúdo',                name: 'Lacuna de conhecimento', tip: 'O mais honesto dos erros. Releia a explicação acima com calma agora — este é o melhor momento para fixar; a questão voltará na sua revisão.' },
      between_two: { chip: '⚖️ Fiquei entre duas',                   name: 'Discriminação fina',     tip: 'Você sabia o tema; faltou o detalhe que separa as duas. Compare agora a alternativa que escolheu com a correta e nomeie a diferença em uma frase.' },
      confusion:   { chip: '🔀 Confundi conceitos parecidos',        name: 'Confusão de protótipos', tip: 'Entidades parecidas dividem a mesma gaveta mental. Estude-as em contraste explícito ("X cursa com A; Y cursa com B"), nunca isoladas.' },
      anchoring:   { chip: '⚓ Me fixei num dado e ignorei o resto', name: 'Ancoragem',              tip: 'O primeiro dado vira âncora e os demais são subvalorizados. Antídoto: antes de responder, pergunte-se "qual dado NÃO encaixa na minha hipótese?".' },
      misread:     { chip: '📖 Li rápido / não vi o que era pedido', name: 'Erro de leitura',        tip: 'Releia o comando da questão (a última frase) antes das alternativas e marque palavras como EXCETO, INCORRETA e "mais provável".' },
      guess:       { chip: '🎲 Chutei',                              name: 'Chute',                  tip: 'No jogo vale; no estudo é sinal de lacuna. Anote o tema e cobre-se dele depois — o chute só ensina quando vira pergunta.' }
    };

    // Momento visual calmo (sem shake/confete): o erro é convite reflexivo.
    function renderErrorReflection(qid, chosenIdx, study = null) {
      const wrap = document.createElement('div');
      wrap.className = 'err-reflect';
      wrap.dataset.qid = qid || '';
      wrap.dataset.idx = String(chosenIdx);
      wrap._journeyBinding = _captureJourneyBinding();
      wrap.innerHTML = `
        <div class="err-reflect-title">🪞 Por que você escolheu essa? <span class="err-reflect-sub">(opcional — te ajuda a conhecer seus padrões)</span></div>
        <div class="err-reflect-chips">${Object.entries(ERROR_REASONS).map(([k, r]) =>
          `<button type="button" class="err-reflect-chip" data-action="_pickErrorReason" data-pass-this="1" data-reason="${k}">${r.chip}</button>`).join('')}</div>`;
      if (study) {
        wrap._studyCurrent = study.isCurrent;
        wrap.querySelector('.err-reflect-title').textContent = 'Qual foi o motivo? Ele aparece em Competências neste aparelho.';
        const details = document.createElement('details');
        details.className = 'nq-study-reflection';
        const summary = document.createElement('summary');
        summary.textContent = 'Refletir sobre o erro';
        details.append(summary, wrap);
        study.feedback.querySelector('.nq-study-feedback-actions').before(details);
        return;
      }
      appendQuestionReviewPanel(wrap, 'reflection', 'Refletir sobre o erro', '<path d="M9 18h6m-5 3h4M8.3 13.5a6 6 0 1 1 7.4 0c-.8.7-1.2 1.3-1.2 2.5h-5c0-1.2-.4-1.8-1.2-2.5Z"/>');
    }

    window._pickErrorReason = function(el) {
      const def = ERROR_REASONS[el.dataset.reason];
      const wrap = el.closest('.err-reflect');
      if (!Object.hasOwn(ERROR_REASONS, el.dataset.reason) || !wrap?.isConnected || isProgressSandbox() ||
          !_matchesJourneyBinding(wrap._journeyBinding) || wrap._studyCurrent?.() === false) return;
      if (!wrap._studyCurrent && typeof playSound === 'function') playSound('click');
      if (!submitErrorReason(wrap.dataset.qid, parseInt(wrap.dataset.idx, 10), el.dataset.reason)) {
        const title = wrap.querySelector('.err-reflect-title');
        title.setAttribute('role', 'alert');
        title.textContent = 'Não foi possível salvar o motivo neste aparelho. Tente novamente.';
        return;
      }
      const lesson = document.createElement('div');
      lesson.className = 'err-reflect-lesson';
      lesson.innerHTML = `<strong>${def.name}.</strong> ${def.tip}`;
      wrap.querySelector('.err-reflect-chips').replaceWith(lesson);
      if (wrap._studyCurrent || wrap.closest('#nqlQuestionReview')) {
        lesson.tabIndex = -1;
        lesson.focus({ preventScroll: true });
      }
    };

    function submitErrorReason(qid, chosenIdx, reason) {
      if (isProgressSandbox()) return false;
      try {
        const storage = nqProgressStorage();
        const key = 'nefroquest-error-reasons';
        const data = JSON.parse(storage.getItem(key) ?? '{}');
        if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
        data.counts ??= {};
        data.log ??= [];
        if (typeof data.counts !== 'object' || Array.isArray(data.counts) || !Array.isArray(data.log)) return false;
        const value = data.counts[reason] ?? 0;
        if (typeof value !== 'number' && !(typeof value === 'string' && /^\d+$/.test(value))) return false;
        const count = Number(value);
        if (!Number.isSafeInteger(count) || count < 0 || count === Number.MAX_SAFE_INTEGER) return false;
        data.counts[reason] = count + 1;
        data.log.push({ qid, idx: chosenIdx, reason, ts: Date.now() });
        if (data.log.length > 300) data.log = data.log.slice(-300);
        const raw = JSON.stringify(data);
        storage.setItem(key, raw);
        if (storage.getItem(key) !== raw) return false;
      } catch (e) { return false; }
      void reportErrorReason(qid, chosenIdx, reason);
      return true;
    }

    async function reportErrorReason(qid, chosenIdx, reason) {
      if (typeof _track === 'function') _track('error_reflection', { reason });
      if (isCharacterPilot()) return;
      if (typeof _supaClient !== 'undefined' && _supaClient) {
        try {
          await _supaClient.from('question_error_reasons').insert([{
            question_id: qid || null,
            chosen_idx: Number.isFinite(chosenIdx) ? chosenIdx : null,
            reason,
            created_at: new Date().toISOString()
          }]);
        } catch (err) { console.error('[NQ] error reason insert', err); }
      }
    }

    // Registra o voto de dificuldade do usuário (local + Supabase). Uma vez por
    // questão por usuário (reenvia se mudar de opinião). Alimenta a
    // reclassificação inteligente do banco no painel admin.
    async function submitDifficultyVote(qid, vote, currentDiff) {
      if (isProgressSandbox() || isCharacterPilot()) return;
      if (!qid || !['easy', 'medium', 'hard'].includes(vote)) return;
      let votes = {};
      try { votes = JSON.parse(localStorage.getItem('nefroquest-difficulty-votes') || '{}'); } catch (e) {}
      if (votes[qid] === vote) return; // já votou isso — evita spam
      votes[qid] = vote;
      try { localStorage.setItem('nefroquest-difficulty-votes', JSON.stringify(votes)); } catch (e) {}
      if (typeof playSound === 'function') playSound('click');
      if (typeof _supaClient !== 'undefined' && _supaClient) {
        try {
          await _supaClient.from('question_difficulty_votes').insert([{
            question_id: qid,
            vote,
            current_diff: currentDiff || null,
            created_at: new Date().toISOString()
          }]);
        } catch (err) { console.error('[NQ] difficulty vote error', err); }
      }
    }

    async function submitQuestionRating(qid, qtext, qualityVal, learningVal, binding = _captureJourneyBinding()) {
      if (!qid || isProgressSandbox() || isCharacterPilot() || !_matchesJourneyBinding(binding) ||
          ![qualityVal, learningVal].every(value => Number.isInteger(value) && value >= 1 && value <= 5)) return false;

      const owner = _currentSaveOwner();
      const intent = window.crypto.randomUUID?.() ||
        Array.from(window.crypto.getRandomValues(new Uint32Array(4)), value => value.toString(16)).join('-');
      const localRecord = { quality: qualityVal, learning: learningVal, owner, intent, delivery: 'pending' };
      const localRatings = _readQuestionRatings(owner);
      localRatings[qid] = localRecord;
      _writeQuestionRatings(localRatings, owner);
      const requestKey = _ratingRequestKey(owner, qid);
      // A newer choice stays local while its predecessor is awaiting a reply.
      // A further request needs an explicit retry after that reply settles.
      if (_ratingInFlight.has(requestKey)) { _paintQuestionRatingDelivery(); return false; }
      _ratingInFlight.set(requestKey, intent);
      _paintQuestionRatingDelivery();

      const ratingData = {
        question_id: qid,
        question_text: qtext,
        rating_quality: qualityVal,
        rating_learning: learningVal,
        created_at: new Date().toISOString()
      };

      try {
        if (typeof _supaClient === 'undefined' || !_supaClient) return false;
        const result = await _supaClient.from('question_ratings').insert([ratingData]);
        if (!result || result.error !== null) {
          console.error('[NQ] Rating save error', result?.error);
          return false;
        }
        if (!_matchesJourneyBinding(binding) || owner !== _currentSaveOwner()) return false;
        const latest = _readQuestionRatings(owner);
        if (latest[qid]?.intent !== intent || latest[qid]?.owner !== owner) return false;
        latest[qid] = { ...localRecord, delivery: 'confirmed' };
        _writeQuestionRatings(latest, owner);
        return true;
      } catch (err) {
        console.error('[NQ] Rating save exception', err);
        return false;
      } finally {
        if (_ratingInFlight.get(requestKey) === intent) _ratingInFlight.delete(requestKey);
        _paintQuestionRatingDelivery();
      }
    }

    function finishDeck(){
      // Re-embaralhar automaticamente o baralho com nova ordem aleatória
      // (evitando repetir a última questão do ciclo anterior)
      shuffleQueue();
      // Notificar o jogador com mensagem temporária no feedback
      ui.feedback.className = 'feedback good';
      ui.feedback.textContent = '✅ Baralho completo! Embaralhando novamente...';
      // Avançar para a próxima questão após breve pausa
      const binding = _captureJourneyBinding();
      setTimeout(() => {
        if (!_matchesJourneyBinding(binding)) return;
        ui.feedback.textContent = '';
        ui.feedback.className = 'feedback';
        renderQuestion();
      }, 1800);
    }

    function bonusCost(){ return 1500; }

    // Variável temporária para guardar score ao final
    let pendingScore = null;
    let _nextQuestionOrigin = null;
    
    function finishGame(){
      if (isProgressSandbox()) {
        // Mantém a tela final disponível para inspeção, sem estatísticas,
        // ranking, limpeza do save real ou sincronização.
        pendingScore = null;
        finishGameUI();
        return;
      }
      /* Uma jornada, uma contagem.
       *
       * finishGame() tem duas entradas — a vitória, por finishGameCompletely(),
       * e o fim por falta de vidas — e nenhuma delas travava reentrada. Um
       * clique duplo no botão de encerrar, ou o fim por vidas disparando com o
       * modal de vitória ainda aberto, somava DUAS partidas jogadas para a
       * mesma jornada. Medido: o cenário do spec 45 via gamesPlayed subir 2.
       *
       * O contador vitalício é o que a Central usa para prescrever. Número que
       * sobe sozinho é a pior classe de defeito aqui: ninguém percebe, e o app
       * passa a recomendar a partir de um passado que não aconteceu.
       *
       * A trava protege também o boardPush abaixo — sem ela, a mesma partida
       * era enviada duas vezes ao ranking global. */
      if (_jornadaJaContabilizada) {
        // A pergunta bônus reabre a jornada já contada. Perder de novo não
        // conta outra partida, mas precisa chegar à tela final.
        if (state.bonusUses > 0 && state.lives <= 0 && !state.gameOver && deleteSave() !== false) {
          if (pendingScore) Object.assign(pendingScore, {score: state.score, level: state.level});
          finishGameUI();
        }
        return;
      }
      _jornadaJaContabilizada = true;
      const origin = _pilotOrigin();

      if (origin.domain === 'pilot') {
        pendingScore = null;
        if (!_stateData.pilotJourneyAccounted) {
          const before = {gameOver:state.gameOver, pilotJourneyAccounted:state.pilotJourneyAccounted};
          if (!window.NQPilot?.beginTransaction()) {
            _jornadaJaContabilizada = false;
            _stopLocalJourney(); _reloadJourneyCollections(); refreshWelcomeSave();
            return;
          }
          updateGameStats();
          _stateData.gameOver = true;
          _stateData.pilotJourneyAccounted = true;
          if (!window.NQPilot.commit(_pilotSavePayload(), state.classBenefits)) {
            window.NQPilot.rollback();
            Object.assign(_stateData, before);
            _jornadaJaContabilizada = false;
            _stopLocalJourney(); _reloadJourneyCollections(); refreshWelcomeSave();
            _toast('Não foi possível gravar o encerramento. Retome o piloto salvo.', 'warning', 6000);
            return;
          }
        }
        finishGameUI();
        window.refreshCharacterPilotUI?.();
        return;
      }

      // Store the closed journey before publishing its result.
      const durable = !!window.NQNormalProgress;
      if (durable && deleteSave() === false) { _jornadaJaContabilizada = false; return; }
      updateGameStats();
      if (!durable) deleteSave();
      pendingScore = {score: state.score, level: state.level, origin};

      // Se usuário autenticado, pular modal de nome
      if (authUser) {
        // O Ranking resolve o apelido público da conta, inclusive ao reenviar offline.
        boardPush(pendingScore.score, pendingScore.level, null, pendingScore.origin);
        if (typeof profileStatsPush === 'function') profileStatsPush();
        pendingScore = null;
        finishGameUI();
        if (typeof _syncProgressToCloud === 'function') {
          _syncProgressToCloud().catch(() => {});
        }
        return;
      }

      // Convidado que perdeu vê primeiro o resumo; o ranking é opção de lá.
      if (_fimPorDerrota()) { finishGameUI(); return; }

      // Guardar score e abrir modal de nome (convidado)
      _abrirRegistroDeNome();
    }

    function _fimPorDerrota() {
      return state.lives <= 0 && !state.completedGame && !isBossBattle() &&
        !isCharacterPilot() && !isProgressSandbox();
    }

    function _abrirRegistroDeNome() {
      document.getElementById('nameModal').classList.add('show');
      const input = document.getElementById('playerName');
      input.value = state.lastSubmittedName || '';
      input.focus();
      input.onkeypress = (e) => {
        if (e.key === 'Enter') saveScore();
      };
    }

    function buyBonusQuestion(){
      if (window.NQGuestJourney?.active) return;
      if(state.bonusUses >= 1){ log('🚫 Você já usou sua pergunta bônus nesta jornada!'); return; }
      const cost=bonusCost();
      if(state.gold<cost||state.lives>0) return;
      document.body.classList.remove('rd-game-over');
      state.gold-=cost;
      state.bonusUses++;
      state.lives=1;
      state.gameOver=false;
      // deleteSave() desligou a jornada ao perder. Sem religar, a pergunta não
      // grava e o progresso é descartado. Direto no dado: não é uma nova partida.
      _stateData.gameStarted = true;
      if (isCharacterPilot() || state.classBenefits) _nextQuestionOrigin = 'bonus';
      log(`✨ Pergunta Bônus comprada por ${cost} ouro. A jornada continua.`);
      renderHUD();
      updateBadges();
      renderQuestion();
      if (window.NQNormalProgress) _flushChestRewards();
    }


    // === POPUP DE CONFIRMAÇÃO MOBILE (Forjar / Lendário / Baú) ===
    function showActionConfirmPopup(type) {
      const binding = _captureJourneyBinding();
      // Remove popup anterior se existir
      const existing = document.getElementById('mobileActionConfirm');
      if(existing) existing.remove();

      const configs = {
        forge: {
          title: '🔨 Forjar Item',
          desc: 'Forja um item aleatório para seu equipamento. A raridade depende do seu nível e sorte.',
          cost: 300,
          costColor: '#fb923c',
          btnClass: '',
          btnLabel: 'FORJAR AGORA',
          action: () => _forgeItemDirect()
        },
        legendary: {
          title: '⭐ Forjar Lendário',
          desc: 'Um lendário para arma, armadura ou relíquia; prioriza inéditos e depois pode repetir itens não equipados.',
          cost: 1000,
          costColor: '#d8b4fe',
          btnClass: 'legendary',
          btnLabel: 'FORJAR LENDÁRIO',
          action: () => _forgeLegendaryDirect()
        },
        chest: {
          title: '📦 Abrir Baú',
          desc: 'Desbloqueia um artigo científico de nefrologia e ganha +Conhecimento.',
          cost: chestCost,
          costColor: '#fbbf24',
          btnClass: 'chest',
          btnLabel: 'ABRIR BAÚ',
          action: () => _openChestDirect()
        }
      };

      const cfg = configs[type];
      if(!cfg) return;
      window._mobileActionCallbacks[type] = () => {
        if (_matchesJourneyBinding(binding)) cfg.action();
      };

      const canAfford = state.gold >= cfg.cost;
      const popup = document.createElement('div');
      popup.id = 'mobileActionConfirm';
      popup.className = 'nqnarr-overlay nqcost-overlay';
      const symbol = type === 'chest'
        ? '<path d="M12 29v23h40V29M12 29h40v-8c0-8-40-8-40 0v8ZM12 35h40M25 31h14v12H25zM32 15v14"/>'
        : '<path d="m17 40 20-20 7 7-20 20zM32 15l10-10 17 17-10 10zM8 53h28M11 53v-7h22v7"/>';
      const labels = { forge: 'Forjar agora', legendary: 'Forjar lendário', chest: 'Abrir baú' };
      popup.innerHTML = `
        <section class="nqnarr-card nqcost-card ${canAfford ? '' : 'nqcost-poor'} ${type === 'legendary' ? 'nqcost-legendary' : ''}" aria-describedby="nqActionDescription nqActionNotice">
          <div class="nqnarr-reading" role="region" tabindex="0" aria-label="Detalhes e custo da ação">
            <p class="nqnarr-chapter">Confirme sua escolha</p>
            <div class="nqcost-heading">
              <svg class="nqcost-symbol" viewBox="0 0 64 64" aria-hidden="true">${symbol}</svg>
              <h2>${cfg.title.replace(/^[^A-Za-zÀ-ÿ]+/, '')}</h2>
            </div>
            <p class="nqnarr-story nqcost-description" id="nqActionDescription">${cfg.desc}</p>
            <dl class="nqcost-ledger">
              <div><dt>Custo</dt><dd>${cfg.cost} ouro</dd></div>
              <div><dt>Seu ouro</dt><dd>${state.gold} ouro</dd></div>
              <div class="nqcost-remaining"><dt>${canAfford ? 'Após confirmar' : 'Faltam'}</dt><dd>${canAfford ? state.gold - cfg.cost : cfg.cost - state.gold} ouro</dd></div>
            </dl>
            <p class="nqcost-notice" id="nqActionNotice">${canAfford ? 'O ouro será usado ao confirmar.' : 'Você ainda não tem ouro suficiente para esta ação.'}</p>
          </div>
          <footer class="nqnarr-footer nqcost-footer">
            <button class="nqcost-cancel" data-remove-id="mobileActionConfirm">Cancelar</button>
            <button class="nqnarr-primary nqcost-confirm" ${canAfford ? '' : 'disabled'} data-remove-id="mobileActionConfirm" data-action="_mobileCallback" data-arg="${type}">${labels[type]}</button>
          </footer>
        </section>
      `;

      // Fechar ao clicar fora — listener único (evita acúmulo por taps rápidos)
      if (showActionConfirmPopup._listener) {
        document.removeEventListener('click', showActionConfirmPopup._listener);
      }
      setTimeout(() => {
        if (!_matchesJourneyBinding(binding) || !popup.isConnected) return;
        showActionConfirmPopup._listener = function closeConfirm(e) {
          if (!popup.querySelector('.nqcost-card').contains(e.target)) {
            popup.remove();
            document.removeEventListener('click', showActionConfirmPopup._listener);
            showActionConfirmPopup._listener = null;
          }
        };
        document.addEventListener('click', showActionConfirmPopup._listener);
      }, 100);

      document.body.appendChild(popup);

      nqDialogo(popup);
    }

    // Expor popup no escopo global para uso via onclick no HTML
    window.showMobileActionConfirm = showActionConfirmPopup;
    window.closeChestModal = closeChestModal;

    // Uma operação paga fica no save até a escolha. A página contém apenas UI.
    const FORJA_CUSTO = { comum: 300, lendario: 1000 };
    const FORJA_SLOTS = ['weapon', 'armor', 'relic', 'helmet', 'glove', 'boot'];
    let _forja = null;
    let _forjaSequence = 0;

    const _forjaCopia = value => JSON.parse(JSON.stringify(value));

    function _forjaBloqueio(tipo) {
      if (_forja && !_matchesJourneyBinding(_forja.binding)) return 'A jornada mudou. Abra a Forja novamente.';
      if (!Object.prototype.hasOwnProperty.call(FORJA_CUSTO, tipo)) return 'Escolha um tipo de forja válido.';
      if (state.forjaPending) return 'Decida o que fazer com o item forjado antes de forjar outro.';
      if (_forja?.busy) return 'Aguarde a conclusão da forja.';
      if (_forja?.ultimo) return 'Selecione “Forjar outro item” para iniciar uma nova compra.';
      if (state.gameOver) return 'A jornada foi encerrada. Inicie uma nova para voltar a forjar.';
      if (!state.gameStarted) return 'Inicie ou retome sua jornada para forjar.';
      if (allItemsMaxed()) return 'Todos os seis espaços já têm equipamento lendário.';
      const falta = FORJA_CUSTO[tipo] - state.gold;
      if (falta > 0) return `Faltam ${falta} de ouro.`;
      return '';
    }

    // Não depende do debounce: desconto + item pendente, ou venda + equipamento,
    // entram juntos no mesmo JSON. Falha de escrita restaura todo o domínio da
    // Forja e mantém intacta a versão anterior do save.
    function _forjaTransacao(alterar) {
      const binding = _captureJourneyBinding();
      if (_forja && !_matchesJourneyBinding(_forja.binding)) return false;
      const anterior = {
        gold: state.gold,
        equipment: _forjaCopia(state.equipment),
        lives: state.lives,
        legendaryAbilityUsed: { ...state.legendaryAbilityUsed },
        obtainedItems: [...state.obtainedItems],
        allItemsCollectedNotified: state.allItemsCollectedNotified,
        forjaPending: state.forjaPending ? _forjaCopia(state.forjaPending) : null,
      };
      clearTimeout(_autoSaveTimer);
      _autoSaveTimer = null;
      clearTimeout(_saveTimer);
      _saveTimer = null;
      try {
        alterar();
        if (!_matchesJourneyBinding(binding)) return false;
        _invalidateStatsCache();
        if (!isProgressSandbox() && !_doSaveGame()) {
          Object.assign(_stateData, anterior);
          _invalidateStatsCache();
          return false;
        }
        return true;
      } catch (error) {
        Object.assign(_stateData, anterior);
        _invalidateStatsCache();
        _track('error_forge_transaction', { msg: String(error) });
        return false;
      } finally {
        // _markObtained usa o Proxy; a gravação acima já consolidou o estado.
        clearTimeout(_autoSaveTimer);
        _autoSaveTimer = null;
        clearTimeout(_saveTimer);
        _saveTimer = null;
      }
    }

    const _atributosEquipamento = [['atk', 'Ataque'], ['def', 'Defesa'], ['kno', 'Conhecimento'], ['luck', 'Sorte']];
    const _iconesDeAtributo = {
      atk: 'M4 20 18 6m-5-2h7v7M4 14l6 6m-7 1 3-3',
      def: 'M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6zM8 11l3 3 5-6',
      kno: 'M3 4h5c3 0 4 2 4 3v14c0-3-4-4-9-3zM21 4h-5c-3 0-4 2-4 3v14c0-3 4-4 9-3z',
      luck: 'M12 12C2-3-4 16 12 12C27 2 8-4 12 12C22 27 28 8 12 12C-3 22 16 28 12 12M12 12l5 9'
    };

    function _simboloDeAtributo(k) {
      return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${_iconesDeAtributo[k]}"/></svg>`;
    }

    // Mostrar a disponibilidade não deve consumir o efeito nem alterar o equipamento.
    const _efeitosForaDoGuia = new Set(['Relíquia do Título', 'Espada Nefroprotetora',
      'Orbe da Cistatina', 'Amuleto do Rim Imortal', 'Ressurreição Plena']);
    function _dadosEfeitoEquipamento(nome) {
      const passivo = _PASSIVE_LEGS.has(nome);
      if ((!passivo && !_ACTIVE_LEGS.has(nome)) || !_LEG_LABELS[nome]) return null;
      const usado = !passivo && !!state.legendaryAbilityUsed?.[nome];
      const status = window.NQGuestJourney?.active && _efeitosForaDoGuia.has(nome)
        ? 'Só na jornada completa' : usado ? 'Já usado nesta jornada' : passivo ? 'Passivo' : 'Uso único';
      const efeito = _LEG_LABELS[nome].replace(/^\S+\s+/u, '');
      return { passivo, usado, status, efeito };
    }

    function _efeitoEquipamento(item) {
      const dados = _dadosEfeitoEquipamento(item?.n);
      if (!dados) return '';
      const { usado, status, efeito } = dados;
      return `<p class="nq-equipment-effect${usado ? ' is-spent' : ''}"><strong>${status}</strong> ${escapeHtml(efeito)}</p>`;
    }

    function _compararNaForja(novo, atual) {
      return `<table class="nq-forja-balanco">
        <caption class="nq-sr-only">Mudança ao equipar a peça nova</caption>
        <thead><tr><th scope="col">Atributo</th><th scope="col">Novo</th><th scope="col">Atual</th><th scope="col">Diferença</th></tr></thead>
        <tbody>${_atributosEquipamento.map(([k, nome]) => {
          const antes = atual[k] || 0, depois = novo[k] || 0;
          const diferenca = depois - antes;
          return `<tr data-forge-stat="${k}">
            <th scope="row">${_simboloDeAtributo(k)}${nome}</th>
            <td data-label="Novo">${depois}</td><td data-label="Atual">${antes}</td>
            <td data-label="Diferença" class="${diferenca > 0 ? 'pos' : diferenca < 0 ? 'neg' : 'equal'}">
              <span>${diferenca > 0 ? '+' : ''}${diferenca}</span>
            </td>
          </tr>`;
        }).join('')}</tbody>
      </table>`;
    }

    function _forjaCartaoItem(item, slot, rotulo, variante = '') {
      const vazio = !item || item.n === 'Vazio';
      const icone = vazio ? '' : getItemIcon(item.n, slot);
      const arte = vazio ? ''
        : icone ? `<img src="${escapeHtml(icone)}" alt="">`
        : `<span class="nq-forja-emoji" aria-hidden="true">${_TEMP_SLOT_EMOJI[slot] || '·'}</span>`;
      const valor = k => `<strong>${item[k] || 0}</strong>`;
      if (variante === 'final' && !vazio) {
        return `
          <article class="nq-forja-item nq-forja-item-final" data-rarity="${escapeHtml(item.rar || 'common')}" aria-labelledby="forjaPeca">
            <div class="nq-forja-vitrine">
              <div class="nq-forja-arte">${arte}</div>
              <span class="nq-forja-raridade">${escapeHtml(_rarLabel[item.rar] || item.rar || 'Comum')}</span>
            </div>
            <div class="nq-forja-ficha">
              <p class="nq-forja-estado">
                <span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l5 5L20 6"/></svg>${rotulo}</span>
                ${escapeHtml(slotLabels[slot] || slot)}
              </p>
              <h3 id="forjaPeca">${escapeHtml(item.n)}</h3>
              ${_efeitoEquipamento(item)}
              <dl class="nq-forja-atributos">${_atributosEquipamento.map(([k, nome]) => `
                <div data-forge-stat="${k}">
                  <dt>${_simboloDeAtributo(k)}${nome}</dt>
                  <dd>${valor(k)}</dd>
                </div>`).join('')}
              </dl>
            </div>
          </article>`;
      }
      return `
        <article class="nq-forja-item${variante ? ` nq-forja-item-${variante}` : ''}" data-rarity="${escapeHtml(item?.rar || 'common')}">
          ${rotulo ? `<p class="nq-forja-rotulo"><span class="nq-forja-selo">${rotulo}</span> ${escapeHtml(_rarLabel[item.rar] || item.rar)}</p>` : ''}
          <div class="nq-forja-item-topo">
            <div class="nq-forja-arte${vazio ? ' nq-forja-arte-vazia' : ` nq-forja-arte-${escapeHtml(item.rar)}`}">${arte}</div>
            <div>
              <h3>${vazio ? 'Vazio' : escapeHtml(item.n)}</h3>
              ${variante ? '' : `<p>${escapeHtml(slotLabels[slot] || slot)}${vazio ? '' : ` · <span class="rar-${escapeHtml(item.rar)}">${escapeHtml(_rarLabel[item.rar] || item.rar)}</span>`}</p>`}
            </div>
          </div>
          ${_efeitoEquipamento(item)}
          ${variante ? '' : vazio ? '<p class="nq-forja-vazio">Nenhum item neste espaço.</p>'
            : `<dl class="nq-forja-atributos">${_atributosEquipamento.map(([k, nome]) => `<div><dt>${nome}</dt><dd>${valor(k)}</dd></div>`).join('')}</dl>`}
        </article>`;
    }

    function _forjaVeredito(novo, atual) {
      const ks = ['atk', 'def', 'kno', 'luck'];
      const melhor = ks.filter(k => (novo[k] || 0) > (atual[k] || 0)).length;
      const pior = ks.filter(k => (novo[k] || 0) < (atual[k] || 0)).length;
      if (melhor === 4) return 'Ele é melhor nos quatro atributos.';
      if (pior === 4) return 'Ele é pior nos quatro atributos.';
      if (!melhor && !pior) return 'Ele tem os mesmos atributos do atual.';
      if (!pior) return `Ele é melhor em ${melhor === 1 ? 'um atributo' : melhor + ' atributos'}.`;
      if (!melhor) return `Ele é pior em ${pior === 1 ? 'um atributo' : pior + ' atributos'}.`;
      return `Ele é melhor em ${melhor} e pior em ${pior} dos quatro atributos.`;
    }

    function _forjaResultadoHtml() {
      const f = _forja;
      if (f.pendente) {
        const { slot, atual, novo, custo } = f.pendente;
        const vendeAtual = _itemSellVal(atual);
        const vendeNovo = _itemSellVal(novo);
        return `
          <h2 id="forjaResultadoTitulo"><span class="nq-sr-only">Você forjou ${escapeHtml(novo.n)}. </span>Equipar o novo item?</h2>
          <p class="nq-forja-parecer">${_forjaVeredito(novo, atual)}</p>
          <div class="nq-forja-duelo">
            ${_forjaCartaoItem(novo, slot, 'Novo', 'novo')}
            ${_forjaCartaoItem(atual, slot, 'Atual', 'atual')}
          </div>
          ${_compararNaForja(novo, atual)}
          <p class="nq-forja-pago">${custo} de ouro pagos · Compra salva</p>
          <div class="nq-forja-acoes">
            <div>
              <button type="button" class="btn gold" data-action="decidirForja" data-arg="substituir" aria-describedby="forjaSaldoEquipar"
                aria-label="Equipar novo, ${escapeHtml(novo.n)}. ${escapeHtml(atual.n)} vira ${vendeAtual} de ouro">Equipar novo<span class="nq-forja-btn-sub">Atual vira ${vendeAtual} de ouro</span></button>
              <p id="forjaSaldoEquipar" class="nq-forja-saldo">Saldo final <strong>${state.gold + vendeAtual} de ouro</strong></p>
            </div>
            <div>
              <button type="button" class="btn sec" data-action="decidirForja" data-arg="manter" aria-describedby="forjaSaldoManter"
                aria-label="Manter atual, ${escapeHtml(atual.n)}. ${escapeHtml(novo.n)} vira ${vendeNovo} de ouro">Manter atual<span class="nq-forja-btn-sub">Novo vira ${vendeNovo} de ouro</span></button>
              <p id="forjaSaldoManter" class="nq-forja-saldo">Saldo final <strong>${state.gold + vendeNovo} de ouro</strong></p>
            </div>
          </div>`;
      }
      if (f.ultimo) {
        const { item, slot, custo, venda, vendido, manteve } = f.ultimo;
        return `
          <h2 id="forjaResultadoTitulo">Forja concluída</h2>
          ${_forjaCartaoItem(item, slot, manteve ? 'Mantido' : 'Equipado', 'final')}
          ${vendido ? `<p class="nq-forja-venda">Item ${escapeHtml(vendido)} vendido.</p>` : ''}
          <footer class="nq-forja-extrato">
            <dl class="nq-forja-recibo">
              <div><dt>Custo da forja</dt><dd>−${custo} ouro</dd></div>
              ${venda || vendido ? `<div><dt>Venda</dt><dd>+${venda} ouro</dd></div>` : ''}
              <div><dt>Saldo final</dt><dd>${state.gold} ouro</dd></div>
            </dl>
            <button type="button" class="btn sec nq-forja-nova" data-action="forjarOutroItem">Forjar outro item
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>
            </button>
          </footer>`;
      }
      return `<div class="nq-forja-convite">
        <h2>Dê forma ao próximo equipamento</h2>
        <p>Escolha a forja abaixo. Se o espaço estiver ocupado, compare os quatro atributos antes de equipar.</p>
      </div>`;
    }

    function _renderForja() {
      const pagina = document.getElementById('forjaPage');
      if (!pagina || !_forja) return;
      _forjaLiberarDialogo();
      _forja.pendente = state.forjaPending;
      if (_forja.revelar) _forja.interacaoLiberadaEm = performance.now() + 500;
      const detalhesAbertos = !!pagina.querySelector('.nq-forja-equipamento[open]');
      const opcao = (tipo, titulo, descricao) => {
        const motivo = _forjaBloqueio(tipo);
        const motivoVisivel = _forja.motivosResultado?.[tipo] ?? ((_forja.pendente || _forja.ultimo) ? '' : motivo);
        const id = `forjaMotivo-${tipo}`;
        const icone = tipo === 'lendario'
          ? '<svg viewBox="0 0 24 24" stroke-width="1.2" focusable="false"><circle cx="12" cy="12" r="10.5"/><path class="nq-forja-opcao-estrela" d="m12 3 2.8 5.7 6.3.9-4.5 4.4 1.1 6.3-5.7-3-5.7 3 1.1-6.3L3.2 9.6l6.3-.9Z"/></svg>'
          : '<svg viewBox="0 0 64 64" stroke-width="2.4" focusable="false"><path d="m17 40 20-20 7 7-20 20zM32 15l10-10 17 17-10 10zM8 53h28M11 53v-7h22v7"/><circle class="nq-forja-opcao-surpresa" cx="50" cy="50" r="10"/><text x="50" y="55" text-anchor="middle">?</text></svg>';
        return `
          <article class="nq-forja-opcao" data-forge-kind="${tipo}">
            <div class="nq-forja-opcao-topo-shell">
            <div class="nq-forja-opcao-topo">
              <span class="nq-forja-arte nq-forja-opcao-arte${tipo === 'lendario' ? ' nq-forja-arte-legendary' : ''}" aria-hidden="true">${icone}</span>
              <div class="nq-forja-opcao-resumo">
                <p class="nq-forja-rota">${tipo === 'comum' ? 'Sorteio livre' : 'Raridade garantida'}</p>
                <h3>${titulo}</h3>
                <p class="nq-forja-custo">${FORJA_CUSTO[tipo]} de ouro</p>
              </div>
            </div>
            </div>
            <p>${descricao}</p>
            <button type="button" class="btn gold" data-action="forjarNaPagina" data-arg="${tipo}"
              ${motivo ? 'disabled' : ''} ${motivoVisivel ? `aria-describedby="${id}"` : ''}>Forjar ${tipo === 'comum' ? 'item aleatório' : 'item lendário'}</button>
            ${motivoVisivel ? `<p id="${id}" class="nq-forja-motivo">${motivoVisivel}</p>` : ''}
          </article>`;
      };
      const saidaBloqueada = !!_forja.pendente;
      const mostraResultado = saidaBloqueada || !!_forja.ultimo || !!_forja.aviso;
      const resultado = `<dialog id="forjaResultDialog" class="nq-forja-dialogo" aria-labelledby="forjaResultadoTitulo">
        ${!saidaBloqueada ? '<button type="button" class="btn sec nq-forja-fechar" data-action="fecharResultadoForja" aria-label="Fechar resultado e voltar à Forja">×</button>' : ''}
        <section id="forjaResultado" class="nq-forja-resultado${_forja.revelar ? ' nq-forja-recem' : ''}" aria-labelledby="forjaResultadoTitulo" tabindex="-1">
        ${!saidaBloqueada && !_forja.ultimo ? '<h2 id="forjaResultadoTitulo">A forja não foi concluída</h2>' : ''}
        ${_forja.aviso ? `<p class="nq-forja-aviso" role="alert">${escapeHtml(_forja.aviso)}</p>` : ''}
        ${saidaBloqueada || _forja.ultimo ? _forjaResultadoHtml() : '<button type="button" class="btn sec" data-action="fecharResultadoForja">Voltar e tentar novamente</button>'}
        </section>
      </dialog>`;
      pagina.dataset.forgeState = saidaBloqueada ? 'decision' : _forja.ultimo ? 'complete' : 'ready';
      pagina.innerHTML = `
        <div class="nq-study-content nq-forja-shell">
          <header class="nq-forja-cabecalho">
            <button type="button" class="btn sec" data-action="fecharForja" ${saidaBloqueada ? 'disabled aria-describedby="forjaMotivoSaida"' : ''}>← Voltar à jornada</button>
            <p class="nq-forja-ouro"><span>Ouro disponível</span><strong>${state.gold}</strong></p>
            ${saidaBloqueada ? '<p id="forjaMotivoSaida" class="nq-forja-motivo sr-only">Decida o item forjado antes de voltar: o ouro já foi gasto nele.</p>' : ''}
          </header>
          <section class="nq-forja-banner" aria-labelledby="forjaTitulo">
            <div class="nq-forja-banner-texto">
              <p class="nq-forja-eyebrow">Oficina de equipamentos</p>
              <h1 id="forjaTitulo">Forja</h1>
              <div class="nq-forja-resultado"><div class="nq-forja-convite">
                <h2>Dê forma ao próximo equipamento</h2>
                <p>Escolha a forja abaixo. Se o espaço estiver ocupado, compare os quatro atributos antes de equipar.</p>
              </div></div>
            </div>
          </section>
          <section class="nq-forja-opcoes" aria-label="Tipos de forja">
            ${opcao('comum', 'Equipamento aleatório', 'Um item para qualquer um dos seis espaços. A raridade depende do seu nível e da sua sorte.')}
            ${opcao('lendario', 'Equipamento lendário', 'Um lendário para arma, armadura ou relíquia. Prioriza inéditos; após esgotá-los, pode repetir um item que não está equipado.')}
          </section>
          <details class="nq-forja-equipamento" ${detalhesAbertos ? 'open' : ''}>
            <summary id="forjaEquipTitulo"><span>Equipamento atual</span><span class="nq-forja-details-meta">Ver os seis espaços</span></summary>
            <div class="nq-forja-grade">
              ${FORJA_SLOTS.map(slot => _forjaCartaoItem(state.equipment[slot], slot)).join('')}
            </div>
          </details>
        </div>
        ${mostraResultado ? resultado : ''}`;
      // O segundo gesto da compra não pode decidir o item que acabou de aparecer.
      const espera = Math.max(0, (_forja.interacaoLiberadaEm || 0) - performance.now());
      const resultadoAtual = pagina.querySelector('#forjaResultado');
      const acoes = [...(resultadoAtual?.querySelectorAll('button[data-action]') || [])];
      if (espera > 0 && acoes.length) {
        const sessao = _forja;
        acoes.forEach(botao => { botao.disabled = true; });
        setTimeout(() => {
          if (_forja !== sessao || !resultadoAtual.isConnected || !_matchesJourneyBinding(sessao.binding)) return;
          acoes.forEach(botao => { botao.disabled = false; });
          if (document.activeElement === resultadoAtual) _forjaFocarResultado();
        }, espera);
      }
      if (mostraResultado) _forjaAbrirDialogo();
      if (window.NQGuestJourney?.active) window.NQGuestJourney.forge();
      // A martelada toca só na renderização que segue a forja.
      _forja.revelar = false;
    }

    function _forjaFocarResultado() {
      const alvo = _forja?.pendente
        ? document.querySelector('#forjaResultado [data-action="decidirForja"]:not(:disabled)') || document.getElementById('forjaResultado')
        : document.getElementById('forjaResultado');
      alvo?.focus({ preventScroll: true });
      // O diálogo rola por dentro: foco também precisa ficar visível após a
      // proteção breve da compra, especialmente com texto ampliado.
      if (alvo?.closest('#forjaResultDialog')) alvo.scrollIntoView({ block: 'nearest' });
    }

    function _forjaLiberarDialogo() {
      _forja?.dialogRelease?.(false);
      if (_forja) delete _forja.dialogRelease;
      const dialogo = document.getElementById('forjaResultDialog');
      if (dialogo?.open) dialogo.close();
      const lock = _forja?.scrollLock;
      if (!lock) return;
      document.body.style.overflow = lock.overflow;
      document.body.style.paddingRight = lock.paddingRight;
      delete _forja.scrollLock;
    }

    function _forjaAbrirDialogo() {
      const dialogo = document.getElementById('forjaResultDialog');
      if (!dialogo || !_forja || dialogo.open) return;
      const scrollbar = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
      const padding = parseFloat(getComputedStyle(document.body).paddingRight) || 0;
      _forja.scrollLock = { overflow: document.body.style.overflow, paddingRight: document.body.style.paddingRight };
      document.body.style.paddingRight = `${padding + scrollbar}px`;
      document.body.style.overflow = 'hidden';
      dialogo.addEventListener('cancel', event => {
        event.preventDefault();
        if (!state.forjaPending) fecharResultadoForja();
      });
      dialogo.showModal();
      _forja.dialogRelease = manageDialogFocus(dialogo, () => {
        if (!state.forjaPending) fecharResultadoForja();
      }, document.activeElement, document.getElementById('forjaResultado'));
    }

    function _forjaLendario() {
      const equipped = Object.values(state.equipment).map(e => e.n);
      const seen = new Set([...equipped, ...state.obtainedItems]);
      const freshSlots = ['weapon', 'armor', 'relic'].filter(slot =>
        items[slot].some(i => i.rar === 'legendary' && !seen.has(i.n)));
      const keys = freshSlots.length ? freshSlots : ['weapon', 'armor', 'relic'];
      const slot = keys[Math.floor(Math.random() * keys.length)];
      let candidatos = items[slot].filter(i => i.rar === 'legendary' && !seen.has(i.n));
      if (!candidatos.length) candidatos = items[slot].filter(i => i.rar === 'legendary' && !equipped.includes(i.n));
      if (!candidatos.length) return null;
      return { slot, item: { ...candidatos[Math.floor(Math.random() * candidatos.length)] } };
    }

    function forjarNaPagina(tipo) {
      if (!_forja || _forjaBloqueio(tipo)) return;
      _forja.motivosResultado = Object.fromEntries(['comum', 'lendario'].map(tipo => [tipo, _forjaBloqueio(tipo)]));
      _forja.busy = true;
      _forja.aviso = '';
      try {
        const rolled = tipo === 'lendario' ? _forjaLendario() : rollItem(state.level, total().luck, false);
        if (!rolled) {
          _forja.aviso = 'Não há outro lendário disponível neste espaço. Nenhum ouro foi gasto.';
          return;
        }
        const custo = FORJA_CUSTO[tipo];
        const atual = { ...state.equipment[rolled.slot] };
        const novo = { ...rolled.item };
        const precisaEscolher = atual.n !== 'Vazio';
        const id = `${Date.now().toString(36)}-${++_forjaSequence}`;
        const notificarColecao = !!rolled.collectionComplete && !state.allItemsCollectedNotified;
        const sucesso = _forjaTransacao(() => {
          _stateData.gold -= custo;
          _markObtained(novo.n);
          if (notificarColecao) _stateData.allItemsCollectedNotified = true;
          _stateData.forjaPending = precisaEscolher ? { id, tipo, custo, slot: rolled.slot, atual, novo } : null;
          if (!precisaEscolher) _equipJourneyItem(rolled.slot, novo);
        });
        if (!sucesso) {
          _forja.aviso = 'Não foi possível salvar a forja. Seu ouro e equipamento foram mantidos. Libere espaço e tente novamente.';
          return;
        }
        _forja.ultimo = precisaEscolher ? null : {
          item: novo, slot: rolled.slot, custo, venda: 0,
          msg: `Equipou ${novo.n} em ${(slotLabels[rolled.slot] || rolled.slot).toLowerCase()}.`,
        };
        if (notificarColecao) {
          log('🏆 Você coletou todos os equipamentos do reino! Forjas agora podem repetir itens.');
          _toast('🏆 Coleção completa! Todos os equipamentos já foram forjados.', 'success', 5000);
          _track('all_items_collected', { correctTotal: state.correctTotal });
        }
        _forja.revelar = true;
        playSound('forge');
        if (!precisaEscolher) log(`🔨 Forja concluída! ${_forja.ultimo.msg}`);
        renderHUD();
        updateBadges();
      } finally {
        _forja.busy = false;
        _renderForja();
        _forjaFocarResultado();
      }
    }

    function forjarOutroItem() {
      if (!_forja || !_matchesJourneyBinding(_forja.binding) || !_forja.ultimo || state.forjaPending || _forja.busy) return;
      fecharResultadoForja();
    }

    function fecharResultadoForja() {
      if (!_forja || !_matchesJourneyBinding(_forja.binding) || state.forjaPending || _forja.busy) return;
      _forja.ultimo = null;
      delete _forja.motivosResultado;
      _forja.aviso = '';
      _renderForja();
      const alvo = document.querySelector('#forjaPage [data-action="forjarNaPagina"]:not(:disabled)')
        || document.querySelector('#forjaPage [data-action="fecharForja"]:not(:disabled)')
        || document.getElementById('forjaResultado');
      alvo?.focus({ preventScroll: true });
      alvo?.scrollIntoView({ block: 'nearest' });
    }

    function decidirForja(escolha) {
      if (!_forja || !_matchesJourneyBinding(_forja.binding) || _forja.busy || !['substituir', 'manter'].includes(escolha)) return;
      const p = state.forjaPending;
      if (!p) return;
      _forja.busy = true;
      _forja.aviso = '';
      try {
        const substituir = escolha === 'substituir';
        const vendido = substituir ? p.atual : p.novo;
        const mantido = substituir ? p.novo : p.atual;
        const venda = _itemSellVal(vendido);
        const sucesso = _forjaTransacao(() => {
          _stateData.gold += venda;
          if (substituir) _equipJourneyItem(p.slot, mantido);
          _stateData.forjaPending = null;
        });
        if (!sucesso) {
          _forja.aviso = 'Não foi possível salvar a escolha. O item continua aguardando sua decisão; nenhuma venda foi efetuada.';
          return;
        }
        const msg = `${mantido.n} equipado. ${vendido.n} vendido por ${venda} de ouro.`;
        _forja.ultimo = { item: { ...mantido }, slot: p.slot, custo: p.custo, venda, msg, vendido: vendido.n, manteve: !substituir };
        log(`🔨 Forja concluída! ${msg}`);
        renderHUD();
        updateBadges();
      } finally {
        _forja.busy = false;
        _renderForja();
        _forjaFocarResultado();
      }
    }

    function showForjaModal() {
      if (document.getElementById('forjaPage')) return;
      const ativo = document.activeElement;
      const focoOrigem = ativo && ativo !== document.body && ativo !== document.documentElement
        ? ativo
        : [...document.querySelectorAll('#forgeBtn, .mdock-btn.forge-item')].find(el => el.getClientRects().length) || ativo;
      _forja = {
        binding: _captureJourneyBinding(),
        origem: {
          foco: focoOrigem,
          scroll: window.scrollY,
          elementos: [...document.querySelectorAll('#mainApp, #welcomeScreen')].map(el => ({ el, hidden: el.classList.contains('hidden'), inert: el.inert })),
        },
        pendente: state.forjaPending,
        ultimo: null,
        aviso: '',
        busy: false,
      };
      _forja.origem.elementos.forEach(({ el }) => { el.classList.add('hidden'); el.inert = true; });
      const pagina = document.createElement('section');
      pagina.id = 'forjaPage';
      pagina.className = 'nq-study-surface nq-forja';
      pagina.dataset.nqUi = 'lumen';
      pagina.setAttribute('role', 'main');
      pagina.setAttribute('aria-labelledby', 'forjaTitulo');
      pagina.addEventListener('keydown', e => {
        e.stopPropagation();
        if (e.key === 'Escape' && document.getElementById('forjaResultDialog')?.open) {
          e.preventDefault();
          if (!state.forjaPending) fecharResultadoForja();
          return;
        }
        if (e.key === 'Escape' && !state.forjaPending) { e.preventDefault(); fecharForja(); }
      });
      document.body.appendChild(pagina);
      document.body.classList.add('nq-studying');
      _renderForja();
      window.scrollTo(0, 0);
      if (state.forjaPending) _forjaFocarResultado();
      else pagina.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
    }

    function fecharForja() {
      if (!_forja || !_matchesJourneyBinding(_forja.binding) || state.forjaPending || _forja.busy) return;
      const { origem } = _forja;
      const binding = _forja.binding;
      _forjaLiberarDialogo();
      _forja = null;
      document.getElementById('forjaPage')?.remove();
      document.body.classList.remove('nq-studying');
      origem.elementos.forEach(({ el, hidden, inert }) => { el.classList.toggle('hidden', hidden); el.inert = inert; });
      window.scrollTo(0, origem.scroll);
      const visivel = el => el?.isConnected && el.getClientRects().length &&
        getComputedStyle(el).visibility !== 'hidden' && !el.closest('[hidden], [inert]');
      const restaurarFoco = () => {
        const volta = visivel(origem.foco) ? origem.foco
          : [...document.querySelectorAll('#forgeBtn, .mdock-btn.forge-item')].find(visivel);
        volta?.focus({ preventScroll: true });
        return !!volta;
      };
      if (!restaurarFoco()) {
        // The mobile dock is re-exposed by its class MutationObserver.
        queueMicrotask(() => {
          if (!_matchesJourneyBinding(binding)) return;
          const ativo = document.activeElement;
          if (_forja || (ativo !== document.body && ativo !== document.documentElement && visivel(ativo))) return;
          restaurarFoco();
        });
      }
    }
    window.showForjaModal = showForjaModal;
    window.fecharForja = fecharForja;
    window.forjarNaPagina = forjarNaPagina;
    window.decidirForja = decidirForja;
    window.forjarOutroItem = forjarOutroItem;
    window.fecharResultadoForja = fecharResultadoForja;


    function closeBoardModal() {
      document.getElementById('boardModal').classList.add('hidden');
    }
    let _charSelectFocus;
    let _charSelectFromWelcome = false;
    function closeCharSelectModal(restoreFocus = true) {
      if (restoreFocus) {
        cancelPilotGameStart();
        window.cancelCharacterPreview?.();
      }
      document.getElementById('charSelectModal').classList.remove('show');
      _charSelectFocus?.(restoreFocus);
      _charSelectFocus = null;
      _charSelectFromWelcome = false;
    }
    function closeNameModal() {
      document.getElementById('nameModal').classList.remove('show');
      if (state.gameOver && _fimPorDerrota()) showDefeatScreen();
    }
    window.closeBoardModal = closeBoardModal;
    window.closeCharSelectModal = closeCharSelectModal;
    window.closeNameModal = closeNameModal;

    // Callbacks das ações (chamados pelo popup)
    window._mobileActionCallbacks = {
      forge: () => _forgeItemDirect(),
      legendary: () => _forgeLegendaryDirect(),
      chest: () => _openChestDirect()
    };

    // Entradas antigas também passam pela operação durável da mesma Forja.
    function _forgeItemDirect() { showForjaModal(); forjarNaPagina('comum'); }
    function _forgeLegendaryDirect() { showForjaModal(); forjarNaPagina('lendario'); }

    function _atomicPurchasedChest(action) {
      const store=_durableChestStore();
      if (!store) return action();
      if (!store.writable) return false;
      if (!store.beginTransaction()) return false;
      const before={gold:state.gold,score:state.score,chestsOpened:state.chestsOpened,
        equipment:JSON.parse(JSON.stringify(state.equipment))};
      const articles=unlockedArticles.slice(),cost=chestCost;
      try {
        const result=action();
        if (!(isCharacterPilot() ? store.commit(_pilotSavePayload(),state.classBenefits) : _doSaveGame())) throw Error('Commit failed');
        return result;
      } catch(error) {
        store.rollback();Object.assign(_stateData,before);unlockedArticles=articles;chestCost=cost;
        document.querySelectorAll('#chestModal,.chest-modal').forEach(el=>el.remove());
        renderHUD();_toast('A abertura não foi confirmada. Retome o progresso salvo.', 'warning',6000);return false;
      }
    }
    function _openChestDirect(){return _atomicPurchasedChest(_openChestDirectCore);}
    function _openChestDirectCore(){
      if(state.gameOver){ log('🚫 Jornada encerrada. Inicie um novo jogo!'); return; }
      if (!_chestLibraryReady()) { log('📚 Biblioteca indisponível neste momento. Tente abrir o baú novamente.'); _retryChestLibrary(); return; }
      if (state.correctTotal < CHEST_MIN_CORRECT) {
        log(`📚 Você precisa de pelo menos ${CHEST_MIN_CORRECT} acertos para abrir um baú! (Atual: ${state.correctTotal})`);
        return;
      }
      if (state.gold < chestCost) {
        log('💰 Ouro insuficiente! Você precisa de ' + chestCost + ' ouro.');
        return;
      }
      const availableArticles = window.NQLibraryCatalog
        ? window.NQLibraryCatalog.availableArticleIndices(nefroArticles, unlockedArticles).map(idx => nefroArticles[idx])
        : nefroArticles.filter((_, idx) => !unlockedArticles.includes(idx));
      if (availableArticles.length === 0) {
        log('🎉 Você já desbloqueou todos os artigos!');
        return;
      }
      state.gold -= chestCost;
      const randomArticle = availableArticles[Math.floor(Math.random() * availableArticles.length)];
      const articleIndex = nefroArticles.indexOf(randomArticle);
      unlockedArticles.push(articleIndex);
      if (!isProgressSandbox()) nqProgressStorage().setItem('unlockedArticles', JSON.stringify(unlockedArticles));
      state.chestsOpened++;
      const knoGain = state.chestsOpened;
      if(state.equipment.relic && state.equipment.relic.n !== 'Vazio') { const r={...state.equipment.relic}; r.kno=(r.kno||0)+knoGain; state.equipment.relic=r; }
      const chestPoints = 30 + state.chestsOpened * 10;
      state.score += chestPoints;
      showChestModal(randomArticle, knoGain, chestPoints);
      playSound('chest');
      log(`📚 Baús abertos: ${state.chestsOpened} — +${knoGain} Conhecimento, +${chestPoints} pontos!`);
      chestCost = Math.min(chestCost + 15, 250);
      log('📦 Artigo desbloqueado: ' + randomArticle.titulo);
      renderHUD();
      updateBadges();
      saveGame();
    }

    function showForgePopup(item, slot, outcome, title = '🔨 Forja Concluída!'){
      const icon = getItemIcon(item.n, slot);
      const desc = itemDescriptions[item.n] || '';
      const rarity = Object.hasOwn(_rarLabel, item.rar) ? item.rar : 'common';
      const vendido = outcome?.choice === 'sell';
      const anterior = outcome?.previous;
      const intro = vendido ? 'Peça vendida'
        : outcome?.choice === 'equip' ? 'Peça equipada'
        : title === '🔨 Forja Concluída!' ? 'Forja concluída' : title.replace(/^[^\p{L}]+/u, '').replace(/!$/, '');
      const recibo = vendido ? `+${_itemSellVal(item)} de ouro · Você manteve ${anterior.n}.`
        : anterior && anterior.n !== 'Vazio' ? `+${_itemSellVal(anterior)} de ouro pela venda de ${anterior.n}.` : '';
      const stats = _atributosEquipamento.map(([key, label]) =>
        `<div class="nqreward-stat" data-forge-stat="${key}"><dt>${label}</dt><dd>${_simboloDeAtributo(key)}<span>${escapeHtml(String(item[key] ?? 0))}</span></dd></div>`).join('');
      const popup = document.createElement('div');
      popup.className='forge-popup nqreward-overlay';
      popup.innerHTML=`
        <div class="forge-card nqreward-card" data-rarity="${rarity}">
          <div class="nqreward-reading" role="region" tabindex="0" aria-label="Detalhes do equipamento">
            <p class="nqreward-intro">${escapeHtml(intro)}</p>
            <div class="nqreward-hero">
              <div class="nqreward-art"><img src="${escapeHtml(icon)}" alt=""></div>
              <div class="nqreward-identity"><h3>${escapeHtml(item.n)}</h3>
                <div class="nqreward-meta"><span>${escapeHtml(slotLabels[slot] || slot)}</span><span class="nqreward-rarity">${_rarLabel[rarity]}</span></div>
                ${vendido ? '' : _efeitoEquipamento(item)}
              </div>
            </div>
            ${recibo ? `<p class="nqreward-note">${escapeHtml(recibo)}</p>` : ''}
            ${!vendido && desc ? `<p class="nqreward-description">${escapeHtml(desc)}</p>` : ''}
            <h4 class="nqreward-stats-title">${vendido ? 'Atributos da peça vendida' : 'Bônus do equipamento'}</h4>
            <dl class="nqreward-stats">${stats}</dl>
          </div>
          <footer class="nqreward-footer"><button class="btn gold nqreward-primary" data-close-closest=".forge-popup">Continuar</button></footer>
        </div>
      `;
      document.body.appendChild(popup);
      nqDialogo(popup);
    }


    // ============ MILESTONE DE OURO ============
    const GOLD_MILESTONE = 100;
    const GOLD_MILESTONE_KEY = 'nefroquest-gold-milestone-shown';
    // Persistido: o aviso aparece apenas na PRIMEIRA vez que o jogador chega a
    // 100 de ouro — nunca mais (mesmo após gastar e reacumular, ou recarregar).
    let _goldMilestoneShown = (() => { try { return nqProgressStorage().getItem(GOLD_MILESTONE_KEY) === '1'; } catch (e) { return false; } })();

    function checkGoldMilestone(prevGold, leveledUp = false) {
      if (isProgressSandbox()) return;
      if (_goldMilestoneShown) return;
      if (prevGold < GOLD_MILESTONE && state.gold >= GOLD_MILESTONE) {
        _goldMilestoneShown = true;
        _recordCharacterProgress(() => { try { nqProgressStorage().setItem(GOLD_MILESTONE_KEY, '1'); } catch (e) {} });
        const binding = _captureJourneyBinding();
        const announce = () => setTimeout(() => {
          if (_matchesJourneyBinding(binding) && state.gameStarted) showGoldMilestonePopup(leveledUp);
        }, 600);
        if (_pilotAnswerTransaction) _afterCharacterCommit(announce);
        else announce();
      }
    }

    function showGoldMilestonePopup(leveledUp = false) {
      document.getElementById('goldMilestonePopup')?.remove();
      const popup = document.createElement('div');
      popup.id = 'goldMilestonePopup';
      popup.className = 'nq-overlay';
      popup.innerHTML = `<section class="nqgold-card" role="dialog" aria-modal="true" aria-labelledby="goldMilestoneTitle" aria-describedby="goldMilestoneDescription">
        <div class="nqgold-reading" role="region" aria-label="Como usar seu ouro" tabindex="0">
        <div class="nqgold-award">
        <svg class="nqgold-coin" viewBox="0 0 72 72" aria-hidden="true">
        <circle class="nqgold-surface" cx="36" cy="36" r="29"/>
        <circle class="nqgold-edge" cx="36" cy="36" r="24"/>
        <path class="nqgold-emblem" pathLength="200" d="M31 21c-11-1-16 10-13 20 2 7 9 12 14 9 5-3 5-9 1-12-4-2-2-5 1-7 4-3 2-8-3-10Zm10 0c11-1 16 10 13 20-2 7-9 12-14 9-5-3-5-9-1-12 4-2 2-5-1-7-4-3-2-8 3-10Z"/>
        </svg>
        <h2 id="goldMilestoneTitle">${GOLD_MILESTONE} de Ouro!</h2>
        </div>
        <p class="nqgold-description" id="goldMilestoneDescription">Você acumulou ouro! O ouro é um recurso precioso que pode ser utilizado de várias maneiras estratégicas na sua jornada:</p>
        <div class="nqgold-uses">
        <div class="nqgold-use nqgold-forge">
        <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m4 18 9-9m-2-5 3-2 6 6-2 3-7-7Zm-7 14-2 4 4-2m7-8 7 7-2 2-7-7"/>
        </svg>
        <div>
        <div class="nqgold-use-head">
        <h3>Forja de Equipamentos</h3>
        <span class="nqgold-cost">300 / 1000 ouro</span>
        </div>
        <p>Use a Forja para criar equipamentos comuns (300 ouro) ou lendários (1000 ouro) e fortalecer seus atributos.</p>
        </div>
        </div>
        <div class="nqgold-use nqgold-bonus">
        <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6Z"/>
        </svg>
        <div>
        <div class="nqgold-use-head">
        <h3>Pergunta Bônus ao Final</h3>
        <span class="nqgold-cost">1500 ouro</span>
        </div>
        <p>Caso perca todas as vidas no meio da jornada, use 1500 de ouro para comprar uma pergunta bônus (renascer) e continuar pontuando.</p>
        </div>
        </div>
        </div>
        </div>
        <footer class="nqgold-footer">
        <button type="button" class="nqgold-primary" data-remove-id="goldMilestonePopup">Entendido!</button>
        </footer>
        <button type="button" class="nqgold-close" data-remove-id="goldMilestonePopup" aria-label="Fechar aviso de ouro">
        <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m6 6 12 12M18 6 6 18"/>
        </svg>
        </button>
        </section>`;
      document.body.appendChild(popup);
      nqDialogo(popup, { painel: popup.querySelector('.nqgold-card') });
      // O anúncio de ouro pode abrir junto com a evolução da mesma resposta.
      if (!leveledUp) playSound('chest');
    }

    // Sistema de Baús
    let chestCost = 100;
    const CHEST_MIN_CORRECT = 3;
    
    function openChest() {return _atomicPurchasedChest(openChestCore);}
    function openChestCore() {
      if(state.gameOver){ log('🚫 Jornada encerrada. Inicie um novo jogo!'); return; }
      if (!_chestLibraryReady()) { log('📚 Biblioteca indisponível neste momento. Tente abrir o baú novamente.'); _retryChestLibrary(); return; }
      if (state.correctTotal < CHEST_MIN_CORRECT) {
        log(`📚 Você precisa de pelo menos ${CHEST_MIN_CORRECT} acertos para abrir um baú! (Atual: ${state.correctTotal})`);
        return;
      }
      if (state.gold < chestCost) {
        log('💰 Ouro insuficiente! Você precisa de ' + chestCost + ' ouro.');
        return;
      }
      
      const availableArticles = window.NQLibraryCatalog
        ? window.NQLibraryCatalog.availableArticleIndices(nefroArticles, unlockedArticles).map(idx => nefroArticles[idx])
        : nefroArticles.filter((_, idx) => !unlockedArticles.includes(idx));
      
      if (availableArticles.length === 0) {
        log('🎉 Você já desbloqueou todos os artigos!');
        return;
      }
      
      state.gold -= chestCost;
      const randomArticle = availableArticles[Math.floor(Math.random() * availableArticles.length)];
      const articleIndex = nefroArticles.indexOf(randomArticle);
      
      unlockedArticles.push(articleIndex);
      if (!isProgressSandbox()) nqProgressStorage().setItem('unlockedArticles', JSON.stringify(unlockedArticles));
      
      // Conhecimento progressivo: baú N dá +N conhecimento
      state.chestsOpened++;
      const knoGain = state.chestsOpened;
      if(state.equipment.relic && state.equipment.relic.n !== 'Vazio') { const r={...state.equipment.relic}; r.kno=(r.kno||0)+knoGain; state.equipment.relic=r; }
      
      // Pontos por abrir baú (sem XP para não bagunçar progressão)
      const chestPoints = 30 + state.chestsOpened * 10;
      state.score += chestPoints;
      
      showChestModal(randomArticle, knoGain, chestPoints);
      playSound('chest');
      log(`📚 Baús abertos: ${state.chestsOpened} — +${knoGain} Conhecimento, +${chestPoints} pontos!`);
      chestCost = Math.min(chestCost + 15, 250);
      
      log('📦 Artigo desbloqueado: ' + randomArticle.titulo);
      renderHUD();
      updateBadges();
      saveGame();
    }
    
    // Earned chests belong to the answer's committed journey, not whichever
    // screen happens to be open when the reveal delay ends. This list is local
    // to this page; it changes neither the saved ledger nor the reward draw.
    const _pendingChestRewards = [];
    const _chestPilotTransfers = new WeakMap();
    const _claimedChestReceipts = new WeakSet();
    let _chestRewardWatch = null;
    let _pendingVictoryResults = null;
    function _chestLibraryReady() {
      return !!window.NQLibraryCatalog && typeof nefroArticles !== 'undefined' && Array.isArray(nefroArticles);
    }
    function _retryChestLibrary() {
      if (typeof carregarDadosGrimorio !== 'function') return;
      carregarDadosGrimorio().then(_flushChestRewards).catch(() => {});
    }
    function hasPendingChestReward() {
      return _chestLibraryReady() && !state.gameOver && _pendingChestRewards.some(entry => !entry.direct && _chestRewardCurrent(entry.binding));
    }
    function hasPendingVictoryResults() {
      return !!_pendingVictoryResults && _chestRewardCurrent(_pendingVictoryResults.binding) &&
        state.gameCompleted && state.correctTotal >= 100 && !state.gameOver;
    }
    function _requestVictoryResults() {
      if (!state.gameCompleted || state.correctTotal < 100 || state.gameOver || document.getElementById('victoryModal')) return false;
      const binding = _captureChestRewardBinding();
      if (!_chestRewardCurrent(binding)) return false;
      if (!hasPendingVictoryResults()) _pendingVictoryResults = {binding};
      _flushChestRewards();
      return !!document.getElementById('victoryModal');
    }
    function _captureChestRewardBinding() {
      return { journey: _captureJourneyBinding(), sandbox: _progressSandboxMode };
    }
    function _chestRewardCurrent(binding) {
      return !!binding && _matchesJourneyBinding(binding.journey) && binding.sandbox === _progressSandboxMode;
    }
    function _chestRewardVisible(element) {
      if (!element?.isConnected || element.closest('.hidden,[hidden],[inert]') || !element.getClientRects().length) return false;
      const style = getComputedStyle(element);
      return style.display !== 'none' && style.visibility !== 'hidden';
    }
    function _stopChestRewardWatch() {
      if (!_chestRewardWatch) return;
      _chestRewardWatch.disconnect();
      _chestRewardWatch = null;
      document.removeEventListener('visibilitychange', _flushChestRewards);
      document.removeEventListener('focusin', _flushChestRewards);
      document.removeEventListener('transitionend', _flushChestRewards);
      window.removeEventListener('pageshow', _flushChestRewards);
    }
    function _watchChestRewards() {
      if (!_pendingChestRewards.length && !_pendingVictoryResults) { _stopChestRewardWatch(); return; }
      if (!_chestRewardWatch) {
        _chestRewardWatch = new MutationObserver(_flushChestRewards);
        document.addEventListener('visibilitychange', _flushChestRewards);
        document.addEventListener('focusin', _flushChestRewards);
        document.addEventListener('transitionend', _flushChestRewards);
        window.addEventListener('pageshow', _flushChestRewards);
      }
      _chestRewardWatch.disconnect();
      _chestRewardWatch.observe(document.body, { childList: true });
      const roots = new Set([...document.body.children, document.getElementById('mainApp'),
        ...document.querySelectorAll('[aria-modal="true"],dialog,.modal,[data-nq-dialogo]')]);
      for (const root of [...roots]) {
        for (let parent = root?.parentElement; parent && parent !== document.body; parent = parent.parentElement) roots.add(parent);
      }
      for (const root of roots) if (root) _chestRewardWatch.observe(root,
        { attributes: true, attributeFilter: ['class', 'style', 'hidden', 'inert'], childList: true });
    }
    function _withdrawChestReward(entry) {
      clearTimeout(entry.claimTimer);
      entry.claimTimer = null;
      entry.popup?.remove();
      entry.popup = null;
    }
    function _retireChestRewardContext() {
      _pendingVictoryResults = null;
      const retired = _pendingChestRewards.splice(0);
      _stopChestRewardWatch();
      for (const entry of retired) {
        clearTimeout(entry.timer);
        _withdrawChestReward(entry);
      }
    }
    function _flushChestRewards() {
      if (_durableChestStore()?.writable && state.gameStarted && !state.gameOver) {
        const binding = _captureChestRewardBinding();
        for (const receipt of _durableChestStore().chestReceipts?.() || []) {
          if (receipt.phase !== 'consumed' && !_pendingChestRewards.some(e => e.receipt.id === receipt.id)) {
            _queueChestReward(binding, performance.now(), receipt);
          }
        }
      }
      if (_pendingVictoryResults && !hasPendingVictoryResults()) _pendingVictoryResults = null;
      for (let index = _pendingChestRewards.length - 1; index >= 0; index--) {
        const entry = _pendingChestRewards[index];
        if (!_chestRewardCurrent(entry.binding) || state.gameOver) {
          _pendingChestRewards.splice(index, 1);
          clearTimeout(entry.timer);
          _withdrawChestReward(entry);
        }
      }
      const entry = _pendingChestRewards[0], main = document.getElementById('mainApp');
      const campaign = !document.hidden && state.gameStarted && !state.gameOver && _chestRewardVisible(main);
      for (const pending of _pendingChestRewards) {
        if (pending.popup && (!_chestLibraryReady() || (!pending.direct && !campaign))) _withdrawChestReward(pending);
      }
      const dialog = [...document.querySelectorAll('[aria-modal="true"],dialog[open]')].some(_chestRewardVisible);
      const focused = document.activeElement;
      const otherFocus = focused && focused !== document.body && !main?.contains(focused) && _chestRewardVisible(focused);
      if (_chestLibraryReady() && entry?.ready && !entry.popup && campaign && !dialog && !otherFocus) triggerChestRewardPopup(entry);
      if (hasPendingVictoryResults() && !hasPendingChestReward() && campaign && !dialog) {
        const dock = document.getElementById('mobileBottomDock');
        const nativeDockFocus = _chestRewardVisible(dock) && dock.contains(focused);
        if (!otherFocus || nativeDockFocus) {
          _pendingVictoryResults = null;
          renderVictoryResults();
        }
      }
      _watchChestRewards();
    }
    function _queueChestReward(binding, readyAt, receipt = Object.freeze({})) {
      if (_claimedChestReceipts.has(receipt) || _pendingChestRewards.some(entry => (entry.receipt === receipt || (receipt.id && entry.receipt.id === receipt.id)))) return;
      const entry = { binding, readyAt, receipt, ready: false, popup: null, timer: null, claimTimer: null };
      _pendingChestRewards.push(entry);
      if (!_chestLibraryReady()) _retryChestLibrary();
      entry.timer = setTimeout(() => {
        entry.timer = null;
        entry.ready = true;
        _flushChestRewards();
      }, Math.max(0, readyAt - performance.now()));
      _watchChestRewards();
    }
    function _capturePendingChestPilotResume() {
      const binding = _captureChestRewardBinding(), progress = binding.journey.context;
      if (binding.sandbox !== null || progress?.domain !== 'pilot' || !window.NQPilot?.writable ||
          progress.owner !== binding.journey.owner || !_chestRewardCurrent(binding)) return null;
      const token = Object.freeze({});
      const entries = _pendingChestRewards.filter(entry => !entry.direct && _chestRewardCurrent(entry.binding))
        .map(entry => Object.freeze({ readyAt: entry.readyAt, receipt: entry.receipt }));
      _chestPilotTransfers.set(token, Object.freeze({ owner: progress.owner, journeyId: progress.journeyId,
        generation: progress.generation, epoch: binding.journey.epoch, entries: Object.freeze(entries) }));
      return token;
    }
    function _restorePendingChestPilotResume(token) {
      const saved = _chestPilotTransfers.get(token);
      _chestPilotTransfers.delete(token);
      const binding = _captureChestRewardBinding(), progress = binding.journey.context;
      if (!saved || binding.sandbox !== null || progress?.domain !== 'pilot' || !window.NQPilot?.writable ||
          !_chestRewardCurrent(binding) || binding.journey.owner !== saved.owner || progress.owner !== saved.owner ||
          progress.journeyId !== saved.journeyId || !(progress.generation > saved.generation) ||
          !(binding.journey.epoch > saved.epoch)) return false;
      for (const entry of saved.entries) _queueChestReward(binding, entry.readyAt, entry.receipt);
      return true;
    }
    window.NQPilot?.onContextChange(_retireChestRewardContext);

    function triggerChestRewardPopup(entry = null) {
      if(state.gameOver || document.getElementById('autoChestPopup')){ return; }
      if (!_chestLibraryReady()) { _toast('Biblioteca indisponível. O baú continua guardado.', 'info'); _retryChestLibrary(); return; }
      // Keep the existing direct render API used by previews and accessibility
      // checks. Only accepted answer callbacks use the delayed queue above.
      if (!entry) {
        entry = { binding: _captureChestRewardBinding(), readyAt: performance.now(), ready: true,
          receipt: Object.freeze({}), direct: true, popup: null, timer: null, claimTimer: null };
        _pendingChestRewards.push(entry);
      }
      if (!_chestRewardCurrent(entry.binding)) return;
      const popup = document.createElement('div');
      entry.popup = popup;
      popup.className = 'narrative-popup';
      popup.id = 'autoChestPopup';
      popup.innerHTML = `
        <div class="narrative-card nqch-dialog" aria-describedby="nqchStory">
          <div class="nqch-reading" tabindex="0" role="region" aria-label="Narrativa do baú">
            <div class="nqch-vault">
              <span class="nqch-inscription" aria-hidden="true">Relíquia encontrada</span>
              <button type="button" class="nqch-art" aria-label="Abrir baú pela ilustração" data-action="_animateAndClaimChest" data-pass-this="1">
                <span class="nqch-window" aria-hidden="true">
                  <span class="nqch-state nqch-body"><img src="assets/chests/reliquias-sprites.png" alt=""></span>
                  <span class="nqch-state nqch-lid"><img src="assets/chests/reliquias-sprites.png" alt=""></span>
                  <span class="nqch-state nqch-open"><img src="assets/chests/reliquias-sprites.png" alt=""></span>
                  <span class="nqch-key"></span>
                  <span class="nqch-glow"></span>
                  <span class="nqch-motes"><i></i><i></i><i></i><i></i><i></i></span>
                </span>
              </button>
            </div>
            <h3 id="nqchTitle">Baú de Relíquias Ancestrais</h3>
            <p class="nqch-story" id="nqchStory">Entre as névoas, uma pedra azul acende na fechadura. Dentro do baú, os antigos guardiões deixaram um pergaminho ou um equipamento para sua jornada.</p>
          </div>
          <footer class="nqch-footer"><button type="button" class="nqch-trigger" data-action="_animateAndClaimChest" data-pass-this="1">Abrir baú</button></footer>
        </div>`;
      document.body.appendChild(popup);
      nqDialogo(popup);
      popup.querySelector('.nqch-trigger').focus({ preventScroll: true });
      _watchChestRewards();
    }
    window.triggerChestRewardPopup = triggerChestRewardPopup;

    function _animateAndClaimChest(trigger) {
      const popup = trigger.closest('#autoChestPopup');
      const entry = _pendingChestRewards.find(candidate => candidate.popup === popup);
      // Ilustração e botão conduzem à mesma abertura, sem recompensa duplicada.
      if (!popup || popup.dataset.claiming || !entry || !_chestRewardCurrent(entry.binding) || state.gameOver) return;
      if (!_chestLibraryReady()) {
        _withdrawChestReward(entry);
        _toast('Biblioteca indisponível. O baú continua guardado.', 'info');
        _watchChestRewards();
        _retryChestLibrary();
        return;
      }
      popup.dataset.claiming = '1';
      popup.querySelector('.nqch-dialog').classList.add('opening');
      popup.querySelector('.nqch-dialog').setAttribute('aria-busy', 'true');
      popup.querySelectorAll('button').forEach(button => { button.disabled = true; });
      popup.querySelector('.nqch-trigger').textContent = 'Abrindo baú…';
      popup.querySelector('.nqch-reading').focus({ preventScroll: true });
      playSound('chest');
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      entry.claimTimer = setTimeout(() => {
        entry.claimTimer = null;
        if (!_pendingChestRewards.includes(entry) || !_chestRewardCurrent(entry.binding) || state.gameOver) return;
        if (!_chestLibraryReady()) {
          _withdrawChestReward(entry);
          _toast('Biblioteca indisponível. O baú continua guardado.', 'info');
          _watchChestRewards();
          _retryChestLibrary();
          return;
        }
        if (!entry.direct && (document.hidden || !_chestRewardVisible(document.getElementById('mainApp')))) {
          _withdrawChestReward(entry);
          _watchChestRewards();
          return;
        }
        if (entry.receipt.id) {
          if (!_durableChestStore()?.writable) {_withdrawChestReward(entry);return;}
          if (!_claimDurableChest(entry)) {_withdrawChestReward(entry);_watchChestRewards();}
          return;
        }
        _pendingChestRewards.splice(_pendingChestRewards.indexOf(entry), 1);
        _claimedChestReceipts.add(entry.receipt);
        entry.popup = null;
        popup.remove();
        claimChestReward();
        _watchChestRewards();
      }, reducedMotion ? 0 : 1150);
    }
    window._animateAndClaimChest = _animateAndClaimChest;

    function _validDurableChestReward(reward) {
      if (!reward || typeof reward!=='object') return false;
      // Auth can restore stored receipts before the library script has loaded.
      if (reward.kind === 'article') return Number.isSafeInteger(reward.articleIndex) && reward.articleIndex >= 0;
      return reward.kind==='equipment' && ['helmet','glove','armor','weapon','relic','boot'].includes(reward.slot) &&
        reward.item && typeof reward.item.n==='string' && !!reward.item.n &&
        ['common','uncommon','rare','epic','legendary','mythic'].includes(reward.item.rar) &&
        ['atk','def','kno','luck'].every(key=>Number.isFinite(reward.item[key]) && reward.item[key]>=0);
    }
    function _durableChestStore() {
      if (_progressSandboxMode !== null) return null;
      return isCharacterPilot() ? window.NQPilot : window.NQNormalProgress;
    }
    function _mutateDurableChest(id, mutate) {
      const store = _durableChestStore();
      if (!store?.writable || !store.beginTransaction()) return false;
      const snapshot = {score:state.score, gold:state.gold, chestsOpened:state.chestsOpened,
        lives:state.lives, legendaryAbilityUsed:state.legendaryAbilityUsed,
        equipment:JSON.parse(JSON.stringify(state.equipment)), obtainedItems:[...(state.obtainedItems || [])]};
      const articles = unlockedArticles.slice();
      try {
        if (!store.updateChest(id, mutate)) throw Error('Recibo indisponível');
        const saved = isCharacterPilot() ? store.commit(_pilotSavePayload(), state.classBenefits) : _doSaveGame();
        if (!saved) throw Error('Gravação não confirmada');
        return true;
      } catch (error) {
        store.rollback(); Object.assign(_stateData,snapshot); unlockedArticles=articles;
        _toast('O baú continua pendente. Retome a jornada salva para tentar novamente.', 'warning',6000);
        return false;
      }
    }
    function _claimDurableChest(entry) {
      const store=_durableChestStore(), id=entry.receipt.id;
      let receipt=store?.chestReceipts().find(r=>r.id===id);
      if (!receipt) return false;
      if (receipt.phase==='earned') {
        if (!_mutateDurableChest(id, r=>{
          const available = window.NQLibraryCatalog
            ? window.NQLibraryCatalog.availableArticleIndices(nefroArticles, unlockedArticles)
            : nefroArticles.map((_, index) => index).filter(index => !unlockedArticles.includes(index));
          if (Math.random()<0.5 && available.length) {
            r.reward={kind:'article',articleIndex:available[Math.floor(Math.random()*available.length)]};
          } else {
            const rolled=rollItem(state.level,total().luck,false);
            if (!rolled) throw Error('Equipamento indisponível');
            r.reward={kind:'equipment',slot:rolled.slot,item:JSON.parse(JSON.stringify(rolled.item))};
            _markObtained(rolled.item.n);
          }
          r.phase='prepared';
        })) return false;
        receipt=store.chestReceipts().find(r=>r.id===id);
      }
      const finish=()=>{
        const index=_pendingChestRewards.indexOf(entry);if(index>=0)_pendingChestRewards.splice(index,1);
        _claimedChestReceipts.add(entry.receipt);_withdrawChestReward(entry);
        renderHUD();updateBadges();_watchChestRewards();
      };
      if(receipt.phase==='consumed'){finish();return true;}
      const reward=receipt.reward;
      if (!_validDurableChestReward(reward)) return false;
      if(reward.kind==='article') {
        const article = _chestLibraryReady() ? nefroArticles[reward.articleIndex] : null;
        if (!article) {
          _toast('O artigo deste baú está indisponível. A recompensa continua guardada.', 'warning');
          return false;
        }
        let knoGain,chestPoints;
        if(!_mutateDurableChest(id,r=>{
          // An article unlocked elsewhere remains unlocked. Deliver this chest's
          // knowledge/score once, without rerolling or duplicating the collection.
          if (!window.NQLibraryCatalog.articleUnlocked(reward.articleIndex, nefroArticles, unlockedArticles)) {
            unlockedArticles.push(reward.articleIndex);
          }
          nqProgressStorage().setItem('unlockedArticles',JSON.stringify(unlockedArticles));
          state.chestsOpened++;knoGain=state.chestsOpened;chestPoints=30+knoGain*10;
          const relic=state.equipment?.relic;
          if(relic && relic.n!=='Vazio')state.equipment.relic={...relic,kno:(relic.kno||0)+knoGain};
          const prior=Number(nqProgressStorage().getItem('nefroquest_total_accumulated_knowledge')||0);
          if(!Number.isSafeInteger(prior)||prior<0||!Number.isSafeInteger(prior+knoGain))throw Error('Conhecimento inválido');
          nqProgressStorage().setItem('nefroquest_total_accumulated_knowledge',String(prior+knoGain));
          state.score+=chestPoints;r.phase='consumed';r.choice='accept';
        }))return false;
        finish();showChestModal(article,knoGain,chestPoints);
        if(typeof checkAchievements==='function')checkAchievements();return true;
      }
      const binding=_captureJourneyBinding(), currentItem=state.equipment[reward.slot];
      const resolve=choice=>{
        if(!_matchesJourneyBinding(binding))return;
        const current=store.chestReceipts().find(r=>r.id===id);
        if(current?.phase==='consumed'){finish();return;}
        if(!_mutateDurableChest(id,r=>{
          if(choice==='equip') {
            if(JSON.stringify(state.equipment[reward.slot])!==JSON.stringify(currentItem))throw Error('Equipamento mudou');
            if(currentItem && currentItem.n!=='Vazio')state.gold+=_itemSellVal(currentItem);
            _equipJourneyItem(reward.slot, reward.item);
          } else state.gold+=_itemSellVal(reward.item);
          state.score+=20+state.chestsOpened*5;r.phase='consumed';r.choice=choice;
        }))return;
        finish();showForgePopup(reward.item, reward.slot, { choice, previous: currentItem });
      };
      _withdrawChestReward(entry);
      if(!currentItem || currentItem.n==='Vazio')resolve('equip');
      else showEquipComparePopup(reward.slot,currentItem,reward.item,()=>resolve('equip'),()=>resolve('sell'));
      return true;
    }

    function claimChestReward() {
      if(state.gameOver){ log('🚫 Jornada encerrada. Inicie um novo jogo!'); return; }
      if (!_chestLibraryReady()) { log('📚 Biblioteca indisponível neste momento. Tente abrir o baú novamente.'); _retryChestLibrary(); return; }
      
      // 50% scroll/article, 50% equipment
      const isScroll = Math.random() < 0.5;
      const availableArticles = window.NQLibraryCatalog
        ? window.NQLibraryCatalog.availableArticleIndices(nefroArticles, unlockedArticles).map(idx => nefroArticles[idx])
        : nefroArticles.filter((_, idx) => !unlockedArticles.includes(idx));
      
      if (isScroll && availableArticles.length > 0) {
        const randomArticle = availableArticles[Math.floor(Math.random() * availableArticles.length)];
        const articleIndex = nefroArticles.indexOf(randomArticle);
        
        unlockedArticles.push(articleIndex);
        if (!isProgressSandbox()) nqProgressStorage().setItem('unlockedArticles', JSON.stringify(unlockedArticles));
        
        state.chestsOpened++;
        const knoGain = state.chestsOpened;
        if(state.equipment) {
          if (state.equipment.relic && state.equipment.relic.n !== 'Vazio') {
            const r = {...state.equipment.relic};
            r.kno = (r.kno || 0) + knoGain;
            state.equipment.relic = r;
          }
        }
        
        const chestPoints = 30 + state.chestsOpened * 10;
        state.score += chestPoints;
        
        const prevKnoTotal = parseInt(nqProgressStorage().getItem('nefroquest_total_accumulated_knowledge') || '0', 10);
        const newKnoTotal = prevKnoTotal + knoGain;
        if (!isProgressSandbox()) nqProgressStorage().setItem('nefroquest_total_accumulated_knowledge', String(newKnoTotal));
        
        showChestModal(randomArticle, knoGain, chestPoints);
        log(`📚 Baú aberto: ${randomArticle.titulo} — +${knoGain} Conhecimento, +${chestPoints} pontos!`);
        
        renderHUD();
        updateBadges();
        saveGame();
        
        if (typeof checkAchievements === 'function') {
          checkAchievements();
        }
      } else {
        const st = total();
        const rolled = rollItem(state.level, st.luck);
        if (!rolled) {
          log('🧱 Nenhum equipamento disponível.');
          return;
        }
        
        const chestPoints = 20 + state.chestsOpened * 5;
        state.score += chestPoints;
        
        equipOrSell(rolled.slot, rolled.item, (msg, outcome) => {
          showForgePopup(rolled.item, rolled.slot, outcome);
          log(`🎁 Baú de Equipamento! ${msg}`);
          renderHUD();
          updateBadges();
          saveGame();
        });
      }
    }
    window.claimChestReward = claimChestReward;
    
    function showChestModal(article, knoGain, chestPoints) {
      knoGain = knoGain || 1;
      chestPoints = chestPoints || 0;
      const modal = document.getElementById('chestModal');
      const articleDiv = document.getElementById('chestArticle');
      
      const rarities = { 'lendário':'legendary', 'épico':'epic', 'raro':'rare', 'incomum':'uncommon', 'comum':'common' };
      const rarity = rarities[article.raridade] || 'common';
      const card = modal.querySelector('.chest-content');
      card.dataset.rarity = rarity;
      card.dataset.readerRarity = rarities[article.raridade] ? article.raridade : 'comum';
      const rarityLabel = article.raridade ? article.raridade.charAt(0).toUpperCase() + article.raridade.slice(1) : 'Comum';
      document.getElementById('chestSealText').textContent = `${rarityLabel} · Acervo científico`;
      // Mesma estrutura do resumo de artigo (utils.js, _showResumoModal), com a recompensa do baú.
      const secao = (chave, titulo, texto) => `<section class="nqreader-section nqreader-${chave}"><h3>${titulo}</h3><p>${escapeHtml(texto)}</p></section>`;
      articleDiv.innerHTML = `
        <header class="nqreader-heading">
          <div class="nqreader-emblem" aria-hidden="true">
            <svg class="nqscroll-seal" viewBox="0 0 64 64" fill="none"><path class="nqreader-seal-ring" d="M32 3 40 8 49 9 54 18 61 25 58 35 58 44 48 49 42 58 32 57 22 58 16 49 6 44 6 35 3 25 10 18 15 9 24 8Z"/><path d="M22 18h20c4 0 4 7 0 7H28m-6-7c-4 0-4 7 0 7h3m-3-7v19c0 4 5 6 8 3m-4-15v12h14c4 0 4 7 0 7H28m12-19v12M30 30h6m-6 5h6"/><path class="nqreader-seal-spark" d="m32 8 2 4 4 2-4 2-2 4-2-4-4-2 4-2Z"/></svg>
          </div>
          <p class="nqnarr-chapter" id="chestTitle">Pergaminho encontrado${article.ano ? ' · ' + escapeHtml(String(article.ano)) : ''}</p>
          <h2 class="nqscroll-identity">${escapeHtml(article.titulo)}</h2>
          <div class="nqreader-meta"><span id="chestRarity" class="nqreader-rarity nqscroll-rarity">${escapeHtml(rarityLabel)}</span><span class="nqreader-type">Artigo</span></div>
          <p class="nqreader-reference"><span class="nqscroll-authors">${escapeHtml(article.autores)}</span><br><em class="nqscroll-journal">${escapeHtml(article.jornal)}</em></p>
          <p class="nqscroll-reward"><span><strong>+${escapeHtml(String(knoGain))}</strong> Conhecimento</span><span><strong>+${escapeHtml(String(chestPoints))}</strong> Pontos</span><small>${state.chestsOpened} baús abertos</small></p>
        </header>
        <div class="nqreader-sections nqscroll-sections">
          ${secao('resumo', 'Resumo', article.resumo)}
          <div class="nqreader-details">
            ${secao('conclusao', 'Conclusão principal', article.conclusao)}
            ${secao('curiosidade', 'Curiosidade', article.curiosidade)}
            ${secao('impacto', 'Impacto na nefrologia', article.impacto)}
          </div>
        </div>
      `;

      modal.classList.add('show');
      nqDialogo(modal, { painel: modal.querySelector('.chest-content'), visivel: el => el.classList.contains('show') });
      // Raridade alta soa quando o selo se revela (ver atraso em game.css).
      if (rarity === 'legendary' || rarity === 'epic') {
        setTimeout(() => { if (modal.classList.contains('show')) playSound('levelup'); }, 350);
      }
    }
    
    function closeChestModal() {
      document.getElementById('chestModal').classList.remove('show');
    }
    

    // ============ SISTEMA DE ESTATÍSTICAS E DESEMPENHO ============
    const STATS_STORAGE_KEY = 'nefroquest-detailed-stats';
    const DETAILED_STATS_SCHEMA_VERSION = 1;

    function _defaultDetailedStats() {
      return {
        schemaVersion: DETAILED_STATS_SCHEMA_VERSION,
        totalQuestions: 0,
        totalCorrect: 0,
        totalWrong: 0,
        byTopic: {},
        byCategory: {},
        questionHistory: [],
        dailyActivity: {},
        timeStats: { totalTime: 0, questionCount: 0 },
        mostMissed: {},
        syncedMastered: []
      };
    }

    function _isDetailedStatsRecord(value) {
      return !!value && typeof value === 'object' && !Array.isArray(value);
    }

    function _nonNegativeStat(value, integer = true) {
      const parsed = Number(value);
      if (!Number.isFinite(parsed) || parsed < 0) return 0;
      return integer ? Math.trunc(parsed) : parsed;
    }

    function _normaliseAnswerBuckets(value) {
      if (!_isDetailedStatsRecord(value)) return {};
      const normalised = {};
      Object.entries(value).forEach(([key, entry]) => {
        if (!_isDetailedStatsRecord(entry)) return;
        const correct = _nonNegativeStat(entry.correct);
        const wrong = _nonNegativeStat(entry.wrong);
        normalised[key] = {
          ...entry,
          correct,
          wrong,
          total: Math.max(_nonNegativeStat(entry.total), correct + wrong)
        };
      });
      return normalised;
    }

    function _migrateDetailedStats(input) {
      const source = _isDetailedStatsRecord(input) ? input : {};
      const s = { ...source };
      const hadDailyActivity = _isDetailedStatsRecord(source.dailyActivity);

      s.schemaVersion = DETAILED_STATS_SCHEMA_VERSION;
      s.totalCorrect = _nonNegativeStat(source.totalCorrect);
      s.totalWrong = _nonNegativeStat(source.totalWrong);
      s.totalQuestions = Math.max(
        _nonNegativeStat(source.totalQuestions),
        s.totalCorrect + s.totalWrong
      );
      s.byTopic = _normaliseAnswerBuckets(source.byTopic);
      s.byCategory = _normaliseAnswerBuckets(source.byCategory);
      s.questionHistory = Array.isArray(source.questionHistory)
        ? source.questionHistory.filter(_isDetailedStatsRecord)
        : [];
      s.syncedMastered = Array.isArray(source.syncedMastered)
        ? source.syncedMastered.filter(id => typeof id === 'string' || typeof id === 'number')
        : [];

      s.mostMissed = {};
      if (_isDetailedStatsRecord(source.mostMissed)) {
        Object.entries(source.mostMissed).forEach(([key, entry]) => {
          if (!_isDetailedStatsRecord(entry)) return;
          s.mostMissed[key] = {
            ...entry,
            count: _nonNegativeStat(entry.count)
          };
        });
      }

      const timeStats = _isDetailedStatsRecord(source.timeStats) ? source.timeStats : {};
      s.timeStats = {
        ...timeStats,
        totalTime: _nonNegativeStat(timeStats.totalTime, false),
        questionCount: _nonNegativeStat(timeStats.questionCount)
      };

      s.dailyActivity = {};
      if (hadDailyActivity) {
        Object.entries(source.dailyActivity).forEach(([date, entry]) => {
          if (!_isDetailedStatsRecord(entry)) return;
          const count = _nonNegativeStat(entry.count);
          s.dailyActivity[date] = {
            ...entry,
            count,
            time: _nonNegativeStat(entry.time, false),
            correct: Math.min(count, _nonNegativeStat(entry.correct))
          };
        });
      } else {
        s.questionHistory.forEach(historyItem => {
          if (typeof historyItem.date !== 'string') return;
          const dateStr = historyItem.date.slice(0, 10);
          if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
          if (!s.dailyActivity[dateStr]) {
            s.dailyActivity[dateStr] = { count: 0, time: 0, correct: 0 };
          }
          s.dailyActivity[dateStr].count++;
          if (historyItem.correct) s.dailyActivity[dateStr].correct++;
          if (_nonNegativeStat(historyItem.time, false) > 0) {
            s.dailyActivity[dateStr].time += _nonNegativeStat(historyItem.time, false);
          }
        });
      }

      return s;
    }

    function getDetailedStats() {
      const raw = nqProgressStorage().getItem(STATS_STORAGE_KEY);
      if (!raw) return _defaultDetailedStats();
      try {
        const parsed = JSON.parse(raw);
        return _migrateDetailedStats(parsed);
      } catch(e) {
        return _defaultDetailedStats();
      }
    }

    function saveDetailedStats(stats) {
      if (isProgressSandbox()) return;
      if (!stats.schemaVersion) stats.schemaVersion = DETAILED_STATS_SCHEMA_VERSION;
      try { nqProgressStorage().setItem(STATS_STORAGE_KEY, JSON.stringify(stats)); } catch(e) { console.error('[NQ] saveDetailedStats failed', e); }
    }
    
    function trackQuestionAnswer(question, isCorrect, timeSpent) {
      if (isProgressSandbox()) return;
      const stats = getDetailedStats();
      const safeQuestion = _isDetailedStatsRecord(question) ? question : {};
      const topic = safeQuestion.t || 'Geral';
      const cat = safeQuestion.c || safeQuestion.cat || 'geral';
      const questionText = String(safeQuestion.q || '');
      const safeTimeSpent = _nonNegativeStat(timeSpent, false);
      
      // Atualizar totais
      stats.totalQuestions++;
      if (isCorrect) {
        stats.totalCorrect++;
      } else {
        stats.totalWrong++;
      }
      
      // Atualizar por tema
      if (!stats.byTopic[topic]) {
        stats.byTopic[topic] = { correct: 0, wrong: 0, total: 0 };
      }
      stats.byTopic[topic].total++;
      if (isCorrect) stats.byTopic[topic].correct++;
      else stats.byTopic[topic].wrong++;

      // Atualizar por categoria
      if (!stats.byCategory[cat]) {
        stats.byCategory[cat] = { correct: 0, wrong: 0, total: 0 };
      }
      stats.byCategory[cat].total++;
      if (isCorrect) stats.byCategory[cat].correct++;
      else stats.byCategory[cat].wrong++;
      
      // Atualizar questões mais erradas
      if (!isCorrect) {
        const qKey = questionText.substring(0, 50) || 'Questão sem título';
        if (!_isDetailedStatsRecord(stats.mostMissed[qKey])) {
          stats.mostMissed[qKey] = { question: questionText, topic: topic, count: 0 };
        }
        stats.mostMissed[qKey].count++;
      }
      
      // Atualizar atividade diária persistente (YYYY-MM-DD local)
      const offset = new Date().getTimezoneOffset();
      const localDate = new Date(new Date().getTime() - (offset * 60 * 1000));
      const localDateStr = localDate.toISOString().split('T')[0];
      if (!stats.dailyActivity[localDateStr]) {
        stats.dailyActivity[localDateStr] = { count: 0, time: 0, correct: 0 };
      }
      stats.dailyActivity[localDateStr].count++;
      if (isCorrect) stats.dailyActivity[localDateStr].correct++;
      if (safeTimeSpent > 0) stats.dailyActivity[localDateStr].time += safeTimeSpent;
      
      // Atualizar tempo
      if (safeTimeSpent > 0) {
        stats.timeStats.totalTime += safeTimeSpent;
        stats.timeStats.questionCount++;
      }
      
      // ID da questão: no deck o qid fica em `id` (buildDeck: id = t.qid).
      const _qid = safeQuestion.qid || safeQuestion.id;

      // Mantém o mapa granular alinhado em campanha, estudo e prova.
      if (typeof nqRecordAnswer === 'function') {
        try {
          nqRecordAnswer(_qid, isCorrect, cat, questionText);
        } catch (error) {
          // O mapa é complementar: uma preferência local corrompida não pode
          // interromper a resposta, a correção ou o salvamento da sessão.
          console.warn('[NQ] Não foi possível atualizar o mapa de prática.', error);
        }
      }

      // Histórico (últimas 100)
      stats.questionHistory.unshift({
        qid: _qid,
        topic: topic,
        correct: isCorrect,
        time: safeTimeSpent,
        ...(isCharacterPilot() ? {domain:'pilot', journeyId:window.NQPilot?.journeyId} : {}),
        date: new Date().toISOString()
      });
      if (stats.questionHistory.length > 100) {
        stats.questionHistory = stats.questionHistory.slice(0, 100);
      }

      // Persistir ID no conjunto de todas as respondidas
      try {
        const answeredQids = JSON.parse(nqProgressStorage().getItem('nefroquest-all-answered-qids') || '[]');
        if (_qid && !answeredQids.includes(_qid)) {
          answeredQids.push(_qid);
          nqProgressStorage().setItem('nefroquest-all-answered-qids', JSON.stringify(answeredQids));
        }
      } catch (e) {
        console.error('[NQ] save all-answered-qids failed', e);
      }

      // Evitar duplo-registro na sincronização retroativa
      const qId = safeQuestion.id || safeQuestion.qid;
      if (isCorrect && qId) {
        stats.syncedMastered = stats.syncedMastered || [];
        if (!stats.syncedMastered.includes(qId)) {
          stats.syncedMastered.push(qId);
        }
      }
      
      saveDetailedStats(stats);
    }
    
    function syncMasteredToDetailedStats() {
      // Recarregar _masteredSet do localStorage para garantir que pegamos alterações da nuvem ou de outros scripts
      try {
        const raw = JSON.parse(nqProgressStorage().getItem(MASTERED_KEY) || "[]");
        const valid = raw.map(id => typeof id === 'number' ? String(id) : id).filter(id => typeof id === "string" && id.length > 0);
        _masteredSet = new Set(valid);
      } catch (e) {
        console.error('[NQ] Reloading _masteredSet failed', e);
      }

      if (!questionBank) return;

      const stats = getDetailedStats() || {};
      stats.syncedMastered = stats.syncedMastered || [];
      const syncedSet = new Set(stats.syncedMastered);
      let changed = false;

      const bankMap = {};
      questionBank.forEach(q => { bankMap[q.id] = q; });

      // Contar quantos itens do _masteredSet pertencem a cada categoria e tópico
      const masteredCountsByCat = {};
      const masteredCountsByTopic = {};
      
      _masteredSet.forEach(id => {
        const q = bankMap[id];
        if (q) {
          const cat = q.c || 'geral';
          const topic = q.t || 'Geral';
          masteredCountsByCat[cat] = (masteredCountsByCat[cat] || 0) + 1;
          masteredCountsByTopic[topic] = (masteredCountsByTopic[topic] || 0) + 1;
          
          // Adicionar também ao syncedMastered se não estiver lá
          if (!syncedSet.has(id)) {
            stats.syncedMastered.push(id);
            syncedSet.add(id);
            changed = true;
          }
        }
      });

      // Ajustar estatísticas por categoria para garantir que refletem pelo menos as questões masterizadas
      stats.byCategory = stats.byCategory || {};
      Object.keys(masteredCountsByCat).forEach(cat => {
        const requiredCorrect = masteredCountsByCat[cat];
        stats.byCategory[cat] = stats.byCategory[cat] || { correct: 0, wrong: 0, total: 0 };
        const currentCorrect = stats.byCategory[cat].correct || 0;
        if (currentCorrect < requiredCorrect) {
          const diff = requiredCorrect - currentCorrect;
          stats.byCategory[cat].correct = requiredCorrect;
          stats.byCategory[cat].total = (stats.byCategory[cat].total || 0) + diff;
          stats.totalCorrect = (stats.totalCorrect || 0) + diff;
          stats.totalQuestions = (stats.totalQuestions || 0) + diff;
          changed = true;
        }
      });

      // Ajustar estatísticas por tópico
      stats.byTopic = stats.byTopic || {};
      Object.keys(masteredCountsByTopic).forEach(topic => {
        const requiredCorrect = masteredCountsByTopic[topic];
        stats.byTopic[topic] = stats.byTopic[topic] || { correct: 0, wrong: 0, total: 0 };
        const currentCorrect = stats.byTopic[topic].correct || 0;
        if (currentCorrect < requiredCorrect) {
          const diff = requiredCorrect - currentCorrect;
          stats.byTopic[topic].correct = requiredCorrect;
          stats.byTopic[topic].total = (stats.byTopic[topic].total || 0) + diff;
          changed = true;
        }
      });

      if (changed) {
        saveDetailedStats(stats);
      }
    }
    window.syncMasteredToDetailedStats = syncMasteredToDetailedStats;
    
    // Eixos da nefrologia — um eixo por categoria do banco (17 no total)
    // ── Study mode UI ─────────────────────── js/study-mode.js ──
    
    function setStudyMode(mode, topic = null) {
      studyMode = mode;
      selectedTopic = topic || 'all';
      
      let message = '';
      if (mode === 'all') {
        message = '🎲 Modo: Todas as questões';
      } else if (mode === 'review') {
        message = '🔄 Modo: Revisão de erros';
      } else if (mode === 'topic') {
        message = `📖 Modo: ${topic}`;
      }
      
      log(message);
      
      // Reiniciar jogo com novo modo
      if (state.gameStarted) {
        if (confirm('Deseja reiniciar o jogo com o novo modo de estudo?')) {
          startNewFromWelcome();
        }
      }
    }
    
    function filterQuestionsByMode(allQuestions) {
      if (studyMode === 'all') {
        return allQuestions;
      } else if (studyMode === 'review') {
        const stats = getDetailedStats();
        const missedTopics = Object.keys(stats.mostMissed).map(k => stats.mostMissed[k].topic);
        return allQuestions.filter(q => missedTopics.includes(q.t));
      } else if (studyMode === 'topic' && selectedTopic !== 'all') {
        return allQuestions.filter(q => q.t === selectedTopic);
      }
      return allQuestions;
    }

    // ============ MODO PROVA SIMULADA ============

    function _mentorJourneyQuestion() {
      const cur = state.current;
      if (!state.gameStarted || !cur || !state.answered || _currentQuestionRevision?.historical || isBossBattle()) return null;
      const binding = _captureJourneyBinding();
      return {
        source: 'journey', qid: String(cur.id), q: cur.q, opts: cur.o,
        ans: cur.a, exp: cur.e, chosen: state.questionAnswer?.choice,
        isCurrent: () => _matchesJourneyBinding(binding) && state.gameStarted && state.current === cur &&
          state.answered && !_currentQuestionRevision?.historical && !isBossBattle()
      };
    }

    function openOraculoFromJourney(trigger) {
      if (window.NQGuestJourney?.active) return;
      // No Confronto Final (últimas 10 questões) o Oráculo é silenciado.
      if (typeof isBossBattle === 'function' && isBossBattle()) {
        _showOracleBlockedNarrative();
        return;
      }
      // O Oráculo discute a questão EM TELA. Se ainda não foi respondida,
      // orienta o jogador a responder primeiro.
      if (state.current && !state.answered) {
        _showOracleAnswerFirst();
        return;
      }
      // O contexto é da apresentação respondida, vinculado à mesma sessão.
      window.setMentorQuestion?.(_mentorJourneyQuestion());
      if (typeof window.openMentorModal === 'function') window.openMentorModal(trigger);
    }
    window.openOraculoFromJourney = openOraculoFromJourney;

    function _showOracleAnswerFirst() {
      document.getElementById('oracleAnswerFirstPopup')?.remove();
      const popup = document.createElement('div');
      popup.id = 'oracleAnswerFirstPopup';
      popup.className = 'nq-overlay';
      popup.dataset.nqUi = 'lumen';
      popup.style.cssText = 'z-index:99999;background:rgba(0,0,0,.8);';
      popup.innerHTML = `
        <div class="modal-content nq-aviso-oraculo">
          <button class="popup-x" data-remove-id="oracleAnswerFirstPopup" aria-label="Fechar">✕</button>
          <h3>O Oráculo aguarda</h3>
          <p>Tente responder primeiro a questão para discutirmos depois.</p>
          <button class="btn gold" data-remove-id="oracleAnswerFirstPopup">Vou responder</button>
        </div>`;
      document.body.appendChild(popup);
      nqDialogo(popup, { painel: popup.firstElementChild });
      // (fechar-ao-clicar-fora removido — usa o X)
      if (typeof playSound === 'function') playSound('click');
    }

    function _showOracleBlockedNarrative() {
      document.getElementById('oracleBlockedPopup')?.remove();
      const popup = document.createElement('div');
      popup.id = 'oracleBlockedPopup';
      popup.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.9);display:flex;align-items:center;justify-content:center;padding:20px;box-sizing:border-box;animation:fadeIn 0.4s ease;';
      popup.innerHTML = `
        <div style="position:relative;max-width:440px;width:100%;background:linear-gradient(160deg,#0a0118 0%,#120230 50%,#0a0118 100%);border:2px solid rgba(168,85,247,0.7);border-radius:16px;padding:26px 22px;text-align:center;box-shadow:0 0 50px rgba(168,85,247,0.4),inset 0 0 50px rgba(0,0,0,0.6);">
          <button class="popup-x" data-remove-id="oracleBlockedPopup" aria-label="Fechar">✕</button>
          <div style="font-size:2rem;margin-bottom:10px;">🔮💀</div>
          <h3 style="font-family:'Cinzel',serif;color:#d8b4fe;font-size:1.05rem;letter-spacing:1px;margin:0 0 12px;text-shadow:0 0 18px rgba(168,85,247,0.7);">O Oráculo Silenciou</h3>
          <p style="font-family:'Philosopher',serif;color:#c4b5fd;font-size:0.88rem;line-height:1.65;font-style:italic;margin:0 0 20px;">
            No Trono da Uremia, a magia sombria do Arqui-Nefromante sufoca toda sabedoria externa. O Oráculo dos Néfrons não tem poder neste lugar — apenas o <strong style="color:#e9d5ff;">seu próprio conhecimento</strong> decidirá o destino do reino.
          </p>
          <button data-remove-id="oracleBlockedPopup" style="font-family:'Cinzel',serif;background:linear-gradient(180deg,#7c3aed 0%,#5b21b6 100%);border:2px solid #a855f7;border-radius:10px;color:#f3e8ff;font-size:0.85rem;font-weight:700;letter-spacing:2px;text-transform:uppercase;padding:11px 26px;cursor:pointer;box-shadow:0 0 18px rgba(168,85,247,0.5);">Enfrentar sozinho</button>
        </div>`;
      document.body.appendChild(popup);
      nqDialogo(popup, { painel: popup.firstElementChild });
      // (fechar-ao-clicar-fora removido — usa o X)
      if (typeof playSound === 'function') playSound('boss');
    }

    function goToWelcomeFromGame() {
      if (window.NQGuestJourney?.active) return window.NQGuestJourney.leave();
      if (isProgressSandbox()) {
        exitProgressSandbox();
        return;
      }
      document.body.classList.remove('rd-game-over', 'boss-battle-mode', 'arqui-nefromante-final', 'boss-hp-critical');
      // A prova restaura o que escondeu; fecha antes de a jornada sair de cena.
      if (document.getElementById('examPage')) _examFechar();
      document.getElementById('mainApp')?.classList.add('hidden');
      const ws = document.getElementById('welcomeScreen');
      if (ws) {
        ws.style.opacity = '';
        ws.style.transition = '';
        ws.classList.remove('hidden');
      }
      // Garantir que a barra de status mobile não sobreponha os menus da welcome screen
      document.getElementById('mobileStatusBar')?.classList.remove('active');
      refreshWelcomeSave();
      const title = ws?.querySelector('#atriumTitle');
      if (title) { title.tabIndex = -1; title.focus({ preventScroll: true }); }
      if (typeof startWelcomeMusic === 'function' && musicEnabled && !welcomeMusicStarted) startWelcomeMusic(true);
    }
    window.goToWelcomeFromGame = goToWelcomeFromGame;


    // ============ MOBILE DRAWER & BOTTOM DOCK ============
    (function initMobile() {
      const overlay    = document.getElementById('mobileOverlay');
      const leftPanel  = document.querySelector('.panel.left');
      const bottomDock = document.getElementById('mobileBottomDock');
      // Consultar [hidden] dentro de body:has(...) fazia o WebKit reavaliar a
      // página a cada artigo filtrado. Só o dock decide se oferece o atalho.
      function syncDockHero() {
        const available = bottomDock.style.display === 'flex' && !bottomDock.matches('[hidden], .hidden')
          && bottomDock.querySelector(':scope > .mdock-btn.personagem[data-action="openMobileDrawer"]:not(:disabled):not([hidden]):not(.hidden)');
        bottomDock.toggleAttribute('data-hero-available', !!available);
      }
      const dockHeroObserver = new MutationObserver(syncDockHero);
      dockHeroObserver.observe(bottomDock, {
        childList: true, subtree: true, attributes: true,
        attributeFilter: ['style', 'hidden', 'class', 'disabled', 'data-action'],
      });
      syncDockHero();
      // O menu acompanha as linhas reais do dock, inclusive com texto ampliado.
      const dockSizeObserver = new ResizeObserver(() => {
        const height = Math.ceil(bottomDock.getBoundingClientRect().height);
        if (height > 0) {
          document.body.style.setProperty('--nq-mobile-dock-height', `${height}px`);
        }
      });
      dockSizeObserver.observe(bottomDock, { box: 'border-box' });
      let drawerCloseTimer = null;
      function isMobile() { return window.innerWidth <= 768; }
      function openDrawer() {
        // O gesto vem do documento inteiro. No Átrio e no Portal a gaveta fica
        // oculta e, na tela larga, o herói já ocupa a coluna ao lado da questão.
        if (!isMobile() || mainAppEl.hidden || mainAppEl.inert || mainAppEl.classList.contains('hidden')) return;
        leftPanel.inert = false;
        clearTimeout(drawerCloseTimer);
        leftPanel._drawerReturnFocus = document.activeElement;
        // No modo arqui-nefromante-final (mobile), mostrar o herói individual normalmente
        const isArquiFinal = document.body.classList.contains('arqui-nefromante-final');
        const lumenApp = leftPanel.closest('#mainApp[data-nq-ui="lumen"]');
        const heroSection  = leftPanel.querySelector('.hero');
        const partyPanel   = document.getElementById('bossPartyPanel');
        const hudSection   = leftPanel.querySelector('.hud');
        const storySection = leftPanel.querySelector('.story');
        const logSection   = leftPanel.querySelector('.log');
        const equipSection = leftPanel.querySelector('.equip');
        const badgesSection = leftPanel.querySelector('.badges-container');
        if (isArquiFinal && !lumenApp) {
          // Forçar display nos elementos normais do herói (sobrescreve o !important do boss mode)
          if (heroSection)   heroSection.setAttribute('style', 'display:block!important');
          if (hudSection)    hudSection.setAttribute('style', 'display:grid!important;grid-template-columns:repeat(3,1fr)!important');
          if (storySection)  storySection.setAttribute('style', 'display:block!important');
          if (logSection)    logSection.setAttribute('style', 'display:block!important');
          if (equipSection)  equipSection.setAttribute('style', 'display:block!important');
          if (badgesSection) badgesSection.setAttribute('style', 'display:block!important');
          if (partyPanel)    partyPanel.setAttribute('style', 'display:none!important');
          // Marcar para restaurar ao fechar
          leftPanel._arquiDrawerOpen = true;
        }
        const useLumenDrawer = !!lumenApp;
        if (useLumenDrawer) {
          // Mantém o painel dentro da Câmara de Conduta para preservar o circuito
          // visual; o overlay passa ao mesmo contexto de empilhamento.
          leftPanel._lumenDrawerOpen = true;
          if (overlay.parentElement !== lumenApp) {
            overlay._lumenOriginalParent = overlay.parentElement;
            overlay._lumenOriginalNextSibling = overlay.nextSibling;
            lumenApp.appendChild(overlay);
          }
          leftPanel.style.cssText = '';
        } else {
          // Telas legadas ainda precisam escapar do stacking context do app.
          if (leftPanel.parentElement !== document.body) {
            leftPanel._originalParent = leftPanel.parentElement;
            leftPanel._originalNextSibling = leftPanel.nextSibling;
            document.body.appendChild(leftPanel);
          }
          leftPanel.style.cssText = [
            'position: fixed',
            'top: 0',
            'left: 0',
            'width: 100vw',
            'height: 100vh',
            'z-index: 9600',
            'overflow-y: auto',
            'border-radius: 0',
            'padding-bottom: 160px',
            'background: linear-gradient(180deg, #1e3a5f 0%, #162d4a 50%, #0f2035 100%)',
            'border: 2px solid #3a6a9a',
            'transform: translateX(0)',
            'display: block'
          ].join(';');
        }
        leftPanel.classList.add('mobile-open');
        overlay.classList.add('active');
        document.body.style.overflow = 'hidden';
        let closeBtn = leftPanel.querySelector('.drawer-close-btn');
        if (!closeBtn) {
          closeBtn = document.createElement('button');
          closeBtn.className = 'drawer-close-btn';
          closeBtn.onclick = closeDrawer;
        }
        closeBtn.innerHTML = useLumenDrawer ? '&#10005;' : '&#10005; Fechar';
        closeBtn.setAttribute('aria-label', 'Fechar painel do herói');
        closeBtn.title = 'Fechar';
        if (useLumenDrawer) {
          closeBtn.style.cssText = '';
          leftPanel.insertBefore(closeBtn, leftPanel.firstChild);
        } else {
          closeBtn.style.cssText = 'display:inline-flex!important;width:auto!important;padding:7px 18px!important;background:rgba(255,215,0,0.10)!important;border:1px solid rgba(255,215,0,0.30)!important;border-radius:8px!important;color:#ffd700!important;font-size:0.65rem!important;font-weight:700!important;cursor:pointer!important;text-transform:uppercase!important;letter-spacing:1px!important;margin:12px 16px 20px!important;align-self:flex-start!important;';
          leftPanel.appendChild(closeBtn);
        }
        closeBtn.focus({ preventScroll: true });
      }
      function closeDrawer() {
        clearTimeout(drawerCloseTimer);
        const wasOpen = leftPanel.classList.contains('mobile-open');
        const activeBeforeClose = document.activeElement;
        leftPanel.classList.remove('mobile-open');
        overlay.classList.remove('active');
        document.body.style.overflow = '';
        // Remover estilos inline
        leftPanel.style.cssText = '';
        // Devolver o panel.left ao seu pai original
        if (leftPanel._originalParent) {
          if (leftPanel._originalNextSibling) {
            leftPanel._originalParent.insertBefore(leftPanel, leftPanel._originalNextSibling);
          } else {
            leftPanel._originalParent.appendChild(leftPanel);
          }
          leftPanel._originalParent = null;
          leftPanel._originalNextSibling = null;
        }
        if (leftPanel._lumenDrawerOpen) {
          leftPanel._lumenDrawerOpen = false;
          if (overlay._lumenOriginalParent) {
            if (overlay._lumenOriginalNextSibling) {
              overlay._lumenOriginalParent.insertBefore(overlay, overlay._lumenOriginalNextSibling);
            } else {
              overlay._lumenOriginalParent.appendChild(overlay);
            }
            overlay._lumenOriginalParent = null;
            overlay._lumenOriginalNextSibling = null;
          }
        }
        // Restaurar estado do boss mode: remover estilos inline e deixar CSS tomar conta
        if (leftPanel._arquiDrawerOpen) {
          leftPanel._arquiDrawerOpen = false;
          const heroSection   = leftPanel.querySelector('.hero');
          const hudSection    = leftPanel.querySelector('.hud');
          const storySection  = leftPanel.querySelector('.story');
          const logSection    = leftPanel.querySelector('.log');
          const equipSection  = leftPanel.querySelector('.equip');
          const badgesSection = leftPanel.querySelector('.badges-container');
          const partyPanel    = document.getElementById('bossPartyPanel');
          // Remover atributos style inline para que o CSS do boss mode volte a controlar
          if (heroSection)   heroSection.removeAttribute('style');
          if (hudSection)    hudSection.removeAttribute('style');
          if (storySection)  storySection.removeAttribute('style');
          if (logSection)    logSection.removeAttribute('style');
          if (equipSection)  equipSection.removeAttribute('style');
          if (badgesSection) badgesSection.removeAttribute('style');
          if (partyPanel)    partyPanel.removeAttribute('style');
        }
        if (wasOpen && leftPanel._drawerReturnFocus?.isConnected
          && (!activeBeforeClose || activeBeforeClose === document.body || leftPanel.contains(activeBeforeClose))) {
          leftPanel._drawerReturnFocus.focus({ preventScroll: true });
        }
        leftPanel._drawerReturnFocus = null;
        leftPanel.inert = isMobile();
      }
      // Expor globalmente para o botão do bottom dock
      window.openMobileDrawer = openDrawer;
      // (window._applyMobileState removido em v10.90 — sem chamadores externos;
      //  applyMobileState() é chamado internamente direto)
      function applyMobileState() {
        leftPanel.inert = isMobile() && !leftPanel.classList.contains('mobile-open');
        const heroBtn = document.getElementById('mobileHeroBtn');
        if (isMobile()) {
          const mainAppVisible = !document.getElementById('mainApp').classList.contains('hidden');
          const welcomeVisible = !document.getElementById('welcomeScreen').classList.contains('hidden');
          bottomDock.style.display = mainAppVisible ? 'flex' : 'none';
          if (heroBtn) heroBtn.style.display = mainAppVisible ? 'flex' : 'none';
        } else {
          bottomDock.style.display = 'none';
          if (heroBtn) heroBtn.style.display = 'none';
          closeDrawer();
          leftPanel.querySelector('.drawer-close-btn')?.remove();
        }
      }
      overlay.addEventListener('click', closeDrawer);
      leftPanel.addEventListener('keydown', function(e) {
        if (!leftPanel.classList.contains('mobile-open')) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          closeDrawer();
          return;
        }
        if (e.key !== 'Tab') return;
        const controls = Array.from(leftPanel.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]'))
          .filter(element => element.getClientRects().length && !element.closest('[hidden], [inert], .hidden'));
        const first = controls[0], last = controls[controls.length - 1];
        if (!first) return;
        if (e.shiftKey && (document.activeElement === first || !leftPanel.contains(document.activeElement))) {
          e.preventDefault(); last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !leftPanel.contains(document.activeElement))) {
          e.preventDefault(); first.focus();
        }
      });
      // Fechar drawer ao clicar em botão dentro do painel esquerdo
      leftPanel.addEventListener('click', function(e) {
        if (isMobile() && e.target.closest('button') && !e.target.closest('.drawer-close-btn, .stat-badge, .slot-diablo') && !e.target.closest('.forge-popup') && !e.target.closest('.narrative-popup')) {
          clearTimeout(drawerCloseTimer);
          drawerCloseTimer = setTimeout(closeDrawer, 200);
        }
      });
      window.addEventListener('resize', applyMobileState);
      const mainAppEl = document.getElementById('mainApp');
      const welcomeEl = document.getElementById('welcomeScreen');
      const observer = new MutationObserver(function() {
        if (isMobile()) {
          const mainAppVisible = !mainAppEl.classList.contains('hidden');
          const welcomeVisible = !welcomeEl.classList.contains('hidden');
          const _heroBtn = document.getElementById('mobileHeroBtn');
          bottomDock.style.display = mainAppVisible ? 'flex' : 'none';
          if (_heroBtn) _heroBtn.style.display = mainAppVisible ? 'flex' : 'none';
          if (mainAppVisible) closeDrawer();
          if (welcomeVisible) refreshWelcomeSave();
          // Ocultar barra de status ao sair do jogo para qualquer tela
          if (!mainAppVisible) document.getElementById('mobileStatusBar')?.classList.remove('active');
        }
      });
      observer.observe(mainAppEl, { attributes: true, attributeFilter: ['class'] });
      observer.observe(welcomeEl, { attributes: true, attributeFilter: ['class'] });
      applyMobileState();
      // Garantir que o dock apareça mesmo se innerWidth ainda não estava calculado
      setTimeout(applyMobileState, 100);
      setTimeout(applyMobileState, 500);
    })();

    // === LORE DO PERSONAGEM (clique no retrato) ===
    const heroLores = {
      nephros: {
        p1: "Dr. Nephros nasceu às margens do Rio Glomerular, filho de um humilde filtrador de toxinas e de uma sábia guardiã da homeostase. Desde criança, enquanto outros brincavam, ele estudava a maré dos eletrólitos e sussurrava segredos com os néfrons do vale.",
        p2: "Quando o Arqui-Nefromante corrompeu as águas do Reino e transformou néfrons saudáveis em escória fibrótica, Nephros jurou em nome do KDIGO que percorreria cada cripta e cada túbulo até restaurar o equilíbrio — ou morrer tentando."
      },
      aquaria: {
        p1: "Dra. Aquaria cresceu no coração do Lago Osmótico, onde aprendeu a dançar com as moléculas de água antes mesmo de aprender a caminhar. Dizem que ela pode sentir a osmolaridade do ar e prever uma hiponatremia antes que qualquer exame confirme.",
        p2: "Quando o Arqui-Nefromante desviou as correntes do Lago e transformou a água pura em veneno urêmico, Aquaria pegou seu cetro de diuréticos e partiu. Ela não luta por glória — luta porque nenhum rim merece sofrer em silêncio."
      },
      glomerulus: {
        p1: "Dr. Glomerulus é o tipo de cientista que prefere uma biópsia renal a um jantar de gala. Criado em um laboratório subterrâneo por um excêntrico nefropatologista, aprendeu a ler padrões de imunofluorescência como outros leem poesia — com paixão e precisão.",
        p2: "Quando o Arqui-Nefromante começou a semear depósitos de imunocomplexos pelo reino, Glomerulus reconheceu o padrão: era um padrão mesangial tipo III com crescentes. Pegou seu microscópio de combate e declarou guerra. A ciência seria sua espada."
      }
    };

    function showHeroLore() {
      if (!state.character || !heroLores[state.character]) return;
      const char = characters[state.character];
      const lore = heroLores[state.character];
      const img = ui.heroImg ? ui.heroImg.src : '';
      const existing = document.getElementById('heroLoreModal');
      if(existing) existing.remove();

      // Usa total() (base + equipamento), a MESMA fonte do painel "Atributos
      // Totais" do herói — antes lia state.stats (sem equipamento) e divergia.
      const st = (typeof total === 'function') ? total() : (state.stats || {});
      const lvl = state.level || 1;
      const statsHtml = `
        <p class="nqlore-stats-caption">Nível ${lvl} · atributos totais</p>
        <dl class="nqlore-stats" aria-label="Atributos totais do guardião">
          <div><dt>Ataque</dt><dd>${st.atk || 0}</dd></div>
          <div><dt>Defesa</dt><dd>${st.def || 0}</dd></div>
          <div><dt>Conhecimento</dt><dd>${st.kno || 0}</dd></div>
          <div><dt>Sorte</dt><dd>${st.luck || 0}</dd></div>
        </dl>
      `;

      const modal = document.createElement('div');
      modal.id = 'heroLoreModal';
      modal.className = 'nqnarr-overlay nqlore-overlay';
      modal.innerHTML = `
        <section class="nqnarr-card nqlore-card" aria-describedby="nqHeroLoreText">
          <div class="nqnarr-reading" role="region" tabindex="0" aria-label="História e atributos do guardião">
            <p class="nqnarr-chapter">História do Guardião</p>
            <div class="nqinicio-heading">
              <div class="nqinicio-portrait"><img src="${img}" alt=""></div>
              <div class="nqinicio-identity">
                <h2>${escapeHtml(char.name)}</h2>
                <p class="nqinicio-subtitle">${escapeHtml(char.title)}</p>
              </div>
            </div>
            ${state.gameStarted ? statsHtml : ''}
            <div class="nqnarr-story nqlore-story" id="nqHeroLoreText">
              <p>${lore.p1}</p>
              <p>${lore.p2}</p>
            </div>
          </div>
          <footer class="nqnarr-footer"><button class="nqnarr-primary nqinicio-primary" data-remove-id="heroLoreModal">Voltar à Jornada</button></footer>
        </section>
      `;
      document.body.appendChild(modal);
      nqDialogo(modal);
    }
    window.showHeroLore = showHeroLore;

     // === SWIPE PARA PRÓXIMA QUESTÃO + NAVEGAÇÃO HERÓI (mobile) ===
    (function initSwipe() {
      var sx = 0, sy = 0, tracking = false;

      function isDrawerOpen() {
        var lp = document.querySelector('.panel.left');
        return lp && lp.classList.contains('mobile-open');
      }

      // Usar o elemento de conteúdo principal como alvo do swipe
      function getSwipeTarget() {
        return document.querySelector('.panel.right') || document.body;
      }

      function onTouchStart(e) {
        if (e.touches.length !== 1 || (window.NQGuestJourney?.active && !window.NQGuestJourney.playable())) { tracking = false; return; }
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
        tracking = true;
      }

      function onTouchEnd(e) {
        if (!tracking) return;
        tracking = false;
        if (window.NQGuestJourney?.active && !window.NQGuestJourney.playable()) return;
        var t = e.changedTouches[0];
        var dx = t.clientX - sx;
        var dy = t.clientY - sy;
        var adx = Math.abs(dx), ady = Math.abs(dy);
        // Ignorar movimentos pequenos ou predominantemente verticais
        if (adx < 40) return;
        if (ady > adx * 0.8) return;

        if (isDrawerOpen()) {
          // Drawer aberto: swipe esquerda fecha
          if (dx < 0) {
            var ov = document.getElementById('mobileOverlay');
            if (ov) ov.click();
          }
          return;
        }

        if (dx < 0) {
          // Swipe esquerda → próxima questão
          var btn = document.getElementById('nextBtn');
          if (btn && !btn.classList.contains('hidden')) {
            var swipeQuestion = state.current;
            var swipeBinding = _captureJourneyBinding();
            setTimeout(function() {
              if (!_matchesJourneyBinding(swipeBinding) || state.current !== swipeQuestion ||
                  !state.gameStarted || !state.answered || btn.classList.contains('hidden')) return;
              btn.click();
            }, 150);
          }
        } else {
          // Swipe direita → abrir herói
          if (typeof window.openMobileDrawer === 'function') {
            window.openMobileDrawer();
          }
        }
      }

      // Registrar no document E no panel.right para máxima compatibilidade
      document.addEventListener('touchstart', onTouchStart, { passive: true });
      document.addEventListener('touchend', onTouchEnd, { passive: true });

      // Também registrar no panel.right quando disponível
      function attachToPanel() {
        var panel = document.querySelector('.panel.right');
        if (panel) {
          panel.addEventListener('touchstart', onTouchStart, { passive: true });
          panel.addEventListener('touchend', onTouchEnd, { passive: true });
        }
      }
      if (document.readyState === 'complete') {
        attachToPanel();
      } else {
        window.addEventListener('load', attachToPanel);
      }
    })();

    // ============ CRONÔMETRO ============
    (function() {
      var _timerSec = 0;
      var _timerRunning = false;
      var _timerInterval = null;
      var _timerEnabled = false; // desligado por padrão

      var PLAY_SVG  = '<polygon points="5,3 19,12 5,21"/>';
      var PAUSE_SVG = '<rect x="5" y="3" width="4" height="18"/><rect x="15" y="3" width="4" height="18"/>';
      var CLOCK_SVG = '<path fill-rule="evenodd" d="M9 1h6v2H9zM12 4a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 2.2a6.8 6.8 0 1 1 0 13.6 6.8 6.8 0 0 1 0-13.6zM11 8.5h2V13h3v2h-5z"/>';

      function _pad(n) { return n < 10 ? '0' + n : '' + n; }

      function _updateDisplay() {
        var el = document.getElementById('timerDisplay');
        if (!el) return;
        var m = Math.floor(_timerSec / 60);
        var s = _timerSec % 60;
        el.textContent = _pad(m) + ':' + _pad(s);
        var widget = document.getElementById('timerWidget');
        if (widget) widget.classList.toggle('is-zerado', !_timerRunning && _timerSec === 0);
      }

      function _setIcon(running) {
        var icon = document.getElementById('timerIcon');
        if (!icon) return;
        icon.innerHTML = running ? PAUSE_SVG : (_timerSec ? PLAY_SVG : CLOCK_SVG);
      }

      function _start() {
        if (_timerRunning) return;
        _timerRunning = true;
        _timerEnabled = true;
        var widget = document.getElementById('timerWidget');
        if (widget) widget.classList.add('running');
        _setIcon(true);
        _updateDisplay();
        _timerInterval = setInterval(function() {
          _timerSec++;
          _updateDisplay();
        }, 1000);
      }

      function _pause() {
        if (!_timerRunning) return;
        _timerRunning = false;
        clearInterval(_timerInterval);
        _timerInterval = null;
        var widget = document.getElementById('timerWidget');
        if (widget) widget.classList.remove('running');
        _setIcon(false);
        _updateDisplay();
      }

      function _reset() {
        _pause();
        _timerSec = 0;
        _setIcon(false);
        _updateDisplay();
        // Se o timer estava habilitado, reinicia automaticamente
        if (_timerEnabled) {
          setTimeout(_start, 50);
        }
      }

      // Expor toggle no escopo global
      window.timerToggle = function() {
        if (_timerRunning) {
          _pause();
          _timerEnabled = false;
        } else {
          _timerEnabled = true;
          _start();
        }
      };

      // Resetar e iniciar o timer a cada nova questão (se habilitado)
      var _origRQ = window.renderQuestion;
      window.renderQuestion = function() {
        _reset();
        if (_origRQ) _origRQ();
      };

      // Inicializar display
      _setIcon(false);
      _updateDisplay();
    })();
  
    // ============ MODO PONTO FRACO ============
    let _weakPointStudyPending = false;
    async function startWeakPointStudy() {
      if (_weakPointStudyPending || document.getElementById('nqWeakPointPlan')) return;
      _weakPointStudyPending = true;
      const binding = _studyCaptureBinding();
      const origin = document.querySelector('#mainApp:not(.hidden),#welcomeScreen:not(.hidden)');
      const navigation = new AbortController();
      let loadingToast = null, cancelled = false, timeout;
      if (!questionBank) {
        _toast('Preparando as questões do estudo…', 'info', 30000);
        loadingToast = document.querySelector('.nq-toast');
      }
      const stopped = new Promise((_,reject)=>{
        timeout = setTimeout(()=>reject(new Error('Study loading timeout')),10000);
        const cancel = ()=>{cancelled=true;reject(new Error('Study navigation changed'));};
        document.addEventListener('click',cancel,{capture:true,signal:navigation.signal});
        document.addEventListener('keydown',event=>{if(event.key==='Escape')cancel();},{capture:true,signal:navigation.signal});
      });
      try { await Promise.race([_loadTopics({refsOnly:true}),stopped]); }
      catch (_) {
        if (!cancelled && _studyBindingCurrent(binding)) _toast('Não foi possível carregar o estudo. Tente novamente.', 'warning');
        return;
      } finally {
        _weakPointStudyPending = false;
        navigation.abort(); clearTimeout(timeout); loadingToast?.remove();
      }
      if (!_studyBindingCurrent(binding)) return;
      if (origin && (!origin.isConnected || origin.inert || origin.classList.contains('hidden') || !origin.getClientRects().length)) return;
      if (document.querySelector('#gameModesOverlay.show,.study-mode-popup:not(.hidden),dialog[open]')) return;
      const stats = getDetailedStats();
      const weakAxes = NEFRO_AXES.filter(axis => {
        const d = (stats.byCategory || {})[axis.cat];
        return d && d.total >= 5 && (d.correct / d.total) < 0.5;
      });
      let axesToStudy;
      const beginStudy = () => {
        const cats = new Set(axesToStudy.map(a => a.cat));
        if (!_studyBindingCurrent(binding)) return;
        _requestStudyStart({questions: shuffle(topics.filter(q => cats.has(q.cat))),
          title: 'Ponto fraco: ' + axesToStudy.map(a => a.label).join(', '),
          axes: axesToStudy.map(a => a.id), binding});
      };
      if (weakAxes.length === 0) {
        const ranked = NEFRO_AXES.map(axis => {
          const d = (stats.byCategory || {})[axis.cat];
          return { axis, accuracy: (d && d.total > 0) ? d.correct/d.total : 1, total: d ? d.total : 0 };
        }).filter(x => x.total > 0).sort((a,b) => a.accuracy - b.accuracy).slice(0, 3);
        if (!ranked.length) { _toast('Jogue mais questões para identificar seus pontos fracos!', 'info', 4000); return; }
        axesToStudy = ranked.map(x => x.axis);
        showWeakPointPlan(axesToStudy,stats,beginStudy);
        return;
      }
      axesToStudy = weakAxes;
      beginStudy();
    }


    // ============ COMPARTILHAMENTO DE RESULTADO ============
    function _showResultCopy(text, button, label) {
      const result = button.closest('#examResultado, #victoryModal, #options');
      if (!result || result.querySelector('dialog[open]')) return;
      const dialog = document.createElement('dialog');
      dialog.className = 'nqnarr-card';
      dialog.style.cssText = 'position:fixed;margin:auto;padding:0;width:min(36rem,calc(100% - 32px));color:var(--nql-text);font-family:var(--nql-font-body)';
      dialog.setAttribute('aria-labelledby', 'resultCopyTitle');
      dialog.innerHTML = `
        <div class="nqnarr-reading" style="display:flex;flex-direction:column;gap:12px;padding:clamp(16px,4vw,24px);overflow-wrap:anywhere">
          <h2 id="resultCopyTitle" style="margin:0;font-size:1.25rem;line-height:1.2">Copiar resultado</h2>
          <p id="resultCopyHelp" style="margin:0;line-height:1.3">Copie o texto selecionado.</p>
          <textarea class="bib-textarea" style="width:100%;box-sizing:border-box;line-height:1.4;min-height:3.6em;resize:none" rows="12" readonly aria-describedby="resultCopyHelp"></textarea>
        </div>
        <footer class="nqnarr-footer"><button type="button" class="nqnarr-primary">Fechar</button></footer>`;
      const field = dialog.querySelector('textarea');
      field.setAttribute('aria-label', label);
      field.value = text;
      // O resumo sai junto com o resultado se a sessão ou a tela mudar.
      result.appendChild(dialog);
      dialog.showModal();
      const close = () => dialog.close();
      const release = manageDialogFocus(dialog, close, button, field);
      dialog.querySelector('button').addEventListener('click', close);
      dialog.addEventListener('close', () => { dialog.remove(); release(); }, { once: true });
      field.setSelectionRange(0, text.length, 'backward');
    }

    async function _shareResultText(summary, button, label) {
      if (!button?.isConnected || button.hasAttribute('aria-busy')) return;
      const text = summary + '\n\nTreine nefrologia em https://nefroquest.com';
      button.setAttribute('aria-busy', 'true');
      try {
        if (typeof navigator.share === 'function') {
          try {
            await navigator.share({ title: 'NefroQuest', text });
            return;
          } catch (error) {
            if (error?.name === 'AbortError' || !button.isConnected) return;
          }
        }
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          if (button.isConnected) _showResultCopy(text, button, label);
          return;
        }
        if (!button.isConnected) return;
        if (!button.matches('.nqvictory-share')) {
          _toast('Resultado copiado para a área de transferência!', 'success');
          return;
        }
        button.textContent = 'Copiado';
        setTimeout(() => { button.textContent = 'Compartilhar'; }, 2000);
      } finally {
        button.removeAttribute('aria-busy');
      }
    }

    function _shareResult(tipo, data, button) {
      const lines = [
        '🏆 NefroQuest: Ascension',
        tipo === 'campanha' ? `⚔️ Campanha — Nível ${data.level || '?'}` : `📝 Prova Simulada`,
        data.correct !== undefined ? `📊 ${tipo === 'prova' ? 'Pontuação' : 'Acerto'}: ${data.pct}%  |  ${data.correct}/${data.total} corretas` : `📊 Acerto: ${data.pct}%`,
        ...(tipo === 'prova' ? [`📝 Em branco: ${data.blanks}`] : []),
        data.level ? `🎖️ Nível ${data.level}  |  ${data.score} pontos` : `⏱️ ${data.time}`
      ].join('\n');
      return _shareResultText(lines, button, tipo === 'prova' ? 'Resumo da prova' : 'Resumo da jornada');
    }

    function _shareExamResult(pct, correct, total, elapsed, blanks) {
      // The result view captures attempt time once; sharing later must not run that clock again.
      if (!Number.isInteger(elapsed) || elapsed < 0 || !Number.isInteger(blanks) || blanks < 0) return;
      const m = Math.floor(elapsed / 60), s = elapsed % 60;
      const button = document.querySelector('#examResultado [data-action="_shareExamResult"]');
      return _shareResult('prova', { pct, correct, total, blanks, time: `${m}m${s}s` }, button);
    }

    // ============ OFFLINE BADGE ============
    function _updateOnlineStatus() {
      const badge = document.getElementById('offlineBadge');
      if (badge) badge.style.display = navigator.onLine ? 'none' : 'block';
      if (navigator.onLine) {
        if (typeof _syncProgressToCloud === 'function') {
          _syncProgressToCloud().catch(() => {});
        }
        if (typeof window.syncPendingLeaderboard === 'function') {
          window.syncPendingLeaderboard().catch(() => {});
        }
      }
    }
    window.addEventListener('online',  _updateOnlineStatus);
    window.addEventListener('offline', _updateOnlineStatus);

    // Garante role="dialog" e aria-modal em todos os modais criados dinamicamente
    const _origAppendChild = Element.prototype.appendChild;
    Element.prototype.appendChild = function(node) {
      const result = _origAppendChild.call(this, node);
      if (node && node.classList && node.classList.contains('modal') && !node.getAttribute('role')) {
        node.setAttribute('role', 'dialog');
        node.setAttribute('aria-modal', 'true');
      }
      return result;
    };

    // Handler global para promises rejeitadas sem catch — evita falha silenciosa.
    // Sentry já captura automaticamente; este handler envia também pro GA4 (_track).
    window.addEventListener('unhandledrejection', function(e) {
      _track('error_unhandled_rejection', { msg: String(e.reason).slice(0, 200) });
    });

    // O erro de imagem não borbulha. A captura atende inclusive inventários
    // montados depois do carregamento, sem executar atributos de HTML.
    document.addEventListener('error', function({ target: img }) {
      if (!(img instanceof HTMLImageElement)) return;
      if (img.classList.contains('ag-img')) img.classList.add('ag-img-err');
      if (img.classList.contains('rt-img')) img.style.display = 'none';
      if (!img.matches('.slot-starter-icon[data-starter-fallback]')) return;
      const fallback = document.createElement('div');
      fallback.className = img.className;
      fallback.classList.add('slot-temp-emoji');
      for (const key of ['itemName', 'itemDesc', 'slotLabel']) fallback.dataset[key] = img.dataset[key] || '';
      fallback.textContent = img.dataset.starterFallback;
      img.replaceWith(fallback);
    }, true);

    // Handler global para erros JS síncronos não tratados (TypeError, ReferenceError,
    // etc). Sentry captura, mas GA4 precisa do _track explícito.
    window.addEventListener('error', function(e) {
      // Filtra ruído: erros de carga de recursos (img/script/css) chegam aqui
      // mas têm e.target em vez de e.message. Só logamos erros JS reais.
      if (!e.message) return;
      _track('error_uncaught', {
        msg: String(e.message).slice(0, 200),
        src: e.filename ? e.filename.slice(-60) : '',
        line: e.lineno || 0
      });
    });

    // ESC fecha o modal ou popup mais recente no topo
    document.addEventListener('keydown', function(e) {
      if (e.key !== 'Escape') return;
      // Fecha forge popup primeiro
      const forgePopup = document.querySelector('.forge-popup');
      if (forgePopup) { forgePopup.remove(); return; }
      // Fecha narrative popup
      const narrative = document.querySelector('.narrative-popup');
      if (narrative) { narrative.remove(); return; }
      // Fecha qualquer modal genérico
      const modal = Array.from(document.querySelectorAll('.modal')).reverse().find(element =>
        element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden'
        && !element.closest('[hidden], [inert], .hidden')
      );
      if (modal) {
        if (modal.closest('#boardModal')) closeBoardModal();
        else if (modal.closest('#bibliotecaModal')) closeBibliotecaModal();
        else modal.remove();
        return;
      }
      // Fecha game modes overlay
      const atriumModes = document.getElementById('atriumModesPanel');
      if (atriumModes && !atriumModes.hidden && !document.getElementById('welcomeScreen')?.classList.contains('hidden')) { closeGameModesPopup(); return; }
      const gm = document.getElementById('gameModesOverlay');
      if (gm && gm.style.display !== 'none' && gm.classList.contains('show')) { closeGameModesPopup(); return; }
    });

    // Atalhos de teclado para responder (1-4 ou A-D) e avançar (Enter/Space)
    document.addEventListener('keydown', function(e) {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      if (document.getElementById('nqDashboard') || document.querySelector('.modal.show, .study-mode-popup, .nqreader-overlay')) return;
      const target = e.target;
      const interactiveTarget = target instanceof Element
        ? target.closest('button, a[href], select, summary, [role="button"]')
        : null;
      const answerShortcut = /^[1-4a-d]$/i.test(e.key);
      const focusedAnswer = interactiveTarget?.matches('#options .option, #studyQuestionArea .study-option-btn');
      if ((interactiveTarget && !(answerShortcut && focusedAnswer)) || (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable))) {
        return;
      }

      // Enter/Espaço também fecha as cenas narrativas quando o foco está no palco.
      const overlayBtn = document.querySelector('#charIntroOverlay button') ||
                         document.querySelector('.narrative-popup button') ||
                         document.getElementById('arquiQ9CloseBtn');
      if (overlayBtn && (e.key === 'Enter' || e.key === ' ')) {
        const visibleOverlay = overlayBtn.closest('.narrative-popup') ||
                               document.getElementById('charIntroOverlay') ||
                               document.getElementById('arquiQ9Popup');
        if (visibleOverlay && visibleOverlay.style.display !== 'none' && !visibleOverlay.classList.contains('hidden')) {
          e.preventDefault();
          overlayBtn.click();
          return;
        }
      }

      // Diálogo modal aberto: a questão está atrás dele. A tecla não responde
      // nem avança, mesmo com o foco num bloco de leitura ou no texto.
      const modalAberto = Array.from(document.querySelectorAll('[aria-modal="true"]')).some(dialog =>
        dialog.getClientRects().length > 0 && getComputedStyle(dialog).visibility !== 'hidden'
        && !dialog.closest('[hidden], [inert], .hidden'));
      if (modalAberto) return;

      // --- MODO DE ESTUDO ---
      const studyArea = document.getElementById('studyQuestionArea');
      if (studyArea && studyArea.offsetParent !== null) {
        const nextBtn = studyArea.querySelector('[data-action="nextStudyQuestion"]');
        if (nextBtn) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            nextBtn.click();
            return;
          }
        } else {
          let optIndex = -1;
          const key = e.key.toUpperCase();
          if (key === 'A' || key === '1') optIndex = 0;
          else if (key === 'B' || key === '2') optIndex = 1;
          else if (key === 'C' || key === '3') optIndex = 2;
          else if (key === 'D' || key === '4') optIndex = 3;
          
          if (optIndex >= 0) {
            const allOptions = studyArea.querySelectorAll('.study-option-btn');
            if (allOptions && allOptions[optIndex] && !allOptions[optIndex].disabled) {
              e.preventDefault();
              allOptions[optIndex].click();
              return;
            }
          }
        }
      }

      // --- MODO JORNADA / BOSS ---
      const mainApp = document.getElementById('mainApp');
      if (mainApp && !mainApp.classList.contains('hidden') && state.gameStarted) {
        if (state.answered) {
          const nextBtn = document.getElementById('nextBtn');
          if (nextBtn && !nextBtn.classList.contains('hidden')) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              // Quem responde com Enter costuma apertar de novo por reflexo. Sem
              // este guarda, o segundo Enter avança e a explicação — que é o
              // conteúdo pedagógico da questão — nunca é lida. 700ms é curto
              // demais para atrapalhar quem quer mesmo avançar, e longo o
              // bastante para absorver o repique do reflexo.
              if (Date.now() - _revelouEm < 700) return;
              nextBtn.click();
              return;
            }
          }
        } else if (state.current) {
          let optIndex = -1;
          const key = e.key.toUpperCase();
          if (key === 'A' || key === '1') optIndex = 0;
          else if (key === 'B' || key === '2') optIndex = 1;
          else if (key === 'C' || key === '3') optIndex = 2;
          else if (key === 'D' || key === '4') optIndex = 3;
          
          if (optIndex >= 0) {
            const allOptions = ui.options.querySelectorAll('.option');
            if (allOptions && allOptions[optIndex]) {
              e.preventDefault();
              allOptions[optIndex].click();
              return;
            }
          }
        }
      }
    });

    _updateOnlineStatus();

    // ============ PWA INSTALL BANNER ============
    let _pwaPrompt = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      _pwaPrompt = e;
      if (!localStorage.getItem('pwa-dismissed')) {
        setTimeout(() => {
          const b = document.getElementById('pwaBanner');
          if (b) b.style.display = 'flex';
        }, 20000);
      }
    });
    function _installPWA() {
      if (!_pwaPrompt) return;
      _pwaPrompt.prompt();
      _pwaPrompt.userChoice.then(() => {
        _pwaPrompt = null;
        const b = document.getElementById('pwaBanner');
        if (b) b.style.display = 'none';
      });
    }
    function _dismissPWA() {
      localStorage.setItem('pwa-dismissed', '1');
      const b = document.getElementById('pwaBanner');
      if (b) b.style.display = 'none';
    }

    // ============ POPUP MODOS DE JOGO (mobile) ============
    let _gameModesFocus = null;
    let _atriumModesOrigin = null;
    let _releaseModesBack = null;
    // Android pode enviar um pedido de fechamento em vez de Escape. Usamos
    // o mesmo retorno do botão, sem inserir etapas no histórico do navegador.
    function _watchModesBack(origin) {
      _releaseModesBack?.();
      let watcher;
      if (typeof window.CloseWatcher === 'function') {
        try { watcher = new window.CloseWatcher(); }
        catch { /* Documento inativo. O botão e Escape continuam disponíveis. */ }
        watcher?.addEventListener('close', closeGameModesPopup, { once: true });
      }
      // Iniciar ou retomar a jornada também fecha Modos, mesmo sem CloseWatcher.
      const observer = new MutationObserver(() => {
        if (origin.classList.contains('hidden') || origin.inert) closeGameModesPopup();
      });
      if (origin) observer.observe(origin, { attributes: true, attributeFilter: ['class', 'inert'] });
      _releaseModesBack = () => {
        observer.disconnect();
        watcher?.destroy();
        _releaseModesBack = null;
      };
    }
    function openGameModesPopup() {
      const el = document.getElementById('gameModesOverlay');
      if (!el || el.classList.contains('show')) return;
      const welcome = document.getElementById('welcomeScreen');
      const routes = welcome?.querySelector('.nql-atrium__routes');
      if (routes && !welcome.classList.contains('hidden') && welcome.getClientRects().length) {
        let panel = document.getElementById('atriumModesPanel');
        if (!panel) {
          panel = document.createElement('section');
          panel.id = 'atriumModesPanel';
          panel.className = 'nql-atrium__modes';
          panel.setAttribute('aria-labelledby', 'atriumModesTitle');
          panel.innerHTML = '<header><button type="button" class="nql-atrium__back" data-action="closeGameModesPopup"><span aria-hidden="true">←</span> Voltar às rotas</button><h2 id="atriumModesTitle">Modos de jogo</h2></header>';
          const choices = el.querySelector('.nqmodes-routes');
          if (choices) panel.appendChild(choices.cloneNode(true));
          routes.appendChild(panel);
        }
        _atriumModesOrigin = dialogReturnTarget();
        routes.dataset.atriumView = 'modes';
        routes.setAttribute('aria-labelledby', 'atriumModesTitle');
        panel.hidden = false;
        const trigger = welcome.querySelector('[data-atrium-route="modes"]');
        trigger?.setAttribute('aria-expanded', 'true');
        trigger?.setAttribute('aria-controls', 'atriumModesPanel');
        panel.querySelector('.nqmodes-route')?.focus({ preventScroll: true });
        _watchModesBack(welcome);
        return;
      }
      const returnFocus = dialogReturnTarget();
      el.classList.add('show');
      el.setAttribute('aria-hidden', 'false');
      _gameModesFocus?.(false);
      // Conforme a tela, rola a janela inteira ou só a lista. Reabrir no topo
      // evita focar o Estudo fora da tela depois de visitar a última opção.
      const dialog = el.querySelector('.nqmodes-dialog');
      const routesList = el.querySelector('.nqmodes-routes');
      dialog.scrollTop = routesList.scrollTop = 0;
      const first = routesList.querySelector('.nqmodes-route');
      // Em paisagem com texto ampliado, às vezes só o cabeçalho cabe na janela.
      const initial = first.getBoundingClientRect().top < dialog.getBoundingClientRect().bottom
        ? first : el.querySelector('.nqmodes-close');
      _gameModesFocus = manageDialogFocus(el, closeGameModesPopup, returnFocus, initial);
      _watchModesBack(document.getElementById('mainApp'));
    }
    function closeGameModesPopup() {
      _releaseModesBack?.();
      const panel = document.getElementById('atriumModesPanel');
      if (panel && !panel.hidden) {
        panel.hidden = true;
        delete panel.parentElement.dataset.atriumView;
        panel.parentElement.setAttribute('aria-labelledby', 'atriumRoutesTitle');
        document.querySelector('[data-atrium-route="modes"]')?.setAttribute('aria-expanded', 'false');
        if (_atriumModesOrigin?.isConnected && _atriumModesOrigin.getClientRects().length) _atriumModesOrigin.focus({ preventScroll: true });
        _atriumModesOrigin = null;
      }
      const el = document.getElementById('gameModesOverlay');
      if (!el) return;
      el.classList.remove('show');
      el.setAttribute('aria-hidden', 'true');
      _gameModesFocus?.();
      _gameModesFocus = null;
    }
    function closeGameModesPopupOutside(e) {
      // Preserva o contrato: tocar o fundo não fecha acidentalmente.
    }


    // Atualiza o box da jornada ao voltar à aba (mobile bfcache / visibilidade)
    window.addEventListener('pageshow', function(e) {
      // O login já leu a nuvem. Uma segunda leitura no carregamento inicial
      // reabria um conflito recém-fechado enquanto a escolha de modo aparecia.
      const ws = document.getElementById('welcomeScreen');
      if (ws && !ws.classList.contains('hidden')) refreshWelcomeSave();
      if (e.persisted && authUser) _loadProgressFromCloud().catch(() => {});
    });
    document.addEventListener('visibilitychange', function() {
      if (!document.hidden) {
        const ws = document.getElementById('welcomeScreen');
        if (ws && !ws.classList.contains('hidden')) refreshWelcomeSave();
        if (authUser) _loadProgressFromCloud().catch(() => {});
      } else {
        const saved = _flushPendingLocalSave();
        flushPendingRating();
        if (saved && typeof _syncProgressToCloud === 'function') {
          _syncProgressToCloud().catch(() => {});
        }
      }
    });
    window.addEventListener('online', () => {
      if (authUser) _syncProgressToCloud().catch(() => {});
    });

    window.addEventListener('pagehide', () => {
      _flushPendingLocalSave();
      flushPendingRating();
    });

    // Wrappers expostos no window para serem chamáveis via data-action
    window._mobileCallback = function(type) {
      const cb = window._mobileActionCallbacks?.[type];
      if (typeof cb === 'function') cb();
    };
    window._pricingToLogin = function() {
      closePricingModal();
      openAuthModal();
      switchAuthTab('entrar');
    };
    window._toggleErrorsList = function(btn) {
      const sib = btn.nextElementSibling;
      if (!sib) return;
      sib.style.display = sib.style.display === 'none' ? 'flex' : 'none';
      btn.textContent = btn.textContent.includes('▼') ? '▲ Ocultar erros' : '▼ Ver erros';
    };
    window._selectDiffCard = function(card) {
      const group = card.closest('[role="radiogroup"]') || document;
      group.querySelectorAll('.difficulty-card').forEach(c => {
        const selected = c === card;
        c.classList.toggle('selected', selected);
        c.setAttribute('aria-checked', selected ? 'true' : 'false');
        c.tabIndex = selected ? 0 : -1;
      });
      card.classList.add('selected');
      const btn = document.getElementById('diffConfirmBtn');
      if (btn) btn.disabled = false;
      const difficulty = card.dataset.diffKey || '';
      window._pendingDiff = difficulty;
      const overlay = card.closest('#diffSelectorOverlay');
      if (overlay) {
        overlay.dataset.selectedDifficulty = difficulty;
        overlay.dispatchEvent(new CustomEvent('nq:difficulty-change', {
          bubbles: false,
          detail: { difficulty }
        }));
      }
    };
    let _confirmDiffPending = null;
    window._confirmDiff = async function(fromWelcome) {
      const diff = window._pendingDiff;
      const selector = document.getElementById('diffSelectorOverlay');
      if (!diff || _confirmDiffPending?.selector === selector) return;
      const pending = _confirmDiffPending = { selector };
      const owner = _currentSaveOwner(), epoch = _authSessionEpoch;
      const confirm = selector?.querySelector('#diffConfirmBtn');
      const label = confirm?.firstElementChild;
      const original = label?.textContent;
      let timer, changed = false;
      const invalidate = () => { changed = true; };
      selector?.addEventListener('nq:difficulty-change', invalidate);
      try {
        if (!['easy','normal','hard','hardcore'].includes(diff)) return;
        if (isCharacterPilot()) {
          if (!leavePilotGame()) return;
          // A saída do piloto limpa a seleção junto com o estado da jornada.
          if (selector?.isConnected) window._pendingDiff = diff;
        }
        const progress = _progressEpoch;
        const current = () => epoch === _authSessionEpoch && owner === _currentSaveOwner() &&
          progress === _progressEpoch && !changed && (!selector || selector.isConnected) && diff === window._pendingDiff;
        if (!await _ensureNormalAuthority() || !current()) return;
        if (owner && fromWelcome && selector && !_previewNormalSave()) {
          const unresolved = () => _pendingCloudHistory && _cloudBindingCurrent(_pendingCloudHistory);
          const read = _cloudReadFlight;
          const loading = read && _cloudBindingCurrent(read.binding) ? read.promise :
            unresolved() ? _loadProgressFromCloud() : null;
          if (loading) {
            confirm.setAttribute('aria-busy', 'true');
            label.textContent = 'Conferindo…';
            // Só se espera uma leitura em curso. Sem resposta, o jogo local
            // segue disponível, exceto se a conta já informou uma jornada.
            await Promise.race([loading.catch(() => {}), new Promise(resolve => { timer = setTimeout(resolve, 4000); })]);
            if (!current() || _cloudConflict) return;
            if (unresolved()) {
              _toast('Há uma jornada na nuvem. Tente continuar novamente para conferi-la.', 'warning', 6000);
              return;
            }
          }
        }
      } finally {
        clearTimeout(timer);
        selector?.removeEventListener('nq:difficulty-change', invalidate);
        if (label) label.textContent = original;
        confirm?.removeAttribute('aria-busy');
        if (_confirmDiffPending === pending) _confirmDiffPending = null;
      }
      if (typeof window._closeDifficultySelector === 'function') window._closeDifficultySelector(false);
      else document.getElementById('diffSelectorOverlay')?.remove();
      window._pendingDiff = diff;
      window.refreshCharacterBenefitPolicy?.();
      // Revalida premium do servidor — impede bypass via localStorage
      _loadPremiumFromDB().catch(() => {});
      _charSelectFromWelcome = fromWelcome === true;
      const modal = document.getElementById('charSelectModal');
      const returnFocus = [fromWelcome === true
        ? document.querySelector('[data-action="startNewFromWelcome"]')
        : document.getElementById('newBtn'),
        ...document.querySelectorAll('[data-action="toggleProfilePopup"]')]
        .find(el => el?.getClientRects().length && !el.closest('[hidden], [inert]'));
      modal.classList.add('show');
      window.resetCharacterPreview?.();
      _charSelectFocus?.(false);
      _charSelectFocus = manageDialogFocus(modal, closeCharSelectModal, returnFocus);
    };
    window._showBadgeTip = function(el) {
      const existing = el.querySelector('.badge-mobile-tip');
      if (existing) { existing.remove(); return; }
      document.querySelectorAll('.badge-mobile-tip').forEach(e => e.remove());
      const tip = document.createElement('div');
      tip.className = 'badge-mobile-tip';
      tip.textContent = el.dataset.badgeLabel || '';
      tip.style.cssText = 'position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);background:#0e1830;border:1px solid var(--gold);border-radius:6px;padding:5px 8px;font-size:0.65rem;color:#d5e2ff;white-space:nowrap;z-index:99999;pointer-events:none;box-shadow:0 4px 12px rgba(0,0,0,0.8);';
      el.style.overflow = 'visible';
      el.appendChild(tip);
      setTimeout(() => { tip.remove(); el.style.overflow = 'hidden'; }, 2500);
    };
    window._copyRefBtn = function(btn) {
      if (typeof _copyRef === 'function') _copyRef(btn, btn.dataset.copyText || '');
    };
    // Dispatcher gaps — funções definidas em módulos separados, expostas via window.xxx em cada arquivo
    window.submitFlag  = submitFlag;
    window.flagQuestion = flagQuestion;
    window.getAuthToken = async function() {
      if (!_supaClient) return null;
      const { data: { session } } = await _supaClient.auth.getSession();
      return session?.access_token ?? null;
    };

    window._pickIdentity          = window._pickIdentity || function() {};

    // ============ POLÍTICA DE PRIVACIDADE ============
    function showPrivacyPolicy() {
      document.querySelectorAll('.privacy-popup').forEach(el => el.remove());
      const modal = document.createElement('div');
      modal.className = 'modal show privacy-popup';
      modal.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100svh;height:100dvh;background:rgba(0,0,0,0.88);display:flex;align-items:flex-start;justify-content:center;z-index:10000;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);overflow-y:auto;padding:12px 16px calc(env(safe-area-inset-bottom,0px)+40px);box-sizing:border-box;';
      modal.innerHTML = `
        <div class="modal-content" style="max-width:560px;width:calc(100% - 32px);max-height:none;overflow-y:visible;text-align:left;background:linear-gradient(180deg,#12192e,#0b1428);border:2px solid var(--blue-dark);border-radius:14px;padding:24px;box-shadow:0 0 40px rgba(96,165,250,0.2);margin:auto 0;">
          <h2 style="color:var(--gold);margin-bottom:4px;font-family:'MedievalSharp','Cinzel',serif;text-align:center;">📜 Política de Privacidade</h2>
          <div style="color:var(--txt-dim);font-size:0.72rem;margin-bottom:16px;text-align:center;">NefroQuest · Última atualização: maio de 2025</div>

          <div class="modal-scroll-body" style="color:#c8d8f0;font-size:0.83rem;line-height:1.75;display:flex;flex-direction:column;gap:16px;">

            <div>
              <h3 class="nq-section-label">1. Quem somos</h3>
              <p style="margin:0;">O NefroQuest é uma plataforma educacional de nefrologia desenvolvida para médicos, residentes e estudantes de medicina. Contato: pelo <a class="nq-text-blue" href="/contato/" target="_blank" rel="noopener" style="display:inline-block;min-height:24px;padding:3px 0;">formulário de contato</a>.</p>
            </div>

            <div>
              <h3 class="nq-section-label">2. Dados coletados</h3>
              <ul style="margin:0;padding-left:18px;">
                <li><strong>Conta:</strong> endereço de e-mail para autenticação.</li>
                <li><strong>Progresso:</strong> nível, XP, questões respondidas, estatísticas de desempenho e revisão espaçada — armazenados localmente e/ou no servidor para sincronização entre dispositivos.</li>
                <li><strong>Uso:</strong> eventos anônimos de navegação (questões respondidas, modos utilizados) via Sentry e Supabase para diagnóstico de erros.</li>
              </ul>
            </div>

            <div>
              <h3 class="nq-section-label">3. Uso de Inteligência Artificial</h3>
              <p style="margin:0;">O NefroQuest utiliza <strong style="color:#e9d5ff;">Claude (Anthropic)</strong> para as funcionalidades de <em>Mentor IA</em> (dúvidas sobre questões) e <em>Diagnóstico de Sessão</em>. Ao usar esses recursos, o texto da questão e sua dúvida são enviados à Anthropic para geração da resposta. Não enviamos dados pessoais identificáveis à Anthropic. A Anthropic não usa dados de produção para treinar modelos sem consentimento explícito.</p>
            </div>

            <div>
              <h3 class="nq-section-label">4. Compartilhamento de dados</h3>
              <p style="margin:0;">Não vendemos seus dados. Compartilhamos apenas com prestadores de serviços necessários para o funcionamento da plataforma: <strong>Supabase</strong> (autenticação e banco de dados), <strong>Anthropic</strong> (IA, somente conteúdo educacional), <strong>Sentry</strong> (monitoramento de erros) e <strong>Mercado Pago</strong> (processamento de pagamentos, quando aplicável).</p>
            </div>

            <div>
              <h3 class="nq-section-label">5. Seus direitos</h3>
              <p style="margin:0;">Você pode solicitar a exclusão da sua conta e de todos os dados associados a qualquer momento entrando em contato pelo e-mail acima. O acesso ao app sem conta (modo visitante) não armazena dados no servidor.</p>
            </div>

            <div>
              <h3 class="nq-section-label">6. Cookies e armazenamento local</h3>
              <p style="margin:0;">Utilizamos <code style="background:rgba(255,255,255,0.08);padding:1px 4px;border-radius:3px;">localStorage</code> para salvar seu progresso de jogo localmente. Não utilizamos cookies de rastreamento ou publicidade.</p>
            </div>

            <div>
              <h3 class="nq-section-label">7. Menores de idade</h3>
              <p style="margin:0;">O NefroQuest é destinado a adultos (estudantes de medicina, residentes e médicos). Não coletamos dados de menores de 18 anos intencionalmente.</p>
            </div>

            <div>
              <h3 class="nq-section-label">8. Alterações nesta política</h3>
              <p style="margin:0;">Podemos atualizar esta política periodicamente. A data de atualização será revisada no topo do documento. O uso continuado após alterações implica aceite das novas condições.</p>
            </div>

          </div>

          <button data-close-closest=".privacy-popup" style="margin-top:14px;width:100%;background:rgba(96,165,250,0.15);border:1px solid rgba(96,165,250,0.4);color:var(--blue);border-radius:8px;padding:10px;font-family:'Cinzel',serif;cursor:pointer;font-size:0.85rem;">Fechar</button>
        </div>
      `;
      // modal.addEventListener('click', function(e) {
      //   if (e.target === modal) modal.remove();
      // });
      document.body.appendChild(modal);
      const leitura = modal.querySelector('.modal-scroll-body');
      leitura.setAttribute('role', 'region');
      leitura.setAttribute('tabindex', '0');
      leitura.setAttribute('aria-label', 'Política de privacidade');
      nqRolagemPorTeclado(leitura);
      nqDialogo(modal, { painel: modal });
      leitura.focus({ preventScroll: true });
    }
    window.showPrivacyPolicy = showPrivacyPolicy;

    // ============ DISPATCHER CENTRAL (data-action / data-action-seq) ============
    // Substitui inline onclick="..." em HTML estático e em templates JS
    // Suporte a teclado (Enter/Space) para elementos role="button" com data-action
    document.addEventListener('keydown', function(e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const el = e.target.closest('[role="button"][data-action]');
      if (!el) return;
      e.preventDefault();
      el.click();
    });

    document.addEventListener('click', function(e) {
      const el = e.target.closest('[data-action], [data-action-seq], [data-close-closest], [data-remove-id]');
      if (!el) return;

      // DOM helpers (podem combinar com data-action para executar depois)
      const closeSel = el.dataset.closeClosest;
      if (closeSel) {
        if (el.dataset.stopPropagation) e.stopPropagation();
        el.closest(closeSel)?.remove();
      }
      const removeId = el.dataset.removeId;
      if (removeId) {
        if (el.dataset.stopPropagation) e.stopPropagation();
        document.getElementById(removeId)?.remove();
      }

      // Sequência de ações: data-action-seq="fn1,fn2"
      const seq = el.dataset.actionSeq;
      if (seq) {
        if (el.dataset.stopPropagation) e.stopPropagation();
        seq.split(',').forEach(fn => {
          const f = window[fn.trim()];
          if (typeof f === 'function') f();
        });
        return;
      }

      // Ação única: data-action="fn"  +  data-arg / data-args / data-pass-event / data-pass-this
      const action = el.dataset.action;
      if (!action) {
        return; // nada mais a fazer (close-closest / remove-id já rodaram)
      }
      if (el.dataset.stopPropagation) e.stopPropagation();

      const fn = window[action];
      if (typeof fn !== 'function') return;

      // No Safari, um toque pode deixar o foco no corpo da página.
      // Painel e Novidades guardam o controle ativo para devolvê-lo ao sair.
      if ((action === 'openDashboard' || action === 'showChangelog') && document.activeElement !== el) {
        el.focus({ preventScroll: true });
      }
      // data-args='[1,"foo",true]' — múltiplos argumentos via JSON
      if (el.dataset.args !== undefined) {
        try {
          const arr = JSON.parse(el.dataset.args);
          fn.apply(null, Array.isArray(arr) ? arr : [arr]);
        } catch { fn(); }
        return;
      }
      if (el.dataset.passEvent) {
        fn(e);
      } else if (el.dataset.passThis) {
        fn(el);
      } else if (el.dataset.arg !== undefined) {
        // data-arg-type="number" / "boolean" converte o valor
        let v = el.dataset.arg;
        const t = el.dataset.argType;
        if (t === 'number') v = Number(v);
        else if (t === 'boolean') v = v === 'true';
        fn(v);
      } else {
        fn();
      }
    });

    window._closeArquiQ9Popup = function() {
      const popup = document.getElementById('arquiQ9Popup');
      if (popup) popup.style.display = 'none';
    };
