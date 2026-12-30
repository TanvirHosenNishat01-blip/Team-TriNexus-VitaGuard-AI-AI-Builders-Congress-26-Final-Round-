# Bangladesh Research Transparency, Dataset Audit & Future Model Improvement Roadmap

- **Project:** CareNexa AI (Upgraded from TriNexus | VitaGuard AI)
- **Competition Context:** Dr. M I Patwari National Fest 2027 — Project Showcasing (Daffodil International University)
- **Policy Followed:** **Option 1 — Locked Production Preservation** (Zero retraining, zero overwriting, zero recalibration, and zero replacement of any production model or protected artifact)
- **Governance Status:** `NOT SUBMITTED — NOT APPROVED — NO RECRUITMENT AUTHORIZED`

> [!IMPORTANT]
> **Scientific & Regulatory Disclosure:** CareNexa AI is an academic research and competition demonstration platform. It is **not clinically validated**, has **no BMRC or DGHS approval**, has **no hospital partnerships**, and has **no authorization to recruit patients**. Earlier written feedback from an MBBS-qualified doctor on the VitaGuard AI website was a qualitative UX and clinical safety review only — it is **not** clinical validation or medical endorsement.

---

## 1. Verified Production DiaBD Baseline (Unchanged Under Option 1)

All production screening behavior, TreeSHAP explanations, and locked ML artifacts remain **100% byte-identical** to the verified baseline ([`ML_Research/Competition_Readiness/ML_ARTIFACT_BASELINE.json`](../ML_Research/Competition_Readiness/ML_ARTIFACT_BASELINE.json) and [`docs/governance/MODEL_REGISTRY.json`](governance/MODEL_REGISTRY.json)).

### 1.1 Locked Production DiaBD Specification & Metrics

Source files directly verified on disk:
- Model artifact: `backend/app/ml_models/bd_diabetes.joblib` (`235,255` bytes, SHA-256 `d9a921af71c27bafa9bace696b9c590c28dbad82e8ce2935ccdc64eb0c1f38d7`)
- Locked evaluation record: [`ML_Model/evaluation/bd_diabetes_metrics.json`](../ML_Model/evaluation/bd_diabetes_metrics.json)
- Raw dataset: `ML_Research/Phase06B/Data/diabd_raw.csv` (Mendeley Data DOI `10.17632/m8cgwxs9s6`, `5,288` raw rows -> `5,119` clean rows; `324` positives = `6.33%` prevalence; `4,095` train / `1,024` locked test rows)

| Metric / Property | Verified Locked-Test Value (`n = 1,024`) | Honest Scientific Interpretation |
| --- | --- | --- |
| **Algorithm & Cutoff** | `XGBClassifier`, cutoff **`0.51`** (`51%`) | Uncalibrated high-sensitivity screening index (`0–100`), **not** a calibrated probability or diagnosis. |
| **Inputs (`8` features)** | `age`, `sex`, `bmi`, `systolic_bp`, `diastolic_bp`, `family_diabetes`, plus derived `pulse_pressure` and `high_bp` | Non-laboratory inputs feasible in primary care; **lacks waist circumference** and **lacks lab FPG/HbA1c verification**. |
| **Explainability** | Local **TreeSHAP** (`shap.TreeExplainer`) | Shows exact per-person feature directions for each screening check. |
| **Precision (PPV)** | **`11.59%`** (`38 / 328`) | Roughly **88.4%** of elevated alerts on the locked test are false positives due to low community prevalence (`6.35%` in test). |
| **Recall (Sensitivity)** | **`58.46%`** (`38 / 65`) | Detects just over half of positive cases at cutoff `0.51`, while missing **`41.54%`**. |
| **False Positives (FP)** | **`290`** (of `959` negatives) | High follow-up screening burden if used without clear non-diagnostic framing. |
| **False Negatives (FN)** | **`27`** (of `65` positives) | Missed cases can create dangerous false reassurance if users treat a low index as medical clearance. |
| **True Positives / True Negatives** | **`38` TP** / **`669` TN** | Specificity is `69.76%` (`669 / 959`); NPV is `96.12%` (`669 / 696`). |
| **Accuracy vs. Majority Baseline** | **`69.04%`** vs **`93.65%`** ("always predict No") | Classic **Accuracy Paradox** under class imbalance; raw accuracy is misleading on rare outcomes. |
| **ROC-AUC / PR-AUC** | **`0.7038`** / **`0.1658`** | Modest ranking separation; PR-AUC reflects realistic difficulty of 6-input non-lab community triage. |

### 1.2 Verified Young-Adult Age Subgroup Limitation (`DiaBD Training OOF, n = 4,095`)

Source: [`ML_Research/Ethical_Model_Improvement/validation/diabd_fine_grained_age_subgroup_audit.csv`](../ML_Research/Ethical_Model_Improvement/validation/diabd_fine_grained_age_subgroup_audit.csv)

