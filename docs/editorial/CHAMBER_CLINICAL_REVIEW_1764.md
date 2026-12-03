# Câmara — revisão editorial dos flashcards complementares da versão 17.64

Data: 2026-12-02. Artefato: `js/chamber-clinical-review.js`, schema 1, 20 casos e 40 cartões. Este registro cobre o texto, o contexto, as relações informativas e os motivos ilustrativos deste módulo. **Não reaprova os 100 atos históricos, nem altera questões, valores sorteados, gabaritos, doses ou condutas do jogo.**

## Processo e contrato

Foram lidas as skills vigentes em `.claude/skills/criar-nefroquest/` e `.claude/skills/revisar-nefroquest/`, o Knowledge Model, Handbook (especialmente 12–19 e 18.4) e Anexo C (ácido-base, eletrólitos e segurança). A localização `.Codex/skills` citada no guia não existe nesta árvore; usou-se a versão real do repositório.

Autoria inicial: complemento novo, publicação BLOQUEADA até revisão. Segunda passada: revisão formal pelo processo de `revisar-nefroquest`, incluindo confronto de cada relação com o contexto, fontes diretas e Advogado do Recurso. O contrato é invariável ao sorteio e não captura números de uma sessão para apresentá-los como universais.

`front` e `context` são texto; `back` é HTML limitado a marcação pedagógica. Cada cartão tem identificação estável, contexto explícito, 1–2 relações e 1–4 referências com IDs existentes. `cause` indica mecanismo condicionado ao contexto; `compensation` indica resposta adaptativa; `association` não recebe seta. A figura representa uma relação conceitual, **não uma rota anatômica de transporte de solutos**. O `motif` ilustra um órgão/etapa central sem definir direção.

## Decisão editorial do complemento

- **Veredito:** aprovada. Equivalente legado: MANTER, somente para estes 40 cartões.
- **Confiança:** alta para os mecanismos expressamente descritos, com limites e hipóteses preservados.
- **Evidência:** VERIFICADA — afirmações decisivas confrontadas com as fontes abaixo; não se usou inacessibilidade de um editor como confirmação de detalhe ausente.
- **Pendência:** NENHUMA para o conteúdo publicado neste módulo. Limitações conhecidas são ensinadas como limites, não preenchidas com mecanismos supostos.
- **Advogado do Recurso:** nenhum argumento plausível remanescente contra a versão delimitada abaixo. Os achados iniciais e as correções estão registrados na seção seguinte.
- **Eliminatórios:** nenhum disparado para o complemento final.
- **NQ Editorial Score:** não se atribuiu nota fictícia de alternativas/distratores: são flashcards explicativos sem alternativas, gabarito próprio, pontuação ou classificação de dificuldade do jogador. A rubrica 0–20 do item A–D não é recalculada para os atos históricos. Foram aplicadas as verificações de conteúdo, alinhamento, explicação, referência, linguagem e segurança pertinentes ao artefato.
- **Árvore:** evidência suficiente → sem eliminatório ou recurso pendente → aprovação deste complemento instrucional.
- **Autorização de publicação:** **LIBERADA**, derivada de VERIFICADA + NENHUMA + veredito de aprovação, conforme Handbook 18.4. Material clínico alterado posteriormente exige nova revisão desta decisão.

Alvo instrucional comum: ser capaz de explicar quem altera ácido, base ou ventilação em cada cenário, distinguindo processo primário, compensação, coexistência e hipótese etiológica. Competência primária: mecanismo. Bloom: Compreender, com comparação de processos nos mistos. Miller: Sabe/Sabe como. São materiais de recuperação ativa, sem alegação de mensuração psicométrica nem novos `qid`/`loid`.

## Cobertura e revisão por caso

Cada linha corresponde ao par exato de cartões com prefixo do caso. Todos recebem o veredito e os eixos acima; os limites específicos integram a redação exibida.

