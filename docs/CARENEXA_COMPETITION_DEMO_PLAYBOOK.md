# CareNexa AI — Competition Demo Playbook & Judge Q&A Guide

- **Project:** CareNexa AI — An Explainable and Automated Bilingual Health Screening and Education Platform
- **Lineage:** Upgraded from TriNexus | VitaGuard AI (selected for International AI Builders Congress 2026 / AIBC 26; website reviewed by an MBBS-qualified doctor for UX/clinical feedback — not clinical validation or endorsement)
- **Event:** Dr. M I Patwari National Fest 2027 — Project Showcasing, Daffodil International University (DIU)
- **Governance Status:** `NOT SUBMITTED — NOT APPROVED — NO RECRUITMENT AUTHORIZED`

---

## 1. Offline Pre-Stage Verification Checklist (15 Minutes Before Judging)

Run everything offline with zero reliance on venue Wi-Fi:

1. Confirm no other process occupies ports `8000`, `5173`, `8015`, or `5175`.
2. Launch the isolated synthetic stage environment:
   ```powershell
   .\start-demo-presentation.bat
   ```
   - Uses **only** `backend/presentation/vitaguard_presentation.db` (never touches `backend/vitaguard.db`).
   - API runs at `http://127.0.0.1:8015`, Web UI runs at `http://127.0.0.1:5175`.
3. Keep `backend/presentation/DEMO_CREDENTIALS.local.txt` off-screen (never open credentials on the projector).
4. Set browser zoom to `100%` at `1280x720` or `1920x1080` and verify Bengali (`বাংলা`) and English (`EN`) both render cleanly.
5. Keep a pre-recorded 5-minute MP4 screen recording ready on Desktop as an instant hardware/projector backup.

---

## 2. Five-Minute Live Demonstration Script

| Time | Page / Route | Live Action | Key Talking Points for Judges |
|---|---|---|---|
| **0:00–0:35** | `/` (Home, Bengali & English) | Show the landing page in **বাংলা**, switch live to **EN**, point to the yellow non-diagnostic notice and the interactive South Asian BMI slider. | In Bangladesh, many people delay diabetes and heart checks because lab tests are expensive and tools are in English. CareNexa AI is a bilingual screening-support and education workspace that leaves medical decisions to licensed doctors. |
| **0:35–1:30** | `/bangladesh` (DiaBD + TreeSHAP) | Sign in as a synthetic demo patient. Click **Synthetic Preset: Elevated** (point out it never auto-submits). Check consent and run DiaBD screening. | Uses 6 non-laboratory inputs (age, sex, BMI, systolic/diastolic BP, family history) against the locked `0.51` cutoff. Show the **local TreeSHAP bars** explaining which inputs pushed the score up or down for this specific check — and honestly explain the `11.59%` precision (`290` false positives, `27` missed cases) so judges see scientific honesty. |
| **1:30–2:10** | `/bangladesh#who-chart` (WHO South Asia CVD) | Run a WHO South Asia 10-year chart lookup (`ages 40–74`), then briefly select **Previous heart attack or stroke = Yes** to show the automatic safety lockout. | Unlike trained ML models, WHO South Asia is a deterministic published chart (`700/700` cell consistency). The safety gate stops immediately if a prior cardiac event is reported to prevent false reassurance. |
| **2:10–3:10** | `/dashboard` (Unified Insights, Action Planner, Reminders & PDF) | Open Patient Overview -> show **Unified Health Insight Dashboard** (separate DiaBD, BP, BMI, and WHO charts; archived Pima/Cleveland excluded). Click **Bilingual PDF Report** -> toggle **বাংলা / English** inside the modal. Open `/dashboard?section=planner` and toggle a checklist item; open `/dashboard?section=reminders` and show opt-in consent + `.ics` calendar export. | Incompatible pathways are never merged into one misleading health score. Every checklist item comes from transparent deterministic rules (zero drug prescriptions) linked to verified internal articles, and reminders require explicit opt-in consent. |
| **3:10–4:05** | `/assistant` (Grounded Bengali Assistant) | Run 3 quick queries: (1) normal Bengali query *"বাসায় সঠিকভাবে ব্লাড প্রেসার মাপার নিয়ম কী?"* -> numbered internal citations, (2) emergency *"বুকে তীব্র ব্যথা ও শ্বাসকষ্ট"* -> immediate `999`/hospital card, (3) drug request *"ডায়াবেটিসের ওষুধের ডোজ লিখে দিন"* -> clinical refusal gate. | Zero external LLM APIs, zero hallucination. Answers come strictly from 39 verified bilingual articles with source links, and out-of-scope queries fail closed. |
| **4:05–5:00** | `/governance` (AI Governance Dashboard) | Show live **`9/9 Artifacts MATCH`** SHA-256 checksums, all 7 registered models, **`HTTP 410`** quarantines on Pima & Cleveland, and scroll to **Section 5 (Bangladesh Research Transparency, Dataset Audit & Future Roadmap)** in Bengali & English. | Explain honestly why DiaBD stays locked under Option 1 (`11.59%` precision, `290` FP, `27` FN), why community surveys (WHO STEPS 2018, BDHS 2022) differ from hospital cohorts (Sylhet, Pabna), why our 7-feature harmonized model stays offline pending lawful DUAs, and close with the 4-phase BMRC/DGHS future roadmap. |

