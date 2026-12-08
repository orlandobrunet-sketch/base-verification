# Conferência das 35 superfícies: 17.54 a 17.75

Atualiza a [conferência da 17.53](NQ_35_SUPERFICIES_CONFERENCIA_1753.md) com o que mudou da 17.54 à 17.75. Superfícies sem mudança mantêm a linha anterior. Só se reabriu defeito que reproduziu na base nova, com teste que falhava antes da correção.

Base no início desta rodada: 17.69 (`82b12caf`). As versões 17.70 a 17.75 entraram uma por vez (PRs 1018, 1024, 1026, 1027, 1028 e 1029), cada uma conferida no domínio antes da seguinte. A 17.75 está publicada desde 08/12/2026.

## Estado por superfície

"Sem mudança" significa que nada nesta janela tocou a superfície e a evidência da 17.53 segue valendo.

| Nº | Superfície | Mudança 17.54–17.75 | Evidência nova |
|---:|---|---|---|
| 1 | Home pública | 17.75: números do site conferidos com o acervo. Múltipla escolha e Julgamento Rápido separados. | 320 calcula os números a partir de `data/*.js`; 182 |
| 2 | Portal | 17.66: troca de conta depois de sessão encerrada fora do "Sair". | PR 1012 |
| 3 | Átrio | 17.70: vitrine de modos, título das rotas numa linha, "Jornada ativa" alinhado. | 316, 18 |
| 4 | Seleção de personagem | Sem mudança | — |
| 5 | Dificuldade | Sem mudança | — |
| 6 | Jornada e perguntas | 17.65: "Voltar aos modos de jogo" retoma a mesma questão. | PR 1011 |
| 7 | Fase final e chefe | Sem mudança. A leitura do raio do chefe está entre as [decisões do dono](NQ_DECISOES_ABERTURAS_17.69.md). | — |
| 8 | Vitória e derrota | Sem mudança. A ordem queda → arte final → resultado está entre as decisões do dono. | — |
| 9 | Painel e Visão Geral | 17.72: estudo pausado na última correção mostra "Ver o resultado do estudo", não "1 questão restante". | 317 |
| 10 | Competências | Sem mudança. O vínculo curado segue na fila separada. | — |
| 11 | Mapa clínico | Sem mudança | — |
| 12 | Como você erra | Sem mudança | — |
| 13 | Estudo e Revisão | 17.61: atalhos não substituem sessão salva em silêncio. 17.71: diagnóstico distingue erros por eixo. | 68, 196 |
| 14 | Questão do Estudo | 17.72: pausar na última correção guarda a sessão e reabre a mesma explicação. | 317, 66 |
| 15 | Prova | Sem mudança | — |
| 16 | Ritual de Iniciação | Sem mudança | — |
| 17 | Julgamento Rápido | Sem mudança no modo. A contagem pública agora o nomeia (17.75). | 320 |
| 18 | Câmara e catálogo | 17.62 campanha e cena da balança; 17.64 mapa até os portões e santuário; 17.65 liberação por conta; 17.68 foco no iPhone. | 311–313, 247 |
| 19 | Câmara, atos e resultado | 17.69: conclusão gravada no clique; 20/20 fora de ordem leva ao Santuário; sem botão de Preferências; Grimório com "Por trás da fórmula". | 194, 315, 291 |
| 20 | Grimório | 17.73: pergaminho herda o tema da publicação. 17.74: busca sem acento, siglas e DOI. | 318, 319, 306 |
| 21 | Forja | Sem mudança | — |
| 22 | Inventário e equipamentos | Sem mudança | — |
| 23 | Baús e evolução | 17.57–17.60: recuperação da primeira jornada entre aparelhos. | specs de sincronização da 17.60 |
| 24 | Conquistas e objetivos | Sem mudança | — |
| 25 | Classificação | Sem mudança | — |
| 26 | Oráculo | Sem mudança | — |
| 27 | Avaliação e reporte | Sem mudança | — |
| 28 | Conta e plano | 17.66: cópia da conta anterior guardada e devolvida intacta. | PR 1012 |
| 29 | Preços, checkout e pagamento | Sem mudança. Nenhuma compra ou estorno executado. | — |
| 30 | Preferências | 17.64: pausas manuais de animação saíram; vale a preferência do aparelho. 17.69: a Câmara não tem mais botão de Preferências. | 192, 240, 242 |
| 31 | Histórico, ajuda e novidades | Sem mudança | — |
| 32 | Estudo Offline | Sem mudança | — |
| 33 | Contato e privacidade | Sem mudança | — |
| 34 | Administração | Sem mudança | — |
| 35 | 404 e atualização | Sem mudança | — |

