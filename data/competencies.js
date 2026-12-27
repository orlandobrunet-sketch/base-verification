'use strict';
// PED-2 — Mapa de Competências NefroQuest
// Classificação automática por correspondência de palavras-chave (texto normalizado: lowercase + sem acentos NFD).
// Cada categoria tem competências específicas (checadas primeiro) e uma fallback (usada quando nenhuma específica bate).

const NQ_COMPETENCIES = [

  // ──────────────── ÁCIDO-BASE ──────────────────────────────────────
  { id:'ab_disturbio_misto', cat:'acido_base', label:'Distúrbios mistos e ânion gap',
    icon:'⚖️',
    keywords:['disturbio misto','anion gap','ag corrigido','delta-delta','delta gap','triplo disturbio','anion gap aumentado','hiato anionico','aniongap'] },

  { id:'ab_atr', cat:'acido_base', label:'Acidose tubular renal (ATR)',
    icon:'🧪',
    // 'tipo 1'/'tipo 2'/'tipo 4' eram genéricas demais e capturavam Síndrome de
    // Bartter — que cursa com alcalose hipocalêmica, o oposto da acidose
    // hiperclorêmica da ATR. Os tipos agora exigem o contexto de ATR.
    keywords:['acidose tubular','atr ','(atr)','atr tipo','acidose tubular tipo','citrato de potassio','nefrocalcinose','ph urinario','incapaz de acidificar','acidificacao urinaria'] },

  { id:'ab_alcalose', cat:'acido_base', label:'Alcalose metabólica',
    icon:'⬆️',
    // Bartter e Gitelman são tubulopatias perdedoras de sal cujo distúrbio
    // ácido-base é justamente a alcalose metabólica hipocalêmica.
    keywords:['alcalose metabolica','hipocloremia','perda de hcl','sonda nasogastrica','contracao volumetrica','geracao de alcalose','manutencao da alcalose','alcalose hipocloremical','bartter','gitelman'] },

  { id:'ab_gasometria', cat:'acido_base', label:'Interpretar gasometria arterial',
    icon:'🩸', fallback:true,
    keywords:['gasometria','paco2','compensacao esperada','compensacao respiratoria','compensacao metabolica','formula de winter','winter','disturbio primario','excesso de base','hipercapnia','hipocapnia','acidose respiratoria','alcalose respiratoria','hco3'] },

  // ──────────────── ELETRÓLITOS ─────────────────────────────────────
  { id:'el_sodio', cat:'eletrólitos', label:'Distúrbios do sódio',
    icon:'🧂',
    keywords:['hiponatremia','hipernatremia','sodio serico','siadh','diabetes insipidus','aquaporina','vasopressina','desmopressina','osmolalidade','mielinolise','correcao de sodio','velocidade de correcao de sodio','desidratacao hipertonica','intoxicacao hidrica','correcao rapida de sodio'] },

  { id:'el_potassio', cat:'eletrólitos', label:'Distúrbios do potássio',
    icon:'⚡',
    // Bartter e Gitelman entram aqui pelo eixo eletrolítico: são tubulopatias
    // perdedoras de sal que se manifestam como hipocalemia.
    keywords:['hipocalemia','hipercalemia','potassio serico','quelante de potassio','patiromer','ciclosilicato','kayexalate','onda t','bloqueio de membrana com calcio','gluconato de calcio hipercalemia','redistribuicao de potassio','bartter','gitelman'] },

  { id:'el_mineral_osseo', cat:'eletrólitos', label:'Metabolismo mineral e ósseo na DRC',
    icon:'🦴',
    keywords:['fgf23','klotho','hiperparatireoidismo secundario','paratormonio','pth ','calcitriol','vitamina d','osteodistrofia','calcificacao vascular','cinacalcet','sevelamer','quelante de fosforo','rmdo ','mineral osseo','metabolismo osseo'] },

  { id:'el_calcio_fosforo', cat:'eletrólitos', label:'Cálcio, fósforo e magnésio',
    icon:'💊', fallback:true,
    keywords:['hipocalcemia','hipercalcemia','calcio serico','hipofosfatemia','hiperfosfatemia','fosfato serico','magnesio','hipomagnesemia','hipermagnesemia','fosfaturia','calciuria','calcio total','calcio ionizado'] },

  // ──────────────── DIÁLISE ──────────────────────────────────────────
  { id:'di_dp', cat:'dialise', label:'Diálise peritoneal e peritonite',
    icon:'🫙',
    keywords:['dialise peritoneal','dp ','(dp)','peritonite','efluente peritoneal','cateter de tenckhoff','capd','dpac','dpa ','ultrafiltração peritoneal','membrana peritoneal','falha de membrana peritoneal','leucocitos no efluente','ispd','peritoneal'] },

  { id:'di_urgencias', cat:'dialise', label:'Urgências e complicações em diálise',
    icon:'🚨',
    keywords:['hipotensao intradíalítica','hipotensao intra','camibra','embolia gasosa','sindrome de desequilibrio','coagulacao do circuito','reacao de hipersensibilidade dialise','intradialítica','calcifilaxia'] },

  { id:'di_indicacoes', cat:'dialise', label:'Indicações e início da diálise',
    icon:'⏱️',
    keywords:['indicacao de dialise','iniciar dialise','momento de inicio da dialise','criterio de inicio','urgencia dialitica','emergencia dialitica','sobrecarga de volume refrataria','uremia sintomatica'] },

  { id:'di_hemodialise', cat:'dialise', label:'Hemodiálise: adequação e modalidades',
    icon:'🩺', fallback:true,
    keywords:['hemodialise','kt/v','reducao de ureia','adequacao da hemodialise','fistula arteriovenosa','acesso vascular','cateter de hemodialise','bioimpedancia','angulo de fase','hdf ','hemodiafiltração','convince','ultrafiltração','fluxo de sangue'] },

  // ──────────────── GLOMERULAR ──────────────────────────────────────
  { id:'gl_vasculite', cat:'glomerular', label:'Vasculite ANCA e anti-GBM',
    icon:'🔬',
    // 'anca' solto foi REMOVIDA: o classificador usa `includes`, então ela
    // casava dentro de outras palavras — segur[anca], mud[anca], cri[anca].
    // Cinco questões entravam aqui por isso, nenhuma de vasculite: Sparsentana,
    // iSGLT2 na IgAN, APPLAUSE-IgAN, Nefecon e Síndrome Nefrótica infantil.
    // O Mapa apontava fraqueza em vasculite ANCA a quem errou IgA ou nefrótica.
    // As formas abaixo não ocorrem dentro de outra palavra e cobrem as três
    // questões legítimas que dependiam dela.
    keywords:['vasculite','vasculite anca','mpo-anca','pr3-anca','anca positivo','egpa','advocate','avacopan','doenca anti-mbg','pauci-imune','granulomatose com poliangiite','poliangiite microscopica','mpo ','pr3 ','wegener','anti-gbm','anti gbm','goodpasture','rituxvas','rave ','pexivas','rituximabe vasculite','ciclofosfamida vasculite','rins vasculite'] },

  { id:'gl_lupus', cat:'glomerular', label:'Nefrite lúpica',
    icon:'🦋',
    keywords:['nefrite lupica','lupus ','les ','belimumabe','voclosporina','obinutuzumabe','classe iii','classe iv','classe v','biopsia em lupus','anticorpos antinucleares','anti-dsdna','complemento lupus','anifrolumabe','tulip-ln'] },

  { id:'gl_c3g', cat:'glomerular', label:'C3G, MPGN e doenças do complemento',
    icon:'🧬',
    keywords:['c3g','glomerulopatia por c3','mpgn','membranoproliferativ','via alternativa do complemento','eculizumabe','pegcetacoplano','fator h','fator i','c3 nefritico','properidin','fator b','hipocomplementemia','deposito de c3'] },

  { id:'gl_gesf', cat:'glomerular', label:'GESF — glomeruloesclerose segmentar e focal',
    icon:'🎯',
    // 'focal ' saiu: não identificava nenhuma questão de GESF que as outras
    // palavras já não pegassem, e casava com "glomerulonefrite necrosante focal".
    keywords:['gesf','glomeruloesclerose segmentar','justa medular','justamedulares','tip lesion','colapsante','perihilar','fsgs','sparsentan','atrasentan'] },

  { id:'gl_igan', cat:'glomerular', label:'Nefropatia por IgA',
    icon:'💉',
    // Nefecon (budesonida de liberação ileal), sibeprenlimabe/Voyxact
    // (anti-APRIL) e telitacicepte são drogas de IgAN e caíam no balde
    // genérico. VISIONARY e TELIGAN são os ensaios de fase 3 das duas últimas.
    keywords:['nefropatia por iga','nefropatia por imunoglobulina a ','(niga)','iga nefropatia','deposito de iga','testing','nefigard','protect trial','oxford score','hematuria macroscopica recorrente','daptomicina igan','budesonida igan','nefecon','sibeprenlimabe','voyxact','telitacicept','visionary'] },

  { id:'gl_mn', cat:'glomerular', label:'Nefropatia membranosa',
    icon:'🏛️',
    keywords:['nefropatia membranosa','membranosa','anti-pla2r','pla2r','thsd7a','rituximabe membranosa','mentor trial','ciclosporina membranosa'] },

  // Sete questões que o Mapa nunca nomeava. O nome cobre as duas pontas sem
  // afirmar o que não é: MGRS, MIDD e crioglobulinemia tipo I são monoclonais,
  // mas a GN fibrilar é DNAJB9-positiva e majoritariamente POLICLONAL — chamar
  // o conjunto de "gamopatia monoclonal" atribuiria ao médico um conceito
  // errado. "Depósito organizado" é o achado ultraestrutural que une o grupo,
  // e é o termo que o próprio banco usa no título da questão comparativa.
  { id:'gl_deposito_organizado', cat:'glomerular', label:'Depósitos organizados e gamopatia monoclonal',
    icon:'🔗',
    keywords:['mgrs','midd','cadeia leve','crioglobulinemia','imunotactoide','fibrilar','monoclonal'] },

  // Capítulo padrão que não existia no Mapa. 'pos-infecciosa' também alcança
  // "Hipocomplementemia Persistente", já em C3G: a questão é exatamente o
  // diferencial entre GN pós-infecciosa que não resolve e C3G, então pertence
  // aos dois — o classificador é multirrótulo por desenho.
  { id:'gl_gn_infecciosa', cat:'glomerular', label:'GN relacionada à infecção',
    icon:'🦠',
    keywords:['pos-infecciosa','relacionada a infeccao','hcv','estafiloc'] },

  { id:'gl_nefrotico', cat:'glomerular', label:'Síndrome nefrótica e DLM',
    icon:'💧',
    keywords:['sindrome nefrotica','doenca de lesoes minimas','dlm ','sindrome nefrotica infantil','corticoide em nefrotico','remissao nefrotica','recidiva nefrotica','ciclofosfamida nefrotico'] },

  // Imunossupressão deixou de ser tema próprio: nas glomerulopatias ela é
  // parte do tratamento de cada doença, e as drogas foram embutidas nos temas
  // específicos (Nefecon e anti-APRIL em IgAN, pegcetacoplano em C3G, avacopan
  // em vasculite).
  //
  // Este é o fallback da categoria, e o nome anterior mentia sobre o que ele
  // recebe: Aparelho Justaglomerular, Feedback Tubuloglomerular, Cilindros
  // Hemáticos, Proteinúria em fita e Pré-eclâmpsia caíam aqui e eram
  // reportados ao médico como fraqueza em "imunossupressão". O nome agora
  // descreve o balde: diagnóstico e abordagem geral das glomerulopatias.
  { id:'gl_imunossupressao', cat:'glomerular', label:'Glomerulopatias — diagnóstico e abordagem geral',
    icon:'🔎', fallback:true,
    // Fallback não tem keyword consultada: `_nqMatchComps` filtra por
    // `!c.fallback` antes de olhar keyword alguma. Fica vazio para não simular
    // um critério que o classificador nunca aplica.
    keywords:[] },

  // ──────────────── DRC ─────────────────────────────────────────────
  { id:'drc_isglt2_glp1', cat:'drc', label:'iSGLT2 e GLP-1 na DRC',
    icon:'💊',
    keywords:['sglt2','dapagliflozina','empagliflozina','canagliflozina','glp-1','semaglutida','liraglutida','empa-kidney','dapa-ckd','credence','flow estudo','isglt2','sglt-2'] },

  { id:'drc_complicacoes', cat:'drc', label:'Complicações da DRC',
    icon:'⚠️',
    // Oito das onze anteriores eram 'conceito + drc' e não casavam com nada;
    // 61 das 89 questões da categoria caíam no balde genérico. As duas grandes
    // complicações que estavam sem alcance são o distúrbio mineral-ósseo e a
    // anemia (o bloco KDIGO 2026 inteiro, com AEE, HIF-PHI e transfusão).
    //
    // 'esa ' foi REMOVIDA mesmo estando morta: 'esa' casa dentro de palavra
    // ('pesa ' bateria), e é a mesma armadilha de substring que fez 'anca'
    // classificar nefrótica infantil como vasculite. 'aee' é a sigla usada no
    // banco e não ocorre dentro de outra palavra.
    keywords:['anemia da drc','anemia na drc','acidose metabolica','eritropoetina','aee','hif-phi','roxadustat','hemoglobina','transfusao','ferro','saturacao de transferrina','dmo-drc','fgf23','fgf-23','hiperparatireoidismo','calcitriol','vitamina d','quelantes de fosforo','hiperfosfatemia','fosfatase alcalina','calcificacao vascular'] },

  { id:'drc_cardiovascular', cat:'drc', label:'Risco cardiovascular na DRC',
    icon:'❤️',
    // Oito das nove eram 'conceito + drc'. Só 'sharp' vivia, e sozinha.
    keywords:['sharp','estatina','dislipidemia','arni','sacubitril','insuficiencia cardiaca','denervacao'] },

  { id:'drc_farmacologia', cat:'drc', label:'Farmacologia e ajuste de dose na DRC',
    icon:'💉',
    keywords:['finerenona','dose na drc','gadolinio'] },

  { id:'drc_estadiamento', cat:'drc', label:'Estadiamento e progressão da DRC',
    icon:'📊', fallback:true,
    keywords:['estadiamento drc','tfg ','taxa de filtracao glomerular','albuminuria','progressao da drc','kdigo drc','categorias g','categorias a','ckd-epi','cria 2','estadio g','estadio a','proteinuria drc'] },

  // ──────────────── LRA ──────────────────────────────────────────────
  { id:'lra_contraste', cat:'lra', label:'Nefrotoxicidade por contraste e drogas',
    icon:'☠️',
    keywords:['contraste iodado','nefrotoxicidade por contraste','hidratacao pre-contraste','n-acetilcisteina','bicarbonato e contraste','aminoglicosideo','nefrotoxicidade por aminoglicosideo','anfotericina nefrotoxica','cisplatina rim','vancomicina nefrotox'] },

  { id:'lra_shr', cat:'lra', label:'Síndrome hepatorrenal e LRA em cirrose',
    icon:'🫀',
    keywords:['sindrome hepatorenal','shr ','(shr)','hepatorenal','cirrose e lra','midodrina hepatorenal','noradrenalina hepatorenal','terlipressina','albumina cirrose lra'] },

  // 12 de 12 estavam mortas: 'tsr ', 'cvvh ', 'timing dialise lra' e afins não
  // aparecem no texto, que fala em "terapia renal substitutiva" por extenso.
  { id:'lra_terapia', cat:'lra', label:'Terapia renal substitutiva na LRA',
    icon:'🏥',
    keywords:['terapia renal substitutiva','substituicao renal','dose entregue','hipercalemia refrataria','trs de urgencia','dialise de urgencia'] },

  { id:'lra_cardiorrenal', cat:'lra', label:'Síndrome cardiorrenal e congestão',
    icon:'💓',
    keywords:['cardiorrenal','descongestao','congestao venosa','sindrome compartimental abdominal'] },

  { id:'lra_cristais', cat:'lra', label:'Nefropatia por cristais e depósito',
    icon:'💎',
    keywords:['oxalato','hiperoxaluria','nefropatia cristalina','lise tumoral','hiperuricemia','aciclovir','vitamina c e nefropatia'] },

  { id:'lra_tubular', cat:'lra', label:'Lesão tubular aguda: fisiopatologia e sedimento',
    icon:'🔬',
    keywords:['lesao tubular','feedback tubuloglomerular','hipoperfusao','fena','feureia','cilindros leucocitarios','sedimento','poliuria na recuperacao','resposta tubular'] },

  { id:'lra_causas', cat:'lra', label:'Causas e diagnóstico de LRA',
    icon:'🔍', fallback:true,
    keywords:['pre-renal','pos-renal','intrinseca','nta ','necrose tubular','nefrite intersticial aguda','nia ','obstrucao urinaria','isquemia renal','sepse e lra','mioglobina','mioglobinuria','rabdomiolise','lra por','criterio de lra','estadiamento de lra'] },

  // ──────────────── TRANSPLANTE ──────────────────────────────────────
  { id:'tx_rejeicao', cat:'transplante', label:'Rejeição do enxerto',
    icon:'⚔️',
    keywords:['rejeicao','rejeição hiperaguda','rejeição aguda','rejeição cronica','mediada por anticorpo','dsa ','anticorpo especifico do doador','c4d ','banff','nefropatia cronica do enxerto','disfuncao cronica do enxerto'] },

  { id:'tx_infeccao', cat:'transplante', label:'Infecções no transplantado',
    icon:'🦠',
    keywords:['cmv ','citomegalovirus','bk virus','bkv ','poliomavirus','pneumocystis','pcp ','profilaxia pos transplante','infeccao oportunista','toxoplasma tx','fungica tx','candida tx'] },

  { id:'tx_complicacoes', cat:'transplante', label:'Complicações cirúrgicas e metabólicas',
    icon:'🔧',
    keywords:['linfocele','trombose vascular enxerto','estenose da arteria renal','fistula urinaria tx','hematoma peri enxerto','funcao retardada do enxerto','delayed graft function','dgf ','nodat','diabetes pos transplante','hipertensao pos transplante'] },

  // Fallback da categoria. O nome anterior prometia imunossupressão e recebia
  // Xenotransplante Renal, Perfusão Normotérmica e Primeiro Ensaio de Rim
  // Suíno — o médico levava um erro em "imunossupressão" por questão que não
  // era de imunossupressão. Imunossupressão não é tema em si: no transplante o
  // que resta ao balde é transplante renal, e é isso que o nome diz agora.
  { id:'tx_imunossupressao', cat:'transplante', label:'Transplante renal',
    icon:'🫘', fallback:true,
    keywords:[] },

  // ──────────────── NEFROPATIA DIABÉTICA ─────────────────────────────
  { id:'nd_isglt2_glp1', cat:'nefropatia_diabetica', label:'iSGLT2 e GLP-1 na nefropatia diabética',
    icon:'💊',
    keywords:['sglt2 diabet','dapagliflozina diabet','empagliflozina diabet','semaglutida diabet','glp-1 diabet','empa-kidney','dapa-ckd','credence','flow estudo','liraglutida diabet','nefroprotecao sglt2'] },

  { id:'nd_controle_pa', cat:'nefropatia_diabetica', label:'Controle de PA e SRAA na ND',
    icon:'❤️',
    // As dez keywords anteriores seguiam o padrão "conceito + sufixo de
    // categoria" ('ieca diabet', 'sraa diabet') e nenhuma casava com uma linha
    // sequer das 21 questões da categoria: o tema aparecia no Mapa e nunca era
    // alcançado. Estas foram verificadas uma a uma contra o banco real.
    // Finerenona é antagonista não esteroidal do receptor mineralocorticoide —
    // eixo SRAA, que é o que este tema declara medir. FIDELIO e FIGARO são os
    // dois ensaios de desfecho renal e cardiovascular da droga.
    keywords:['finerenona','fidelio','figaro','ieca','bra '] },

  { id:'nd_patofisiologia', cat:'nefropatia_diabetica', label:'Patofisiologia e diagnóstico da ND',
    icon:'🔬', fallback:true,
    keywords:['nefropatia diabetica','microalbuminuria diabet','macroalbuminuria','historia natural da nd','hiperfiltração glomerular','hipertrofia glomerular','expansao mesangial','kimmelstiel','estadio da nd'] },

  // ──────────────── GENÉTICA ─────────────────────────────────────────
  { id:'gen_pkd', cat:'genetica', label:'Doença policística renal',
    icon:'🫐',
    keywords:['polici','pkd ','pkd1','pkd2','adpkd','arpkd','tolvaptan','cisto renal hereditario','rim policistico','hepatica policistica'] },

  { id:'gen_alport', cat:'genetica', label:'Síndrome de Alport',
    icon:'🧬',
    keywords:['alport','col4a','colageno iv','hematuria familiar','gene col4','surdez e hematuria'] },

  { id:'gen_fabry', cat:'genetica', label:'Doença de Fabry',
    icon:'🔴',
    keywords:['fabry','alfa-galactosidase','globotriaosilceramida','gl3 ','angioqueratoma','acroparestesia','terapia de reposicao enzimatica agalsidase','migalastat'] },

  { id:'gen_outras', cat:'genetica', label:'Outras doenças genéticas renais',
    icon:'🧬', fallback:true,
    keywords:['nefronoftise','bardet-biedl','tuberosa','angiomiolipoma','von hippel','nail-patella','ciliopatia','mutacao genetica','hereditaria','genetica renal','sequenciamento genetico','genotipo renal','variante genetica'] },

  // ──────────────── HIPERTENSÃO ──────────────────────────────────────
  { id:'ha_crise', cat:'hipertensao', label:'Emergência e urgência hipertensiva',
    icon:'🚨',
    keywords:['emergencia hipertensiva','urgencia hipertensiva','hipertensao maligna','crise hipertensiva','nitroprussiato','labetalol ev','nicardipina ev','papiledem','microangiopatia trombotica hipertensiva','encefalopatia hipertensiva'] },

  // Keywords reescritas contra o texto real das questões. As anteriores eram
  // compostas do tipo "conceito + sufixo de categoria" ('ieca hipertensao',
  // 'amlodipina ha') que não ocorrem em prosa clínica: 11 de 11 estavam mortas.
  { id:'ha_tratamento', cat:'hipertensao', label:'Tratamento anti-hipertensivo e resistência',
    icon:'💊',
    keywords:['hipertensao resistente','quarta droga','pseudorresistencia','aparente resistente','espironolactona','finerenona','clortalidona','bloqueio duplo','denervacao renal','apneia obstrutiva do sono','anti-hipertensivo','bloqueio do sraa','amlodipina','tiazidico'] },

  { id:'ha_renovascular', cat:'hipertensao', label:'Hipertensão renovascular',
    icon:'🩻',
    keywords:['renovascular','estenose de arteria renal','arteria renal','displasia fibromuscular','revascularizacao','duplex','sopro abdominal','estenose bilateral','aterosclerotica de arteria'] },

  { id:'ha_secundaria', cat:'hipertensao', label:'Hipertensão secundária endócrina',
    icon:'🧬',
    keywords:['hiperaldosteronismo','aldosterona','feocromocitoma','triagem de hipertensao secundaria','relacao aldosterona'] },

  { id:'ha_metas', cat:'hipertensao', label:'Metas de PA na DRC',
    icon:'🎯', fallback:true,
    keywords:['meta de pa','alvo de pa','pas < ','pad < ','mmhg','reducao de pa','bproad','sprint','kdigo pa','controle de pa','pressao arterial alvo','pas abaixo'] },

  // ──────────────── FARMACOLOGIA ─────────────────────────────────────
  { id:'farm_nefrotoxicos', cat:'farmacologia', label:'Agentes nefrotóxicos',
    icon:'☠️',
    keywords:['nefrotoxicidade','nefrotoxica','aminoglicosideo','anfotericina','aines farm','ibuprofeno farm','diclofenac farm','naproxeno','cisplatina','metotrexato renal','litio renal','colistina farm','vancomicina nefrotox','contraste farm'] },

  // 'Imunossupressores: uso e toxicidade' foi REMOVIDO pelo mesmo critério dos
  // outros dois: imunossupressão não é tema em si. Onde a droga importa, ela
  // pertence à doença — toxicidade do tacrolimo está em transplante, as drogas
  // de IgAN e C3G estão nos seus temas glomerulares. O tema também nunca teve
  // conteúdo próprio: nenhuma das 37 questões de farmacologia é de
  // imunossupressor.
  { id:'farm_ajuste_renal', cat:'farmacologia', label:'Ajuste de dose em DRC e diálise',
    icon:'⚖️', fallback:true,
    keywords:['ajuste de dose','dose em drc','dose em dialise','metformina farm','insulina na drc','anticoagulante na drc','heparina drc','antibiotico em hemodialise','dose pos-hd','monitoramento farmacocinetico','ajuste renal'] },

  // ──────────────── LITÍASE ──────────────────────────────────────────
  { id:'lit_prevencao', cat:'litíase', label:'Prevenção e tratamento da litíase',
    icon:'🚫',
    keywords:['prevencao de calculo','recorrencia de calculo','tiazidico litiase','hidroclorotiazida litiase','citrato de potassio litiase','alopurinol litiase','alcalinizacao urinaria','nostone','dieta para litiase','expulsao do calculo'] },

  { id:'lit_tipos', cat:'litíase', label:'Tipos de cálculos e diagnóstico',
    icon:'💎', fallback:true,
    keywords:['calculo renal','nefrolitiase','oxalato de calcio','fosfato de calcio calculo','acido urico calculo','estruvita','cistinuria','calculo de cistina','composicao do calculo','tomografia calculo','hipercalciuria','hiperuricosuria','colica renal'] },

  // ──────────────── INFECÇÃO ─────────────────────────────────────────
  { id:'inf_itu', cat:'infeccao', label:'ITU, pielonefrite e bacteriúria',
    icon:'🦠', fallback:true,
    keywords:['itu ','infeccao urinaria','pielonefrite','cistite','bacteriuria assintomatica','uropatogeno','profilaxia itu','nitrofurantoina','fosfomicina','mrsa dialise','escherichia coli','infeccao do trato urinario'] },

  // ──────────────── NEFROLOGIA GERAL ─────────────────────────────────
  { id:'ng_biopsia', cat:'nefrologia_geral', label:'Biópsia renal e histopatologia',
    icon:'🔬',
    keywords:['biopsia renal','tecnica de biopsia','amostras corticais','imunofluorescencia','microscopia eletronica','imunohistoquimica','indicacao de biopsia','complicacao de biopsia','glomérulos na biopsia','microscopia optica biopsia'] },

  { id:'ng_tubular', cat:'nefrologia_geral', label:'Doenças tubulointersticiais',
    icon:'🧬',
    // Mesmo defeito: nenhuma das nove anteriores casava com as 24 questões da
    // categoria. 'cilindros' foi testada e descartada — captura também
    // "Biópsia Renal — Quando o Resultado Muda a Conduta", que é sobre
    // indicação de biópsia, não sobre doença tubular. 'cast nephropathy'
    // alcança a mesma questão de cilindros sem levar a outra junto.
    keywords:['tubulointersticial','acido aristoloquico','cast nephropathy','medula renal'] },

  { id:'ng_semiologia', cat:'nefrologia_geral', label:'Semiologia renal e propedêutica',
    icon:'🩺', fallback:true,
    keywords:['semiologia renal','historia clinica renal','exame fisico renal','fena ','feua ','cilindro urinario','acantocito','dismorfismo eritrocitario','creatinina urinaria','depuracao de creatinina','proteinuria na semiologia','microalbuminuria semiologia'] },

  // ──────────────── UTI ──────────────────────────────────────────────
  { id:'uti_lra', cat:'uti', label:'LRA e TRS no paciente crítico',
    icon:'🏥', fallback:true,
    keywords:[] },

  // ──────────────── ONCOLOGIA RENAL ───────────────────────────────────
  { id:'onco_renal', cat:'oncologia_renal', label:'Neoplasias renais e rim no mieloma',
    icon:'🎗️', fallback:true,
    keywords:['rim do mieloma','cast nephropathy','mieloma multiplo rim','paraproteina','cadeia leve','bence-jones','carcinoma de celulas renais','tumor de wilms','nefrectomia','doenca paraproteinemica'] },

  // Refinamentos para os registros que ainda cairiam na categoria geral.
  // Mantêm a ordem e os identificadores anteriores. Nenhum histórico é regravado.
  { id:'di_acesso', cat:'dialise', label:'Acesso vascular para hemodiálise',
    icon:'🩸', refinement:true,
    keywords:['isquemia da mao','fluxo do acesso','cateter de hemodialise','acesso vascular','mao fria durante a hemodialise','braco do acesso','enxerto arteriovenoso'] },

  { id:'di_tecnica', cat:'dialise', label:'Dose e modalidades de terapia dialítica',
    icon:'⚙️', refinement:true,
    keywords:['hemodiafiltracao','hdf ','terapia renal substitutiva continua','terapia continua','dose entregue','dialise incremental'] },

  { id:'drc_avaliacao', cat:'drc', label:'Estimativa da filtração glomerular',
    icon:'🔬', refinement:true,
    keywords:['cistatina','ckd-epi','estimativas de filtracao','estimativa da filtracao'] },

  { id:'tx_doacao', cat:'transplante', label:'Doação e preservação do órgão',
    icon:'🤝', refinement:true,
    keywords:['doador vivo','doacao renal','potencial doador','doacao programada','doacao em vida','perfusao normotermica','perfusao hipotermica','morte encefalica','oferta de um rim','central de transplantes'] },

  { id:'tx_urologia', cat:'transplante', label:'Aspectos urológicos e vasculares do transplante',
    icon:'🩻', refinement:true,
    keywords:['hidronefrose','anuria ','multiplas arterias','complicacao vascular','dilatacao do sistema coletor','dilatacao persistente do sistema coletor','arterial do enxerto','abaulamento na regiao do enxerto','jato fraco'] },

  { id:'tx_lista', cat:'transplante', label:'Avaliação do candidato e lista de espera',
    icon:'🗂️', refinement:true,
    keywords:['pre-transplante','candidatos priorizados','lista de transplante','lista de espera','avaliacao do candidato','antes da inscricao','fila de transplante','lista renal'] },

  { id:'tx_compatibilidade', cat:'transplante', label:'Compatibilidade e risco imunológico',
    icon:'🧬', refinement:true,
    keywords:['histocompatibilidade','prova cruzada','crossmatch','alorreconhecimento','painel de anticorpos','receptora sensibilizada','avaliacao imunologica'] },

  { id:'farm_anticoagulacao', cat:'farmacologia', label:'Anticoagulação em nefrologia',
    icon:'🩸', refinement:true,
    keywords:['anticoagulante','anticoagulacao','apixabana','dabigatrana'] },

  { id:'inf_alta', cat:'infeccao', label:'Infecção renal e pielonefrite',
    icon:'🦠', refinement:true,
    keywords:['pielonefrite','gas no parenquima','infeccao renal','dor lombar febril','inflamacao renal destrutiva'] },

  { id:'inf_baixa', cat:'infeccao', label:'Infecção urinária baixa e bacteriúria',
    icon:'🦠', refinement:true,
    keywords:['bacteriuria assintomatica','cistite','infeccao urinaria baixa','disuria','urocultura positiva'] },

  { id:'ng_urologia', cat:'nefrologia_geral', label:'Avaliação urológica e distúrbios da micção',
    icon:'🔍', refinement:true,
    keywords:['jato urinario','retencao urinaria','escapes urinarios','perdas urinarias','incapacidade subita de urinar','sintomas urinarios','refluxo vesicoureteral','dilatacao ureteral','laceracao renal'] },

  { id:'ng_urina', cat:'nefrologia_geral', label:'Urina e proteinúria',
    icon:'🧪', refinement:true,
    keywords:['proteinuria ortostatica','sedimento urinario','sedimento apos','sangue na fita','fita e urocultura','coleta urinaria','fita reagente'] },

  { id:'uti_choque', cat:'uti', label:'Choque e avaliação hemodinâmica',
    icon:'❤️', refinement:true,
    keywords:['choque septico','hipoperfusao','meta pressorica','noradrenalina'] },

  { id:'onco_massas', cat:'oncologia_renal', label:'Massas e lesões císticas',
    icon:'🔎', refinement:true,
    keywords:['angiomiolipoma','carcinoma de celulas renais','massa renal','massa em rim','massa cistica','lesao cistica','bosniak','tumor papilifero'] },

  { id:'onco_monoclonal', cat:'oncologia_renal', label:'Mieloma e proteínas monoclonais',
    icon:'🧬', refinement:true,
    keywords:['mieloma','cadeias leves','componente monoclonal','gamopatia monoclonal'] },

];

