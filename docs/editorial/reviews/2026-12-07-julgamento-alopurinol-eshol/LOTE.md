# NefroQuest · Lote editorial 01 · Julgamento Rápido
07/12/2026 · Base de comparação: 17.69, `82b12cafb599fe9d2c6e8b5ab379f490edc6606d`, `data/rapid-quiz.js` blob `41fbe51c8a48a3f571e021e35349722886d65d5a`, conferido com o domínio.

**Estado:** duas correções redigidas e testadas em cópia isolada; não integradas. Este arquivo documenta os candidatos, não é um parecer independente de liberação nem altera o banco servido. A solicitação é corrigir itens existentes, não aumentar artificialmente a contagem de múltipla escolha.

| Item original | Veredito do original | Motivo | Candidato |
|---|---|---|---|
| `15c924e7` · alopurinol | **aposentar** (DELETAR do sorteio, guardar registro) | Gabarito endossa benefício renal que os dados não sustentam para a decisão proposta. | `b8dca2f4`, falso, nova identidade, não herdando aprendizado. |
| `5501ebd0` · ESHOL | **revisão maior** (REESCREVER) | Confunde o efeito por grupo alocado com a análise pelo volume entregue; o limiar torna o V/F ambíguo. | Mesmo ID e gabarito verdadeiro; preservar aprendizado e arquivar redação antiga. |

## Alopurinol

