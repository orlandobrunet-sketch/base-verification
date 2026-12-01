# Estudo, Ponto Fraco e Aquaria na 17.53

A conferência local começou no merge `04e1e78c` da [PR999](https://github.com/orlandobrunet-sketch/base-verification/pull/999). Os arquivos do Estudo, a preparação da entrada e os três testes originais permaneceram iguais aos do merge. A rodada usou Chromium em computador e Pixel 7 emulado, servidor de loopback, um worker e zero retentativas. As rotas bloquearam serviços remotos. Ponto Fraco e Aquaria usaram um banco técnico de perguntas.

## Resultados

| Percurso | Resultado | O que foi observado |
| --- | --- | --- |
| Estudo, spec 191 | 4/4 | Clique e teclado transferiram o foco para a correção visível. Só uma resposta foi registrada. Avançar focou a próxima questão e pausar devolveu a campanha interativa. |
| Ponto Fraco, spec 239 | 12/12 | O estudo direto, o plano e o cancelamento retornaram ao Átrio e à campanha. A tela de origem ficou visível e interativa, e o progresso da jornada permaneceu igual. Os 12 anexos registraram o foco no controle de modos do Átrio ou na campanha, conforme a origem. |
| Aquaria, spec 279 | 2/2 | Os seis equipamentos iniciais conservaram nome, espaço e atributos quando as imagens falharam. A entrada e as verificações ocorreram sem erro de página. |

Os 18 casos originais passaram em 3,2 minutos. O clique do Estudo em celular foi o caso mais demorado, com 22,8 segundos, dentro do prazo original de 30 segundos.

Em uma rodada separada, seis replays dos dois itens associados aos registros antigos da 191 passaram em 135,7 segundos. Os dois perfis rodaram com janela de 320 × 740, texto ampliado a 32 px e a configuração de movimento reduzido. Cada perfil respondeu ao item `2a3a6f56` por clique e por teclado e ao item `23323f09` por teclado. A medição ocorreu depois do gesto. Nos seis casos, a correção recebeu foco e começou a menos de um pixel do topo da janela, com rolagem suficiente para acessá-la.

## Como repetir

Na raiz do projeto, inicie o servidor local com `node tests/serve-local.mjs 5500`. Em outro terminal, a partir de `tests`, execute a seleção abaixo. Use `localhost`, que o teste 191 aceita no filtro de rede.

```powershell
$env:BASE_URL = 'http://localhost:5500'
node node_modules/playwright/cli.js test specs/191-navegacao-modos.spec.ts specs/239-weak-point-return.spec.ts specs/279-starter-image-fallback.spec.ts --project=chromium --project=mobile --grep 'estudo transfere foco à correção|Ponto Fraco (direto|plano|cancelar) retorna|equipamento inicial de aquaria' --workers=1 --retries=0 --reporter=list
```

Para o replay focal, limite a fila da sessão de teste ao identificador de interesse depois de carregar o banco e antes de abrir o Estudo. Responda pelos controles reais e verifique foco, interseção com a janela e rolagem após o gesto. Na rodada registrada, o clique marcou a alternativa correta, e a tecla numérica marcou a primeira alternativa incorreta. A seleção por identificador ocorre só na memória do navegador de teste.

## Estado dos três registros

- **Ponto Fraco.** O retorno que deixava somente o fundo visível teve causa reproduzida e reparo publicado na [17.02, PR956](https://github.com/orlandobrunet-sketch/base-verification/pull/956). A verificação atual passou nos três caminhos de retorno a partir do Átrio e da campanha.
- **Correção do Estudo fora da janela.** Os dois episódios históricos da 191 seguem sem causa exclusiva demonstrada. O [fim do baralho](NQ_STUDY_SCROLL_1704.md) e o [reflow após ampliação de texto](NQ_CONTINUITY_AND_RECOVERY_1717.md) foram reproduzidos e corrigidos em seus próprios percursos. As duas rodadas desta conferência não repetiram o sintoma histórico.
- **Aquaria.** A 17.27 corrigiu uma fragilidade demonstrada do preparo de teste, em que a coleta de uma promessa podia ser relatada como mudança de contexto. A causa exclusiva do episódio antigo continua aberta. Os dois perfis atuais passaram na entrada e no tratamento da falha das seis imagens. [Registro da 17.27](NQ_PUBLICATION_1727_REPORT.md)

A conferência distingue visibilidade da correção e foco, e separa aprovações atuais dos incidentes antigos. O alcance se limita aos percursos descritos e ao navegador emulado. Aparelhos físicos, contas reais e serviços remotos ficaram fora da amostra.