| Age Band | Sample Size (`n`) | Positives (`Prevalence`) | Sensitivity at `0.51` | Audit Note |
| --- | --- | --- | --- | --- |
| **18–20** | `0` | `0` | `N/A` | Outside DiaBD age range (`21–80`). |
| **21–30** | `622` | `8` (`1.29%`) | **`0.00%` (`0 / 8`)** | **`INSUFFICIENT EVIDENCE`** (Wilson 95% CI `0.00%–32.44%`); zero positives flagged at `0.51`. |
| **31–40** | `1,174` | `45` (`3.83%`) | **`37.78%`** (`25.11%–52.37%`) | Low recall in working-age adults (`PR-AUC = 0.0821`). |
| **41–50** | `954` | `70` (`7.34%`) | `54.29%` | Moderate recall. |
| **51–60** | `802` | `84` (`10.47%`) | `83.33%` | Highest recall driven by strong age–risk correlation. |
| **61–69** | `303` | `32` (`10.56%`) | `78.12%` | High recall; overlaps WHO STEPS age ceiling (`69`). |
| **70–80** | `240` | `20` (`8.33%`) | `65.00%` | Covered by DiaBD and BDHS 2022, but outside WHO STEPS 2018 (`18–69`). |

In the separate offline spline subgroup audit ([`ML_Research/Advanced_Validation_Reliability/VITAGUARD_ADVANCED_RESEARCH_FINAL_REPORT.md`](../ML_Research/Advanced_Validation_Reliability/VITAGUARD_ADVANCED_RESEARCH_FINAL_REPORT.md)), removing `age` increased detections in adults `<= 40` from `13/53` to `26/53`, **but** raised total false positives by `+276` (`1,245 -> 1,521`) and reduced average precision (`0.1466 -> 0.1326`). Therefore, removing `age` is **not** a safe fix; richer non-lab biological signals (such as central adiposity / waist circumference) and larger representative Bangladesh cohorts are needed for future research.

---

## 2. Bangladesh Diabetes Dataset Research Comparison

### 2.1 Critical Methodological Distinction: Community-Based Screening vs. Hospital-Referred Cohorts

A common error in healthcare AI is mixing **community-based population surveys** with **hospital-referred patient tables**. The two dataset classes answer completely different clinical questions:

- **Community-Based Probability Screening Surveys (WHO STEPS Bangladesh 2018, BDHS 2022):** Sample general adults across urban and rural households using multi-stage probability frames. Most participants are asymptomatic, disease prevalence is realistic (`~8%–16%` depending on year and protocol), and laboratory fasting glucose is measured systematically. These are the **only scientifically valid sources** for evaluating or developing general-population community diabetes screening tools.
- **Hospital-Referred Cohorts (UCI Sylhet 520, Pabna 465):** Sample individuals who already visited a specialized diabetes hospital because of symptoms, referral, or known disease. Prevalence is heavily inflated (e.g., **`61.5%`** in UCI Sylhet), severe cases are over-represented (**spectrum bias**), and measurements often rely on symptom checklists or inconsistent clinic units. Models trained or tested on hospital-referred cohorts **do not generalize** to general rural or semi-urban screening in Bangladesh.

> [!NOTE]
> **Strict Data-Access Compliance:** Zero gated participant microdata from WHO STEPS 2018 or BDHS 2022 was downloaded, scraped, or fabricated. All STEPS 2018 and BDHS 2022 findings below come strictly from official public codebooks, DDI XML variable dictionaries (`DDI_BGD_2018_STEPS_v01_M`), and published national survey reports (`FR386`), audited in [`ML_Research/Ethical_Model_Improvement/`](../ML_Research/Ethical_Model_Improvement/BANGLADESH_DATASET_RESEARCH_SUMMARY.md).

### 2.2 Comprehensive Four-Dataset Comparison (All 10 Evaluation Dimensions)