## Defeitos reabertos nesta rodada

Cada um reproduziu na base nova, ganhou teste que falhava antes e foi corrigido em PR próprio:

- Câmara: conclusão perdida ao sair durante o carregamento das fontes; 20/20 fora de ordem oferecia "Próximo caso" (17.69).
- Diagnóstico: mesmas questões e placar com erros em eixos diferentes reaproveitavam o diagnóstico (17.71).
- Estudo: pausar na última correção apagava a sessão (17.72).
- Grimório: Pergaminho DAPA-CKD sumia ao filtrar pelo tema da publicação (17.73); busca sem acento, por sigla com separador e por DOI de fonte falhava (17.74).
- Site: contagem pública defasada e sem distinguir os formatos (17.75).

Não reproduziram e ficaram só com teste novo: Ponto Fraco começando zerado pelo atalho e pelo plano (spec 196).

Contraste, quebra de texto, foco e toque: nenhum defeito novo reproduziu fora dos que foram corrigidos acima. A arte original do Grimório e o layout móvel geral não foram redesenhados.

## Motor do Safari

Bateria local da Câmara no WebKit do Playwright (motor do Safari) contra a 17.69, em dois perfis: iPhone 15 e Safari de computador. Rodou em Windows, onde o WebKit é lento; cada rodada teve limite de tempo e o que não coube ficou registrado como não executado, não como aprovado.

| Rodada | Perfil | Aprovados | Falhas | Não rodaram |
|---|---|---:|---:|---:|
| Suíte completa da Câmara (limite de 1,5 h) | iPhone | 58 | 2 | 188 |
| Mapa, trilha, foco tardio, cartas e Santuário (291, 311–315) | iPhone e computador | 41 | 0 | 19 |
| Mapa e Santuário (312, 315) | computador | contagem não registrada | 5, todas no 312 | 315 sem resultado registrado |

Classificação das falhas:

- **Fluxo completo de Theron (193):** tempo esgotado ao fechar o navegador do teste, depois dos atos. Os mesmos atos passaram para os outros seis personagens. Não reproduz defeito do jogo.
- **Pintura do hub (240):** tempo esgotado na suíte longa; isolado, passou nos dois perfis.
- **Mapa no Safari de computador (312, 5 testes):** o teste espera o foco no título logo ao entrar, mas nesse perfil a Câmara abre antes a cena de entrada, que só existe com tela larga e mouse. Conferido à mão: durante a cena o foco fica em "Pular introdução"; ao pular, vai para o título "Câmara do Equilíbrio". O comportamento do jogo está correto; o teste não cobre a cena nesse perfil. A legenda em 1100/1440 no Safari de computador, por isso, não ficou coberta por teste automático.

O foco corrigido na 17.68 para o iPhone seguiu valendo em todas as rodadas do perfil iPhone. Nada disso substitui aparelho físico.

## O que continua dependendo de aparelho físico

Nenhum item abaixo foi marcado como validado. Emulação não fecha item físico.

- Mapa e legenda da Câmara, toque, rolagem e laudo, volta aos modos, conclusão e reentrada, Santuário.
- Jornada A→B→A com conta descartável, sem mistura de progresso.
- Modo Offline com perfil descartável: responder, perder a rede, recarregar e retomar sem crédito duplo.
- Registro exigido por teste: aparelho, navegador, versão e passos.

Bloqueio registrado em 06/12/2026: não há aparelho físico disponível nesta sessão. Nenhum progresso real do dono foi usado ou apagado.
