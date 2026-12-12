# NefroQuest · Conferência das 35 superfícies

12 de dezembro de 2026. A produção foi conferida na **17.87**. A **17.88** é a candidata em teste local. A última coluna indica o percurso testado em cada tela. Cada linha delimita a cobertura daquela área.

Histórico publicado — [17.84, revisão de layout](NQ_35_SUPERFICIES_LAYOUT_1784.md), [17.85, movimento e sons](https://github.com/orlandobrunet-sketch/base-verification/pull/1043), [17.86, equipamentos](https://github.com/orlandobrunet-sketch/base-verification/pull/1044) e [17.87, Câmara e finais](https://github.com/orlandobrunet-sketch/base-verification/pull/1045). O [PR 1041](https://github.com/orlandobrunet-sketch/base-verification/pull/1041) também foi integrado.

## O que mudou e o que foi testado

| Nº | Superfície | Publicado entre 17.84 e 17.87 | Conferido na candidata 17.88 |
|---:|---|---|---|
| 1 | Home pública | Quatro cenas do néfron e nomes das runas legíveis sem deslocar a faixa. | Quatro cenas, movimento, largura, troca de cache e [política candidata de scripts](NQ_OPERACAO_1788.md). |
| 2 | Portal | Formulário móvel, foco e entrada como visitante. | Cadastro com e sem sessão, reenvio, link vencido e respostas atrasadas, com autenticação simulada. |
| 3 | Átrio | Cena de retorno, indicadores e vitrine dos cinco modos com jornada salva. | Retomada em dois perfis, com e sem progresso na nuvem simulada. |
| 4 | Personagens | Guardiões em movimento e alinhamento dos marcadores de evolução. | Início de jornada com Nephros no teste de sincronização. |
| 5 | Dificuldade | Distribuição das opções e descrição do modo. | Seleção de Fácil no percurso do baú. |
| 6 | Jornada e perguntas | Alternativas, indicadores e retorno visual das respostas. | Cinco acertos pelo jogo geram um baú e a jornada volta ao aparelho de origem. |
| 7 | Fase final e chefe | Letras das alternativas sem sobreposição em tela estreita. | Entrada na fase do chefe após o 90º acerto e leitura da cena com texto ampliado. |
| 8 | Vitória e derrota | Celebração final e resumo da campanha com pontos, selos e ações. | Vitória após o último baú, com artigo, manutenção ou troca de equipamento. Derrota aos 19 e 99 acertos em 320 × 568, revisão do erro e retorno. Vitória em 740 × 360 com rolagem iniciada sobre a arte. |
| 9 | Painel e Visão geral | Identificação, abas e atalhos para estudar. | Alternância de abas e detalhes de atividade, inclusive com texto ampliado. |
| 10 | Competências | Diagrama mais compacto, com e sem amostra suficiente. | Seleção da área, estabilidade dos dados e transição com movimento reduzido. |
| 11 | Mapa clínico | Filtros e entrada por área com texto ampliado. | Seleção de área, limite da sessão, filtros e controles em 320 px. |
| 12 | Como você erra | Expansão da atividade no Painel com dados simulados. | Histórico com contagens iguais, valores inválidos e contribuições pequenas. |
| 13 | Estudo e revisão | Entradas consistentes e confirmação de descarte. | Sessão preservada ao recarregar e retorno à campanha após pausa. |
| 14 | Questão do Estudo | Correção, passagem ao Oráculo e retorno ao botão de origem. | Foco, teclado, texto ampliado e falha de gravação. Resultados abaixo. |
| 15 | Prova | Relógio e ações de início juntos em 390 × 844. | Voltar durante carregamento com falha e abrir outra prova sem interferência da anterior. |
| 16 | Ritual de Iniciação | Abertura e hierarquia dos controles no celular e no computador. | O botão de avanço mantém a área de toque estável em 390 e 1280 px. |
| 17 | Julgamento Rápido | Abertura conferida nos dois tamanhos. | Tempo esgotado, acerto, erro e saída encerram a animação e o relógio no momento correto. |
| 18 | Câmara e catálogo | Jornada até a Câmara, com 20 destinos e portão final. | Redimensionamento no WebKit, saída do filme, foco ao voltar, progresso e acesso por perfil. |
| 19 | Câmara, atos e resultado | Uma hipótese por vez, mecanismo na revisão, flashcards e conquista final. | Cinco atos, conclusão e retorno ao mapa nos 20 casos em computador e celular simulado. Medição do Conselho no primeiro caso com CPU limitada. |
| 20 | Grimório | Entradas bloqueadas e menos espaço entre cabeçalho, busca e artigos. | Busca por sigla, acentos e DOI. Sugestão de artigo preserva o texto ao editar durante o envio e permite nova tentativa após o prazo. |
| 21 | Forja | Nova apresentação do resultado e comparação de peças. | Retomar uma decisão paga não cobra de novo nem libera a questão antes da escolha. |
| 22 | Inventário e equipamentos | Detalhes da peça e distinção entre venda e equipamento. | O equipamento salvo coincidiu na volta entre aparelhos simulados. |
| 23 | Baús e evolução | Abertura animada, som e resultado do prêmio. | Baú pendente após troca de conta e resgate offline sincronizado uma vez. |
| 24 | Conquistas e objetivos | Troféus do Painel e destaque da conquista na vitória. | Barra de progresso parcial, meta atingida, conquista registrada e vitrine completa. |
| 25 | Classificação | Apresentação de nomes, posições e métricas no Átrio e no Painel. | Troca de modo, erro de carregamento e respostas atrasadas ao fechar e reabrir. |
| 26 | Oráculo | Abertura, retorno do foco e ajuste à área visível com teclado. | Espera, limite e falha de resposta com serviço de teste. |
| 27 | Avaliação e relato | Ações da correção e formulário com envio simulado. | Relato de erro, espera e recuperação sem envio externo. |
| 28 | Conta e plano | Controles unificados e dica de apelido fora do campo. | Saída e troca de conta limpam o estudo offline do usuário anterior, inclusive a tela de correção aberta em outra aba. |
| 29 | Preços e pagamento | Planos e preços em 320 px com texto a 200%. | 36 testes de retorno em navegador, com respostas simuladas. Sem transações no provedor. |
| 30 | Preferências | Modo de leitura, movimento reduzido e sons. | Preferências preservadas ao sair como visitante. |
| 31 | Histórico, ajuda e novidades | Histórico de novidades e textos de apoio do Painel. | O índice de novidades devolve o foco sem substituir o histórico. Privacidade e navegação interna também foram conferidas. |
| 32 | Estudo offline | Cabeçalho, alternativas e retorno visual das respostas. | Resposta, recarga sem rede e reconexão mantêm uma única tentativa. |
| 33 | Contato e privacidade | Cabeçalhos, navegação e campos com texto ampliado. | Contato preserva novo rascunho, libera o botão em 30 s sem confirmação e não reenvia sozinho. |
| 34 | Administração | Falha, repetição e fechamento da lista de acesso com conta simulada. | Foram testados erros de consulta, respostas atrasadas e troca de conta com pedidos administrativos pendentes. O PR 1041 alinha autorização e cabeçalhos dos avisos. Esta conferência não enviou campanhas. |
| 35 | 404 e atualização | Saídas da página de erro e atualização do cache da 17.86 para a 17.87. | Atualização local da 17.87 para a 17.88 em dois perfis. Só o cache novo ficou ativo. Conferidos 30 arquivos por perfil e abertura offline. |

## Evidências e limites

- **Produção 17.87.** Como visitante em 1600 × 795, 390 × 844 e 320 × 568, os 20 marcadores e o portão couberam na primeira tela. Voltar do caso I devolveu o foco ao marcador 01. Houve toque simulado nas duas larguras menores. Em dois perfis isolados, a atualização dispensou limpeza manual e deixou ativo somente o cache novo. Foram conferidos 27 arquivos em cache por perfil.
- **Portal e mapa.** Passaram 90 testes nas suítes 17, 224, 229 e 279, incluindo os ícones de equipamento sem imagem. A 224 requer o servidor em `localhost`. A suíte 234 passou nos seis testes com o SDK local real e rede simulada. Na suíte 312, 39 testes passaram em WebKit e Chromium e três cenários de computador não se aplicavam ao perfil móvel. Pular o filme em 1100 e 1440 px preservou legenda, mapa e progresso.
- **Operação.** Em dois perfis, 74 aprovações nas suítes 58, 61, 82, 105, 289 e 302. Dez repetições não se aplicavam a um dos perfis. Os quatro testes da política candidata e telemetria local passaram com os serviços externos simulados. Veja [o roteiro de homologação](NQ_OPERACAO_1788.md).
- **Conferência adicional.** Em 19 suítes de navegador houve 210 aprovações na primeira execução de 240 cenários. Os outros 30 dependiam de fontes bloqueadas no ambiente isolado. Na rodada com as fontes reais em cache, as suítes 263, 265 e 275 passaram em 36/36, incluindo os 30 anteriores. A conferência inclui a suíte 332 já contada em Operação. Os totais de rodadas não devem ser somados.
- **Sincronização.** Antes da correção, dois testes mostraram que a resposta offline de A ficava disponível após sair ou mudar para B. Depois, 16/16 passaram nas suítes 37, 43, 309 e 995. A troca A → B → A preservou o baú pendente. Nos dois sentidos entre computador e celular simulado, o resgate sem rede voltou ao primeiro aparelho sem repetir o prêmio. O teste usou uma nuvem em memória.
- **Estudo.** Em Chromium, um processo por vez, sem retentativas, 24/24 passaram em duas rodadas das suítes 191, 236, 249 e 268. Houve clique, tecla numérica, resposta antes do primeiro quadro, falha de gravação por Enter e ampliação após a resposta. Em oito respostas adicionais a 320 × 740 com fonte de 32 px, manter Enter preservou a correção visível. Tab até “Próxima Questão” e Enter avançaram uma vez. O episódio histórico de foco fora da tela não se repetiu. A causa continua indeterminada.
- **Conselho.** No caso I com movimento normal e CPU do Chromium quatro vezes mais lenta, as 40 ações mantiveram o foco e a largura da página, sem erros de execução. Em 390 × 844 e 1159 × 684, respectivamente, as medianas das dez decisões foram 55,4 e 64,0 ms e as das nove revisões, 57,7 e 69,7 ms. “Conferir Conselho” levou 201,6 e 277,1 ms, uma amostra por perfil. O intervalo medido vai do clique ao segundo quadro de animação. A confirmação merece nova medição em aparelhos reais.

- **Câmara.** A suíte 193 ocultava o Portal sem estabelecer a sessão. Em cinco execuções a resposta inicial de autenticação o reabriu sobre o botão de iniciar. Ao usar a rota de visitante pelo Átrio e Modos de jogo, os 40 percursos passaram sem retentativa. Os casos são independentes e recebem apenas a lista dos anteriores como concluída. O teste confere o progresso após os atos. A suíte 315 verificou a recompensa com 19 e 20 casos distintos, em ordem ou fora dela. Os dez testes de inscrição em lembretes da suíte 326 também passaram, sem entrega externa.
- **Retorno de e-mail.** Foram 12 verificações adicionais a partir da raiz do site local. Em Chromium e WebKit, larguras de computador e celular, o SDK processou retornos simulados de confirmação, recuperação com troca de senha e link vencido. O serviço de envio não participou do teste.
- **Finais e conta.** Passaram dez testes de derrota da suíte 181 e mais seis cenários de toque simulado em movimento normal e reduzido. As quatro ações da derrota ficaram acessíveis sem rolar. Na vitória, o gesto sobre a arte moveu apenas o cartão e o toque direto abriu o formulário sem enviar pontuação. Uma falha anterior com pré-toque automatizado não se repetiu com toque direto. Na rodada final de conta e armazenamento, as suítes 37, 43, 309 e 332 passaram em 66/66, incluindo a invalidação da correção em uma segunda aba e a política de scripts já contada em Operação.

- **Privacidade.** Na tela móvel, Home podia chegar após o leitor atingir o fim e antes de terminar a rolagem nativa de End. O foco continuava no leitor. Em 30 sequências rápidas, a falha ocorreu 15 vezes antes do ajuste e nenhuma depois. As teclas simples agora atuam imediatamente quando o próprio leitor está focado. Atalhos com modificadores e links preservam o comportamento nativo. Os 18 testes de suporte e privacidade passaram.
- **Medição adicional do Conselho.** Com o mesmo limite de CPU, em dez repetições por perfil, a mediana da confirmação foi de 175,7 ms em 390 × 844 e 236,6 ms em 1159 × 684. O foco e a largura permaneceram corretos nas 20. Na rodada de nove suítes de Câmara e lembretes passaram 118 testes, com 22 dispensas de cenários específicos do computador no perfil móvel.

## Próxima verificação em aparelhos reais

1. No iPhone com Safari e no Android com Chrome, abrir uma instalação anterior, voltar do segundo plano e conferir versão, área segura, teclado do Oráculo e retorno do caso ao marcador.
2. Com contas descartáveis, avançar do PC ao celular e de volta, inclusive após perder a rede. Comparar personagem, XP, vidas, ouro e baús. Repetir a troca A → B → A e preservar ambas as cópias se surgir conflito.
3. Em tela pequena, ampliar o texto, responder no Estudo e conferir a leitura da correção. No Conselho, decidir todas as hipóteses e verificar a passagem para a revisão.

Esta conferência cobre interface e persistência. Entrega de e-mail, configuração de confirmação, transações de pagamento e revisão clínica exigem validações próprias.