| Dimension | 1. WHO STEPS Bangladesh 2018 (`BGD_2018_STEPS_v01`) | 2. BDHS 2022 (`FR386` / `BDPR81FL`) | 3. UCI Sylhet Early-Stage Diabetes (2019) | 4. Pabna Diabetes Hospital Dataset |
| --- | --- | --- | --- | --- |
| **Dataset Category** | **Community-Based National Probability Survey** | **Community-Based National Household Survey** | **Hospital-Referred Symptomatic Cohort** | **Hospital-Referred Female Clinic Table** |
| **1. Population** | Nationally representative Bangladeshi adults aged **`18–69`** across all **8 divisions** (`4,183` rural / `4,002` urban). Excludes adults aged `70+`. | Nationally representative Bangladeshi household members across all **8 divisions**; NCD biomarker subsample covers adults aged **`18–95+`** (includes ages `70–80`). | Patients and suspected cases attending **Sylhet Diabetes Hospital**, Bangladesh (predominantly symptomatic clinic attendees). | **Women only** (`465` records) from a public summary table attributed to **Pabna Diabetes Hospital**, Bangladesh. |
| **2. Sample Size** | **`N = 8,185`** interviewed (`495` PSUs; `83.8%` response); **`8,018`** waist/hip measured; **`7,057`** venous fasting glucose (`b5`). | `30,018` households across `674` clusters; biomarker subsample (`~1/4–1/6` households) = **`13,980` eligible adults `18+`**, **`~13,760` tested**. | **`n = 520`** patients (`320` positive = **`61.5%`** prevalence; `200` negative = `38.5%`). | **`n = 465`** women (`ML_Model/evaluation/pabna_external.json`; underlying raw CSV is absent from this repository). |
| **3. Available Features** | `425` variables: `age`, `sex`, height (`m11`), weight (`m12`), `BMI`, **waist (`m14`) & hip (`m15`)**, 3-reading BP (`m4a–m6b`), venous FPG (`b5`), venous lipids (`TC b8`, `TG b16`, `HDL b17`), smoked (`t1`: `23.5%`) & smokeless tobacco (`t12`: `32.0%`), GPAQ physical activity (`p1–p16b`), prior dx/meds (`h7a, h8, h9, m7`), PSU/stratum weights. **No `family_diabetes` (`0/425`).** | `age` (`hv105`), `sex` (`hv104`), height/weight/`BMI`, **3-reading automated BP** (`UA-767F/FAC`), fasting capillary plasma-equiv glucose, prior dx & medication (`sh`-block), cluster (`hv001`), stratum (`hv022`), urban/rural (`hv025`), biomarker weights. **No `family_diabetes`, no waist, no lipids, no GPAQ, no CVD history.** | `16` features: `Age`, `Gender`, plus **`14` binary symptom/sign flags** (`Polyuria`, `Polydipsia`, `Sudden weight loss`, `Weakness`, `Polyphagia`, `Genital thrush`, `Visual blurring`, `Itching`, `Irritability`, `Delayed healing`, `Partial paresis`, `Muscle stiffness`, `Alopecia`, `Obesity`). **No continuous BMI, SBP, DBP, waist, or family history.** | Pima-like table attempting glucose, triceps skinfold thickness, insulin, family count, BMI, age, pregnancies (female-only) — **with severe unit and protocol discrepancies** documented in [`PHASE06C0_CLINICAL_COMPATIBILITY_REPORT.md`](../ML_Research/Phase06B/Reports/PHASE06C0_CLINICAL_COMPATIBILITY_REPORT.md). |
| **4. Outcome Definition** | **Venous laboratory fasting plasma glucose (`b5`, `mg/dL`, `>= 126 mg/dL`)** with verified 12h fast (`b1 == 2`) plus separate prior diagnosis/medication flags (`h7a, h8, h9`). Supports clean separation of **undiagnosed (`Label L1`)** vs **prevalent (`Label L2`)** diabetes. No HbA1c or OGTT. | **Point-of-care capillary whole-blood fasting glucose (HemoCue 201 RT/201+)** converted `× 1.11` to **plasma-equivalent `mmol/L` (`>= 7.0 mmol/L`)**, plus prior dx/medication (`sh`-block). Supports `Label L1` vs `Label L2`. No HbA1c or OGTT. | Binary clinic diagnosis (`Positive` / `Negative`) among hospital-attending patients (Islam et al., 2019); lacks standardized community fasting-glucose threshold table in raw features. | Binary diabetes indicator in a secondary hospital table; lacks documented gold-standard laboratory verification protocol (`FPG`/`OGTT`/`HbA1c` unit provenance unverified). |
| **5. Collection Methodology** | National multistage stratified cluster survey conducted by **NIPSOM / WHO** (March–May 2018): Step 1 interview, Step 2 standardized anthropometry & 3-reading BP, Step 3 fasting venous blood draw. | National two-stage stratified cluster household survey conducted by **NIPORT / ICF** (June–Dec 2022, `4.5` years after STEPS): biomarker subsample with automated 3-reading BP and finger-prick HemoCue glucose. | Direct patient questionnaires collected at **Sylhet Diabetes Hospital** and reviewed with clinicians (hospital convenience/outpatient sample). | Unverified secondary clinic extraction (`465` women); exact device calibration, fasting standardization, and sampling frame are undocumented. |
| **6. Access Restrictions** | **Gated (WHO NCD Microdata Catalog 770 — Licensed Access).** Requires formal registration and 4 binding terms: (1) acknowledge NIPSOM/WHO, (2) share planned publications with WHO, (3) offer co-authorship to the NIPSOM survey coordinator, (4) non-commercial public-health use only. | **Gated (DHS Program Registered Researcher Access).** Requires formal researcher account, project description, and DHS authorization; published report `FR386` does **not** grant microdata redistribution rights. | **Open Access** on UCI Machine Learning Repository (`CC BY 4.0`). | **Unverified Provenance & Licensing (`Decision Gate E`).** Raw CSV is not stored in this repo; redistribution and clinical reuse rights are unverified. |
| **7. Potential Bias** | Cross-sectional design (no longitudinal follow-up); excludes adults `70+`; `h17` prior CVD is survivor prevalence with reverse causation; `b1` fasting skip-patterns and `888` refusal sentinels require careful cleaning; `139` pregnant women (`m8 == 1`) must be excluded. | Structural subsample design; capillary HemoCue (`mmol/L`) vs venous lab (`mg/dL`) assay shift; post-pandemic prevalence rise (`~14–16%+` vs `~8.3%` STEPS / `6.3%` DiaBD) causes calibration-intercept shift; cross-sectional only. | **Severe hospital referral & spectrum bias (`61.5%` positive vs `~6–15%` community);** heavily weighted toward already-symptomatic patients (`Polyuria`, `Polydipsia`); small single-hospital sample (`n = 520`). | **Severe selection bias (women-only hospital clinic)** plus **corrupted measurement scales** (`glucose 5–45`, `skinfold 29.21–406.4 mm`, `insulin` capped at `44 uU/mL`). |
| **8. Missing Values** | Step 3 venous FPG missing in `~1,128` of `8,185` (`~13.8%`); waist missing in `167` (`2.04%`); hidden numeric refusal codes (`888`) in BP/anthropometry; Friedewald `ldl` hits `-192 mg/dL` when `TG > 400`; `5,799` skip `h7a` (never tested). | **`75%–82%` structural missingness by design** in full `BDPR81FL` household file (non-biomarker households — must filter, **never** impute); high completeness (`~98%`) among the `13,980` eligible biomarker adults; DHS implied decimal scaling & `>= 9990` flags. | Reported zero explicit missing cells in the `520`-row UCI CSV, **but** all biometric/vital-sign variables (`BMI`, `BP`, `waist`) are structurally absent. | **`334 / 465` (`71.8%`) insulin entries are `0`** (biologically impossible in living adults; unmeasured lab tests); raw CSV missing from repository. |
| **9. Feature Compatibility** | **7 of 8 DiaBD features compatible** (`age`, `sex`, `bmi`, `SBP`, `DBP`, `pulse_pressure`, `high_bp`) after unit/mean-of-R2-R3 harmonization; **`family_diabetes` incompatible (`0/425`)**. Uniquely adds **waist (`m14`)**, `WHtR`, tobacco, GPAQ, and lipids for separate research. | **Same 7 of 8 DiaBD features compatible** across ages `21–80` after DHS decimal scaling and `1/2 -> 1/0` sex recoding; **`family_diabetes` incompatible**. Cannot validate waist or lifestyle models. | **Incompatible (`Decision Gate D`)** with DiaBD, STEPS 2018, and BDHS 2022 — shares only `Age` and `Sex`; lacks continuous `BMI`, `SBP`, `DBP`, and `family_diabetes`. | **Fundamentally Incompatible (`Decision Gate D & E`)** with both DiaBD (lacks BP/community schema) and Pima (`mmol/L` vs `mg/dL`, `406.4 mm` impossible triceps skinfold, integer family count `0–8` vs continuous pedigree `0.078–2.42`). |
| **10. Appropriate Research Use** | **#1 Priority (upon DUA):** (A) Independent external validation of the **7-feature harmonized DiaBD model (`21–69`)**; (B) Separate research development of a **Waist/WHtR + Lifestyle Bangladesh model**; (C) Descriptive WHO non-lab vs. lab CVD chart concordance (`40–69`). **Never** train 10-year incident CVD models here. | **#1 Temporal Holdout (upon DUA):** Independent temporal external validation (`4.5` years later, ages `21–80`) of the **7-feature harmonized model** to test discrimination stability and calibration-intercept shift. Descriptive hypertension/diabetes cascade only. | **Strictly separate exploratory symptom-triage teaching exercise ONLY** — must never be merged with DiaBD, never used to validate community non-lab biometric models, and always labeled hospital-referred. | **Permanently Excluded / Refused for Scoring (`NOT EVALUABLE`).** Retained only as a negative quality-assurance case study proving why arbitrary unit multipliers must never be invented. |

