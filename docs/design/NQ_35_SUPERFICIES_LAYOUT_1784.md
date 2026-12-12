# Revisão de layout do NefroQuest · 17.84

Base de comparação em 11 de dezembro de 2026 — `bee474ad` (17.83). Esta revisão complementa a [conferência anterior](NQ_35_SUPERFICIES_CONFERENCIA_1775.md). O PR 1041 trata de notificações e segue independente do layout.

O ponto de partida já incluía a vitrine de modos no Átrio, mudanças de foco e de retomada, a busca do Grimório por DOI e sem acento, correções para texto ampliado e o trabalho na Câmara. A 17.84 preserva esses fluxos. O manifesto das questões acompanha a versão do aplicativo, sem edição dos itens.

## O que foi conferido

As capturas usam perfis locais e dados de teste. As larguras de referência foram 390 px e 1280 ou 1440 px. Trechos críticos também foram medidos em 320 px e com texto ampliado. O número na primeira coluna segue a lista original. Cada linha delimita a amostra observada.

| Nº | Página ou fluxo | Resultado e alcance |
|---|---|---|
| 1 | Home pública | As quatro cenas do néfron se integram ao fundo. Acompanhamos o ciclo inteiro e o retorno ao glomérulo em cerca de 29 s. Testamos seleção manual, teclado e movimento reduzido. As quatro abas formam duas duplas quando o texto exige mais largura. |
| 2 | Portal | Login mais largo em telas pequenas. Conferimos o acesso como visitante, o formulário e o foco dos campos. |
| 3 | Átrio | Cena de retorno com os três guardiões, indicadores de nível, pontos e vidas e ação de retomada. A seta de cada modo permanece à direita em 320 e 390 px. A vitrine acomoda os cinco modos em 320 px com texto a 200%. |
| 4 | Seleção de personagem | Revimos alinhamento entre arte e marcadores de evolução e a composição do seletor em retrato e paisagem. |
| 5 | Dificuldade | Ajustamos distribuição das opções e largura da descrição. Conferimos a seleção e a ação de continuar. |
| 6 | Jornada e perguntas | Ajustamos a leitura das alternativas e os indicadores. Conferimos o retorno da resposta e o acesso à próxima questão. |
| 7 | Fase final e chefe | Corrigimos a sobreposição entre letras e alternativas no celular. A medição inclui 390 px e a faixa de transição para desktop. |
| 8 | Vitória e derrota | Conferimos o resultado de vitória, as ações e a retomada. Na segunda rodada exercitamos a perda da última vida, a derrota e o retorno em perfis de teste. |
| 9 | Painel e Visão geral | Revimos as abas, a identificação do jogador e os atalhos para estudar em larguras de celular e desktop. |
| 10 | Competências | Reduzimos os espaços em volta do diagrama e da área escolhida. Conferimos o estado com dados e o de amostra insuficiente. |
| 11 | Mapa clínico | Conferimos recomendação, filtros e entrada por área, inclusive com texto ampliado. |
| 12 | Como você erra | Conferimos a distribuição e a expansão de atividade no contexto do Painel, com contagens simuladas. |
| 13 | Estudo e revisão | As três entradas usam os mesmos símbolos e cores no computador e no celular. Verificamos o estado sem revisões vencidas e as sessões vencidas ou concluídas. Estabilizamos a borda dos botões de confirmação e testamos se cancelar mantém os dados. |
| 14 | Questão do Estudo | Mantivemos a estrutura da questão. A revisão abrangeu os estilos compartilhados de resposta e a passagem para o Oráculo. |
| 15 | Prova | Reduzimos margens e intervalos na configuração. Em 390 × 844, o aviso do relógio e as ações iniciais ficam visíveis juntos. |
| 16 | Ritual de Iniciação | Conferimos a tela inicial e a hierarquia de ações nos dois tamanhos. Mantivemos a apresentação. |
| 17 | Julgamento Rápido | Conferimos a abertura nos dois tamanhos e mantivemos a composição. |
| 18 | Câmara e catálogo | Conferimos a entrada pelo mapa e a abertura de um caso nos dois tamanhos. Preservamos a arte e a navegação. |
| 19 | Câmara, atos e resultado | Em duas sessões de visitante com toque e movimento, Chromium 320 × 568 e WebKit 390 × 844, cada uma completou 20 casos, consultou exames em 100 atos e abriu 40 flashcards. Conferimos os 19 avanços e a volta do Santuário ao mapa. Em 320 px com fonte a 200%, os casos 3, 4, 6, 12 e 14 exigem ajustes na conclusão. |
| 20 | Grimório | Simplificamos as entradas bloqueadas e o espaço entre cabeçalho, busca e artigos. Conferimos as abas e a grade do Painel. |
| 21 | Forja | Conferimos oferta e resultado. A ação seguinte fica inteira no celular de 390 × 844. |
| 22 | Inventário e equipamentos | Revimos a distribuição dos itens e sua leitura nos dois tamanhos. |
| 23 | Baús e evolução | Conferimos o leitor do pergaminho e a ação de continuar, além dos marcadores de evolução. Sem alteração nas recompensas. |
| 24 | Conquistas e objetivos | Ajustamos a apresentação dos troféus no Painel. Conferimos a grade e os textos. |
| 25 | Classificação | Conferimos a entrada pelo Átrio e a aba do Painel, com rede isolada. Dados de jogadores reais ficaram fora da revisão. |
| 26 | Oráculo | O retrato e o aro de chegada usam o espaço livre antes da conversa. Conferimos a abertura a partir de uma questão, o campo de texto e a remoção do retrato. |
| 27 | Avaliação e reporte | Revimos as ações sob a correção e a tipografia do formulário de relato. Os testes de envio usam respostas simuladas. |
| 28 | Conta e plano | Unificamos fontes e controles. A dica de apelido agora fica fora do campo e continua visível ao digitar. |
| 29 | Preços, checkout e pagamento | Revimos a comparação de planos e o aviso de acesso Premium. Corrigimos o estouro do preço e do selo de atualização em 320 px com texto a 200%. Sem compra, estorno ou mudança no checkout. |
| 30 | Preferências | Conferimos o menu e a entrada do modo de leitura. O néfron respeita a preferência de movimento do sistema. |
| 31 | Histórico, ajuda e novidades | Conferimos o histórico de novidades e os textos de apoio no Painel. Não exercitamos todos os caminhos de ajuda. |
| 32 | Estudo offline | Unificamos o cabeçalho, as alternativas e o retorno visual das respostas. Atualizamos a verificação de integridade do pacote. |
| 33 | Contato e privacidade | Aproximamos cabeçalhos, campos e navegação da identidade da Home. Testes de contato incluem 320 e 390 px com texto a 200%. |
| 34 | Administração | Conferimos a lista de acesso em erro, a opção de repetir e o fechamento com conta simulada. Nenhuma campanha foi enviada. |
| 35 | 404 e atualização | Conferimos a página 404 e seus caminhos de saída. Atualizamos a apresentação da limpeza de cache sem alterar sua lógica. |

## Como reproduzir

1. Sirva a raiz por HTTP. Na Home, espere um ciclo e experimente as abas, as setas e a navegação por teclado. Repita com movimento reduzido.
2. Entre como visitante em `/jogar/`. Compare Átrio, Modos, Estudo e Prova em 390 × 844 e 1280 × 844. Em uma jornada de teste, abra o Painel e retorne à questão.
3. Confira as suítes Playwright 01, 146 e 198 para a Home, as setas de Modos e as letras das alternativas. As suítes 316 e 325 cobrem a vitrine e os preços com texto ampliado. Use `node scripts/bump-release.mjs --check` para conferir as versões dos arquivos e a integridade do pacote offline.

## Antes do lançamento

Os testes de navegador com dimensões móveis não substituem os aparelhos. Conferir no iPhone e no Android a área segura inferior, o teclado aberto no Oráculo, o retorno do segundo plano e a atualização de uma instalação anterior. Validar a nova versão publicada e o cache só após a integração do PR.