| Caso | Motivo | Núcleos verificados | Âncoras |
|---|---|---|---|
| aldric | metabolism | Hipoperfusão como hipótese; compensação ventilatória | A |
| mara | gut | Geração gástrica; manutenção renal | B |
| theron | lung | Hiperventilação; tamponamento agudo | A |
| vance | gut | Perda intestinal; resposta de amônio condicionada ao rim | A,C |
| kael | lung | Hipoventilação; temporalidade da adaptação | A |
| vorgath | metabolism | Metabolização do etilenoglicol; hiatos distintos | D |
| selene | metabolism | Cetogênese; concentração sérica versus estoque de K⁺ | E,F |
| edrin | kidney | Capacidade renal total; efeito da albumina no hiato | A,C |
| liora | kidney | Acidificação distal; mecanismos de perda de K⁺ | G |
| borius | kidney | Aldosterona; amônia e hipercalemia | G |
| isolde | kidney | NCC; resposta secundária à perda de sal | B,H |
| corvin | kidney | Efeito mineralocorticoide; rastreamento contextual | B,I |
| ophelia | balance | Componente ventilatório; processos associados | A,J |
| helena | balance | Hiperventilação documentada; diurético como componente distinto | A,B |
| brann | gut | Fermentação colônica; limite do ensaio e da explicação neurológica | K |
| nara | balance | Adaptação crônica; desencontro temporal após ventilação | A,B,L |
| galen | balance | Componentes metabólicos opostos; ventilação adicional | A,B |
| maelis | balance | Carga de cloreto; recuperação tubular de bicarbonato | A,G |
| ivar | balance | Adaptação renal crônica; componente metabólico adicional | A,B,L |
| mireth | dialysis | Transferência de base; componente ventilatório independente | A,M |

## Advogado do Recurso: achados tratados antes da liberação

1. **Hipótese transformada em diagnóstico:** Aldric/Galen não têm lactato medido; Vorgath não tem identificação toxicológica definitiva; Liora/Borius/Isolde/Corvin têm hipóteses contextuais. Foram preservados condicionais e limites. A concentração de um marcador não é inferida pelo desenho.
2. **Relações causais falsas em mistos:** não há seta alcalose respiratória→acidose metabólica em Ophelia nem seta cirrose→um mediador hormonal específico. Em Galen/Helena/Ivar/Mireth, os mecanismos coexistentes têm elos distintos. PaCO₂ elevada não significa automaticamente falha ventilatória sem comparar a resposta esperada.
3. **Rim instantâneo ou bomba H⁺/K⁺ universal:** Theron e Kael distinguem tamponamento agudo de adaptação renal mais lenta; Liora não ensina uma troca única obrigatória. Borius explicita o papel da disponibilidade de amônia, incluindo a possibilidade de urina ácida.
4. **D-lactato como neurotoxina demonstrada em uma via única:** a relação clínica é reconhecida, mas mecanismos neurológicos não completamente resolvidos não viram animação causal. Também não se afirma que todos os casos tenham exclusivamente hiato elevado.
5. **Intervenção automática:** o complemento não fornece doses, limiares de diálise, protocolos de ventilação, alvo de bicarbonato ou troca universal de fluidos. Isso evita importar a discussão terapêutica antiga de uma revisão para o jogo atual.
6. **Bicarbonato e CO₂ sem contexto temporal:** Nara ensina a persistência de adaptação prévia, não produção renal imediata de toda a base após a ventilação. Mireth não recebe uma prescrição universal de banho nem VNI automática.
7. **Metadado histórico incorreto:** `ckd_metabolic_acidosis_core_2019` em `refs.js` atribui o Core Curriculum 2019 a Chen/Abramowitz. O PDF oficial aberto identifica **Kalani L. Raphael**, DOI: 10.1053/j.ajkd.2019.01.036. O módulo usa o mesmo ID existente, mas apresenta autor e URL corretos. O registro histórico não foi alterado silenciosamente.
8. **Rastreamento chamado de confirmação:** a redação histórica de Corvin contém essa imprecisão. O novo cartão distingue rastreamento por aldosterona/renina da investigação completa. A decisão deste documento não aprova a redação histórica nem muda seu resultado salvo.