- **Objetivo:** decidir se a hiperuricemia assintomática, sozinha, justifica alopurinol para nefroproteção em adultos com DRC. Competência de indicação baseada em evidência; Bloom Aplicar, Miller Sabe como, dificuldade média. O formato exige apenas V/F.
- **Recurso:** menores estudos já sugeriram benefício e gota é outra indicação. O original usa “pode” sem população ou finalidade precisa; o candidato circunscreve adultos assintomáticos e a finalidade exclusiva, sem extrapolar para gota. Redução da uricemia não substitui demonstração de benefício renal.
- **Evidência clínica:** [CKD-FIX, Badve et al., NEJM 2020](https://www.nejm.org/doi/pdf/10.1056/NEJMoa1915833?articleTools=true), texto completo: ensaio controlado por placebo em DRC G3–G4 de alto risco, sem história de gota. Diferença na taxa anual de variação da TFGe: −0,10 mL/min/1,73 m²/ano, IC 95% −1,18 a 0,97; P=0,85. Recrutamento incompleto; não usar como prova de equivalência. [KDIGO 2024, §3.14, recomendação 3.14.2](https://kdigo.org/wp-content/uploads/2024/03/KDIGO-2024-CKD-Guideline.pdf#page=117), texto oficial completo: sugestão contra reduzir urato com o único objetivo de atrasar DRC em assintomáticos (2D).
- **Eliminatório no original:** gabarito cientificamente inadequado para a conduta ensinada. Não aplicar score de aprovação ao original. A alteração inverte o conceito correto, logo não reaproveitar o ID nem migrar sua maestria. O candidato não prescreve dose ou trata gota.

## ESHOL

- **Objetivo:** interpretar o desfecho primário por modalidade alocada, sem confundir dose convectiva com um limiar causal. Competência de interpretação de ensaio; Bloom Compreender, Miller Sabe, dificuldade média.
- **Recurso:** o estudo também avaliou volumes. Isso não transforma o HR global em resultado do corte de 23 L, nem autoriza prescrever um limiar universal. O enunciado revisado pergunta pelo resultado da publicação original e a explicação ressalva a censura, sem chamar o resultado de ITT sem censura.
- **Evidência clínica:** [ESHOL, Maduell et al., JASN 2013](https://pubmed.ncbi.nlm.nih.gov/23411788/), resumo primário indexado, com dados de mortalidade; o [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC3582206/) exigiu verificação de navegador no acesso direto. [Reanálise dos autores](https://pubmed.ncbi.nlm.nih.gov/26672890/), resumo indexado, confirma o método de censura no estudo original e distingue a reanálise sem censura. Sem extrapolação para um volume causal.
- **Eliminatório no original:** gabarito vinculado a afirmação composta com atribuição errada de efeito. Não aplicar score de aprovação ao original. O núcleo (direção do resultado original por modalidade) e o gabarito do item revisado permanecem.

## Patch editorial sugerido

Registros exatos, no formato V/F existente. O consumidor atual não tem campo de referência para o item; os links ficam neste parecer, sem inventar um campo.

```json
[
  {
    "qid": "b8dca2f4",
    "cat": "nefrologia_geral",
    "diff": "medium",
    "q": "Em adultos com doença renal crônica e hiperuricemia assintomática, iniciar alopurinol apenas para retardar a perda de função renal é uma conduta indicada.",
    "ans": false,
    "exp": "Não há indicação de iniciar alopurinol só para retardar a progressão da doença renal crônica na hiperuricemia assintomática. No CKD-FIX, o alopurinol não retardou o declínio da taxa de filtração glomerular estimada em comparação com placebo. A diretriz KDIGO 2024 sugere não usar redutores de urato com essa finalidade (recomendação 3.14.2, 2D). Isso não se aplica às indicações de tratamento da gota."
  },
  {
    "qid": "5501ebd0",
    "cat": "dialise",
    "diff": "medium",
    "q": "No ESHOL, a mortalidade por todas as causas foi menor no grupo alocado à hemodiafiltração on-line pós-dilucional de alta eficiência do que no grupo de hemodiálise convencional.",
    "ans": true,
    "exp": "A publicação original do ESHOL encontrou menor mortalidade por todas as causas no grupo alocado à hemodiafiltração (HR 0,70; IC 95% 0,53–0,92). A análise original censurou pacientes que interromperam o estudo. Esse resultado compara os grupos alocados e não demonstra um limiar causal de volume convectivo."
  }
]
```

### Arquivo dos registros anteriores

```json
[
  {
    "qid": "15c924e7",
    "cat": "litíase",
    "diff": "medium",
    "q": "Alopurinol pode retardar a progressão da DRC ao reduzir ácido úrico e a inflamação intersticial.",
    "ans": true,
    "exp": "Hiperuricemia é fator de risco independente de DRC — estudos mostram desaceleração do declínio de TFG com alopurinol."
  },
  {
    "qid": "5501ebd0",
    "cat": "dialise",
    "diff": "medium",
    "q": "Hemodiafiltração online com volume > 23 L/sessão reduziu mortalidade no estudo ESHOL.",
    "ans": true,
    "exp": "ESHOL: HDF de alto volume com redução de ~30% na mortalidade total vs HD convencional na análise por dose entregue."
  }
]
```

## Validação e instruções pro Claude Code

1. Use o `origin/main` vigente; confira se os dois registros ainda são os mesmos. Não disputar a numeração das entregas técnicas já abertas. Submeta os dois literais e a separação de histórico ao segundo parecer editorial antes de aplicar ao banco servido. Registre veredito, evidência, pendência e autorização derivados conforme Handbook §18.4; este lote ainda não tem aprovação independente.
2. No lote clínico próprio, confirme `b8dca2f4` livre também no acervo histórico. Remova `15c924e7` só do sorteio; preserve o registro histórico sem reclassificar respostas passadas. Mantenha ID/gabarito ESHOL e faça o diff mínimo no banco rápido. Não mude `data/topics.js` nem a contagem de múltipla escolha.
3. **Já executado em cópia dos bytes servidos:** comparação com o blob da base; leitura do banco em Node; sintaxe `node --check`; 350 itens, 350 IDs únicos, apenas dois registros alterados, chave de alopurinol falsa com ID novo, chave ESHOL verdadeira com ID preservado. ID novo também ausente dos bancos ativos de múltipla escolha e V/F da base.
4. **A executar no PR:** testar resposta correta e explicação na interface para os dois itens; provar que o registro de histórico do alopurinol anterior não é modificado nem reconhecido como a nova questão; atualizar versão/cache conforme a base oficial, rodar CI e conferir o domínio antes de declarar publicação.
