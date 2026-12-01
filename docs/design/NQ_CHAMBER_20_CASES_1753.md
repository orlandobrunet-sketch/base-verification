# Conferência dos 20 casos da Câmara

Base de produção conferida em 1º de dezembro de 2026. A 17.53 foi publicada no merge `04e1e78c3bf30908110bdb25880f455ebef6c3cd`. A matriz local exerce essa base com o ajuste de foco no encerramento e registra a cobertura complementar à spec 193.

## Foco no encerramento

Aos 390 × 844 px, Aldric chegava ao resultado com o título em foco e completamente fora da área visível. A medição no navegador foi zero de interseção com a janela. A tela calculava a posição do título antes de montar a apresentação que recolhe **História e exames** em telas pequenas. O foco e a rolagem são aplicados após essa montagem, antes do eventual direcionamento para Fontes.

A spec 242 conserva a reprovação anterior de visibilidade e passa com a correção em Chromium de computador e Pixel 7 emulado. Ela também confere a gravação da conclusão e a abertura do próximo caso sem pular uma etapa após clique duplicado. O limite de 20 segundos e o restante das asserções da suíte foram mantidos. Os 51 testes de lógica da Câmara e configuração de movimento passaram.

## Como a auditoria foi feita

- Entrada pela rota de visitante, Átrio, Modos de jogo e Câmara. Cada percurso isolado preenche somente o histórico local dos casos anteriores para abrir o caso selecionado pelas regras de desbloqueio existentes.
- Cada ato é respondido pelos controles de múltipla escolha, valor numérico ou conselho, conforme o caso. O ensaio usa as opções de autoria já existentes e uma semente fixa para os valores, com a mesma estratégia da suíte 193.
- A auditoria abre **História e exames** nos cinco atos e no resumo. Confere as quatro linhas de gasometria e quatro de exames complementares, rola até o fim de ambos os grupos, compara a assinatura dos oito registros com a introdução e recolhe o painel pelo mesmo controle.
- O resultado mantém o título em foco e visível, dispõe de fonte bibliográfica e grava uma única conclusão. Nos 19 primeiros casos, o botão **Próximo caso** abre a introdução esperada, com o título em foco e a ação de início disponível. O último oferece replay e retorno ao percurso concluído.
- Também são verificados o estágio da apresentação, a posição do ato, o foco na pergunta ou campo numérico, o estado de movimento, a ausência de rolagem horizontal nos pontos medidos e a ausência de erros JavaScript. As requisições foram limitadas a GET no servidor local e os WebSockets foram bloqueados.

Os perfis são Chromium a 320 × 568 px, texto a 200% e movimento reduzido, e Pixel 7 emulado a 390 × 844 px com movimento normal. A auditoria de interação usa um cenário gerado por caso. Aparelhos físicos, valores aleatórios alternativos, revisão clínica e serviços remotos continuam fora desta conferência.

## Matriz conferida

Os 40 percursos cobrem **200 atos**, 40 encerramentos e 38 avanços diretos ao próximo caso. A rodada completa teve 39 aprovações de primeira. O trace de Selene a 320 px confirmou todas as asserções até o retorno ao catálogo e registrou o timeout no fechamento do contexto de navegador. O mesmo percurso passou isoladamente em 13,9 s, com as asserções e o limite de 55 segundos da auditoria preservados.

| Caso | 320 px e texto a 200% | 390 px e toque emulado |
| --- | --- | --- |
| I — Aldric | Passou | Passou |
| II — Mara | Passou | Passou |
| III — Theron | Passou | Passou |
| IV — Vance | Passou | Passou |
| V — Kael | Passou | Passou |
| VI — Vorgath | Passou | Passou |
| VII — Selene | Passou após repetição isolada | Passou |
| VIII — Edrin | Passou | Passou |
| IX — Liora | Passou | Passou |
| X — Borius | Passou | Passou |
| XI — Isolde | Passou | Passou |
| XII — Corvin | Passou | Passou |
| XIII — Ophelia | Passou | Passou |
| XIV — Helena | Passou | Passou |
| XV — Brann | Passou | Passou |
| XVI — Nara | Passou | Passou |
| XVII — Galen | Passou | Passou |
| XVIII — Maelis | Passou | Passou |
| XIX — Ivar | Passou | Passou |
| XX — Mireth | Passou | Passou |

| Evidência preservada | SHA-256 |
| --- | --- |
| Espelho da spec de auditoria | `e64d437e3d83c0a67690fe55bfaac3c9a22bdecd27c830dd37c90e7d2c11d938` |
| Recibo da matriz 20 × 2 | `d83ae0e4bdee6455f4437809ed60be87ba86dc4eac8e54c754e666611e91a7c1` |
| Recibo da contraprova de Selene | `7dafa6c2ce1f94a323270b25ae425fd847a1f98ff9951f536d0886cf3efcb5b3` |

## Reexecutar a cobertura do repositório

Sirva a raiz do projeto em `http://localhost:5500` e execute na pasta `tests`:

```sh
npm test -- specs/193-chamber-full-flows.spec.ts specs/242-chamber-next-case.spec.ts --timeout=20000 --retries=0
```

A spec 193 percorre os cinco atos dos 20 casos nos perfis padrão. A spec 242 cobre abertura do próximo caso, restauração após falha de gravação, encerramento e visibilidade a 390 × 844 px. A matriz ampliada acrescenta a consulta de exames em todos os atos e usa os dois tamanhos e modos de movimento descritos acima.
