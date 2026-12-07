# Julgamento Rápido — lote de 7 itens V/F (07/12/2026)

**Estado do lote: PREPARADO. Não aprovado. Não publicado.**
Autorização de publicação vigente para todos os sete: **BLOQUEADA**, porque
falta o parecer independente (Handbook §18.4) e a autorização explícita do dono.

| Papel | Quem | Situação |
|---|---|---|
| Autoria dos candidatos | Sessão que abriu o lote (texto em `candidatos.json`) | entregue |
| Verificação de fontes e integração | Esta sessão (Claude Code), com a skill `revisar-nefroquest` | feita — abaixo |
| **Parecer independente** | Revisor distinto da autoria e da integração | **pendente** |
| Autorização do dono | Orlando | **pendente** |

O parecer desta sessão **não** substitui o independente: quem integrou o patch
não é revisor independente dele. Os eixos abaixo são uma proposta para o
revisor independente conferir.

Base: `origin/main` b62bedd2 (17.70). `data/rapid-quiz.js` na base é o blob
`41fbe51c8a48a3f571e021e35349722886d65d5a`, o mesmo informado para a 17.69:
nenhum dos sete registros mudou antes deste lote. Versões anteriores, literais
candidatos e SHA-256 de cada um: `arquivo-versoes-anteriores.json`.

## Resumo

| QID anterior | Ação | Novo QID | Gab. | Evidência | Pendência | Veredito proposto | No patch? |
|---|---|---|---|---|---|---|---|
| `15c924e7` | aposentar + substituir | `b8dca2f4` | F | VERIFICADA | NENHUMA | aprovada | sim |
| `5501ebd0` | revisão maior, mesmo ID | `5501ebd0` | V | VERIFICADA | NENHUMA | aprovada | sim |
| `fce073e7` | revisão maior, mesmo ID | `fce073e7` | F | VERIFICADA | NENHUMA | aprovada | sim |
| `81866867` | aposentar + substituir | `dc27e14b` | F | VERIFICADA | NENHUMA | aprovada | sim |
| `303a368c` | aposentar + substituir | `22d75b6e` | V | PARCIALMENTE VERIFICADA | **DECISIVA** | revisão maior (teto) | **não** |
| `a9c90711` | aposentar + substituir | `5f4a6dc2` | V | PARCIALMENTE VERIFICADA | **DECISIVA** | revisão maior (teto) | **não** |
| `ef2eedd3` | aposentar + substituir | `d4770b5a` | F | VERIFICADA | NENHUMA | aprovada | sim |

Os dois itens com pendência decisiva ficaram **fora** de `data/rapid-quiz.js`:
os originais seguem como estavam na 17.70. Os candidatos continuam em
`candidatos.json` para o parecer independente.

Nenhum NQ Editorial Score numérico foi calculado nesta etapa; fica para o
parecer independente. Nenhum critério eliminatório disparou nos cinco itens
aplicados.

## Fontes e acesso