---

## 3. Forensic Audit of the Separate 7-Feature Harmonized Research Artifact

To prepare for lawful future external validation on WHO STEPS 2018 and BDHS 2022 — where `family_diabetes` does **not** exist — an offline harmonized research artifact was previously built and frozen strictly inside `ML_Research/`. Direct inspection on disk confirms every technical detail:

### 3.1 Artifact Identity & Provenance (Directly Verified on Disk)

| Attribute | Verified Value |
| --- | --- |
| **File Path** | `ML_Research/Ethical_Model_Improvement/models/d1_7feat_steps_bdhs_harmonized_xgb_platt_research_v1.joblib` |
| **Existence & File Size** | **Exists** — `1,161,689` bytes |
| **SHA-256 Digest** | `f45d4ef481c0e855812a33c1795ad52d6de3749b44fb8b7189c8dab31c2ca84d` |
| **Generating Script** | `ML_Research/Ethical_Model_Improvement/scripts/phase11_bangladesh_dataset_audit_and_harmonization.py` |
| **Embedded Status Tag** | `RESEARCH_ONLY_FOR_EXTERNAL_STEPS_BDHS_VALIDATION` |
| **Training Data** | **DiaBD training split only (`4,095` rows, `259` positives = `6.32%` prevalence)** — locked DiaBD test set (`1,024` rows) remained untouched. Zero STEPS or BDHS microdata was used. |
| **Pipeline Architecture** | `CalibratedClassifierCV` wrapping XGBoost with Nested Platt scaling (`sigmoid`) |
| **7 Included Features** | `age`, `sex`, `bmi`, `systolic_bp`, `diastolic_bp`, `pulse_pressure`, `high_bp` |
| **Dropped Incompatible Feature** | `family_diabetes` (absent in `0/425` STEPS 2018 variables and absent in BDHS 2022) |
| **External Validation Status** | **NOT EXTERNALLY VALIDATED (`BLOCKED_PENDING_AUTHORIZED_MICRODATA_ACCESS`)** |
| **Production Isolation** | **100% Separate from Production** — zero references in `backend/app/`; never served by `POST /api/bangladesh/diabetes` or any live endpoint. |

