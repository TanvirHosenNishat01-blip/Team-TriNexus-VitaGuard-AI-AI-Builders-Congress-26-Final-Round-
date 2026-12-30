# CareNexa AI — Upgrade Architecture, API Reference & Competition Guide

- **Platform:** CareNexa AI (Upgraded from the TriNexus | VitaGuard AI research baseline)
- **Target Event:** Dr. M I Patwari National Fest 2027 — Project Showcasing Competition
- **Upgrade Branch:** `carenexa-showcase-upgrade`
- **Governance Status:** `NOT SUBMITTED — NOT APPROVED — NO RECRUITMENT AUTHORIZED`

> **Non-Diagnostic & Research Boundary Notice:**
> CareNexa AI is an explainable, automated bilingual (Bengali & English) health screening-support and education prototype. It is **not** independently clinically validated, does **not** hold BMRC or DGHS regulatory approval, has **no** formal hospital partnerships or authorized patient recruitment, and never diagnoses conditions or prescribes medications. Prior feedback from an MBBS-qualified physician on the earlier VitaGuard AI website was qualitative UX/clinical feedback only — **not** clinical validation or institutional endorsement.

---

## 1. What Was Upgraded (6 Core CareNexa AI Capabilities + Critical Security/Audit Fixes)

### Phase 0 — Security & Persistence Hardening
1. **DiaBD TreeSHAP Persistence Fix (`backend/app/routes/bangladesh.py`):** Fixed saved `BangladeshScreeningRecord.explanation_json` to read `result.get("shap") or result.get("shap_values") or []`, so saved personal screenings retain real signed local TreeSHAP attributions for dashboards and bilingual PDF reports.
2. **Disabled Account JWT Hardening (`backend/app/auth.py`, `backend/app/routes/auth.py`):** Enforced `user.is_active == 0` -> `HTTP 403` across `get_current_user()`, `login_user()`, and `google_auth()`, closing the pre-existing disabled-account JWT bypass.
3. **Active Bangladesh Screening Doctor Review Support (`backend/app/routes/prediction.py`, `backend/app/routes/dashboard.py`, `frontend/src/components/StoryModal.jsx`):** Enabled patient review requests (`POST /api/reviews`), doctor review queues, and clinical guideline attachments (`bd_*`) for permitted `diabd` and `who_chart` records while preserving `HTTP 410` quarantine on legacy `pima`/`cleveland` personal pathways.

### Phase 2 — Six New Automation & Governance Modules

