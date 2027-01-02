# NefroQuest — Roadmap ativo

**Última reconciliação operacional:** 03/12/2026 — [histórico de continuidade](CONTINUITY.md) e [sete pedidos com referências visuais](design/NQ_REQUESTS_2026-11-03.md)
**Versão de referência:** consultar sempre [`version.json`](../version.json)
**Arquivo anterior:** [`archive/ROADMAP_LEGACY_2026-08.md`](archive/ROADMAP_LEGACY_2026-08.md)

Este documento controla direção, prioridade e critérios de conclusão. Ele não autoriza execução automática: cada frente precisa ser solicitada explicitamente pelo proprietário do produto.

## Estado operacional

**Retomada em 03/12/2026.** O trabalho saiu do Codex e seguiu no Claude Code. Os rascunhos já substituídos foram fechados: #929 (16.65), #983 e #989 (Offline, publicados na 17.48), #995 (publicado na 17.51/17.52) e #1009 (17.63, substituído pela recriação da Câmara na 17.64). A questão de hemácias dismórficas do #1001 foi reaplicada na 17.67.

**17.83 · Avisos no celular e Edge Functions endurecidas.** As notificações nunca tinham chegado a ninguém: as chaves VAPID não estavam configuradas, a mensagem ia sem a criptografia que o navegador exige, nenhuma tela pedia a inscrição e uma inscrição sem conta ficava legível por qualquer visitante. Agora o `send-push` cifra a mensagem (aes128gcm, RFC 8291) e assina com VAPID, as chaves novas estão nos Secrets do Supabase, e Preferências → Lembretes também inscreve o aparelho nos avisos do NefroQuest. A inscrição exige conta, fica presa ao dono pela RLS e é refeita sozinha se a chave mudar. Tocar no aviso leva à aba do jogo já aberta em vez de abrir outra. O Oráculo recusa campos fora do formato e histórico que não alterne aluno e Oráculo, sem gastar crédito. Contas anônimas não recebem cota de IA nem criam pagamento. Erro em questão e contato passaram a ter limite por endereço (20 e 5 por hora), contado no banco sem gravar o IP. A preferência do Mercado Pago recusa métodos que não sejam POST e conta sem e-mail, e um clique duplo reaproveita a mesma preferência. O webhook registra assinaturas antigas sem bloquear. Todas as funções usam a mesma versão fixa da biblioteca do Supabase. O CI passou a rodar os testes das funções.

**17.75 · Números do site conferidos.** A faixa de números do site foi conferida com o inventário real. As 722 questões agora dizem que são de múltipla escolha, e as 350 do Julgamento Rápido aparecem como afirmações de verdadeiro ou falso. Referências comentadas passaram de 198 (defasado) para 407, as fontes ativas do Grimório. Artigos resumidos passaram de 191 para 189, porque dois pergaminhos são o mesmo conteúdo com outro título. As descrições de compartilhamento do jogo deixaram de dizer "+1000 questões", que somava os dois formatos. Nada foi traduzido nem deduplicado no acervo.

**17.74 · Grimório: busca sem acento, siglas e DOI.** A busca do Grimório passou a ignorar acentos ("dialise" acha o mesmo que "diálise"). Siglas valem com hífen, espaço ou juntas ("dapa ckd", "sglt-2"). O DOI, que antes só funcionava quando estava no texto do pergaminho, agora acha também a fonte cuja URL o contém, e uma URL do doi.org colada inteira funciona.

**17.73 · Grimório: pergaminho no tema da publicação.** Um Pergaminho de baú, como o DAPA-CKD, sumia ao filtrar pelo tema da própria publicação, porque pergaminhos não tinham tema. Agora ele herda os temas das fontes da mesma obra, pelo vínculo editorial já declarado no catálogo. Pergaminho sem obra vinculada continua sem tema. Favoritos, raridade e desbloqueio não mudam.

**17.72 · Estudo: pausa na última resposta.** Pausar com a correção da última questão aberta já não apaga a sessão. Ao voltar, a mesma explicação reaparece e o resultado pode ser aberto; o painel mostra "Ver o resultado do estudo" em vez de "1 questão restante", e nada é creditado duas vezes. Vale para Estudo Livre, revisão agendada e Ponto Fraco. A confirmação de troca de estudo da 17.61 continua igual.

**17.71 · Diagnóstico por eixo.** Duas sessões com as mesmas questões e o mesmo placar, mas com erros em eixos diferentes, agora geram diagnósticos distintos: a distribuição por eixo entrou na identidade da tentativa. O Ponto Fraco aberto pelo atalho ou pelo plano já começava com placar zerado e histórico de revisão preservado; isso ganhou teste.

**17.70 · Átrio com vitrine de modos.** Abaixo do Grimório, uma vitrine apresenta Câmara do Equilíbrio, Julgamento Rápido, Prova Simulada, Ponto Fraco e Modo de Estudo, cada um com seu botão de entrada. Ela troca sozinha a cada 7 s e para ao passar o mouse, ao focar, ao pausar e com movimento reduzido. Também responde às setas e aos pontos. "Escolha seu próximo movimento" ficou numa linha em telas largas, e o rótulo "Jornada ativa" ficou centrado na faixa do card.

**17.69 · Câmara: conclusão que não se perde.** Concluir Caso agora grava o caso no clique, antes de esperar as fontes clínicas. Sair durante o carregamento já não apaga um caso resolvido. Clique duplo e nova tentativa de buscar fontes não duplicam a conclusão. O 20º caso, feito em ordem (Mireth) ou fora dela (Aldric por último), registra 20/20 uma vez, libera Santuário e Alquimista Renal e oferece "Ir ao Santuário" como ação principal. Com 19/20 nada é liberado. Duas conclusões próximas, com um envio à nuvem já em andamento, chegam ambas à nuvem; a fila de sincronização não precisou mudar. A Câmara perdeu o botão de Preferências, que não tinha uso ali. O Grimório ganhou "Por trás da fórmula", que explica a fisiologia de Winter, das compensações, do ânion gap, do delta, do gap osmolar e do cloreto urinário.

**17.68 · Foco no iPhone.** A Câmara passou pela bateria no motor do Safari com perfil de iPhone: os 20 fluxos completos e o conselho funcionam. O único defeito real era o foco: o Safari não foca botões tocados, e as janelas, como Modos de jogo, não sabiam para onde devolvê-lo ao fechar. As janelas agora voltam ao último controle acionado. Falhas que só aparecem com larguras de computador simuladas num iPhone ficaram registradas como artefato da emulação.

**17.67 · Hemácias dismórficas.** A questão `6ca50d2d` ganhou o candidato A1 aprovado: mecanismo em duas etapas apresentado como hipótese, explicação limitada aos achados do ensaio e alternativas de extensão semelhante, com a referência primária de Rath et al. (1992). Parecer independente com veredito aprovada, evidência VERIFICADA, pendência NENHUMA e publicação LIBERADA. Identificador, gabarito e histórico preservados nos quatro modos. [Parecer](editorial/reviews/2026-12-01-hemacias-dismorficas/parecer-independente-A1.json).