> [!WARNING]
> **Naming Guardrail:** Although the filename contains `steps_bdhs_harmonized`, **the name indicates schema alignment ONLY — NOT external validation and NOT clinical readiness.** Neither STEPS 2018 nor BDHS 2022 microdata has been scored by this artifact yet.

### 3.2 Internal Nested-CV Ablation Results (`DiaBD Train, 5×5 Nested CV`)

Source: [`ML_Research/Ethical_Model_Improvement/validation/bangladesh_7f_vs_8f_harmonization_ablation.csv`](../ML_Research/Ethical_Model_Improvement/validation/bangladesh_7f_vs_8f_harmonization_ablation.csv)

| Evaluation Scope & Feature Set | ROC-AUC | PR-AUC | Sens @ `0.51` | Spec @ `0.51` | PPV @ `0.51` | NPV @ `0.51` | Nested-Platt Brier (`BSS`) | Cox Calibration Slope |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **All DiaBD Train (`n = 4,095`, `259` pos) — `8F` (with `family_diabetes`)** | `0.7213` | `0.1468` | `62.93%` | `70.05%` | `12.42%` | `96.55%` | `0.05677` (`+4.18%`) | `1.1577` |
| **All DiaBD Train (`n = 4,095`, `259` pos) — `7F` (harmonized, no `family_diabetes`)** | **`0.7230`** | **`0.1474`** (`Δ +0.0006`, 95% CI `[-0.0044, +0.0061]`) | **`62.93%`** | **`70.13%`** | **`12.45%`** | **`96.55%`** | **`0.05677` (`+4.18%`)** | **`1.1568`** |
| **STEPS Age Overlap `21–69` (`n = 3,855`, `239` pos) — `8F`** | `0.7249` | `0.1457` | — | — | — | — | — | — |
| **STEPS Age Overlap `21–69` (`n = 3,855`, `239` pos) — `7F` (harmonized)** | **`0.7260`** | **`0.1427`** (`Δ -0.0030`, 95% CI `[-0.0097, +0.0031]`) | — | — | — | — | — | — |

**Takeaway:** Dropping `family_diabetes` produces near-zero internal performance difference on DiaBD (`95% CI` comfortably spans `0`), making this frozen 7-feature artifact ready for **zero-tuning external scoring** the moment formal WHO STEPS 2018 and BDHS 2022 data-use agreements are approved — while remaining strictly separate from the live production DiaBD model (`bd_diabetes.joblib`).

---

## 4. Scientifically Defensible Future Model Improvement Methodology

> [!CAUTION]
> **No Premature Performance Claims:** The methodology below is a **pre-registered research plan** to be executed only after lawful microdata authorization (WHO/NIPSOM and DHS Program) and institutional ethics review (BMRC/IRB). **We do not promise higher accuracy, higher precision, or improved young-adult recall before authorized experiments are completed and audited.**

### 4.1 Target Outcome Definitions (Zero Leakage / Zero Circularity)

Future Bangladesh experiments on authorized WHO STEPS 2018 and BDHS 2022 microdata will separate two explicit targets ([`DIABETES_LABEL_DEFINITION_PROTOCOL.md`](../ML_Research/Ethical_Model_Improvement/DIABETES_LABEL_DEFINITION_PROTOCOL.md)):
1. **Primary Target (`Label L1` — Undiagnosed Fasting Hyperglycaemia):** Verified overnight fast (`STEPS b1 == 2`; `BDHS >= 8h`), non-pregnant (`m8 != 1`), no prior physician diagnosis and no current glucose-lowering medication (`h7a != 1`, `h8/h9 != 1`), with `FPG >= 126 mg/dL` (`7.0 mmol/L`). This directly mirrors the real-world community screening question and eliminates treatment reverse causation.
2. **Secondary Target (`Label L2` — Composite Prevalent Diabetes):** Fasted `FPG >= 7.0 mmol/L` **or** current prescribed oral/insulin diabetes medication, reported separately for epidemiological burden analysis only.
3. **Strict Anti-Circularity Rule:** Never use `FPG` as an input predictor when the outcome is defined by `FPG >= 7.0 mmol/L`. Any future laboratory-assisted model requires an independent dual-marker cohort (`FPG + HbA1c / OGTT`, accounting for South Asian haemoglobinopathies such as `Hb-E` / thalassaemia).

### 4.2 Verified Non-Laboratory Predictor Design & Ablation Sequence

