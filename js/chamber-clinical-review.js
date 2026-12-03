/* Complementary physiology review, independent of randomized case values.
 * Clinical scope, source checks and editorial decision:
 * docs/editorial/CHAMBER_CLINICAL_REVIEW_1764.md
 * A link describes the stated relationship; it is not an anatomical solute route.
 */
(function () {
  'use strict';
  const sources = {
    acid_base_achanti_2023: { label: 'Achanti e Szerlip — Distúrbios ácido-base (2023)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10101555/' },
    metabolic_alkalosis_core_curriculum: { label: 'Do et al. — Alcalose metabólica: Core Curriculum (2022)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10947768/' },
    palmer_rta_2021: { label: 'Palmer et al. — Acidoses tubulares renais (2021)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7889554/' },
    ckd_metabolic_acidosis_core_2019: { label: 'Raphael — Acidose metabólica na DRC: Core Curriculum (2019)', url: 'https://www.kidney.org/sites/default/files/ajkd_core_curriculum_2019_metabolic_acidosis.pdf' },
    gitelman_kdigo_2017: { label: 'Blanchard et al. — Consenso KDIGO sobre Gitelman (2017)', url: 'https://kdigo.org/wp-content/uploads/2017/02/KDIGO-Gitelman-conf-report.pdf' },
    endocrine_society_primary_aldosteronism_2025: { label: 'Endocrine Society — Hiperaldosteronismo primário (2025)', url: 'https://www.endocrine.org/clinical-practice-guidelines/primary-aldosteronism-2' },
    extrip_ethylene_glycol: { label: 'EXTRIP — Etilenoglicol (2023)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9921105/' },
    hyperglycemic_crises_consensus_2024: { label: 'Umpierrez et al. — Consenso sobre crises hiperglicêmicas (2024)', url: 'https://pubmed.ncbi.nlm.nih.gov/39052901/' },
    d_lactic_kowlgi_2015: { label: 'Kowlgi e Chhabra — D-lactato e intestino curto (2015)', url: 'https://onlinelibrary.wiley.com/doi/10.1155/2015/476215' },
    acmt_salicylate_2015: { label: 'ACMT — Toxicidade por salicilato (2015)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4371029/' },
    park_dialysate_bicarbonate_2020: { label: 'Park et al. — Bicarbonato do dialisato e equilíbrio ácido-base (2020)', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7311706/' }
  };
  const link = (from, to, caption, relation = 'cause') => Object.freeze({ from, to, caption, relation });
  function card(id, front, context, back, links, referenceIds) {
    return Object.freeze({ id, front, context, back, links: Object.freeze(links),
      references: Object.freeze(referenceIds.map(id => Object.freeze({ id, ...sources[id] }))) });
  }
  const cases = {
    aldric: { cards: [
      card('aldric-acidos-organicos', 'Como a hipoperfusão pode favorecer a acidose?',
        'Desidratação e esforço: hipoperfusão é uma hipótese, não lactato já dosado.',
        '<p>Se a oferta de oxigênio se torna insuficiente, pode haver acúmulo de lactato. A acidose associada reduz o bicarbonato; <strong>o lactato precisa ser medido</strong>, pois o ânion gap não identifica sua concentração.</p>',
        [link('Oferta de oxigênio insuficiente', 'Acúmulo de lactato', 'pode favorecer, neste contexto')], ['acid_base_achanti_2023']),
      card('aldric-compensacao', 'Por que respirar mais ajuda sem corrigir a causa?',
        'Acidose metabólica com capacidade ventilatória preservada.',
        '<p>A resposta respiratória elimina mais dióxido de carbono (CO₂), reduzindo a PaCO₂ e limitando a queda do pH. <strong>Isso compensa a acidose; não remove sua causa.</strong></p>',
        [link('Acidose metabólica', 'Ventilação ↑ / PaCO₂ ↓', 'resposta compensatória', 'compensation')], ['acid_base_achanti_2023'])
    ] },
    mara: { cards: [
      card('mara-geracao', 'Como o estômago pode gerar alcalose?',
        'Perda persistente de conteúdo gástrico por vômitos.',
        '<p>A perda de ácido clorídrico (HCl) gástrico representa perda de ácido do organismo, favorecendo elevação do bicarbonato sanguíneo. <strong>Essa é a geração da alcalose.</strong></p>',
        [link('Perda gástrica de HCl', 'Bicarbonato sanguíneo ↑', 'geração da alcalose')], ['metabolic_alkalosis_core_curriculum']),
      card('mara-manutencao', 'Por que a alcalose pode persistir depois do vômito?',
        'Depleção de volume, cloreto e potássio.',
        '<p>Esses déficits dificultam a eliminação renal do excesso de bicarbonato. A depleção de cloreto limita sua secreção; a hipocalemia também favorece retenção e geração renal de base. <strong>Manutenção não é o mesmo que geração.</strong></p>',
        [link('Déficit de Cl⁻ e K⁺', 'Eliminação renal de HCO₃⁻ ↓', 'manutenção da alcalose')], ['metabolic_alkalosis_core_curriculum'])
    ] },
    theron: { cards: [
      card('theron-ventilacao', 'Como a hiperventilação eleva o pH?',
        'Hipoxemia aguda; tromboembolismo pulmonar é hipótese a investigar.',
        '<p>Ventilar mais em relação à produção de CO₂ reduz a PaCO₂ e favorece alcalose respiratória. <strong>O padrão não confirma sozinho a causa da hipoxemia.</strong></p>',
        [link('Hiperventilação alveolar', 'PaCO₂ ↓', 'eliminação de CO₂ ↑')], ['acid_base_achanti_2023']),
      card('theron-temporalidade', 'Uma queda discreta de bicarbonato já significa outro distúrbio?',
        'Alcalose respiratória de início agudo.',
        '<p>O tamponamento agudo produz uma pequena queda do bicarbonato. A adaptação renal mais extensa demanda tempo. Compare o achado com a resposta esperada <strong>antes de chamar isso de acidose metabólica associada.</strong></p>',
        [link('Queda aguda da PaCO₂', 'HCO₃⁻ discretamente menor', 'tamponamento agudo', 'compensation')], ['acid_base_achanti_2023'])
    ] },
    vance: { cards: [
      card('vance-perda-intestinal', 'Como a diarreia pode reduzir o bicarbonato?',
        'Perda intestinal importante de base.',
        '<p>A perda fecal de bicarbonato pode gerar acidose metabólica com ânion gap normal e aumento relativo do cloreto. <strong>O padrão identifica um mecanismo, não toda a etiologia da diarreia.</strong></p>',
        [link('Perda intestinal de HCO₃⁻', 'HCO₃⁻ sanguíneo ↓', 'perda de base')], ['acid_base_achanti_2023']),
      card('vance-resposta-renal', 'Como um rim preservado responde à perda de base?',
        'Acidose extrarrenal, sem defeito tubular ou limitação renal relevante.',
        '<p>O rim pode aumentar a excreção de ácido como amônio (NH₄⁺). <strong>Essa resposta depende da função renal</strong> e ajuda a distinguir perda intestinal de um defeito renal de acidificação.</p>',
        [link('Carga ácida com rim preservado', 'Excreção urinária de NH₄⁺ ↑', 'adaptação renal', 'compensation')], ['ckd_metabolic_acidosis_core_2019'])
    ] },
    kael: { cards: [
      card('kael-hipoventilacao', 'O que a sedação pode fazer com o CO₂?',
        'Respiração lenta e superficial após sedação.',
        '<p>Quando a ventilação alveolar cai em relação à produção de CO₂, ele se acumula e a PaCO₂ sobe. <strong>Esse é o mecanismo da acidose respiratória por hipoventilação.</strong></p>',
        [link('Ventilação alveolar ↓', 'Retenção de CO₂', 'eliminação insuficiente')], ['acid_base_achanti_2023']),
      card('kael-resposta-aguda', 'Por que a resposta aguda difere da crônica?',
        'O evento começou há poucas horas.',
        '<p>Inicialmente predominam os tampões, com elevação modesta do bicarbonato. A adaptação renal mais extensa surge com a persistência da hipercapnia. <strong>Não atribua de imediato um bicarbonato muito alto apenas à compensação aguda.</strong></p>',
        [link('Hipercapnia aguda', 'HCO₃⁻ modestamente maior', 'tamponamento inicial', 'compensation')], ['acid_base_achanti_2023'])
    ] },
    vorgath: { cards: [
      card('vorgath-metabolitos', 'Por que metabolizar etilenoglicol aumenta o risco?',
        'Mecanismo de uma exposição a etilenoglicol, se confirmada.',
        '<p>O etilenoglicol é metabolizado em etapas a produtos como glicolato e oxalato. O glicolato contribui para a acidose com ânion gap elevado. <strong>A ingestão suspeita ainda exige identificação e avaliação clínica.</strong></p>',
        [link('Etilenoglicol', 'Metabólitos ácidos', 'metabolização em etapas')], ['extrip_ethylene_glycol']),
      card('vorgath-hiatos', 'Por que os dois hiatos não são intercambiáveis?',
        'O momento da coleta e o metabolismo do álcool mudam os achados.',
        '<p>O álcool original contribui para o hiato osmolar; seus metabólitos ácidos podem aumentar o aniônico. <strong>Hiato osmolar normal não exclui exposição</strong>, especialmente quando o álcool já foi metabolizado.</p>',
        [link('Hiato osmolar', 'Hiato aniônico', 'marcadores distintos ao longo do metabolismo', 'association')], ['extrip_ethylene_glycol'])
    ] },
    selene: { cards: [
      card('selene-cetogenese', 'Como a falta de insulina favorece a cetoacidose?',
        'Cetoacidose diabética com cetonemia documentada no caso.',
        '<p>A deficiência de insulina, com hormônios contrarreguladores, favorece lipólise e produção hepática de cetonas. Seu acúmulo acompanha consumo de bicarbonato e acidose. <strong>Não é a hiperglicemia isolada que define cetoacidose.</strong></p>',
        [link('Insulina insuficiente', 'Cetogênese hepática ↑', 'com ação contrarreguladora')], ['hyperglycemic_crises_consensus_2024']),
      card('selene-potassio', 'K⁺ sérico alto significa estoque corporal alto?',
        'Redistribuição e perdas podem coexistir na cetoacidose.',
        '<p>Não. A menor entrada de K⁺ nas células pode elevar a concentração sérica, enquanto a diurese osmótica causa perdas urinárias. <strong>Concentração no sangue e quantidade total no corpo são medidas diferentes.</strong></p>',
        [link('Insulina insuficiente', 'Entrada celular de K⁺ ↓', 'redistribuição'), link('Diurese osmótica', 'Perda urinária de K⁺', 'déficit corporal')], ['hyperglycemic_crises_consensus_2024'])
    ] },
    edrin: { cards: [
      card('edrin-excrecao-acida', 'Como a doença renal avançada favorece retenção de ácido?',
        'Perda de massa renal funcional.',
        '<p>Os néfrons remanescentes se adaptam, mas a capacidade renal total de eliminar ácido, especialmente como amônio, pode tornar-se insuficiente. <strong>Isso não é simples falha de filtração de H⁺ livre.</strong></p>',
        [link('Capacidade renal de excretar ácido ↓', 'Retenção de ácido', 'adaptação total insuficiente')], ['ckd_metabolic_acidosis_core_2019']),
      card('edrin-albumina', 'Por que albumina baixa pode esconder um ânion gap elevado?',
        'Hipoalbuminemia descrita no caso.',
        '<p>A albumina é um importante ânion não medido. Quando ela cai, o ânion gap basal também tende a cair. <strong>Um valor aparentemente normal pode esconder outros ânions</strong>; interprete-o considerando a albumina.</p>',
        [link('Albumina plasmática ↓', 'Ânion gap basal ↓', 'menos carga aniônica não medida')], ['acid_base_achanti_2023'])
    ] },
    liora: { cards: [
      card('liora-acidificacao-distal', 'Qual é o defeito central da acidose tubular distal?',
        'Hipótese de acidose tubular renal distal no conjunto clínico.',
        '<p>A acidificação distal inadequada limita a excreção de ácido. O pH urinário deve ser integrado à acidose sistêmica e aos demais achados. <strong>Urina alcalina isolada não confirma esse diagnóstico.</strong></p>',
        [link('Defeito de acidificação distal', 'Excreção renal de ácido ↓', 'retenção ácida')], ['palmer_rta_2021']),
      card('liora-perda-potassio', 'Por que pode haver perda de K⁺ na acidose tubular distal?',
        'O mecanismo depende do defeito tubular e do contexto.',
        '<p>Maior entrega distal de sódio, fluxo e ação da aldosterona podem favorecer secreção de K⁺. <strong>Não é uma troca obrigatória e única entre H⁺ e K⁺</strong>, nem o mesmo mecanismo da acidose tubular hipercalêmica.</p>',
        [link('Oferta distal de Na⁺, fluxo e aldosterona', 'Perda renal de K⁺', 'podem contribuir')], ['palmer_rta_2021'])
    ] },
    borius: { cards: [
      card('borius-aldosterona', 'Como menor ação da aldosterona favorece hipercalemia?',
        'Diabetes, doença renal e fármacos tornam essa hipótese plausível.',
        '<p>A deficiência ou resistência à aldosterona pode reduzir a reabsorção distal de sódio e a secreção de potássio. <strong>O contexto sugere acidose tubular tipo 4; não confirma a causa por K⁺ isolado.</strong></p>',
        [link('Ação da aldosterona ↓', 'Secreção distal de K⁺ ↓', 'favorece retenção de potássio')], ['palmer_rta_2021']),
      card('borius-amonio', 'Qual é o elo entre hipercalemia e excreção de ácido?',
        'Mecanismo relevante na acidose tubular hipercalêmica.',
        '<p>O K⁺ elevado pode inibir a produção renal de amônia (NH₃), reduzindo a capacidade de excretar ácido como NH₄⁺. <strong>Menos amônio não exige pH urinário alto.</strong></p>',
        [link('Hipercalemia', 'Produção renal de NH₃ ↓', 'reduz a disponibilidade de tampão urinário')], ['palmer_rta_2021'])
    ] },
    isolde: { cards: [
      card('isolde-ncc', 'O que o cotransportador NCC faz em Gitelman?',
        'Fisiologia da síndrome de Gitelman, ainda uma hipótese clínica neste caso.',
        '<p>O cotransportador de sódio e cloreto (NCC) reabsorve NaCl no túbulo contornado distal. Sua perda de função causa perda renal de sal. <strong>O fenótipo favorece a hipótese, mas há mimetizadores.</strong></p>',
        [link('Função do NCC ↓', 'Perda renal de NaCl', 'túbulo contornado distal')], ['gitelman_kdigo_2017']),
      card('isolde-resposta-secundaria', 'Como a perda de sal se conecta à hipocalemia e à alcalose?',
        'Depleção de sal com resposta hormonal secundária.',
        '<p>A perda renal de sal ativa o sistema renina–angiotensina–aldosterona. Com sódio chegando ao néfron distal, pode aumentar a secreção de K⁺ e H⁺. <strong>Isso difere de excesso primário de aldosterona.</strong></p>',
        [link('Perda renal de sal', 'Resposta de aldosterona ↑', 'ativação secundária'), link('Aldosterona e Na⁺ distal', 'Secreção de K⁺ e H⁺ ↑', 'favorece hipocalemia e alcalose')], ['gitelman_kdigo_2017', 'metabolic_alkalosis_core_curriculum'])
    ] },
    corvin: { cards: [
      card('corvin-retencao-sodio', 'Como excesso de aldosterona pode elevar a pressão?',
        'Hipótese de hiperaldosteronismo primário.',
        '<p>A maior ação mineralocorticoide aumenta a reabsorção renal de sódio, favorecendo expansão do volume e hipertensão. <strong>Hipocalemia não é obrigatória</strong> em todo hiperaldosteronismo primário.</p>',
        [link('Aldosterona em excesso', 'Reabsorção distal de Na⁺ ↑', 'favorece expansão de volume')], ['endocrine_society_primary_aldosteronism_2025']),
      card('corvin-potassio-acido', 'Por que o mesmo processo pode baixar K⁺ e elevar HCO₃⁻?',
        'Efeitos mineralocorticoides no néfron distal.',
        '<p>A ação distal favorece secreção de K⁺ e H⁺, contribuindo para hipocalemia e alcalose. <strong>A relação aldosterona/renina é rastreamento</strong>; sua interpretação depende do contexto e não substitui toda a investigação.</p>',
        [link('Ação mineralocorticoide distal ↑', 'Secreção urinária de K⁺ e H⁺ ↑', 'perda de potássio e ácido')], ['endocrine_society_primary_aldosteronism_2025', 'metabolic_alkalosis_core_curriculum'])
    ] },
    ophelia: { cards: [
      card('ophelia-ventilacao', 'Como o salicilato produz o componente respiratório?',
        'Suspeita de intoxicação com hiperventilação.',
        '<p>O salicilato estimula a ventilação, favorecendo queda da PaCO₂. Pode coexistir acidose metabólica. <strong>Um pH próximo do normal não elimina a combinação.</strong></p>',
        [link('Estímulo ventilatório pelo salicilato', 'PaCO₂ ↓', 'alcalose respiratória')], ['acid_base_achanti_2023', 'acmt_salicylate_2015']),
      card('ophelia-componentes-paralelos', 'A acidose metabólica é compensação da alcalose respiratória?',
        'Dois componentes podem coexistir na intoxicação.',
        '<p>Não. A acidose metabólica associada e a alcalose respiratória são processos distintos. A queda do bicarbonato pode ter mais de uma contribuição. <strong>Um distúrbio não é a causa obrigatória do outro.</strong></p>',
        [link('Acidose metabólica associada', 'Alcalose respiratória', 'componentes simultâneos, não uma sequência causal', 'association')], ['acmt_salicylate_2015'])
    ] },
    helena: { cards: [
      card('helena-hiperventilacao', 'Qual é o efeito da hiperventilação crônica?',
        'A hiperventilação de longa data está documentada no caso de cirrose.',
        '<p>A ventilação aumentada reduz a PaCO₂. Com persistência, a adaptação renal tende a reduzir o bicarbonato. <strong>Não se deve atribuir a hiperventilação da cirrose a um único mediador hormonal.</strong></p>',
        [link('Hiperventilação persistente', 'PaCO₂ ↓', 'componente respiratório')], ['acid_base_achanti_2023']),
      card('helena-dupla-alcalose', 'Por que o bicarbonato pode ficar acima do esperado?',
        'Hiperventilação crônica e uso de diurético coexistem.',
        '<p>Perdas de cloreto e potássio relacionadas ao diurético podem manter uma alcalose metabólica adicional. <strong>A compensação da alcalose respiratória iria na direção de reduzir HCO₃⁻</strong>, não explicar toda elevação.</p>',
        [link('Diurético e déficit de Cl⁻/K⁺', 'Alcalose metabólica adicional', 'mecanismo independente do respiratório')], ['metabolic_alkalosis_core_curriculum', 'acid_base_achanti_2023'])
    ] },
    brann: { cards: [
      card('brann-fermentacao', 'Quem produz D-lactato no intestino curto?',
        'Má absorção de carboidratos, com cólon em continuidade no mecanismo clássico.',
        '<p>Carboidratos não absorvidos podem chegar ao cólon e ser fermentados pela microbiota a D-lactato e outros ácidos. <strong>A carga produzida pode exceder sua depuração.</strong></p>',
        [link('Carboidrato não absorvido no cólon', 'D-lactato pela microbiota', 'fermentação bacteriana')], ['d_lactic_kowlgi_2015']),
      card('brann-ensaio', 'L-lactato normal exclui D-lactato?',
        'Sintomas neurológicos e acidose após carboidratos no intestino curto.',
        '<p>Não. O ensaio rotineiro de L-lactato não mede adequadamente o D-lactato; é necessário exame específico. <strong>Os mecanismos dos sintomas neurológicos não estão completamente esclarecidos</strong>; associação clínica não prova uma via cerebral específica.</p>',
        [link('Resultado de L-lactato', 'Concentração de D-lactato', 'ensaios distintos', 'association')], ['d_lactic_kowlgi_2015'])
    ] },
    nara: { cards: [
      card('nara-adaptacao-cronica', 'De onde vem o bicarbonato alto na hipercapnia crônica?',
        'Retenção crônica de CO₂ já documentada.',
        '<p>A adaptação renal aumenta a conservação e geração de bicarbonato para limitar a acidemia respiratória. <strong>Essa adaptação é mais lenta que uma mudança ventilatória.</strong></p>',
        [link('Hipercapnia persistente', 'Adaptação renal: HCO₃⁻ ↑', 'compensação crônica', 'compensation')], ['acid_base_achanti_2023']),
      card('nara-pos-hipercapnia', 'O que acontece quando o CO₂ cai antes do bicarbonato?',
        'Queda rápida da PaCO₂ após ventilação, com bicarbonato ainda elevado.',
        '<p>A eliminação rápida de CO₂ pode deixar temporariamente elevado o bicarbonato antes adaptado à hipercapnia. <strong>Esse desencontro temporal favorece alcalose pós-hipercapnia</strong>; não significa que o rim produziu toda a base naquele momento.</p>',
        [link('PaCO₂ cai antes de HCO₃⁻', 'Alcalose pós-hipercapnia', 'tempos de adaptação diferentes')], ['acid_base_achanti_2023', 'metabolic_alkalosis_core_curriculum'])
    ] },
    galen: { cards: [
      card('galen-metabolicos-opostos', 'Como dois componentes metabólicos podem se opor?',
        'Vômitos com suspeita de infecção e hipoperfusão; lactato ainda precisa ser medido.',
        '<p>A perda gástrica de ácido favorece alcalose. Se houver acúmulo de ácidos orgânicos, ele favorece acidose com ânion gap elevado. <strong>O resultado líquido pode esconder a presença dos dois.</strong></p>',
        [link('Perda gástrica de HCl', 'Componente alcalótico', 'mecanismo conhecido'), link('Acúmulo de ácidos orgânicos', 'Componente acidótico', 'hipótese a investigar no contexto')], ['metabolic_alkalosis_core_curriculum', 'acid_base_achanti_2023']),
      card('galen-terceiro-componente', 'Onde entra o terceiro componente?',
        'A doença aguda pode adicionar hiperventilação ao quadro metabólico.',
        '<p>Uma PaCO₂ abaixo da compensação esperada sustenta alcalose respiratória adicional. <strong>O pH é o resultado conjunto</strong>: estar próximo do normal não exclui distúrbio misto nem gravidade clínica.</p>',
        [link('Hiperventilação adicional', 'PaCO₂ abaixo da compensação', 'componente respiratório independente')], ['acid_base_achanti_2023'])
    ] },
    maelis: { cards: [
      card('maelis-cloreto', 'Como grande carga de cloreto pode favorecer acidose?',
        'Infusão abundante de solução salina no contexto do caso.',
        '<p>A carga de cloreto em relação ao sódio altera o balanço iônico e pode acompanhar queda do bicarbonato, sem aumento do ânion gap. <strong>O mecanismo não depende simplesmente do pH ácido da bolsa.</strong></p>',
        [link('Carga elevada de cloreto', 'Acidose hiperclorêmica', 'no contexto de grande volume')], ['acid_base_achanti_2023']),
      card('maelis-anidrase', 'O que a acetazolamida faz com o bicarbonato filtrado?',
        'Inibição da anidrase carbônica, mantendo a indicação neurológica fora deste esquema.',
        '<p>A inibição da anidrase carbônica reduz a recuperação tubular de bicarbonato e favorece sua perda urinária. <strong>Rever esse efeito não equivale a suspender automaticamente uma indicação clínica válida.</strong></p>',
        [link('Anidrase carbônica inibida', 'Perda urinária de HCO₃⁻ ↑', 'reabsorção proximal reduzida')], ['palmer_rta_2021', 'acid_base_achanti_2023'])
    ] },
    ivar: { cards: [
      card('ivar-compensacao-renal', 'Como o rim responde à hipoventilação persistente?',
        'Hipoventilação crônica documentada; obesidade isolada não confirma sua causa.',
        '<p>A retenção de CO₂ provoca uma adaptação renal que eleva o bicarbonato. <strong>A duração do distúrbio importa</strong> ao comparar o valor observado com o esperado.</p>',
        [link('Hipoventilação crônica / CO₂ ↑', 'Adaptação renal / HCO₃⁻ ↑', 'compensação crônica', 'compensation')], ['acid_base_achanti_2023']),
      card('ivar-alcalose-associada', 'O diurético pode acrescentar outro processo?',
        'Hipoventilação crônica e diurético coexistem neste caso.',
        '<p>Déficits de cloreto e potássio podem acrescentar alcalose metabólica ao bicarbonato elevado pela adaptação respiratória. <strong>São contribuições distintas</strong>, não uma única compensação sem limite.</p>',
        [link('Diurético e déficit de Cl⁻/K⁺', 'Alcalose metabólica adicional', 'contribuição independente')], ['metabolic_alkalosis_core_curriculum'])
    ] },
    mireth: { cards: [
      card('mireth-transferencia-base', 'Como o dialisato pode elevar o bicarbonato sanguíneo?',
        'Sessão com gradiente favorável à entrada de base.',
        '<p>A transferência de bicarbonato durante a hemodiálise pode elevar sua concentração no sangue e produzir alcalose após a sessão. <strong>O efeito depende do gradiente e da prescrição</strong>; não define um banho universalmente ideal.</p>',
        [link('Dialisato: gradiente de HCO₃⁻', 'HCO₃⁻ sanguíneo ↑', 'transferência de base durante a sessão')], ['park_dialysate_bicarbonate_2020']),
      card('mireth-componente-respiratorio', 'Quando o CO₂ alto pode ser mais que compensação?',
        'Alcalose metabólica com possível limitação ventilatória concomitante.',
        '<p>Hipoventilação retém CO₂. Se a PaCO₂ ultrapassa a resposta esperada à alcalose, investigue componente respiratório adicional. <strong>Sonolência não deve ser atribuída automaticamente a uma única alteração ácido-base.</strong></p>',
        [link('Ventilação alveolar insuficiente', 'Retenção adicional de CO₂', 'possível componente respiratório associado')], ['acid_base_achanti_2023', 'park_dialysate_bicarbonate_2020'])
    ] }
  };
  const motifs = {
    aldric: 'metabolism', mara: 'gut', theron: 'lung', vance: 'gut', kael: 'lung',
    vorgath: 'metabolism', selene: 'metabolism', edrin: 'kidney', liora: 'kidney',
    borius: 'kidney', isolde: 'kidney', corvin: 'kidney', ophelia: 'balance',
    helena: 'balance', brann: 'gut', nara: 'balance', galen: 'balance',
    maelis: 'balance', ivar: 'balance', mireth: 'dialysis'
  };
  Object.entries(cases).forEach(([id, entry]) => {
    entry.motif = motifs[id]; Object.freeze(entry.cards); Object.freeze(entry);
  });
  window.NQChamberClinicalReview = Object.freeze({ schema: 1, cases: Object.freeze(cases) });
})();