// ── Normalizador: minúsculas + sem acentos ───────────────────────────────────
function _nqNorm(str) {
  return (str || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

// ── Índice qid → [compId, ...] (construído lazily) ──────────────────────────
var _nqCompIndex = null;

// ── Casamento de palavra-chave ────────────────────────────────────────────────
// Era `text.includes(kw)`, com dois defeitos conhecidos (NQ-10, conserto A):
// - pedaço de palavra: 'rave ' (o estudo RAVE) casava dentro de "grave",
//   e 'dose na drc' dentro de "acidose na drc";
// - negação: "não iniciou terapia renal substitutiva" contava como TRS.
// Agora o início da palavra-chave precisa coincidir com o início de uma
// palavra do texto. O fim só é exigido quando a palavra-chave foi escrita com
// espaço no final ('atr ', 'pth ', 'dp ') — sem ele, ela é radical de
// propósito ('tolvaptan' → "tolvaptana", 'polici' → "policística").
// Uma ocorrência precedida, em até duas palavras, por negação ("sem", "não é",
// "ausência de") não conta; "qual NÃO é causa de hipocalemia" continua
// sendo sobre hipocalemia, porque o "não" está a três palavras.
var _NQ_NEGACOES = ['nao', 'sem', 'nega', 'negou', 'ausencia', 'afastada', 'afastado', 'descartada', 'descartado', 'excluida', 'excluido'];

function _nqNegado(text, i) {
  var antes = text.slice(Math.max(0, i - 40), i).split(/[^a-z0-9]+/).filter(Boolean).slice(-2);
  return antes.some(function(w) { return _NQ_NEGACOES.indexOf(w) >= 0; });
}

function _nqCasa(text, kw) {
  var bruto = _nqNorm(kw);
  var k = bruto.trim();
  if (!k) return false;
  var alnum = /[a-z0-9]/;
  var fimEstrito = /\s$/.test(bruto) || !/[a-z]/.test(k[k.length - 1]);
  for (var i = text.indexOf(k); i >= 0; i = text.indexOf(k, i + 1)) {
    var antes = i > 0 ? text[i - 1] : '';
    var depois = text[i + k.length] || '';
    var inicioOk = !alnum.test(k[0]) || !alnum.test(antes);
    var fimOk = !fimEstrito || !alnum.test(k[k.length - 1]) || !alnum.test(depois);
    if (inicioOk && fimOk && !_nqNegado(text, i)) return true;
  }
  return false;
}

function _nqMatchComps(text, cat) {
  // `text` já chega normalizado por _nqNorm (sem acentos), então a keyword
  // precisa passar pela mesma normalização — senão toda keyword acentuada é
  // letra morta. Custava 12 keywords, entre elas as duas de hipotensão
  // intradialítica e as três de rejeição do enxerto.
  var specific = NQ_COMPETENCIES.filter(function(c) {
    return c.cat === cat && !c.fallback && !c.refinement && c.keywords.some(function(kw) { return _nqCasa(text, kw); });
  });
  if (specific.length > 0) return specific.map(function(c) { return c.id; });
  // Só refina quando nenhuma competência específica já foi identificada.
  // Uma resposta antes genérica continua gerando uma única atribuição.
  var refinement = NQ_COMPETENCIES.find(function(c) {
    return c.cat === cat && c.refinement && c.keywords.some(function(kw) { return _nqCasa(text, kw); });
  });
  if (refinement) return [refinement.id];
  var fb = NQ_COMPETENCIES.find(function(c) { return c.cat === cat && c.fallback; });
  return fb ? [fb.id] : [];
}

function _nqIndexArr(arr) {
  (arr || []).forEach(function(t) {
    var qid = t.qid || t.id;
    if (!qid || _nqCompIndex[qid]) return;
    var text = _nqNorm((t.t || '') + ' ' + (t.q || ''));
    var cat  = t.cat || t.c || '';
    _nqCompIndex[qid] = _nqMatchComps(text, cat);
  });
}

// Chamado após topics.js carregar (em game.js _loadTopics onload)
function nqBuildCompIndex() {
  _nqCompIndex = {};
  if (typeof topics !== 'undefined') _nqIndexArr(topics);
  if (typeof RAPID_QUIZ_QUESTIONS !== 'undefined') _nqIndexArr(RAPID_QUIZ_QUESTIONS);
}

// Retorna array de comp IDs para um qid (índice deve ter sido construído)
function nqGetCompIds(qid) {
  return (_nqCompIndex && _nqCompIndex[qid]) || [];
}

// Classifica por texto livre (para questões sem qid, ex: minigame ácido-base)
function nqClassifyText(text, cat) {
  return _nqMatchComps(_nqNorm(text), cat || '');
}

// ── Persistência de stats de competência (persiste entre jogos) ─────────────
var NQ_COMP_STATS_KEY = 'nefroquest-comp-stats';

// Competency records follow the explicitly selected journey domain.
// The taxonomy and classification rules remain the authoritative data above.
function nqCompProgressStorage() {
  if (typeof window.nqProgressStorage === 'function') return window.nqProgressStorage();
  if (window.NQPilot?.active) throw new Error('Pilot progress storage unavailable');
  return localStorage;
}

function nqGetCompStats() {
  try {
    var parsed = JSON.parse(nqCompProgressStorage().getItem(NQ_COMP_STATS_KEY) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  }
  catch (e) { return {}; }
}

function nqSaveCompStats(stats) {
  try { nqCompProgressStorage().setItem(NQ_COMP_STATS_KEY, JSON.stringify(stats)); } catch (e) {}
}

// Registra uma resposta e atualiza stats da(s) competência(s) da questão
function nqRecordAnswer(qid, isCorrect, cat, questionText) {
  var ids = nqGetCompIds(qid);
  if (!ids || ids.length === 0) ids = nqClassifyText(questionText, cat);
  if (!ids || ids.length === 0) return;
  var stats = nqGetCompStats();
  ids.forEach(function(id) {
    if (!stats[id] || typeof stats[id] !== 'object' || Array.isArray(stats[id])) stats[id] = { c: 0, t: 0 };
    stats[id].c = Number.isFinite(Number(stats[id].c)) ? Math.max(0, Math.trunc(Number(stats[id].c))) : 0;
    stats[id].t = Number.isFinite(Number(stats[id].t)) ? Math.max(0, Math.trunc(Number(stats[id].t))) : 0;
    stats[id].c = Math.min(stats[id].c, stats[id].t);
    stats[id].t++;
    if (isCorrect) stats[id].c++;
  });
  nqSaveCompStats(stats);
}

// Retorna nível de domínio: 'none' | 'progress' | 'mastered'
function nqDomainLevel(stat) {
  if (!stat || stat.t < 3) return 'none';
  if (stat.t >= 5 && (stat.c / stat.t) >= 0.70) return 'mastered';
  return 'progress';
}

// Labels de categorias para a UI
var NQ_CAT_LABELS = {
  'acido_base':         '⚗️ Ácido-Base',
  'eletrólitos':        '⚡ Eletrólitos',
  'dialise':            '🩺 Diálise',
  'glomerular':         '🔬 Glomerular',
  'drc':                '📊 DRC',
  'lra':                '⚡ LRA',
  'transplante':        '🏥 Transplante',
  'nefropatia_diabetica':'🍬 Nefropatia Diabética',
  'genetica':           '🧬 Genética',
  'hipertensao':        '❤️ Hipertensão',
  'farmacologia':       '💊 Farmacologia',
  'litíase':            '💎 Litíase',
  'infeccao':           '🦠 Infecção',
  'nefrologia_geral':   '🩺 Nefrologia Geral',
  'uti':                '🏥 UTI',
  'oncologia_renal':    '🎗️ Oncologia Renal',
};

// Ordem de exibição das categorias no dashboard
var NQ_CAT_ORDER = [
  'drc','glomerular','dialise','lra','transplante','eletrólitos',
  'acido_base','nefropatia_diabetica','hipertensao','farmacologia',
  'genetica','litíase','infeccao','nefrologia_geral','uti','oncologia_renal'
];