| Predictor Group | Candidate Variables | Rationale & Pre-Audit Safeguards |
| --- | --- | --- |
| **Core `7F` Harmonized Baseline** | `age`, `sex`, `bmi`, `systolic_bp`, `diastolic_bp`, `pulse_pressure`, `high_bp` | Identical across DiaBD, STEPS 2018 (mean of BP Readings 2 & 3), and BDHS 2022 (mean of BP Readings 2 & 3). Exclude pregnancy (`m8 == 1`) and strip `888` / `>= 9990` refusal sentinels. |
| **Central Adiposity (Track B Priority)** | `waist_circumference_cm (m14)` and `waist_to_height_ratio (WHtR = m14 / m11)` | South Asian adults often develop insulin resistance at lower BMI (`"thin-fat"` visceral phenotype). Check Variance Inflation Factor (`VIF > 5–10`) between BMI, waist, and WHtR; test replacing vs. supplementing BMI. **Note:** Cannot be validated on BDHS 2022 because BDHS 2022 did not measure waist circumference. |
| **Family History (Where Collected)** | First-degree parental/sibling diabetes history | Retained in DiaBD and prospective primary-care protocols; excluded from STEPS 2018 / BDHS 2022 validation because both national surveys omitted it. |
| **Bangladesh-Specific Non-Lab Lifestyle** | `smokeless_tobacco (t12: zarda/gul/sadapata, 32.0%)`, `current_smoking (t1, 23.5%)`, simplified `sedentary_hours (p16a)` / low physical activity indicator | Test sequentially after anthropometrics on `Label L1` (undiagnosed) to avoid post-diagnosis quitting bias (`h20a`); avoid 16-item GPAQ burden in rapid primary-care screening. |

### 4.3 Candidate Model Families & Cluster-Safe Validation Protocol

All candidate model families will be trained and compared strictly offline on **identical outer Primary Sampling Unit (PSU) cluster folds** (`StratifiedGroupKFold(n_splits=5)` grouped by `psu` in STEPS 2018 or `hv001` in BDHS 2022) so no village or mahalla spans training and validation:

1. **Regularized Logistic Regression** (L2 / restricted cubic splines) — transparent linear baseline with direct odds-ratio interpretability and low overfitting risk.
2. **XGBoost** — regularized gradient-boosted trees with shallow depth and optional monotonic constraints (`age`, `BMI`, `waist`, `SBP`), supporting exact TreeSHAP explanations.
3. **LightGBM** *(future offline research environment; not currently installed in production `backend/venv`)* — histogram-based gradient boosting benchmarked for tabular calibration and speed.
4. **CatBoost** *(future offline research environment; not currently installed in production `backend/venv`)* — symmetric-tree gradient boosting benchmarked for low-variance tabular generalization on mixed numeric/categorical inputs.

### 4.4 Comprehensive Evaluation Suite (Beyond Raw Accuracy)

Every candidate model must be audited across **six mandatory evaluation pillars** before any promotion request can even be considered:

1. **Probability Calibration:** Evaluate out-of-fold Platt (logistic) vs. isotonic vs. spline calibration using **Brier Score**, **Brier Skill Score (BSS)**, **Calibration-in-the-Large (intercept)**, **Calibration Slope (Cox)**, and weighted reliability diagrams. Explicitly audit intercept shift between STEPS 2018 (`~8.3%`) and BDHS 2022 (`~14–16%+`).
2. **Precision–Recall Curves & PR-AUC (Average Precision):** Primary discrimination metric under low community prevalence (`6%–16%`), paired with PSU-cluster bootstrap 95% CIs on `ΔPR-AUC`.
3. **Sensitivity, Specificity & Clinical Workload Metrics:** Report Sensitivity, Specificity, PPV, NPV, **False Positives per 1,000 screened**, and **Missed Cases per 1,000 screened** across candidate screening thresholds with 95% Wilson / cluster-bootstrap CIs.
4. **Subgroup Fairness & Performance Disaggregation:** Mandatory reporting across 10-year age bands (`18–30`, `31–40`, `41–50`, `51–60`, `61–69`, `70–80`), biological sex, and urban/rural strata — automatically labeling any stratum with `< 15` positive events as **`INSUFFICIENT EVIDENCE`**.
5. **Independent External Validation (Strict Separation):**
   - Step 1: Zero-tuning external scoring of frozen `7F` artifact on authorized **WHO STEPS 2018** (`21–69`, venous FPG).
   - Step 2: Zero-tuning temporal external scoring on untouched **BDHS 2022** (`18–80+`, HemoCue capillary plasma-equiv FPG).
   - Step 3: Only after Steps 1–2 are locked and published, evaluate whether a separate STEPS-derived waist/lifestyle research model warrants prospective Bangladesh clinic validation.
6. **Decision-Curve Analysis (DCA):** Compute Net Benefit across realistic community referral probability thresholds ($p_t \in [0.05, 0.25]$):
   $$\text{Net Benefit}(p_t) = \frac{\text{TP}}{N} - \frac{\text{FP}}{N}\left(\frac{p_t}{1 - p_t}\right)$$
   Compare every candidate model against **"Refer All for Lab FPG"** and **"Refer None"** so clinicians and public-health planners can verify whether algorithmic triage genuinely adds clinical value at Upazila Health Complex capacity.

---

## 5. Bilingual Competition Presentation Guide (English & Natural Bengali)

This section provides judge-ready bilingual explanations matching the live **Section 5** added to the CareNexa AI Governance Dashboard (`/governance`).

