# Distribuição do Playwright

O passo geral em `.github/workflows/ci.yml` recebe `NQ_GENERAL_SHARD=1/16` até `16/16`.
Atribui cada arquivo inteiro ao grupo com menor tempo acumulado, começando pelo mais demorado. Em caso de empate, usa a ordem dos caminhos e o menor número de grupo. O Playwright mantém a descoberta de testes e a ordem dentro de cada arquivo.

O filtro de arquivos só vale nesse passo. A seleção `@medical-consolidation` continua com o `--shard` nativo em outro passo obrigatório. Os dois mantêm um worker e relatórios separados. Sem a variável, o Playwright usa a configuração habitual.

## Conferir a cobertura

Com Node 22 e as dependências de `tests` instaladas, execute na raiz do repositório.

- `node --test tests/ci-shards/plan.test.cjs` valida os grupos uma vez em Quality Gates.
- `node tests/ci-shards/verify.cjs` compara os IDs por projeto da lista completa com os das 16 seleções gerais e das 16 médicas. Falha se houver omissão, duplicação ou seleção vazia. Usa apenas `--list`, sem iniciar navegadores. São 33 coletas, por isso a auditoria é local.

## Revisar os pesos

A referência inicial é a [execução 50346001348](https://github.com/orlandobrunet-sketch/base-verification/actions/runs/50346001348).
Em `general-seconds.json`, cada caminho relativo a `tests/specs` usa `/` e recebe o tempo da etapa geral em segundos arredondados, somando Chromium e mobile. O zero indica custo geral inferior a meio segundo, inclusive arquivos exclusivamente médicos. Um caminho novo recebe 41 segundos, a mediana inicial. A tabela só estima custo.

Para revisar, compare o maior tempo e a mediana dos 16 grupos em execuções verdes sem retentativas. Nos logs do passo geral de cada grupo, conte do aviso `Running … tests` até a primeira conclusão e depois de uma conclusão até a seguinte. Atribua cada intervalo ao arquivo que acabou de rodar. Some os dois projetos e prefira a mediana de várias execuções por arquivo antes de arredondar. Repita a auditoria de cobertura ao mudar os pesos ou a seleção. As estimativas não incluem instalação, consolidação médica ou variações dos runners.

## Reverter a distribuição

No passo geral, remova a variável `NQ_GENERAL_SHARD` e recoloque `--shard=${{ matrix.shard }}/16` no comando com `--grep-invert`. Mantenha o passo médico independente.