| # | Feature | Backend Modules & Storage | Frontend Modules & Routes | Key Safety Guardrails |
|---|---|---|---|---|
| 1 | **Smart Health Action Planner** | `backend/app/services/action_planner.py`, `ActionPlan`, `ActionPlanItem` | `frontend/src/components/ActionPlannerPanel.jsx`, `/dashboard?section=planner`, embedded in `/bangladesh` | 100% deterministic transparent rule engine (`carenexa.action.v1`); bilingual BN/EN checklists linked to verified internal articles; zero drug recommendations; refuses `pima`/`cleveland` with `HTTP 410`. |
| 2 | **Consent-Based Automated Follow-Up & Reminders** | `backend/app/services/reminders.py`, `ReminderPreference`, `FollowUpReminder` | `frontend/src/components/FollowUpRemindersPanel.jsx`, `/dashboard?section=reminders` | Explicit opt-in consent (`2026-12-30.reminders.v1`) required before creating or auto-scheduling reminders; supports measurement, appointment, education & clinician follow-ups; optional browser Web Notification API + offline RFC 5545 `.ics` calendar export; revoking consent cancels pending scheduled reminders; zero unauthorized SMS/email. |
| 3 | **Bilingual PDF Health Report Generator** | `backend/app/routes/carenexa.py` (`/api/reports/screening/{record_id}`, `/api/reports/summary`) | `frontend/src/components/BilingualReportModal.jsx`, `@media print` A4 rules in `frontend/src/index.css` | Clean BN/EN print-to-PDF reports with native `Noto Sans Bengali` conjunct shaping, TreeSHAP bars, model version & SHA-256 provenance, limitations (`11.59%` precision, `290` FP, `27` FN), disclaimers; strictly excludes synthetic-only Pima/Cleveland; enforces Patient/Doctor/Admin RBAC (strips patient email from doctor views). |
| 4 | **Unified Health Insight Dashboard** | `backend/app/routes/carenexa.py` (`/api/patient/insights`) | `frontend/src/components/UnifiedInsightPanel.jsx`, `/dashboard` (Overview) | Longitudinal SVG charts for DiaBD (with `51` cutoff), Systolic BP (`140` guide), BMI (`23` South Asian cutoff), separate WHO CVD history, action plan progress, reminders, appointments; `merged_composite_score: false` — never merges incompatible pathways; excludes archived Pima/Cleveland from active trends. |
| 5 | **Grounded Bengali Health Assistant** | `backend/app/services/bengali_assistant.py` | `frontend/src/pages/HealthAssistant.jsx`, `/assistant` | Strictly grounded in all 39 internal bilingual articles + governance notes (`external_ai_called: false`); Emergency Red-Flag Gate (`999`/hospital), Diagnosis/Prescription Refusal Gate, Bangla suffix-aware BM25/IDF retrieval, numbered `[1]` citations, fail-closed refusal on unsupported queries. |
| 6 | **AI Governance Dashboard** | `backend/app/services/intelligence.py` (`governance_snapshot`), `/api/ai/governance` & `/api/admin/ai-governance` | `frontend/src/pages/AiGovernanceDashboard.jsx`, `/governance`, `/admin/dashboard?tab=governance` | Live on-disk SHA-256 checksum verification (`9/9` baseline + `10/10` registry), full 7-model registry (active + 3 frozen offline spline candidates), DiaBD `11.59%` precision / `290` FP / `27` FN / younger-adult `13/53`, WHO `700/700`, Pima/Cleveland `HTTP 410`, dataset `NOT VERIFIED` provenance, MBBS non-endorsement notice. |

---

## 2. System Architecture Diagram

```mermaid
flowchart LR
    subgraph Frontend["React 18 + Vite 5 + Tailwind (CareNexa AI)"]
        Home["Home & 4-Pathway Explorer"]
        BDScreen["DiaBD + WHO Screening (/bangladesh)"]
        Assistant["Grounded Bengali Assistant (/assistant)"]
        Governance["AI Governance Dashboard (/governance)"]
        PatientDash["Patient Insights, Planner & Reminders (/dashboard)"]
        PdfModal["Bilingual A4 Print-to-PDF Modal (BN/EN)"]
    end

    subgraph Backend["FastAPI + SQLAlchemy (CareNexa API)"]
        AuthRBAC["JWT (HS256) + is_active Guard + Doctor Chart RBAC + Admin TOTP"]
        PlannerSvc["action_planner.py (Deterministic Rules)"]
        ReminderSvc["reminders.py (Consent Gate + .ics + Due Dispatch)"]
        AssistantSvc["bengali_assistant.py (3 Safety Gates + 39-Article BM25)"]
        ReportApi["Bilingual Report Payloads (Synthetic Excluded)"]
        GovSvc["intelligence.py (Live On-Disk SHA-256 Audit)"]
    end

    subgraph Data["SQLite / PostgreSQL & Locked Artifacts"]
        DB[("vitaguard.db / presentation DB (+4 additive CareNexa tables)")]
        ML["Locked ML Artifacts (9/9 Baseline · 10/10 Registry SHA-256)"]
        KB["39 Bilingual Knowledge Articles + Governance Notes"]
    end

    Frontend -->|REST JSON + Bearer JWT| AuthRBAC
    AuthRBAC --> PlannerSvc & ReminderSvc & ReportApi & GovSvc
    Assistant --> AssistantSvc
    PlannerSvc & ReminderSvc & ReportApi --> DB
    AssistantSvc --> KB
    GovSvc -.->|Read-Only SHA-256| ML
```

---

## 3. Environment Variables Reference

