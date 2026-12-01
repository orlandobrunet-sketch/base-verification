// NefroQuest — publication identity and stable scroll aliases.
// Presentation only: differing medical payloads keep their own key and access.
// The two aliases were checked across all 8 non-title fields; no array is edited.
(function (root) {
  'use strict';
  const WORKS = [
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
        "title": "Wald R et al. — STARRT-AKI (NEJM 2020)",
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
        "title": "MDRD — Restrição proteica e controle da pressão (1994)",
        "source": "N Engl J Med. 1994;330(13):877–884. DOI: 10.1056/NEJM199403313301301",
        "year": 1994
      },
      {
        "key": "__art_132",
        "title": "MDRD — Restrição proteica e controle da pressão (1994)",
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
        "url": ""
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
        "url": ""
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
        "url": ""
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
  const unlockedArticleCount = (articles, values) => articleCount(articles) - availableArticleIndices(articles, values).length;
  // Retirement metadata only: never retain the invalid clinical body here or
  // alias this identity to a different, newly reviewed publication.
  const RETIRED_REFERENCES = Object.freeze([Object.freeze({
    id: 'cmv_kdigo_tx', title: 'KDIGO CMV in Transplant 2022 (registro retirado)',
    reason: 'A identificação desta referência não pôde ser confirmada. O registro anterior foi preservado no histórico; o resumo foi retirado.'
  })]);
  const isRetiredReference = key => RETIRED_REFERENCES.some(item => item.id === key);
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
    ['__art_27', {
      kind: 'scroll', title: 'SPRINT Trial e DRC', year: 2015, url: '',
      source: 'N Engl J Med 2015;373(22):2103-2116. DOI: 10.1056/NEJMoa1511939',
      displayTitle: 'Ensaio SPRINT — Controle intensivo versus padrão da pressão arterial',
      originalTitle: 'A Randomized Trial of Intensive versus Standard Blood-Pressure Control',
      publicationUrl: 'https://www.nejm.org/doi/full/10.1056/NEJMoa1511939',
    }],
    ['__art_10', {
      kind: 'scroll', title: 'KDIGO CKD Classification 2012', year: 2012, url: '',
      source: 'Kidney Int Suppl 2013;3(1):1-150',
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
      kind: 'scroll', title: 'DAPA-CKD', year: 2020, url: '',
      source: 'N Engl J Med 2020;383(15):1436-1446. DOI: 10.1056/NEJMoa2024816', ...DAPA_CKD_TITLES,
    }],
    ['__art_22', {
      kind: 'scroll', title: 'DAPA-CKD Trial', year: 2020, url: '',
      source: 'N Engl J Med 2020;383(15):1436-1446. DOI: 10.1056/NEJMoa2024816', ...DAPA_CKD_TITLES,
    }],
    ['empa_kidney', {
      kind: 'source', title: 'Herrington WG et al. — EMPA-KIDNEY (NEJM 2023)', year: 2023, url: EMPA_KIDNEY_TITLES.publicationUrl,
      source: 'N Engl J Med 2023;388(2):117-127', ...EMPA_KIDNEY_TITLES,
    }],
    ['__art_16', {
      kind: 'scroll', title: 'EMPA-KIDNEY', year: 2023, url: '',
      source: 'N Engl J Med 2023;388(2):117-127. DOI: 10.1056/NEJMoa2204233', ...EMPA_KIDNEY_TITLES,
    }],
    ['credence', {
      kind: 'source', title: 'CREDENCE Trial (Canagliflozina)', year: 2019, url: CREDENCE_TITLES.publicationUrl,
      source: 'New England Journal of Medicine', ...CREDENCE_TITLES,
    }],
    ['__art_21', {
      kind: 'scroll', title: 'CREDENCE Trial', year: 2019, url: '',
      source: 'N Engl J Med 2019;380(24):2295-2306. DOI: 10.1056/NEJMoa1811744', ...CREDENCE_TITLES,
    }],
    ['flow_study', {
      kind: 'source', title: 'FLOW Trial — Semaglutida (NEJM 2024)', year: 2024, url: FLOW_TITLES.publicationUrl,
      source: 'N Engl J Med 2024;391(2):109-121', ...FLOW_TITLES,
    }],
    ['__art_30', {
      kind: 'scroll', title: 'FLOW Trial', year: 2024, url: '',
      source: 'N Engl J Med 2024;391(2):109-121. DOI: 10.1056/NEJMoa2403347', ...FLOW_TITLES,
    }],
    ['canvas_program', {
      kind: 'source', title: 'Neal B et al. — CANVAS Program (NEJM 2017)', year: 2017, url: CANVAS_TITLES.publicationUrl,
      source: 'N Engl J Med 2017;377(7):644-657', ...CANVAS_TITLES,
    }],
    ['__art_12', {
      kind: 'scroll', title: 'CANVAS - Canagliflozina', year: 2017, url: '',
      source: 'N Engl J Med 2017;377(7):644-657. DOI: 10.1056/NEJMoa1611925', ...CANVAS_TITLES,
    }],
    ['bproad', {
      kind: 'source', title: 'BPROAD Trial', year: 2025, url: BPROAD_TITLES.publicationUrl,
      source: 'N Engl J Med 2025;392(12):1155-1167', ...BPROAD_TITLES,
    }],
    ['__art_31', {
      kind: 'scroll', title: 'BPROAD Trial', year: 2024, url: '',
      source: 'N Engl J Med. 2025;392:1155–1167. Publicação online: 16 nov 2024. DOI: 10.1056/NEJMoa2412006', ...BPROAD_TITLES,
    }],
    ['rave_study', {
      kind: 'source', title: 'Stone JH et al. — RAVE Trial (NEJM 2010)', year: 2010, url: RAVE_TITLES.publicationUrl,
      source: 'N Engl J Med 2010;363(3):221-232', ...RAVE_TITLES,
    }],
    ['__art_25', {
      kind: 'scroll', title: 'RAVE Trial', year: 2010, url: '',
      source: 'N Engl J Med 2010;363(3):221-232. DOI: 10.1056/NEJMoa0909905', ...RAVE_TITLES,
    }],
    ['rituxvas_study', {
      kind: 'source', title: 'Jones et al. — RITUXVAS (NEJM 2010)', year: 2010, url: 'https://doi.org/10.1056/NEJMoa0909169',
      source: 'N Engl J Med. 2010;363(3):211-220', ...RITUXVAS_TITLES,
    }],
    ['__art_39', {
      kind: 'scroll', title: 'RITUXVAS Trial', year: 2010, url: '',
      source: 'N Engl J Med 2010;363(3):211-220. DOI: 10.1056/NEJMoa0909169', ...RITUXVAS_TITLES,
    }],
    ['convince_study', {
      kind: 'source', title: 'Blankestijn PJ et al. — CONVINCE (NEJM 2023)', year: 2023, url: CONVINCE_TITLES.publicationUrl,
      source: 'N Engl J Med 2023;389(8):700-709', ...CONVINCE_TITLES,
    }],
    ['__art_29', {
      kind: 'scroll', title: 'CONVINCE Trial', year: 2023, url: '',
      source: 'N Engl J Med 2023;389(8):700-709', ...CONVINCE_TITLES,
    }],
    ['fhn_daily_2010', {
      kind: 'source', title: 'FHN Daily Trial — Hemodialysis Six versus Three Times Weekly (2010)', year: 2010, url: 'https://doi.org/10.1056/NEJMoa1001593',
      source: 'New England Journal of Medicine 2010;363(24):2287-2300', ...FHN_DAILY_TITLES,
    }],
    ['__art_173', {
      kind: 'scroll', title: 'Intensive Hemodialysis and Clinical Outcomes (FHN Trial)', year: 2010, url: '',
      source: 'N Engl J Med 2010;363(24):2287-2300', ...FHN_DAILY_TITLES,
    }],
    ['testing_study', {
      kind: 'source', title: 'Lv et al. — TESTING: metilprednisolona na nefropatia por IgA (2022)', year: 2022, url: TESTING_TITLES.publicationUrl,
      source: 'JAMA. 2022;327(19):1888–1898', ...TESTING_TITLES,
    }],
    ['__art_32', {
      kind: 'scroll', title: 'TESTING Trial', year: 2022, url: '',
      source: 'JAMA. 2022;327(19):1888–1898. DOI: 10.1001/jama.2022.5368', ...TESTING_TITLES,
    }],
    ['aurora_voclosporina', {
      kind: 'source', title: 'Rovin et al. — AURORA 1 (Lancet 2021)', year: 2021, url: 'https://pubmed.ncbi.nlm.nih.gov/33971155/',
      source: 'Lancet 2021;397(10289):2070-2080', ...AURORA1_TITLES,
    }],
    ['__art_49', {
      kind: 'scroll', title: 'Nefrite Lúpica e Voclosporina (AURORA)', year: 2021, url: '',
      source: 'Lancet 2021;397(10289):2070-2080. DOI: 10.1016/S0140-6736(21)00578-X', ...AURORA1_TITLES,
    }],
    ['fidelio_dkd', {
      kind: 'source', title: 'FIDELIO-DKD — Finerenona e desfechos renais', year: 2020, url: 'https://pubmed.ncbi.nlm.nih.gov/33264825/',
      source: 'N Engl J Med 2020;383(23):2219–2229', ...FIDELIO_DKD_TITLES,
    }],
    ['__art_15', {
      kind: 'scroll', title: 'FIDELIO-DKD - Finerenona', year: 2020, url: '',
      source: 'N Engl J Med 2020;383(23):2219-2229. DOI: 10.1056/NEJMoa2025845', ...FIDELIO_DKD_TITLES,
    }],
    ['__art_23', {
      kind: 'scroll', title: 'FIDELIO-DKD Trial', year: 2020, url: '',
      source: 'N Engl J Med 2020;383(23):2219-2229. DOI: 10.1056/NEJMoa2025845', ...FIDELIO_DKD_TITLES,
    }],
    ['figaro_dkd', {
      kind: 'source', title: 'FIGARO-DKD Trial (Finerenona)', year: 2021, url: FIGARO_DKD_TITLES.publicationUrl,
      source: 'N Engl J Med 2021;385(24):2252-2263', ...FIGARO_DKD_TITLES,
    }],
    ['__art_24', {
      kind: 'scroll', title: 'FIGARO-DKD Trial', year: 2021, url: '',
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
      kind: 'scroll', title: 'KDIGO 2024 CKD Update', year: 2024, url: '',
      source: 'Kidney Int 2024;105(4S):S117-S314', ...KDIGO_CKD_2024_TITLES,
    }],
    ['kdigo_gn', {
      kind: 'source', title: 'KDIGO Glomerular Diseases 2021', year: 2021, url: KDIGO_GN_2021_TITLES.publicationUrl,
      source: 'Kidney Int 2021;100(4S):S1-S276', ...KDIGO_GN_2021_TITLES,
    }],
    ['__art_51', {
      kind: 'scroll', title: 'KDIGO Glomerulonefrites 2021', year: 2021, url: '',
      source: 'Kidney Int 2021;100(4S):S1-S276', ...KDIGO_GN_2021_TITLES,
    }],
    ['__art_190', {
      kind: 'scroll', title: 'KDIGO Glomerular Diseases Guideline 2021', year: 2021, url: '',
      source: 'Kidney Int 2021;100(4S):S1-S276', ...KDIGO_GN_2021_TITLES,
    }],
    ['akiki_trial', {
      kind: 'source', title: 'Gaudry S et al. — AKIKI (NEJM 2016)', year: 2016, url: AKIKI_TITLES.publicationUrl,
      source: 'N Engl J Med 2016;375(2):122-133', ...AKIKI_TITLES,
    }],
    ['__art_57', {
      kind: 'scroll', title: 'TRS em LRA Grave — Estudo AKIKI', year: 2016, url: '',
      source: 'N Engl J Med 2016;375(2):122-133', ...AKIKI_TITLES,
    }],
    ['elain_trial', {
      kind: 'source', title: 'Zarbock A et al. — ELAIN (JAMA 2016)', year: 2016, url: ELAIN_TITLES.publicationUrl,
      source: 'JAMA 2016;315(20):2190-2199', ...ELAIN_TITLES,
    }],
    ['__art_185', {
      kind: 'scroll', title: 'Early versus Delayed Initiation of RRT in AKI (ELAIN)', year: 2016, url: '',
      source: 'JAMA 2016;315(20):2190-2199', ...ELAIN_TITLES,
    }],
    ['starrt_aki', {
      kind: 'source', title: 'Wald R et al. — STARRT-AKI (NEJM 2020)', year: 2020, url: STARRT_AKI_TITLES.publicationUrl,
      source: 'N Engl J Med 2020;383(3):240-251', ...STARRT_AKI_TITLES,
    }],
    ['__art_58', {
      kind: 'scroll', title: 'TRS em LRA — Estudo STARRT-AKI', year: 2020, url: '',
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
      kind: 'scroll', title: 'KDIGO AKI 2012', year: 2012, url: '',
      source: 'Kidney Int Suppl 2012;2(1):1-138', ...KDIGO_AKI_2012_TITLES,
    }],
    ['preserve_study', {
      kind: 'source', title: 'PRESERVE Trial', year: 2018, url: PRESERVE_2018_TITLES.publicationUrl,
      source: 'New England Journal of Medicine', ...PRESERVE_2018_TITLES,
    }],
    ['__art_56', {
      kind: 'scroll', title: 'Contraste Iodado e LRA (PRESERVE)', year: 2018, url: '',
      source: 'N Engl J Med 2018;378(7):603-614', ...PRESERVE_2018_TITLES,
    }],
    ['membranous_pla2r', {
      kind: 'source', title: 'Beck LH et al. — Anti-PLA2R e Nefropatia Membranosa (NEJM 2009)', year: 2009,
      url: 'https://pubmed.ncbi.nlm.nih.gov/19571279/', source: 'New England Journal of Medicine', ...BECK_PLA2R_2009_TITLES,
    }],
    ['__art_34', {
      kind: 'scroll', title: 'Anticorpo Anti-PLA2R na NM', year: 2009, url: '',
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
      if (member?.url !== undefined && url !== member.url) continue;
      if (member && member.title === title && member.source === source && String(member.year) === String(year)) return 'work:' + work.id;
      if (member && (item.aliasTitles || []).includes(member.title) && member.source === source && String(member.year) === String(year)) return 'work:' + work.id;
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
  const api = Object.freeze({ articleCanonicalIndex, articleAliases, articleUnlocked, availableArticleIndices,
    articleCount, unlockedArticleCount, libraryAliases, canonicalLibraryKey, favoriteFor, toggleFavorite,
    collapseLibraryItems, workKey, groupLibraryItems, works: WORKS, isRetiredReference, historicalReferenceItems, retiredReferences: RETIRED_REFERENCES });
  root.NQLibraryCatalog = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