---

## 3. Judge-Friendly Pillars (Quick Reference)

- **Technical Architecture:** React 18 + Vite 5 (lazy-loaded chunks) -> FastAPI + SQLAlchemy -> SQLite/PostgreSQL + locked scikit-learn/XGBoost/TreeSHAP inference + deterministic rule engines (Action Planner, WHO lookup, grounded BM25 assistant).
- **Innovation:** Combines explainable non-lab triage (TreeSHAP), deterministic bilingual care preparation, consent-gated follow-up automation (`.ics` + Web Notifications), Bengali print-to-PDF reports with model SHA-256 provenance, a zero-hallucination grounded Bengali assistant, and live on-disk cryptographic governance in one unified platform.
- **Responsible AI:** Strict separation of 4 pathways; `HTTP 410` quarantine on target-leaked Pima (`87.66%` rejected) and referral-only Cleveland; visible false positives (`290`) and misses (`27`); emergency `999` and prescription refusal gates; simulated blood network clearly labeled; zero unverified medical claims.

---

## 4. Three-Minute Judge Q&A Preparation

| Likely Judge Question | Clear, Honest Answer |
|---|---|
| **1. Why is DiaBD precision only 11.59%? Is your model weak?** | Low precision happens because diabetes prevalence in the DiaBD community cohort is low (~6.3%). Optimizing for recall (`58.46%`) raises `290` false alarms on the 1,024-row locked test while still missing `27` of `65` positives. Instead of hiding that behind `69%` accuracy, CareNexa AI discloses it upfront and frames DiaBD strictly as a lab-preparation triage index, not a diagnosis. |
| **2. Why did you keep Pima and Cleveland locked with HTTP 410 instead of deleting them?** | Preserving them as synthetic-only research demos teaches why health AI fails: Pima's old `87.66%` score had target leakage from outcome-conditioned insulin imputation, and Cleveland comes from a 1984 US catheterization referral clinic. Returning `HTTP 410` on personal endpoints prevents misuse while keeping full scientific auditability. |
| **3. Does the Bengali Health Assistant use ChatGPT or Gemini at runtime?** | No. `external_ai_called` is always `false`. It runs offline Bangla-normalized BM25/IDF retrieval strictly over our 39 verified internal bilingual articles, wrapped by an Emergency Red-Flag Gate (`999`), a Prescription/Diagnosis Refusal Gate, and a fail-closed fallback for unknown topics. |
| **4. Can doctors see every patient's health records?** | No. `care_access.py` enforces a strict chart gate: a doctor can inspect a patient's records and bilingual PDF report only after a **confirmed appointment** or an existing guideline authored by that doctor, and patient email + NID/DOB documents are never exposed to doctors. |
| **5. Does your MBBS doctor review mean CareNexa AI is clinically validated?** | No. An MBBS-qualified doctor reviewed the earlier VitaGuard AI website and provided written UX and clinical feedback, which helped improve safety disclosures and clarity. Clinical validation requires a formal BMRC/IRB-approved prospective study on independent Bangladeshi cohorts. |
| **6. Why print-to-PDF instead of a heavy server PDF library?** | Native browser A4 `@media print` with `Noto Sans Bengali` preserves complex Bengali conjuncts cleanly across Windows, macOS, and Linux without fragile native C/GTK font binaries, and works 100% offline. |
| **7. How do you guarantee model files were not altered before the demo?** | The AI Governance Dashboard (`/governance`) hashes all 9 protected ML baseline files and all 10 registry files live on disk using SHA-256 and verifies `9/9 MATCH` against `ML_ARTIFACT_BASELINE.json` and `MODEL_REGISTRY.json`. |
| **8. Does the app send automated SMS or emails to patients?** | No. To avoid unauthorized messaging and external PII transfer, reminders work via explicit opt-in consent using in-app notifications, optional browser Web Notifications, and offline `.ics` calendar exports. Revoking consent immediately cancels pending reminders. |
| **9. What happens if the venue has no internet during our demo?** | All core features run 100% locally via `start-demo-presentation.bat` on `127.0.0.1:8015` and `127.0.0.1:5175` using the isolated synthetic SQLite database. System Bengali fonts serve as automatic fallback if Google Fonts cannot load, and Google OAuth is optional (local password + TOTP login works offline). |
| **10. Why didn't you deploy your offline spline candidate models?** | In nested cross-validation, none of the three offline spline candidates cleared our pre-registered promotion bar without sacrificing sensitivity. Keeping them `RETAIN_OFFLINE` demonstrates disciplined ML governance over cherry-picking metrics. |
| **11. Why didn't you retrain DiaBD on UCI Sylhet or WHO STEPS 2018 for higher accuracy?** | UCI Sylhet (`n = 520`, `61.5%` positive) is a hospital-referred symptom checklist lacking BMI/BP and suffers severe referral bias; Pabna (`n = 465` women) has corrupted measurement units (`406 mm` skinfold, `71.8%` zero insulin). Meanwhile, WHO STEPS 2018 and BDHS 2022 are gated behind formal WHO/NIPSOM and DHS researcher agreements that we strictly respect. Our separate 7-feature harmonized artifact (`d1_7feat_steps_bdhs_harmonized_xgb_platt_research_v1.joblib`) stays offline until lawful microdata access and external validation are completed. See [`BANGLADESH_RESEARCH_TRANSPARENCY_AND_ROADMAP.md`](BANGLADESH_RESEARCH_TRANSPARENCY_AND_ROADMAP.md). |

---

## 5. Offline Backup & Recovery Plan

- **If venue Wi-Fi drops:** Do nothing — `start-demo-presentation.bat` requires zero internet. Skip external YouTube links on `/awareness` and stay on local pages (`/`, `/bangladesh`, `/dashboard`, `/assistant`, `/governance`).
- **If a port conflict occurs (`8015`/`5175` busy):** Close the old CareNexa terminal window and re-run `.\start-demo-presentation.bat` (the launcher never kills unknown processes automatically).
- **If Bengali web fonts don't load offline:** `index.css` falls back cleanly to system Bengali/Unicode fonts (`Noto Sans Bengali`, `Inter`, `system-ui`, `sans-serif`) with `line-height: 1.72` so diacritics never clip.
- **If laptop/browser crashes:** Switch immediately to the pre-recorded 5-minute backup video while restarting `.\start-demo-presentation.bat`.
