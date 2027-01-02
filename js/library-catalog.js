// NefroQuest — publication identity and stable scroll aliases.
// Presentation only: differing medical payloads keep their own key and access.
// The two aliases were checked across all 8 non-title fields; no array is edited.
(function (root) {
  'use strict';
  const WORKS = [
    {
      "id": "evolve_2012",
      "pmid": "23121374",
      "source": "https://pubmed.ncbi.nlm.nih.gov/23121374/",
      "members": [
        {
          "key": "evolve_trial",
          "title": "Chertow GM et al. — EVOLVE (NEJM 2012)",
          "source": "N Engl J Med 2012;367(26):2482-2494",
          "year": 2012,
          "url": "https://www.nejm.org/doi/full/10.1056/NEJMoa1205624"
        },
        {
          "key": "__art_174",
          "title": "Effect of cinacalcet on cardiovascular disease in patients undergoing dialysis",
          "source": "N Engl J Med. 2012;367(26):2482-94. DOI: 10.1056/NEJMoa1205624",
          "year": 2012,
          "url": "https://pubmed.ncbi.nlm.nih.gov/23121374/"
        }
      ]
    },
    {
      "id": "iskdc_1978",
      "pmid": "713276",
      "source": "https://pubmed.ncbi.nlm.nih.gov/713276/",
      "members": [
        {
          "key": "tarshish_nephrotic_ISKDC",
          "title": "ISKDC — Predição histológica na síndrome nefrótica infantil (1978)",
          "source": "Kidney Int. 1978;13:159–165. DOI: 10.1038/ki.1978.23",
          "year": 1978,
          "url": "https://pubmed.ncbi.nlm.nih.gov/713276/"
        },
        {
          "key": "__art_102",
          "title": "Nephrotic syndrome in children: prediction of histopathology from clinical and laboratory characteristics at time of diagnosis. A report of the International Study of Kidney Disease in Children",
          "source": "Kidney Int. 1978;13(2):159-65. DOI: 10.1038/ki.1978.23",
          "year": 1978,
          "url": "https://pubmed.ncbi.nlm.nih.gov/713276/"
        }
      ]
    },
    {"id":"estudo_find_ckd_2026","source":"https://pubmed.ncbi.nlm.nih.gov/42246672/","members":[{"key":"find_ckd_2026","title":"FIND-CKD 2026 — Finerenone in Persons with Chronic Kidney Disease without Diabetes","source":"N Engl J Med 2026 · PMID 42246672","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/42246672/"},{"key":"__art_433","title":"Finerenone in Persons with Chronic Kidney Disease without Diabetes","source":"N Engl J Med 2026 · PMID 42246672","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/42246672/"}]},
    {"id":"estudo_confidence_trial_2025","source":"https://pubmed.ncbi.nlm.nih.gov/40470996/","members":[{"key":"confidence_trial_2025","title":"CONFIDENCE 2025 — Finerenone with Empagliflozin in Chronic Kidney Disease and Type 2 Diabetes","source":"N Engl J Med 2025 · PMID 40470996","year":2025,"url":"https://www.nejm.org/doi/full/10.1056/NEJMoa2410659"},{"key":"__art_434","title":"Finerenone with Empagliflozin in Chronic Kidney Disease and Type 2 Diabetes","source":"N Engl J Med 2025 · PMID 40470996","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40470996/"}]},
    {"id":"estudo_baxhtn_2025","source":"https://pubmed.ncbi.nlm.nih.gov/40888730/","members":[{"key":"baxhtn_2025","title":"BaxHTN 2025 — Efficacy and Safety of Baxdrostat in Uncontrolled and Resistant Hypertension","source":"N Engl J Med 2025 · PMID 40888730","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40888730/"},{"key":"__art_435","title":"Efficacy and Safety of Baxdrostat in Uncontrolled and Resistant Hypertension","source":"N Engl J Med 2025 · PMID 40888730","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40888730/"}]},
    {"id":"estudo_smartc_egfr_uacr_2026","source":"https://pubmed.ncbi.nlm.nih.gov/41203232/","members":[{"key":"smartc_egfr_uacr_2026","title":"SMART-C 2026 — SGLT2 Inhibitors and Kidney Outcomes by Glomerular Filtration Rate and Albuminuria: A Meta-Analysis","source":"JAMA 2026 · PMID 41203232","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/41203232/"},{"key":"__art_436","title":"SGLT2 Inhibitors and Kidney Outcomes by Glomerular Filtration Rate and Albuminuria: A Meta-Analysis","source":"JAMA 2026 · PMID 41203232","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/41203232/"}]},
    {"id":"estudo_mann_semaglutide_pool_2026","source":"https://pubmed.ncbi.nlm.nih.gov/42567173/","members":[{"key":"mann_semaglutide_pool_2026","title":"SELECT, FLOW e SOUL 2026 — Effect of semaglutide on kidney outcomes in the SELECT, FLOW, and SOUL trials: a prespecified pooled analysis","source":"Lancet Diabetes Endocrinol 2026 · PMID 42567173","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/42567173/"},{"key":"__art_437","title":"Effect of semaglutide on kidney outcomes in the SELECT, FLOW, and SOUL trials: a prespecified pooled analysis","source":"Lancet Diabetes Endocrinol 2026 · PMID 42567173","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/42567173/"}]},
    {"id":"estudo_origin3_final_2026","source":"https://pubmed.ncbi.nlm.nih.gov/42911181/","members":[{"key":"origin3_final_2026","title":"ORIGIN 3 2026 — Atacicept in IgA Nephropathy - Phase 3 Trial Final Efficacy Analysis","source":"N Engl J Med 2026 · PMID 42911181","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/42911181/"},{"key":"__art_438","title":"Atacicept in IgA Nephropathy - Phase 3 Trial Final Efficacy Analysis","source":"N Engl J Med 2026 · PMID 42911181","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/42911181/"}]},
    {"id":"estudo_alchemist_hd_2025","source":"https://pubmed.ncbi.nlm.nih.gov/40818851/","members":[{"key":"alchemist_hd_2025","title":"ALCHEMIST 2025 — Spironolactone in patients on chronic haemodialysis at high risk of adverse cardiovascular outcomes (ALCHEMIST): a multicentre, double-blind, randomised, placebo-controlled trial and updated meta-analysis","source":"Lancet 2025 · PMID 40818851","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40818851/"},{"key":"__art_439","title":"Spironolactone in patients on chronic haemodialysis at high risk of adverse cardiovascular outcomes (ALCHEMIST): a multicentre, double-blind, randomised, placebo-controlled trial and updated meta-analysis","source":"Lancet 2025 · PMID 40818851","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40818851/"}]},
    {"id":"estudo_achieve_dialysis_2025","source":"https://pubmed.ncbi.nlm.nih.gov/40818850/","members":[{"key":"achieve_dialysis_2025","title":"ACHIEVE 2025 — Spironolactone versus placebo in patients undergoing maintenance dialysis (ACHIEVE): an international, parallel-group, randomised controlled trial","source":"Lancet 2025 · PMID 40818850","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40818850/"},{"key":"__art_440","title":"Spironolactone versus placebo in patients undergoing maintenance dialysis (ACHIEVE): an international, parallel-group, randomised controlled trial","source":"Lancet 2025 · PMID 40818850","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40818850/"}]},
    {"id":"estudo_pisces_study","source":"https://pubmed.ncbi.nlm.nih.gov/41201837/","members":[{"key":"pisces_study","title":"PISCES 2026 — Fish-Oil Supplementation and Cardiovascular Events in Patients Receiving Hemodialysis","source":"N Engl J Med 2026 · PMID 41201837","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/41201837/"},{"key":"__art_441","title":"Fish-Oil Supplementation and Cardiovascular Events in Patients Receiving Hemodialysis","source":"N Engl J Med 2026 · PMID 41201837","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/41201837/"}]},
    {"id":"estudo_bicaricu2_2025","source":"https://pubmed.ncbi.nlm.nih.gov/41159812/","members":[{"key":"bicaricu2_2025","title":"BICARICU-2 2025 — Sodium Bicarbonate for Severe Metabolic Acidemia and Acute Kidney Injury: The BICARICU-2 Randomized Clinical Trial","source":"JAMA 2025 · PMID 41159812","year":2025,"url":"https://jamanetwork.com/journals/jama/fullarticle/2840824"},{"key":"__art_442","title":"Sodium Bicarbonate for Severe Metabolic Acidemia and Acute Kidney Injury: The BICARICU-2 Randomized Clinical Trial","source":"JAMA 2025 · PMID 41159812","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/41159812/"}]},
    {"id":"estudo_liberate_d_2026","source":"https://pubmed.ncbi.nlm.nih.gov/41201895/","members":[{"key":"liberate_d_2026","title":"LIBERATE-D 2026 — A Conservative Dialysis Strategy and Kidney Function Recovery in Dialysis-Requiring Acute Kidney Injury: The Liberation From Acute Dialysis (LIBERATE-D) Randomized Clinical Trial","source":"JAMA 2026 · PMID 41201895","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/41201895/"},{"key":"__art_443","title":"A Conservative Dialysis Strategy and Kidney Function Recovery in Dialysis-Requiring Acute Kidney Injury: The Liberation From Acute Dialysis (LIBERATE-D) Randomized Clinical Trial","source":"JAMA 2026 · PMID 41201895","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/41201895/"}]},
    {"id":"estudo_optpress_2025","source":"https://pubmed.ncbi.nlm.nih.gov/40358717/","members":[{"key":"optpress_2025","title":"OPTPRESS 2025 — Efficacy of targeting high mean arterial pressure for older patients with septic shock (OPTPRESS): a multicentre, pragmatic, open-label, randomised controlled trial","source":"Intensive Care Med 2025 · PMID 40358717","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40358717/"},{"key":"__art_444","title":"Efficacy of targeting high mean arterial pressure for older patients with septic shock (OPTPRESS): a multicentre, pragmatic, open-label, randomised controlled trial","source":"Intensive Care Med 2025 · PMID 40358717","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40358717/"}]},
    {"id":"estudo_bigpak2_2025","source":"https://pubmed.ncbi.nlm.nih.gov/41242333/","members":[{"key":"bigpak2_2025","title":"BigpAK-2 2025 — A preventive care strategy to reduce moderate or severe acute kidney injury after major surgery (BigpAK-2); a multinational, randomised clinical trial","source":"Lancet 2025 · PMID 41242333","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/41242333/"},{"key":"__art_445","title":"A preventive care strategy to reduce moderate or severe acute kidney injury after major surgery (BigpAK-2); a multinational, randomised clinical trial","source":"Lancet 2025 · PMID 41242333","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/41242333/"}]},
    {"id":"estudo_applause_igan_24m_2026","source":"https://pubmed.ncbi.nlm.nih.gov/41910396/","members":[{"key":"applause_igan_24m_2026","title":"APPLAUSE-IgAN 2026 — Iptacopan in IgA Nephropathy - Final 24-Month Data","source":"N Engl J Med 2026 · PMID 41910396","year":2026,"url":"https://www.nejm.org/doi/full/10.1056/NEJMoa2600743"},{"key":"__art_446","title":"Iptacopan in IgA Nephropathy - Final 24-Month Data","source":"N Engl J Med 2026 · PMID 41910396","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/41910396/"}]},
    {"id":"estudo_visionary_final_2026","source":"https://pubmed.ncbi.nlm.nih.gov/42911185/","members":[{"key":"visionary_final_2026","title":"VISIONARY 2026 — Sibeprenlimab in IgA Nephropathy - Final Phase 3 Trial Analysis","source":"N Engl J Med 2026 · PMID 42911185","year":2026,"url":"https://www.nejm.org/doi/full/10.1056/NEJMoa2609127"},{"key":"__art_447","title":"Sibeprenlimab in IgA Nephropathy - Final Phase 3 Trial Analysis","source":"N Engl J Med 2026 · PMID 42911185","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/42911185/"}]},
    {"id":"estudo_align_final_2026","source":"https://pubmed.ncbi.nlm.nih.gov/42242268/","members":[{"key":"align_final_2026","title":"ALIGN 2026 — Atrasentan in patients with IgA nephropathy (ALIGN): final 2·5-year results from a randomised, double-blind, placebo-controlled, phase 3 trial","source":"Lancet 2026 · PMID 42242268","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/42242268/"},{"key":"__art_448","title":"Atrasentan in patients with IgA nephropathy (ALIGN): final 2·5-year results from a randomised, double-blind, placebo-controlled, phase 3 trial","source":"Lancet 2026 · PMID 42242268","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/42242268/"}]},
    {"id":"estudo_regency_obinutuzumab_2025","source":"https://pubmed.ncbi.nlm.nih.gov/39927615/","members":[{"key":"regency_obinutuzumab_2025","title":"REGENCY 2025 — Efficacy and Safety of Obinutuzumab in Active Lupus Nephritis","source":"N Engl J Med 2025 · PMID 39927615","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/39927615/"},{"key":"__art_449","title":"Efficacy and Safety of Obinutuzumab in Active Lupus Nephritis","source":"N Engl J Med 2025 · PMID 39927615","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/39927615/"}]},
    {"id":"estudo_rituximab_relapsing_ns_2025","source":"https://pubmed.ncbi.nlm.nih.gov/41191364/","members":[{"key":"rituximab_relapsing_ns_2025","title":"Isaka 2025 — Rituximab for Relapsing Nephrotic Syndrome in Adults: A Randomized Clinical Trial","source":"JAMA 2025 · PMID 41191364","year":2025,"url":"https://jamanetwork.com/journals/jama/fullarticle/2841034"},{"key":"__art_450","title":"Rituximab for Relapsing Nephrotic Syndrome in Adults: A Randomized Clinical Trial","source":"JAMA 2025 · PMID 41191364","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/41191364/"}]},
    {"id":"estudo_brglez_pla2r_2025","source":"https://pubmed.ncbi.nlm.nih.gov/41324008/","members":[{"key":"brglez_pla2r_2025","title":"Brglez 2025 — The personalized approach to rituximab treatment in membranous nephropathy: a multi-center randomized controlled trial","source":"EClinicalMedicine 2025 · PMID 41324008","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/41324008/"},{"key":"__art_451","title":"The personalized approach to rituximab treatment in membranous nephropathy: a multi-center randomized controlled trial","source":"EClinicalMedicine 2025 · PMID 41324008","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/41324008/"}]},
    {"id":"estudo_appear_c3g_2025","source":"https://pubmed.ncbi.nlm.nih.gov/41016405/","members":[{"key":"appear_c3g_2025","title":"APPEAR-C3G 2025 — Oral iptacopan therapy in patients with C3 glomerulopathy: a randomised, double-blind, parallel group, multicentre, placebo-controlled, phase 3 study","source":"Lancet 2025 · PMID 41016405","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/41016405/"},{"key":"__art_452","title":"Oral iptacopan therapy in patients with C3 glomerulopathy: a randomised, double-blind, parallel group, multicentre, placebo-controlled, phase 3 study","source":"Lancet 2025 · PMID 41016405","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/41016405/"}]},
    {"id":"estudo_valiant_c3g_2025","source":"https://pubmed.ncbi.nlm.nih.gov/41337715/","members":[{"key":"valiant_c3g_2025","title":"VALIANT 2025 — Trial of Pegcetacoplan in C3 Glomerulopathy and Immune-Complex MPGN","source":"N Engl J Med 2025 · PMID 41337715","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/41337715/"},{"key":"__art_453","title":"Trial of Pegcetacoplan in C3 Glomerulopathy and Immune-Complex MPGN","source":"N Engl J Med 2025 · PMID 41337715","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/41337715/"}]},
    {"id":"estudo_seliger_drpad_2026","source":"https://pubmed.ncbi.nlm.nih.gov/42925875/","members":[{"key":"seliger_drpad_2026","title":"Seliger 2026 — Empagliflozin Therapy in Autosomal Dominant Polycystic Kidney Disease: A Feasibility Randomized Controlled Trial","source":"J Am Soc Nephrol 2026 · PMID 42925875","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/42925875/"},{"key":"__art_454","title":"Empagliflozin Therapy in Autosomal Dominant Polycystic Kidney Disease: A Feasibility Randomized Controlled Trial","source":"J Am Soc Nephrol 2026 · PMID 42925875","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/42925875/"}]},
    {"id":"estudo_imagine_clazakizumab_2026","source":"https://pubmed.ncbi.nlm.nih.gov/42035994/","members":[{"key":"imagine_clazakizumab_2026","title":"IMAGINE 2026 — Clazakizumab in the treatment of chronic active antibody-mediated kidney transplant rejection: Results from the IMAGINE phase 3, randomized, double-blind, placebo-controlled study","source":"Am J Transplant 2026 · PMID 42035994","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/42035994/"},{"key":"__art_455","title":"Clazakizumab in the treatment of chronic active antibody-mediated kidney transplant rejection: Results from the IMAGINE phase 3, randomized, double-blind, placebo-controlled study","source":"Am J Transplant 2026 · PMID 42035994","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/42035994/"}]},
    {"id":"estudo_cis_a_rein_2026","source":"https://pubmed.ncbi.nlm.nih.gov/41504889/","members":[{"key":"cis_a_rein_2026","title":"Cis-A-Rein 2026 — Cyclosporine versus placebo pretreatment of brain-dead donors and kidney graft function (Cis-A-Rein trial): a multicenter, double-blind, randomized, controlled trial","source":"Intensive Care Med 2026 · PMID 41504889","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/41504889/"},{"key":"__art_456","title":"Cyclosporine versus placebo pretreatment of brain-dead donors and kidney graft function (Cis-A-Rein trial): a multicenter, double-blind, randomized, controlled trial","source":"Intensive Care Med 2026 · PMID 41504889","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/41504889/"}]},
    {"id":"estudo_push_stones_2026","source":"https://pubmed.ncbi.nlm.nih.gov/41864748/","members":[{"key":"push_stones_2026","title":"PUSH 2026 — Prevention of urinary stones with hydration: a randomised clinical trial of an adherence intervention","source":"Lancet 2026 · PMID 41864748","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/41864748/"},{"key":"__art_457","title":"Prevention of urinary stones with hydration: a randomised clinical trial of an adherence intervention","source":"Lancet 2026 · PMID 41864748","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/41864748/"}]},
    {"id":"estudo_dialize_outcomes_2025","source":"https://pubmed.ncbi.nlm.nih.gov/40618849/","members":[{"key":"dialize_outcomes_2025","title":"DIALIZE-Outcomes 2025 — The randomized DIALIZE-Outcomes trial evaluated sodium zirconium cyclosilicate in hemodialysis","source":"Kidney Int 2025 · PMID 40618849","year":2025,"url":"https://doi.org/10.1016/j.kint.2025.06.016"},{"key":"__art_458","title":"The randomized DIALIZE-Outcomes trial evaluated sodium zirconium cyclosilicate in hemodialysis","source":"Kidney Int 2025 · PMID 40618849","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40618849/"}]},
    {"id":"estudo_anrikefon_hd_2025","source":"https://pubmed.ncbi.nlm.nih.gov/40829896/","members":[{"key":"anrikefon_hd_2025","title":"Liu 2025 — Efficacy and safety of anrikefon in patients with pruritus undergoing haemodialysis: multicentre, double blind, randomised placebo controlled phase 3 trial","source":"BMJ 2025 · PMID 40829896","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40829896/"},{"key":"__art_459","title":"Efficacy and safety of anrikefon in patients with pruritus undergoing haemodialysis: multicentre, double blind, randomised placebo controlled phase 3 trial","source":"BMJ 2025 · PMID 40829896","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40829896/"}]},
    {"id":"estudo_hope_ecd_2025","source":"https://pubmed.ncbi.nlm.nih.gov/40294124/","members":[{"key":"hope_ecd_2025","title":"Dajti 2025 — Hypothermic Oxygenated Perfusion in Extended Criteria Donor Kidney Transplantation-A Randomized Clinical Trial","source":"Clin Transplant 2025 · PMID 40294124","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40294124/"},{"key":"__art_460","title":"Hypothermic Oxygenated Perfusion in Extended Criteria Donor Kidney Transplantation-A Randomized Clinical Trial","source":"Clin Transplant 2025 · PMID 40294124","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40294124/"}]},
    {"id":"estudo_mercuri2_2026","source":"https://pubmed.ncbi.nlm.nih.gov/42530910/","members":[{"key":"mercuri2_2026","title":"MERCURI-2 2026 — Dapagliflozin and Acute Kidney Injury Following Cardiac Surgery: A Randomized Clinical Trial","source":"JAMA 2026 · PMID 42530910","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/42530910/"},{"key":"__art_461","title":"Dapagliflozin and Acute Kidney Injury Following Cardiac Surgery: A Randomized Clinical Trial","source":"JAMA 2026 · PMID 42530910","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/42530910/"}]},
    {"id":"estudo_hdf_incremental_2025","source":"https://pubmed.ncbi.nlm.nih.gov/41426040/","members":[{"key":"hdf_incremental_2025","title":"Fernández Lucas 2025 — Randomized Trial of Twice-Weekly Versus Thrice-Weekly Hemodiafiltration for Initiation of Renal Replacement Therapy","source":"Kidney Int Rep 2025 · PMID 41426040","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/41426040/"},{"key":"__art_462","title":"Randomized Trial of Twice-Weekly Versus Thrice-Weekly Hemodiafiltration for Initiation of Renal Replacement Therapy","source":"Kidney Int Rep 2025 · PMID 41426040","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/41426040/"}]},
    {"id":"acr_manual_contrast_media","source":"https://www.acr.org/Clinical-Resources/Clinical-Tools-and-Reference/Contrast-Manual","members":[{"key":"acr_manual_iodinated_2026","title":"ACR Manual on Contrast Media (2026) — Contraste iodado e metformina","source":"American College of Radiology","year":2026,"url":"https://www.acr.org/Clinical-Resources/Clinical-Tools-and-Reference/Contrast-Manual"},{"key":"gadolinio_acr_manual_2026","title":"Manual de contraste — Fibrose sistêmica nefrogênica (2025)","source":"American College of Radiology","year":2025,"url":"https://www.acr.org/Clinical-Resources/Clinical-Tools-and-Reference/Contrast-Manual"}]},
    {"id":"res1005_ast_aspergilose_2019","source":"https://pubmed.ncbi.nlm.nih.gov/30900296/","members":[{"key":"ast_aspergilose_2019","title":"Invasive Aspergillosis in solid-organ transplant recipients: Guidelines from the American Society of Transplantation Infectious Diseases Community of Practice","source":"Clin Transplant","year":2019,"url":"https://pubmed.ncbi.nlm.nih.gov/30900296/"},{"key":"__art_302","title":"Invasive Aspergillosis in solid-organ transplant recipients: Guidelines from the American Society of Transplantation Infectious Diseases Community of Practice","source":"Clin Transplant","year":2019,"url":"https://pubmed.ncbi.nlm.nih.gov/30900296/"}]},
    {"id":"res1005_isn_rps_lupus_revision_2018","source":"https://pubmed.ncbi.nlm.nih.gov/29459092/","members":[{"key":"isn_rps_lupus_revision_2018","title":"Bajema et al. — Revisão ISN/RPS da Nefrite Lúpica (2018)","source":"Kidney International 2018;93(4):789-796","year":2018,"url":"https://pubmed.ncbi.nlm.nih.gov/29459092/"},{"key":"__art_303","title":"Revision of the International Society of Nephrology/Renal Pathology Society classification for lupus nephritis: clarification of definitions, and modified National Institutes of Health activity and chronicity indices","source":"Kidney International","year":2018,"url":"https://pubmed.ncbi.nlm.nih.gov/29459092/"}]},
    {"id":"res1005_palich_dolutegravir_cistatina_2018","source":"https://pubmed.ncbi.nlm.nih.gov/29688533/","members":[{"key":"palich_dolutegravir_cistatina_2018","title":"Plasma cystatin C as a marker for estimated glomerular filtration rate assessment in HIV-1-infected patients treated with dolutegravir-based ART","source":"Journal of Antimicrobial Chemotherapy","year":2018,"url":"https://pubmed.ncbi.nlm.nih.gov/29688533/"},{"key":"__art_304","title":"Plasma cystatin C as a marker for estimated glomerular filtration rate assessment in HIV-1-infected patients treated with dolutegravir-based ART","source":"Journal of Antimicrobial Chemotherapy","year":2018,"url":"https://pubmed.ncbi.nlm.nih.gov/29688533/"}]},
    {"id":"res1005_eau_urolithiasis_2026","source":"https://uroweb.org/guidelines/urolithiasis/chapter/guidelines","members":[{"key":"eau_urolithiasis_2026","title":"EAU Guidelines on Urolithiasis","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/urolithiasis/chapter/guidelines"},{"key":"__art_305","title":"EAU Guidelines on Urolithiasis","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/urolithiasis/chapter/guidelines"}]},
    {"id":"res1005_eau_urological_trauma_2026","source":"https://uroweb.org/guidelines/urological-trauma/chapter/urogenital-trauma-guidelines","members":[{"key":"eau_urological_trauma_2026","title":"EAU Guidelines on Urological Trauma","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/urological-trauma/chapter/urogenital-trauma-guidelines"},{"key":"__art_306","title":"EAU Guidelines on Urological Trauma","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/urological-trauma/chapter/urogenital-trauma-guidelines"}]},
    {"id":"res1005_eau_urological_infections_2026","source":"https://uroweb.org/guidelines/urological-infections/chapter/the-guideline","members":[{"key":"eau_urological_infections_2026","title":"EAU Guidelines on Urological Infections","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/urological-infections/chapter/the-guideline"},{"key":"__art_307","title":"EAU Guidelines on Urological Infections","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/urological-infections/chapter/the-guideline"}]},
    {"id":"res1005_eau_renal_transplant_2026","source":"https://uroweb.org/guidelines/renal-transplantation/chapter/the-guideline","members":[{"key":"eau_renal_transplant_2026","title":"EAU Guidelines — Renal Transplantation (2026)","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/renal-transplantation/chapter/the-guideline"},{"key":"__art_308","title":"EAU Guidelines on Renal Transplantation","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/renal-transplantation/chapter/the-guideline"}]},
    {"id":"res1005_eau_male_luts_2026","source":"https://uroweb.org/guidelines/management-of-non-neurogenic-male-luts/chapter/disease-management","members":[{"key":"eau_male_luts_2026","title":"EAU Guidelines on the Management of Non-neurogenic Male LUTS","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/management-of-non-neurogenic-male-luts/chapter/disease-management"},{"key":"__art_309","title":"EAU Guidelines on the Management of Non-neurogenic Male LUTS","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/management-of-non-neurogenic-male-luts/chapter/disease-management"}]},
    {"id":"res1005_eau_neuro_urology_2026","source":"https://uroweb.org/guidelines/neuro-urology/chapter/the-guideline","members":[{"key":"eau_neuro_urology_2026","title":"EAU Guidelines on Neuro-Urology","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/neuro-urology/chapter/the-guideline"},{"key":"__art_310","title":"EAU Guidelines on Neuro-Urology","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/neuro-urology/chapter/the-guideline"}]},
    {"id":"res1005_eau_paediatric_urology_2026","source":"https://uroweb.org/guidelines/paediatric-urology","members":[{"key":"eau_paediatric_urology_2026","title":"EAU Guidelines on Paediatric Urology","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/paediatric-urology"},{"key":"__art_311","title":"EAU Guidelines on Paediatric Urology","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/paediatric-urology"}]},
    {"id":"res1005_eau_utuc_2026","source":"https://uroweb.org/guidelines/upper-urinary-tract-urothelial-cell-carcinoma/chapter/disease-management","members":[{"key":"eau_utuc_2026","title":"EAU Guidelines on Upper Urinary Tract Urothelial Cell Carcinoma","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/upper-urinary-tract-urothelial-cell-carcinoma/chapter/disease-management"},{"key":"__art_312","title":"EAU Guidelines on Upper Urinary Tract Urothelial Cell Carcinoma","source":"EAU Guidelines Office","year":2026,"url":"https://uroweb.org/guidelines/upper-urinary-tract-urothelial-cell-carcinoma/chapter/disease-management"}]},
    {"id":"res1005_msd_deplecao_volume_2024","source":"https://www.msdmanuals.com/pt/profissional/nefrologia/metabolismo-de-l%C3%ADquidos/deple%C3%A7%C3%A3o-de-volume","members":[{"key":"msd_deplecao_volume_2024","title":"Depleção de volume","source":"Manual MSD, versão para profissionais de saúde","year":2024,"url":"https://www.msdmanuals.com/pt/profissional/nefrologia/metabolismo-de-l%C3%ADquidos/deple%C3%A7%C3%A3o-de-volume"},{"key":"__art_313","title":"Depleção de volume","source":"Manual MSD, versão para profissionais de saúde","year":2024,"url":"https://www.msdmanuals.com/pt/profissional/nefrologia/metabolismo-de-l%C3%ADquidos/deple%C3%A7%C3%A3o-de-volume"}]},
    {"id":"res1005_maideen_raas_2022","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9893153/pdf/","members":[{"key":"maideen_raas_2022","title":"An Overview of Clinically Imperative and Pharmacodynamically Significant Drug Interactions of Renin-Angiotensin-Aldosterone System (RAAS) Blockers","source":"Curr Cardiol Rev","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9893153/pdf/"},{"key":"__art_314","title":"An Overview of Clinically Imperative and Pharmacodynamically Significant Drug Interactions of Renin-Angiotensin-Aldosterone System (RAAS) Blockers","source":"Curr Cardiol Rev","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9893153/pdf/"}]},
    {"id":"res1005_kdigo_anemia_2026","source":"https://kdigo.org/wp-content/uploads/2026/01/KDIGO-2026-Anemia-in-CKD-Guideline.pdf","members":[{"key":"kdigo_anemia_2026","title":"KDIGO Anemia in CKD 2026","source":"Kidney International","year":2026,"url":"https://kdigo.org/guidelines/anemia-in-ckd/"},{"key":"__art_315","title":"KDIGO 2026 Clinical Practice Guideline for the Management of Anemia in Chronic Kidney Disease (CKD)","source":"Kidney International","year":2026,"url":"https://kdigo.org/wp-content/uploads/2026/01/KDIGO-2026-Anemia-in-CKD-Guideline.pdf"}]},
    {"id":"res1005_kdigo_ckd_mbd_2017","source":"https://kdigo.org/guidelines/ckd-mbd/","members":[{"key":"kdigo_ckd_mbd_2017","title":"KDIGO — Distúrbio mineral e ósseo da doença renal crônica (2017)","source":"Kidney Int Suppl 2017;7(1):1-59","year":2017,"url":"https://kdigo.org/guidelines/ckd-mbd/"},{"key":"__art_316","title":"KDIGO 2017 Clinical Practice Guideline Update for the Diagnosis, Evaluation, Prevention, and Treatment of Chronic Kidney Disease-Mineral and Bone Disorder (CKD-MBD)","source":"Kidney Int Suppl","year":2017,"url":"https://kdigo.org/guidelines/ckd-mbd/"}]},
    {"id":"res1005_ukka_vascular_access_2025","source":"https://link.springer.com/article/10.1186/s12882-025-04374-y","members":[{"key":"ukka_vascular_access_2025","title":"UK Kidney Association Clinical Practice Guideline on vascular access for haemodialysis","source":"BMC Nephrology","year":2025,"url":"https://link.springer.com/article/10.1186/s12882-025-04374-y"},{"key":"__art_317","title":"UK Kidney Association Clinical Practice Guideline on vascular access for haemodialysis","source":"BMC Nephrology","year":2025,"url":"https://link.springer.com/article/10.1186/s12882-025-04374-y"}]},
    {"id":"res1005_br_lei_9434_1997","source":"https://www.planalto.gov.br/ccivil_03/leis/l9434compilado.htm","members":[{"key":"br_lei_9434_1997","title":"Lei nº 9.434, de 4 de fevereiro de 1997","source":"Diário Oficial da União","year":1997,"url":"https://www.planalto.gov.br/ccivil_03/leis/l9434compilado.htm"},{"key":"__art_318","title":"Lei nº 9.434, de 4 de fevereiro de 1997","source":"Diário Oficial da União","year":1997,"url":"https://www.planalto.gov.br/ccivil_03/leis/l9434compilado.htm"}]},
    {"id":"res1005_kdigo_nephrotic_children_2025","source":"https://kdigo.org/wp-content/uploads/2025/04/KDIGO-2025-Guideline-for-Nephrotic-Syndrome-in-Children.pdf","members":[{"key":"kdigo_nephrotic_children_2025","title":"KDIGO 2025 Clinical Practice Guideline for the Management of Nephrotic Syndrome in Children","source":"Kidney International","year":2025,"url":"https://kdigo.org/wp-content/uploads/2025/04/KDIGO-2025-Guideline-for-Nephrotic-Syndrome-in-Children.pdf"},{"key":"__art_319","title":"KDIGO 2025 Clinical Practice Guideline for the Management of Nephrotic Syndrome in Children","source":"Kidney International","year":2025,"url":"https://kdigo.org/wp-content/uploads/2025/04/KDIGO-2025-Guideline-for-Nephrotic-Syndrome-in-Children.pdf"}]},
    {"id":"res1005_ashby_hemodialise_2019","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6798406/","members":[{"key":"ashby_hemodialise_2019","title":"Renal Association Clinical Practice Guideline on Haemodialysis","source":"BMC Nephrol","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6798406/"},{"key":"__art_320","title":"Renal Association Clinical Practice Guideline on Haemodialysis","source":"BMC Nephrol","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6798406/"}]},
    {"id":"res1005_msd_hus_2026","source":"https://www.msdmanuals.com/professional/hematology/thrombocytopenia-and-platelet-dysfunction/hemolytic-uremic-syndrome-hus","members":[{"key":"msd_hus_2026","title":"Hemolytic-Uremic Syndrome (HUS)","source":"MSD Manual Professional Edition","year":2026,"url":"https://www.msdmanuals.com/professional/hematology/thrombocytopenia-and-platelet-dysfunction/hemolytic-uremic-syndrome-hus"},{"key":"__art_321","title":"Hemolytic-Uremic Syndrome (HUS)","source":"MSD Manual Professional Edition","year":2026,"url":"https://www.msdmanuals.com/professional/hematology/thrombocytopenia-and-platelet-dysfunction/hemolytic-uremic-syndrome-hus"}]},
    {"id":"res1005_idsa_asb_2019","source":"https://www.idsociety.org/practice-guideline/asymptomatic-bacteriuria/","members":[{"key":"idsa_asb_2019","title":"IDSA — Bacteriúria Assintomática (2019)","source":"Clin Infect Dis 2019;68(10):e83-e110","year":2019,"url":"https://www.idsociety.org/practice-guideline/asymptomatic-bacteriuria/"},{"key":"__art_322","title":"Clinical Practice Guideline for the Management of Asymptomatic Bacteriuria: 2019 Update by the Infectious Diseases Society of America","source":"Clinical Infectious Diseases","year":2019,"url":"https://www.idsociety.org/practice-guideline/asymptomatic-bacteriuria/"}]},
    {"id":"res1005_aap_hbp_children_2017","source":"https://publications.aap.org/pediatrics/article-pdf/140/3/e20171904/1104403/peds_20171904.pdf","members":[{"key":"aap_hbp_children_2017","title":"Clinical Practice Guideline for Screening and Management of High Blood Pressure in Children and Adolescents","source":"Pediatrics","year":2017,"url":"https://publications.aap.org/pediatrics/article-pdf/140/3/e20171904/1104403/peds_20171904.pdf"},{"key":"__art_323","title":"Clinical Practice Guideline for Screening and Management of High Blood Pressure in Children and Adolescents","source":"Pediatrics","year":2017,"url":"https://publications.aap.org/pediatrics/article-pdf/140/3/e20171904/1104403/peds_20171904.pdf"}]},
    {"id":"res1005_kdigo_bp_volume_dialysis_2020","source":"https://kdigo.org/wp-content/uploads/2017/05/KDIGO-BP-Volume-in-Dialysis-FINAL.pdf","members":[{"key":"kdigo_bp_volume_dialysis_2020","title":"KDIGO — Blood Pressure and Volume Management in Dialysis (2020)","source":"Kidney International 2020;97(5):861-876","year":2020,"url":"https://kdigo.org/wp-content/uploads/2017/05/KDIGO-BP-Volume-in-Dialysis-FINAL.pdf"},{"key":"__art_324","title":"Blood pressure and volume management in dialysis: conclusions from a Kidney Disease: Improving Global Outcomes (KDIGO) Controversies Conference","source":"Kidney International","year":2020,"url":"https://kdigo.org/wp-content/uploads/2017/05/KDIGO-BP-Volume-in-Dialysis-FINAL.pdf"}]},
    {"id":"res1005_vhl_genereviews_2025","source":"https://www.ncbi.nlm.nih.gov/books/NBK1463/?report=reader","members":[{"key":"vhl_genereviews_2025","title":"Von Hippel-Lindau Syndrome","source":"GeneReviews","year":2025,"url":"https://www.ncbi.nlm.nih.gov/books/NBK1463/?report=reader"},{"key":"__art_325","title":"Von Hippel-Lindau Syndrome","source":"GeneReviews","year":2025,"url":"https://www.ncbi.nlm.nih.gov/books/NBK1463/?report=reader"}]},
    {"id":"res1005_saha_secondary_igan_2018","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6981247/","members":[{"key":"saha_secondary_igan_2018","title":"Secondary IgA nephropathy","source":"Kidney International","year":2018,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6981247/"},{"key":"__art_327","title":"Secondary IgA nephropathy","source":"Kidney International","year":2018,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6981247/"}]},
    {"id":"res1005_erknet_bartter_2021","source":"https://www.erknet.org/fileadmin/Guidelines/Konrad_et_al.__2020__Bartter_consensus_paper.pdf","members":[{"key":"erknet_bartter_2021","title":"Diagnosis and management of Bartter syndrome: executive summary of the consensus and recommendations from the European Rare Kidney Disease Reference Network Working Group for Tubular Disorders","source":"Kidney International","year":2021,"url":"https://www.erknet.org/fileadmin/Guidelines/Konrad_et_al.__2020__Bartter_consensus_paper.pdf"},{"key":"__art_328","title":"Diagnosis and management of Bartter syndrome: executive summary of the consensus and recommendations from the European Rare Kidney Disease Reference Network Working Group for Tubular Disorders","source":"Kidney International","year":2021,"url":"https://www.erknet.org/fileadmin/Guidelines/Konrad_et_al.__2020__Bartter_consensus_paper.pdf"}]},
    {"id":"res1005_sbn_nefrolitiase_2025","source":"https://www.scielo.br/j/jbn/a/JCpb8h7v3FrNXFHbKBTjmbs/?lang=pt","members":[{"key":"sbn_nefrolitiase_2025","title":"Diretrizes Brasileiras para diagnóstico e tratamento clínico da Nefrolitíase: Sociedade Brasileira de Nefrologia","source":"Braz J Nephrol","year":2025,"url":"https://www.scielo.br/j/jbn/a/JCpb8h7v3FrNXFHbKBTjmbs/?lang=pt"},{"key":"__art_329","title":"Diretrizes Brasileiras para diagnóstico e tratamento clínico da Nefrolitíase: Sociedade Brasileira de Nefrologia","source":"Braz J Nephrol","year":2025,"url":"https://www.scielo.br/j/jbn/a/JCpb8h7v3FrNXFHbKBTjmbs/?lang=pt"}]},
    {"id":"res1005_moledina_cxcl9_2023","source":"https://www.jci.org/articles/view/168950","members":[{"key":"moledina_cxcl9_2023","title":"Identification and validation of urinary CXCL9 as a biomarker for diagnosis of acute interstitial nephritis","source":"J Clin Invest","year":2023,"url":"https://www.jci.org/articles/view/168950"},{"key":"__art_330","title":"Identification and validation of urinary CXCL9 as a biomarker for diagnosis of acute interstitial nephritis","source":"J Clin Invest","year":2023,"url":"https://www.jci.org/articles/view/168950"}]},
    {"id":"res1005_adqi_crs5_mehta_2013","source":"https://pure.johnshopkins.edu/en/publications/cardiorenal-syndrome-type-5-clinical-presentation-pathophysiology-3/","members":[{"key":"adqi_crs5_mehta_2013","title":"Cardiorenal syndrome type 5: clinical presentation, pathophysiology and management strategies from the eleventh consensus conference of the Acute Dialysis Quality Initiative (ADQI)","source":"Contributions to Nephrology","year":2013,"url":"https://pure.johnshopkins.edu/en/publications/cardiorenal-syndrome-type-5-clinical-presentation-pathophysiology-3/"},{"key":"__art_331","title":"Cardiorenal syndrome type 5: clinical presentation, pathophysiology and management strategies from the eleventh consensus conference of the Acute Dialysis Quality Initiative (ADQI)","source":"Contributions to Nephrology","year":2013,"url":"https://pure.johnshopkins.edu/en/publications/cardiorenal-syndrome-type-5-clinical-presentation-pathophysiology-3/"}]},
    {"id":"res1005_gorayeb_pregnancy_dialysis_2024","source":"https://new.scielo.br/j/jbn/a/zHS4LwJ5SLFmSTPh9cVRhfd/?lang=pt","members":[{"key":"gorayeb_pregnancy_dialysis_2024","title":"Gestação de paciente com doença renal crônica em diálise","source":"Braz J Nephrol","year":2024,"url":"https://new.scielo.br/j/jbn/a/zHS4LwJ5SLFmSTPh9cVRhfd/?lang=pt"},{"key":"__art_332","title":"Gestação de paciente com doença renal crônica em diálise","source":"Braz J Nephrol","year":2024,"url":"https://new.scielo.br/j/jbn/a/zHS4LwJ5SLFmSTPh9cVRhfd/?lang=pt"}]},
    {"id":"res1005_nice_cg97_luts_2010","source":"https://www.nice.org.uk/guidance/CG97/chapter/recommendations","members":[{"key":"nice_cg97_luts_2010","title":"Lower urinary tract symptoms in men: management","source":"NICE CG97","year":2010,"url":"https://www.nice.org.uk/guidance/CG97/chapter/recommendations"},{"key":"__art_333","title":"Lower urinary tract symptoms in men: management","source":"NICE CG97","year":2010,"url":"https://www.nice.org.uk/guidance/CG97/chapter/recommendations"}]},
    {"id":"res1005_borin_upjo_2017","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5811884/","members":[{"key":"borin_upjo_2017","title":"Ureteropelvic Junction Obstruction in Adults","source":"Rev Urol","year":2017,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5811884/"},{"key":"__art_334","title":"Ureteropelvic Junction Obstruction in Adults","source":"Rev Urol","year":2017,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5811884/"}]},
    {"id":"res1005_sherchan_emphysematous_pyelo_2024","source":"https://www.ncbi.nlm.nih.gov/sites/books/NBK599505/","members":[{"key":"sherchan_emphysematous_pyelo_2024","title":"Emphysematous Pyelonephritis","source":"StatPearls","year":2024,"url":"https://www.ncbi.nlm.nih.gov/sites/books/NBK599505/"},{"key":"__art_335","title":"Emphysematous Pyelonephritis","source":"StatPearls","year":2024,"url":"https://www.ncbi.nlm.nih.gov/sites/books/NBK599505/"}]},
    {"id":"res1005_bsh_eritrocitose_2019","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6519221/","members":[{"key":"bsh_eritrocitose_2019","title":"A guideline for the management of specific situations in polycythaemia vera and secondary erythrocytosis: A British Society for Haematology Guideline","source":"British Journal of Haematology","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6519221/"},{"key":"__art_336","title":"A guideline for the management of specific situations in polycythaemia vera and secondary erythrocytosis: A British Society for Haematology Guideline","source":"British Journal of Haematology","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6519221/"}]},
    {"id":"res1005_choate_urologic_tx_2019","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6503228/","members":[{"key":"choate_urologic_tx_2019","title":"Urologic complications in renal transplants","source":"Translational Andrology and Urology","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6503228/"},{"key":"__art_337","title":"Urologic complications in renal transplants","source":"Translational Andrology and Urology","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6503228/"}]},
    {"id":"res1005_mattoo_compatibilidade_2024","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11480002/","members":[{"key":"mattoo_compatibilidade_2024","title":"Improving long-term kidney allograft survival by rethinking HLA compatibility: from molecular matching to non-HLA genes","source":"Frontiers in Genetics","year":2024,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11480002/"},{"key":"__art_338","title":"Improving long-term kidney allograft survival by rethinking HLA compatibility: from molecular matching to non-HLA genes","source":"Frontiers in Genetics","year":2024,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11480002/"}]},
    {"id":"res1005_aha_coronary_screening_tx_2022","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10124159/","members":[{"key":"aha_coronary_screening_tx_2022","title":"Emerging Evidence on Coronary Heart Disease Screening in Kidney and Liver Transplant Candidates: A Scientific Statement From the American Heart Association","source":"Circulation","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10124159/"},{"key":"__art_339","title":"Emerging Evidence on Coronary Heart Disease Screening in Kidney and Liver Transplant Candidates: A Scientific Statement From the American Heart Association","source":"Circulation","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10124159/"}]},
    {"id":"res1005_fischer_screening_transplant_2009","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC7159509/","members":[{"key":"fischer_screening_transplant_2009","title":"Screening of Donor and Recipient Prior to Solid Organ Transplantation","source":"American Journal of Transplantation","year":2009,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC7159509/"},{"key":"__art_340","title":"Screening of Donor and Recipient Prior to Solid Organ Transplantation","source":"American Journal of Transplantation","year":2009,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC7159509/"}]},
    {"id":"res1005_aha_revascularizacao_renal_2022","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11731842/","members":[{"key":"aha_revascularizacao_renal_2022","title":"Revascularization for Renovascular Disease: A Scientific Statement From the American Heart Association","source":"Hypertension","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11731842/"},{"key":"__art_341","title":"Revascularization for Renovascular Disease: A Scientific Statement From the American Heart Association","source":"Hypertension","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11731842/"}]},
    {"id":"res1005_srlf_gfrup_trs_2025","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12267776/","members":[{"key":"srlf_gfrup_trs_2025","title":"Renal replacement therapy in an intensive care unit: guidelines from the SRLF-GFRUP consensus conference","source":"Ann Intensive Care","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12267776/"},{"key":"__art_342","title":"Renal replacement therapy in an intensive care unit: guidelines from the SRLF-GFRUP consensus conference","source":"Ann Intensive Care","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12267776/"}]},
    {"id":"res1005_sbacv_acesso_hd_2023","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10648056/","members":[{"key":"sbacv_acesso_hd_2023","title":"Guidelines on vascular access for hemodialysis from the Brazilian Society of Angiology and Vascular Surgery","source":"J Vasc Bras","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10648056/"},{"key":"__art_343","title":"Guidelines on vascular access for hemodialysis from the Brazilian Society of Angiology and Vascular Surgery","source":"J Vasc Bras","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10648056/"}]},
    {"id":"res1005_ravani_estenose_acesso_2016","source":"https://pubmed.ncbi.nlm.nih.gov/26741512/","members":[{"key":"ravani_estenose_acesso_2016","title":"Pre-emptive correction for haemodialysis arteriovenous access stenosis","source":"Cochrane Database Syst Rev","year":2016,"url":"https://pubmed.ncbi.nlm.nih.gov/26741512/"},{"key":"__art_344","title":"Pre-emptive correction for haemodialysis arteriovenous access stenosis","source":"Cochrane Database Syst Rev","year":2016,"url":"https://pubmed.ncbi.nlm.nih.gov/26741512/"}]},
    {"id":"res1005_lok_kdoqi_update_2022","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8856770/","members":[{"key":"lok_kdoqi_update_2022","title":"KDOQI 2019 Vascular Access Guidelines: What Is New","source":"Semin Intervent Radiol","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8856770/"},{"key":"__art_345","title":"KDOQI 2019 Vascular Access Guidelines: What Is New","source":"Semin Intervent Radiol","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8856770/"}]},
    {"id":"res1005_bellorin_osso_drc_2022","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9824497/","members":[{"key":"bellorin_osso_drc_2022","title":"Bone Disease in Chronic Kidney Disease and Kidney Transplant","source":"Nutrients","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9824497/"},{"key":"__art_346","title":"Bone Disease in Chronic Kidney Disease and Kidney Transplant","source":"Nutrients","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9824497/"}]},
    {"id":"res1005_kdigo_diabetes_in_ckd_guideline","source":"https://kdigo.org/wp-content/uploads/2022/10/KDIGO-2022-Clinical-Practice-Guideline-for-Diabetes-Management-in-CKD.pdf","members":[{"key":"kdigo_diabetes_in_ckd_guideline","title":"KDIGO — Diabetes e Doença Renal Crônica (2022)","source":"Kidney Int. 2022;102(Suppl 5S):S1–S127","year":2022,"url":"https://kdigo.org/wp-content/uploads/2022/10/KDIGO-2022-Clinical-Practice-Guideline-for-Diabetes-Management-in-CKD.pdf"},{"key":"__art_347","title":"KDIGO — Diabetes e Doença Renal Crônica (2022)","source":"Kidney Int. 2022;102(Suppl 5S):S1–S127","year":2022,"url":"https://kdigo.org/wp-content/uploads/2022/10/KDIGO-2022-Clinical-Practice-Guideline-for-Diabetes-Management-in-CKD.pdf"}]},
    {"id":"res1005_kdigo_potassium_homeostasis_2020","source":"https://kdigo.org/wp-content/uploads/2018/04/KDIGO-Potassium-Management-Final-publication.pdf","members":[{"key":"kdigo_potassium_homeostasis_2020","title":"KDIGO — Conferência de potássio e doença renal (2020)","source":"Kidney Int. 2020;97:42–61","year":2020,"url":"https://kdigo.org/wp-content/uploads/2018/04/KDIGO-Potassium-Management-Final-publication.pdf"},{"key":"__art_348","title":"KDIGO — Conferência de potássio e doença renal (2020)","source":"Kidney Int. 2020;97:42–61","year":2020,"url":"https://kdigo.org/wp-content/uploads/2018/04/KDIGO-Potassium-Management-Final-publication.pdf"}]},
    {"id":"res1005_rule_envelhecimento_2010","source":"https://pubmed.ncbi.nlm.nih.gov/20439574/","members":[{"key":"rule_envelhecimento_2010","title":"The association between age and nephrosclerosis on renal biopsy among healthy adults","source":"Ann Intern Med","year":2010,"url":"https://pubmed.ncbi.nlm.nih.gov/20439574/"},{"key":"__art_349","title":"The association between age and nephrosclerosis on renal biopsy among healthy adults","source":"Ann Intern Med","year":2010,"url":"https://pubmed.ncbi.nlm.nih.gov/20439574/"}]},
    {"id":"res1005_woodrow_dp_2017","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5691857/","members":[{"key":"woodrow_dp_2017","title":"Renal Association Clinical Practice Guideline on peritoneal dialysis in adults and children","source":"BMC Nephrol","year":2017,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5691857/"},{"key":"__art_350","title":"Renal Association Clinical Practice Guideline on peritoneal dialysis in adults and children","source":"BMC Nephrol","year":2017,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5691857/"}]},
    {"id":"res1005_vallee_fosforo_2021","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8354740/","members":[{"key":"vallee_fosforo_2021","title":"Multidisciplinary Perspectives of Current Approaches and Clinical Gaps in the Management of Hyperphosphatemia","source":"Int J Nephrol Renovasc Dis","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8354740/"},{"key":"__art_351","title":"Multidisciplinary Perspectives of Current Approaches and Clinical Gaps in the Management of Hyperphosphatemia","source":"Int J Nephrol Renovasc Dis","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8354740/"}]},
    {"id":"res1005_kdigo_anca_2024","source":"https://kdigo.org/wp-content/uploads/2024/05/KDIGO-2024-ANCA-Vasculitis-Guideline-Update.pdf","members":[{"key":"kdigo_anca_2024","title":"KDIGO — Vasculite Associada ao ANCA (2024)","source":"Kidney Int. 2024;105(Suppl 3S):S71-S116","year":2024,"url":"https://kdigo.org/wp-content/uploads/2024/05/KDIGO-2024-ANCA-Vasculitis-Guideline-Update.pdf"},{"key":"__art_352","title":"KDIGO — Vasculite Associada ao ANCA (2024)","source":"Kidney Int. 2024;105(Suppl 3S):S71-S116","year":2024,"url":"https://kdigo.org/wp-content/uploads/2024/05/KDIGO-2024-ANCA-Vasculitis-Guideline-Update.pdf"}]},
    {"id":"res1005_acr_lupus_rastreio_2024","source":"https://rheumatology.org/press-releases/new-acr-guideline-summary-provides-guidance-to-screen-treat-and-manage-lupus-nephritis","members":[{"key":"acr_lupus_rastreio_2024","title":"Sammaritano LR et al. — Diretriz ACR 2024 de nefrite lúpica (publicada em 2025)","source":"Arthritis Rheumatol. 2025;77(9):1115–1135. DOI: 10.1002/art.43212","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40331662/"},{"key":"__art_353","title":"2024 American College of Rheumatology (ACR) Guideline for the Screening, Treatment, and Management of Lupus Nephritis","source":"Arthritis Rheumatol. 2025;77(9):1115–1135. DOI: 10.1002/art.43212","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40331662/"}]},
    {"id":"res1005_moroni_membranosa_secundaria_2020","source":"https://www.frontiersin.org/journals/medicine/articles/10.3389/fmed.2020.611317/full","members":[{"key":"moroni_membranosa_secundaria_2020","title":"Secondary Membranous Nephropathy. A Narrative Review","source":"Front Med (Lausanne)","year":2020,"url":"https://www.frontiersin.org/journals/medicine/articles/10.3389/fmed.2020.611317/full"},{"key":"__art_354","title":"Secondary Membranous Nephropathy. A Narrative Review","source":"Front Med (Lausanne)","year":2020,"url":"https://www.frontiersin.org/journals/medicine/articles/10.3389/fmed.2020.611317/full"}]},
    {"id":"res1005_hepatorenal_review","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11193657/","members":[{"key":"hepatorenal_review","title":"ICA–ADQI — Lesão Renal e Síndrome Hepatorrenal na Cirrose (2024)","source":"Journal of Hepatology","year":2024,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11193657/"},{"key":"__art_355","title":"Acute kidney injury in patients with cirrhosis: Acute Disease Quality Initiative (ADQI) and International Club of Ascites (ICA) joint multidisciplinary consensus meeting","source":"J Hepatol","year":2024,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11193657/"}]},
    {"id":"res1005_capelli_fabry_enxerto_2020","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC7353860/","members":[{"key":"capelli_fabry_enxerto_2020","title":"Kidney Transplant in Fabry Disease: A Revision of the Literature","source":"Medicina (Kaunas)","year":2020,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC7353860/"},{"key":"__art_356","title":"Kidney Transplant in Fabry Disease: A Revision of the Literature","source":"Medicina (Kaunas)","year":2020,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC7353860/"}]},
    {"id":"res1005_gubbi_poliuria_2025","source":"https://ncbi.nlm.nih.gov/sites/books/NBK537591/?report=reader","members":[{"key":"gubbi_poliuria_2025","title":"Diagnostic Tests for Diabetes Insipidus","source":"Endotext","year":2025,"url":"https://ncbi.nlm.nih.gov/sites/books/NBK537591/?report=reader"},{"key":"__art_357","title":"Diagnostic Tests for Diabetes Insipidus","source":"Endotext","year":2025,"url":"https://ncbi.nlm.nih.gov/sites/books/NBK537591/?report=reader"}]},
    {"id":"res1005_renal_physiology_pregnancy_2014","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4089195/","members":[{"key":"renal_physiology_pregnancy_2014","title":"Renal Physiology of Pregnancy","source":"Adv Chronic Kidney Dis. 2013;20:209-214","year":2014,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4089195/"},{"key":"__art_358","title":"Renal Physiology of Pregnancy","source":"Adv Chronic Kidney Dis. 2013;20:209-214","year":2014,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4089195/"}]},
    {"id":"res1005_bamias_diarreia_enxerto_2010","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC2921096/","members":[{"key":"bamias_diarreia_enxerto_2010","title":"Early ileocolonoscopy with biopsy for the evaluation of persistent post-transplantation diarrhea","source":"World J Gastroenterol","year":2010,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC2921096/"},{"key":"__art_359","title":"Early ileocolonoscopy with biopsy for the evaluation of persistent post-transplantation diarrhea","source":"World J Gastroenterol","year":2010,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC2921096/"}]},
    {"id":"res1005_moreland_nitrito_2025","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11905368/","members":[{"key":"moreland_nitrito_2025","title":"Rapid and accurate testing for urinary tract infection: new clothes for the emperor","source":"Clin Microbiol Rev","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11905368/"},{"key":"__art_360","title":"Rapid and accurate testing for urinary tract infection: new clothes for the emperor","source":"Clin Microbiol Rev","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11905368/"}]},
    {"id":"res1005_muriithi_eosinofiluria_2013","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC3817898/","members":[{"key":"muriithi_eosinofiluria_2013","title":"Utility of Urine Eosinophils in the Diagnosis of Acute Interstitial Nephritis","source":"Clin J Am Soc Nephrol","year":2013,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC3817898/"},{"key":"__art_361","title":"Utility of Urine Eosinophils in the Diagnosis of Acute Interstitial Nephritis","source":"Clin J Am Soc Nephrol","year":2013,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC3817898/"}]},
    {"id":"res1005_eau_urolithiasis_medical_2025","source":"https://d56bochluxqnz.cloudfront.net/documents/full-guideline/EAU-Guidelines-on-Urolithiasis-2025.pdf","members":[{"key":"eau_urolithiasis_medical_2025","title":"EAU Guidelines on Urolithiasis 2025 — diagnostic and medical management","source":"European Association of Urology","year":2025,"url":"https://d56bochluxqnz.cloudfront.net/documents/full-guideline/EAU-Guidelines-on-Urolithiasis-2025.pdf"},{"key":"__art_362","title":"EAU Guidelines on Urolithiasis 2025 — diagnostic and medical management","source":"European Association of Urology","year":2025,"url":"https://d56bochluxqnz.cloudfront.net/documents/full-guideline/EAU-Guidelines-on-Urolithiasis-2025.pdf"}]},
    {"id":"res1005_zuckerman_hipocitraturia_2009","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC2777061/","members":[{"key":"zuckerman_hipocitraturia_2009","title":"Hypocitraturia: Pathophysiology and Medical Management","source":"Rev Urol","year":2009,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC2777061/"},{"key":"__art_363","title":"Hypocitraturia: Pathophysiology and Medical Management","source":"Rev Urol","year":2009,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC2777061/"}]},
    {"id":"res1005_halinski_estruvita_2022","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9818859/","members":[{"key":"halinski_estruvita_2022","title":"Spectrum of Bacterial Pathogens from Urinary Infections Associated with Struvite and Metabolic Stones","source":"Diagnostics (Basel)","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9818859/"},{"key":"__art_364","title":"Spectrum of Bacterial Pathogens from Urinary Infections Associated with Struvite and Metabolic Stones","source":"Diagnostics (Basel)","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9818859/"}]},
    {"id":"res1005_metabolic_alkalosis_core_curriculum","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10947768/","members":[{"key":"metabolic_alkalosis_core_curriculum","title":"Metabolic Alkalosis Core Curriculum 2022","source":"Am J Kidney Dis. 2022;80(4):536-551","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10947768/"},{"key":"__art_365","title":"Metabolic Alkalosis Core Curriculum 2022","source":"Am J Kidney Dis. 2022;80(4):536-551","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10947768/"}]},
    {"id":"res1005_idsa_candidiase_2016","source":"https://www.idsociety.org/practice-guideline/candidiasis/","members":[{"key":"idsa_candidiase_2016","title":"Clinical Practice Guideline for the Management of Candidiasis: 2016 Update by the Infectious Diseases Society of America","source":"Clin Infect Dis","year":2016,"url":"https://www.idsociety.org/practice-guideline/candidiasis/"},{"key":"__art_366","title":"Clinical Practice Guideline for the Management of Candidiasis: 2016 Update by the Infectious Diseases Society of America","source":"Clin Infect Dis","year":2016,"url":"https://www.idsociety.org/practice-guideline/candidiasis/"}]},
    {"id":"res1005_park_hipercalciuria_2005","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5936501/","members":[{"key":"park_hipercalciuria_2005","title":"Urolithiasis: Update on Metabolic Evaluation of Stone Formers","source":"ScientificWorldJournal","year":2005,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5936501/"},{"key":"__art_367","title":"Urolithiasis: Update on Metabolic Evaluation of Stone Formers","source":"ScientificWorldJournal","year":2005,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5936501/"}]},
    {"id":"res1005_ese_incid_adrenal_2023","source":"https://academic.oup.com/ejendo/advance-article-pdf/doi/10.1093/ejendo/lvad066/50616150/lvad066.pdf","members":[{"key":"ese_incid_adrenal_2023","title":"European Society of Endocrinology clinical practice guidelines on the management of adrenal incidentalomas, in collaboration with the European Network for the Study of Adrenal Tumors","source":"European Journal of Endocrinology","year":2023,"url":"https://academic.oup.com/ejendo/advance-article-pdf/doi/10.1093/ejendo/lvad066/50616150/lvad066.pdf"},{"key":"__art_368","title":"European Society of Endocrinology clinical practice guidelines on the management of adrenal incidentalomas, in collaboration with the European Network for the Study of Adrenal Tumors","source":"European Journal of Endocrinology","year":2023,"url":"https://academic.oup.com/ejendo/advance-article-pdf/doi/10.1093/ejendo/lvad066/50616150/lvad066.pdf"}]},
    {"id":"res1005_isot_crossmatch_2026","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC13426343/","members":[{"key":"isot_crossmatch_2026","title":"ISOT Position Statement on Immunological Evaluation in Kidney Transplantation","source":"Clin Transplant","year":2026,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC13426343/"},{"key":"__art_369","title":"ISOT Position Statement on Immunological Evaluation in Kidney Transplantation","source":"Clin Transplant","year":2026,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC13426343/"}]},
    {"id":"res1005_witting_oxalato_2021","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8011014/","members":[{"key":"witting_oxalato_2021","title":"Pathophysiology and Treatment of Enteric Hyperoxaluria","source":"Clin J Am Soc Nephrol","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8011014/"},{"key":"__art_370","title":"Pathophysiology and Treatment of Enteric Hyperoxaluria","source":"Clin J Am Soc Nephrol","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8011014/"}]},
    {"id":"res1005_mirrakhimov_lise_2015","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4411564/","members":[{"key":"mirrakhimov_lise_2015","title":"Tumor lysis syndrome: A clinical review","source":"World J Crit Care Med","year":2015,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4411564/"},{"key":"__art_371","title":"Tumor lysis syndrome: A clinical review","source":"World J Crit Care Med","year":2015,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4411564/"}]},
    {"id":"res1005_myeloma_renal_imwg_2023","source":"https://pubmed.ncbi.nlm.nih.gov/37414019/","members":[{"key":"myeloma_renal_imwg_2023","title":"IMWG — Management of Multiple Myeloma-related Renal Impairment (2023)","source":"Lancet Oncol 2023;24(7):e293-e311","year":2023,"url":"https://pubmed.ncbi.nlm.nih.gov/37414019/"},{"key":"__art_372","title":"Management of multiple myeloma-related renal impairment: recommendations from the International Myeloma Working Group","source":"Lancet Oncol","year":2023,"url":"https://pubmed.ncbi.nlm.nih.gov/37414019/"}]},
    {"id":"res1005_ghoshal_dialise_cerebro_2021","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8425614/","members":[{"key":"ghoshal_dialise_cerebro_2021","title":"Dialysis-Associated Neurovascular Injury (DANI) in Acute Brain Injury: Practical Considerations for Intermittent Dialysis in the Neuro-ICU","source":"Clin J Am Soc Nephrol","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8425614/"},{"key":"__art_373","title":"Dialysis-Associated Neurovascular Injury (DANI) in Acute Brain Injury: Practical Considerations for Intermittent Dialysis in the Neuro-ICU","source":"Clin J Am Soc Nephrol","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8425614/"}]},
    {"id":"res1005_lourdusamy_heyde_2021","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8464459/","members":[{"key":"lourdusamy_heyde_2021","title":"Aortic stenosis and Heyde’s syndrome: A comprehensive review","source":"World J Clin Cases","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8464459/"},{"key":"__art_374","title":"Aortic stenosis and Heyde’s syndrome: A comprehensive review","source":"World J Clin Cases","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8464459/"}]},
    {"id":"res1005_cni_pathology_leal_2018","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6161639/","members":[{"key":"cni_pathology_leal_2018","title":"Leal et al. — Patologia dos Inibidores da Calcineurina e do Alvo da Rapamicina (2018)","source":"Kidney Int Rep. 2018;3(2):281–290. DOI:10.1016/j.ekir.2017.10.010","year":2018,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6161639/"},{"key":"__art_375","title":"Pathology of Calcineurin and Mammalian Target of Rapamycin Inhibitors in Kidney Transplantation","source":"Kidney Int Rep","year":2018,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6161639/"}]},
    {"id":"res1005_renal_amyloidosis_diagnosis_2022","source":"https://www.scielo.br/j/bjmbr/a/n5NpNHMsvkwjnBV4rmzgQ3L/","members":[{"key":"renal_amyloidosis_diagnosis_2022","title":"Feitosa et al. — Diagnóstico completo da amiloidose renal (2022)","source":"Brazilian Journal of Medical and Biological Research 2022;55:e12284","year":2022,"url":"https://www.scielo.br/j/bjmbr/a/n5NpNHMsvkwjnBV4rmzgQ3L/"},{"key":"__art_376","title":"Renal amyloidosis: a new time for a complete diagnosis","source":"Braz J Med Biol Res","year":2022,"url":"https://www.scielo.br/j/bjmbr/a/n5NpNHMsvkwjnBV4rmzgQ3L/"}]},
    {"id":"res1005_baveno_vii_2022","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11090185/","members":[{"key":"baveno_vii_2022","title":"Baveno VII – Renewing consensus in portal hypertension","source":"J Hepatol","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11090185/"},{"key":"__art_377","title":"Baveno VII – Renewing consensus in portal hypertension","source":"J Hepatol","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11090185/"}]},
    {"id":"res1005_esc_peripheral_aortic_2024","source":"https://academic.oup.com/eurheartj/article/45/36/3538/7738955","members":[{"key":"esc_peripheral_aortic_2024","title":"ESC — Peripheral Arterial and Aortic Diseases Guideline 2024","source":"Eur Heart J. 2024;45(36):3538-3700","year":2024,"url":"https://academic.oup.com/eurheartj/article/45/36/3538/7738955"},{"key":"__art_378","title":"2024 ESC Guidelines for the management of peripheral arterial and aortic diseases","source":"Eur Heart J","year":2024,"url":"https://academic.oup.com/eurheartj/article/45/36/3538/7738955"}]},
    {"id":"res1005_nieuwenhuijs_reperfusao_2020","source":"https://www.mdpi.com/2077-0383/9/1/253","members":[{"key":"nieuwenhuijs_reperfusao_2020","title":"Ischemia and Reperfusion Injury in Kidney Transplantation: Relevant Mechanisms in Injury and Repair","source":"J Clin Med","year":2020,"url":"https://www.mdpi.com/2077-0383/9/1/253"},{"key":"__art_379","title":"Ischemia and Reperfusion Injury in Kidney Transplantation: Relevant Mechanisms in Injury and Repair","source":"J Clin Med","year":2020,"url":"https://www.mdpi.com/2077-0383/9/1/253"}]},
    {"id":"res1005_eau_luts_femininos_2026","source":"https://uroweb.org/guidelines/non-neurogenic-female-luts/chapter/disease-management","members":[{"key":"eau_luts_femininos_2026","title":"EAU Guidelines on Non-neurogenic Female LUTS – Disease Management","source":"European Association of Urology","year":2026,"url":"https://uroweb.org/guidelines/non-neurogenic-female-luts/chapter/disease-management"},{"key":"__art_380","title":"EAU Guidelines on Non-neurogenic Female LUTS – Disease Management","source":"European Association of Urology","year":2026,"url":"https://uroweb.org/guidelines/non-neurogenic-female-luts/chapter/disease-management"}]},
    {"id":"res1005_aha_apneia_has_2021","source":"https://professional.heart.org/en/science-news/obstructive-sleep-apnea-and-cardiovascular-disease/top-things-to-know","members":[{"key":"aha_apneia_has_2021","title":"Obstructive Sleep Apnea and Cardiovascular Disease: A Scientific Statement From the American Heart Association","source":"Circulation","year":2021,"url":"https://professional.heart.org/en/science-news/obstructive-sleep-apnea-and-cardiovascular-disease/top-things-to-know"},{"key":"__art_381","title":"Obstructive Sleep Apnea and Cardiovascular Disease: A Scientific Statement From the American Heart Association","source":"Circulation","year":2021,"url":"https://professional.heart.org/en/science-news/obstructive-sleep-apnea-and-cardiovascular-disease/top-things-to-know"}]},
    {"id":"res1005_villa_gpa_2025","source":"https://www.msdmanuals.com/pt/profissional/dist%C3%BArbios-dos-tecidos-conjuntivo-e-musculoesquel%C3%A9tico/vasculite/granulomatose-com-poliange%C3%ADte-gpa","members":[{"key":"villa_gpa_2025","title":"Granulomatose com poliangiite (GPA)","source":"Manual MSD, versão para profissionais","year":2025,"url":"https://www.msdmanuals.com/pt/profissional/dist%C3%BArbios-dos-tecidos-conjuntivo-e-musculoesquel%C3%A9tico/vasculite/granulomatose-com-poliange%C3%ADte-gpa"},{"key":"__art_382","title":"Granulomatose com poliangiite (GPA)","source":"Manual MSD, versão para profissionais","year":2025,"url":"https://www.msdmanuals.com/pt/profissional/dist%C3%BArbios-dos-tecidos-conjuntivo-e-musculoesquel%C3%A9tico/vasculite/granulomatose-com-poliange%C3%ADte-gpa"}]},
    {"id":"res1005_ada_idosos_2026","source":"https://diabetesjournals.org/care/article/49/Supplement_1/S277/163921","members":[{"key":"ada_idosos_2026","title":"13. Older Adults: Standards of Care in Diabetes—2026","source":"Diabetes Care","year":2026,"url":"https://diabetesjournals.org/care/article/49/Supplement_1/S277/163921"},{"key":"__art_383","title":"13. Older Adults: Standards of Care in Diabetes—2026","source":"Diabetes Care","year":2026,"url":"https://diabetesjournals.org/care/article/49/Supplement_1/S277/163921"}]},
    {"id":"res1005_klein_sulfonilureia_2016","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4767194/","members":[{"key":"klein_sulfonilureia_2016","title":"Treatment of sulfonylurea and insulin overdose","source":"Br J Clin Pharmacol","year":2016,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4767194/"},{"key":"__art_384","title":"Treatment of sulfonylurea and insulin overdose","source":"Br J Clin Pharmacol","year":2016,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4767194/"}]},
    {"id":"res1005_liu_calor_2020","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6956553/","members":[{"key":"liu_calor_2020","title":"Expert consensus on the diagnosis and treatment of heat stroke in China","source":"Mil Med Res","year":2020,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6956553/"},{"key":"__art_385","title":"Expert consensus on the diagnosis and treatment of heat stroke in China","source":"Mil Med Res","year":2020,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6956553/"}]},
    {"id":"res1005_terzi_ventilacao_2022","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8740657/","members":[{"key":"terzi_ventilacao_2022","title":"Optimizing Mechanical Ventilation in Refractory ARDS","source":"Encyclopedia of Respiratory Medicine","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8740657/"},{"key":"__art_386","title":"Optimizing Mechanical Ventilation in Refractory ARDS","source":"Encyclopedia of Respiratory Medicine","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8740657/"}]},
    {"id":"res1005_hyponatremia_verbalis2022","source":"https://academic.oup.com/ejendo/article/170/3/G1/6668028","members":[{"key":"hyponatremia_verbalis2022","title":"European Clinical Practice Guideline on Hyponatraemia (ESE/ERA-EDTA 2014)","source":"Eur J Endocrinol 2014;170(3):G1-G47","year":2014,"url":"https://academic.oup.com/ejendo/article/170/3/G1/6668028"},{"key":"__art_387","title":"Clinical practice guideline on diagnosis and treatment of hyponatraemia","source":"Eur J Endocrinol","year":2014,"url":"https://academic.oup.com/ejendo/article/170/3/G1/6668028"}]},
    {"id":"res1005_surviving_sepsis_2026","source":"https://sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026","members":[{"key":"surviving_sepsis_2026","title":"SCCM/ESICM — Surviving Sepsis Campaign Adult Guidelines (2026)","source":"SCCM/ESICM. Official adult recommendations, 2026","year":2026,"url":"https://sccm.org/survivingsepsiscampaign/guidelines-and-resources/surviving-sepsis-campaign-adult-guidelines"},{"key":"__art_388","title":"Surviving Sepsis Campaign: International Guidelines for Management of Sepsis and Septic Shock 2026","source":"Crit Care Med","year":2026,"url":"https://sccm.org/clinical-resources/guidelines/guidelines/surviving-sepsis-campaign-international-guidelines-for-management-of-sepsis-and-septic-shock-2026"}]},
    {"id":"res1005_miller_responsividade_2016","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4989101/","members":[{"key":"miller_responsividade_2016","title":"Predicting and measuring fluid responsiveness with echocardiography","source":"Echo Res Pract","year":2016,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4989101/"},{"key":"__art_389","title":"Predicting and measuring fluid responsiveness with echocardiography","source":"Echo Res Pract","year":2016,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4989101/"}]},
    {"id":"res1005_siaarti_sin_citrate_2023","source":"https://pubmed.ncbi.nlm.nih.gov/37386664/","members":[{"key":"siaarti_sin_citrate_2023","title":"SIAARTI-SIN — Anticoagulação Regional por Citrato na TRS","source":"J Anesth Analg Crit Care. 2023;3(1):7","year":2023,"url":"https://pubmed.ncbi.nlm.nih.gov/37386664/"},{"key":"__art_390","title":"Regional citrate anticoagulation (RCA) in critically ill patients undergoing renal replacement therapy (RRT): expert opinion from the SIAARTI-SIN joint commission","source":"J Anesth Analg Crit Care","year":2023,"url":"https://pubmed.ncbi.nlm.nih.gov/37386664/"}]},
    {"id":"res1005_sbpt_sono_2022","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9262434/","members":[{"key":"sbpt_sono_2022","title":"Brazilian Thoracic Association Consensus on Sleep-disordered Breathing","source":"J Bras Pneumol","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9262434/"},{"key":"__art_391","title":"Brazilian Thoracic Association Consensus on Sleep-disordered Breathing","source":"J Bras Pneumol","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9262434/"}]},
    {"id":"res1005_alba_acth_2022","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9155620/","members":[{"key":"alba_acth_2022","title":"The Mount Sinai Clinical Pathway for the Diagnosis and Management of Hypercortisolism due to Ectopic ACTH Syndrome","source":"J Endocr Soc","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9155620/"},{"key":"__art_392","title":"The Mount Sinai Clinical Pathway for the Diagnosis and Management of Hypercortisolism due to Ectopic ACTH Syndrome","source":"J Endocr Soc","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9155620/"}]},
    {"id":"res1005_karkhanis_pleura_2012","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4753987/","members":[{"key":"karkhanis_pleura_2012","title":"Pleural effusion: diagnosis, treatment, and management","source":"Open Access Emerg Med","year":2012,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4753987/"},{"key":"__art_393","title":"Pleural effusion: diagnosis, treatment, and management","source":"Open Access Emerg Med","year":2012,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4753987/"}]},
    {"id":"res1005_kamel_halperin_urine_electrolytes_2021","source":"https://pmc.ncbi.nlm.nih.gov/articles/8116912/","members":[{"key":"kamel_halperin_urine_electrolytes_2021","title":"Kamel e Halperin — Índices urinários (2021)","source":"Kidney International Reports 2021;6(5):1211–1224","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/8116912/"},{"key":"__art_394","title":"Kamel e Halperin — Índices urinários (2021)","source":"Kidney International Reports 2021;6(5):1211–1224","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/8116912/"}]},
    {"id":"res1005_cdc_calor_medicamentos_2025","source":"https://www.cdc.gov/heat-health/hcp/clinical-guidance/heat-and-medications-guidance-for-clinicians.html","members":[{"key":"cdc_calor_medicamentos_2025","title":"Heat and Medications – Guidance for Clinicians","source":"CDC","year":2025,"url":"https://www.cdc.gov/heat-health/hcp/clinical-guidance/heat-and-medications-guidance-for-clinicians.html"},{"key":"__art_395","title":"Heat and Medications – Guidance for Clinicians","source":"CDC","year":2025,"url":"https://www.cdc.gov/heat-health/hcp/clinical-guidance/heat-and-medications-guidance-for-clinicians.html"}]},
    {"id":"res1005_brocklebank_dgke_2020","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC7242908/","members":[{"key":"brocklebank_dgke_2020","title":"Long-term outcomes and response to treatment in diacylglycerol kinase epsilon nephropathy","source":"Kidney Int","year":2020,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC7242908/"},{"key":"__art_396","title":"Long-term outcomes and response to treatment in diacylglycerol kinase epsilon nephropathy","source":"Kidney Int","year":2020,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC7242908/"}]},
    {"id":"res1005_bhogal_ascite_2013","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6448608/","members":[{"key":"bhogal_ascite_2013","title":"Treatment of refractory ascites","source":"Clin Liver Dis (Hoboken)","year":2013,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6448608/"},{"key":"__art_397","title":"Treatment of refractory ascites","source":"Clin Liver Dis (Hoboken)","year":2013,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6448608/"}]},
    {"id":"res1005_leaf_hiperfosfatemia_2013","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5505500/","members":[{"key":"leaf_hiperfosfatemia_2013","title":"A Physiologic-Based Approach to the Evaluation of a Patient With Hyperphosphatemia","source":"Am J Kidney Dis","year":2013,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5505500/"},{"key":"__art_398","title":"A Physiologic-Based Approach to the Evaluation of a Patient With Hyperphosphatemia","source":"Am J Kidney Dis","year":2013,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5505500/"}]},
    {"id":"res1005_routsi_desmame_2019","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6326918/","members":[{"key":"routsi_desmame_2019","title":"Weaning failure of cardiovascular origin: how to suspect, detect and treat—a review of the literature","source":"Ann Intensive Care","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6326918/"},{"key":"__art_399","title":"Weaning failure of cardiovascular origin: how to suspect, detect and treat—a review of the literature","source":"Ann Intensive Care","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6326918/"}]},
    {"id":"res1005_esc_insuficiencia_cardiaca_2021","source":"https://academic.oup.com/eurheartj/article/42/36/3599/6358045","members":[{"key":"esc_insuficiencia_cardiaca_2021","title":"2021 ESC Guidelines for the diagnosis and treatment of acute and chronic heart failure","source":"Eur Heart J","year":2021,"url":"https://academic.oup.com/eurheartj/article/42/36/3599/6358045"},{"key":"__art_400","title":"2021 ESC Guidelines for the diagnosis and treatment of acute and chronic heart failure","source":"Eur Heart J","year":2021,"url":"https://academic.oup.com/eurheartj/article/42/36/3599/6358045"}]},
    {"id":"res1005_stravitz_falencia_hepatica_2023","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10521792/","members":[{"key":"stravitz_falencia_hepatica_2023","title":"Future directions in acute liver failure","source":"Hepatology","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10521792/"},{"key":"__art_401","title":"Future directions in acute liver failure","source":"Hepatology","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10521792/"}]},
    {"id":"res1005_ags_beers_2023","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12478568/","members":[{"key":"ags_beers_2023","title":"American Geriatrics Society 2023 updated AGS Beers Criteria® for potentially inappropriate medication use in older adults","source":"J Am Geriatr Soc","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12478568/"},{"key":"__art_402","title":"American Geriatrics Society 2023 updated AGS Beers Criteria® for potentially inappropriate medication use in older adults","source":"J Am Geriatr Soc","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12478568/"}]},
    {"id":"res1005_milani_urinalysis_2023","source":"https://www.ncbi.nlm.nih.gov/sites/books/NBK557685/","members":[{"key":"milani_urinalysis_2023","title":"Urinalysis","source":"StatPearls","year":2023,"url":"https://www.ncbi.nlm.nih.gov/sites/books/NBK557685/"},{"key":"__art_403","title":"Urinalysis","source":"StatPearls","year":2023,"url":"https://www.ncbi.nlm.nih.gov/sites/books/NBK557685/"}]},
    {"id":"res1005_cdc_psgn_2025","source":"https://www.cdc.gov/group-a-strep/hcp/clinical-guidance/post-streptococcal-glomerulonephritis.html","members":[{"key":"cdc_psgn_2025","title":"Clinical Guidelines for Post-Streptococcal Glomerulonephritis","source":"Centers for Disease Control and Prevention","year":2025,"url":"https://www.cdc.gov/group-a-strep/hcp/clinical-guidance/post-streptococcal-glomerulonephritis.html"},{"key":"__art_404","title":"Clinical Guidelines for Post-Streptococcal Glomerulonephritis","source":"Centers for Disease Control and Prevention","year":2025,"url":"https://www.cdc.gov/group-a-strep/hcp/clinical-guidance/post-streptococcal-glomerulonephritis.html"}]},
    {"id":"res1005_bokenkamp_proteinuria_2020","source":"https://pubmed.ncbi.nlm.nih.gov/31925536/","members":[{"key":"bokenkamp_proteinuria_2020","title":"Proteinuria—take a closer look!","source":"Pediatric Nephrology","year":2020,"url":"https://pubmed.ncbi.nlm.nih.gov/31925536/"},{"key":"__art_405","title":"Proteinuria—take a closer look!","source":"Pediatric Nephrology","year":2020,"url":"https://pubmed.ncbi.nlm.nih.gov/31925536/"}]},
    {"id":"res1005_spellerberg_strep_2022","source":"https://www.ncbi.nlm.nih.gov/books/NBK587110/","members":[{"key":"spellerberg_strep_2022","title":"Laboratory Diagnosis of Streptococcus pyogenes (group A streptococci)","source":"Streptococcus pyogenes: Basic Biology to Clinical Manifestations, 2ª edição","year":2022,"url":"https://www.ncbi.nlm.nih.gov/books/NBK587110/"},{"key":"__art_406","title":"Laboratory Diagnosis of Streptococcus pyogenes (group A streptococci)","source":"Streptococcus pyogenes: Basic Biology to Clinical Manifestations, 2ª edição","year":2022,"url":"https://www.ncbi.nlm.nih.gov/books/NBK587110/"}]},
    {"id":"res1005_brodsky_anticoagulant_nephropathy_2018","source":"https://pubmed.ncbi.nlm.nih.gov/30420420/","members":[{"key":"brodsky_anticoagulant_nephropathy_2018","title":"Anticoagulant-Related Nephropathy","source":"JASN","year":2018,"url":"https://pubmed.ncbi.nlm.nih.gov/30420420/"},{"key":"__art_407","title":"Anticoagulant-Related Nephropathy","source":"JASN","year":2018,"url":"https://pubmed.ncbi.nlm.nih.gov/30420420/"}]},
    {"id":"res1005_ehra_noac_2021","source":"https://academic.oup.com/europace/article/23/10/1612/6247378","members":[{"key":"ehra_noac_2021","title":"2021 European Heart Rhythm Association Practical Guide on the Use of Non-Vitamin K Antagonist Oral Anticoagulants in Patients with Atrial Fibrillation","source":"Europace","year":2021,"url":"https://academic.oup.com/europace/article/23/10/1612/6247378"},{"key":"__art_408","title":"2021 European Heart Rhythm Association Practical Guide on the Use of Non-Vitamin K Antagonist Oral Anticoagulants in Patients with Atrial Fibrillation","source":"Europace","year":2021,"url":"https://academic.oup.com/europace/article/23/10/1612/6247378"}]},
    {"id":"res1005_cho_tma_transplant_2023","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10090829/","members":[{"key":"cho_tma_transplant_2023","title":"Characteristics and management of thrombotic microangiopathy in kidney transplantation","source":"Korean Journal of Transplantation","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10090829/"},{"key":"__art_409","title":"Characteristics and management of thrombotic microangiopathy in kidney transplantation","source":"Korean Journal of Transplantation","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10090829/"}]},
    {"id":"res1005_cfm_me_2173_2017","source":"https://www.saude.pa.gov.br/wp-content/uploads/2025/08/ANEXO-4-RESOLUCAO-CFM-2173.pdf","members":[{"key":"cfm_me_2173_2017","title":"Resolução CFM nº 2.173/2017 – Critérios do diagnóstico de morte encefálica","source":"CFM","year":2017,"url":"https://www.saude.pa.gov.br/wp-content/uploads/2025/08/ANEXO-4-RESOLUCAO-CFM-2173.pdf"},{"key":"__art_410","title":"Resolução CFM nº 2.173/2017 – Critérios do diagnóstico de morte encefálica","source":"CFM","year":2017,"url":"https://www.saude.pa.gov.br/wp-content/uploads/2025/08/ANEXO-4-RESOLUCAO-CFM-2173.pdf"}]},
    {"id":"res1005_mehr_xgp_2026","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC13573023/","members":[{"key":"mehr_xgp_2026","title":"Management of Xanthogranulomatous Pyelonephritis: A Review of Current Evidence and Treatment Strategies and a Proposed Clinical Management Algorithm","source":"Urology","year":2026,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC13573023/"},{"key":"__art_411","title":"Management of Xanthogranulomatous Pyelonephritis: A Review of Current Evidence and Treatment Strategies and a Proposed Clinical Management Algorithm","source":"Urology","year":2026,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC13573023/"}]},
    {"id":"res1005_shahbaz_crcl_2024","source":"https://www.ncbi.nlm.nih.gov/books/NBK544228/","members":[{"key":"shahbaz_crcl_2024","title":"Creatinine Clearance","source":"StatPearls","year":2024,"url":"https://www.ncbi.nlm.nih.gov/books/NBK544228/"},{"key":"__art_412","title":"Creatinine Clearance","source":"StatPearls","year":2024,"url":"https://www.ncbi.nlm.nih.gov/books/NBK544228/"}]},
    {"id":"res1005_han_columbia_fsgs_2016","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4876206/","members":[{"key":"han_columbia_fsgs_2016","title":"Practical Application of Columbia Classification for Focal Segmental Glomerulosclerosis","source":"BioMed Research International","year":2016,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4876206/"},{"key":"__art_413","title":"Practical Application of Columbia Classification for Focal Segmental Glomerulosclerosis","source":"BioMed Research International","year":2016,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4876206/"}]},
    {"id":"res1005_bhaskaran_virtual_crossmatch_2022","source":"https://pubmed.ncbi.nlm.nih.gov/35685330/","members":[{"key":"bhaskaran_virtual_crossmatch_2022","title":"Principles of Virtual Crossmatch Testing for Kidney Transplantation","source":"Kidney International Reports","year":2022,"url":"https://pubmed.ncbi.nlm.nih.gov/35685330/"},{"key":"__art_414","title":"Principles of Virtual Crossmatch Testing for Kidney Transplantation","source":"Kidney International Reports","year":2022,"url":"https://pubmed.ncbi.nlm.nih.gov/35685330/"}]},
    {"id":"res1005_uffing_iga_recurrence_2021","source":"https://pubmed.ncbi.nlm.nih.gov/34362788/","members":[{"key":"uffing_iga_recurrence_2021","title":"Recurrence of IgA Nephropathy after Kidney Transplantation in Adults","source":"CJASN","year":2021,"url":"https://pubmed.ncbi.nlm.nih.gov/34362788/"},{"key":"__art_415","title":"Recurrence of IgA Nephropathy after Kidney Transplantation in Adults","source":"CJASN","year":2021,"url":"https://pubmed.ncbi.nlm.nih.gov/34362788/"}]},
    {"id":"res1005_kdigo_anemia_diagnosis_2012","source":"https://pubmed.ncbi.nlm.nih.gov/25018948/","members":[{"key":"kdigo_anemia_diagnosis_2012","title":"Chapter 1: Diagnosis and evaluation of anemia in CKD","source":"Kidney Int Suppl (2011)","year":2012,"url":"https://pubmed.ncbi.nlm.nih.gov/25018948/"},{"key":"__art_416","title":"Chapter 1: Diagnosis and evaluation of anemia in CKD","source":"Kidney Int Suppl (2011)","year":2012,"url":"https://pubmed.ncbi.nlm.nih.gov/25018948/"}]},
    {"id":"res1005_alicic_agents_2022","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9727535/","members":[{"key":"alicic_agents_2022","title":"Use of Glucose-Lowering Agents in Diabetes and CKD","source":"Kidney International Reports","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9727535/"},{"key":"__art_417","title":"Use of Glucose-Lowering Agents in Diabetes and CKD","source":"Kidney International Reports","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9727535/"}]},
    {"id":"res1005_aua_microhematuria_2025","source":"https://www.auanet.org/documents/Guidelines/PDF/2025%20Guidelines/MH%20Unabridged%2002.2025FINAL4.pdf","members":[{"key":"aua_microhematuria_2025","title":"Microhematuria, AUA/SUFU Guideline (2020, amended 2025)","source":"American Urological Association","year":2025,"url":"https://www.auanet.org/documents/Guidelines/PDF/2025%20Guidelines/MH%20Unabridged%2002.2025FINAL4.pdf"},{"key":"__art_418","title":"Microhematuria, AUA/SUFU Guideline (2020, amended 2025)","source":"American Urological Association","year":2025,"url":"https://www.auanet.org/documents/Guidelines/PDF/2025%20Guidelines/MH%20Unabridged%2002.2025FINAL4.pdf"}]},
    {"id":"res1005_gupta_aki_cancer_2022","source":"https://pubmed.ncbi.nlm.nih.gov/35338071/","members":[{"key":"gupta_aki_cancer_2022","title":"Acute Kidney Injury in Critically Ill Patients with Cancer","source":"Clin J Am Soc Nephrol","year":2022,"url":"https://pubmed.ncbi.nlm.nih.gov/35338071/"},{"key":"__art_419","title":"Acute Kidney Injury in Critically Ill Patients with Cancer","source":"Clin J Am Soc Nephrol","year":2022,"url":"https://pubmed.ncbi.nlm.nih.gov/35338071/"}]},
    {"id":"res1005_kovesdy_pew_2013","source":"https://pubmed.ncbi.nlm.nih.gov/23636234/","members":[{"key":"kovesdy_pew_2013","title":"Management of protein-energy wasting in non-dialysis-dependent chronic kidney disease: reconciling low protein intake with nutritional therapy","source":"Am J Clin Nutr","year":2013,"url":"https://pubmed.ncbi.nlm.nih.gov/23636234/"},{"key":"__art_420","title":"Management of protein-energy wasting in non-dialysis-dependent chronic kidney disease: reconciling low protein intake with nutritional therapy","source":"Am J Clin Nutr","year":2013,"url":"https://pubmed.ncbi.nlm.nih.gov/23636234/"}]},
    {"id":"res1005_kdoqi_nutrition_2020","source":"https://pubmed.ncbi.nlm.nih.gov/32829751/","members":[{"key":"kdoqi_nutrition_2020","title":"KDOQI Clinical Practice Guideline for Nutrition in CKD: 2020 Update","source":"Am J Kidney Dis","year":2020,"url":"https://pubmed.ncbi.nlm.nih.gov/32829751/"},{"key":"__art_421","title":"KDOQI Clinical Practice Guideline for Nutrition in CKD: 2020 Update","source":"Am J Kidney Dis","year":2020,"url":"https://pubmed.ncbi.nlm.nih.gov/32829751/"}]},
    {"id":"res1005_mallik_dkd_2022","source":"https://pubmed.ncbi.nlm.nih.gov/35281302/","members":[{"key":"mallik_dkd_2022","title":"Pharmacotherapy to delay the progression of diabetic kidney disease in people with type 2 diabetes: past, present and future","source":"Ther Adv Endocrinol Metab","year":2022,"url":"https://pubmed.ncbi.nlm.nih.gov/35281302/"},{"key":"__art_422","title":"Pharmacotherapy to delay the progression of diabetic kidney disease in people with type 2 diabetes: past, present and future","source":"Ther Adv Endocrinol Metab","year":2022,"url":"https://pubmed.ncbi.nlm.nih.gov/35281302/"}]},
    {"id":"res1005_perazella_nefropatias_cristalinas_2021","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8640557/","members":[{"key":"perazella_nefropatias_cristalinas_2021","title":"The Crystalline Nephropathies","source":"Kidney Int Rep","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8640557/"},{"key":"__art_423","title":"The Crystalline Nephropathies","source":"Kidney Int Rep","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8640557/"}]},
    {"id":"res1005_kashtan_alport_2021","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8149282/","members":[{"key":"kashtan_alport_2021","title":"Multidisciplinary Management of Alport Syndrome: Current Perspectives","source":"J Multidiscip Healthc","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8149282/"},{"key":"__art_424","title":"Multidisciplinary Management of Alport Syndrome: Current Perspectives","source":"J Multidiscip Healthc","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8149282/"}]},
    {"id":"res1005_roumeliotis_pd_2020","source":"https://pubmed.ncbi.nlm.nih.gov/32423139/","members":[{"key":"roumeliotis_pd_2020","title":"Unfavorable Effects of Peritoneal Dialysis Solutions on the Peritoneal Membrane: The Role of Oxidative Stress","source":"Biomolecules","year":2020,"url":"https://pubmed.ncbi.nlm.nih.gov/32423139/"},{"key":"__art_425","title":"Unfavorable Effects of Peritoneal Dialysis Solutions on the Peritoneal Membrane: The Role of Oxidative Stress","source":"Biomolecules","year":2020,"url":"https://pubmed.ncbi.nlm.nih.gov/32423139/"}]},
    {"id":"res1005_morelle_peritoneal_membrane_2024","source":"https://pubmed.ncbi.nlm.nih.gov/37616463/","members":[{"key":"morelle_peritoneal_membrane_2024","title":"The Peritoneal Membrane and Its Role in Peritoneal Dialysis","source":"Clin J Am Soc Nephrol","year":2024,"url":"https://pubmed.ncbi.nlm.nih.gov/37616463/"},{"key":"__art_426","title":"The Peritoneal Membrane and Its Role in Peritoneal Dialysis","source":"Clin J Am Soc Nephrol","year":2024,"url":"https://pubmed.ncbi.nlm.nih.gov/37616463/"}]},
    {"id":"res1005_alchi_mpgn_2010","source":"https://pubmed.ncbi.nlm.nih.gov/19908070/","members":[{"key":"alchi_mpgn_2010","title":"Membranoproliferative glomerulonephritis","source":"Pediatr Nephrol","year":2010,"url":"https://pubmed.ncbi.nlm.nih.gov/19908070/"},{"key":"__art_427","title":"Membranoproliferative glomerulonephritis","source":"Pediatr Nephrol","year":2010,"url":"https://pubmed.ncbi.nlm.nih.gov/19908070/"}]},
    {"id":"res1005_novak_iga_glycans_2008","source":"https://pubmed.ncbi.nlm.nih.gov/18222349/","members":[{"key":"novak_iga_glycans_2008","title":"IgA glycosylation and IgA immune complexes in the pathogenesis of IgA nephropathy","source":"Semin Nephrol","year":2008,"url":"https://pubmed.ncbi.nlm.nih.gov/18222349/"},{"key":"__art_428","title":"IgA glycosylation and IgA immune complexes in the pathogenesis of IgA nephropathy","source":"Semin Nephrol","year":2008,"url":"https://pubmed.ncbi.nlm.nih.gov/18222349/"}]},
    {"id":"res1005_cornecle_gall_propkd_2016","source":"https://pubmed.ncbi.nlm.nih.gov/26150605/","members":[{"key":"cornecle_gall_propkd_2016","title":"The PROPKD Score: A New Algorithm to Predict Renal Survival in Autosomal Dominant Polycystic Kidney Disease","source":"J Am Soc Nephrol","year":2016,"url":"https://pubmed.ncbi.nlm.nih.gov/26150605/"},{"key":"__art_429","title":"The PROPKD Score: A New Algorithm to Predict Renal Survival in Autosomal Dominant Polycystic Kidney Disease","source":"J Am Soc Nephrol","year":2016,"url":"https://pubmed.ncbi.nlm.nih.gov/26150605/"}]},
    {"id":"res1005_tideman_warfarin_2015","source":"https://pubmed.ncbi.nlm.nih.gov/26648615/","members":[{"key":"tideman_warfarin_2015","title":"How to manage warfarin therapy","source":"Aust Prescr","year":2015,"url":"https://pubmed.ncbi.nlm.nih.gov/26648615/"},{"key":"__art_430","title":"How to manage warfarin therapy","source":"Aust Prescr","year":2015,"url":"https://pubmed.ncbi.nlm.nih.gov/26648615/"}]},
    {"id":"res1005_dilullo_crs_2017","source":"https://pubmed.ncbi.nlm.nih.gov/28460776/","members":[{"key":"dilullo_crs_2017","title":"Pathophysiology of the cardio-renal syndromes types 1-5: An uptodate","source":"Indian Heart J","year":2017,"url":"https://pubmed.ncbi.nlm.nih.gov/28460776/"},{"key":"__art_431","title":"Pathophysiology of the cardio-renal syndromes types 1-5: An uptodate","source":"Indian Heart J","year":2017,"url":"https://pubmed.ncbi.nlm.nih.gov/28460776/"}]},
    {"id":"res1005_cdc_vvc_2021","source":"https://www.cdc.gov/std/treatment-guidelines/candidiasis.htm","members":[{"key":"cdc_vvc_2021","title":"Vulvovaginal Candidiasis, STI Treatment Guidelines","source":"Centers for Disease Control and Prevention","year":2021,"url":"https://www.cdc.gov/std/treatment-guidelines/candidiasis.htm"},{"key":"__art_432","title":"Vulvovaginal Candidiasis, STI Treatment Guidelines","source":"Centers for Disease Control and Prevention","year":2021,"url":"https://www.cdc.gov/std/treatment-guidelines/candidiasis.htm"}]},
    {"id":"res03_amplify_agnelli_2013","source":"https://pubmed.ncbi.nlm.nih.gov/23808982/","members":[{"key":"amplify_agnelli_2013","title":"Oral Apixaban for the Treatment of Acute Venous Thromboembolism","source":"The New England Journal of Medicine","year":2013,"url":"https://pubmed.ncbi.nlm.nih.gov/23808982/"},{"key":"__art_276","title":"Oral Apixaban for the Treatment of Acute Venous Thromboembolism","source":"The New England Journal of Medicine","year":2013,"url":"https://pubmed.ncbi.nlm.nih.gov/23808982/"}]},
    {"id":"res03_mandt_apixabana_renal_2024","source":"https://link.springer.com/article/10.1007/s40256-024-00664-2","members":[{"key":"mandt_apixabana_renal_2024","title":"Apixaban Use in Patients with Kidney Impairment: A Review of Pharmacokinetic, Interventional, and Observational Study Data","source":"American Journal of Cardiovascular Drugs","year":2024,"url":"https://link.springer.com/article/10.1007/s40256-024-00664-2"},{"key":"__art_277","title":"Apixaban Use in Patients with Kidney Impairment: A Review of Pharmacokinetic, Interventional, and Observational Study Data","source":"American Journal of Cardiovascular Drugs","year":2024,"url":"https://link.springer.com/article/10.1007/s40256-024-00664-2"}]},
    {"id":"res03_alport_erknet_era_espn_guideline_2024","source":"https://academic.oup.com/ndt/article/40/6/1091/7915083","members":[{"key":"alport_erknet_era_espn_guideline_2024","title":"Torra et al. — Alport: diretriz ERKNet/ERA/ESPN 2024 (edição 2025)","source":"Nephrol Dial Transplant. 2025;40(6):1091–1106. DOI 10.1093/ndt/gfae265","year":2025,"url":"https://academic.oup.com/ndt/article/40/6/1091/7915083"},{"key":"__art_278","title":"Diagnosis, management and treatment of the Alport syndrome – 2024 guideline on behalf of ERKNet, ERA and ESPN","source":"Nephrology Dialysis Transplantation","year":2025,"url":"https://academic.oup.com/ndt/article/40/6/1091/7915083"}]},
    {"id":"res03_browne_alport_retransplant_2004","source":"https://pubmed.ncbi.nlm.nih.gov/14717941/","members":[{"key":"browne_alport_retransplant_2004","title":"Retransplantation in Alport post-transplant anti-GBM disease","source":"Kidney International","year":2004,"url":"https://pubmed.ncbi.nlm.nih.gov/14717941/"},{"key":"__art_279","title":"Retransplantation in Alport post-transplant anti-GBM disease","source":"Kidney International","year":2004,"url":"https://pubmed.ncbi.nlm.nih.gov/14717941/"}]},
    {"id":"res03_perazella_juncos_osmotic_2022","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9034826/","members":[{"key":"perazella_juncos_osmotic_2022","title":"Drug-Induced Osmotic Nephropathy: Add SGLT2-Inhibitors to the List?","source":"Kidney360","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9034826/"},{"key":"__art_280","title":"Drug-Induced Osmotic Nephropathy: Add SGLT2-Inhibitors to the List?","source":"Kidney360","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9034826/"}]},
    {"id":"res03_perez_mannitol_2002","source":"https://pubmed.ncbi.nlm.nih.gov/12381962/","members":[{"key":"perez_mannitol_2002","title":"Acute renal failure following massive mannitol infusion","source":"American Journal of Nephrology","year":2002,"url":"https://pubmed.ncbi.nlm.nih.gov/12381962/"},{"key":"__art_281","title":"Acute renal failure following massive mannitol infusion","source":"American Journal of Nephrology","year":2002,"url":"https://pubmed.ncbi.nlm.nih.gov/12381962/"}]},
    {"id":"res03_acr_vf_takayasu_2021","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12344504/","members":[{"key":"acr_vf_takayasu_2021","title":"2021 American College of Rheumatology/Vasculitis Foundation Guideline for the Management of Giant Cell Arteritis and Takayasu Arteritis","source":"Arthritis Care & Research","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12344504/"},{"key":"__art_282","title":"2021 American College of Rheumatology/Vasculitis Foundation Guideline for the Management of Giant Cell Arteritis and Takayasu Arteritis","source":"Arthritis Care & Research","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12344504/"}]},
    {"id":"res03_euvrard_tumorapa_2012","source":"https://pubmed.ncbi.nlm.nih.gov/22830463/","members":[{"key":"euvrard_tumorapa_2012","title":"Sirolimus and Secondary Skin-Cancer Prevention in Kidney Transplantation","source":"The New England Journal of Medicine","year":2012,"url":"https://pubmed.ncbi.nlm.nih.gov/22830463/"},{"key":"__art_283","title":"Sirolimus and Secondary Skin-Cancer Prevention in Kidney Transplantation","source":"The New England Journal of Medicine","year":2012,"url":"https://pubmed.ncbi.nlm.nih.gov/22830463/"}]},
    {"id":"res03_hoogendijk_sirolimus_scc_2013","source":"https://pubmed.ncbi.nlm.nih.gov/23358973/","members":[{"key":"hoogendijk_sirolimus_scc_2013","title":"Two-Year Randomized Controlled Prospective Trial Converting Treatment of Stable Renal Transplant Recipients With Cutaneous Invasive Squamous Cell Carcinomas to Sirolimus","source":"Journal of Clinical Oncology","year":2013,"url":"https://pubmed.ncbi.nlm.nih.gov/23358973/"},{"key":"__art_284","title":"Two-Year Randomized Controlled Prospective Trial Converting Treatment of Stable Renal Transplant Recipients With Cutaneous Invasive Squamous Cell Carcinomas to Sirolimus","source":"Journal of Clinical Oncology","year":2013,"url":"https://pubmed.ncbi.nlm.nih.gov/23358973/"}]},
    {"id":"res03_whitley_transplante_carcinoma_2026","source":"https://pubmed.ncbi.nlm.nih.gov/41415033/","members":[{"key":"whitley_transplante_carcinoma_2026","title":"Consensus-based Recommendations on the Management of Immunosuppression After Squamous Cell Carcinoma Diagnosis in Kidney Transplant Recipients: An International Delphi Consensus Statement","source":"Transplantation Direct","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/41415033/"},{"key":"__art_285","title":"Consensus-based Recommendations on the Management of Immunosuppression After Squamous Cell Carcinoma Diagnosis in Kidney Transplant Recipients: An International Delphi Consensus Statement","source":"Transplantation Direct","year":2026,"url":"https://pubmed.ncbi.nlm.nih.gov/41415033/"}]},
    {"id":"res03_ada_older_adults_2027","source":"https://diabetesjournals.org/care/article/50/Supplement_1/S311/173026/13-Older-Adults-Standards-of-Care-in-Diabetes-2027","members":[{"key":"ada_older_adults_2027","title":"13. Older Adults: Standards of Care in Diabetes—2027","source":"Diabetes Care","year":2027,"url":"https://diabetesjournals.org/care/article/50/Supplement_1/S311/173026/13-Older-Adults-Standards-of-Care-in-Diabetes-2027"},{"key":"__art_286","title":"13. Older Adults: Standards of Care in Diabetes—2027","source":"Diabetes Care","year":2027,"url":"https://diabetesjournals.org/care/article/50/Supplement_1/S311/173026/13-Older-Adults-Standards-of-Care-in-Diabetes-2027"}]},
    {"id":"res03_ada_ckd_2027","source":"https://diabetesjournals.org/care/article/50/Supplement_1/S279/173021/11-Chronic-Kidney-Disease-and-Risk-Management","members":[{"key":"ada_ckd_2027","title":"11. Chronic Kidney Disease and Risk Management: Standards of Care in Diabetes—2027","source":"Diabetes Care","year":2027,"url":"https://diabetesjournals.org/care/article/50/Supplement_1/S279/173021/11-Chronic-Kidney-Disease-and-Risk-Management"},{"key":"__art_287","title":"11. Chronic Kidney Disease and Risk Management: Standards of Care in Diabetes—2027","source":"Diabetes Care","year":2027,"url":"https://diabetesjournals.org/care/article/50/Supplement_1/S279/173021/11-Chronic-Kidney-Disease-and-Risk-Management"}]},
    {"id":"res03_eau_paediatric_daytime_2026","source":"https://uroweb.org/guidelines/paediatric-urology/chapter/daytime-lower-urinary-tract-conditions","members":[{"key":"eau_paediatric_daytime_2026","title":"EAU Guidelines on Paediatric Urology – Daytime Lower Urinary Tract Conditions","source":"European Association of Urology","year":2026,"url":"https://uroweb.org/guidelines/paediatric-urology/chapter/daytime-lower-urinary-tract-conditions"},{"key":"__art_288","title":"EAU Guidelines on Paediatric Urology – Daytime Lower Urinary Tract Conditions","source":"European Association of Urology","year":2026,"url":"https://uroweb.org/guidelines/paediatric-urology/chapter/daytime-lower-urinary-tract-conditions"}]},
    {"id":"res03_ms_hiv_adultos_modulo_1_2024","source":"https://bvsms.saude.gov.br/bvs/publicacoes/pcdt_manejo_hiv_adultos_modulo1.pdf#page=78","members":[{"key":"ms_hiv_adultos_modulo_1_2024","title":"Protocolo Clínico e Diretrizes Terapêuticas para Manejo da Infecção pelo HIV em Adultos – Módulo I – Tratamento","source":"Ministério da Saúde","year":2024,"url":"https://bvsms.saude.gov.br/bvs/publicacoes/pcdt_manejo_hiv_adultos_modulo1.pdf#page=78"},{"key":"__art_289","title":"Protocolo Clínico e Diretrizes Terapêuticas para Manejo da Infecção pelo HIV em Adultos – Módulo I – Tratamento","source":"Ministério da Saúde","year":2024,"url":"https://bvsms.saude.gov.br/bvs/publicacoes/pcdt_manejo_hiv_adultos_modulo1.pdf#page=78"}]},
    {"id":"res03_hamada_atazanavir_stones_2012","source":"https://pubmed.ncbi.nlm.nih.gov/22820542/","members":[{"key":"hamada_atazanavir_stones_2012","title":"High incidence of renal stones among HIV-infected patients on ritonavir-boosted atazanavir than in those receiving other protease inhibitor-containing antiretroviral therapy","source":"Clinical Infectious Diseases","year":2012,"url":"https://pubmed.ncbi.nlm.nih.gov/22820542/"},{"key":"__art_290","title":"High incidence of renal stones among HIV-infected patients on ritonavir-boosted atazanavir than in those receiving other protease inhibitor-containing antiretroviral therapy","source":"Clinical Infectious Diseases","year":2012,"url":"https://pubmed.ncbi.nlm.nih.gov/22820542/"}]},
    {"id":"res03_thomas_renal_parenchymal_imaging_2022","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9273813/","members":[{"key":"thomas_renal_parenchymal_imaging_2022","title":"Spilling the Beans: An Inside Scoop on the Imaging of Renal Parenchymal Disease","source":"Abdominal Radiology","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9273813/"},{"key":"__art_291","title":"Spilling the Beans: An Inside Scoop on the Imaging of Renal Parenchymal Disease","source":"Abdominal Radiology","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9273813/"}]},
    {"id":"res03_frimat_cortical_necrosis_2016","source":"https://pubmed.ncbi.nlm.nih.gov/26786299/","members":[{"key":"frimat_cortical_necrosis_2016","title":"Renal Cortical Necrosis in Postpartum Hemorrhage: A Case Series","source":"American Journal of Kidney Diseases","year":2016,"url":"https://pubmed.ncbi.nlm.nih.gov/26786299/"},{"key":"__art_292","title":"Renal Cortical Necrosis in Postpartum Hemorrhage: A Case Series","source":"American Journal of Kidney Diseases","year":2016,"url":"https://pubmed.ncbi.nlm.nih.gov/26786299/"}]},
    {"id":"res03_ms_pcdt_insuficiencia_adrenal_2020","source":"https://www.gov.br/saude/pt-br/assuntos/pcdt/i/insuficiencia-adrenal#page=8","members":[{"key":"ms_pcdt_insuficiencia_adrenal_2020","title":"Protocolo Clínico e Diretrizes Terapêuticas da Insuficiência Adrenal","source":"Ministério da Saúde","year":2020,"url":"https://www.gov.br/saude/pt-br/assuntos/pcdt/i/insuficiencia-adrenal#page=8"},{"key":"__art_293","title":"Protocolo Clínico e Diretrizes Terapêuticas da Insuficiência Adrenal","source":"Ministério da Saúde","year":2020,"url":"https://www.gov.br/saude/pt-br/assuntos/pcdt/i/insuficiencia-adrenal#page=8"}]},
    {"id":"res03_bornstein_primary_adrenal_2016","source":"https://support.endocrine.org/clinical-practice-guidelines/primary-adrenal-insufficiency","members":[{"key":"bornstein_primary_adrenal_2016","title":"Diagnosis and Treatment of Primary Adrenal Insufficiency: An Endocrine Society Clinical Practice Guideline","source":"The Journal of Clinical Endocrinology & Metabolism","year":2016,"url":"https://support.endocrine.org/clinical-practice-guidelines/primary-adrenal-insufficiency"},{"key":"__art_294","title":"Diagnosis and Treatment of Primary Adrenal Insufficiency: An Endocrine Society Clinical Practice Guideline","source":"The Journal of Clinical Endocrinology & Metabolism","year":2016,"url":"https://support.endocrine.org/clinical-practice-guidelines/primary-adrenal-insufficiency"}]},
    {"id":"res03_portales_dialysis_amyloidosis_2020","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8815520/","members":[{"key":"portales_dialysis_amyloidosis_2020","title":"Beta-2 Microglobulin Amyloidosis: Past, Present, and Future","source":"Kidney360","year":2020,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8815520/"},{"key":"__art_295","title":"Beta-2 Microglobulin Amyloidosis: Past, Present, and Future","source":"Kidney360","year":2020,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8815520/"}]},
    {"id":"res03_bardin_amyloid_hd_1987","source":"https://pubmed.ncbi.nlm.nih.gov/3310621/","members":[{"key":"bardin_amyloid_hd_1987","title":"Hemodialysis-associated amyloidosis and beta-2 microglobulin. Clinical and immunohistochemical study","source":"The American Journal of Medicine","year":1987,"url":"https://pubmed.ncbi.nlm.nih.gov/3310621/"},{"key":"__art_296","title":"Hemodialysis-associated amyloidosis and beta-2 microglobulin. Clinical and immunohistochemical study","source":"The American Journal of Medicine","year":1987,"url":"https://pubmed.ncbi.nlm.nih.gov/3310621/"}]},
    {"id":"res03_dhhs_hiv_transplantation_2024","source":"https://clinicalinfo.hiv.gov/sites/clinicalinfo/files/guidelines/documents/adult-adolescent-arv/transplantation-adult-adolescent-arv.pdf#page=6","members":[{"key":"dhhs_hiv_transplantation_2024","title":"Transplantation in People With HIV","source":"U.S. Department of Health and Human Services · ClinicalInfo","year":2024,"url":"https://clinicalinfo.hiv.gov/sites/clinicalinfo/files/guidelines/documents/adult-adolescent-arv/transplantation-adult-adolescent-arv.pdf#page=6"},{"key":"__art_297","title":"Transplantation in People With HIV","source":"U.S. Department of Health and Human Services · ClinicalInfo","year":2024,"url":"https://clinicalinfo.hiv.gov/sites/clinicalinfo/files/guidelines/documents/adult-adolescent-arv/transplantation-adult-adolescent-arv.pdf#page=6"}]},
    {"id":"res03_hypercalcemia_malignancy_endo_2022","source":"https://academic.oup.com/jcem/article/108/3/507/6916871","members":[{"key":"hypercalcemia_malignancy_endo_2022","title":"Endocrine Society — Hypercalcemia of Malignancy Guideline (2022/2023)","source":"J Clin Endocrinol Metab 2023;108(3):507-528","year":2023,"url":"https://academic.oup.com/jcem/article/108/3/507/6916871"},{"key":"__art_298","title":"Treatment of Hypercalcemia of Malignancy in Adults: An Endocrine Society Clinical Practice Guideline","source":"The Journal of Clinical Endocrinology & Metabolism","year":2023,"url":"https://academic.oup.com/jcem/article/108/3/507/6916871"}]},
    {"id":"res03_anderson_pres_imaging_2020","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC7308488/","members":[{"key":"anderson_pres_imaging_2020","title":"Posterior Reversible Encephalopathy Syndrome (PRES): Pathophysiology and Neuro-Imaging","source":"Frontiers in Neurology","year":2020,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC7308488/"},{"key":"__art_299","title":"Posterior Reversible Encephalopathy Syndrome (PRES): Pathophysiology and Neuro-Imaging","source":"Frontiers in Neurology","year":2020,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC7308488/"}]},
    {"id":"res03_ardekani_pres_lupus_2025","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12699728/","members":[{"key":"ardekani_pres_lupus_2025","title":"Risk factors and outcomes of posterior reversible encephalopathy syndrome in systemic lupus erythematosus: a retrospective-multicentre cohort study and systematic literature review","source":"Lupus Science & Medicine","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12699728/"},{"key":"__art_300","title":"Risk factors and outcomes of posterior reversible encephalopathy syndrome in systemic lupus erythematosus: a retrospective-multicentre cohort study and systematic literature review","source":"Lupus Science & Medicine","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12699728/"}]},
    {"id":"res03_al_adra_solid_organ_malignancy_2021","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8576374/","members":[{"key":"al_adra_solid_organ_malignancy_2021","title":"Pretransplant solid organ malignancy and organ transplant candidacy: A consensus expert opinion statement","source":"American Journal of Transplantation","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8576374/"},{"key":"__art_301","title":"Pretransplant solid organ malignancy and organ transplant candidacy: A consensus expert opinion statement","source":"American Journal of Transplantation","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8576374/"}]},
    {"id":"res02_hyperglycemic_crises_consensus_2024","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11272983/","members":[{"key":"hyperglycemic_crises_consensus_2024","title":"Hyperglycemic Crises in Adults With Diabetes — Consensus Report 2024","source":"Diabetes Care 2024;47:1257–1275","year":2024,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11272983/"},{"key":"__art_249","title":"Hyperglycemic Crises in Adults With Diabetes: A Consensus Report","source":"Diabetes Care. 2024;47(8):1257–1275.","year":2024,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11272983/"}]},
    {"id":"res02_pasquel_crises_hiperglicemicas_2020","source":"https://pubmed.ncbi.nlm.nih.gov/31704689/","members":[{"key":"pasquel_crises_hiperglicemicas_2020","title":"Clinical Outcomes in Patients With Isolated or Combined Diabetic Ketoacidosis and Hyperosmolar Hyperglycemic State: A Retrospective, Hospital-Based Cohort Study","source":"Diabetes Care. 2020;43(2):349–357.","year":2020,"url":"https://pubmed.ncbi.nlm.nih.gov/31704689/"},{"key":"__art_250","title":"Clinical Outcomes in Patients With Isolated or Combined Diabetic Ketoacidosis and Hyperosmolar Hyperglycemic State: A Retrospective, Hospital-Based Cohort Study","source":"Diabetes Care. 2020;43(2):349–357.","year":2020,"url":"https://pubmed.ncbi.nlm.nih.gov/31704689/"}]},
    {"id":"res02_may_biopsias_covid_2021","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8328528/","members":[{"key":"may_biopsias_covid_2021","title":"A multi-center retrospective cohort study defines the spectrum of kidney pathology in Coronavirus 2019 Disease (COVID-19)","source":"Kidney International","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8328528/"},{"key":"__art_251","title":"A multi-center retrospective cohort study defines the spectrum of kidney pathology in Coronavirus 2019 Disease (COVID-19)","source":"Kidney International","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8328528/"}]},
    {"id":"res02_kudose_podocitopatias_covid_2021","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8806099/","members":[{"key":"kudose_podocitopatias_covid_2021","title":"Longitudinal Outcomes of COVID-19–Associated Collapsing Glomerulopathy and Other Podocytopathies","source":"Journal of the American Society of Nephrology","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8806099/"},{"key":"__art_252","title":"Longitudinal Outcomes of COVID-19–Associated Collapsing Glomerulopathy and Other Podocytopathies","source":"Journal of the American Society of Nephrology","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8806099/"}]},
    {"id":"res02_endocrine_society_primary_aldosteronism_2025","source":"https://academic.oup.com/jcem/article/110/9/2453/8196671","members":[{"key":"endocrine_society_primary_aldosteronism_2025","title":"Endocrine Society — Primary Aldosteronism Guideline 2025","source":"J Clin Endocrinol Metab 2025","year":2025,"url":"https://www.endocrine.org/clinical-practice-guidelines/primary-aldosteronism-2"},{"key":"__art_253","title":"Primary Aldosteronism: An Endocrine Society Clinical Practice Guideline","source":"J Clin Endocrinol Metab. 2025;110(9):2453–2495. DOI 10.1210/clinem/dgaf284","year":2025,"url":"https://academic.oup.com/jcem/article/110/9/2453/8196671"}]},
    {"id":"res02_erknet_hipoplasia_displasia_2022","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9681917/","members":[{"key":"erknet_hipoplasia_displasia_2022","title":"Definition, diagnosis and clinical management of non-obstructive kidney dysplasia: a consensus statement by the ERKNet Working Group on Kidney Malformations","source":"Nephrology Dialysis Transplantation 37(12), 2351–2362","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9681917/"},{"key":"__art_254","title":"Definition, diagnosis and clinical management of non-obstructive kidney dysplasia: a consensus statement by the ERKNet Working Group on Kidney Malformations","source":"Nephrology Dialysis Transplantation 37(12), 2351–2362","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9681917/"}]},
    {"id":"res02_ramanathan_imagem_congenita_2016","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4770175/","members":[{"key":"ramanathan_imagem_congenita_2016","title":"Multi-modality imaging review of congenital abnormalities of kidney and upper urinary tract","source":"World Journal of Radiology 8(2), 132–141","year":2016,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4770175/"},{"key":"__art_255","title":"Multi-modality imaging review of congenital abnormalities of kidney and upper urinary tract","source":"World Journal of Radiology 8(2), 132–141","year":2016,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4770175/"}]},
    {"id":"res02_martens_wolf_iron_phosphate_2023","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10727077/","members":[{"key":"martens_wolf_iron_phosphate_2023","title":"Incidence, mechanism, and consequences of IV iron-induced hypophosphatemia","source":"Hematology Am Soc Hematol Educ Program 2023;2023(1):636–639","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10727077/"},{"key":"__art_256","title":"Incidence, mechanism, and consequences of IV iron-induced hypophosphatemia","source":"Hematology Am Soc Hematol Educ Program 2023;2023(1):636–639","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10727077/"}]},
    {"id":"res02_phosphare_ibd_2023","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10086283/","members":[{"key":"phosphare_ibd_2023","title":"Hypophosphataemia following ferric derisomaltose and ferric carboxymaltose in patients with iron deficiency anaemia due to inflammatory bowel disease (PHOSPHARE-IBD): a randomised clinical trial","source":"Gut 2023;72(4):644–653","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10086283/"},{"key":"__art_257","title":"Hypophosphataemia following ferric derisomaltose and ferric carboxymaltose in patients with iron deficiency anaemia due to inflammatory bowel disease (PHOSPHARE-IBD): a randomised clinical trial","source":"Gut 2023;72(4):644–653","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10086283/"}]},
    {"id":"res02_dollfus_bardet_biedl_2024","source":"https://www.erknet.org/fileadmin/Guidelines/Dollfus_et_al.__2024__Bardet_Biedl_Consensus_.pdf","members":[{"key":"dollfus_bardet_biedl_2024","title":"Bardet-Biedl syndrome improved diagnosis criteria and management: Inter European Reference Networks consensus statement and recommendations","source":"European Journal of Human Genetics","year":2024,"url":"https://www.erknet.org/fileadmin/Guidelines/Dollfus_et_al.__2024__Bardet_Biedl_Consensus_.pdf"},{"key":"__art_258","title":"Bardet-Biedl syndrome improved diagnosis criteria and management: Inter European Reference Networks consensus statement and recommendations","source":"European Journal of Human Genetics","year":2024,"url":"https://www.erknet.org/fileadmin/Guidelines/Dollfus_et_al.__2024__Bardet_Biedl_Consensus_.pdf"}]},
    {"id":"res02_genereviews_bardet_biedl_2023","source":"https://ncbi.nlm.nih.gov/books/NBK1363/","members":[{"key":"genereviews_bardet_biedl_2023","title":"Bardet-Biedl Syndrome Overview","source":"GeneReviews®","year":2023,"url":"https://ncbi.nlm.nih.gov/books/NBK1363/"},{"key":"__art_259","title":"Bardet-Biedl Syndrome Overview","source":"GeneReviews®","year":2023,"url":"https://ncbi.nlm.nih.gov/books/NBK1363/"}]},
    {"id":"res02_ese_endocrine_glucocorticoid_adrenal_2024","source":"https://academic.oup.com/jcem/article/109/7/1657/7667842","members":[{"key":"ese_endocrine_glucocorticoid_adrenal_2024","title":"European Society of Endocrinology and Endocrine Society Joint Clinical Guideline: Diagnosis and Therapy of Glucocorticoid-induced Adrenal Insufficiency","source":"J Clin Endocrinol Metab. 2024;109(7):1657–1683. DOI 10.1210/clinem/dgae250","year":2024,"url":"https://academic.oup.com/jcem/article/109/7/1657/7667842"},{"key":"__art_260","title":"European Society of Endocrinology and Endocrine Society Joint Clinical Guideline: Diagnosis and Therapy of Glucocorticoid-induced Adrenal Insufficiency","source":"J Clin Endocrinol Metab. 2024;109(7):1657–1683. DOI 10.1210/clinem/dgae250","year":2024,"url":"https://academic.oup.com/jcem/article/109/7/1657/7667842"}]},
    {"id":"res02_aha_special_resuscitation_2025","source":"https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-and-pediatric-special-circumstances-of-resuscitation","members":[{"key":"aha_special_resuscitation_2025","title":"Part 10: Adult and Pediatric Special Circumstances of Resuscitation: 2025 American Heart Association Guidelines for Cardiopulmonary Resuscitation and Emergency Cardiovascular Care","source":"Circulation 2025;152(16 suppl 2):S578–S672","year":2025,"url":"https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-and-pediatric-special-circumstances-of-resuscitation"},{"key":"__art_261","title":"Part 10: Adult and Pediatric Special Circumstances of Resuscitation: 2025 American Heart Association Guidelines for Cardiopulmonary Resuscitation and Emergency Cardiovascular Care","source":"Circulation 2025;152(16 suppl 2):S578–S672","year":2025,"url":"https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-and-pediatric-special-circumstances-of-resuscitation"}]},
    {"id":"res02_extrip_tricyclic_2014","source":"https://pubmed.ncbi.nlm.nih.gov/24712820/","members":[{"key":"extrip_tricyclic_2014","title":"Extracorporeal treatment for tricyclic antidepressant poisoning: recommendations from the EXTRIP Workgroup","source":"Semin Dial 2014;27(4):381–389","year":2014,"url":"https://pubmed.ncbi.nlm.nih.gov/24712820/"},{"key":"__art_262","title":"Extracorporeal treatment for tricyclic antidepressant poisoning: recommendations from the EXTRIP Workgroup","source":"Semin Dial 2014;27(4):381–389","year":2014,"url":"https://pubmed.ncbi.nlm.nih.gov/24712820/"}]},
    {"id":"res02_franco_cmv_pcr_transplante_2017","source":"https://pubmed.ncbi.nlm.nih.gov/28355408/","members":[{"key":"franco_cmv_pcr_transplante_2017","title":"Evaluation of diagnostic tests for cytomegalovirus active infection in renal transplant recipients","source":"J Bras Nefrol. 2017;39(1):46–54.","year":2017,"url":"https://pubmed.ncbi.nlm.nih.gov/28355408/"},{"key":"__art_263","title":"Evaluation of diagnostic tests for cytomegalovirus active infection in renal transplant recipients","source":"J Bras Nefrol. 2017;39(1):46–54.","year":2017,"url":"https://pubmed.ncbi.nlm.nih.gov/28355408/"}]},
    {"id":"res02_sbn_hipertensao_dialise_2025","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11864789/","members":[{"key":"sbn_hipertensao_dialise_2025","title":"I Brazilian guideline on hypertension in dialysis of the Brazilian Society of Nephrology","source":"Jornal Brasileiro de Nefrologia","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11864789/"},{"key":"__art_264","title":"I Brazilian guideline on hypertension in dialysis of the Brazilian Society of Nephrology","source":"Jornal Brasileiro de Nefrologia","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11864789/"}]},
    {"id":"res02_tieu_betabloqueadores_hd_2018","source":"https://pubmed.ncbi.nlm.nih.gov/29519953/","members":[{"key":"tieu_betabloqueadores_hd_2018","title":"β-Blocker Dialyzability in Maintenance Hemodialysis Patients: A Randomized Clinical Trial","source":"Clinical Journal of the American Society of Nephrology","year":2018,"url":"https://pubmed.ncbi.nlm.nih.gov/29519953/"},{"key":"__art_265","title":"β-Blocker Dialyzability in Maintenance Hemodialysis Patients: A Randomized Clinical Trial","source":"Clinical Journal of the American Society of Nephrology","year":2018,"url":"https://pubmed.ncbi.nlm.nih.gov/29519953/"}]},
    {"id":"res02_ahmed_inulina_gestacao_2009","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC3811128/","members":[{"key":"ahmed_inulina_gestacao_2009","title":"A comparison of prediction equations for estimating glomerular filtration rate in pregnancy","source":"Hypertension in Pregnancy 28(3), 243–255","year":2009,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC3811128/"},{"key":"__art_266","title":"A comparison of prediction equations for estimating glomerular filtration rate in pregnancy","source":"Hypertension in Pregnancy 28(3), 243–255","year":2009,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC3811128/"}]},
    {"id":"res02_ckd_pregnancy_guideline_2019","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6822421/","members":[{"key":"ckd_pregnancy_guideline_2019","title":"Wiles K et al. — Clinical Practice Guideline on Pregnancy and Renal Disease (2019)","source":"BMC Nephrol. 2019;20:401","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6822421/"},{"key":"__art_267","title":"Clinical practice guideline on pregnancy and renal disease","source":"BMC Nephrology 20(1), 401","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6822421/"}]},
    {"id":"res02_von_drygalski_vancomicina_plaquetas_2007","source":"https://pubmed.ncbi.nlm.nih.gov/17329697/","members":[{"key":"von_drygalski_vancomicina_plaquetas_2007","title":"Vancomycin-induced immune thrombocytopenia","source":"N Engl J Med. 2007;356(9):904–910.","year":2007,"url":"https://pubmed.ncbi.nlm.nih.gov/17329697/"},{"key":"__art_268","title":"Vancomycin-induced immune thrombocytopenia","source":"N Engl J Med. 2007;356(9):904–910.","year":2007,"url":"https://pubmed.ncbi.nlm.nih.gov/17329697/"}]},
    {"id":"res02_marini_trombocitopenia_imune_2022","source":"https://haematologica.org/article/view/haematol.2021.279484","members":[{"key":"marini_trombocitopenia_imune_2022","title":"Treatment of drug-induced immune thrombocytopenias","source":"Haematologica. 2022;107(6):1264–1277.","year":2022,"url":"https://haematologica.org/article/view/haematol.2021.279484"},{"key":"__art_269","title":"Treatment of drug-induced immune thrombocytopenias","source":"Haematologica. 2022;107(6):1264–1277.","year":2022,"url":"https://haematologica.org/article/view/haematol.2021.279484"}]},
    {"id":"res02_ukka_hyperkalemia_2026","source":"https://guidelines.ukkidney.org/hyperkalaemia/","members":[{"key":"ukka_hyperkalemia_2026","title":"UK Kidney Association — Treatment of Acute Hyperkalaemia in Adults (updated July 2026)","source":"UK Kidney Association Clinical Practice Guideline. Updated July 2026","year":2026,"url":"https://guidelines.ukkidney.org/hyperkalaemia/"},{"key":"__art_270","title":"UK Kidney Association — Treatment of Acute Hyperkalaemia in Adults (updated July 2026)","source":"UK Kidney Association Clinical Practice Guideline. Updated July 2026","year":2026,"url":"https://guidelines.ukkidney.org/hyperkalaemia/"}]},
    {"id":"res02_sevastos_pseudohyperkalemia_2008","source":"https://pubmed.ncbi.nlm.nih.gov/18591376/","members":[{"key":"sevastos_pseudohyperkalemia_2008","title":"Pseudohyperkalemia in serum: a new insight into an old phenomenon","source":"Clin Med Res 2008;6(1):30–32","year":2008,"url":"https://pubmed.ncbi.nlm.nih.gov/18591376/"},{"key":"__art_271","title":"Pseudohyperkalemia in serum: a new insight into an old phenomenon","source":"Clin Med Res 2008;6(1):30–32","year":2008,"url":"https://pubmed.ncbi.nlm.nih.gov/18591376/"}]},
    {"id":"res02_prevencao_prevent_khan_2024","source":"https://pubmed.ncbi.nlm.nih.gov/37947085/","members":[{"key":"prevencao_prevent_khan_2024","title":"Development and Validation of the American Heart Association's PREVENT Equations","source":"Circulation. 2024;149(6):430–449. DOI 10.1161/CIRCULATIONAHA.123.067626","year":2024,"url":"https://pubmed.ncbi.nlm.nih.gov/37947085/"},{"key":"__art_272","title":"Development and Validation of the American Heart Association's PREVENT Equations","source":"Circulation. 2024;149(6):430–449. DOI 10.1161/CIRCULATIONAHA.123.067626","year":2024,"url":"https://pubmed.ncbi.nlm.nih.gov/37947085/"}]},
    {"id":"res02_acc_aha_primary_prevention_2026","source":"https://www.ahajournals.org/doi/pdf/10.1161/CIR.0000000000001498#page=19","members":[{"key":"acc_aha_primary_prevention_2026","title":"2026 ACC/AHA/AAFP/AANP/ACCP/ACOG/AMA/ASPC/PCNA Guideline on the Primary Prevention of Cardiovascular Disease: A Report of the American College of Cardiology/American Heart Association Joint Committee on Clinical Practice Guidelines","source":"Circulation. Publicação online em 10 dez. 2026. DOI 10.1161/CIR.0000000000001498","year":2026,"url":"https://www.ahajournals.org/doi/pdf/10.1161/CIR.0000000000001498#page=19"},{"key":"__art_273","title":"2026 ACC/AHA/AAFP/AANP/ACCP/ACOG/AMA/ASPC/PCNA Guideline on the Primary Prevention of Cardiovascular Disease: A Report of the American College of Cardiology/American Heart Association Joint Committee on Clinical Practice Guidelines","source":"Circulation. Publicação online em 10 dez. 2026. DOI 10.1161/CIR.0000000000001498","year":2026,"url":"https://www.ahajournals.org/doi/pdf/10.1161/CIR.0000000000001498#page=19"}]},
    {"id":"res02_cua_lesoes_cisticas_2023","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10263289/","members":[{"key":"cua_lesoes_cisticas_2023","title":"2023 UPDATE – Canadian Urological Association guideline: Management of cystic renal lesions","source":"Canadian Urological Association Journal 17(6), 162–174","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10263289/"},{"key":"__art_274","title":"2023 UPDATE – Canadian Urological Association guideline: Management of cystic renal lesions","source":"Canadian Urological Association Journal 17(6), 162–174","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10263289/"}]},
    {"id":"res02_shen_bosniak_iif_2023","source":"https://pubmed.ncbi.nlm.nih.gov/36416398/","members":[{"key":"shen_bosniak_iif_2023","title":"Outcomes of Bosniak Classification Version 2019 Class IIF Cystic Renal Masses at Imaging Surveillance","source":"AJR American Journal of Roentgenology 220(5), 705–717","year":2023,"url":"https://pubmed.ncbi.nlm.nih.gov/36416398/"},{"key":"__art_275","title":"Outcomes of Bosniak Classification Version 2019 Class IIF Cystic Renal Masses at Imaging Surveillance","source":"AJR American Journal of Roentgenology 220(5), 705–717","year":2023,"url":"https://pubmed.ncbi.nlm.nih.gov/36416398/"}]},
    {"id":"res01_fukumoto_ateroembolia_2003","source":"https://pubmed.ncbi.nlm.nih.gov/12875753/","members":[{"key":"fukumoto_ateroembolia_2003","title":"The incidence and risk factors of cholesterol embolization syndrome, a complication of cardiac catheterization: a prospective study","source":"J Am Coll Cardiol. 2003;42(2):211–216. DOI 10.1016/S0735-1097(03)00579-5","year":2003,"url":"https://pubmed.ncbi.nlm.nih.gov/12875753/"},{"key":"__art_222","title":"The incidence and risk factors of cholesterol embolization syndrome, a complication of cardiac catheterization: a prospective study","source":"J Am Coll Cardiol. 2003;42(2):211–216. DOI 10.1016/S0735-1097(03)00579-5","year":2003,"url":"https://pubmed.ncbi.nlm.nih.gov/12875753/"}]},
    {"id":"res01_ozkok_ateroembolia_2019","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6626893/","members":[{"key":"ozkok_ateroembolia_2019","title":"Cholesterol-embolization syndrome: current perspectives","source":"Vasc Health Risk Manag. 2019;15:209–220. DOI 10.2147/VHRM.S175150","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6626893/"},{"key":"__art_223","title":"Cholesterol-embolization syndrome: current perspectives","source":"Vasc Health Risk Manag. 2019;15:209–220. DOI 10.2147/VHRM.S175150","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6626893/"}]},
    {"id":"res01_fricker_cistatina_tireoide_2003","source":"https://pubmed.ncbi.nlm.nih.gov/12675875/","members":[{"key":"fricker_cistatina_tireoide_2003","title":"Impact of thyroid dysfunction on serum cystatin C","source":"Kidney International 63(5), 1944–1947","year":2003,"url":"https://pubmed.ncbi.nlm.nih.gov/12675875/"},{"key":"__art_224","title":"Impact of thyroid dysfunction on serum cystatin C","source":"Kidney International 63(5), 1944–1947","year":2003,"url":"https://pubmed.ncbi.nlm.nih.gov/12675875/"}]},
    {"id":"res01_lin_lcpt_2025","source":"https://pubmed.ncbi.nlm.nih.gov/39667850/","members":[{"key":"lin_lcpt_2025","title":"Clinicopathological characteristics of light chain proximal tubulopathy: a multicentre case series","source":"Journal of Clinical Pathology 78(8), 562–568","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/39667850/"},{"key":"__art_225","title":"Clinicopathological characteristics of light chain proximal tubulopathy: a multicentre case series","source":"Journal of Clinical Pathology 78(8), 562–568","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/39667850/"}]},
    {"id":"res01_ikmg_mgrs_consensus_2019","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC7136169/","members":[{"key":"ikmg_mgrs_consensus_2019","title":"Consenso IKMG — Gamopatia monoclonal de significado renal (2019)","source":"Nature Reviews Nephrology 2019;15(1):45-59","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC7136169/"},{"key":"__art_226","title":"The evaluation of monoclonal gammopathy of renal significance: a consensus report of the International Kidney and Monoclonal Gammopathy Research Group","source":"Nature Reviews Nephrology 15, 45–59","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC7136169/"}]},
    {"id":"res01_meena_glomerular_gestacao_2024","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11618947/","members":[{"key":"meena_glomerular_gestacao_2024","title":"Approach to Glomerular Disease in Pregnancy","source":"Indian J Nephrol 2024;34(6):561–572","year":2024,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11618947/"},{"key":"__art_227","title":"Approach to Glomerular Disease in Pregnancy","source":"Indian J Nephrol 2024;34(6):561–572","year":2024,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11618947/"}]},
    {"id":"res01_kdigo_lupus_nephritis_guideline_2024","source":"https://kdigo.org/wp-content/uploads/2024/01/KDIGO-2024-Lupus-Nephritis-Guideline.pdf#page=15","members":[{"key":"kdigo_lupus_nephritis_guideline_2024","title":"KDIGO 2024 — Nefrite Lúpica","source":"Kidney International 2024;105(1S):S1-S69","year":2024,"url":"https://kdigo.org/wp-content/uploads/2024/01/KDIGO-2024-Lupus-Nephritis-Guideline.pdf"},{"key":"__art_228","title":"KDIGO 2024 Clinical Practice Guideline for the Management of Lupus Nephritis","source":"Kidney Int 2024;105(1S):S1–S69","year":2024,"url":"https://kdigo.org/wp-content/uploads/2024/01/KDIGO-2024-Lupus-Nephritis-Guideline.pdf#page=15"}]},
    {"id":"res01_parat_2021","source":"https://academic.oup.com/ejendo/article/186/2/R33/6852989","members":[{"key":"parat_2021","title":"European expert consensus on practical management of specific aspects of parathyroid disorders in adults and in pregnancy: recommendations of the ESE Educational Program of Parathyroid Disorders (PARAT 2021)","source":"Eur J Endocrinol. 2022;186(2):R33–R63. DOI 10.1530/EJE-21-1044","year":2022,"url":"https://academic.oup.com/ejendo/article/186/2/R33/6852989"},{"key":"__art_229","title":"European expert consensus on practical management of specific aspects of parathyroid disorders in adults and in pregnancy: recommendations of the ESE Educational Program of Parathyroid Disorders (PARAT 2021)","source":"Eur J Endocrinol. 2022;186(2):R33–R63. DOI 10.1530/EJE-21-1044","year":2022,"url":"https://academic.oup.com/ejendo/article/186/2/R33/6852989"}]},
    {"id":"res01_witteveen_osso_faminto_2013","source":"https://pubmed.ncbi.nlm.nih.gov/23152439/","members":[{"key":"witteveen_osso_faminto_2013","title":"THERAPY OF ENDOCRINE DISEASE: Hungry bone syndrome: still a challenge in the post-operative management of primary hyperparathyroidism: a systematic review of the literature","source":"Eur J Endocrinol. 2013;168(3):R45–R53. DOI 10.1530/EJE-12-0528","year":2013,"url":"https://pubmed.ncbi.nlm.nih.gov/23152439/"},{"key":"__art_230","title":"THERAPY OF ENDOCRINE DISEASE: Hungry bone syndrome: still a challenge in the post-operative management of primary hyperparathyroidism: a systematic review of the literature","source":"Eur J Endocrinol. 2013;168(3):R45–R53. DOI 10.1530/EJE-12-0528","year":2013,"url":"https://pubmed.ncbi.nlm.nih.gov/23152439/"}]},
    {"id":"res01_vaglio_fibrose_retroperitoneal_2016","source":"https://pubmed.ncbi.nlm.nih.gov/26860343/","members":[{"key":"vaglio_fibrose_retroperitoneal_2016","title":"Idiopathic Retroperitoneal Fibrosis","source":"Journal of the American Society of Nephrology 27(7), 1880–1889","year":2016,"url":"https://pubmed.ncbi.nlm.nih.gov/26860343/"},{"key":"__art_231","title":"Idiopathic Retroperitoneal Fibrosis","source":"Journal of the American Society of Nephrology 27(7), 1880–1889","year":2016,"url":"https://pubmed.ncbi.nlm.nih.gov/26860343/"}]},
    {"id":"res01_acr_pan_2021","source":"https://vasculitisfoundation.org/wp-content/uploads/2024/01/2021-ACR-VF-Guideline-for-Management-of-Polyarteritis-Nodosa.pdf","members":[{"key":"acr_pan_2021","title":"2021 American College of Rheumatology/Vasculitis Foundation Guideline for the Management of Polyarteritis Nodosa","source":"Arthritis Rheumatol. 2021;73:1384–1393. DOI 10.1002/art.41776","year":2021,"url":"https://vasculitisfoundation.org/wp-content/uploads/2024/01/2021-ACR-VF-Guideline-for-Management-of-Polyarteritis-Nodosa.pdf"},{"key":"__art_232","title":"2021 American College of Rheumatology/Vasculitis Foundation Guideline for the Management of Polyarteritis Nodosa","source":"Arthritis Rheumatol. 2021;73:1384–1393. DOI 10.1002/art.41776","year":2021,"url":"https://vasculitisfoundation.org/wp-content/uploads/2024/01/2021-ACR-VF-Guideline-for-Management-of-Polyarteritis-Nodosa.pdf"}]},
    {"id":"res01_chapel_hill_2012","source":"https://pubmed.ncbi.nlm.nih.gov/23045170/","members":[{"key":"chapel_hill_2012","title":"2012 Revised International Chapel Hill Consensus Conference Nomenclature of Vasculitides","source":"Arthritis Rheum. 2013;65(1):1–11. DOI 10.1002/art.37715","year":2013,"url":"https://pubmed.ncbi.nlm.nih.gov/23045170/"},{"key":"__art_233","title":"2012 Revised International Chapel Hill Consensus Conference Nomenclature of Vasculitides","source":"Arthritis Rheum. 2013;65(1):1–11. DOI 10.1002/art.37715","year":2013,"url":"https://pubmed.ncbi.nlm.nih.gov/23045170/"}]},
    {"id":"res01_schafer_absorcao_calcio_bypass_2015","source":"https://pubmed.ncbi.nlm.nih.gov/25640580/","members":[{"key":"schafer_absorcao_calcio_bypass_2015","title":"Intestinal Calcium Absorption Decreases Dramatically After Gastric Bypass Surgery Despite Optimization of Vitamin D Status","source":"J Bone Miner Res 2015;30(8):1377–1385","year":2015,"url":"https://pubmed.ncbi.nlm.nih.gov/25640580/"},{"key":"__art_234","title":"Intestinal Calcium Absorption Decreases Dramatically After Gastric Bypass Surgery Despite Optimization of Vitamin D Status","source":"J Bone Miner Res 2015;30(8):1377–1385","year":2015,"url":"https://pubmed.ncbi.nlm.nih.gov/25640580/"}]},
    {"id":"res01_endotext_bariatrica_2025","source":"https://www.ncbi.nlm.nih.gov/books/NBK481901/","members":[{"key":"endotext_bariatrica_2025","title":"Medical Management of the Post Operative Bariatric Surgery Patient","source":"Endotext, atualização de 6 de agosto de 2025","year":2025,"url":"https://www.ncbi.nlm.nih.gov/books/NBK481901/"},{"key":"__art_235","title":"Medical Management of the Post Operative Bariatric Surgery Patient","source":"Endotext, atualização de 6 de agosto de 2025","year":2025,"url":"https://www.ncbi.nlm.nih.gov/books/NBK481901/"}]},
    {"id":"res01_bilezikian_phpt_2022","source":"https://pubmed.ncbi.nlm.nih.gov/36245251/","members":[{"key":"bilezikian_phpt_2022","title":"Evaluation and Management of Primary Hyperparathyroidism: Summary Statement and Guidelines from the Fifth International Workshop","source":"J Bone Miner Res. 2022;37(11):2293–2314. DOI 10.1002/jbmr.4677","year":2022,"url":"https://pubmed.ncbi.nlm.nih.gov/36245251/"},{"key":"__art_236","title":"Evaluation and Management of Primary Hyperparathyroidism: Summary Statement and Guidelines from the Fifth International Workshop","source":"J Bone Miner Res. 2022;37(11):2293–2314. DOI 10.1002/jbmr.4677","year":2022,"url":"https://pubmed.ncbi.nlm.nih.gov/36245251/"}]},
    {"id":"res01_davison_dor_drc_2019","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6556722/","members":[{"key":"davison_dor_drc_2019","title":"Clinical Pharmacology Considerations in Pain Management in Patients with Advanced Kidney Failure","source":"Clin J Am Soc Nephrol. 2019;14(6):917–931. DOI 10.2215/CJN.05180418","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6556722/"},{"key":"__art_237","title":"Clinical Pharmacology Considerations in Pain Management in Patients with Advanced Kidney Failure","source":"Clin J Am Soc Nephrol. 2019;14(6):917–931. DOI 10.2215/CJN.05180418","year":2019,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6556722/"}]},
    {"id":"res01_sande_opioides_2017","source":"https://pubmed.ncbi.nlm.nih.gov/27744535/","members":[{"key":"sande_opioides_2017","title":"The use of opioids in cancer patients with renal impairment—a systematic review","source":"Support Care Cancer. 2017;25(2):661–675. DOI 10.1007/s00520-016-3447-0","year":2017,"url":"https://pubmed.ncbi.nlm.nih.gov/27744535/"},{"key":"__art_238","title":"The use of opioids in cancer patients with renal impairment—a systematic review","source":"Support Care Cancer. 2017;25(2):661–675. DOI 10.1007/s00520-016-3447-0","year":2017,"url":"https://pubmed.ncbi.nlm.nih.gov/27744535/"}]},
    {"id":"res01_timper_copeptina_2015","source":"https://pubmed.ncbi.nlm.nih.gov/25768671/","members":[{"key":"timper_copeptina_2015","title":"Diagnostic Accuracy of Copeptin in the Differential Diagnosis of the Polyuria-polydipsia Syndrome: A Prospective Multicenter Study","source":"Journal of Clinical Endocrinology & Metabolism 100(6), 2268–2274","year":2015,"url":"https://pubmed.ncbi.nlm.nih.gov/25768671/"},{"key":"__art_239","title":"Diagnostic Accuracy of Copeptin in the Differential Diagnosis of the Polyuria-polydipsia Syndrome: A Prospective Multicenter Study","source":"Journal of Clinical Endocrinology & Metabolism 100(6), 2268–2274","year":2015,"url":"https://pubmed.ncbi.nlm.nih.gov/25768671/"}]},
    {"id":"res01_tsuzuki_tumores_dialise_2018","source":"https://pubmed.ncbi.nlm.nih.gov/30066367/","members":[{"key":"tsuzuki_tumores_dialise_2018","title":"Renal tumors in end-stage renal disease: A comprehensive review","source":"International Journal of Urology 25(9), 780–786","year":2018,"url":"https://pubmed.ncbi.nlm.nih.gov/30066367/"},{"key":"__art_240","title":"Renal tumors in end-stage renal disease: A comprehensive review","source":"International Journal of Urology 25(9), 780–786","year":2018,"url":"https://pubmed.ncbi.nlm.nih.gov/30066367/"}]},
    {"id":"res01_eau_rcc_guideline_2026","source":"https://uroweb.org/guidelines/renal-cell-carcinoma/chapter/diagnostic-evaluation","members":[{"key":"eau_rcc_guideline_2026","title":"EAU — Renal Cell Carcinoma Guideline 2026","source":"European Association of Urology Guidelines","year":2026,"url":"https://uroweb.org/guidelines/renal-cell-carcinoma"},{"key":"__art_241","title":"EAU Guidelines on Renal Cell Carcinoma — Diagnostic Evaluation","source":"EAU Guidelines","year":2026,"url":"https://uroweb.org/guidelines/renal-cell-carcinoma/chapter/diagnostic-evaluation"}]},
    {"id":"res01_drug_induced_ain_moledina_perazella_2017","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5718279/","members":[{"key":"drug_induced_ain_moledina_perazella_2017","title":"Moledina & Perazella — Nefrite intersticial medicamentosa (2017)","source":"Clinical Journal of the American Society of Nephrology","year":2017,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5718279/"},{"key":"__art_242","title":"Drug-Induced Acute Interstitial Nephritis","source":"Clin J Am Soc Nephrol 2017;12(12):2046–2049","year":2017,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5718279/"}]},
    {"id":"res01_barreto_ain_2020","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8808494/","members":[{"key":"barreto_ain_2020","title":"Management of Drug-Associated Acute Interstitial Nephritis","source":"Kidney360 2020;1(1):62–64","year":2020,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8808494/"},{"key":"__art_243","title":"Management of Drug-Associated Acute Interstitial Nephritis","source":"Kidney360 2020;1(1):62–64","year":2020,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8808494/"}]},
    {"id":"res01_yu_ain_2025","source":"https://pubmed.ncbi.nlm.nih.gov/40814598/","members":[{"key":"yu_ain_2025","title":"A Systematic Review of Treatment for Acute Interstitial Nephritis","source":"Kidney Int Rep 2025;10(8):2575–2584","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40814598/"},{"key":"__art_244","title":"A Systematic Review of Treatment for Acute Interstitial Nephritis","source":"Kidney Int Rep 2025;10(8):2575–2584","year":2025,"url":"https://pubmed.ncbi.nlm.nih.gov/40814598/"}]},
    {"id":"res01_kasl_ascite_2026","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC13430399/","members":[{"key":"kasl_ascite_2026","title":"KASL clinical practice guidelines for liver cirrhosis: Ascites and related complications 2026","source":"Clin Mol Hepatol. 2026;32(3):961–1028. DOI 10.3350/cmh.2026.0281","year":2026,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC13430399/"},{"key":"__art_245","title":"KASL clinical practice guidelines for liver cirrhosis: Ascites and related complications 2026","source":"Clin Mol Hepatol. 2026;32(3):961–1028. DOI 10.3350/cmh.2026.0281","year":2026,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC13430399/"}]},
    {"id":"res01_lee_na_k_ascite_2021","source":"https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0253886","members":[{"key":"lee_na_k_ascite_2021","title":"Diagnostic usefulness of the spot urine sodium/potassium ratio in cirrhotic patients with ascites","source":"PLoS One. 2021;16(6):e0253886. DOI 10.1371/journal.pone.0253886","year":2021,"url":"https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0253886"},{"key":"__art_246","title":"Diagnostic usefulness of the spot urine sodium/potassium ratio in cirrhotic patients with ascites","source":"PLoS One. 2021;16(6):e0253886. DOI 10.1371/journal.pone.0253886","year":2021,"url":"https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0253886"}]},
    {"id":"res01_yasawardene_carambola_2021","source":"https://pubmed.ncbi.nlm.nih.gov/33693950/","members":[{"key":"yasawardene_carambola_2021","title":"Nephrotoxicity and neurotoxicity following star fruit (Averrhoa carambola) ingestion: a narrative review","source":"Transactions of the Royal Society of Tropical Medicine and Hygiene 115(9), 947–955","year":2021,"url":"https://pubmed.ncbi.nlm.nih.gov/33693950/"},{"key":"__art_247","title":"Nephrotoxicity and neurotoxicity following star fruit (Averrhoa carambola) ingestion: a narrative review","source":"Transactions of the Royal Society of Tropical Medicine and Hygiene 115(9), 947–955","year":2021,"url":"https://pubmed.ncbi.nlm.nih.gov/33693950/"}]},
    {"id":"res01_chen_carambola_2001","source":"https://pubmed.ncbi.nlm.nih.gov/11157385/","members":[{"key":"chen_carambola_2001","title":"Acute oxalate nephropathy after ingestion of star fruit","source":"American Journal of Kidney Diseases 37(2), 418–422","year":2001,"url":"https://pubmed.ncbi.nlm.nih.gov/11157385/"},{"key":"__art_248","title":"Acute oxalate nephropathy after ingestion of star fruit","source":"American Journal of Kidney Diseases 37(2), 418–422","year":2001,"url":"https://pubmed.ncbi.nlm.nih.gov/11157385/"}]},
    {"id":"a20_kdigo_transplant_candidate_2020","source":"https://kdigo.org/wp-content/uploads/2026/04/KDIGO-2020-Transplant-Candidate-Guideline.pdf","members":[{"key":"kdigo_transplant_candidate_2020","title":"KDIGO Clinical Practice Guideline on the Evaluation and Management of Candidates for Kidney Transplantation","source":"Transplantation 2020;104(4S1 Suppl 1):S1–S103","year":2020,"url":"https://kdigo.org/wp-content/uploads/2026/04/KDIGO-2020-Transplant-Candidate-Guideline.pdf"},{"key":"__art_184","title":"KDIGO Clinical Practice Guideline on the Evaluation and Management of Candidates for Kidney Transplantation","source":"Transplantation 2020;104(4S1 Suppl 1):S1–S103","year":2020,"url":"https://kdigo.org/wp-content/uploads/2026/04/KDIGO-2020-Transplant-Candidate-Guideline.pdf"}]},
    {"id":"a20_sbn_ahus_consenso_2025","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11804885/","members":[{"key":"sbn_ahus_consenso_2025","title":"Recommendations for diagnosis and treatment of Atypical Hemolytic Uremic Syndrome (aHUS): an expert consensus statement from the Rare Diseases Committee of the Brazilian Society of Nephrology (COMDORA-SBN)","source":"Jornal Brasileiro de Nefrologia","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11804885/"},{"key":"__art_191","title":"Recommendations for diagnosis and treatment of Atypical Hemolytic Uremic Syndrome (aHUS): an expert consensus statement from the Rare Diseases Committee of the Brazilian Society of Nephrology (COMDORA-SBN)","source":"Jornal Brasileiro de Nefrologia","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11804885/"}]},
    {"id":"a20_banff_2022_kidney_meeting","source":"https://pubmed.ncbi.nlm.nih.gov/38032300/","members":[{"key":"banff_2022_kidney_meeting","title":"Banff 2022 Kidney Meeting Report — Microinflamação e Diagnóstico Molecular","source":"American Journal of Transplantation 2024;24(3):338-349","year":2024,"url":"https://pubmed.ncbi.nlm.nih.gov/38032300/"},{"key":"__art_192","title":"The Banff 2022 Kidney Meeting Report: Reappraisal of microvascular inflammation and the role of biopsy-based transcript diagnostics","source":"American Journal of Transplantation","year":2024,"url":"https://pubmed.ncbi.nlm.nih.gov/38032300/"}]},
    {"id":"a20_banff_kidney_reference_2024_3","source":"https://banfffoundation.org/central-repository-for-banff-classification-resources-3/","members":[{"key":"banff_kidney_reference_2024_3","title":"Banff Classification for Renal Transplant Pathology","source":"Banff Foundation for Allograft Pathology","year":2026,"url":"https://banfffoundation.org/central-repository-for-banff-classification-resources-3/"},{"key":"__art_193","title":"Banff Classification for Renal Transplant Pathology","source":"Banff Foundation for Allograft Pathology","year":2026,"url":"https://banfffoundation.org/central-repository-for-banff-classification-resources-3/"}]},
    {"id":"a20_clark_chagas_immunocompromised_2024","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11237761/","members":[{"key":"clark_chagas_immunocompromised_2024","title":"Chagas disease in immunocompromised patients","source":"Clinical Microbiology Reviews","year":2024,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11237761/"},{"key":"__art_194","title":"Chagas disease in immunocompromised patients","source":"Clinical Microbiology Reviews","year":2024,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11237761/"}]},
    {"id":"a20_kdigo_hcv_ckd_2022","source":"https://kdigo.org/wp-content/uploads/2026/04/KDIGO-2022-Hepatitis-C-in-CKD-Guideline.pdf","members":[{"key":"kdigo_hcv_ckd_2022","title":"KDIGO — Hepatite C na DRC (2022)","source":"Kidney International 2022","year":2022,"url":"https://kdigo.org/guidelines/hepatitis-c-in-ckd/"},{"key":"__art_195","title":"KDIGO 2022 Clinical Practice Guideline for the Prevention, Diagnosis, Evaluation, and Treatment of Hepatitis C in Chronic Kidney Disease","source":"Kidney International","year":2022,"url":"https://kdigo.org/wp-content/uploads/2026/04/KDIGO-2022-Hepatitis-C-in-CKD-Guideline.pdf"}]},
    {"id":"a20_kdigo_living_donor_2017","source":"https://kdigo.org/wp-content/uploads/2026/04/KDIGO-2017-Living-Kidney-Donors-Guideline.pdf","members":[{"key":"kdigo_living_donor_2017","title":"KDIGO Living Kidney Donor Guideline 2017","source":"Transplantation 2017;101(8 Suppl 1):S1-S109","year":2017,"url":"https://kdigo.org/wp-content/uploads/2017/07/2017-KDIGO-LD-GL.pdf"},{"key":"__art_196","title":"KDIGO Clinical Practice Guideline on the Evaluation and Care of Living Kidney Donors","source":"Transplantation. 2017;101(8S Suppl 1):S1–S109. doi:10.1097/TP.0000000000001769","year":2017,"url":"https://kdigo.org/wp-content/uploads/2026/04/KDIGO-2017-Living-Kidney-Donors-Guideline.pdf"}]},
    {"id":"a20_kdigo_adpkd_2025","source":"https://kdigo.org/wp-content/uploads/2025/01/KDIGO-2025-ADPKD-Guideline.pdf","members":[{"key":"kdigo_adpkd_2025","title":"KDIGO ADPKD 2025 (Rim Policístico Autossômico Dominante)","source":"Kidney International 2025;107(Suppl 2S):S1-S239","year":2025,"url":"https://kdigo.org/guidelines/adpkd/"},{"key":"__art_197","title":"KDIGO 2025 Clinical Practice Guideline for the Evaluation, Management, and Treatment of Autosomal Dominant Polycystic Kidney Disease (ADPKD)","source":"Kidney International","year":2025,"url":"https://kdigo.org/wp-content/uploads/2025/01/KDIGO-2025-ADPKD-Guideline.pdf"}]},
    {"id":"a20_frias_gdh_pqq_2010","source":"https://pubmed.ncbi.nlm.nih.gov/20351227/","members":[{"key":"frias_gdh_pqq_2010","title":"Review of Adverse Events Associated With False Glucose Readings Measured by GDH-PQQ–Based Glucose Test Strips in the Presence of Interfering Sugars","source":"Diabetes Care","year":2010,"url":"https://pubmed.ncbi.nlm.nih.gov/20351227/"},{"key":"__art_198","title":"Review of Adverse Events Associated With False Glucose Readings Measured by GDH-PQQ–Based Glucose Test Strips in the Presence of Interfering Sugars","source":"Diabetes Care","year":2010,"url":"https://pubmed.ncbi.nlm.nih.gov/20351227/"}]},
    {"id":"a20_kobayashi_ivig_kidney_2022","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9389421/","members":[{"key":"kobayashi_ivig_kidney_2022","title":"Immune globulin therapy and kidney disease: Overview and screening, monitoring, and management recommendations","source":"American Journal of Health-System Pharmacy","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9389421/"},{"key":"__art_199","title":"Immune globulin therapy and kidney disease: Overview and screening, monitoring, and management recommendations","source":"American Journal of Health-System Pharmacy","year":2022,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC9389421/"}]},
    {"id":"a20_copelan_transplant_injuries_2015","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4447884/","members":[{"key":"copelan_transplant_injuries_2015","title":"Iatrogenic-Related Transplant Injuries: The Role of the Interventional Radiologist","source":"Semin Intervent Radiol. 2015;32(2):133–155. doi:10.1055/s-0035-1549842","year":2015,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4447884/"},{"key":"__art_200","title":"Iatrogenic-Related Transplant Injuries: The Role of the Interventional Radiologist","source":"Semin Intervent Radiol. 2015;32(2):133–155. doi:10.1055/s-0035-1549842","year":2015,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC4447884/"}]},
    {"id":"a20_white_dzuro_complications_2025","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12602614/","members":[{"key":"white_dzuro_complications_2025","title":"Vascular and lymphatic complications after renal transplant","source":"Abdom Radiol (NY). 2025;50(12):6085–6105. doi:10.1007/s00261-025-05032-5","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12602614/"},{"key":"__art_201","title":"Vascular and lymphatic complications after renal transplant","source":"Abdom Radiol (NY). 2025;50(12):6085–6105. doi:10.1007/s00261-025-05032-5","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12602614/"}]},
    {"id":"a20_cmv_consensus_tts_2025","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12180710/","members":[{"key":"cmv_consensus_tts_2025","title":"Kotton et al. — Quarto Consenso Internacional sobre Citomegalovírus (CMV) no Transplante (2025)","source":"Transplantation. 2025;109(7):1066–1110. DOI:10.1097/TP.0000000000005374","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12180710/"},{"key":"__art_202","title":"The Fourth International Consensus Guidelines on the Management of Cytomegalovirus in Solid Organ Transplantation","source":"Transplantation. 2025;109(7):1066–1110. doi:10.1097/TP.0000000000005374","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC12180710/"}]},
    {"id":"a20_kim_tras_2021","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8360457/","members":[{"key":"kim_tras_2021","title":"Endovascular treatment for transplant renal artery stenosis: A retrospective cohort study","source":"Medicine (Baltimore). 2021;100(32):e26935. doi:10.1097/MD.0000000000026935","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8360457/"},{"key":"__art_203","title":"Endovascular treatment for transplant renal artery stenosis: A retrospective cohort study","source":"Medicine (Baltimore). 2021;100(32):e26935. doi:10.1097/MD.0000000000026935","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8360457/"}]},
    {"id":"a20_zhang_dsa_2018","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5753302/","members":[{"key":"zhang_dsa_2018","title":"Donor-Specific Antibodies in Kidney Transplant Recipients","source":"Clin J Am Soc Nephrol. 2018;13(1):182–192. doi:10.2215/CJN.00700117","year":2018,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5753302/"},{"key":"__art_204","title":"Donor-Specific Antibodies in Kidney Transplant Recipients","source":"Clin J Am Soc Nephrol. 2018;13(1):182–192. doi:10.2215/CJN.00700117","year":2018,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5753302/"}]},
    {"id":"a20_beland_endothelial_hla_2023","source":"https://pubmed.ncbi.nlm.nih.gov/36758118/","members":[{"key":"beland_endothelial_hla_2023","title":"Expression of Class II Human Leukocyte Antigens on Human Endothelial Cells Shows High Interindividual and Intersubclass Heterogeneity","source":"J Am Soc Nephrol. 2023;34(5):846–856. doi:10.1681/ASN.0000000000000095","year":2023,"url":"https://pubmed.ncbi.nlm.nih.gov/36758118/"},{"key":"__art_205","title":"Expression of Class II Human Leukocyte Antigens on Human Endothelial Cells Shows High Interindividual and Intersubclass Heterogeneity","source":"J Am Soc Nephrol. 2023;34(5):846–856. doi:10.1681/ASN.0000000000000095","year":2023,"url":"https://pubmed.ncbi.nlm.nih.gov/36758118/"}]},
    {"id":"a20_meaney_mpa_cni_2019","source":"https://pubmed.ncbi.nlm.nih.gov/31062373/","members":[{"key":"meaney_mpa_cni_2019","title":"Influence of Calcineurin Inhibitor and Sex on Mycophenolic Acid Pharmacokinetics and Adverse Effects Post-Renal Transplant","source":"J Clin Pharmacol. 2019;59(10):1351–1365. DOI: 10.1002/jcph.1428","year":2019,"url":"https://pubmed.ncbi.nlm.nih.gov/31062373/"},{"key":"__art_206","title":"Influence of Calcineurin Inhibitor and Sex on Mycophenolic Acid Pharmacokinetics and Adverse Effects Post-Renal Transplant","source":"J Clin Pharmacol. 2019;59(10):1351–1365. DOI: 10.1002/jcph.1428","year":2019,"url":"https://pubmed.ncbi.nlm.nih.gov/31062373/"}]},
    {"id":"a20_roberts_immunosuppression_2021","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8561260/","members":[{"key":"roberts_immunosuppression_2021","title":"Immunosuppressive Agents and Infectious Risk in Transplantation: Managing the “Net State of Immunosuppression”","source":"Clin Infect Dis. 2021;73(7):e1302–e1317. DOI: 10.1093/cid/ciaa1189","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8561260/"},{"key":"__art_207","title":"Immunosuppressive Agents and Infectious Risk in Transplantation: Managing the “Net State of Immunosuppression”","source":"Clin Infect Dis. 2021;73(7):e1302–e1317. DOI: 10.1093/cid/ciaa1189","year":2021,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC8561260/"}]},
    {"id":"a20_albuquerque_prioridade_acesso_2025","source":"https://www.scielo.br/j/bjt/a/sMhvsS7GqSX3SmKjGwRT5Sx/?lang=pt","members":[{"key":"albuquerque_prioridade_acesso_2025","title":"Sobrevida e Acesso ao Transplante Renal de Pacientes Priorizados por Falência de Acesso Vascular","source":"Braz J Transplant. 2025;28. DOI: 10.53855/bjt.v28i1.676_PORT","year":2025,"url":"https://www.scielo.br/j/bjt/a/sMhvsS7GqSX3SmKjGwRT5Sx/?lang=pt"},{"key":"__art_208","title":"Sobrevida e Acesso ao Transplante Renal de Pacientes Priorizados por Falência de Acesso Vascular","source":"Braz J Transplant. 2025;28. DOI: 10.53855/bjt.v28i1.676_PORT","year":2025,"url":"https://www.scielo.br/j/bjt/a/sMhvsS7GqSX3SmKjGwRT5Sx/?lang=pt"}]},
    {"id":"a20_sandes_freitas_urgency_2019","source":"https://pubmed.ncbi.nlm.nih.gov/30731469/","members":[{"key":"sandes_freitas_urgency_2019","title":"Clinical Characteristics and Outcomes of Kidney Transplantation under Urgency Priority Condition","source":"Nephron. 2019;142(2):98–105. DOI: 10.1159/000497120","year":2019,"url":"https://pubmed.ncbi.nlm.nih.gov/30731469/"},{"key":"__art_209","title":"Clinical Characteristics and Outcomes of Kidney Transplantation under Urgency Priority Condition","source":"Nephron. 2019;142(2):98–105. DOI: 10.1159/000497120","year":2019,"url":"https://pubmed.ncbi.nlm.nih.gov/30731469/"}]},
    {"id":"a20_sbn_encaminhamento_tx_2025","source":"https://www.scielo.br/j/jbn/a/P5vNCvrRtzpvnKY6Mz6j5GB/?lang=pt","members":[{"key":"sbn_encaminhamento_tx_2025","title":"Encaminhamento para transplante renal: consenso da Sociedade Brasileira de Nefrologia","source":"Braz J Nephrol. 2025;47(4). DOI: 10.1590/2175-8239-JBN-2025-0110pt","year":2025,"url":"https://www.scielo.br/j/jbn/a/P5vNCvrRtzpvnKY6Mz6j5GB/?lang=pt"},{"key":"__art_210","title":"Encaminhamento para transplante renal: consenso da Sociedade Brasileira de Nefrologia","source":"Braz J Nephrol. 2025;47(4). DOI: 10.1590/2175-8239-JBN-2025-0110pt","year":2025,"url":"https://www.scielo.br/j/jbn/a/P5vNCvrRtzpvnKY6Mz6j5GB/?lang=pt"}]},
    {"id":"a20_kdigo_tx","source":"https://kdigo.org/wp-content/uploads/2026/04/KDIGO-2009-Transplant-Recipient-Guideline.pdf","members":[{"key":"kdigo_transplant","title":"KDIGO 2009 — Seguimento e biópsia do enxerto renal","source":"Am J Transplant. 2009;9(Suppl 3):S1–S155","year":2009,"url":"https://kdigo.org/guidelines/transplant-recipient/"},{"key":"kdigo_tx","title":"KDIGO Transplant Recipient Care 2009","source":"Am J Transplant 2009;9(Suppl 3):S1-S155","year":2009,"url":"https://kdigo.org/guidelines/transplant-recipient/"},{"key":"__art_211","title":"KDIGO Clinical Practice Guideline for the Care of Kidney Transplant Recipients","source":"Am J Transplant. 2009;9(Suppl 3):S1–S155","year":2009,"url":"https://kdigo.org/wp-content/uploads/2026/04/KDIGO-2009-Transplant-Recipient-Guideline.pdf"}]},
    {"id":"a20_alasfar_rejection_2023","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10419508/","members":[{"key":"alasfar_rejection_2023","title":"Current Therapies in Kidney Transplant Rejection","source":"J Clin Med. 2023;12(15):4927. DOI: 10.3390/jcm12154927","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10419508/"},{"key":"__art_212","title":"Current Therapies in Kidney Transplant Rejection","source":"J Clin Med. 2023;12(15):4927. DOI: 10.3390/jcm12154927","year":2023,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC10419508/"}]},
    {"id":"a20_banff_2019_kidney_meeting","source":"https://doi.org/10.1111/ajt.15898","members":[{"key":"banff_2019_kidney_meeting","title":"Banff 2019 Kidney Meeting Report — Rejeição TCMR/ABMR","source":"American Journal of Transplantation","year":2020,"url":"https://doi.org/10.1111/ajt.15898"},{"key":"__art_213","title":"The Banff 2019 Kidney Meeting Report (I): Updates on and clarification of criteria for T cell– and antibody-mediated rejection","source":"Am J Transplant 2020;20:2318–2331","year":2020,"url":"https://doi.org/10.1111/ajt.15898"}]},
    {"id":"a20_south_grimm_crossmatch_2016","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5650740/","members":[{"key":"south_grimm_crossmatch_2016","title":"Transplant immuno-diagnostics: crossmatch and antigen detection","source":"Pediatr Nephrol 2016;31(6):897–905","year":2016,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5650740/"},{"key":"__art_214","title":"Transplant immuno-diagnostics: crossmatch and antigen detection","source":"Pediatr Nephrol 2016;31(6):897–905","year":2016,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC5650740/"}]},
    {"id":"a20_katalinic_crossmatch_2025","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11856696/","members":[{"key":"katalinic_crossmatch_2025","title":"Development of the Crossmatch Test in Kidney Transplantation Up to the Virtual Level","source":"J Clin Med 2025;14(4):1288","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11856696/"},{"key":"__art_215","title":"Development of the Crossmatch Test in Kidney Transplantation Up to the Virtual Level","source":"J Clin Med 2025;14(4):1288","year":2025,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11856696/"}]},
    {"id":"a20_siu_allorecognition_2018","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6230624/","members":[{"key":"siu_allorecognition_2018","title":"T cell Allorecognition Pathways in Solid Organ Transplantation","source":"Front Immunol 2018;9:2548","year":2018,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6230624/"},{"key":"__art_216","title":"T cell Allorecognition Pathways in Solid Organ Transplantation","source":"Front Immunol 2018;9:2548","year":2018,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6230624/"}]},
    {"id":"a20_vanderzwan_costimulation_2020","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6978297/","members":[{"key":"vanderzwan_costimulation_2020","title":"Costimulation Blockade in Kidney Transplant Recipients","source":"Drugs 2020;80(1):33–46","year":2020,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6978297/"},{"key":"__art_217","title":"Costimulation Blockade in Kidney Transplant Recipients","source":"Drugs 2020;80(1):33–46","year":2020,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC6978297/"}]},
    {"id":"a20_altalib_bk_2025","source":"https://academic.oup.com/ndt/article/40/4/651/7951511","members":[{"key":"altalib_bk_2025","title":"BK Polyomavirus-associated nephropathy – diagnostic and treatment standard","source":"Nephrol Dial Transplant 2025;40(4):651–661","year":2025,"url":"https://academic.oup.com/ndt/article/40/4/651/7951511"},{"key":"__art_218","title":"BK Polyomavirus-associated nephropathy – diagnostic and treatment standard","source":"Nephrol Dial Transplant 2025;40(4):651–661","year":2025,"url":"https://academic.oup.com/ndt/article/40/4/651/7951511"}]},
    {"id":"a20_bk_virus_review","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11335089/","members":[{"key":"bk_virus_review","title":"Consenso internacional — Poliomavírus BK no transplante renal (2024)","source":"Transplantation 2024;108(9):1834-1866","year":2024,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11335089/"},{"key":"__art_219","title":"The Second International Consensus Guidelines on the Management of BK Polyomavirus in Kidney Transplantation","source":"Transplantation 2024;108(9):1834–1866","year":2024,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11335089/"}]},
    {"id":"a20_furian_sensitized_2024","source":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11043529/","members":[{"key":"furian_sensitized_2024","title":"European Consensus on the Management of Sensitized Kidney Transplant Recipients: A Delphi Study","source":"Transpl Int 2024;37:12475","year":2024,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11043529/"},{"key":"__art_220","title":"European Consensus on the Management of Sensitized Kidney Transplant Recipients: A Delphi Study","source":"Transpl Int 2024;37:12475","year":2024,"url":"https://pmc.ncbi.nlm.nih.gov/articles/PMC11043529/"}]},
    {"id":"a20_wang_delayed_cni_2012","source":"https://pubmed.ncbi.nlm.nih.gov/22672562/","members":[{"key":"wang_delayed_cni_2012","title":"A CD3+ count-based thymoglobulin induction regimen permits delayed introduction of calcineurin inhibitors in kidney transplantation","source":"Clin Transplant 2012;26(6):900–909","year":2012,"url":"https://pubmed.ncbi.nlm.nih.gov/22672562/"},{"key":"__art_221","title":"A CD3+ count-based thymoglobulin induction regimen permits delayed introduction of calcineurin inhibitors in kidney transplantation","source":"Clin Transplant 2012;26(6):900–909","year":2012,"url":"https://pubmed.ncbi.nlm.nih.gov/22672562/"}]},
  {
    "id": "dapa_ckd",
    "pmid": "32970396",
    "source": "https://pubmed.ncbi.nlm.nih.gov/32970396/",
    "members": [
      {
        "key": "dapa",
        "title": "DAPA-CKD Trial",
        "source": "New England Journal of Medicine",
        "year": 2020
      },
      {
        "key": "__art_14",
        "title": "DAPA-CKD",
        "source": "N Engl J Med 2020;383(15):1436-1446. DOI: 10.1056/NEJMoa2024816",
        "year": 2020
      },
      {
        "key": "__art_22",
        "title": "DAPA-CKD Trial",
        "source": "N Engl J Med 2020;383(15):1436-1446. DOI: 10.1056/NEJMoa2024816",
        "year": 2020
      }
    ]
  },
  {
    "id": "bproad",
    "pmid": "39555827",
    "source": "https://pubmed.ncbi.nlm.nih.gov/39555827/",
    "members": [
      {
        "key": "bproad",
        "title": "BPROAD Trial",
        "source": "N Engl J Med 2025;392(12):1155-1167",
        "year": 2025
      },
      {
        "key": "__art_31",
        "title": "BPROAD Trial",
        "source": "N Engl J Med. 2025;392:1155–1167. Publicação online: 16 nov 2024. DOI: 10.1056/NEJMoa2412006",
        "year": 2024
      }
    ]
  },
  {
    "id": "flow",
    "pmid": "38785209",
    "source": "https://pubmed.ncbi.nlm.nih.gov/38785209/",
    "members": [
      {
        "key": "flow_study",
        "title": "FLOW Trial — Semaglutida (NEJM 2024)",
        "source": "N Engl J Med 2024;391(2):109-121",
        "year": 2024
      },
      {
        "key": "__art_30",
        "title": "FLOW Trial",
        "source": "N Engl J Med 2024;391(2):109-121. DOI: 10.1056/NEJMoa2403347",
        "year": 2024
      }
    ]
  },
  {
    "id": "nostone",
    "pmid": "36856614",
    "source": "https://pubmed.ncbi.nlm.nih.gov/36856614/",
    "members": [
      {
        "key": "nostone_study",
        "title": "NOSTONE Trial",
        "source": "New England Journal of Medicine",
        "year": 2022
      },
      {
        "key": "__art_33",
        "title": "NOSTONE Trial",
        "source": "N Engl J Med 2023;388(9):781-791. DOI: 10.1056/NEJMoa2209275",
        "year": 2023
      }
    ]
  },
  {
    "id": "rituxvas",
    "pmid": "20647198",
    "source": "https://pubmed.ncbi.nlm.nih.gov/20647198/",
    "members": [
      {
        "key": "rituxvas_study",
        "title": "Jones et al. — RITUXVAS (NEJM 2010)",
        "source": "N Engl J Med. 2010;363(3):211-220",
        "year": 2010
      },
      {
        "key": "__art_39",
        "title": "RITUXVAS Trial",
        "source": "N Engl J Med 2010;363(3):211-220. DOI: 10.1056/NEJMoa0909169",
        "year": 2010
      }
    ]
  },
  {
    "id": "rave",
    "pmid": "20647199",
    "source": "https://pubmed.ncbi.nlm.nih.gov/20647199/",
    "members": [
      {
        "key": "rave_study",
        "title": "Stone JH et al. — RAVE Trial (NEJM 2010)",
        "source": "N Engl J Med 2010;363(3):221-232",
        "year": 2010
      },
      {
        "key": "__art_25",
        "title": "RAVE Trial",
        "source": "N Engl J Med 2010;363(3):221-232. DOI: 10.1056/NEJMoa0909905",
        "year": 2010
      }
    ]
  },
  {
    "id": "advocate_original_article",
    "pmid": "33596356",
    "source": "https://pubmed.ncbi.nlm.nih.gov/33596356/",
    "members": [
      {
        "key": "advocate_study",
        "title": "ADVOCATE — Artigo Retratado (2021/2026)",
        "source": "N Engl J Med. 2021;384:599-609 — RETRATADO",
        "year": 2021
      },
      {
        "key": "__art_35",
        "title": "Avacopan em Vasculite ANCA",
        "source": "N Engl J Med. 2021;384(7):599–609. DOI: 10.1056/NEJMoa2023386. ARTIGO RETRATADO: 29 jun 2026, DOI: 10.1056/NEJMe2608684",
        "year": 2021
      }
    ]
  },
  {
    "id": "credence",
    "pmid": "30990260",
    "source": "https://pubmed.ncbi.nlm.nih.gov/30990260/",
    "members": [
      {
        "key": "credence",
        "title": "CREDENCE Trial (Canagliflozina)",
        "source": "New England Journal of Medicine",
        "year": 2019
      },
      {
        "key": "__art_21",
        "title": "CREDENCE Trial",
        "source": "N Engl J Med 2019;380(24):2295-2306. DOI: 10.1056/NEJMoa1811744",
        "year": 2019
      }
    ]
  },
  {
    "id": "renaal",
    "pmid": "11565518",
    "source": "https://pubmed.ncbi.nlm.nih.gov/11565518/",
    "members": [
      {
        "key": "renaal_trial",
        "title": "Brenner BM et al. — RENAAL (NEJM 2001)",
        "source": "N Engl J Med 2001;345(12):861-869",
        "year": 2001
      },
      {
        "key": "__art_9",
        "title": "RENAAL - Losartana na Nefropatia Diabética",
        "source": "N Engl J Med 2001;345(12):861-869. DOI: 10.1056/NEJMoa011161",
        "year": 2001
      },
      {
        "key": "__art_40",
        "title": "Estudo RENAAL",
        "source": "N Engl J Med 2001;345(12):861-869. DOI: 10.1056/NEJMoa011161",
        "year": 2001
      }
    ]
  },
  {
    "id": "idnt",
    "pmid": "11565517",
    "source": "https://pubmed.ncbi.nlm.nih.gov/11565517/",
    "members": [
      {
        "key": "idnt_trial",
        "title": "Lewis EJ et al. — IDNT (NEJM 2001)",
        "source": "N Engl J Med 2001;345(12):851-860",
        "year": 2001
      },
      {
        "key": "__art_41",
        "title": "Estudo IDNT",
        "source": "N Engl J Med 2001;345(12):851-860. DOI: 10.1056/NEJMoa011303",
        "year": 2001
      }
    ]
  },
  {
    "id": "canvas_program",
    "pmid": "28605608",
    "source": "https://pubmed.ncbi.nlm.nih.gov/28605608/",
    "members": [
      {
        "key": "canvas_program",
        "title": "Neal B et al. — CANVAS Program (NEJM 2017)",
        "source": "N Engl J Med 2017;377(7):644-657",
        "year": 2017
      },
      {
        "key": "__art_12",
        "title": "CANVAS - Canagliflozina",
        "source": "N Engl J Med 2017;377(7):644-657. DOI: 10.1056/NEJMoa1611925",
        "year": 2017
      }
    ]
  },
  {
    "id": "empa_kidney",
    "pmid": "36331190",
    "source": "https://pubmed.ncbi.nlm.nih.gov/36331190/",
    "members": [
      {
        "key": "empa_kidney",
        "title": "Herrington WG et al. — EMPA-KIDNEY (NEJM 2023)",
        "source": "N Engl J Med 2023;388(2):117-127",
        "year": 2023
      },
      {
        "key": "__art_16",
        "title": "EMPA-KIDNEY",
        "source": "N Engl J Med 2023;388(2):117-127. DOI: 10.1056/NEJMoa2204233",
        "year": 2023
      }
    ]
  },
  {
    "id": "dapa_hf",
    "pmid": "31535829",
    "source": "https://pubmed.ncbi.nlm.nih.gov/31535829/",
    "members": [
      {
        "key": "dapa_hf",
        "title": "McMurray JJV et al. — DAPA-HF (NEJM 2019)",
        "source": "N Engl J Med 2019;381(21):1995-2008",
        "year": 2019
      },
      {
        "key": "__art_13",
        "title": "DAPA-HF - Dapagliflozina na IC",
        "source": "N Engl J Med 2019;381(21):1995-2008. DOI: 10.1056/NEJMoa1911303",
        "year": 2019
      }
    ]
  },
  {
    "id": "fidelio_dkd",
    "pmid": "33264825",
    "source": "https://pubmed.ncbi.nlm.nih.gov/33264825/",
    "members": [
      {
        "key": "fidelio_dkd",
        "title": "FIDELIO-DKD — Finerenona e desfechos renais",
        "source": "N Engl J Med 2020;383(23):2219–2229",
        "year": 2020
      },
      {
        "key": "__art_15",
        "title": "FIDELIO-DKD - Finerenona",
        "source": "N Engl J Med 2020;383(23):2219-2229. DOI: 10.1056/NEJMoa2025845",
        "year": 2020
      },
      {
        "key": "__art_23",
        "title": "FIDELIO-DKD Trial",
        "source": "N Engl J Med 2020;383(23):2219-2229. DOI: 10.1056/NEJMoa2025845",
        "year": 2020
      }
    ]
  },
  {
    "id": "figaro_dkd",
    "pmid": "34449181",
    "source": "https://pubmed.ncbi.nlm.nih.gov/34449181/",
    "members": [
      {
        "key": "figaro_dkd",
        "title": "FIGARO-DKD Trial (Finerenona)",
        "source": "N Engl J Med 2021;385(24):2252-2263",
        "year": 2021
      },
      {
        "key": "__art_24",
        "title": "FIGARO-DKD Trial",
        "source": "N Engl J Med 2021;385(24):2252-2263. DOI: 10.1056/NEJMoa2110956",
        "year": 2021
      }
    ]
  },
  {
    "id": "kdigo_gn_2021",
    "pmid": "34556256",
    "source": "https://kdigo.org/citations/?amp=1",
    "members": [
      {
        "key": "kdigo_gn",
        "title": "KDIGO Glomerular Diseases 2021",
        "source": "Kidney Int 2021;100(4S):S1-S276",
        "year": 2021
      },
      {
        "key": "__art_51",
        "title": "KDIGO Glomerulonefrites 2021",
        "source": "Kidney Int 2021;100(4S):S1-S276",
        "year": 2021
      },
      {
        "key": "__art_190",
        "title": "KDIGO Glomerular Diseases Guideline 2021",
        "source": "Kidney Int 2021;100(4S):S1-S276",
        "year": 2021
      }
    ]
  },
  {
    "id": "convince_2023",
    "pmid": "37326323",
    "source": "https://pubmed.ncbi.nlm.nih.gov/37326323/",
    "members": [
      {
        "key": "convince_study",
        "title": "Blankestijn PJ et al. — CONVINCE (NEJM 2023)",
        "source": "N Engl J Med 2023;389(8):700-709",
        "year": 2023
      },
      {
        "key": "__art_29",
        "title": "CONVINCE Trial",
        "source": "N Engl J Med 2023;389(8):700-709",
        "year": 2023
      }
    ]
  },
  {
    "id": "testing_2022",
    "pmid": "35579642",
    "source": "https://pubmed.ncbi.nlm.nih.gov/35579642/",
    "members": [
      {
        "key": "testing_study",
        "title": "Lv et al. — TESTING: metilprednisolona na nefropatia por IgA (2022)",
        "source": "JAMA. 2022;327(19):1888–1898",
        "year": 2022
      },
      {
        "key": "__art_32",
        "title": "TESTING Trial",
        "source": "JAMA. 2022;327(19):1888–1898. DOI: 10.1001/jama.2022.5368",
        "year": 2022
      }
    ]
  },
  {
    "id": "aurora1_2021",
    "pmid": "33971155",
    "source": "https://pubmed.ncbi.nlm.nih.gov/33971155/",
    "members": [
      {
        "key": "aurora_voclosporina",
        "title": "Rovin et al. — AURORA 1 (Lancet 2021)",
        "source": "Lancet 2021;397(10289):2070-2080",
        "year": 2021
      },
      {
        "key": "__art_49",
        "title": "Nefrite Lúpica e Voclosporina (AURORA)",
        "source": "Lancet 2021;397(10289):2070-2080. DOI: 10.1016/S0140-6736(21)00578-X",
        "year": 2021
      }
    ]
  },
  {
    "id": "fhn_daily_2010",
    "pmid": "21091062",
    "source": "https://pubmed.ncbi.nlm.nih.gov/21091062/",
    "members": [
      {
        "key": "fhn_daily_2010",
        "title": "FHN Daily Trial — Hemodialysis Six versus Three Times Weekly (2010)",
        "source": "New England Journal of Medicine 2010;363(24):2287-2300",
        "year": 2010
      },
      {
        "key": "__art_173",
        "title": "Intensive Hemodialysis and Clinical Outcomes (FHN Trial)",
        "source": "N Engl J Med 2010;363(24):2287-2300",
        "year": 2010
      }
    ]
  },
  {
    "id": "ckdepi_2021",
    "pmid": "34554658",
    "source": "https://pubmed.ncbi.nlm.nih.gov/34554658/",
    "members": [
      {
        "key": "inker_ckdepi_2021",
        "title": "Inker LA et al. — CKD-EPI 2021 sem Raça",
        "source": "N Engl J Med 2021;385(19):1737-1749",
        "year": 2021
      },
      {
        "key": "__art_44",
        "title": "CKD-EPI 2021",
        "source": "N Engl J Med 2021;385(19):1737-1749",
        "year": 2021
      }
    ]
  },
  {
    "id": "starrt_aki_2020",
    "pmid": "32668114",
    "source": "https://pubmed.ncbi.nlm.nih.gov/32668114/",
    "members": [
      {
        "key": "starrt_aki",
        "title": "STARRT-AKI Investigators — Início da terapia renal substitutiva na LRA (NEJM 2020)",
        "source": "N Engl J Med 2020;383(3):240-251",
        "year": 2020
      },
      {
        "key": "__art_58",
        "title": "TRS em LRA — Estudo STARRT-AKI",
        "source": "N Engl J Med 2020;383(3):240-251",
        "year": 2020
      }
    ]
  },
  {
    "id": "nefigard_2023",
    "pmid": "37591292",
    "source": "https://pubmed.ncbi.nlm.nih.gov/37591292/",
    "members": [
      {
        "key": "nefigard_trial",
        "title": "Lafayette et al. — NefIgArd: resultados de 2 anos (2023)",
        "source": "Lancet. 2023;402(10405):859–870",
        "year": 2023
      },
      {
        "key": "__art_38",
        "title": "Nefecon (Budesonida Entérica) em IgAN",
        "source": "Lancet 2023;402(10405):859-870. DOI: 10.1016/S0140-6736(23)01554-4",
        "year": 2023
      }
    ]
  },
  {
    "id": "akiki_2016",
    "pmid": "27181456",
    "source": "https://pubmed.ncbi.nlm.nih.gov/27181456/",
    "members": [
      {
        "key": "akiki_trial",
        "title": "Gaudry S et al. — AKIKI (NEJM 2016)",
        "source": "N Engl J Med 2016;375(2):122-133",
        "year": 2016
      },
      {
        "key": "__art_57",
        "title": "TRS em LRA Grave — Estudo AKIKI",
        "source": "N Engl J Med 2016;375(2):122-133",
        "year": 2016
      }
    ]
  },
  {
    "id": "elain_2016",
    "pmid": "27209269",
    "source": "https://pubmed.ncbi.nlm.nih.gov/27209269/",
    "members": [
      {
        "key": "elain_trial",
        "title": "Zarbock A et al. — ELAIN (JAMA 2016)",
        "source": "JAMA 2016;315(20):2190-2199",
        "year": 2016
      },
      {
        "key": "__art_185",
        "title": "Early versus Delayed Initiation of RRT in AKI (ELAIN)",
        "source": "JAMA 2016;315(20):2190-2199",
        "year": 2016
      }
    ]
  },
  {
    "id": "bliss_ln_2020",
    "pmid": "32937045",
    "source": "https://pubmed.ncbi.nlm.nih.gov/32937045/",
    "members": [
      {
        "key": "bliss_ln",
        "title": "Furie et al. — BLISS-LN (NEJM 2020)",
        "source": "N Engl J Med 2020;383(12):1117-1128",
        "year": 2020
      },
      {
        "key": "__art_50",
        "title": "Nefrite Lúpica e Belimumabe (BLISS-LN)",
        "source": "N Engl J Med 2020;383(12):1117-1128. DOI: 10.1056/NEJMoa2001180",
        "year": 2020
      }
    ]
  },
  {
    "id": "andromeda_2021",
    "pmid": "34192431",
    "source": "https://pubmed.ncbi.nlm.nih.gov/34192431/",
    "members": [
      {
        "key": "andromeda_kastritis_2021",
        "title": "ANDROMEDA — Daratumumabe na amiloidose de cadeias leves (AL)",
        "source": "N Engl J Med 2021;385(1):46–58",
        "year": 2021
      },
      {
        "key": "__art_55",
        "title": "Amiloidose AL e Daratumumabe (ANDROMEDA)",
        "source": "N Engl J Med 2021;385(1):46-58",
        "year": 2021
      }
    ]
  },
  {
    "id": "mentor_2019",
    "pmid": "31269364",
    "source": "https://pubmed.ncbi.nlm.nih.gov/31269364/",
    "members": [
      {
        "key": "mentor_trial",
        "title": "Fervenza FC et al. — MENTOR Trial (NEJM 2019)",
        "source": "N Engl J Med 2019;381(1):36-46",
        "year": 2019
      },
      {
        "key": "__art_48",
        "title": "Nefropatia Membranosa e Rituximabe (MENTOR)",
        "source": "N Engl J Med 2019;381(1):36-46. DOI: 10.1056/NEJMoa1814427",
        "year": 2019
      }
    ]
  },
  {
    "id": "kdigo_ckd_2024",
    "pmid": "38490803",
    "source": "https://kdigo.org/citations/?amp=1",
    "members": [
      {
        "key": "kdigo_ckd_2024",
        "title": "KDIGO — Clinical Practice Guideline for CKD 2024",
        "source": "Kidney Int. 2024;105(Suppl 4S):S117-S314",
        "year": 2024
      },
      {
        "key": "kdigo_ckd",
        "title": "KDIGO CKD 2024",
        "source": "Kidney International",
        "year": 2024
      },
      {
        "key": "__art_18",
        "title": "KDIGO 2024 CKD Update",
        "source": "Kidney Int 2024;105(4S):S117-S314",
        "year": 2024
      }
    ]
  },
  {
    "id": "sharp_2011",
    "pmid": "21663949",
    "source": "https://pmc.ncbi.nlm.nih.gov/articles/PMC3145073/",
    "members": [
      {
        "key": "sharp_study",
        "title": "SHARP — Sinvastatina/ezetimiba na DRC (2011)",
        "source": "Lancet. 2011;377:2181–2192",
        "year": 2011
      },
      {
        "key": "__art_26",
        "title": "SHARP Trial",
        "source": "Lancet 2011;377(9784):2181-2192. DOI: 10.1016/S0140-6736(11)60739-3",
        "year": 2011
      }
    ]
  },
  {
    "id": "captopril_diabetic_nephropathy_1993",
    "pmid": "8413456",
    "source": "https://pubmed.ncbi.nlm.nih.gov/8413456/",
    "members": [
      {
        "key": "lewis_ieca_dn_1993",
        "title": "Lewis EJ et al. — Captopril in Diabetic Nephropathy (NEJM 1993)",
        "source": "N Engl J Med 1993;329(20):1456-1462",
        "year": 1993
      },
      {
        "key": "__art_6",
        "title": "Captopril na Nefropatia Diabética Tipo 1",
        "source": "N Engl J Med 1993;329(20):1456-1462. DOI: 10.1056/NEJM199311113292004",
        "year": 1993
      }
    ]
  },
  {
    "id": "mdrd_intervention_1994",
    "pmid": "8114857",
    "source": "https://pubmed.ncbi.nlm.nih.gov/8114857/",
    "members": [
      {
        "key": "__art_7",
        "title": "MDRD Study",
        "source": "N Engl J Med 1994;330(13):877-884. DOI: 10.1056/NEJM199403313301301",
        "year": 1994
      },
      {
        "key": "__art_122",
        "title": "MDRD — Restrição proteica na DRC (1994)",
        "source": "N Engl J Med. 1994;330(13):877–884. DOI: 10.1056/NEJM199403313301301",
        "year": 1994
      },
      {
        "key": "__art_132",
        "title": "MDRD — Meta pressórica e proteinúria basal (1994)",
        "source": "N Engl J Med. 1994;330(13):877–884. DOI: 10.1056/NEJM199403313301301",
        "year": 1994
      }
    ]
  },
  {
    "id": "mdrd_equation_1999",
    "pmid": "10075613",
    "source": "https://pubmed.ncbi.nlm.nih.gov/10075613/",
    "members": [
      {
        "key": "__art_43",
        "title": "Estudo MDRD",
        "source": "Ann Intern Med 1999;130(6):461-470. DOI: 10.7326/0003-4819-130-6-199903160-00002",
        "year": 1999
      },
      {
        "key": "__art_125",
        "title": "MDRD — Desenvolvimento da equação de estimativa da TFG (1999)",
        "source": "Ann Intern Med. 1999;130(6):461–470. DOI: 10.7326/0003-4819-130-6-199903160-00002",
        "year": 1999
      }
    ]
  },
  {
    "id": "aurora_rosuvastatin_2009",
    "pmid": "19332456",
    "source": "https://pubmed.ncbi.nlm.nih.gov/19332456/",
    "members": [
      {
        "key": "aurora_study",
        "title": "AURORA Trial (Rosuvastatin)",
        "source": "New England Journal of Medicine",
        "year": 2009
      },
      {
        "key": "__art_168",
        "title": "Rosuvastatin and Cardiovascular Events in Hemodialysis (AURORA)",
        "source": "N Engl J Med 2009;360(14):1395-1407",
        "year": 2009
      }
    ]
  },
  {
    "id": "illuminate_a_2021",
    "pmid": "33789010",
    "source": "https://pubmed.ncbi.nlm.nih.gov/33789010/",
    "members": [
      {
        "key": "lumasiran_trial",
        "title": "Garrelfs et al. — ILLUMINATE-A (Lumasiran, 2021)",
        "source": "N Engl J Med. 2021;384(13):1216–1226. DOI:10.1056/NEJMoa2021712",
        "year": 2021
      },
      {
        "key": "__art_54",
        "title": "Hiperoxalúria Primária e Lumasiran",
        "source": "N Engl J Med 2021;384(13):1216-1226 (ILLUMINATE-A)",
        "year": 2021
      }
    ]
  },
  {
    "id": "achanti_szerlip_2023",
    "pmid": "35998977",
    "source": "https://pubmed.ncbi.nlm.nih.gov/35998977/",
    "members": [
      {
        "key": "acid_base_achanti_2023",
        "title": "Achanti & Szerlip — Acid-Base Disorders in the Critically Ill Patient",
        "source": "Clinical Journal of the American Society of Nephrology 2023;18:102–112",
        "year": 2023
      },
      {
        "key": "achanti_szerlip_acidbase_2023",
        "title": "Achanti & Szerlip — Distúrbios ácido-base no paciente crítico (2023)",
        "source": "Clinical Journal of the American Society of Nephrology 2023;18(1):102–112",
        "year": 2023
      }
    ]
  },
  {
    "id": "kdigo_igan_igav_2025",
    "pmid": "40975564",
    "source": "https://pubmed.ncbi.nlm.nih.gov/40975564/",
    "members": [
      {"key":"__art_326","title":"KDIGO 2025 Clinical Practice Guideline for the Management of Immunoglobulin A Nephropathy (IgAN) and Immunoglobulin A Vasculitis (IgAV)","source":"Kidney International","year":2025,"url":"https://kdigo.org/wp-content/uploads/2025/09/KDIGO-2025-IgAN-IgAV-Guideline.pdf"},
      {
        "key": "kdigo_igan_2025",
        "title": "KDIGO IgAN 2025 (Guideline Dedicada)",
        "source": "Kidney International",
        "year": 2025,
        "url": "https://kdigo.org/wp-content/uploads/2024/08/KDIGO-2025-IgAN-IgAV-Guideline.pdf"
      },
      {
        "key": "kdigo_igan_igav_2025",
        "title": "KDIGO 2025 IgAN/IgAV Guideline",
        "source": "Kidney International",
        "year": 2025,
        "url": "https://kdigo.org/wp-content/uploads/2024/08/KDIGO-2025-IgAN-IgAV-Guideline.pdf"
      }
    ]
  },
  {
    "id": "kdigo_aki_2012",
    "source": "https://kdigo.org/wp-content/uploads/2016/10/KDIGO-2012-AKI-Guideline-English.pdf",
    "members": [
      {
        "key": "kdigo_aki",
        "title": "KDIGO AKI 2012",
        "source": "Kidney International Supplements",
        "year": 2012,
        "url": "https://kdigo.org/wp-content/uploads/2016/10/KDIGO-2012-AKI-Guideline-English.pdf"
      },
      {
        "key": "__art_20",
        "title": "KDIGO AKI 2012",
        "source": "Kidney Int Suppl 2012;2(1):1-138",
        "year": 2012,
        "url": "https://kdigo.org/wp-content/uploads/2016/10/KDIGO-2012-AKI-Guideline-English.pdf"
      }
    ]
  },
  {
    "id": "preserve_2018",
    "pmid": "29130810",
    "source": "https://pubmed.ncbi.nlm.nih.gov/29130810/",
    "members": [
      {
        "key": "preserve_study",
        "title": "PRESERVE Trial",
        "source": "New England Journal of Medicine",
        "year": 2018,
        "url": "https://www.nejm.org/doi/full/10.1056/NEJMoa1710933"
      },
      {
        "key": "__art_56",
        "title": "Contraste Iodado e LRA (PRESERVE)",
        "source": "N Engl J Med 2018;378(7):603-614",
        "year": 2018,
        "url": "https://pubmed.ncbi.nlm.nih.gov/29130810/"
      }
    ]
  },
  {
    "id": "beck_pla2r_2009",
    "pmid": "19571279",
    "source": "https://pubmed.ncbi.nlm.nih.gov/19571279/",
    "members": [
      {
        "key": "membranous_pla2r",
        "title": "Beck LH et al. — Anti-PLA2R e Nefropatia Membranosa (NEJM 2009)",
        "source": "New England Journal of Medicine",
        "year": 2009,
        "url": "https://pubmed.ncbi.nlm.nih.gov/19571279/"
      },
      {
        "key": "__art_34",
        "title": "Anticorpo Anti-PLA2R na NM",
        "source": "N Engl J Med 2009;361(1):11-21",
        "year": 2009,
        "url": "https://pubmed.ncbi.nlm.nih.gov/19571279/"
      }
    ]
  }
];

  const PAIRS = [[14, 22], [15, 23]];
  const FIELDS = ['autores', 'jornal', 'resumo', 'conclusao', 'curiosidade', 'ano', 'impacto', 'raridade'];
  const indexOf = value => {
    const number = typeof value === 'number' ? value : typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value.trim()) : null;
    return Number.isSafeInteger(number) && number >= 0 ? number : null;
  };
  const validIndex = (value, articles) => {
    const index = indexOf(value);
    return index !== null && (!Array.isArray(articles) || (index < articles.length && !!articles[index])) ? index : null;
  };
  function activePair(index, articles) {
    if (!Array.isArray(articles)) return null;
    const pair = PAIRS.find(pair => pair.includes(index));
    if (!pair || !pair.every(i => !!articles[i])) return null;
    const [a, b] = pair.map(i => articles[i]);
    return FIELDS.every(field => Object.hasOwn(a, field) && Object.hasOwn(b, field) && a[field] === b[field]) ? pair : null;
  }
  function articleCanonicalIndex(value, articles) {
    const index = validIndex(value, articles);
    if (index === null) return null;
    return activePair(index, articles)?.[0] ?? index;
  }
  function articleAliases(value, articles) {
    const index = validIndex(value, articles);
    return index === null ? [] : [...(activePair(index, articles) || [index])];
  }
  function storedArticleIndices(articles, values) {
    const set = new Set();
    if (!Array.isArray(values) && !(values instanceof Set)) return set;
    for (const value of values) {
      const index = validIndex(value, articles);
      if (index !== null) set.add(index);
    }
    return set;
  }
  function articleUnlocked(value, articles, values) {
    const stored = storedArticleIndices(articles, values);
    return articleAliases(value, articles).some(index => stored.has(index));
  }
  function availableArticleIndices(articles, values) {
    if (!Array.isArray(articles)) return [];
    const stored = new Set([...storedArticleIndices(articles, values)].map(i => articleCanonicalIndex(i, articles)));
    const available = new Set();
    articles.forEach((article, index) => {
      if (!article) return;
      const canonical = articleCanonicalIndex(index, articles);
      if (!stored.has(canonical)) available.add(canonical);
    });
    return [...available];
  }
  const articleCount = articles => availableArticleIndices(articles, []).length;
  // The public counter covers distinct scientific articles with a scroll.
  // Policy documents, chapters and the retracted article remain readable in the library.
  const NON_ARTICLE_INDICES = new Set([2, 10, 35, 145, 189, 348, 382]);
  function researchArticleCount(articles, refs) {
    const excluded = new Set(['GUIDELINE', 'CONSENSUS', 'CONSENSO', 'NORM', 'TEXTBOOK', 'RETRACTED']);
    const byMember = new Map(WORKS.flatMap(work => work.members.map(m => [m.key, work])));
    const publications = new Set();
    (articles || []).forEach((a, i) => {
      if (!a?.resumo?.trim() || !a.url || NON_ARTICLE_INDICES.has(i)) return;
      const work = byMember.get('__art_' + i);
      if (work?.members.some(m => excluded.has(refs?.[m.key]?.badge))) return;
      publications.add(work?.id || a.url);
    });
    return publications.size;
  }
  const unlockedArticleCount = (articles, values) => articleCount(articles) - availableArticleIndices(articles, values).length;
  // Retirement metadata only: never retain the invalid clinical body here or
  // alias this identity to a different, newly reviewed publication.
  const RETIRED_REFERENCES = Object.freeze([Object.freeze({
    id: 'cmv_kdigo_tx', title: 'KDIGO CMV in Transplant 2022 (registro retirado)',
    reason: 'A identificação desta referência não pôde ser confirmada. O registro anterior foi preservado no histórico; o resumo foi retirado.'
  })]);
  const isRetiredReference = key => RETIRED_REFERENCES.some(item => item.id === key);
  // A ficha pode ser de uma resposta histórica. Não buscar a edição atual pela chave.
  function questionSource(key, card) {
    if (!card || isRetiredReference(key)) return null;
    if (typeof card.url === 'string' && /^https:\/\//i.test(card.url)) {
      try {
        const url = new URL(card.url);
        if (!url.username && !url.password) return { href: url.href, title: 'Abrir publicação' };
      } catch { /* Ficha sem endereço válido. */ }
    }
    return card.label ? {
      href: 'https://scholar.google.com/scholar?q=' + encodeURIComponent(card.label),
      title: 'Buscar no Google Acadêmico'
    } : null;
  }
  function historicalReferenceItems(options = {}) {
    const owned = new Set(options.unlockedRefs || []), favorites = new Set(options.favorites || []);
    return RETIRED_REFERENCES.filter(item => owned.has(item.id) || favorites.has(item.id)).map(item => ({
      key: item.id, _bibKey: item.id, kind: 'retired', kindLabel: 'Referência retirada', type: 'Histórico', tipo: 'HISTÓRICO',
      retired: true, historicalOwned: owned.has(item.id), unlocked: false, locked: true, discovered: false,
      title: item.title, label: item.title, _catalogueTitle: item.title, source: '', _catalogueSource: '', year: '', _catalogueYear: '',
      authors: '', autores: '', jornal: '', ano: '', rarity: '', raridade: '', badge: '', badgeColor: '', tipoColor: '#64748b',
      icon: '🔒', themes: [], summary: '', resumo: '', conclusion: '', conclusao: '', impact: '', impacto: '', curiosity: '', curiosidade: '', url: '',
      unlockHint: item.reason + (owned.has(item.id) ? ' Sua descoberta anterior continua registrada.' : ''),
      _lockType: 'retired', favorite: favorites.has(item.id)
    }));
  }
  function libraryAliases(key, articles) {
    const match = /^__art_(\d+)$/.exec(String(key));
    return match ? articleAliases(match[1], articles).map(i => '__art_' + i) : [key];
  }
  const canonicalLibraryKey = (key, articles) => libraryAliases(key, articles)[0] || key;
  const itemKey = item => item.key || item._bibKey;
  const unlocked = item => typeof item.unlocked === 'boolean' ? item.unlocked : !item.locked;
  const DAPA_CKD_TITLES = {
    displayTitle: 'DAPA-CKD — Dapagliflozina em pacientes com doença renal crônica',
    originalTitle: 'Dapagliflozin in Patients with Chronic Kidney Disease',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa2024816',
  };
  const EMPA_KIDNEY_TITLES = {
    displayTitle: 'EMPA-KIDNEY — Empagliflozina em pacientes com doença renal crônica',
    originalTitle: 'Empagliflozin in Patients with Chronic Kidney Disease',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa2204233',
  };
  const CREDENCE_TITLES = {
    displayTitle: 'CREDENCE — Canagliflozina e desfechos renais em pacientes com diabetes tipo 2 e nefropatia',
    originalTitle: 'Canagliflozin and Renal Outcomes in Type 2 Diabetes and Nephropathy',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa1811744',
  };
  const FLOW_TITLES = {
    displayTitle: 'FLOW — Semaglutida na doença renal crônica em pessoas com diabetes tipo 2',
    originalTitle: 'Effects of Semaglutide on Chronic Kidney Disease in Patients with Type 2 Diabetes',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa2403347',
  };
  const CANVAS_TITLES = {
    displayTitle: 'CANVAS — Canagliflozina e eventos cardiovasculares e renais no diabetes tipo 2',
    originalTitle: 'Canagliflozin and Cardiovascular and Renal Events in Type 2 Diabetes',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa1611925',
  };
  const BPROAD_TITLES = {
    displayTitle: 'BPROAD — Controle intensivo da pressão arterial no diabetes tipo 2',
    originalTitle: 'Intensive Blood-Pressure Control in Patients with Type 2 Diabetes',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa2412006',
  };
  const RAVE_TITLES = {
    displayTitle: 'RAVE — Rituximabe versus ciclofosfamida na vasculite associada a ANCA',
    originalTitle: 'Rituximab versus Cyclophosphamide for ANCA-Associated Vasculitis',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa0909905',
  };
  const RITUXVAS_TITLES = {
    displayTitle: 'RITUXVAS — Rituximabe versus ciclofosfamida na vasculite renal associada a ANCA',
    originalTitle: 'Rituximab versus Cyclophosphamide in ANCA-Associated Renal Vasculitis',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa0909169',
  };
  const CONVINCE_TITLES = {
    displayTitle: 'CONVINCE — Mortalidade com hemodiafiltração ou hemodiálise na falência renal',
    originalTitle: 'Effect of Hemodiafiltration or Hemodialysis on Mortality in Kidney Failure',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa2304820',
  };
  const FHN_DAILY_TITLES = {
    displayTitle: 'FHN Daily — Hemodiálise em centro seis versus três vezes por semana',
    originalTitle: 'In-Center Hemodialysis Six Times per Week versus Three Times per Week',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa1001593',
  };
  const TESTING_TITLES = {
    displayTitle: 'TESTING — Metilprednisolona oral na nefropatia por IgA',
    originalTitle: 'Effect of Oral Methylprednisolone on Decline in Kidney Function or Kidney Failure in Patients With IgA Nephropathy: The TESTING Randomized Clinical Trial',
    publicationUrl: 'https://jamanetwork.com/journals/jama/fullarticle/2792252',
  };
  const AURORA1_TITLES = {
    displayTitle: 'AURORA 1 — Voclosporina versus placebo na nefrite lúpica',
    originalTitle: 'Efficacy and safety of voclosporin versus placebo for lupus nephritis (AURORA 1): a double-blind, randomised, multicentre, placebo-controlled, phase 3 trial',
    publicationUrl: 'https://doi.org/10.1016/S0140-6736(21)00578-X',
  };
  const FIDELIO_DKD_TITLES = {
    displayTitle: 'FIDELIO-DKD — Finerenona e desfechos renais no diabetes tipo 2',
    originalTitle: 'Effect of Finerenone on Chronic Kidney Disease Outcomes in Type 2 Diabetes',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa2025845',
  };
  const FIGARO_DKD_TITLES = {
    displayTitle: 'FIGARO-DKD — Finerenona e eventos cardiovasculares em pessoas com doença renal e diabetes tipo 2',
    originalTitle: 'Cardiovascular Events with Finerenone in Kidney Disease and Type 2 Diabetes',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa2110956',
  };
  const KDIGO_CKD_2024_TITLES = {
    displayTitle: 'KDIGO 2024 — Avaliação e manejo da doença renal crônica',
    originalTitle: 'KDIGO 2024 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease',
    publicationUrl: 'https://kdigo.org/wp-content/uploads/2024/03/KDIGO-2024-CKD-Guideline.pdf',
  };
  const KDIGO_GN_2021_TITLES = {
    displayTitle: 'KDIGO 2021 — Manejo das doenças glomerulares',
    originalTitle: 'KDIGO 2021 Clinical Practice Guideline for the Management of Glomerular Diseases',
    publicationUrl: 'https://kdigo.org/wp-content/uploads/2021/10/KDIGO-2021-Guideline-for-the-Management-of-Glomerular-Diseases.pdf',
  };
  const AKIKI_TITLES = {
    displayTitle: 'AKIKI — Estratégias para iniciar terapia renal substitutiva na UTI',
    originalTitle: 'Initiation Strategies for Renal-Replacement Therapy in the Intensive Care Unit',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa1603017',
  };
  const ELAIN_TITLES = {
    displayTitle: 'ELAIN — Início precoce ou tardio da terapia renal substitutiva na lesão renal aguda',
    originalTitle: 'Effect of Early vs Delayed Initiation of Renal Replacement Therapy on Mortality in Critically Ill Patients With Acute Kidney Injury: The ELAIN Randomized Clinical Trial',
    publicationUrl: 'https://jamanetwork.com/journals/jama/fullarticle/2522434',
  };
  const STARRT_AKI_TITLES = {
    displayTitle: 'STARRT-AKI — Momento de iniciar terapia renal substitutiva na lesão renal aguda',
    originalTitle: 'Timing of Initiation of Renal-Replacement Therapy in Acute Kidney Injury',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa2000741',
  };
  const KDIGO_IGAN_IGAV_2025_TITLES = {
    displayTitle: 'KDIGO 2025 — Manejo da nefropatia e da vasculite por IgA',
    originalTitle: 'KDIGO 2025 Clinical Practice Guideline for the Management of Immunoglobulin A Nephropathy (IgAN) and Immunoglobulin A Vasculitis (IgAV)',
    publicationUrl: 'https://kdigo.org/wp-content/uploads/2024/08/KDIGO-2025-IgAN-IgAV-Guideline.pdf',
  };
  const KDIGO_AKI_2012_TITLES = {
    displayTitle: 'KDIGO 2012 — Diretriz sobre lesão renal aguda',
    originalTitle: 'KDIGO Clinical Practice Guideline for Acute Kidney Injury',
    publicationUrl: 'https://kdigo.org/wp-content/uploads/2016/10/KDIGO-2012-AKI-Guideline-English.pdf',
  };
  const PRESERVE_2018_TITLES = {
    displayTitle: 'PRESERVE — Desfechos após angiografia com bicarbonato de sódio e acetilcisteína',
    originalTitle: 'Outcomes after Angiography with Sodium Bicarbonate and Acetylcysteine',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa1710933',
  };
  const BECK_PLA2R_2009_TITLES = {
    displayTitle: 'PLA₂R como antígeno-alvo na nefropatia membranosa idiopática',
    originalTitle: 'M-Type Phospholipase A2 Receptor as Target Antigen in Idiopathic Membranous Nephropathy',
    publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa0810457',
  };
  // Display metadata is pinned to the selected content record, not to its
  // publication group or any other variant. The authored identity stays intact.
  const BIBLIOGRAPHIC_TITLES = new Map([
    ["kdigo_living_donor_2017",{"kind":"source","title":"KDIGO Living Kidney Donor Guideline 2017","year":2017,"url":"https://kdigo.org/wp-content/uploads/2017/07/2017-KDIGO-LD-GL.pdf","source":"Transplantation 2017;101(8 Suppl 1):S1-S109","displayTitle":"KDIGO 2017 — Avaliação e cuidado do doador renal vivo","originalTitle":"KDIGO Clinical Practice Guideline on the Evaluation and Care of Living Kidney Donors","publicationUrl":"https://kdigo.org/wp-content/uploads/2026/04/KDIGO-2017-Living-Kidney-Donors-Guideline.pdf"}],
    ['__art_27', {
      kind: 'scroll', title: 'SPRINT Trial e DRC', year: 2015, url: "https://pubmed.ncbi.nlm.nih.gov/26551272/",
      source: 'N Engl J Med 2015;373(22):2103-2116. DOI: 10.1056/NEJMoa1511939',
      displayTitle: 'Ensaio SPRINT — Controle intensivo versus padrão da pressão arterial',
      originalTitle: 'A Randomized Trial of Intensive versus Standard Blood-Pressure Control',
      publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa1511939',
    }],
    ['__art_10', {
      kind: 'scroll', title: 'KDIGO CKD Classification 2012', year: 2012, url: "https://kdigo.org/wp-content/uploads/2017/02/KDIGO_2012_CKD_GL.pdf",
      source: "Kidney Int Suppl. 2013, 3(1), 1–150. KDIGO 2012 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease.",
      displayTitle: 'KDIGO 2012 — Avaliação e manejo da doença renal crônica',
      originalTitle: 'KDIGO 2012 Clinical Practice Guideline for the Evaluation and Management of Chronic Kidney Disease',
      publicationUrl: 'https://kdigo.org/wp-content/uploads/2017/02/KDIGO_2012_CKD_GL.pdf',
    }],
    ['hypernatremia_yun_2023', {
      kind: 'source', title: 'Yun G, Baek SH, Kim S — Evaluation and Management of Hypernatremia in Adults (2023)',
      year: 2023, url: 'https://pubmed.ncbi.nlm.nih.gov/36578134/',
      source: 'Korean J Intern Med 2023;38(3):290-302',
      authors: 'Yun G, Baek SH, Kim S',
      displayTitle: 'Hipernatremia em adultos — Avaliação e manejo',
      originalTitle: 'Evaluation and management of hypernatremia in adults: clinical perspectives',
      publicationUrl: 'https://www.kjim.org/journal/view.php?number=170760',
    }],
    ['dapa', {
      kind: 'source', title: 'DAPA-CKD Trial', year: 2020, url: DAPA_CKD_TITLES.publicationUrl,
      source: 'New England Journal of Medicine', ...DAPA_CKD_TITLES,
    }],
    ['__art_14', {
      kind: 'scroll', title: 'DAPA-CKD', year: 2020, url: "https://pubmed.ncbi.nlm.nih.gov/32970396/",
      source: 'N Engl J Med 2020;383(15):1436-1446. DOI: 10.1056/NEJMoa2024816', ...DAPA_CKD_TITLES,
    }],
    ['__art_22', {
      kind: 'scroll', title: 'DAPA-CKD Trial', year: 2020, url: "https://pubmed.ncbi.nlm.nih.gov/32970396/",
      source: 'N Engl J Med 2020;383(15):1436-1446. DOI: 10.1056/NEJMoa2024816', ...DAPA_CKD_TITLES,
    }],
    ['empa_kidney', {
      kind: 'source', title: 'Herrington WG et al. — EMPA-KIDNEY (NEJM 2023)', year: 2023, url: EMPA_KIDNEY_TITLES.publicationUrl,
      source: 'N Engl J Med 2023;388(2):117-127', ...EMPA_KIDNEY_TITLES,
    }],
    ['__art_16', {
      kind: 'scroll', title: 'EMPA-KIDNEY', year: 2023, url: "https://pubmed.ncbi.nlm.nih.gov/36331190/",
      source: 'N Engl J Med 2023;388(2):117-127. DOI: 10.1056/NEJMoa2204233', ...EMPA_KIDNEY_TITLES,
    }],
    ['credence', {
      kind: 'source', title: 'CREDENCE Trial (Canagliflozina)', year: 2019, url: CREDENCE_TITLES.publicationUrl,
      source: 'New England Journal of Medicine', ...CREDENCE_TITLES,
    }],
    ['__art_21', {
      kind: 'scroll', title: 'CREDENCE Trial', year: 2019, url: "https://pubmed.ncbi.nlm.nih.gov/30990260/",
      source: 'N Engl J Med 2019;380(24):2295-2306. DOI: 10.1056/NEJMoa1811744', ...CREDENCE_TITLES,
    }],
    ['flow_study', {
      kind: 'source', title: 'FLOW Trial — Semaglutida (NEJM 2024)', year: 2024, url: FLOW_TITLES.publicationUrl,
      source: 'N Engl J Med 2024;391(2):109-121', ...FLOW_TITLES,
    }],
    ['__art_30', {
      kind: 'scroll', title: 'FLOW Trial', year: 2024, url: "https://pubmed.ncbi.nlm.nih.gov/38785209/",
      source: 'N Engl J Med 2024;391(2):109-121. DOI: 10.1056/NEJMoa2403347', ...FLOW_TITLES,
    }],
    ['canvas_program', {
      kind: 'source', title: 'Neal B et al. — CANVAS Program (NEJM 2017)', year: 2017, url: CANVAS_TITLES.publicationUrl,
      source: 'N Engl J Med 2017;377(7):644-657', ...CANVAS_TITLES,
    }],
    ['__art_12', {
      kind: 'scroll', title: 'CANVAS - Canagliflozina', year: 2017, url: "https://pubmed.ncbi.nlm.nih.gov/28605608/",
      source: 'N Engl J Med 2017;377(7):644-657. DOI: 10.1056/NEJMoa1611925', ...CANVAS_TITLES,
    }],
    ['bproad', {
      kind: 'source', title: 'BPROAD Trial', year: 2025, url: BPROAD_TITLES.publicationUrl,
      source: 'N Engl J Med 2025;392(12):1155-1167', ...BPROAD_TITLES,
    }],
    ['__art_31', {
      kind: 'scroll', title: 'BPROAD Trial', year: 2024, url: "https://pubmed.ncbi.nlm.nih.gov/39555827/",
      source: 'N Engl J Med. 2025;392:1155–1167. Publicação online: 16 nov 2024. DOI: 10.1056/NEJMoa2412006', ...BPROAD_TITLES,
    }],
    ['rave_study', {
      kind: 'source', title: 'Stone JH et al. — RAVE Trial (NEJM 2010)', year: 2010, url: RAVE_TITLES.publicationUrl,
      source: 'N Engl J Med 2010;363(3):221-232', ...RAVE_TITLES,
    }],
    ['__art_25', {
      kind: 'scroll', title: 'RAVE Trial', year: 2010, url: "https://pubmed.ncbi.nlm.nih.gov/20647199/",
      source: 'N Engl J Med 2010;363(3):221-232. DOI: 10.1056/NEJMoa0909905', ...RAVE_TITLES,
    }],
    ['rituxvas_study', {
      kind: 'source', title: 'Jones et al. — RITUXVAS (NEJM 2010)', year: 2010, url: 'https://doi.org/10.1056/NEJMoa0909169',
      source: 'N Engl J Med. 2010;363(3):211-220', ...RITUXVAS_TITLES,
    }],
    ['__art_39', {
      kind: 'scroll', title: 'RITUXVAS Trial', year: 2010, url: "https://pubmed.ncbi.nlm.nih.gov/20647198/",
      source: 'N Engl J Med 2010;363(3):211-220. DOI: 10.1056/NEJMoa0909169', ...RITUXVAS_TITLES,
    }],
    ['convince_study', {
      kind: 'source', title: 'Blankestijn PJ et al. — CONVINCE (NEJM 2023)', year: 2023, url: CONVINCE_TITLES.publicationUrl,
      source: 'N Engl J Med 2023;389(8):700-709', ...CONVINCE_TITLES,
    }],
    ['__art_29', {
      kind: 'scroll', title: 'CONVINCE Trial', year: 2023, url: "https://pubmed.ncbi.nlm.nih.gov/37326323/",
      source: 'N Engl J Med 2023;389(8):700-709', ...CONVINCE_TITLES,
    }],
    ['fhn_daily_2010', {
      kind: 'source', title: 'FHN Daily Trial — Hemodialysis Six versus Three Times Weekly (2010)', year: 2010, url: 'https://doi.org/10.1056/NEJMoa1001593',
      source: 'New England Journal of Medicine 2010;363(24):2287-2300', ...FHN_DAILY_TITLES,
    }],
    ['__art_173', {
      kind: 'scroll', title: 'Intensive Hemodialysis and Clinical Outcomes (FHN Trial)', year: 2010, url: "https://pubmed.ncbi.nlm.nih.gov/21091062/",
      source: 'N Engl J Med 2010;363(24):2287-2300', ...FHN_DAILY_TITLES,
    }],
    ['testing_study', {
      kind: 'source', title: 'Lv et al. — TESTING: metilprednisolona na nefropatia por IgA (2022)', year: 2022, url: TESTING_TITLES.publicationUrl,
      source: 'JAMA. 2022;327(19):1888–1898', ...TESTING_TITLES,
    }],
    ['__art_32', {
      kind: 'scroll', title: 'TESTING Trial', year: 2022, url: "https://pubmed.ncbi.nlm.nih.gov/35579642/",
      source: 'JAMA. 2022;327(19):1888–1898. DOI: 10.1001/jama.2022.5368', ...TESTING_TITLES,
    }],
    ['aurora_voclosporina', {
      kind: 'source', title: 'Rovin et al. — AURORA 1 (Lancet 2021)', year: 2021, url: 'https://pubmed.ncbi.nlm.nih.gov/33971155/',
      source: 'Lancet 2021;397(10289):2070-2080', ...AURORA1_TITLES,
    }],
    ['__art_49', {
      kind: 'scroll', title: 'Nefrite Lúpica e Voclosporina (AURORA)', year: 2021, url: "https://pubmed.ncbi.nlm.nih.gov/33971155/",
      source: 'Lancet 2021;397(10289):2070-2080. DOI: 10.1016/S0140-6736(21)00578-X', ...AURORA1_TITLES,
    }],
    ['fidelio_dkd', {
      kind: 'source', title: 'FIDELIO-DKD — Finerenona e desfechos renais', year: 2020, url: 'https://pubmed.ncbi.nlm.nih.gov/33264825/',
      source: 'N Engl J Med 2020;383(23):2219–2229', ...FIDELIO_DKD_TITLES,
    }],
    ['__art_15', {
      kind: 'scroll', title: 'FIDELIO-DKD - Finerenona', year: 2020, url: "https://pubmed.ncbi.nlm.nih.gov/33264825/",
      source: 'N Engl J Med 2020;383(23):2219-2229. DOI: 10.1056/NEJMoa2025845', ...FIDELIO_DKD_TITLES,
    }],
    ['__art_23', {
      kind: 'scroll', title: 'FIDELIO-DKD Trial', year: 2020, url: "https://pubmed.ncbi.nlm.nih.gov/33264825/",
      source: 'N Engl J Med 2020;383(23):2219-2229. DOI: 10.1056/NEJMoa2025845', ...FIDELIO_DKD_TITLES,
    }],
    ['figaro_dkd', {
      kind: 'source', title: 'FIGARO-DKD Trial (Finerenona)', year: 2021, url: FIGARO_DKD_TITLES.publicationUrl,
      source: 'N Engl J Med 2021;385(24):2252-2263', ...FIGARO_DKD_TITLES,
    }],
    ['__art_24', {
      kind: 'scroll', title: 'FIGARO-DKD Trial', year: 2021, url: "https://pubmed.ncbi.nlm.nih.gov/34449181/",
      source: 'N Engl J Med 2021;385(24):2252-2263. DOI: 10.1056/NEJMoa2110956', ...FIGARO_DKD_TITLES,
    }],
    ['kdigo_ckd_2024', {
      kind: 'source', title: 'KDIGO — Clinical Practice Guideline for CKD 2024', year: 2024, url: KDIGO_CKD_2024_TITLES.publicationUrl,
      source: 'Kidney Int. 2024;105(Suppl 4S):S117-S314', ...KDIGO_CKD_2024_TITLES,
    }],
    ['kdigo_ckd', {
      kind: 'source', title: 'KDIGO CKD 2024', year: 2024, url: 'https://kdigo.org/guidelines/ckd-evaluation-and-management/',
      source: 'Kidney International', ...KDIGO_CKD_2024_TITLES,
    }],
    ['__art_18', {
      kind: 'scroll', title: 'KDIGO 2024 CKD Update', year: 2024, url: "https://kdigo.org/wp-content/uploads/2024/03/KDIGO-2024-CKD-Guideline.pdf",
      source: 'Kidney Int 2024;105(4S):S117-S314', ...KDIGO_CKD_2024_TITLES,
    }],
    ['kdigo_gn', {
      kind: 'source', title: 'KDIGO Glomerular Diseases 2021', year: 2021, url: KDIGO_GN_2021_TITLES.publicationUrl,
      source: 'Kidney Int 2021;100(4S):S1-S276', ...KDIGO_GN_2021_TITLES,
    }],
    ['__art_51', {
      kind: 'scroll', title: 'KDIGO Glomerulonefrites 2021', year: 2021, url: "https://kdigo.org/wp-content/uploads/2021/10/KDIGO-2021-Guideline-for-the-Management-of-Glomerular-Diseases.pdf",
      source: 'Kidney Int 2021;100(4S):S1-S276', ...KDIGO_GN_2021_TITLES,
    }],
    ['__art_190', {
      kind: 'scroll', title: 'KDIGO Glomerular Diseases Guideline 2021', year: 2021, url: "https://kdigo.org/wp-content/uploads/2021/10/KDIGO-2021-Guideline-for-the-Management-of-Glomerular-Diseases.pdf",
      source: 'Kidney Int 2021;100(4S):S1-S276', ...KDIGO_GN_2021_TITLES,
    }],
    ['akiki_trial', {
      kind: 'source', title: 'Gaudry S et al. — AKIKI (NEJM 2016)', year: 2016, url: AKIKI_TITLES.publicationUrl,
      source: 'N Engl J Med 2016;375(2):122-133', ...AKIKI_TITLES,
    }],
    ['__art_57', {
      kind: 'scroll', title: 'TRS em LRA Grave — Estudo AKIKI', year: 2016, url: "https://pubmed.ncbi.nlm.nih.gov/27181456/",
      source: 'N Engl J Med 2016;375(2):122-133', ...AKIKI_TITLES,
    }],
    ['elain_trial', {
      kind: 'source', title: 'Zarbock A et al. — ELAIN (JAMA 2016)', year: 2016, url: ELAIN_TITLES.publicationUrl,
      source: 'JAMA 2016;315(20):2190-2199', ...ELAIN_TITLES,
    }],
    ['__art_185', {
      kind: 'scroll', title: 'Early versus Delayed Initiation of RRT in AKI (ELAIN)', year: 2016, url: "https://pubmed.ncbi.nlm.nih.gov/27209269/",
      source: 'JAMA 2016;315(20):2190-2199', ...ELAIN_TITLES,
    }],
    ['starrt_aki', {
      kind: 'source', title: "STARRT-AKI Investigators — Início da terapia renal substitutiva na LRA (NEJM 2020)", year: 2020, url: STARRT_AKI_TITLES.publicationUrl,
      source: 'N Engl J Med 2020;383(3):240-251', ...STARRT_AKI_TITLES,
    }],
    ['__art_58', {
      kind: 'scroll', title: 'TRS em LRA — Estudo STARRT-AKI', year: 2020, url: "https://pubmed.ncbi.nlm.nih.gov/32668114/",
      source: 'N Engl J Med 2020;383(3):240-251', ...STARRT_AKI_TITLES,
    }],
    ['kdigo_ckd_mbd_2017', {
      kind: 'source', title: 'KDIGO — Distúrbio mineral e ósseo da doença renal crônica (2017)', year: 2017,
      url: 'https://kdigo.org/guidelines/ckd-mbd/', source: 'Kidney Int Suppl 2017;7(1):1-59',
      displayTitle: 'KDIGO 2017 — Atualização sobre distúrbios minerais e ósseos na doença renal crônica',
      originalTitle: 'KDIGO 2017 Clinical Practice Guideline Update for the Diagnosis, Evaluation, Prevention, and Treatment of Chronic Kidney Disease–Mineral and Bone Disorder (CKD-MBD)',
      publicationUrl: 'https://kdigo.org/wp-content/uploads/2017/02/2017-KDIGO-CKD-MBD-GL-Update.pdf',
    }],
    ['kdigo_anemia_2026', {
      kind: 'source', title: 'KDIGO Anemia in CKD 2026', year: 2026,
      url: 'https://kdigo.org/guidelines/anemia-in-ckd/', source: 'Kidney International',
      displayTitle: 'KDIGO 2026 — Manejo da anemia na doença renal crônica',
      originalTitle: 'KDIGO 2026 Clinical Practice Guideline for the Management of Anemia in Chronic Kidney Disease (CKD)',
      publicationUrl: 'https://kdigo.org/wp-content/uploads/2026/04/KDIGO-2026-Anemia-in-CKD-Guideline.pdf',
    }],
    ['kdigo_igan_2025', {
      kind: 'source', title: 'KDIGO IgAN 2025 (Guideline Dedicada)', year: 2025,
      url: KDIGO_IGAN_IGAV_2025_TITLES.publicationUrl, source: 'Kidney International', ...KDIGO_IGAN_IGAV_2025_TITLES,
    }],
    ['kdigo_igan_igav_2025', {
      kind: 'source', title: 'KDIGO 2025 IgAN/IgAV Guideline', year: 2025,
      url: KDIGO_IGAN_IGAV_2025_TITLES.publicationUrl, source: 'Kidney International', ...KDIGO_IGAN_IGAV_2025_TITLES,
    }],
    ['kdigo_adpkd_2025', {
      kind: 'source', title: 'KDIGO ADPKD 2025 (Rim Policístico Autossômico Dominante)', year: 2025,
      url: 'https://kdigo.org/guidelines/adpkd/', source: 'Kidney International 2025;107(Suppl 2S):S1-S239',
      displayTitle: 'KDIGO 2025 — Avaliação, manejo e tratamento da doença renal policística autossômica dominante',
      originalTitle: 'KDIGO 2025 Clinical Practice Guideline for the Evaluation, Management, and Treatment of Autosomal Dominant Polycystic Kidney Disease (ADPKD)',
      publicationUrl: 'https://kdigo.org/wp-content/uploads/2026/04/KDIGO-2025-ADPKD-Guideline.pdf',
    }],
    ['kdigo_aki', {
      kind: 'source', title: 'KDIGO AKI 2012', year: 2012, url: KDIGO_AKI_2012_TITLES.publicationUrl,
      source: 'Kidney International Supplements', ...KDIGO_AKI_2012_TITLES,
    }],
    ['__art_20', {
      kind: 'scroll', title: 'KDIGO AKI 2012', year: 2012, url: "https://kdigo.org/wp-content/uploads/2016/10/KDIGO-2012-AKI-Guideline-English.pdf",
      source: 'Kidney Int Suppl 2012;2(1):1-138', ...KDIGO_AKI_2012_TITLES,
    }],
    ['preserve_study', {
      kind: 'source', title: 'PRESERVE Trial', year: 2018, url: PRESERVE_2018_TITLES.publicationUrl,
      source: 'New England Journal of Medicine', ...PRESERVE_2018_TITLES,
    }],
    ['__art_56', {
      kind: 'scroll', title: 'Contraste Iodado e LRA (PRESERVE)', year: 2018, url: "https://pubmed.ncbi.nlm.nih.gov/29130810/",
      source: 'N Engl J Med 2018;378(7):603-614', ...PRESERVE_2018_TITLES,
    }],
    ['membranous_pla2r', {
      kind: 'source', title: 'Beck LH et al. — Anti-PLA2R e Nefropatia Membranosa (NEJM 2009)', year: 2009,
      url: 'https://pubmed.ncbi.nlm.nih.gov/19571279/', source: 'New England Journal of Medicine', ...BECK_PLA2R_2009_TITLES,
    }],
    ['__art_34', {
      kind: 'scroll', title: 'Anticorpo Anti-PLA2R na NM', year: 2009, url: "https://pubmed.ncbi.nlm.nih.gov/19571279/",
      source: 'N Engl J Med 2009;361(1):11-21', ...BECK_PLA2R_2009_TITLES,
    }],
    ['kdigo_bp_ckd_2021', {
      kind: 'source', title: 'KDIGO Blood Pressure in CKD 2021', year: 2021,
      url: 'https://kdigo.org/guidelines/blood-pressure-in-ckd/', source: 'Kidney International. 2021;99(3 Suppl):S1-S87',
      displayTitle: 'KDIGO 2021 — Manejo da pressão arterial na doença renal crônica',
      originalTitle: 'KDIGO 2021 Clinical Practice Guideline for the Management of Blood Pressure in Chronic Kidney Disease',
      publicationUrl: 'https://kdigo.org/wp-content/uploads/2023/12/KDIGO-2021-BP-Guideline.pdf',
    }],
    ['kdigo_lipids_ckd_2013', {
      kind: 'source', title: 'KDIGO Lipids in CKD 2013', year: 2013,
      url: 'https://kdigo.org/guidelines/lipids-in-ckd/', source: 'KDIGO / Kidney International Supplements',
      displayTitle: 'KDIGO 2013 — Manejo dos lipídios na doença renal crônica',
      originalTitle: 'KDIGO Clinical Practice Guideline for Lipid Management in Chronic Kidney Disease',
      publicationUrl: 'https://kdigo.org/wp-content/uploads/2017/02/KDIGO-2013-Lipids-Guideline-English.pdf',
    }],
  ]);
  function titlePresentation(item) {
    const record = BIBLIOGRAPHIC_TITLES.get(itemKey(item));
    if (!record || item.retired || item.kind !== record.kind ||
        (item._catalogueTitle ?? item.title ?? item.label) !== record.title ||
        (item._catalogueSource ?? item.source ?? item.jornal) !== record.source ||
        String(item._catalogueYear ?? item.year ?? item.ano) !== String(record.year) ||
        (item._catalogueUrl ?? item.url ?? '') !== record.url) return {};
    return {
      displayTitle: record.displayTitle, originalTitle: record.originalTitle, publicationUrl: record.publicationUrl,
      ...(record.authors ? { bibliographicAuthors: record.authors } : {}),
    };
  }
  function favoriteFor(key, favorites, articles) {
    const set = favorites instanceof Set ? favorites : new Set(Array.isArray(favorites) ? favorites : []);
    return libraryAliases(key, articles).some(alias => set.has(alias));
  }
  function toggleFavorite(key, favorites, articles) {
    const next = new Set(favorites instanceof Set ? favorites : Array.isArray(favorites) ? favorites : []);
    const aliases = libraryAliases(key, articles), wasFavorite = aliases.some(alias => next.has(alias));
    if (isRetiredReference(key) && !wasFavorite) return next;
    if (wasFavorite) aliases.forEach(alias => next.delete(alias));
    else next.add(canonicalLibraryKey(key, articles));
    return next;
  }
  function collapseLibraryItems(items, options) {
    const articles = options?.articles, favorites = options?.favorites;
    const grouped = new Map();
    for (const item of items || []) {
      if (isRetiredReference(itemKey(item)) && !item.retired) continue;
      const key = canonicalLibraryKey(itemKey(item), articles);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(item);
    }
    return [...grouped].map(([key, aliases]) => {
      // With old storage only the second alias may be open. Its exact medical
      // payload is the same; retain its already available display metadata.
      const original = aliases.find(unlocked) || aliases.find(item => itemKey(item) === key) || aliases[0];
      const result = { ...original, ...titlePresentation(original), key, _bibKey: key, aliases: libraryAliases(key, articles),
        unlocked: aliases.some(unlocked), locked: !aliases.some(unlocked),
        discovered: aliases.some(item => typeof item.discovered === 'boolean' ? item.discovered : unlocked(item)),
        aliasTitles: [...new Set(aliases.map(item => item._catalogueTitle || item.title || item.label).filter(Boolean))] };
      // A historical favorite is a bookmark, not permission to read its body.
      result.favorite = favorites !== undefined ? favoriteFor(key, favorites, articles) : aliases.some(item => item.favorite);
      if (isRetiredReference(key)) return historicalReferenceItems({ unlockedRefs: original.historicalOwned ? [key] : [],
        favorites: result.favorite ? [key] : [] })[0] || null;
      return result;
    }).filter(Boolean);
  }
  function workKey(item) {
    const key = itemKey(item);
    const title = item._catalogueTitle || item.title || item.label || '';
    const source = item._catalogueSource || item.source || item.jornal || '';
    const year = item._catalogueYear ?? item.year ?? item.ano ?? '';
    const url = item._catalogueUrl ?? item.url ?? '';
    for (const work of WORKS) {
      const member = work.members.find(member => member.key === key || (item.aliases || []).includes(member.key));
      // Fail closed when a future edit changes the declared publication identity.
      if (!member) continue;
      const expectedUrl = member.url ?? BIBLIOGRAPHIC_TITLES.get(member.key)?.url;
      if (expectedUrl !== undefined && url !== expectedUrl) continue;
      if (member.title === title && member.source === source && String(member.year) === String(year)) return 'work:' + work.id;
      if ((item.aliasTitles || []).includes(member.title) && member.source === source && String(member.year) === String(year)) return 'work:' + work.id;
    }
    return 'content:' + key;
  }
  function groupLibraryItems(items) {
    const groups = new Map();
    for (const item of items || []) {
      const key = workKey(item);
      if (!groups.has(key)) groups.set(key, { key, variants: [] });
      groups.get(key).variants.push(item);
    }
    return [...groups.values()];
  }
  WORKS.forEach(work => { work.members.forEach(Object.freeze); Object.freeze(work.members); Object.freeze(work); });
  Object.freeze(WORKS);
  const RELATED_SOURCES = {
    __art_35: {"url":"https://pubmed.ncbi.nlm.nih.gov/33596356/","links":[{"url":"https://pubmed.ncbi.nlm.nih.gov/42377355/","label":"Retratação"},{"url":"https://www.fda.gov/drugs/postmarket-drug-safety-information-patients-and-providers/cder-proposes-withdraw-approval-tavneos-avacopan-used-treat-severe-active-anti-neutrophil","label":"Comunicado da FDA"}]},
    __art_36: {"url":"https://pubmed.ncbi.nlm.nih.gov/37921461/","links":[{"url":"https://pubmed.ncbi.nlm.nih.gov/37015244/","label":"PROTECT · análise interina"},{"url":"https://pubmed.ncbi.nlm.nih.gov/37931634/","label":"PROTECT · 2 anos"}]},
    __art_63: {"url":"https://pubmed.ncbi.nlm.nih.gov/17108342/","links":[{"url":"https://pubmed.ncbi.nlm.nih.gov/17108343/","label":"CHOIR"}]},
    __art_64: {"url":"https://pubmed.ncbi.nlm.nih.gov/34739194/","links":[{"url":"https://pubmed.ncbi.nlm.nih.gov/34739196/","label":"ASCEND-ND"}]},
    gitelman_kdigo_2017: {"url":"https://discovery.ucl.ac.uk/id/eprint/1534450/","links":[{"url":"https://pubmed.ncbi.nlm.nih.gov/28003083/","label":"PubMed"}]},
    kdigo_anca_2024: {"url":"https://kdigo.org/wp-content/uploads/2024/05/KDIGO-2024-ANCA-Vasculitis-Guideline-Update.pdf","links":[{"url":"https://kdigo.org/guidelines/antineutrophilic-cytoplasmic-antibody-anca-associated-vasculitis-aav/","label":"Atualização KDIGO"}]},
    __art_352: {"url":"https://kdigo.org/wp-content/uploads/2024/05/KDIGO-2024-ANCA-Vasculitis-Guideline-Update.pdf","links":[{"url":"https://kdigo.org/guidelines/antineutrophilic-cytoplasmic-antibody-anca-associated-vasculitis-aav/","label":"Atualização KDIGO"}]},
    advocate_study: {"url":"https://doi.org/10.1056/NEJMoa2023386","links":[{"url":"https://pubmed.ncbi.nlm.nih.gov/42377355/","label":"Retratação"},{"url":"https://www.fda.gov/drugs/postmarket-drug-safety-information-patients-and-providers/cder-proposes-withdraw-approval-tavneos-avacopan-used-treat-severe-active-anti-neutrophil","label":"Comunicado da FDA"}]},
    __art_461: {"url":"https://pubmed.ncbi.nlm.nih.gov/42530910/","links":[{"url":"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=ef9e9c8c-5460-4193-952a-0c249dd071bd","label":"Bula · dapagliflozina"}]},
  };
  function relatedSources(item) {
    const source = RELATED_SOURCES[itemKey(item)];
    return item.unlocked && source && source.url === (item._catalogueUrl ?? item.url) ? source.links : [];
  }
  // Uma obra é a unidade da biblioteca. Os IDs de progresso continuam
  // distintos, inclusive para baús, registros antigos e prévias de administrador.
  function publicationItems(contents) {
    const fields = [['resumo', 'summary'], ['conclusao', 'conclusion'], ['curiosidade', 'curiosity'], ['impacto', 'impact']];
    return groupLibraryItems(contents).map(({ key, variants }) => {
      const available = variants.filter(item => item.unlocked && !item.retired);
      const primary = available[0] || variants[0];
      const item = { ...primary, workKey: key };
      if (variants.length === 1) return item;

      item.favoriteKeys = [...new Set(variants.flatMap(v => v.aliases || [itemKey(v)]))];
      item.favorite = variants.some(v => v.favorite);
      item.discovered = variants.some(v => v.discovered);
      item.themes = [...new Set(variants.flatMap(v => v.themes || []))];
      if (variants.some(v => v.questionAccess)) item.questionAccess = true;
      // Indexar os títulos e os identificadores bibliográficos de todas as
      // edições, sem expor texto bloqueado nem criar aliases de desbloqueio.
      item.publicationSearch = variants.flatMap(v => [
        ...(v.aliasTitles || []), v.displayTitle, v.originalTitle, v._catalogueTitle,
        v.title, v.source, v.year, v.type, v.authors,
        String(v._catalogueUrl || v.url || '').match(/10\.\d{4,9}\/[^\s?#"'<>]+/)?.[0],
        ...(v.unlocked ? [v.impact, v.impacto, v.autores] : []),
      ]).filter(Boolean);
      const rewards = (available.length ? available : variants).filter(v => v.kind === 'scroll');
      item.rarities = [...new Set(rewards.map(v => v.rarity || v.raridade).filter(Boolean))];
      if (rewards.length) {
        item.rarity = item.raridade = item.rarities[0];
        if (!available.length && item._lockType) item._lockType = 'article';
      }
      if (!available.length) return item;

      item.bibliographicAuthors ||= available.map(v => v.authors || v.autores || v.bibliographicAuthors).find(Boolean);
      item.publicationUrl ||= primary.url || available.map(v => v.publicationUrl || v.url).find(Boolean);
      const links = available.flatMap(relatedSources);
      item.publicationLinks = [...new Map(links.map(link => [link.url, link])).values()];
      // Só os conteúdos já acessíveis entram no leitor. Preservar cada
      // parágrafo como publicado, sem repetir passagens idênticas.
      const seen = new Set(fields.map(([pt, en]) => normalizeParagraph(primary[pt] || primary[en])));
      item.notes = [];
      for (const v of available.slice(1)) {
        for (const [pt, en] of fields) {
          const text = v[pt] || v[en], normalized = normalizeParagraph(text);
          if (!normalized || seen.has(normalized)) continue;
          seen.add(normalized);
          if (!(item[pt] || item[en])) item[pt in item ? pt : en] = text;
          else item.notes.push(text);
        }
      }
      return item;
    });
  }
  // A edição é uma unidade bibliográfica e de acesso. Só a lista de leitura
  // agrupa capítulos cuja sucessão foi verificada, nunca pelo título abreviado.
  function readingList(contents) {
    const works = publicationItems(contents);
    const current = works.find(v => v.workKey === 'work:res03_ada_older_adults_2027');
    const prior = works.find(v => v.workKey === 'work:res1005_ada_idosos_2026');
    if (!current || !prior) return works;
    const [primary, other] = !current.unlocked && prior.unlocked ? [prior, current] : [current, prior];
    const entry = {
      ...primary,
      favorite: primary.favorite || other.favorite,
      favoriteKeys: [...new Set([primary, other].flatMap(v => v.favoriteKeys || v.aliases || [itemKey(v)]))],
      discovered: primary.discovered || other.discovered,
      themes: [...new Set([...(primary.themes || []), ...(other.themes || [])])],
      publicationSearch: [...(primary.publicationSearch || []), ...(other.publicationSearch || []),
        ...(other.aliasTitles || []), other.displayTitle, other._catalogueYear, other.year].filter(Boolean),
    };
    if (primary === prior) entry.editionNotice = 'Edição anterior · 2027 ainda bloqueada';
    else if (prior.unlocked) {
      entry.previousEdition = {
        title: prior.originalTitle || prior._catalogueTitle || prior.title || prior.label,
        url: prior.publicationUrl || prior.url,
        paragraphs: [...new Set([prior.summary || prior.resumo, prior.conclusion || prior.conclusao,
          prior.impact || prior.impacto, prior.curiosity || prior.curiosidade, ...(prior.notes || [])].filter(Boolean))],
      };
      entry.editionNotice = 'Edição de 2026 disponível no resumo';
    }
    return works.filter(v => v !== other).map(v => v === primary ? entry : v);
  }

  function normalizeParagraph(text) {
    return String(text || '').normalize('NFC').trim().replace(/\s+/g, ' ');
  }

  // Só um clique em "remover" apaga os favoritos antigos desta obra.
  // Ler, pesquisar ou obter outra recompensa não reescreve o histórico.
  function togglePublicationFavorite(item, favorites, articles) {
    const next = new Set(favorites);
    const keys = item.favoriteKeys || libraryAliases(itemKey(item), articles);
    if (keys.some(key => next.has(key))) keys.forEach(key => next.delete(key));
    else if (item.unlocked && !item.retired) next.add(canonicalLibraryKey(itemKey(item), articles));
    else return null;
    return next;
  }

  const api = Object.freeze({ questionSource, relatedSources, researchArticleCount, articleCanonicalIndex, articleAliases, articleUnlocked, availableArticleIndices,
    articleCount, unlockedArticleCount, libraryAliases, canonicalLibraryKey, favoriteFor, toggleFavorite,
    collapseLibraryItems, workKey, groupLibraryItems, publicationItems, readingList, togglePublicationFavorite, works: WORKS, isRetiredReference, historicalReferenceItems, retiredReferences: RETIRED_REFERENCES });
  root.NQLibraryCatalog = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