**17.66 · Troca de conta.** Uma sessão encerrada sem "Sair" (sessão expirada ou saída em outra aba) deixava a jornada protegida da conta anterior presa ao aparelho, e nenhuma outra conta conseguia entrar. Antes de preparar a nova conta, o jogo agora faz a mesma retirada do "Sair": a cópia da conta anterior fica guardada e volta intacta quando ela entrar de novo. Outra aba ainda ativa continua bloqueando a troca, com um aviso que diz o que fazer. [PR 1012](https://github.com/orlandobrunet-sketch/base-verification/pull/1012).

**17.65 · Câmara por conta e retorno aos modos.** Contas com `app_metadata.chamber_all_cases` abrem os 20 casos da Câmara sem que isso conte como conclusão. A liberação foi ativada só na conta do proprietário. A legenda do mapa mostra apenas os estados presentes. A página de perguntas ganhou "Voltar aos modos de jogo", e a Jornada retoma a mesma questão. CI com 18 etapas aprovadas, e arquivos públicos idênticos ao merge. [PR 1011](https://github.com/orlandobrunet-sketch/base-verification/pull/1011).

**17.64 · Jornada da Câmara.** O mapa termina nos portões da Câmara, e o último atendimento abre o santuário com os 40 flashcards de fisiologia. Os controles manuais de pausa de animação saíram da Câmara, da arena, dos prólogos e do epílogo, e os efeitos seguem a preferência de movimento do aparelho. [PR 1010](https://github.com/orlandobrunet-sketch/base-verification/pull/1010) · [Registro editorial dos flashcards](editorial/CHAMBER_CLINICAL_REVIEW_1764.md).

**17.62 · Câmara como campanha.** A balança ganhou cena própria, e a chegada do paciente traz gasometria vertical e uma trilha de atos para rever correções. O desfecho reúne erros e consultas ao Grimório num painel único. [PR 1008](https://github.com/orlandobrunet-sketch/base-verification/pull/1008).

**17.61 · Sessões de Estudo protegidas.** Os atalhos de Estudo livre, revisão agendada e Ponto Fraco deixam de substituir em silêncio uma sessão de Estudo salva. [PR 1007](https://github.com/orlandobrunet-sketch/base-verification/pull/1007).

**17.57 a 17.60 · Sincronização entre aparelhos.** A primeira jornada passou a ser recuperada quando a nuvem só tinha o estado vazio inicial, inclusive gravado duas vezes, e quando a jornada vinha de um salvamento migrado. Um aparelho novo retoma a jornada confirmada sem escrita remota. O aviso de conflito ganhou painel opaco legível em telas estreitas. [PR 1002](https://github.com/orlandobrunet-sketch/base-verification/pull/1002) · [PR 1003](https://github.com/orlandobrunet-sketch/base-verification/pull/1003) · [PR 1004](https://github.com/orlandobrunet-sketch/base-verification/pull/1004) · [PR 1006](https://github.com/orlandobrunet-sketch/base-verification/pull/1006).

**Próximo.** Validar a Câmara num celular físico (roteiro entregue ao proprietário em 03/12). As quatro decisões sobre as aberturas seguem abertas: som dos filmes dos heróis, celular sem filmes, arte final da vitória e o raio do filme do chefe. A revisão médica do banco está pausada desde 04/12: o proprietário vai conduzi-la externamente, e nenhum lote novo será aberto até lá.

**Candidata 17.55.** A conferência das 35 superfícies reconcilia as entregas até a 17.53. A rodada também preserva a escolha do Portal enquanto o acesso carrega e posiciona o foco do resultado da Câmara depois que o laudo se recolhe no celular. Os 20 casos foram exercitados em duas larguras, somando 200 atos, 40 encerramentos e 38 avanços ao próximo caso. Os episódios históricos de Estudo e Aquaria seguem em observação. [Conferência das 35 superfícies](design/NQ_35_SUPERFICIES_CONFERENCIA_1753.md) · [Conferência da Câmara](design/NQ_CHAMBER_20_CASES_1753.md) · [Intermitências](design/NQ_INTERMITENCIAS_ESTUDO_1753.md).

**Recompensas na candidata.** Meus Troféus permite escolher quais itens já conquistados ficam na vitrine deste aparelho. O seletor no cabeçalho mantém a trilha de selos visível na janela desktop de referência e usa alvos de 44 px. O Ranking consulta vitórias Hardcore verificadas e autorizadas para divulgação. O cadastro usa migration própria, com validação antes da ativação pública. O benefício vitalício segue como decisão de produto com verificação de elegibilidade separada. [Recompensas Hardcore](design/NQ_RECOMPENSAS_HARDCORE.md).

**Lote 17.53.** A questão sobre adaptação mineral na DRC ganha um título que evita revelar o hormônio e quatro alternativas de três palavras. A revisão de índices urinários após diurético encurta a resposta correta e corrige a falsa discordância entre os valores. As duas questões conservam gabarito, competência, histórico nos quatro modos e agendamento. No Estudo, o botão “Próxima Questão” fica estável quando o ponteiro entra pela borda. [Parecer FGF23](editorial/reviews/2026-11-30-fgf23-alternativas/parecer-independente-A1.json) · [Parecer índices urinários](editorial/reviews/2026-12-01-indices-urinarios-alternativas/parecer-independente-A1.json).

**Lote 17.52.** Ao tentar novamente o diagnóstico do Estudo, o foco permanece no cartão durante a espera. A resposta respeita a escolha de quem já avançou pelo teclado. O formulário de sugestão do Grimório preserva os campos editados enquanto um envio anterior ainda está em andamento. A verificação do pacote Offline passa a usar o formato dos arquivos publicados mesmo quando a versão é preparada no Windows. O lote recupera as correções remanescentes da candidata [17.49](https://github.com/orlandobrunet-sketch/base-verification/pull/995).

**Lote 17.51.** No Grimório, as fichas de Beck 2009 sobre PLA₂R aparecem juntas, com acesso independente, e as diretrizes KDIGO sobre pressão arterial e lipídios têm títulos em português. [PR 997](https://github.com/orlandobrunet-sketch/base-verification/pull/997).

**17.50 em produção.** O cabeçalho do Grimório amplia o recorte da arte original. O jogo mantém a proporção da imagem e reorganiza título e texto conforme a largura da tela. A versão publicada foi conferida no domínio. [PR 996](https://github.com/orlandobrunet-sketch/base-verification/pull/996) · [CI 1141](https://github.com/orlandobrunet-sketch/base-verification/actions/runs/46529877410).

**17.48 em produção.** Uma atualização interrompida mantém disponível o último pacote completo do Estudo Offline. A recuperação preserva a ordem das alternativas e as respostas já registradas. A versão pública e a integridade dos seis arquivos do pacote foram conferidas. As 16 etapas da CI passaram. [PR 994](https://github.com/orlandobrunet-sketch/base-verification/pull/994) · [CI 1138](https://github.com/orlandobrunet-sketch/base-verification/actions/runs/46476342148).

**17.47 integrada.** O cronômetro do Julgamento Rápido mantém o foco em “Sair” quando o botão já está selecionado. O botão “Continuar” da evolução permanece estável com o ponteiro na borda. No Grimório, KDIGO 2012 sobre lesão renal aguda e PRESERVE aparecem com títulos em português e agrupam suas fichas da mesma publicação, com desbloqueios próprios. As oito seções da Política de Privacidade ficam disponíveis na navegação assistiva por títulos. As 16 etapas da CI passaram. O cenário móvel do piloto passou de primeira em 21,3 segundos. [PR 993](https://github.com/orlandobrunet-sketch/base-verification/pull/993) · [CI 1137](https://github.com/orlandobrunet-sketch/base-verification/actions/runs/46462336865).

**17.46 integrada.** A Câmara conserva valores numéricos ainda sem confirmação ao rever um ato anterior do mesmo caso. O Estudo Offline leva o foco ao título da primeira questão ao iniciar uma nova sessão pela tela de recuperação. Se as alternativas não puderem ser conferidas, o foco vai para o alerta de falha. As 16 etapas da CI passaram. [PR 992](https://github.com/orlandobrunet-sketch/base-verification/pull/992) · [CI 1136](https://github.com/orlandobrunet-sketch/base-verification/actions/runs/46453348220).

**17.45 integrada.** O Ritual mantém o foco e anuncia a espera enquanto carrega as questões. O Grimório apresenta em português as diretrizes KDIGO de distúrbios minerais e ósseos, anemia na DRC, doenças por IgA e doença renal policística autossômica dominante, com os títulos originais nas fichas. A diretriz de IgA aparece como uma publicação com duas fichas, cada qual com seu resumo, favoritos e desbloqueio. [PR 991](https://github.com/orlandobrunet-sketch/base-verification/pull/991).

**17.44 publicada e conferida.** A conclusão do Estudo leva o foco ao título do resultado e identifica a região como “Estudo concluído”. A resposta do Oráculo preserva o controle que o jogador escolheu durante a espera, inclusive ao rever a explicação. Quando a cota esgota e o botão do Oráculo é retirado, voltar leva o foco à ação de avanço da mesma questão. A versão e o cache foram confirmados no navegador. Os oito arquivos públicos conferidos correspondem à revisão aprovada. O teste intermitente do piloto passou na repetição. [PR 990](https://github.com/orlandobrunet-sketch/base-verification/pull/990) · [CI 1133](https://github.com/orlandobrunet-sketch/base-verification/actions/runs/46347227350).

**17.43 publicada e conferida.** Copiar título no Grimório mantém o foco durante a operação, indica o resultado e permite tentar novamente após falha. A Campanha Push mantém o foco, informa a espera e recupera o andamento ou o recibo ao reabrir na mesma aba. Uma segunda ação da mesma conta fica bloqueada enquanto o envio está pendente. A versão e o cache foram confirmados no navegador. Os oito arquivos públicos conferidos correspondem à revisão aprovada. Os testes de envio usaram respostas simuladas. [PR 988](https://github.com/orlandobrunet-sketch/base-verification/pull/988) · [CI 1130](https://github.com/orlandobrunet-sketch/base-verification/actions/runs/46297692619).

**17.42 publicada e conferida.** Novidades no rodapé da Jornada ganha navegação por teclado e devolve o foco ao botão ao fechar. O Grimório apresenta as diretrizes KDIGO de DRC (2024) e doenças glomerulares (2021) e os estudos AKIKI, ELAIN e STARRT-AKI com títulos em português. Os títulos originais seguem nas fichas, com os mesmos resumos, favoritos e desbloqueios. A versão e o cache foram confirmados no navegador. Os oito arquivos públicos conferidos correspondem à revisão aprovada. [PR 987](https://github.com/orlandobrunet-sketch/base-verification/pull/987) · [CI 1129](https://github.com/orlandobrunet-sketch/base-verification/actions/runs/46285226633).

**17.39 publicada em 27/11/2026.** A recuperação dos baús retoma a Jornada protegida quando uma aba da 17.34 gravou em paralelo. A cópia antiga pode ser baixada no aparelho, em Jornadas arquivadas. A conversão dos salvamentos anteriores à 15.92 ocorre localmente, com sincronização após recarregar. [PR 984](https://github.com/orlandobrunet-sketch/base-verification/pull/984).

**17.40 publicada e conferida.** O Grimório recupera o painel de filtros e a posição na lista ao voltar do Átrio. A página 404 mostra os links de retorno antes da ilustração em telas estreitas. FLOW, CANVAS, BPROAD, RAVE e RITUXVAS ganharam títulos em português com os originais nas fichas. Duas questões de hemodiálise receberam alternativas equilibradas com o histórico de respostas preservado. O navegador confirmou a versão ativa no domínio e oito arquivos públicos conferiram com a revisão aprovada. [PR 985](https://github.com/orlandobrunet-sketch/base-verification/pull/985) · [Parecer independente](editorial/reviews/2026-11-27-hemodialise-alternativas/parecer-independente-A1.json).

**17.41 publicada e conferida.** O relato de questão mantém o campo visível, o foco no envio e o rascunho no erro. A recuperação de atualização mantém “Tentar novamente” no teclado durante falhas consecutivas. O Analytics permite consultar avaliações e votos quando o ranking falha. O Grimório ganhou seis títulos em português e reúne três publicações antes exibidas em dobro, com as fichas e descobertas vinculadas a cada variante. A questão de acesso vascular teve as alternativas equilibradas. A duplicata sobre pegcetacoplano saiu do sorteio, e o título do item mantido perdeu a pista que aparecia antes da resposta no Estudo. Os históricos e o agendamento dos itens mantidos foram preservados. A versão e o cache foram confirmados no navegador, e 11 arquivos públicos conferiram com a revisão aprovada. [PR 986](https://github.com/orlandobrunet-sketch/base-verification/pull/986) · [Parecer independente](editorial/reviews/2026-11-28-acesso-duplicata/parecer-independente-A2.json).

**Lote 17.34.** O PR 980 foi integrado à base 17.32. A Jornada mostra a posição da pergunta no desktop, atualiza os marcos e a derrota e registra a melhor tentativa Hardcore por perfil. A Égide preenche a vida extra uma vez por jornada. O Estudo destaca as revisões agendadas, e o Simulado separa a pontuação total do acerto nas respondidas e mantém o tempo do resultado. O acesso Premium é verificado pela sessão autenticada, com nova tentativa para falhas de consulta. A regressão offline aguarda o controlador ativo e testa a navegação no cache da release. [PR 980](https://github.com/orlandobrunet-sketch/base-verification/pull/980).

**17.32 publicada em 26/11/2026.** [PR 981](https://github.com/orlandobrunet-sketch/base-verification/pull/981). O Grimório apresenta DAPA-CKD, EMPA-KIDNEY e CREDENCE em português, com os títulos originais nas fichas e na busca. A questão sobre membranas de hemodiálise distingue depuração de moléculas médias e sobrevida no estudo MPO. As quatro alternativas têm tamanho semelhante. O histórico e o agendamento da questão foram preservados. [Parecer clínico](editorial/reviews/2026-11-26-hemodialise-mpo/mpo-bd45bf21-independent.json).

**17.31 publicada em 26/11/2026.** [PR 979](https://github.com/orlandobrunet-sketch/base-verification/pull/979). [CI 1109](https://github.com/orlandobrunet-sketch/base-verification/actions/runs/45884764899) com 16 etapas aprovadas e 4.362 testes de navegador, sem falhas. Piloto de três títulos em português no Grimório, com o nome original e o vínculo da publicação nas fichas. Peritonite fúngica na diálise peritoneal ganhou uma questão revisada. A duplicata saiu do sorteio e os dois registros antigos continuam no histórico. [Parecer clínico](editorial/reviews/2026-11-26-peritonite-fungica/peritonite-independent.json).

**17.30 publicada em 26/11/2026.** [PR 978](https://github.com/orlandobrunet-sketch/base-verification/pull/978), merge `39d494fa761816ea85edc43b6539c6a4bcc52ab5`. A bateria final passou nas 16 etapas e em 4.326 testes de navegador, sem falhas. Os 14 arquivos conferidos no domínio corresponderam ao commit aprovado. Recuperação da consulta de pagamento após espera na sessão, na requisição ou na leitura da resposta. A Jornada ignora repetições involuntárias de atalho enquanto a tecla é mantida. A cobertura do baú final inclui manter ou trocar um equipamento antes da vitória. A Lista de Acesso permite tentar novamente após erro ou demora. O item revisado de anemia da DRC substitui a duplicata no sorteio, preservando o histórico das duas versões. [Parecer clínico](editorial/reviews/2026-11-24-anemia-continuity/061c9bcb-independent-A3.json).

**17.28 publicada e conferida em 24/11/2026.** [PR977](https://github.com/orlandobrunet-sketch/base-verification/pull/977), fonte `8524566621e8ccda03630a1286b78c262ab780ef`, merge `c449b3bad2f5918f05b88a864b3a38bb21c2203d`. [CI1104](https://github.com/orlandobrunet-sketch/base-verification/actions/runs/45485163011) com 16 etapas aprovadas, 4.270 aprovações de navegador, 268 skips previstos e zero falhas. [GitHub Pages](https://github.com/orlandobrunet-sketch/base-verification/actions/runs/45492885313) e os 19 arquivos públicos conferidos. Na primeira checagem pública, 20 percursos passaram. Seis dependiam de estado interno indisponível em produção e passaram na CI. A checagem adicional pela interface avançou da primeira para a segunda questão em computador e celular emulado. Dos 160 itens sinalizados, 149 permaneceram e 11 saíram dessa lista. A mediana das respostas corretas dos itens mantidos passou de 153 a 88 caracteres. O Grimório reúne 558 publicações e 595 variantes. [Escopo e limites](design/NQ_RELEASE_1728.md), [pareceres](editorial/reviews/2026-11-15-length-references-1728/INDEX.json).

**17.27 publicada e conferida:** [PR976](https://github.com/orlandobrunet-sketch/base-verification/pull/976), fonte `80a49ec673ff5c30f45ef2a14aebe6691feff60f`, merge `34d9d6ccc674c5210eaed6578dd88161ec9ad1a3`. CI1101 (`43873697106`): 16 grupos aprovados, 3.660 aprovações diretas, 268 skips previstos e nenhuma falha ou repetição em 3.928 casos; lógica/configuração 567, PostgreSQL 43 e smoke 130. Pages `43878436683` aprovado no merge exato, 14 arquivos públicos idênticos e 58 percursos nativos públicos (29 computador, 29 celular emulado), sem repetição, skip ou erro de página. Os 58 tiveram auditorias de rede; 28 contaram tentativas WebSocket, e os outros 30 as bloquearam sem contador. Publicados TTKG com nova identidade e card aprovado, recuperação do Oráculo/diagnóstico, helper de entrada e preparo visitante187/216. Histórico/FSRS preservados; a nova questão não herda aprendizagem. [Recibo imutável](design/NQ_PUBLICATION_1727_RECEIPT.json), SHA-256 `1e07d739c2665dc1869914de5ec428adf0485675625e8fdd08b49519a1e6eec7`, e [relatório de fechamento](design/NQ_PUBLICATION_1727_REPORT.md).

**Preparação anterior da17.27:** a CI1100 teve duas aprovações após repetição (187/216), preservadas no recibo. O preparo visitante foi corrigido e a fonte final passou na CI1101 acima. O documento [NQ_RELEASE_1727](design/NQ_RELEASE_1727.md) registra a preparação anterior à publicação; não é o estado atual.

**17.26 publicada e conferida:** [PR975](https://github.com/orlandobrunet-sketch/base-verification/pull/975), fonte `bbcbaee6aa8298bd488aac70c76727ea99c3d6da`, merge `c6d1cd379ec73d6d3aa09b7e5e8276814d4d6dd7`. CI1098: 16 grupos aprovados, 3.579 aprovações diretas, uma após repetição na 279, 268 skips previstos e nenhuma falha final, em 3.848 casos; smoke 130. Pages `43761242796` aprovado no merge exato, oito arquivos públicos idênticos e 30 percursos públicos aprovados, sendo 15 em computador e 15 em celular emulado, com 30 auditorias e sem repetição ou skip. Três questões de hipercalemia revisadas e o preparo Guest do teste 103 foram publicados, com QIDs/FSRS preservados. O checkpoint anterior de candidata está encerrado; seu [documento de preparação](design/NQ_RELEASE_1726.md) conserva o escopo daquela etapa.

**17.25 publicada e conferida:** [PR974](https://github.com/orlandobrunet-sketch/base-verification/pull/974), fonte `845baee59bfa6fd285bd2f5814312b14322d97f8`, merge `33b203ddccc125c04b2c740c2316ae5c0ea362a0`. CI1097: 16 grupos aprovados, 3.575 aprovações diretas, uma após repetição no teste 103, 268 skips previstos e nenhuma falha final, em 3.844 casos; smoke 130. Pages `43754551592` aprovado no merge exato, oito arquivos públicos idênticos e 26 percursos nativos públicos aprovados, com 26 auditorias, sem repetição ou skip. Oito questões e dois cards revisados foram publicados, com QIDs/FSRS preservados e histórico 169→177. A repetição do teste 103 permanece registrada; seu reparo não integrou esta versão. [Escopo de preparação e limites](design/NQ_RELEASE_1725.md).

**17.24 publicada e conferida:** [PR973](https://github.com/orlandobrunet-sketch/base-verification/pull/973), merge `ca1184916b53cddfc7581df17ed75ff3a029c14f`. CI1096: 16 grupos aprovados, 3.569 aprovações diretas, uma após repetição na 279, 268 skips previstos e nenhuma falha final, em 3.838 casos; smoke 130. Pages no merge exato, oito arquivos públicos idênticos e 32 percursos públicos aprovados sem retry/skip. São 30 auditorias reais limpas; os dois percursos de XP têm guards, sem contadores gravados. End, foco da Câmara, estabilidade do Ritual e preparo Guest de XP publicados; conteúdo médico preservado nesta entrega. A 17.23 não foi publicada, e CI1094 reprovada/CI1095 com duas repetições permanecem no histórico. [Fechamento e limites](design/NQ_RELEASE_1724.md).

**17.22 publicada e conferida:** [PR971](https://github.com/orlandobrunet-sketch/base-verification/pull/971), merge `6246a0b3f0e8f07a80c1a13a3df6f740baa772e6`. CI1090 com 3.540 aprovações diretas, 268 pulos previstos e nenhuma falha ou repetição; smoke 130. Pages, oito arquivos públicos e 22 percursos no domínio conferidos. [Fechamento e limites](design/NQ_RELEASE_1722.md).

**17.21 publicada e conferida:** [PR970](https://github.com/orlandobrunet-sketch/base-verification/pull/970), merge `434924dafb6797aca788f54f18fd3421be630285`. CI1087 aprovada: 3.510 aprovações diretas, 268 skips previstos, zero falha e zero repetição, além de smoke 130. Pages, doze arquivos públicos e 14 percursos no domínio conferidos. Foco, continuidade do baú e entrega do prêmio antes da vitória corrigidos; conteúdo médico preservado. [Proveniência e limites](design/NQ_RELEASE_1721.md).

**Frente atual expressamente autorizada —15/11/2026:** continuar as pendências médicas e editoriais, começando pelas alternativas corretas muito longas e referências duplicadas, e resolver o que depender da equipe. A autorização inclui aplicação e continuidade da publicação já autorizada, mas não substitui os gates cumulativos do [guia operacional](../AGENTS.md) e do [Handbook,§18.4](editorial/NQ_EDITORIAL_HANDBOOK_v1.md). Os antigos recortes sem revisão médica são históricos.

**Pendências mantidas.** A revisão médica do banco e recortes das 35 superfícies continuam em lotes delimitados. Os 160 itens de comprimento e a consolidação dos vaptanos foram entregues na 17.28. A padronização dos títulos do Grimório exige avaliar rótulo de leitura e título bibliográfico por publicação. Os registros históricos 96/97/98/191/193/226/279 mantêm seus limites de atribuição. Aparelhos físicos e serviços reais ainda exigem verificação própria.

## Histórico operacional até 14/11/2026

Os checkpoints de candidata abaixo são registros de preparação. Não substituem os fechamentos publicados acima.

**17.16 publicada e conferida:** [PR968](https://github.com/orlandobrunet-sketch/base-verification/pull/968), revisão `70dc16cc123a4957c0aeb35a374fa55d0b181d9e`, integração `125c73b41763c9c855d899bb696ea4298dbaeafa`. CI1080 (`43594460770`): quinze grupos aprovados, 3.320 E2E diretos, dois após repetição automática, 266 skips previstos e nenhuma falha final, de 3.588 casos coletados; smoke 130. Pages `43596736199` aprovado no merge exato e quinze arquivos públicos idênticos. No site, quinze percursos nativos passaram e um controle exclusivo do desktop foi omitido no celular; quatorze contratos gerais do domínio também passaram, sem repetição. As duas falhas iniciais do verificador público e os dois preparos legados repetidos na CI permanecem registrados separadamente. Catálogo cooperativo e continuidade da Câmara publicados, sem alteração médica. [Escopo técnico](design/NQ_LOADING_CONTEXT_PRIORITIES_1716.md).

**17.17 publicada e conferida:** [PR969](https://github.com/orlandobrunet-sketch/base-verification/pull/969), revisão `ac0d66a70af3d3ae192cf4299447347203028640`, integração `c0a6b53e2051c6d084ee0d4427f03686a5aa021f`. CI1081 (`43616961955`): quinze grupos aprovados, 3.495 E2E diretos, um após repetição automática e 268 skips em 3.764 casos, sem falha final; smoke 130. Pages `43619916852` aprovado no merge exato e 23 arquivos públicos idênticos. No domínio, 18 percursos nativos passaram com dois skips móveis originais de geometria, seguidos de quatorze contratos do host, sem repetição. Conteúdo médico preservado. O [registro de preparação](design/NQ_CONTINUITY_AND_RECOVERY_1717.md) conserva o escopo e os limites anteriores à publicação.

**Investigação atual expressamente autorizada:** intermitências remanescentes da correção do Estudo e do preparo de entrada dos testes. Reprodução causal e contraprovas antecedem qualquer reparo; repetir até passar não encerra o item. Conteúdo médico permanece fora do escopo. A pausa inicial do catálogo já foi corrigida na 17.16.

**Checkpoint anterior à integração:** os estados de candidata e CI abaixo registram a preparação desta revisão. Para conferir seu fechamento pós-merge e a publicação, consultar a [PR970](https://github.com/orlandobrunet-sketch/base-verification/pull/970), o identificador em `version.json` e o recibo externo da publicação.

**Candidata 17.21 — em conferência, ainda não publicada:** a 17.17 continua sendo a última versão publicada e conferida; as candidatas 17.18, 17.19 e 17.20 não foram publicadas. Esta revisão reúne o reparo de foco, a continuidade do baú e a ordem completa de recompensa antes dos resultados, e corrige a classificação do foco na barra inferior nativa. Versão/cache e URLs dos assets acompanham o reparo no mesmo commit. Nova revisão automática completa, integração, Pages e conferência no domínio continuam pendentes. Conteúdo médico permanece fora do escopo. [Causas e limites](design/NQ_INTERMITTENCY_INVESTIGATION_2026_11_14.md).

**CI1085 concluída e reprovada:** execução `43668611251`, HEAD `d5b108d44d44ae606fa25404b0e99c0eca2a3ca4` da candidata 17.20; 13/15 grupos aprovados. Em 3.778 casos, foram 3.497 aprovações diretas, nove falhas finais (75/92 na abertura dos resultados em telas estreitas), quatro aprovações após repetição (173, 182 e dois casos da 279) e 268 skips; smoke 130. A nova barreira rejeitava o foco legítimo da barra inferior móvel, que fica fora de `#mainApp`. O reparo está em conferência; esta execução reprovada permanece preservada e não certifica a candidata seguinte.

**CI1084 concluída e reprovada:** execução `43663517978`, HEAD `06c2a42643c6b8ce1b2ef38c5ee48a76c07b530d` da 17.19; 11/15 grupos aprovados. Foram 3.502 aprovações diretas, quatro falhas finais (128 e 152 nos dois perfis), dois casos aprovados após repetição (102/279) e 268 skips, em 3.776 casos; smoke 130. As contraprovas locais posteriores não substituem esse resultado.

**Contraprovas locais:** 128 corrigida somente na ordem da fixture, fechando a narrativa anterior antes do baú: dois perfis aprovados, 45 s preservados e cauda de ranking, economia, bytes normais e origem byte-idêntica. Na 102, o Portal interceptava a entrada antes do reflow; somente o preparo Guest mudou, com seis aprovações e seis skips móveis originais, prazo de 20 s. O primeiro reparo da 152 teve alcance parcial: 27 contratos Node e dois originais passaram, mas não conferiam o fechamento móvel do artigo. A barreira nativa uniforme agora aguarda o prêmio completo antes da vitória, com 33 contratos Node e dois cenários 152 deliberadamente mais estritos aprovados, prazo padrão original de 30 s. A 279 já entrava como Guest antes do erro e continua sem causa atribuída; recebeu somente diagnóstico limitado após falha, sem mudança de corpo ou asserções. Seus seis originais passaram, sem explicar a falha anterior.

**Conferência local e limites:** a primeira seleção 286/279 conservou sete PASS e um RED no fechamento do artigo móvel. Após a barreira e a mudança autorizada para exigir resultados ausentes antes do prêmio nos dois perfis, a 286 passou seus dois cenários em 30 s, sem retry, com artigo e controles reais, claim único, vitória depois e bytes normais preservados. Não é o mesmo contrato móvel anterior. O guard da pasta de artefatos também tinha um defeito de ferramenta na reimportação pelo worker: um RED e um GREEN de CLI offline, sem navegador/rede, demonstraram sua transferência para o lançador, que continua recusando sobrescrita. O pacote público 17.19 permanece intacto e nunca foi executado; nova CI e publicação continuam pendentes.

**Rodadas anteriores preservadas:** CI1082 (`43656053674`, HEAD `029ee72c65a2195d4e0cfefb8687304dd3185a3c`) terminou 15/15, com 3.495 aprovações diretas, uma após repetição na 96 e 268 skips. CI1083 (`43658830463`, HEAD `4db224585076e8df5e35992e753867ef43523873`) terminou 15/15, com 3.499 aprovações diretas, três após repetição (271 desktop e 276 nos dois perfis) e 268 skips; smoke 130 em cada rodada. A 271 recebeu somente a precondição de pausa do observador antes de acelerar o mesmo relógio, com oito originais aprovados e Home intacta. Essas rodadas não certificam os reparos posteriores. As causas históricas de 96/97/191/193/226 sem demonstração exclusiva continuam abertas, com captura estrutural limitada somente após falha.

**Publicado: 17.02 (PR956).** Travamento ao voltar do Ponto Fraco corrigido; captura de tela e foco de origem preservados. CI1057 e Pages aprovados, sete arquivos públicos conferidos e 12 cenários de retorno/cancelamento aprovados no site publicado.

**Publicado: 17.03 (PR957).** Grimório compacto e Câmara com vinte cenas narrativas, navegação contínua entre casos e animação em Preferências. CI1059 e Pages aprovados; 33 arquivos públicos idênticos ao merge e quatro percursos no site aprovados (desktop/celular emulado). Conteúdo médico preservado. [Direção](design/NQ_GRIMORIO_CAMARA_1703.md).

**Publicado: 17.04 (PR958).** O fim do baralho deixa de rolar a janela enquanto o Estudo está aberto, preservando a carta preparada e o retorno à jornada. Merge `ce39f6502ddd19a86a2f883faf77474db5f2414b`, CI1060 com 15/15 jobs aprovados (3.031 testes completos + 265 skips, sem falhas, intermitências ou retries), Pages `43268841232` aprovado, seis arquivos públicos idênticos e quatro regressões públicas aprovadas. [Causa e limites](design/NQ_STUDY_SCROLL_1704.md). O percurso corrigido é distinto da intermitência histórica da primeira resposta.

**Publicado: 17.05 (PR959).** Merge `bf46de7edeb8608d3a8ee6bfb8fe0e4865370eec`, Pages `43296781041` aprovado e dez arquivos públicos idênticos ao merge. CI1062: 15/15 jobs, 3.032 aprovações diretas + três após repetição + 265 skips previstos, sem falha final. Lógica 424, PostgreSQL 43, Deno 8, typecheck 9 e smoke 130 aprovados. Os oito percursos do Estudo e três do tooltip passaram também no site publicado, sem repetição ou escrita externa. Fontes externas bloqueadas nessa conferência. [Escopo e limites](design/NQ_REDUCED_MOTION_TOOLTIP_1705.md).

**Publicado: 17.06 (PR960).** Merge `ce96a6640d7c6b6ac34b45bea4d7b55f0e59d555`, Pages `43341380747` aprovado e 20 arquivos públicos conferidos contra o merge. CI1064: 15/15 jobs, 3.096 aprovações diretas + uma após repetição + 265 skips previstos, sem falhas finais. Os 12 percursos públicos passaram sem retries, flaky, skips ou erros de página. Câmara imersiva, Competências interativas e os ajustes solicitados de dificuldade, personagem, XP/ouro, Grimório e revisão estão publicados; conteúdo médico e progressão preservados. [Escopo, causa, evidências e limites](design/NQ_EXPERIENCIA_1706.md).

**Publicado: 17.07 (PR961).** Merge `03a4cc284921e37e93909ce3fd2b0023ff9e1598`, Pages `43349668348` aprovado e sete hashes públicos conferidos contra o merge. CI1065: 15/15 jobs, 3.109 aprovações diretas + duas após repetição + 265 skips previstos, sem falhas finais. Os 14 percursos públicos passaram sem retries, flaky, skips ou erros de página. Conservação do Estudo entre abas e preparo Guest do primeiro caso da spec 07 publicados, com conteúdo médico preservado. [Causa, provas e limites](design/NQ_STUDY_CONCURRENT_CLEAR_1707.md).

**17.08 publicada e conferida:** [PR962](https://github.com/orlandobrunet-sketch/base-verification/pull/962), merge `e36b5f3e5383d82489da001d54851ec7c8e6a083`, Pages `43367344114` aprovado e dez arquivos públicos idênticos ao merge. CI1066: 15/15 jobs, 3.145 aprovações diretas, 265 skips previstos e zero falhas finais ou flaky. Lógica 432, PostgreSQL 43, smoke 130, Deno 8 e typecheck de nove funções aprovados. Os 14 percursos públicos passaram sem repetição ou erro de página, em computador e celular emulado. Avanço do Estudo confirmado antes da navegação, limpeza das sessões de Estudo/Prova na saída e rotas estáveis no Átrio publicados, com conteúdo médico preservado. [Escopo, provas e limites](design/NQ_PROGRESS_BOUNDARIES_1708.md).

**17.09 publicada e conferida:** [PR963](https://github.com/orlandobrunet-sketch/base-verification/pull/963), merge `2607f215be39a08fc618aa4af384b2d5e9cdee7a`, Pages `43434773207` aprovado e nove arquivos públicos idênticos ao merge. CI1068 (`43430031453`): 15/15 jobs aprovados, 3.167 E2E diretos + dois após repetição + 265 skips previstos, sem falhas finais; lógica 432, PostgreSQL 43, smoke 130, Deno 8 e typecheck de nove funções aprovados. Os 24 percursos públicos passaram sem retry, flaky, skip ou erro de página em desktop e celular emulado. Saída do Painel, resposta confirmada no Estudo e geometria da Câmara com movimento reduzido publicados, com conteúdo médico preservado. As duas repetições de CI foram interceptações do Portal em preparos legados das specs 116/70; permanecem registradas, sem atribuição automática ao produto. [Causas, provas e limites](design/NQ_CANCELLED_STUDY_ACTIONS_1709.md).

**17.10 publicada e conferida:** [PR964](https://github.com/orlandobrunet-sketch/base-verification/pull/964), merge `462d8315af1a8d92c2ee01d6429e8fa03280fe2b`. CI1070 (`43449551323`): 15/15 jobs aprovados, 3.177 aprovações diretas, zero falhas finais ou flaky e 265 skips previstos (catálogo de 3.442 casos). Pages `43454304165` aprovado e dez arquivos públicos idênticos aos blobs do merge. Os oito percursos públicos Guest passaram em 41,6 s e os 14 cenários do host em 19,8 s, sem retries, erros de página ou tentativas não GET/WebSocket. A CI1069 anterior reprovou dois cenários do snapshot 136, que ainda exigia o total histórico de 16 registros; o teste foi ajustado preservando a prova dos 16 originais e aceitando as 110 adições formalmente revisadas. O resultado inicial foi preservado. A entrega publica 107 questões exatas em oito grupos, seis cards corrigidos, três novos e duas aposentadorias correntes, com 110 registros anteriores e 440 bindings históricos preservados. Nas 107 questões alteradas, a correta única mais longa passa de 100 para 21; no banco inteiro, de 598 para 519 de 741. Isso mede uma pista de redação, não desempenho de usuários; o desequilíbrio global continua aberto. [Escopo, gates e limites](editorial/reviews/2026-11-13-answer-length-bias/release-1710.md).

**17.11 publicada e conferida — abertura da Câmara e acabamento:** [PR965](https://github.com/orlandobrunet-sketch/base-verification/pull/965), HEAD final `d5d70b89537b366ed91d8cfc3ca1ebf3727a53c7`, merge `e63cbb85fc20fd926f29e28c8132eb7bbaafba14`. CI1072 (`43467235542`): 15/15 jobs aprovados, 3.184 aprovações diretas, uma após repetição na spec116 e 265 skips previstos (3.450 casos), sem falhas finais; lógica 435, PostgreSQL 43, smoke 130, Deno 8 e nove funções no typecheck aprovados. O Portal interceptou o hover da spec116 antes das asserções de contraste; o retry passou. O preparo Guest dessa fixture ficou reservado à 17.12, sem alterar o HEAD publicado da UI. Pages `43472577933` aprovado no merge exato e 17 hashes públicos idênticos à revisão publicada. Os oito percursos públicos Guest passaram em 96,270856 s, sem violações dos controles da conferência; os 14 cenários do host passaram em 29,5 s. A CI1071 anterior no HEAD `58f7ae165f7cac373d573da29def42bec57af16b` permanece registrada como RED: 3.177 aprovações diretas, seis falhas finais, duas após repetição e 265 skips. As três falhas reais de tamanho/quadro e três expectativas antigas de apresentação tiveram reparos delimitados; a rodada local de 16 casos passou 11, com cinco skips previstos. Os preparos 18/33 passaram três cenários e um skip previsto, e os seis percursos adicionais de foco e Enter passaram sem retries. Esses ajustes de teste não são declarados correções de defeito do produto. [Causas, histórico e limites](design/NQ_ENTRANCE_REFINEMENT_1711.md). O [plano das 35 superfícies](design/NQ_INTERNAL_PAGES_PLAN_2026-11-13.md) continua somente planejamento além dos cinco pedidos entregues.

**17.12 publicada e conferida:** [PR966](https://github.com/orlandobrunet-sketch/base-verification/pull/966), HEAD revisado `178164625d503f50fe27c95b5540bc4bb7399e5a`, merge `06f27f1a6e77c58f8cbe5481d16a6adeae62bfaf`. CI1074 (`43482014420`): 15/15 jobs aprovados, 3.197 aprovações diretas, zero falhas/flaky e 265 skips previstos; lógica 437, PostgreSQL 43, smoke 130, Deno 8 e nove funções no typecheck aprovados. Pages `43486612431` aprovado no merge exato, 12 hashes públicos idênticos e 12 percursos nativos Guest aprovados em 70,407975 s; os 14 cenários do host passaram em cerca de 18,1 s, sem retries, erros de página ou tentativas não GET/WebSocket. As 42 reescritas adicionais e 12 operações de referências concluíram a integração já autorizada: 149 reescritas acumuladas, 169 registros históricos e 676 bindings. No banco inteiro, a correta única mais longa passou de 598 para 490 de 741; o desequilíbrio global permanece aberto. A CI1073 RED anterior foi preservada: dez preparações legadas selecionavam só por ID uma questão com duas versões. A proteção nativa manteve o registro; os testes passaram a usar bindings atuais explícitos. Os dez cenários e mais 14 contratos passaram localmente antes da CI1074, sem relaxar asserções ou prazos. Isso foi reparo de preparo de teste, não defeito novo do produto. [Escopo, gates e limites](editorial/reviews/2026-11-13-answer-length-bias-continuation/release-1712.md).

**17.15 publicada e conferida — primeiros lotes das 35 superfícies:** [PR967](https://github.com/orlandobrunet-sketch/base-verification/pull/967), HEAD revisado `c6e182b28e81fc53edbd7df93edb99c042febd1d`, merge `72ebebc88bbbaa08d5b2c113d9216e5d69552410`. CI1078 (`43528011206`): 15/15 etapas aprovadas, 3.305 E2E diretos, duas repetições automáticas aprovadas, 265 skips previstos e zero falhas finais; lógica 449, PostgreSQL 43, smoke 130, Deno 8 e nove funções no typecheck aprovados. Pages `43531423504` aprovado e 31 arquivos públicos idênticos ao merge. Os 58 percursos públicos de interface (18 + 40, em conjuntos separados) e 14 verificações do site passaram sem falhas ou repetições. São 17 recortes alterados, alguns parcialmente; não é certificação integral das 35 superfícies. As duas repetições da CI, as candidatas anteriores RED e a intermitência histórica 191 continuam registradas. Conteúdo médico preservado; celulares emulados e serviços reais fora desta conferência. O diagnóstico local confirmou trabalho contínuo de 2,07–2,35 segundos na preparação inicial do catálogo; a 17.16 começa por esse problema, conforme nova autorização do proprietário, antes de continuar as prioridades de navegação. [Escopo e limites anteriores](design/NQ_USABILITY_PRIORITIES_1715.md), [fotografia do inventário](design/NQ_35_SURFACES_EXECUTION_1715.md) e [etapa atual de carregamento e continuidade](design/NQ_LOADING_CONTEXT_PRIORITIES_1716.md).

**Pendências mantidas:** atribuição causal dos dois registros históricos de visibilidade em 191; validação entre aparelhos físicos e serviços reais; vídeos opcionais e projetos futuros conforme as decisões registradas. O mecanismo determinístico novo não prova retrospectivamente a causa histórica. A parametrização do HUD evita um teste que acumulava várias larguras, sem declarar comprovada a causa dos timeouts anteriores. Os demais marcos abaixo são históricos.

## Histórico - 11/11/2026

**Publicado: 17.01 (PR955).** Correções de navegação, minigames, Ranking, Grimório, baús e carregamento local do SDK. CI1056 e Pages aprovados, 15 arquivos públicos conferidos. O checkpoint abaixo de 16.99 permanece como histórico da ativação da sincronização.

**Em correção prioritária: 17.02.** Retorno do Ponto Fraco pelo Átrio com jornada em memória deixava apenas o fundo visível; causa reproduzida e regressões de retorno/cancelamento em preparação. Padronizar a entrada de visitante nos testes 05/21/69/226 integra a mesma rodada técnica.

**Etapa visual seguinte, autorizada pelo proprietário:** sintetizar cabeçalho e navegação do Grimório para dar espaço aos artigos; transformar a Câmara numa experiência contínua entre casos, com cenas narrativas e sem o botão de pausa ocupando a cena. Preservar o conteúdo médico e as mecânicas. [Continuidade](CONTINUITY.md) registra evidências e limites.

**Publicado:** 16.99 (PR954), sincronização com revisão por conta e transição do login. Migration e frontend ativados, Pages e nove arquivos públicos conferidos contra o merge `4699e87`. A 16.98 (PR953) simplificou o XP; Câmara 16.96 (PR950), conta, pagamento, teclado e Prova 16.97 (PR951), e reconciliação de estorno após exclusão da conta (PR952) também estão publicadas. Evidências e limites estão no [checkpoint de continuidade](CONTINUITY.md).

**Escopo da entrega 17.01 — [PR955](https://github.com/orlandobrunet-sketch/base-verification/pull/955):** prazo do Julgamento Rápido, inclusive com ajuste regressivo do relógio, foco e reflow dos modos, concorrência e posições do Ranking, desempenho do Portal/Grimório, pergaminhos AKIKI/PRESERVE e navegação da jornada/Forja. Consultar no PR os resultados finais e o estado da integração/publicação.

**Pendências:** a correção intermitente no Estudo continua sem causa comprovada, apesar de oito repetições finais e 30 sessões adicionais aprovadas; validação entre aparelhos físicos e serviços reais conforme o checkpoint de continuidade; decisão sobre vídeos e projetos futuros. A revisão médica das pistas de comprimento foi reaberta explicitamente em 13/11 e segue o checkpoint 17.10 acima. As demais frentes editoriais mantêm seus gates. Os status abaixo são históricos e não substituem este checkpoint.

## Estado operacional - 04/11/2026

**Atualização: 16.64 publicada (PR928, merge `1099f12`).** CI997 aprovada: 2.386 testes completos e 258 skips previstos, sem falhas, flaky ou retentativas; 14 arquivos públicos conferidos contra o merge. A candidata 16.65 continua a revisão solicitada em Estudo, Simulado, Ritual, Julgamento e Câmara, com três problemas de teclado, foco e reflow reproduzidos e corrigidos. [Relatório complementar](design/NQ_AUDITORIA_MODOS_2026-11-04.md). Os vídeos publicados foram conferidos em [13 fluxos de reprodução/transição](design/NQ_VERIFICACAO_VIDEOS_2026-11-04.md), com as limitações registradas. Alternativas e referências continuam para um segundo momento.

**Marco anterior: 16.60, PR926.** CI991 aprovada: 2.349 testes completos, 253 skips previstos, 130 testes rápidos e 19 cenários de pagamentos. Deploy Pages e 12 arquivos estáticos conferidos. O proprietário aplicou a migration 020 e publicou `mp-webhook` v14; código e permissões confirmados no Supabase. Compra e estorno reais ainda não foram certificados. A consolidação visual, a direção das aberturas e o classificador entraram em 30/10. As pendências ficam em [`CONTINUITY.md`](CONTINUITY.md), que prevalece sobre os status históricos abaixo.

**Rodada solicitada em 03/11:** sete pedidos registrados em [NOV03-01 a NOV03-07](design/NQ_REQUESTS_2026-11-03.md): sigla TTKG, colunas da fase final, faixa de vidas/sequência, recompensa da Forja, alinhamento/moldura da Forja, menu animado do Átrio e divergência de contagem da Biblioteca. Autorizado avançar pela ordem técnica mais adequada; a alteração da questão mantém gate editorial próprio.

Saem da fila: W1–W7 (PR900/16.18), três questões clínicas (PR901/16.19), 30 retratos das classes (15.85, antes NQ-04E), 20 retratos da Câmara (publicados em 16.39) e o diagnóstico antigo de MX (canal atual `/contato/`, PR831). A antiga alegação de completude pelo índice A37 não foi corroborada por um artefato portátil nesta sessão. O índice disponível de12/10 registra448 de741 questões com revisão,424 com relatório independente e362 propostas independentes liberadas; esses números não certificam o banco atual inteiro.

O plano de continuidade de 17/10 distingue **pedido, implementado, testado e publicado**, registra a base 16.15 conferida, os ajustes visuais atuais, a revisão formal das 741 questões e os compromissos adiados de mobile, Câmara do Equilíbrio, troféus e membros honorários. O serrilhado dos equipamentos, reaberto pelo proprietário, foi conferido em 30/10 e está resolvido. O histórico abaixo conserva suas datas; não deve ser tratado como estado operacional atual.

## Continuidade solicitada em 03/11/2026

- Depois de concluir e publicar a tarefa atual (16.61 e fundo por raridade): revisar criteriosamente layout, jogabilidade e transições, reproduzir bugs e aplicar melhorias com validação. Aguardar a publicação antes de iniciar. Conteúdo médico fora desta rodada.
- Segundo momento: revisar pistas involuntárias de alternativas corretas sistematicamente mais longas; manter o gate editorial antes de qualquer mudança em questões.
- Segundo momento: revisar referências duplicadas e títulos misturados em português/inglês. Considerar títulos originais em inglês para a futura versão inglesa; a padronização ainda exige avaliação e não autoriza tradução ou exclusão automática.

## Depois do app pronto — crescimento

Decisão do proprietário em 30/10/2026: as frentes abaixo só começam com o app pronto. Enquanto isso, a prioridade é o produto.

Base da decisão, medida no Supabase em 30/10/2026: 15 contas, nenhuma nova em 30 dias (a última é de 22/07), 1 ativa em 30 dias, nenhum pagamento registrado, 2 premium sem pagamento e nenhum uso do Oráculo com IA. Quem joga sem conta não aparece nesses números, e o GA4 não foi consultado.

**Executáveis sem depender do proprietário:**

1. Páginas públicas por tema: o sitemap tem uma única URL. Criar páginas como hipercalemia e hiponatremia, com questão comentada e chamada para jogar, usando só itens aprovados e sem alterar o banco.
2. Primeira sessão: medir o caminho da página inicial até a primeira questão e cortar atritos. Só 3 das 15 contas têm progresso salvo.
3. Termos de uso: não há página própria. Faltam regras de reembolso e cancelamento para a venda de R$ 199. O texto final passa pelo proprietário e, de preferência, por advogado.
4. Campanha semanal: uma questão por semana em carrossel do Instagram, pronta para publicar.
5. Painel semanal: contas, uso e vendas em um lugar só.

**Dependem do proprietário:**

1. Compra real do plano mensal, seguida de estorno, antes de qualquer divulgação. Nenhuma venda foi registrada até hoje.
2. Conversar com cinco estudantes ou residentes sobre valor e preço.
3. Dar acesso ao GA4 ou repassar os números de visitas.

**Depois das primeiras vendas:** avaliar assinatura recorrente. O plano mensal é um pagamento único que vale 32 dias.

## Ciclo de refinamento visual — outubro de 2026

O proprietário autorizou concluir o plano de layout sem novas pausas para aprovação de cada tela. Conta, Plano, páginas de apoio, administração e acabamento dos modos de aprendizagem fecham a fila visual após os refinamentos da jornada, Dashboard, Grimório e popups. O inventário e os limites desta rodada estão em [Conferência do ciclo de layout](design/NQ_LAYOUT_REFINEMENT_2026-10.md). Consulte a versão e a publicação de cada entrega; as seções abaixo preservam o histórico de setembro.

Após a entrega visual, a prioridade é uso real e ajustes pontuais do proprietário. A continuidade autorizada em 05/10 recriou as três classes em 30 retratos cinematográficos, dez por personagem, na entrega 15.85; direção e integração em [Artes dos personagens](design/NQ_CHARACTER_ART_CINEMA_2026-10.md). Mais de 1.000 questões publicáveis e revisão dos resumos genéricos permanecem etapas futuras separadas. Nenhuma autorização de layout substitui o gate editorial nem autoriza mudanças em pagamentos ou backend.

## Como usar

Vocabulário único de status:

- `ATIVO` — em execução; exige evidência recente;
- `PRONTO PARA INICIAR` — problema, escopo e dependências definidos;
- `EM DESCOBERTA` — ainda requer decisão ou baseline;
- `BLOQUEADO` — depende de acesso, decisão ou ação externa;
- `PUBLICADO` — entregue, validado e retirado do backlog ativo.

Limites operacionais:

- no máximo **três resultados em andamento**;
- uma grande superfície visual por entrega;
- itens concluídos saem da fila ativa e entram no marco de produto;
- catálogo de ferramentas, especificações extensas e textos de loja não pertencem ao roadmap ativo.

## Checkpoint operacional para continuidade

- **Última reconciliação:** 10/09/2026, depois dos PRs #788 a #798.
- **Base publicada:** `15.35`, PR #828 integrado com CI completa aprovada; produção conferida contra o `main` por sha256 a cada versão de 15.28 a 15.35.
- **Ação atual:** NQ-04 publicado: artes de Conquistas/Objetivos, nome Dashboard, Jornada Ativa, retorno contextual, retomada de leitura, referências na questão e Grimório compacto com links/cópia de título. NQ-06 avançou com Estudo e Revisão integrado (15.17), Oráculo contextual (#810), recuperação do diagnóstico (#811), Forja (#812/#813), Simulado (#814), legibilidade de pergaminhos (#815), acabamento e texto ampliado (#816) e diálogos acessíveis (#817). Avisos do Oráculo publicados na 15.27 (#818). Sobreposições restantes como diálogos na 15.28 (#819, spec 75). Páginas próprias via `nqPaginaPropria`: Ritual de Iniciação na 15.29 (#821, spec 76; resposta dupla e falha gravada como "Fácil"), Julgamento Rápido na 15.31 (#823, spec 77; item conquistado perdido ao sair pelo Escape, explicação que sumia em 1 s) e Câmara ácido-base na 15.32 (#824, spec 78; Escape descartava o caso). Conquistas: arte nova do Campeão e bloqueadas em cinza na 15.30 (#822). Conta e Plano na 15.33 (#825, spec 79): Seu Plano vira diálogo, alvos de 44px. Testes intermitentes da spec 33 estabilizados (#820); a Full E2E roda em duas metades desde o #826. Etapa final do inventário de sobreposições concluída: Preços e Paywall como diálogos na 15.34 (#827, spec 80; só interface, pagamento intocado; o Paywall segue sem fechar), e painéis de administração — Lista de Acesso, Analytics, Campanha Push e Galeria — na 15.35 (#828, spec 81; campo de e-mail espremido a 26px e grade do Analytics fora da tela com texto a 200%). Pendências que dependem do proprietário: MX do e-mail, GA4, leitor de tela real, lógica de pagamento e Conta/Planos, NQ-10 e deploy das Edge Functions. NQ-03 mantém pendências de GA4 e leitor de tela real.
- **Os três próximos recortes da reconciliação de 07/09 foram entregues:** o instrumento (#787), a recuperação do Grimório (#788 e #790) e a sugestão de artigo (#791).

### Prioridade do proprietário em 10/09 — qualidade visual e continuidade

O proprietário relatou perda de qualidade das imagens de Conquistas/Objetivos, apresentação inferior do Grimório no Dashboard e insatisfação com a curva do card Jornada Ativa. Pediu recuperar a apresentação rica dos artigos, voltar ao nome **Dashboard** e redesenhar os popups progressivamente, com continuidade da página. Esses relatos definem recortes concretos de NQ-04 e passam à frente da expansão NQ-06.

**Primeira entrega publicada — [#800](https://github.com/orlandobrunet-sketch/base-verification/pull/800):** cinco novos selos em forma de medalhão, 11 novas artes de objetivos e a arte original de Campeão, apresentação adaptável ao texto ampliado e nome Dashboard nos acessos. Plano, diagnóstico, critérios, validação e inventário completo em [`design/NQ_REFINEMENT_PRIORITY_2026-09-10.md`](design/NQ_REFINEMENT_PRIORITY_2026-09-10.md). Grimório publicado no #801; Jornada Ativa aguarda CI no #802.

| Ordem | Recorte | Critério central |
|---|---|---|
| 1 | **NQ-04A — Conquistas e Objetivos** | Recuperar presença e qualidade das artes; substituir aparência provisória dos emojis; preservar progresso e histórico |
| Junto de 1 | **NQ-04D — Nome Dashboard** | Consistência em acessos, títulos, carregamento e nomes acessíveis |
| 2 | **NQ-04B — Grimório integrado** | Preservar cores e informação dos artigos; leitura dentro do Dashboard e retorno à questão sem popup empilhado |
| 3 | **NQ-04C — Jornada Ativa no Átrio** | Substituir curva arbitrária por percurso legível entre personagem, progresso real e próxima evolução |
| 4 | **NQ-04 — Continuidade e acabamento** | Baselines, texto ampliado, estados e navegação de ponta a ponta |
| 5 | **NQ-06 — Superfícies internas** | Estudo/Revisão → Oráculo → Forja/Inventário → Simulado → Conta; receita permanece no fim da fila |

O diagnóstico confirmou os cinco selos originais preservados e 11 objetivos apresentados por emojis. A existência de uma coleção anterior de 12 ilustrações não foi comprovada; nesta entrega, os 11 emojis do Dashboard foram substituídos por novas artes. O card da imagem enviada pertence ao Átrio e terá entrega própria.

**Integração conferida:** #798 e #799 foram integrados em `main` durante esta sessão. A branch visual foi atualizada sobre ambos, preservando a correção de texto ampliado.

### Reconciliação de 10/09/2026

| Entrega | PR | Versão | O que mudou para quem usa |
|---|---|---|---|
| Grimório: falha de rede virava acervo vazio permanente | [#788](https://github.com/orlandobrunet-sketch/base-verification/pull/788) | 14.97 | A Central oferece "Tentar novamente"; antes a falha ficava guardada como sucesso |
| Grimório legado: "0/0 artigos" sem acervo | [#790](https://github.com/orlandobrunet-sketch/base-verification/pull/790) | 14.98 | O modal espera o acervo, avisa que está carregando e oferece nova tentativa |
| Sugestão de artigo nunca chegava | [#791](https://github.com/orlandobrunet-sketch/base-verification/pull/791) | 14.99 | O formulário mandava `subject`; a função exige `name`/`email`. **Autorizado pelo proprietário:** passou a pedir nome e e-mail |
| Sentry recebia a execução local | [#792](https://github.com/orlandobrunet-sketch/base-verification/pull/792) | 15.00 | Eram 30 de 31 eventos em 90 dias. Host local não carrega mais o SDK; a prévia da Vercel continua reportando |
| Função de trigger exposta na API pública | [#793](https://github.com/orlandobrunet-sketch/base-verification/pull/793) | — | Migration 019, **aplicada pelo proprietário** e verificada: trigger ativo, ACL sem `anon`/`authenticated` |
| Jornada ponta a ponta | [#794](https://github.com/orlandobrunet-sketch/base-verification/pull/794) | — | Spec 60: Portal → Átrio → Dificuldade → Classe → Abertura → Questão → Central → Retomada, com teclado e movimento reduzido |
| Save legado atravessa a migração | [#795](https://github.com/orlandobrunet-sketch/base-verification/pull/795) | — | Spec 08: uma relíquia épica de um save v1 chega intacta à v6 |
| Oráculo: cota recusava e prometia "5/5" | [#796](https://github.com/orlandobrunet-sketch/base-verification/pull/796) | 15.01 | O contador local é zerado quando o servidor recusa por cota, e preservado quando a falha é do servidor |
| Ranking sem rede dizia "vazio" | [#797](https://github.com/orlandobrunet-sketch/base-verification/pull/797) | 15.02 | Falha de rede passou a ser tratada como falha. O modal legado convidava a "ser o primeiro" num ranking que já existe |
| Texto a 200% cortava a Central | [#798](https://github.com/orlandobrunet-sketch/base-verification/pull/798) | 15.03 | O `min-width: 20rem` crescia com a fonte. Passou a px: de 52 elementos transbordando para 4 |

Três dessas entregas são o mesmo defeito: **a falha era guardada como sucesso.** No Grimório, a promessa ficava resolvida. Na sugestão de artigo, a mensagem dizia "tente novamente" para um 400 que nunca mudaria. No ranking, a falha virava `[]`. Antes de tratar um estado vazio, confirme que ele não é uma falha escondida.

Com o acesso ao Supabase e ao Sentry, a camada de dados ficou com evidência datada. Em 24h, 323 chamadas à API responderam 200/204. Em 90 dias, houve um único erro de produção (`returnFocus`), corrigido no #783 e sem novas ocorrências. O painel do Sentry foi zerado, e cada issue resolvida recebeu um comentário com o motivo.

Suspeitas medidas e descartadas, registradas para não voltarem como trabalho:

- **Reporte de erro em questão:** o contrato de `send-flag` bate dos dois lados.
- **Diagnóstico de lacunas:** o limite substitui o cartão inteiro, então o contador desatualizado nunca aparece junto da recusa. *Revisto na 15.19:* a recusa estava certa, mas a falha de rede ou do servidor apagava o cartão e gastava cota antes da chamada. Agora a falha aparece com "Tentar novamente", a cota só sobe no sucesso, o 429 alinha o contador e redesenhar não chama a IA de novo (spec 68).
- **Oráculo para visitante:** nem mostra campo de pergunta, só um painel pedindo conta. O 401 não chega à tela.
- **Recarregar no meio da jornada:** volta ao Átrio com "Retomar jornada" e mantém o save. É o comportamento esperado.
- **Foco inicial no ✕ do modal de classe:** três dos quatro diálogos do app fazem o mesmo. É convenção, não defeito.
- **`boss.js` "recarregue a página":** é um caminho de admin, e recarregar resolve.
- **`is_admin()` exposta a autenticado:** só lê o JWT de quem chama.
- **Offline:** a faixa "Offline — usando cache local" aparece, o jogo continua e a Central abre. O ranking era o único caso com defeito.
- **Largura de 320 e 390 px com texto normal:** sem rolagem horizontal e sem corte.

Em aberto, sem conserto:

- **`contato@nefroquest.com` não recebe e-mail.** O domínio não tem registro MX, e o endereço aparece no rodapé da landing e no modal de privacidade. Cabe ao proprietário decidir entre configurar o MX, trocar o canal ou remover o endereço.
- **Texto a 200%:** transbordamentos de atividade/estudo e compressão do personagem reproduzidos; correção em validação (15.14). O gráfico mantém os sete dias com rolagem local e acesso pelo teclado.
- **Classificador de competências:** a proposta é separar o conserto mecânico (substring e negação) da migração do NQ-10, que depende de autorização editorial. O proprietário ainda não respondeu.

### Reconciliação de setembro de 2026

| Entrega concluída | Evidência | Limite que permanece |
|---|---|---|
| Estudo e Revisão na Central | [#781](https://github.com/orlandobrunet-sketch/base-verification/pull/781), refinamentos no [#782](https://github.com/orlandobrunet-sketch/base-verification/pull/782) | Entrega inicial; não equivale a toda a página autônoma imaginada no NQ-06A |
| Doze correções de layout e helpers de contraste/geometria | [#782](https://github.com/orlandobrunet-sketch/base-verification/pull/782), [#783](https://github.com/orlandobrunet-sketch/base-verification/pull/783), [#784](https://github.com/orlandobrunet-sketch/base-verification/pull/784); até 14.94 | Helpers apoiam regressões conhecidas, sem certificar toda a interface |
| Conta, Oráculo e seleção de classe; legenda externa da evolução na landing | [#785](https://github.com/orlandobrunet-sketch/base-verification/pull/785), 14.95 | Sem certificação por leitor de tela real ou teclado virtual de iOS |

A auditoria complementou Átrio, seleção de classe, Conta, Oráculo e Central com acervo em celular. Sete defeitos reproduzidos foram corrigidos no #785: cancelamento da exclusão, sucesso falso ao salvar, rótulos dos campos, foco na classe, ações/foco do Oráculo, entrada fora da tela e contraste de dois rótulos. A legenda externa preserva a profundidade dos retratos da landing. O contraste histórico de `atlas-caption` não foi reproduzido e continua inconclusivo.

Validação pós-publicação em 06/09/2026: 15 cenários de comportamento contra os assets de produção, com APIs de escrita simuladas/bloqueadas, e 7 verificações de smoke somente-leitura passaram sem retentativas. Deploy GitHub Pages concluído; versão, SW e Sentry coerentes em 14.95. Isso não certifica salvamento remoto com sessão real nem consome consultas de IA.

Validação da entrega: 42 testes locais de navegador sem retentativas, 44 testes das regras editoriais e todos os jobs da [CI do #785](https://github.com/orlandobrunet-sketch/base-verification/actions/runs/34072696315) aprovados. O Greptile informou período de avaliação encerrado e não executou revisão; o diff foi revisado diretamente pelo Codex. Não tratar ausência de comentários como aprovação desse serviço.

Recortes definidos em 07/09 — histórico, todos entregues até a reconciliação de 10/09:

1. **Instrumento — PUBLICADO (#787):** triagem com aprovado/falhou/inconclusivo, validação de raiz e corte vertical. Sobreposição de linhas e fundos complexos ficam explicitamente inconclusivos; não há certificação por pixels. Contrato e limites em [`tests/helpers/AUDITORIA-VISUAL.md`](../tests/helpers/AUDITORIA-VISUAL.md).
2. **Grimório — PUBLICADO (#788/#790):** recuperação de falha de carregamento de `refs.js`/`articles.js` e nova tentativa.
3. **Sugestão de artigo — PUBLICADO (#791):** payload alinhado ao contrato de `send-contact`, sem inventar identidade nem acrescentar coleta desnecessária.

Pagamento continua no fim da fila; competências curadas seguem em NQ-10, com gate editorial próprio.

**Reordenação de 01/09/2026.** As 22 entregas anteriores foram medidas pelo que um usuário perceberia: 14 invisíveis, e das 8 visíveis quase todas eram conserto. Capacidade nova: nenhuma. O roadmap garantia isso, porque o bloco "Agora" era só correção e o primeiro item de valor estava atrás de NQ-03 e NQ-04. A base de segurança existe agora; a ordem mudou para que o produto volte a andar à vista. Ver NQ-06A.

Entregue em 22/08/2026, tudo com verificação vermelho/verde e suíte completa limpa:

| Entrega | PR | Versão |
|---|---|---|
| Stored XSS do painel administrativo (NQ-00A) | [#762](https://github.com/orlandobrunet-sketch/base-verification/pull/762) | 14.76 |
| Reconciliação de documentação | [#763](https://github.com/orlandobrunet-sketch/base-verification/pull/763) | — |
| Gate médico-editorial (NQ-00B) | [#764](https://github.com/orlandobrunet-sketch/base-verification/pull/764) | — |
| Cabeçalho: regras órfãs do #761 | [#765](https://github.com/orlandobrunet-sketch/base-verification/pull/765) | 14.77 |
| Isolamento de conta (NQ-01, 1º eixo) | [#766](https://github.com/orlandobrunet-sketch/base-verification/pull/766) | 14.78 |

Entregue em 31/08/2026:

| Entrega | PR | Versão |
|---|---|---|
| Transição atômica do Service Worker (NQ-01, 3º eixo) | [#776](https://github.com/orlandobrunet-sketch/base-verification/pull/776) | 14.85 |
| Suíte completa volta a reprovar merge, e os dois cenários que ela escondia | [#777](https://github.com/orlandobrunet-sketch/base-verification/pull/777) | — |
| Smoke de produção somente-leitura | [#778](https://github.com/orlandobrunet-sketch/base-verification/pull/778) | — |

**O portão da CI era falso até 31/08/2026.** O job `Full E2E Tests` terminava com `|| echo "informational — do not block merge"`, e `echo` sempre devolve sucesso: nenhuma falha da suíte completa jamais barrou um merge. Dois cenários mobile estavam vermelhos na main sem que ninguém notasse — o do Turnstile e o do gabarito no Confronto Final —, os dois consertados no #777. Em nenhum deles o defeito era do produto: eram o teste medindo a coisa errada.

Decisões do proprietário em 01/09/2026:

- **painel admin conferido** — feito, ver NQ-00A. Item encerrado;
- **pagamento vai para o fim da fila** — NQ-05 sai do bloco ativo e só volta quando o proprietário decidir; não bloqueia mais nada;
- **correção de questões será pontual, conforme o uso** — o proprietário corrige conteúdo à medida que joga. Isso NÃO cobre a classificação por competência, que é o NQ-10 e continua aberta;
- **prioridade escolhida:** experiência de uso antes de precisão da recomendação. Daí o NQ-06A subir e o NQ-10 esperar.

Pendências que ainda dependem do proprietário:

- conferir o console do **GA4** — Supabase e Sentry foram conectados em 08/09/2026 e já estão sendo lidos diretamente; o smoke automatizado do #778 é somente-leitura e não alcança nada que exija sessão real;
- confirmar o recorte de ações do gate editorial (ver NQ-00B);
- autorizar a migração de competências quando o NQ-10 chegar a vez;
- **não existe CSP em `nefroquest.com`** — medido: 161 handlers inline e 12 blocos de script inline. Sem `unsafe-inline` o app quebra; com `unsafe-inline` a CSP não protege. Fica atrás de um refactor do modelo de eventos, e não é urgente porque o vetor real está fechado no render e no banco;
- `public.question_error_reasons` recebe insert público de `question_id` sem allowlist. Não é vetor hoje: nenhum caminho do app lê a tabela.

Nenhum conteúdo médico foi alterado ou reclassificado em nenhuma das cinco entregas.

## Norte do produto

O NefroQuest deve ser a sala de controle do aprendizado em nefrologia: mostrar o que o usuário realmente sabe, transformar lacunas em uma próxima ação clara e fazer a evolução clínica e RPG parecer desejável sem inventar progresso.

### Resultados que importam

1. **Aprender:** o usuário entende por que errou e sabe o que revisar depois.
2. **Reter:** revisões vencidas e memória consolidada retornam à prática no momento certo.
3. **Evoluir:** competência clínica, personagem, selos e conquistas avançam com dados reais.
4. **Confiar:** conteúdo, evidência, pagamento, privacidade e métricas têm fonte verificável.
5. **Voltar:** a próxima sessão é pequena, explicável e iniciável em um clique.

Não há meta numérica nova sem baseline. A primeira medição deve anteceder qualquer promessa de crescimento.

## Estado atual do produto

| Área | Estado | Evidência atual | Lacuna que permanece |
|---|---|---|---|
| Jornada Lúmen principal | `PUBLICADO` | Portal, Átrio, escolha de classe, dificuldade, pergunta, feedback e Central já usam a linguagem Lúmen | Fechar inventário de estados e consistência ponta a ponta; várias superfícies internas ainda são popups legados |
| Central de Comando | `PUBLICADO` | Dados reais, FSRS visível, radar honesto, comparação semanal, badges reais, Mapa, Grimório e Ranking | Validar densidade e hierarquia com uso real; não iniciar outro redesenho amplo sem problema medido |
| Motores de aprendizagem | `PUBLICADO` | IRT leve, FSRS-4.5, Ritual, eixos clínicos e competências | O classificador continua heurístico; o fallback genérico permanece em até 41% das atribuições e deve ser tratado com transparência |
| Segurança administrativa | `PUBLICADO` | #762; migration 018 e painel conferidos, confirmação do proprietário em 01/09 | CSP permanece frente própria; não reabre o vetor XSS já fechado |
| Qualidade de engenharia | `PUBLICADO` | Suíte completa bloqueante e CI do #785 aprovada; release/cache automatizados | Melhorar limites dos helpers visuais; não inferir ausência de flakes apenas do resultado do job |
| Acessibilidade e movimento | `PUBLICADO` | Teclado, toque, foco, movimento reduzido e gabarito sem dependência exclusiva de cor cobertos nas superfícies recentes | Completar smoke com leitor de tela/zoom e manter a cobertura nas próximas páginas |
| Identidade e sincronização | `PUBLICADO` | #766, #769 e #776: isolamento, fusão e atualização atômica | Reparação do save histórico contaminado permanece separada |
| Operação de produção | `ATIVO` | Smoke somente-leitura disponível desde #778; release 14.95 publicada | Consoles Supabase/Sentry/GA4 e sessão autenticada permanecem dependências externas |
| Receita | `BLOQUEADO` | Integração Mercado Pago, webhook e premium existem | Falta validar mensal e vitalício ponta a ponta e derivar a conversão de confirmação do backend |
| Operação editorial | `PUBLICADO` | #764: validador exige veredito e três eixos; testes negativos bloqueantes | Decidir recorte de ações; classificar competências em frente editorial própria |

O ciclo recente feito com Claude Code foi auditado em [`audits/CLAUDE_CODE_REVIEW_2026-08-21.md`](audits/CLAUDE_CODE_REVIEW_2026-08-21.md).

## Agora

### NQ-00 — Bloqueadores de publicação

**Status:** `ATIVO`
**Resultado:** impedir que dados públicos executem código no painel administrativo, que uma mudança clínica chegue à main sem autorização editorial derivada e que ferramentas de demonstração alterem progresso real.

#### NQ-00C — Prévia administrativa contaminava o progresso real

**Estado:** prevenção publicada na `14.84`, PR [#774](https://github.com/orlandobrunet-sketch/base-verification/pull/774), e confirmada em produção em 30/08/2026.

A causa não era apenas um `saveGame()` explícito. O atalho “Fase Final” alterava
o mesmo `Proxy` da jornada, cujo autosave persistia os 90 acertos fictícios.
Responder na prévia também alimentava estatísticas detalhadas, competências,
questões dominadas, Grimório, conquistas, reflexão de erro, analytics e nuvem.

- [x] unificar o link `?boss=1` e o atalho administrativo no mesmo caminho;
- [x] salvar qualquer mutação legítima pendente **antes** de entrar no sandbox;
- [x] suspender save, perfil pedagógico, selos, conquistas, reflexão, avaliação, analytics e cloud sync durante a demonstração;
- [x] manter a batalha interativa e identificá-la visualmente como demonstração;
- [x] sair por reload limpo, removendo os parâmetros de preview e restaurando o save real;
- [x] carregar banco e Grimório antes de renderizar, fechando a corrida de `refsDB`;
- [x] provar entrada, acerto, erro, conclusão e saída em 5 testes E2E; regressão anterior do chefe também permanece verde (9/9 no Chromium, sem retries);
- [x] publicar a `14.84` e confirmar `version.json` + cache em produção;
- [ ] reparar o save histórico já contaminado do proprietário — **não automatizar**: versões anteriores não gravaram marcador de origem, então o número legítimo de acertos não pode ser inferido com segurança.

#### NQ-00A — Stored XSS do painel administrativo

**Estado:** publicado na v14.76 e aplicado no banco em 22/08/2026. Confirmação visual feita pelo proprietário em 01/09/2026.

- [x] reproduzir os dois vetores com payload persistido em teste de navegador;
- [x] renderizar `question_id` de avaliações e `current_diff` de votos com escape robusto;
- [x] adicionar allowlists de `qid` e dificuldade para novos registros na migration 018;
- [x] tornar a regressão parte do smoke E2E bloqueante;
- [x] alinhar `version.json`, Service Worker e cache-buster de `js/admin.js` em 14.76;
- [x] revalidar `specs/26-memoria-fsrs.spec.ts` sem retries e repetir a suíte completa após a estabilização de navegação;
- [x] revisar, abrir e integrar um único PR com frontend, teste, migration e bump 14.76 — [#762](https://github.com/orlandobrunet-sketch/base-verification/pull/762), squash `23269e3`;
- [x] aplicar `018_public_feedback_input_constraints.sql` no Supabase com autorização do proprietário — versão `20260822013131`, com as três constraints provadas contra o banco real;
- [x] confirmar no painel admin de produção que os registros aparecem como texto — **feito pelo proprietário em 01/09/2026**, no menu de admin → `📊 Analytics`. As 12 avaliações exibidas batem exatamente com as 12 linhas medidas em `question_ratings`; todos os identificadores são hexadecimais de 8 caracteres, o formato que a migration 018 passou a exigir; todo texto aparece como texto. "Nenhuma divergência relevante" na reclassificação bate com os 10 votos existentes, nenhum atingindo o mínimo de 5 por questão;
- [ ] confirmar a CSP no host que efetivamente serve `nefroquest.com` — **auditado em 22/08/2026: não existe CSP alguma**, nem header nem `<meta>`, em `/` nem em `/jogar/`. E não é um item pequeno: o GitHub Pages não define header de resposta, e a via `<meta>` esbarra em **161 handlers inline** (`onclick=` e similares; 140 só em `jogar/index.html`) e **12 blocos `<script>` inline**. Sem `unsafe-inline` o app quebra inteiro; com `unsafe-inline` a CSP deixa de proteger contra XSS, que é o motivo de existir. `<meta>` também ignora `frame-ancestors`, `report-uri` e `sandbox`. Uma CSP com valor real fica atrás de um refactor do modelo de eventos — etapa própria, com risco de regressão em toda a UI, e prioridade menor que NQ-00B enquanto o vetor real está fechado em duas camadas.

**NQ-00A encerrado em 01/09/2026.** Três das quatro fronteiras têm evidência datada: render (spec 35, vermelho/verde por vetor), banco (migration 018 provada com insert real recusado) e olho humano (painel conferido pelo proprietário). A quarta — CSP no host — está medida e reclassificada abaixo: não é um item pequeno e não bloqueia mais nada.

#### NQ-00B — Gate médico-editorial cumulativo

**Estado:** implementado e em vigor desde 22/08/2026 ([#764](https://github.com/orlandobrunet-sketch/base-verification/pull/764)).

- [x] o validador exige veredito, Evidência, Pendência e Publicação por item;
- [x] publicação bloqueada, pendência decisiva e combinações inválidas falham na CI — os cinco arquivos de teste do validador NUNCA haviam rodado na CI; agora rodam no job Quality Gates, que bloqueia merge;
- [x] o gate técnico não afirma aprovação clínica por conta própria, e há teste garantindo que nenhum caminho devolve LIBERADA sem veredito de aprovação declarado.

A Regra 7 foi percorrida por inteiro: das 63 combinações dos três eixos, exatamente quatro produzem LIBERADA. Verificação vermelho/verde desligando uma regra do Handbook por vez.

Os 132 manifests históricos não declaram os eixos e não são revalidados — o portão vale para o lote que o PR altera. **O próximo PR de lote editorial falha até declarar os quatro campos.** Formato documentado em `docs/editorial/review-batches/README.md`.

Decisão de recorte a confirmar: os eixos são exigidos nas ações `rebuild`, `refs_only`, `add` e `reviewed_unchanged`, e não em `technical_only` nem `retire`. Fica num único `Set` no topo de `manifest.mjs`.

### NQ-01 — Isolamento de conta, sincronização e atualização atômica

**Status:** `PUBLICADO` na v14.85 — os três eixos publicados e verificados.
**Resultado:** uma conta nunca herda dados de outra, dois dispositivos não apagam o melhor histórico e uma release nunca mistura HTML novo com JS/CSS antigo.

Escopo:

- [x] inventariar toda chave local como global, por dispositivo ou por conta — 32 chaves medidas, nenhuma dinâmica, nenhuma em sessionStorage;
- [x] limpar no logout competências, erros, conhecimento, favoritos, histórico, votos e avaliações locais — doze chaves ficavam para trás, incluindo uma pontuação pendente que seria publicada no ranking pela conta seguinte ([#766](https://github.com/orlandobrunet-sketch/base-verification/pull/766));
- [x] versionar o payload da Central e definir merge determinístico por resposta/evento — fusão monotônica, comutativa e idempotente; máximo nos contadores e união exata por evento no `questionHistory`, que é a única parte do payload com identidade ([#769](https://github.com/orlandobrunet-sketch/base-verification/pull/769));
- [x] testar duas contas e dois dispositivos com estados concorrentes — specs 37 e 39, ambos no smoke bloqueante;
- [x] tornar a transição do Service Worker version-aware/atômica — a chave canônica descartava a query, e o cache-first respondia à release nova com o conteúdo velho. Agora, quando a versão pedida no HTML não bate com a que o Service Worker conhece, ele vai à rede ([#776](https://github.com/orlandobrunet-sketch/base-verification/pull/776));
- [x] adicionar teste real de upgrade vN → vN+1, online e offline — o spec 43 publica uma release no meio da execução: reescreve o asset, o cache-buster e o nome do cache, e recarrega.

Registrado porque custou tempo: o helper `injectGameState` espera apenas `domcontentloaded`, que dispara **antes** de as folhas de estilo terminarem. Medir estilo ali devolve o padrão do navegador para tudo e produz um diagnóstico falso de app inteiro quebrado. Cenários que medem aparência precisam esperar `load` e `document.fonts.ready`.

E o app **não** funciona offline na primeira visita — nessa carga o Service Worker ainda não controla a página, então aquele HTML não entra no cache. Não é defeito; é o ciclo de vida do Service Worker.

**Precache atômico foi considerado e rejeitado.** Existe um rascunho de teste nunca versionado (`tests/specs/43-service-worker-upgrade-atomico.spec.ts`, na árvore de trabalho de quem o escreveu) que exige um contrato diferente: se um único asset falhar durante a instalação da release nova, o Service Worker deveria permanecer inteiramente na anterior, sem sequer criar o cache da nova. Ele reprova contra o `sw.js` atual — e reprova **por escolha de projeto, não por defeito**. O `sw.js` chama `skipWaiting()` imediatamente e faz o precache com `Promise.allSettled`, ignorando falhas individuais de propósito: bloquear a ativação no precache deixaria o usuário preso à versão velha por causa de um asset secundário. A garantia de não misturar versões vem de outro lugar — o fetch version-aware do [#776](https://github.com/orlandobrunet-sketch/base-verification/pull/776), coberto pelo spec `43-upgrade-atomico`. Registrado para que o rascunho não seja reinterpretado como cobertura perdida nem retomado como conserto.

### NQ-02 — Integridade pedagógica e gate crítico de regressão

**Status:** `PARCIAL` — cinco dos nove itens publicados; os quatro restantes saem do bloco "Agora".
**Resultado:** a Central não prescreve uma fraqueza não medida, não promete evolução impossível e os contratos críticos impedem merge quando quebram.

Escopo:

- [x] representar separadamente portão de acertos e XP na evolução do nível — a barra enchia a 100% e o nível não subia, em silêncio; agora nomeia o que falta ([#781](https://github.com/orlandobrunet-sketch/base-verification/pull/781), 14.87);
- [x] testar fim de jornada → nova jornada sem dupla contagem — encerrar a mesma jornada duas vezes somava duas partidas no contador vitalício E enviava a pontuação duas vezes ao ranking ([#780](https://github.com/orlandobrunet-sketch/base-verification/pull/780), 14.86);
- [x] filtrar conquistas removidas também no popup legado — o contador somava o array salvo inteiro e podia exibir mais conquistas do que existem ([#780](https://github.com/orlandobrunet-sketch/base-verification/pull/780));
- [x] tornar bloqueantes os specs críticos 21, 22, 28, 30, 31, 33 e 34 — resolvido de forma mais forte que o pedido: a suíte COMPLETA passou a reprovar merge, o que inclui todos eles ([#777](https://github.com/orlandobrunet-sketch/base-verification/pull/777));
- [x] classificar explicitamente qualquer flake restante, sem `|| echo` — o `|| echo` foi removido no #777, e o `continue-on-error: true` do job, que sobreviveu à primeira tentativa, no #780. Enquanto ele existia, "a suíte bloqueia merge" era falso.
- [ ] corrigir substring/negação do classificador — **movido para NQ-10**, ver abaixo;
- [ ] iniciar a migração para `competency_ids` curados por questão — **movido para NQ-10**;
- [x] implementar foco inicial, contenção e restauração na escolha de classe — defeito reproduzido na auditoria e corrigido no #785, 14.95;
- [ ] corrigir o flake do Enter reflexo e sua janela no runtime — sem ocorrência recente nas últimas seis suítes completas.

### NQ-06A — Página de Estudo e Revisão

**Status:** `PUBLICADO` — entrega inicial na Central (#781/#782). A expansão para página autônoma permanece em descoberta e exige novo recorte.
**Resultado:** o app responde "o que eu estudo agora?" com uma próxima ação clara, iniciável em um clique.

**Contexto histórico da priorização em 01/09/2026 — não descreve o estado atual.**

Medição das 22 entregas de #759 a #781, classificadas pelo que um usuário
perceberia: **14 invisíveis**, e das 8 visíveis quase todas eram conserto de
coisa quebrada — cabeçalho, tipografia, feitiço do chefe fora de hora, cores do
dock. **Capacidade nova nesse período inteiro: nenhuma.**

Isso não foi acidente. O bloco "Agora" era inteiramente correção e
infraestrutura, e o primeiro item que criava valor para quem usa estava atrás
de NQ-03 e NQ-04. O documento garantia mais semanas sem nada visível.

A razão de fazer infraestrutura antes é não quebrar coisa ao andar rápido — e
essa base **já existe**: a suíte completa reprova merge, os contadores pararam
de mentir, a release não mistura versões, o dado público não executa código.
Esse era o pré-requisito real, e está satisfeito. Continuar polindo tem retorno
decrescente contra o custo de o proprietário não ver progresso.

Escopo:

- estado vazio honesto: sem histórico, dizer o que falta para haver diagnóstico — nunca inventar fraqueza;
- fila de revisão do dia vinda do FSRS, com o denominador visível;
- uma próxima ação, iniciável em um clique, com o motivo dela em uma linha;
- estados de carregando, vazio, erro e offline com caminho de volta;
- desktop e celular, teclado e toque.

**Limitação declarada, não escondida:** a competência de cada questão ainda vem
de classificação por palavra-chave (NQ-10). A página deve mostrar a fonte da
recomendação e nunca afirmar mais confiança do que o dado sustenta.

Pronto quando alguém que abre o app sem saber o que estudar sai dali estudando.

## Próximo

### NQ-10 — Competência curada por questão

**Status:** `PRONTO PARA INICIAR` — depende de decisão editorial do proprietário
**Resultado:** a recomendação de estudo deixa de ser palpite por palavra.

**Medido em 01/09/2026:** das **741 questões, nenhuma** tem `competency_ids`.
Todas têm apenas uma categoria ampla. A competência é decidida por **63 listas
de palavras-chave** que casam contra o enunciado, com dois erros conhecidos:
pegam pedaço de palavra dentro de outra, e não entendem negação — uma questão
que diz "não é hipocalemia" é classificada como hipocalemia.

Isso importa porque é essa classificação que alimenta a recomendação de estudo.

Distinção que já causou confusão e fica registrada: a revisão editorial das
QUESTÕES (lotes FARM — evidência, veredito, referências) está feita e é outra
coisa. Este item é anexar a cada questão **quais competências ela avalia**.

Escopo:

- corrigir substring e negação no classificador atual, como ganho imediato;
- definir o vocabulário de competências e sua versão;
- migrar por lote, sob a skill `revisar-nefroquest` e autorização do proprietário;
- expor no produto a fonte e a confiança de cada recomendação.

### NQ-03 — Confiança de produção da release corrigida

**Status:** `PARCIAL` — versão, host e Service Worker cobertos pelo smoke automatizado do [#778](https://github.com/orlandobrunet-sketch/base-verification/pull/778); o resto pendente
**Resultado:** saber, com evidência datada, se a experiência entregue no repositório é a experiência recebida pelo usuário.

Escopo:

- versão, host, headers e Service Worker em produção;
- Portal → Átrio → Classe → Dificuldade → Questão → Feedback → Central → Retomada;
- visitante, conta autenticada, save novo, save legado e estado vazio;
- desktop/mobile, teclado, toque, foco, zoom, leitor de tela e movimento reduzido;
- Oráculo, diagnóstico, contato, reporte, sugestão de artigo, quota de IA e offline;
- retry/erro/atraso de `refs.js` e `articles.js` em todos os consumidores;
- Sentry, GA4 e rollback conhecido.

Pronto quando houver smoke datado, nenhum P0/P1 aberto e observabilidade da release correta.

### NQ-04 — Encerrar a vertical Lúmen atual

**Status:** `PRONTO PARA INICIAR` após NQ-03
**Resultado:** consolidar o que já foi publicado antes de abrir outra grande frente visual.

Escopo:

- classificar cada superfície como `Lúmen`, `legado aceitável` ou `a migrar`;
- revisar a continuidade visual e funcional do fluxo principal completo;
- validar a Central em estados rico, vazio, legado e corrompido;
- resolver apenas inconsistências comprovadas de hierarquia, densidade, tipografia, cor semântica e retorno de navegação;
- registrar baseline em 1366×768, 1440×900, 390×844 e 320×568.

O pedido explícito de 10/09 acrescenta os recortes de refinamento NQ-04A–D, definidos no checkpoint e no [plano de prioridades](design/NQ_REFINEMENT_PRIORITY_2026-09-10.md). A preparação desses recortes pode avançar enquanto se fecha NQ-03; cada publicação mantém os gates aplicáveis. O sistema vigente é o [`Sistema Visual Lúmen Vivo`](design/NQ_LUMEN_VISUAL_SYSTEM_V1.md); preservar a riqueza das artes e as cores semânticas dos artigos faz parte deste pedido.

### NQ-04E — Artes dos personagens no estilo cinematográfico

**Status:** `EM DESCOBERTA` — fila posterior; não iniciar enquanto o refinamento atual estiver em curso.

**Pedido do proprietário em 02/10/2026:** revisar as demais imagens dos personagens para alcançar o estilo aprovado do Arqui-Nefromante e do golpe final. Primeiro concluir os popups, telas e ajustes de usabilidade já em andamento; esta frente não muda a prioridade atual.

Referências aprovadas: [entrada do Arqui-Nefromante](../assets/arqui-nefromante-chegada.webp), [home com cajado renal](../landing/assets/nefromancer-cajado-renal.jpg) e [golpe final](../assets/golpe-final-cinematico.webp). Direção: fantasia medieval cinematográfica, materiais e iluminação mais naturais, personagem legível, fundo menos carregado e símbolos renais com sentido.

Escopo futuro:

- inventariar as artes das três classes e de seus níveis antes de definir substituições;
- preservar a identidade de cada classe e a leitura da evolução entre níveis;
- avaliar enquadramento no avatar, seleção de classe, equipamentos e telas internas, incluindo celular;
- apresentar um pequeno piloto por classe para aprovação antes de ampliar a produção de imagens;
- otimizar os arquivos e validar nitidez, contraste e continuidade com as artes já aprovadas.

**Ordem obrigatória:** concluir o recorte atual de refinamento → avaliar o piloto das artes → aprovar e implementar por lote. Este registro é planejamento; não autoriza gerar ou substituir as demais imagens agora.

### NQ-05 — Receita e funil verdadeiros

**Status:** `BLOQUEADO`
**Resultado:** provar que uma intenção de compra se converte em premium de forma idempotente, observável e atribuível.

Escopo:

- mensal e vitalício;
- preference → checkout → webhook → perfil premium;
- repetição de webhook e recuperação após retorno/cancelamento;
- comportamento web e TWA;
- funil `paywall_shown → plan_selected → checkout_started → payment_confirmed`;
- `payment_confirmed` derivado de verdade do backend, não de simulação no cliente.

Bloqueio: **decisão do proprietário em 01/09/2026 — pagamento é a última coisa a ser feita.** Sai da fila ativa e não bloqueia nenhum outro item. Volta quando o proprietário decidir, e aí precisará também do ambiente de teste do Mercado Pago.

### Fila seguinte

| ID | Resultado | Status | Dependências | Critério essencial |
|---|---|---|---|---|
| NQ-06 | **Páginas internas Lúmen** — expansão de Estudo/Revisão (entrega inicial publicada) → Oráculo → Forja/Inventário → Simulado → Conta/Paywall | `PRONTO PARA INICIAR` após NQ-04 | Inventário e aprovação da vertical atual | Uma superfície por entrega, com todos os estados e caminho de volta completos |
| NQ-07 | **Plano semanal de aprendizagem** — prescrição determinística, explicável e iniciável em um clique | `EM DESCOBERTA` | FSRS, competências confiáveis, tempo disponível e rotas de estudo | IA pode explicar o plano; não pode inventar prioridade, progresso ou disponibilidade |
| NQ-08 | **Proveniência editorial no produto** — histórico de alteração, evidência, veredito, autoria e publicação | `EM DESCOBERTA` | NQ-00 e decisão Git/CI versus banco/admin | Complementar os documentos canônicos sem duplicar ou enfraquecer o gate editorial |
| NQ-09 | **Distribuição Android PT-BR** | `BLOQUEADO` | NQ-03, NQ-05, conta Play, APK e SHA-256 | Pagamento, privacidade, suporte, assets e `assetlinks.json` verificados antes da submissão |
| NQ-11 | **Ampliar o acervo para 100+ diretrizes e manuais de nefrologia** | `CONCLUÍDO` | [18.79 publicada](https://github.com/orlandobrunet-sketch/base-verification/pull/1149) com 103 destinos principais distintos. Conferidas 99 buscas em produção (11 consultas × 3 larguras × 3 navegadores). Na [revisão da 18.80](editorial/reviews/DIRETRIZES-2027-01-02-1880.md), 86 das 103 obras tinham vínculo direto com a múltipla escolha. A [revisão das 17 restantes](editorial/reviews/DIRETRIZES-2027-01-02-1882.md) propõe 87 vínculos distintos na múltipla escolha e 92 considerando também o Julgamento Rápido. As demais permanecem para consulta. | Alcançar pelo menos 100 obras distintas, com entidade responsável, ano e link oficial verificados. Excluir duplicatas, minutas, reimpressões e erratas da contagem. Conferir o total da Home com o índice a cada publicação. |

### Ordem das páginas internas

1. **Estudo e revisão:** maior ligação direta entre diagnóstico, FSRS e próxima ação.
2. **Oráculo:** contexto clínico e estados de IA, limite, erro e indisponibilidade.
3. **Forja, inventário e progressão:** transformar domínio real em desejo de evolução do personagem. *15.20:* a Forja virou página (ouro, motivo de cada bloqueio, comparação e resultado no fluxo, seis espaços de equipamento; spec 69). Baús de equipamento e minigame ainda usam o popup de comparação.
4. **Simulado:** início, prova, retomada e resultado como fluxo próprio. *15.22:* virou página (spec 70). Corrigidos: teclado da prova respondia a questão escondida da jornada; `confirm()` nativo; prova com tempo esgotado fora do app sumia sem resultado; correção só por cor; falha ao baixar o banco de questões ficava guardada e impedia nova tentativa.
5. **Conta, planos e pagamento:** somente junto da validação de receita.

Mapa, Grimório, Conquistas e Ranking já vivem na Central; melhorias futuras devem partir de uso medido, não de recriação automática como páginas separadas.

## Depois

- inventário de strings e arquitetura i18n;
- tradução médica para inglês sob gate editorial e revisão bilíngue próprios;
- Google Play em inglês;
- iOS após decisão de estratégia e monetização;
- novas expansões de IA, parcerias e modos somente após evidência de retenção e operação estável.

## Decisões e bloqueios do proprietário

| Decisão/acesso | Desbloqueia | Evidência necessária |
|---|---|---|
| Ambiente de teste Mercado Pago | NQ-05 e NQ-09 | Credenciais de teste, mensal e vitalício confirmados |
| Console GA4 (Supabase e Sentry **já conectados** em 08/09) | NQ-03 | Eventos da release e horário da validação |
| Conta Google Play e APK assinado | NQ-09 | SHA-256 e checklist do Console |
| E-mail `contato@nefroquest.com` — **medido em 09/09: o domínio não tem MX**, e o endereço é anunciado no rodapé e no modal de privacidade | contato, suporte de loja e canal de privacidade | MX configurado e entrega testada, ou endereço trocado/removido |
| Revisor médico bilíngue | tradução EN | glossário, lote-piloto e veredito editorial |

## Despriorizado agora

- executar a antiga sequência F0–F7 ou restaurar sua paleta “definitiva”;
- criar outra biblioteca genérica de componentes antes de duas telas provarem reutilização;
- usar cor para diferenciar navegação equivalente;
- adicionar progresso, tendência ou domínio simulados;
- premiar pressa, madrugada, maratona ou volume sem benefício pedagógico;
- gerar plano semanal com IA antes de existir versão determinística auditável;
- iOS/inglês antes de validar retenção, suporte e monetização em PT-BR;
- manter catálogo de plugins como backlog do produto;
- **proteção contra senha vazada no Supabase Auth** — avaliada em 08/09/2026 e descartada por ora: o recurso (checagem contra HaveIBeenPwned no cadastro) existe apenas nos planos pagos, e o projeto está no gratuito. O linter de segurança do Supabase **continuará acusando** este item como `WARN` a cada execução; registrado aqui para não virar retrabalho. Volta à mesa se houver upgrade de plano.

## Gates permanentes

### Definition of Ready

- problema e usuário afetado;
- resultado e métrica/baseline;
- escopo e não escopo;
- fonte de cada dado mostrado;
- dependências, bloqueios e responsável;
- estados vazio, loading, erro, legado e premium quando aplicáveis;
- plano de teste, observabilidade e rollback;
- gate médico identificado quando houver conteúdo clínico.

### Definition of Done

- critérios funcionais verificados no navegador;
- nenhum valor simulado apresentado como dado real;
- hover, teclado, toque e foco equivalentes;
- `prefers-reduced-motion` preserva todo o significado;
- nenhuma animação infinita distrativa ou movimento que cause layout shift;
- contraste, zoom, leitor de tela e alvos de toque proporcionais ao risco;
- testes de regressão e gates de CI verdes, sem esconder flake;
- segurança e privacidade verificadas;
- versão, Service Worker e cache-busters coerentes quando assets mudarem;
- smoke em produção e observabilidade confirmados;
- PR, versão, evidência e decisão do proprietário registrados.

## Marcos publicados

| Marco | Estado |
|---|---|
| Segurança, PWA, FSRS, IRT, Ritual, Simulado, Biblioteca e operações editoriais anteriores | `PUBLICADO` — detalhes no roadmap legado e no histórico Git |
| Portal, Átrio, Dificuldade e Câmara de Conduta Lúmen | `PUBLICADO` |
| Central de Inteligência e Seleção de Classe — v14.50–v14.75 | `PUBLICADO` — auditado em 21/08/2026 |
| Automação de release/cache, desempenho, acessibilidade do boss e correção de estado de combate | `PUBLICADO` — PRs #747–#761 |

## Referências canônicas

- Direção visual: [`design/NQ_LUMEN_VISUAL_SYSTEM_V1.md`](design/NQ_LUMEN_VISUAL_SYSTEM_V1.md)
- Sequência detalhada do redesign: [`design/NQ_INTERNAL_REDESIGN_ROADMAP_V1.md`](design/NQ_INTERNAL_REDESIGN_ROADMAP_V1.md)
- Qualidade: [`QA_CHECKLIST.md`](QA_CHECKLIST.md)
- Regras de decisão: [`DECISION_RULES.md`](DECISION_RULES.md)
- Modelo de conhecimento: [`editorial/NQ_KNOWLEDGE_MODEL_v1.md`](editorial/NQ_KNOWLEDGE_MODEL_v1.md)
- Handbook editorial: [`editorial/NQ_EDITORIAL_HANDBOOK_v1.md`](editorial/NQ_EDITORIAL_HANDBOOK_v1.md)
- Especificidades de nefrologia: [`editorial/annex-c-nefrologia.md`](editorial/annex-c-nefrologia.md)
- Planos técnicos históricos: [`../plans/README.md`](../plans/README.md)