| Variable | Default / Example | Purpose |
|---|---|---|
| `DATABASE_URL` | Optional (e.g. `sqlite:///...` or `postgresql+psycopg://...`) | Overrides default local SQLite engine. Note: for PostgreSQL, install `psycopg[binary]` in `backend/venv` (not bundled by default in offline SQLite mode). |
| `VITAGUARD_DB_PATH` | `vitaguard.db` (or `presentation/vitaguard_presentation.db`) | Relative or absolute SQLite DB path when `DATABASE_URL` is unset. |
| `VITAGUARD_APPLY_PHASE2_SCHEMA` | `1` for presentation/demo DBs | Initializes additive Phase 2 clinical coordination tables on startup. |
| `JWT_SECRET` | Loaded from `backend/.env` (`>= 32` chars) | HS256 JWT signing key validated fail-closed by `backend/app/security_config.py`. |
| `CORS_ORIGINS` | `http://127.0.0.1:5173,http://localhost:5173` | Allowed frontend origins (explicit allowlist). |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000` (or `http://127.0.0.1:8015` in demo mode) | Frontend Axios API base URL. |
| `GOOGLE_CLIENT_ID` | Optional | Enables Google OAuth sign-in if configured for the active localhost origin. |

---

## 4. CareNexa AI REST API Reference (14 New Endpoints)

All endpoints are mounted under `/api` via `backend/app/routes/carenexa.py`:

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `POST` | `/api/action-plans/preview` | Public | Stateless deterministic educational checklist preview for guest DiaBD/WHO checks (returns `HTTP 410` for `pima`/`cleveland`). |
| `POST` | `/api/patient/action-plans/generate` | Patient JWT | Generates & saves a bilingual action plan from a saved Bangladesh screening (`screening_id` optional -> defaults to latest). |
| `GET` | `/api/patient/action-plans/current` | Patient JWT | Returns latest saved action plan with progress counts (`completed`, `total`, `percent`). |
| `PATCH` | `/api/patient/action-plans/items/{item_id}` | Patient JWT | Toggles checklist item completion and persists timestamp. |
| `GET` | `/api/patient/reminders` | Patient JWT | Dispatches due reminders to in-app notifications (`newly_due`) and returns preferences + reminder list. |
| `PUT` | `/api/patient/reminders/preferences` | Patient JWT | Updates opt-in consent, browser notification toggle, category toggles, and recheck interval (revoking cancels pending reminders). |
| `POST` | `/api/patient/reminders` | Patient JWT | Schedules a manual reminder (returns `HTTP 400` if user has not opted in). |
| `PATCH` | `/api/patient/reminders/{reminder_id}` | Patient JWT | Marks a reminder `completed` or `cancelled`. |
| `GET` | `/api/patient/reminders/{reminder_id}/ics` | Patient JWT | Downloads an offline RFC 5545 `.ics` calendar file for the reminder. |
| `GET` | `/api/reports/screening/{record_id}` | Patient (owner) / Authorized Doctor / Admin | Generates structured bilingual PDF payload with TreeSHAP, model SHA-256, action plan & doctor notes (excludes synthetic demos; omits patient email for doctors). |
| `GET` | `/api/reports/summary` | Patient JWT | Generates unified bilingual summary report payload listing DiaBD and WHO pathways separately. |
| `GET` | `/api/patient/insights` | Patient JWT | Returns separate DiaBD trend, WHO CVD history, BMI/BP vitals, action plan progress, reminders, appointments (`merged_composite_score: false`, archived legacy excluded). |
| `GET` | `/api/assistant/suggestions` | Public | Returns bilingual starter health education questions (`external_ai_called: false`). |
| `POST` | `/api/assistant/ask` | Public | Grounded Bengali/English Q&A with Emergency Red-Flag Gate, Clinical Refusal Gate, BM25 retrieval over 39 verified articles, and fail-closed fallback. |
| `GET` | `/api/ai/governance` | Public (Read-Only) | Public transparency endpoint with live on-disk SHA-256 checks, 7-model registry, verified error counts, and dataset provenance. (`/api/admin/ai-governance` remains Admin-only.) |

---

## 5. Local Installation, Run & Automated Testing Commands

### Standard Local Development (PowerShell)
```powershell
# Terminal 1 — Backend API (http://127.0.0.1:8000)
Set-Location backend
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000

# Terminal 2 — Frontend Web UI (http://127.0.0.1:5173)
Set-Location frontend
npm.cmd run dev
```