### 5.1 Six Key Scientific Questions — English & বাংলা

| Core Scientific Topic | Clear English Explanation (For Judges) | সহজ বাংলা ব্যাখ্যা (বাংলাদেশি ব্যবহারকারী ও বিচারকদের জন্য) |
| --- | --- | --- |
| **1. Why is DiaBD precision only `11.59%`?** | Precision measures how many elevated alerts are truly positive. In the DiaBD locked test (`n = 1,024`), only `65` people (`6.35%`) had diabetes. To detect `38` of those `65` cases (`58.46%` recall) using only 6 non-lab inputs, the `0.51` cutoff also flags `290` non-diabetic people (`38 / 328 = 11.59%`). This is why an elevated result means *"consider a confirmatory blood glucose test with a doctor,"* never *"you have diabetes."* | প্রিসিশন দেখায়—মডেল যাদের ঝুঁকি বেশি বলে চিহ্নিত করেছে, তাদের কতজনের সত্যিই ডায়াবেটিস আছে। DiaBD টেস্ট ডেটায় (`১,০২৪` জন) মাত্র `৬৫` জন (`৬.৩৫%`) পজিটিভ ছিলেন। কোনো রক্ত পরীক্ষা ছাড়া মাত্র ৬টি সাধারণ তথ্যে `৩৮` জনকে শনাক্ত করতে গিয়ে (`৫৮.৪৬%` রিকল) `২৯০` জন সুস্থ মানুষকেও সতর্কতা দেখাতে হয়েছে (`৩৮ / ৩২৮ = ১১.৫৯%`)। তাই বেশি স্কোর মানে রোগ নির্ণয় নয়—শুধু ডাক্তারের পরামর্শে রক্তের সুগার পরীক্ষা করার ইঙ্গিত। |
| **2. Why does class imbalance (`~6.3%`) matter?** | Because `93.65%` of the test cohort is negative, a useless model that predicts **"No Diabetes" for everyone** would achieve **`93.65%` accuracy** while missing `100%` of sick people! Our locked model has `69.04%` accuracy precisely because it trades raw accuracy to catch `58.46%` of cases. Under class imbalance, PR-AUC, recall, precision, and confusion matrices matter far more than accuracy. | টেস্ট ডেটায় `৯৩.৬৫%` মানুষই ডায়াবেটিসমুক্ত। তাই কোনো অকেজো মডেল যদি সবাইকে অন্ধভাবে **"ডায়াবেটিস নেই"** বলে দেয়, তবুও তার অ্যাকিউরেসি হবে **`৯৩.৬৫%`**—অথচ একজন রোগীও ধরা পড়বে না! আমাদের লকড মডেল `৫৮.৪৬%` রোগী ধরতে গিয়ে `৬৯.০৪%` অ্যাকিউরেসি দেখায়। বিরল রোগের স্ক্রিনিংয়ে শুধু অ্যাকিউরেসি বিভ্রান্তিকর; তাই আমরা PR-AUC, রিকল, প্রিসিশন ও ভুল-সংখ্যা প্রকাশ করি। |
| **3. Why do both False Positives (`290`) and Missed Cases (`27`) matter?** | **False positives (`290`)** cause unnecessary worry, out-of-pocket travel costs, and extra clinic load at busy Upazila Health Complexes. **Missed cases (`27` of `65`, especially adults `<= 40` where `21–30` had `0/8` detected)** risk dangerous false reassurance and delayed treatment. Transparent screening discloses both risks so clinicians decide next steps. | **ভুল অ্যালার্ম (`২৯০`টি)** সাধারণ মানুষের অযথা দুশ্চিন্তা, যাতায়াত খরচ ও উপজেলা স্বাস্থ্য কমপ্লেক্সের ওপর বাড়তি চাপ তৈরি করে। আবার **মিসড কেস (`৬৫` জনের মধ্যে `২৭` জন, বিশেষ করে `৪০` বছরের কম বয়সীদের ক্ষেত্রে)** রোগীকে ভুল স্বস্তি দিয়ে চিকিৎসা শুরুতে দেরি ঘটাতে পারে। দুটো ঝুঁকিই সামনে রাখলে চিকিৎসক ও রোগী সচেতন সিদ্ধান্ত নিতে পারেন। |
| **4. Why could additional Bangladesh-specific data help?** | DiaBD lacks waist circumference, urban/rural sampling weights, and laboratory fasting-glucose confirmation, and has only `8` positive cases aged `21–30` in training. Nationally representative surveys (**WHO STEPS 2018** with venous FPG and `8,018` waist measurements; **BDHS 2022** covering ages `18–95+`) allow testing whether central obesity (`waist`/`WHtR`) and better population calibration improve screening — though **no improvement is promised before experiments are completed**. | DiaBD ডেটাসেটে কোমরের মাপ (waist circumference), জাতীয় গ্রাম-শহর ওয়েট এবং ল্যাব ফাস্টিং গ্লুকোজ নিশ্চিতকরণ নেই; আর `২১–৩০` বছর বয়সীদের মধ্যে পজিটিভ উদাহরণ মাত্র `৮`টি। জাতীয় পর্যায়ের **WHO STEPS 2018** (ভেনাস ফাস্টিং গ্লুকোজ ও কোমরের মাপসহ) এবং **BDHS 2022** (`১৮–৯৫+` বছর) ডেটা পেলে ভবিষ্যতে পরীক্ষা করা যাবে কোমরের মাপ ও বাংলাদেশের বাস্তব প্রেক্ষাপট স্ক্রিনিং উন্নত করে কি না—তবে পরীক্ষার আগে কোনো উন্নতির গ্যারান্টি দেওয়া যাবে না। |
| **5. Why do gated datasets require formal permission?** | National health microdata (**WHO STEPS 2018** and **BDHS 2022**) contains sensitive citizen health records protected by NIPSOM, WHO, NIPORT, and DHS data-use agreements (non-commercial research terms, ethics oversight, and publication review). Bypassing logins or scraping restricted microdata violates research ethics and law. CareNexa AI strictly respects these gates. | জাতীয় স্বাস্থ্য সার্ভে ডেটা (**WHO STEPS 2018** ও **BDHS 2022**) নাগরিকদের সংবেদনশীল স্বাস্থ্যতথ্য ধারণ করে, যা NIPSOM, WHO, NIPORT ও DHS-এর ডেটা-ব্যবহারের চুক্তির অধীনে সুরক্ষিত। অনুমোদন ছাড়া এই ডেটা ডাউনলোড বা ব্যবহার করা গবেষণার নৈতিকতা ও আইনের পরিপন্থী। তাই CareNexa AI কেবল পাবলিক কোডবুক অডিট করেছে এবং কোনো গেটেড ডেটা বাইপাস করেনি। |
| **6. Why must research models stay separate from production?** | An experimental artifact — such as our 7-feature harmonized model (`d1_7feat_steps_bdhs_harmonized_xgb_platt_research_v1.joblib`) or offline spline candidates — has **not** passed external Bangladesh validation or governance approval. Silently swapping production models breaks reproducibility, invalidates published SHA-256 hashes, and risks unverified clinical behavior. Production remains locked until independent evidence clears every safety gate. | পরীক্ষামূলক গবেষণা মডেল—যেমন আমাদের ৭-ফিচারের অফলাইন মডেল (`d1_7feat_steps_bdhs_harmonized_xgb_platt_research_v1.joblib`)—এখনো স্বাধীন বাংলাদেশি ডেটায় যাচাইকৃত বা অনুমোদিত নয়। যাচাই ছাড়া প্রোডাকশন মডেল বদলালে SHA-256 অডিট নষ্ট হয় এবং অজানা ক্লিনিক্যাল ঝুঁকি তৈরি হতে পারে। তাই স্বাধীন ভ্যালিডেশন ও অনুমোদন না পাওয়া পর্যন্ত গবেষণার মডেল প্রোডাকশন থেকে সম্পূর্ণ আলাদা রাখা বাধ্যতামূলক। |

