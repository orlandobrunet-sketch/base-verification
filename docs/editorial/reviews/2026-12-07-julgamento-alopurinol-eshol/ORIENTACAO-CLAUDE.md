# Orientação única para o Claude Code · Revisão NefroQuest

**Escopo desta rodada:** sete correções verificadas no Julgamento Rápido na base 17.69. Não constitui revisão de todos os 722 itens de múltipla escolha nem dos 350 V/F. Não há mudança aplicada no jogo. Este arquivo consolida o primeiro lote de alopurinol/ESHOL e cinco itens adicionais, substituindo instruções separadas. Não soma os V/F à meta de mais de mil questões de múltipla escolha.

## O que corrigir

| QID anterior | Ação proposta | Correção e fonte | Teste clínico de aceitação |
|---|---|---|---|
| `15c924e7` | Aposentar original e substituir por `b8dca2f4`, **F** | Alopurinol não é indicado só para atrasar DRC em hiperuricemia assintomática. [CKD-FIX, texto integral](https://www.nejm.org/doi/pdf/10.1056/NEJMoa1915833?articleTools=true); [KDIGO 2024 §3.14.2, texto integral](https://kdigo.org/wp-content/uploads/2024/03/KDIGO-2024-CKD-Guideline.pdf#page=117). | Não generalizar para gota. Histórico anterior fica arquivado e não é transferido. |
| `5501ebd0` | Revisão maior; manter ID e **V** | ESHOL reporta resultado por grupo alocado, não um limiar causal de convecção. [Original](https://pubmed.ncbi.nlm.nih.gov/23411788/) e [reanálise](https://pubmed.ncbi.nlm.nih.gov/26672890/), resumos primários indexados. | Mostrar HR 0,70 (IC95% 0,53–0,92) na análise original e separar a censura da reanálise; nenhum corte de 23 L como regra. |
| `fce073e7` | Revisão maior da justificativa; manter ID e **F** | Abaixo de 18 mmol/L é **exemplo**, não gatilho obrigatório; a diretriz não fixa início abaixo de 22. [KDIGO 2024, pontos de prática 3.10.1–2, PDF oficial](https://kdigo.org/wp-content/uploads/2017/02/KDIGO-2024-CKD-Guideline-Executive-Summary.pdf#page=12). | Não apresentar ponto de prática como recomendação graduada ou prometer nefroproteção. |
| `81866867` | Aposentar original e substituir por `dc27e14b`, **F** | O original mistura um alvo fixo com benefícios renal, muscular e ósseo. O substituto avalia um único desfecho: desempenho físico no [BiCARB, texto integral](https://doi.org/10.1186/s12916-020-01542-9). | Delimitar idosos com DRC G4–G5 e acidose de baixo grau; resultado não proíbe tratar outros cenários. |
| `303a368c` | Aposentar original e substituir por `22d75b6e`, **V** | Ciclofosfamida + glicocorticoides é opção de início no risco muito alto, não segunda linha universal. [KDIGO 2021, Recomendação 3.3.1 e Figura 31, PDF integral](https://kdigo.org/wp-content/uploads/2021/10/KDIGO-2021-Guideline-for-the-Management-of-Glomerular-Diseases.pdf#page=57). | Afirmar o esquema no estrato de risco muito alto, não para toda membranosa; não extrapolar MENTOR para comparação com ciclofosfamida. |
| `a9c90711` | Aposentar original e substituir por `5f4a6dc2`, **V** | Na acidose tubular renal distal, nefrocalcinose é tipicamente medular, não cortical. [ERKNet/ESPN, texto integral](https://doi.org/10.1093/ndt/gfab171); [caso primário com tomografia medular](https://pmc.ncbi.nlm.nih.gov/articles/PMC3295982/), achado e legenda indexados. | Dizer “tipicamente”, não que todo portador tem nefrocalcinose. |
| `ef2eedd3` | Aposentar original e substituir por `d4770b5a`, **F** | A regra típica não exclui exceções congofílicas; DNAJB9 ajuda no diferencial. Corrigir também o eixo de hipertensão para glomerular. [Alexander et al.](https://pubmed.ncbi.nlm.nih.gov/29866458/) e [Nasr et al.](https://pubmed.ncbi.nlm.nih.gov/29340314/), resumos primários indexados. | Não ensinar que positividade para vermelho Congo exclui GN fibrilar; não usar imunomarcação isolada como prova absoluta. |

## Registros exatos pro patch

Cada entrada contém o ID anterior exato e o registro substituto inteiro. Não é esquema novo para o jogo; use só `replacement` dentro de `data/rapid-quiz.js`.

```json
[
  {
    "old_qid": "15c924e7",
    "replacement": {
      "qid": "b8dca2f4",
      "cat": "nefrologia_geral",
      "diff": "medium",
      "q": "Em adultos com doença renal crônica e hiperuricemia assintomática, iniciar alopurinol apenas para retardar a perda de função renal é uma conduta indicada.",
      "ans": false,
      "exp": "Não há indicação de iniciar alopurinol só para retardar a progressão da doença renal crônica na hiperuricemia assintomática. No CKD-FIX, o alopurinol não retardou o declínio da taxa de filtração glomerular estimada em comparação com placebo. A diretriz KDIGO 2024 sugere não usar redutores de urato com essa finalidade (recomendação 3.14.2, 2D). Isso não se aplica às indicações de tratamento da gota."
    }
  },
  {
    "old_qid": "5501ebd0",
    "replacement": {
      "qid": "5501ebd0",
      "cat": "dialise",
      "diff": "medium",
      "q": "No ESHOL, a mortalidade por todas as causas foi menor no grupo alocado à hemodiafiltração on-line pós-dilucional de alta eficiência do que no grupo de hemodiálise convencional.",
      "ans": true,
      "exp": "A publicação original do ESHOL encontrou menor mortalidade por todas as causas no grupo alocado à hemodiafiltração (HR 0,70; IC 95% 0,53–0,92). A análise original censurou pacientes que interromperam o estudo. Esse resultado compara os grupos alocados e não demonstra um limiar causal de volume convectivo."
    }
  },
  {
    "old_qid": "fce073e7",
    "replacement": {
      "qid": "fce073e7",
      "cat": "acido_base",
      "diff": "medium",
      "q": "A KDIGO 2024 fixa bicarbonato sérico abaixo de 18 mmol/L como condição obrigatória para considerar tratamento farmacológico da acidose metabólica na doença renal crônica.",
      "ans": false,
      "exp": "O valor de 18 mmol/L em adultos é um exemplo de acidose com potencial repercussão clínica, não um limiar obrigatório. O ponto de prática 3.10.1 orienta considerar tratamento farmacológico com ou sem intervenção dietética. O ponto 3.10.2 orienta monitorar o bicarbonato para não ultrapassar o limite superior normal, além de pressão arterial, potássio e estado volêmico."
    }
  },
  {
    "old_qid": "81866867",
    "replacement": {
      "qid": "dc27e14b",
      "cat": "acido_base",
      "diff": "medium",
      "q": "O BiCARB demonstrou que o bicarbonato de sódio oral melhora o desempenho físico em idosos com doença renal crônica avançada e acidose de baixo grau.",
      "ans": false,
      "exp": "No BiCARB, o bicarbonato oral não melhorou o desempenho físico aos 12 meses em participantes com 60 anos ou mais, doença renal crônica G4–G5 e bicarbonato sérico abaixo de 22 mmol/L. Também não se demonstrou benefício renal nos desfechos avaliados. O resultado não exclui tratar acidose com repercussão clínica em outros cenários."
    }
  },
  {
    "old_qid": "303a368c",
    "replacement": {
      "qid": "22d75b6e",
      "cat": "glomerular",
      "diff": "medium",
      "q": "Na nefropatia membranosa primária de risco muito alto de progressão, a KDIGO 2021 inclui ciclofosfamida com glicocorticoides como esquema inicial.",
      "ans": true,
      "exp": "A escolha da imunossupressão depende do risco. A Figura 31 da KDIGO 2021 coloca ciclofosfamida com glicocorticoides no estrato de risco muito alto. Rituximabe e esquemas à base de inibidores da calcineurina são alternativas em outros estratos; isso não faz da ciclofosfamida uma segunda linha universal."
    }
  },
  {
    "old_qid": "a9c90711",
    "replacement": {
      "qid": "5f4a6dc2",
      "cat": "acido_base",
      "diff": "medium",
      "q": "A nefrocalcinose associada à acidose tubular renal distal (tipo 1) é tipicamente medular.",
      "ans": true,
      "exp": "Na acidose tubular renal distal, pH urinário inadequadamente elevado, hipocitratúria e frequentemente hipercalciúria favorecem depósitos de fosfato de cálcio. Quando há nefrocalcinose, o padrão típico é medular. Predomínio cortical leva a considerar outras causas."
    }
  },
  {
    "old_qid": "ef2eedd3",
    "replacement": {
      "qid": "d4770b5a",
      "cat": "glomerular",
      "diff": "medium",
      "q": "A positividade para vermelho Congo na biópsia renal exclui glomerulonefrite fibrilar.",
      "ans": false,
      "exp": "Os depósitos são geralmente negativos para vermelho Congo na glomerulonefrite fibrilar, mas existem variantes congofílicas. A imunomarcação glomerular para DNAJB9, interpretada com a morfologia e a microscopia eletrônica, ajuda a distinguir esses casos de amiloidose."
    }
  }
]
```

## Lote, segurança e validação

1. Antes de editar, atualize a base e confira se os sete originais continuam iguais ao blob `41fbe51c8a48a3f571e021e35349722886d65d5a` ou compare cada registro com a base 17.69. Não reutilize a numeração dos PRs técnicos em andamento.
2. Submeta os sete literais ao parecer independente; registre fonte e nível de acesso, veredito, evidência, pendência e liberação conforme Handbook §18.4. Os textos são candidatos, não autorização de publicação. Se precisar alterar texto material após o parecer, reavalie o literal final.
3. Separe o histórico de cinco itens aposentados (`15c924e7`, `81866867`, `303a368c`, `a9c90711`, `ef2eedd3`) dos substitutos. Preserve os registros antigos e não migre acerto/erro ou maestria para o ID novo. Confirme os IDs novos também no histórico antes de integrar. Os dois demais mantêm ID e gabarito; archive a versão anterior. O arquivo rápido não declara referências por item; mantenha os links neste parecer, não invente campos no banco.
4. **Já conferido:** 722 IDs únicos no banco de múltipla escolha; simulação dos sete substituições no inventário V/F resultou em 350 itens e 350 IDs únicos, sem tocar nos 343 restantes e sem colisão dos novos IDs nos dois bancos ativos. Isso é validação de dados, não teste da interface.
5. **No PR clínico:** teste as duas respostas e a explicação de cada item via Julgamento Rápido; verifique que grava o ID correto sem reclassificar resultados anteriores. Confirme 350 V/F, 722 múltipla escolha ou o total que de fato estiver vigente. Faça bump de versão/cache junto, CI no commit final e teste de leitura da versão e do banco no domínio. Só então marque como publicado. Não gerar questão nova de múltipla escolha neste lote.