## Fontes abertas e afirmações conferidas

Foram usados trabalhos e documentos de autoridade, em vez de respostas de IA ou material comercial. Revisões fisiológicas foram necessárias para mecanismos que não são perguntas de eficácia terapêutica; não se inventou superioridade de intervenção a partir delas. Nenhuma figura publicada foi copiada ou adaptada.

**A — Achanti e Szerlip.** *Acid-Base Disorders in the Critically Ill Patient.* CJASN 2023;18:102–112, DOI: 10.2215/CJN.04500422. Texto integral aberto: [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC10101555/). Conferidos tabela de compensação, hipoventilação/hiperventilação, perdas de base, albumina e hiato, componentes mistos. A seção terapêutica não é transplantada para os cartões.

**B — Do, Vasquez e Soleimani.** *Metabolic Alkalosis Pathogenesis, Diagnosis, and Treatment: Core Curriculum 2022.* AJKD 80:536–551, DOI: 10.1053/j.ajkd.2021.12.016. [Texto integral](https://pmc.ncbi.nlm.nih.gov/articles/PMC10947768/). Conferidas geração/manutenção, secreção de H⁺/K⁺, volume, cloreto e adaptação renal. Mecanismos são condicionados ao estado clínico, sem gerar protocolo universal.

**C — Raphael.** *Metabolic Acidosis in CKD: Core Curriculum 2019.* AJKD 74:263–275. [PDF oficial NKF](https://www.kidney.org/sites/default/files/ajkd_core_curriculum_2019_metabolic_acidosis.pdf). Conferidos autor, DOI e adaptação/excreção renal de ácido. Não foram importadas recomendações terapêuticas históricas do capítulo.

**D — EXTRIP.** *Extracorporeal treatment for ethylene glycol poisoning.* Crit Care 2023;27:56. [Texto integral](https://pmc.ncbi.nlm.nih.gov/articles/PMC9921105/). Conferidos álcool original, glicolato/oxalato e limitações dos hiatos. Critérios quantitativos de terapia extracorpórea ficam fora do complemento.

**E — Umpierrez et al.** *Hyperglycemic Crises in Adults With Diabetes: A Consensus Report.* Diabetes Care 2024;47:1257–1275, DOI: 10.2337/dci24-0032, PMID: 39052901. [Registro oficial aberto](https://pubmed.ncbi.nlm.nih.gov/39052901/); o texto indexado do editor também foi consultado. O PDF/editor não abriu integralmente neste canal. Por isso, nenhuma recomendação ou limiar não disponível foi inferido; a fisiologia dos cartões foi confrontada independentemente com F.

**F — Feingold e Dhatariya.** *Diabetic Ketoacidosis*, Endotext, atualização 16/12/2025. [PDF oficial integral](https://www.endotext.org/wp-content/uploads/pdfs/diabetic-ketoacidosis.pdf). Conferidas patogênese com insulina/contrarregulação, cetogênese, diurese osmótica e alterações de potássio. Serve como verificação complementar das afirmações de Selene; nenhum número de tratamento foi adotado. O PDF identifica e referencia o consenso E.

**G — Palmer, Kelepouris e Clegg.** *Renal Tubular Acidosis and Management Strategies.* Adv Ther 2021;38:949–968, DOI: 10.1007/s12325-020-01587-5. [Texto integral](https://pmc.ncbi.nlm.nih.gov/articles/PMC7889554/). Conferidos acidificação distal, entrega distal de sódio/fluxo/aldosterona, amônia e K⁺, e recuperação proximal de bicarbonato.

**H — Blanchard et al.** Consenso KDIGO de Gitelman. Kidney Int 2017;91:24–33, DOI: 10.1016/j.kint.2016.09.046. [PDF oficial](https://kdigo.org/wp-content/uploads/2017/02/KDIGO-Gitelman-conf-report.pdf). Conferidos NCC distal, perda de sal, fenótipo variável e necessidade de distinguir mimetizadores. Não se converteu fenótipo em confirmação genética.

**I — Endocrine Society.** *Primary Aldosteronism Guideline 2025.* [Página oficial aberta](https://www.endocrine.org/clinical-practice-guidelines/primary-aldosteronism-2). Conferidos fisiologia de retenção de sódio, caráter não obrigatório da hipocalemia e papel contextual do rastreamento. Efeitos renais também confrontados com B.

**J — ACMT.** *Guidance Document: Management Priorities in Salicylate Toxicity.* J Med Toxicol 2015;11:149–152, DOI: 10.1007/s13181-013-0362-3. [Texto integral](https://pmc.ncbi.nlm.nih.gov/articles/PMC4371029/). Conferidos componentes ácido-base simultâneos e contribuições à redução de bicarbonato. Sem doses, alvo terapêutico ou via mitocondrial não documentada nos cartões.

**K — Kowlgi e Chhabra.** *D-Lactic Acidosis: An Underrecognized Complication of Short Bowel Syndrome.* 2015:476215, DOI: 10.1155/2015/476215. [Texto integral do editor](https://onlinelibrary.wiley.com/doi/10.1155/2015/476215). Conferidos fermentação, cólon, ensaios diferentes e controvérsias dos mecanismos neurológicos. Evidência baseada sobretudo em relatos/séries; a qualidade limitada não foi convertida em certeza terapêutica.

**L — Yongjin Yi.** *Post-Hypercapnic Alkalosis: A Brief Review.* Electrolyte Blood Press 2023;21:18–23, PMID: 37434801. [Texto integral](https://pmc.ncbi.nlm.nih.gov/articles/PMC10329906/). Conferida diferença temporal entre queda de CO₂ e adaptação renal. Usada como checagem complementar de fisiologia, sem adicionar referência órfã ao registro de questões.

**M — Park et al.** *Intradialytic acid-base changes and organic anion production during high versus low bicarbonate hemodialysis.* AJP Renal 2020;318:F1418–F1429, DOI: 10.1152/ajprenal.00036.2020, PMID: 32308019. [Estudo primário integral](https://pmc.ncbi.nlm.nih.gov/articles/PMC7311706/). Conferidos desenho pequeno, transferência de base e alcalinização; não inferida melhora/piora causal de mortalidade nem prescrição ideal universal.

## Implementação e validação

Não há mudança em `data/topics.js`, `data/refs.js` ou nas questões do minigame por este módulo. Todos os IDs de referência já existem; URLs alternativas apontam para a mesma publicação verificada. A variante bibliográfica local de C está explicitada acima.

`tests/chamber/clinical-review.test.cjs` confirma cobertura dos IDs reais (20 × 2), IDs de cartão únicos, campos não vazios, relações explícitas, motivos permitidos, referências resolvidas e marcação limitada. Esses testes verificam integridade, **não substituem esta revisão científica**. O renderer deve preservar contexto, palavras condicionais e ausência de seta em associações. Mudança de sentido ou direção exige nova revisão; simples paginação e estilo não transferem uma relação para outra.

Validação executada: `node --test tests/chamber/*.test.cjs` — 44 aprovados, nenhuma falha ou exclusão; `node --check js/chamber-clinical-review.js` e `git diff --check` — aprovados. Não foi realizada segunda classificação cega independente nesta rodada; esta decisão registra a revisão documental descrita acima.

O gate desta versão se aplica ao texto final do módulo. SHA-256 do módulo, normalizado em LF: `1002b5c0b555c40b2399931ea3fd10a2e4ca89d3ccae67015743f0b38075eeb6`.