| Fonte | Acesso | O que confirmou |
|---|---|---|
| CKD-FIX — Badve SV et al. N Engl J Med 2020;382:2504–13. [DOI 10.1056/NEJMoa1915833](https://doi.org/10.1056/NEJMoa1915833), PMID 32579811 | Resumo no PubMed | DRC G3–G4, sem gota, com risco de progressão; alopurinol 100–300 mg/dia vs placebo; variação da TFGe em 104 semanas sem diferença (diferença média −0,10 mL/min/1,73 m²/ano; IC 95% −1,18 a 0,97; P = 0,85). |
| [KDIGO 2024 DRC, diretriz completa](https://kdigo.org/wp-content/uploads/2024/03/KDIGO-2024-CKD-Guideline.pdf#page=117) | PDF integral, texto extraído | p. 46: "Recommendation 3.14.2: We suggest not using agents to lower serum uric acid in people with CKD and asymptomatic hyperuricemia to delay CKD progression (2D)." p. 117: tabela de evidência inclui o CKD-FIX. |
| [KDIGO 2024 DRC, sumário executivo](https://kdigo.org/wp-content/uploads/2017/02/KDIGO-2024-CKD-Guideline-Executive-Summary.pdf#page=12) | PDF integral, texto extraído | p. 12: PP 3.10.1 "consider use of pharmacological treatment with or without dietary intervention to prevent development of acidosis with potential clinical implications (e.g., serum bicarbonate <18 mmol/l in adults)"; PP 3.10.2 monitorar para não exceder o limite superior normal nem prejudicar PA, potássio e volemia. O texto narrativo diz que o efeito sobre a progressão "has not been proven". |
| ESHOL — Maduell F et al. J Am Soc Nephrol 2013;24:487–97. [DOI 10.1681/ASN.2012080875](https://doi.org/10.1681/ASN.2012080875), PMID 23411788 | Resumo no PubMed | 906 pacientes; HDF on-line pós-dilucional de alta eficiência vs manter hemodiálise; mortalidade por todas as causas HR 0,70 (IC 95% 0,53–0,92; P = 0,01). |
| Reanálise do ESHOL — Maduell F et al. Nefrologia 2016;36:156–63. [DOI 10.1016/j.nefro.2015.10.007](https://doi.org/10.1016/j.nefro.2015.10.007), PMID 26672890 | Resumo no PubMed | A análise original censurou os 355 que encerraram o estudo antes do tempo; em ITT sem censura, HR 0,76 (0,59–0,98). |
| BiCARB — BiCARB study group. BMC Med 2020;18:91. [DOI 10.1186/s12916-020-01542-9](https://doi.org/10.1186/s12916-020-01542-9), PMID 32268897 | Resumo no PubMed | ≥ 60 anos, TFGe < 30 fora de diálise, bicarbonato < 22 mmol/L; SPPB aos 12 meses sem efeito (−0,4; IC 95% −0,9 a 0,1); TFG sem efeito (0,6; IC 95% −0,8 a 2,0); mais eventos adversos no grupo bicarbonato. |
| Alexander MP et al. Am J Kidney Dis 2018;72:325–36. [DOI 10.1053/j.ajkd.2018.03.017](https://doi.org/10.1053/j.ajkd.2018.03.017), PMID 29866458 | Resumo no PubMed | 18 casos de GN fibrilar congofílica, sem assinatura proteômica de amiloide; DNAJB9 presente em toda GN fibrilar e ausente na amiloidose; congofilia não deve ser o único critério. |
| Nasr SH et al. Kidney Int Rep 2018;3:56–64. [DOI 10.1016/j.ekir.2017.07.017](https://doi.org/10.1016/j.ekir.2017.07.017), PMID 29340314 | Resumo no PubMed | Imuno-histoquímica para DNAJB9: sensibilidade 98%, especificidade > 99%. |
| [KDIGO 2021 Glomerulopatias](https://kdigo.org/wp-content/uploads/2021/10/KDIGO-2021-Guideline-for-the-Management-of-Glomerular-Diseases.pdf#page=57) | **Não aberto**: PDF acima de 10 MB e o espelho no Kidney International recusou acesso automatizado (HTTP 403) | Rec. 3.3.1 e Figura 31 **não conferidas na fonte primária**. Fonte secundária (metanálise, [DOI 10.1186/s12882-023-03307-x](https://doi.org/10.1186/s12882-023-03307-x)) confirma apenas que a escolha entre rituximabe, ciclofosfamida com glicocorticoides e inibidor de calcineurina depende do risco. |
| ERKNet/ESPN — Trepiccione F et al. Nephrol Dial Transplant 2021;36:1585–96. [DOI 10.1093/ndt/gfab171](https://doi.org/10.1093/ndt/gfab171) | Texto integral na OUP | Nefrocalcinose e/ou litíase em cerca de 65%. **Nenhuma frase do corpo descreve a nefrocalcinose da ATR distal como medular.** |
| Relato de caso — Korean J Intern Med 2012. [DOI 10.3904/kjim.2012.27.1.119](https://doi.org/10.3904/kjim.2012.27.1.119), [PMC3295982](https://pmc.ncbi.nlm.nih.gov/articles/PMC3295982/) | Texto integral no PMC | Um paciente com ATR tipo 1 e "medullary nephrocalcinosis" na tomografia. Um caso não sustenta "tipicamente". |

## Itens aplicados

**`b8dca2f4` (substitui `15c924e7`), F.** OP: reconhecer que redutor de urato não é indicado só para retardar a DRC na hiperuricemia assintomática. CKD-FIX e Rec. 3.14.2 (2D) sustentam o gabarito; a explicação delimita para não generalizar à gota. Advogado do Recurso: a recomendação é fraca (2D), mas "sugere não usar" basta para que "conduta indicada" seja falsa. Sem argumento plausível de anulação. Categoria muda de `litíase` para `nefrologia_geral`.

**`5501ebd0`, V, mesmo ID e gabarito.** OP mantido: o que o ESHOL mostrou sobre mortalidade. O literal tira o corte de 23 L como regra causal e reporta HR 0,70 (0,53–0,92) por grupo alocado, separando a censura da análise original. Sugestão não aplicada, por ser mudança material: a explicação poderia citar que a reanálise sem censura manteve a direção (HR 0,76; 0,59–0,98).

**`fce073e7`, F, mesmo ID e gabarito.** O literal confere com os PP 3.10.1–2. Advogado do Recurso: o sumário executivo descreve o novo patamar como "threshold for aggressive intervention moved to <18". Um aluno poderia ler isso como limiar fixado. O enunciado fala em "condição obrigatória para considerar" tratamento, e o PP usa "e.g." e "consider ... to prevent". O F se sustenta, e a pendência não muda o gabarito. A explicação não promete nefroproteção, o que está correto: o próprio texto diz que o benefício na progressão não foi provado.

**`dc27e14b` (substitui `81866867`), F.** Desfecho único (SPPB aos 12 meses) e população delimitada. Detalhe menor: a população era G4–G5 **fora de diálise**; "DRC G4–G5" com bicarbonato < 22 sem TRS está implícito e não muda o gabarito. "Também não se demonstrou benefício renal nos desfechos avaliados" corresponde ao desfecho secundário de TFG sem efeito.

**`d4770b5a` (substitui `ef2eedd3`), F.** Alexander 2018 sustenta que existem casos congofílicos, e Nasr 2018 sustenta o DNAJB9 como marcador, sem tratá-lo como prova isolada. Categoria corrigida de `hipertensao` para `glomerular`.

## Itens bloqueados

**`22d75b6e` (candidato para `303a368c`).** O gabarito depende da Figura 31 da KDIGO 2021 listar ciclofosfamida com glicocorticoides no risco muito alto, e essa figura não foi aberta. Pendência **DECISIVA**, teto **revisão maior**, publicação **BLOQUEADA**. Para liberar, o revisor independente deve abrir a p. 57 do PDF e conferir a Rec. 3.3.1 (texto e grau) e a Figura 31 por estrato. O original `303a368c` segue no jogo. Ele diz que a ciclofosfamida é "alternativa de 2ª linha" e que o MENTOR provou superioridade do rituximabe; continua sendo um defeito conhecido em produção.

**`5f4a6dc2` (candidato para `a9c90711`).** A diretriz citada (ERKNet/ESPN) não descreve o padrão como medular, e o único apoio aberto é um relato de caso. A frase "Predomínio cortical leva a considerar outras causas" também não tem fonte. Pendência **DECISIVA**, teto **revisão maior**, publicação **BLOQUEADA**. Para liberar, é preciso uma fonte de revisão ou coorte que caracterize a nefrocalcinose da ATR distal como medular e sustente a frase sobre o padrão cortical, ou retirar essa frase. **Alerta:** o original `a9c90711` segue no jogo ensinando como **verdadeiro** que a nefrocalcinose da ATR distal é **cortical**. É o item mais urgente a destravar.

## Histórico

- O Julgamento Rápido não guarda histórico por QID. Cada resposta soma
  acertos e tentativas por **competência** (`nefroquest-comp-stats`, via
  `nqRecordAnswer`), e o anti-repetição é por índice e só dura a sessão.
  Por construção, nada que os IDs aposentados acumularam migra para os IDs
  novos, e nenhum registro anterior é reclassificado. Respostas futuras dos
  novos itens contam para as competências que o texto e a categoria novos
  indicam.
- Os IDs novos (`b8dca2f4`, `dc27e14b`, `d4770b5a`, e os bloqueados `22d75b6e`, `5f4a6dc2`) não existem em `data/topics.js`, `data/rapid-quiz.js` da base, `data/question-revision-history.js`, `data/question-replacements.json` nem `data/question-revision-manifest.js`.
- As versões anteriores dos sete, incluindo os dois que mantêm ID e gabarito, estão arquivadas literalmente em `arquivo-versoes-anteriores.json`.
- O arquivo rápido não tem campo de referências por item. Os links ficam neste parecer, sem campo novo no banco.

## Contagem

- Múltipla escolha (`data/topics.js`): 722 IDs únicos. Este lote não muda a
  contagem e não conta para a meta de 1.001 revisadas.
- V/F (`data/rapid-quiz.js`): 350 antes, 350 depois, 350 IDs únicos; 345
  registros byte a byte iguais à base.