### 5.2 Phased Future Bangladesh Research Roadmap

| Phase | Milestone | Required Governance Gate | Explicit Limitation |
| --- | --- | --- | --- |
| **Phase 1 — Lawful Data & Ethics Clearance** | Submit formal researcher applications for **WHO STEPS Bangladesh 2018** (Catalog 770, honoring all 4 WHO/NIPSOM clauses) and **BDHS 2022** (DHS Program), alongside institutional **BMRC / IRB** protocol review. | Signed DUAs + institutional ethics approval (`NOT YET SUBMITTED`). | Zero microdata execution prior to written approval. |
| **Phase 2 — Zero-Tuning External Validation (`7F`)** | Score the already-frozen offline `7F` artifact (`d1_7feat_steps_bdhs_harmonized_xgb_platt_research_v1.joblib`) on authorized STEPS 2018 (`21–69`, venous FPG) and BDHS 2022 (`21–80`, HemoCue FPG) across `Label L1` (undiagnosed) and `Label L2` (prevalent). | Pre-registered protocol; report discrimination, calibration intercept/slope, and subgroup CIs honestly even if performance degrades. | Validates `7F` anthropometric/BP triage only; cannot validate `family_diabetes`. |
| **Phase 3 — Waist & Lifestyle Research Study** | Benchmark **Logistic Regression, XGBoost, LightGBM, and CatBoost** on authorized STEPS 2018 PSU-grouped nested CV adding `waist_cm`, `WHtR`, `smokeless_tobacco`, and simplified activity; evaluate PR curves, calibration, young-adult (`18–40`) subgroups, and Decision-Curve Analysis. | Independent statistical audit; no promotion unless pre-registered net-benefit and subgroup criteria are exceeded. | BDHS 2022 lacks waist circumference, so a waist-extended model requires a **new** independent Bangladesh validation cohort. |
| **Phase 4 — Prospective Clinical Validation** | Conduct a BMRC-approved prospective primary-care study in urban and rural Bangladesh comparing non-lab triage against paired laboratory **FPG + HbA1c / OGTT** under licensed clinician oversight. | BMRC + DGHS regulatory review before any real-world clinical deployment. | Current competition prototype remains strictly a local research and education workspace. |