### Isolated Offline Competition Demo (Synthetic DB Only — Ports `8015` / `5175`)
```powershell
.\start-demo-presentation.bat
```

### Run All 14 Isolated Backend Test Suites (75 Tests)
```powershell
$py = "backend\venv\Scripts\python.exe"
Get-ChildItem backend\tests\test_*.py | Sort-Object Name | ForEach-Object {
    & $py -m unittest $_.FullName
}
```

### Run ML Research Verification Suite (5 Tests)
```powershell
Set-Location ML_Research\ML_Engineering_Optimization
..\..\backend\venv\Scripts\python.exe -m unittest test_research.py
```

### Run Frontend Production Build
```powershell
Set-Location frontend
npm.cmd run build
```

---

## 6. Five-Minute Competition Demonstration Script (Dr. M I Patwari National Fest 2027)

1. **0:00–0:45 — CareNexa AI Identity & Ethical Foundation (`/`):**
   - Open CareNexa AI on desktop in Bengali (`বাংলা`), toggle to `EN`, highlight the always-visible non-diagnostic warning banner (`NOT SUBMITTED — NOT APPROVED — NO RECRUITMENT AUTHORIZED`), the 4-Pathway Explorer, and the South Asian BMI calculator.
   - Clarify transparently: CareNexa AI builds on the AIBC 26 VitaGuard AI research baseline and earlier qualitative MBBS feedback (explicitly **not** clinical validation).
2. **0:45–1:50 — Non-Lab Screening + TreeSHAP + Deterministic Action Planner (`/bangladesh`):**
   - Sign in as the synthetic demo patient. Click **"Synthetic Preset: Elevated"** on DiaBD (point out it populates fields without auto-submitting).
   - Check explicit consent and run DiaBD screening -> show `0–100` screening index against the active `0.51` cutoff, local signed **TreeSHAP** bars, and the embedded **Smart Health Action Planner** generating bilingual, rule-transparent preparation items with verified article links (zero drug prescriptions).
3. **1:50–2:45 — Bilingual PDF Report & Unified Health Insights (`/dashboard`):**
   - Click **"Bilingual PDF Report"** -> show CareNexa AI letterhead, Report ID, TreeSHAP chart, Model SHA-256 provenance, DiaBD `11.59%` precision / `290` FP / `27` FN disclosure, and toggle **বাংলা / English** live inside the report modal.
   - Open `/dashboard` Overview -> show the **Unified Health Insight Dashboard** charting DiaBD (`51` cutoff), BP, and BMI separately from WHO CVD (never merging incompatible scores, excluding archived Pima/Cleveland), plus consent-based **Reminders** (`/dashboard?section=reminders`) with opt-in toggle, offline `.ics` download, and instant consent revocation.
4. **2:45–3:50 — Grounded Bengali Health Assistant (`/assistant`):**
   - Ask a Bengali question (e.g., *"বাসায় সঠিকভাবে ব্লাড প্রেসার মাপার নিয়ম কী?"*) -> show grounded Bengali answer with numbered `[1]`–`[3]` internal citations and `Zero External AI` badge.
   - Trigger the **Emergency Red-Flag Gate** (*"আমার হঠাৎ তীব্র বুকে ব্যথা ও শ্বাসকষ্ট হচ্ছে"*) -> immediate `999` / Emergency Hospital card.
   - Trigger the **Prescription Refusal Gate** (*"ডায়াবেটিসের ওষুধের ডোজ লিখে দিন"*) -> safe refusal without naming drug doses.
   - Ask an out-of-scope query (*"মঙ্গল গ্রহে আবহাওয়া কেমন?"*) -> fail-closed refusal without hallucination.
5. **3:50–5:00 — AI Governance Dashboard & Live SHA-256 Integrity (`/governance`):**
   - Show live on-disk **`9/9 Artifacts MATCH`** SHA-256 verification, full **7-model registry** (including 3 frozen offline spline candidates), **DiaBD** `11.59%` precision / `290` FP / `27` FN / younger-adult `13/53`, **WHO** `700/700`, **Pima & Cleveland `HTTP 410`** quarantines, and **`NOT VERIFIED`** dataset redistribution provenance. Close on the ethical roadmap for formal BMRC/DGHS external clinical validation.
