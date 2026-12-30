"""Deterministic, bilingual Smart Health Action Planner for CareNexa AI.

Generates transparent, educational preparation checklists from permitted
Bangladesh DiaBD or WHO South Asia CVD screening records.
NEVER diagnoses diseases, NEVER prescribes medicines or doses, and
NEVER accepts quarantined synthetic-only Pima or Cleveland demo profiles.
"""

from __future__ import annotations

import json
from datetime import datetime
from typing import Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.models import ActionPlan, ActionPlanItem, AuditLog, BangladeshScreeningRecord

RULE_VERSION = "carenexa.action.v1"

DISCLAIMER_EN = (
    "Educational Preparation Checklist Only — NOT medical advice, NOT a clinical diagnosis, "
    "and NOT a prescription. Never start, stop, or adjust any medicine based on screening scores. "
    "Consult a qualified doctor for laboratory confirmation and clinical care."
)
DISCLAIMER_BN = (
    "এটি শুধুমাত্র শিক্ষামূলক প্রস্তুতি তালিকা — চিকিৎসকের পরামর্শ, রোগ নির্ণয় বা প্রেসক্রিপশন নয়। "
    "স্ক্রিনিং ফলের ওপর ভিত্তি করে নিজে নিজে কোনো ওষুধ শুরু, বন্ধ বা মাত্রা পরিবর্তন করবেন না। "
    "নিশ্চিত পরীক্ষার জন্য নিবন্ধিত চিকিৎসকের পরামর্শ নিন।"
)


def _parse_shap(explanation_json: Optional[str]) -> list[dict]:
    if not explanation_json:
        return []
    try:
        data = json.loads(explanation_json)
        return data if isinstance(data, list) else []
    except Exception:
        return []


def _top_positive_drivers(shap_rows: list[dict]) -> set[str]:
    drivers = set()
    for row in shap_rows:
        val = row.get("shap", row.get("importance", 0))
        try:
            if float(val) > 0:
                drivers.add(str(row.get("feature") or "").strip().lower())
        except Exception:
            continue
    return drivers


def build_deterministic_plan_spec(
    *,
    pathway: str,
    age: Optional[int] = None,
    bmi: Optional[float] = None,
    systolic_bp: Optional[float] = None,
    diastolic_bp: Optional[float] = None,
    family_diabetes: Optional[int] = None,
    smoker: Optional[int] = None,
    flagged: Optional[bool] = None,
    screening_score_index: Optional[float] = None,
    risk_band: Optional[str] = None,
    shap_rows: Optional[list[dict]] = None,
) -> dict:
    """Pure deterministic educational rule evaluator (zero LLM, zero prescriptions)."""
    norm_pathway = (pathway or "general").strip().lower()
    if norm_pathway in {"pima", "cleveland", "diabetes", "heart"}:
        raise HTTPException(
            status_code=410,
            detail={
                "code": "SYNTHETIC_DEMO_NOT_ELIGIBLE_FOR_ACTION_PLAN",
                "message": "Pima and Cleveland models are synthetic research demos only and cannot generate personal health action plans.",
            },
        )
    if norm_pathway not in {"diabd", "who_chart", "general"}:
        raise HTTPException(status_code=400, detail="Unsupported pathway for action planner.")

    pos_drivers = _top_positive_drivers(shap_rows or [])
    items: list[dict] = []

    if norm_pathway == "diabd":
        score_str = f"{screening_score_index:.1f}/100" if screening_score_index is not None else "recorded"
        if flagged:
            risk_summary_en = (
                f"DiaBD Experimental Screening Index ({score_str}, cutoff 51%): Elevated index. "
                "Because DiaBD has low precision (11.59%, 290 false alarms on locked test), most flags are not diabetes — "
                "use this checklist to prepare for a confirmatory doctor visit."
            )
            risk_summary_bn = (
                f"DiaBD পরীক্ষামূলক স্ক্রিনিং সূচক ({score_str}, কাটঅফ ৫১%): উচ্চ সূচক। "
                "লকড টেস্টে এর প্রিসিশন কম (১১.৫৯%, ২৯০টি ভুল অ্যালার্ম), তাই উচ্চ সূচক মানেই ডায়াবেটিস নয় — "
                "নিশ্চিত পরীক্ষার জন্য ডাক্তারের সাথে দেখা করার প্রস্তুতি নিন।"
            )
            items.append({
                "category": "clinician_prep",
                "priority": "high",
                "title_en": "Schedule a Doctor Visit to Discuss Confirmatory Glucose Lab Tests",
                "title_bn": "নিশ্চিত রক্তের সুগার পরীক্ষার জন্য ডাক্তারের সাথে পরামর্শের সময় নিন",
                "detail_en": "Ask a qualified doctor whether Fasting Plasma Glucose (FPG) or HbA1c testing is appropriate for you. Bring your screening printout and symptom notes.",
                "detail_bn": "খালি পেটে রক্তের সুগার (FPG) বা HbA1c পরীক্ষা করা প্রয়োজন কি না তা নিবন্ধিত চিকিৎসকের কাছে জানুন। স্ক্রিনিং রিপোর্টটি সাথে রাখুন।",
                "rule_reason_en": "Triggered because DiaBD screening index reached or exceeded the active 51% (0.51) cutoff.",
                "rule_reason_bn": "DiaBD স্ক্রিনিং সূচক সক্রিয় ৫১% (০.৫১) কাটঅফ বা তার উপরে থাকায় এটি যুক্ত হয়েছে।",
                "linked_article_id": "diabetes-lab-preparation",
                "linked_route": "/dashboard?section=appointments",
            })
        else:
            risk_summary_en = (
                f"DiaBD Experimental Screening Index ({score_str}, cutoff 51%): Below active cutoff. "
                "A lower index never guarantees absence of diabetes (27 of 65 cases were missed on locked test, and younger adults <=40 had lower detection in offline research)."
            )
            risk_summary_bn = (
                f"DiaBD পরীক্ষামূলক স্ক্রিনিং সূচক ({score_str}, কাটঅফ ৫১%): কাটঅফের নিচে। "
                "কম সূচক মানেই ঝুঁকিমুক্ত নয় (লকড টেস্টে ৬৫ জনের মধ্যে ২৭ জন মিস হয়েছিল এবং <=৪০ বছর বয়সীদের শনাক্তকরণ হার কম ছিল)।"
            )
            items.append({
                "category": "clinician_prep",
                "priority": "standard",
                "title_en": "Keep Routine Preventive Checkups Despite a Lower Screening Index",
                "title_bn": "স্কোর কম হলেও নিয়মিত স্বাস্থ্য পরীক্ষা বজায় রাখুন",
                "detail_en": "If you notice frequent thirst, urination, fatigue, or unexplained weight loss, consult a clinician promptly regardless of this score.",
                "detail_bn": "অতিরিক্ত তৃষ্ণা, বারবার প্রস্রাব, ক্লান্তি বা হঠাৎ ওজন কমে গেলে এই স্কোর কম হলেও দেরি না করে ডাক্তারের পরামর্শ নিন।",
                "rule_reason_en": "Standard safety rule reminding users that screening models can produce false negatives.",
                "rule_reason_bn": "স্ক্রিনিং মডেলে মিস কেস (False Negative) হতে পারে — তাই সাধারণ সতর্কতা হিসেবে যুক্ত হয়েছে।",
                "linked_article_id": "screening-not-diagnosis",
                "linked_route": "/knowledge/articles/screening-not-diagnosis",
            })
    elif norm_pathway == "who_chart":
        band_norm = (risk_band or "").lower()
        elevated_who = band_norm in {"10_to_20", "20_to_30", "30_or_more", "over_30"}
        risk_summary_en = (
            f"WHO South Asia 10-Year Non-Lab Chart Band ({risk_band or 'recorded'}): "
            "Published population chart lookup for ages 40–74 without prior heart attack or stroke. Not a clinical diagnosis."
        )
        risk_summary_bn = (
            f"WHO দক্ষিণ এশিয়া ১০ বছরের হৃদঝুঁকি ছক ({risk_band or 'সংরক্ষিত'}): "
            "৪০–৭৪ বছর বয়সীদের (যাদের আগে হার্ট অ্যাটাক/স্ট্রোক হয়নি) জন্য প্রকাশিত ছক — এটি রোগ নির্ণয় নয়।"
        )
        items.append({
            "category": "clinician_prep",
            "priority": "high" if elevated_who else "standard",
            "title_en": "Prepare for a Cardiovascular Risk Review with a Physician",
            "title_bn": "হৃদস্বাস্থ্য পর্যালোচনার জন্য চিকিৎসকের সাথে আলোচনার প্রস্তুতি নিন",
            "detail_en": "Bring your blood pressure log, smoking history, and family history so a clinician can decide if lipid profile, ECG, or blood glucose testing is needed.",
            "detail_bn": "আপনার রক্তচাপের তালিকা, ধূমপানের অভ্যাস ও পারিবারিক ইতিহাস লিখে নিন — ডাক্তার প্রয়োজনে লিপিড প্রোফাইল, ইসিজি বা সুগার পরীক্ষার পরামর্শ দেবেন।",
            "rule_reason_en": (
                "Prioritized because WHO South Asia 10-year risk band is >=10%."
                if elevated_who
                else "Routine preventive heart-checkup preparation for adults aged 40–74."
            ),
            "rule_reason_bn": (
                "WHO ১০ বছরের হৃদঝুঁকি ব্যান্ড >=১০% হওয়ায় অগ্রাধিকার দেওয়া হয়েছে।"
                if elevated_who
                else "৪০–৭৪ বছর বয়সীদের নিয়মিত হৃদস্বাস্থ্য সচেতনতার অংশ হিসেবে যুক্ত হয়েছে।"
            ),
            "linked_article_id": "cardio-health",
            "linked_route": "/dashboard?section=appointments",
        })
    else:
        risk_summary_en = "General Preventive Health Preparation Plan — bilingual educational checklist before your next clinic visit."
        risk_summary_bn = "সাধারণ প্রতিরোধমূলক স্বাস্থ্য প্রস্তুতি তালিকা — পরবর্তী ডাক্তার দেখানোর আগে করণীয়।"
        items.append({
            "category": "clinician_prep",
            "priority": "standard",
            "title_en": "Prepare Questions & Symptom Notes Before Your Next Clinic Visit",
            "title_bn": "ডাক্তার দেখানোর আগে প্রশ্ন ও লক্ষণগুলো লিখে রাখুন",
            "detail_en": "List any ongoing symptoms, family diabetes/heart history, and current prescriptions (bring the actual strips or doctor slip).",
            "detail_bn": "বর্তমান উপসর্গ, পরিবারে ডায়াবেটিস বা হৃদরোগের ইতিহাস এবং চলমান ওষুধের প্রেসক্রিপশন একসাথে গুছিয়ে নিন।",
            "rule_reason_en": "General appointment-preparation rule for preventive care.",
            "rule_reason_bn": "নিয়মিত স্বাস্থ্য পরীক্ষার প্রস্তুতির সাধারণ নিয়ম।",
            "linked_article_id": "annual-preventive-checklist",
            "linked_route": "/knowledge/articles/annual-preventive-checklist",
        })

    # Rule: Elevated Blood Pressure or BP SHAP driver
    bp_elevated = (systolic_bp is not None and systolic_bp >= 130) or (diastolic_bp is not None and diastolic_bp >= 85)
    bp_shap = bool(pos_drivers & {"systolic_bp", "diastolic_bp", "high_bp", "mean_arterial_pressure", "pulse_pressure"})
    if bp_elevated or bp_shap:
        items.append({
            "category": "measurement",
            "priority": "high" if (systolic_bp and systolic_bp >= 140) or (diastolic_bp and diastolic_bp >= 90) else "standard",
            "title_en": "Keep a 7-Day Resting Home Blood Pressure Log",
            "title_bn": "৭ দিনের বিশ্রামকালীন রক্তচাপের (BP) লিখিত লগ রাখুন",
            "detail_en": "Sit calmly for 5 minutes with back supported and cuff at heart level before measuring morning and evening readings to share with your doctor.",
            "detail_bn": "সকালে ও সন্ধ্যায় ৫ মিনিট শান্ত হয়ে বসে, বাহু হার্টের সমান্তরালে রেখে প্রেশার মেপে লিখে রাখুন এবং ডাক্তারকে দেখান।",
            "rule_reason_en": "Triggered by elevated blood pressure reading (>=130/85 mmHg) or positive blood-pressure TreeSHAP contribution.",
            "rule_reason_bn": "রক্তচাপের মান >=১৩০/৮৫ বা TreeSHAP-এ রক্তচাপের প্রভাব বেশি থাকায় যুক্ত হয়েছে।",
            "linked_article_id": "bp-home-log-guide",
            "linked_route": "/devices",
        })

    # Rule: South Asian BMI >= 23.0 or positive BMI SHAP driver
    if (bmi is not None and bmi >= 23.0) or ("bmi" in pos_drivers):
        items.append({
            "category": "lifestyle_education",
            "priority": "standard",
            "title_en": "Review South Asian Plate Balance & Everyday Walking Education",
            "title_bn": "দেশীয় খাবারের সুষম থালা ও দৈনন্দিন হাঁটার সহজ গাইড পড়ুন",
            "detail_en": "South Asian metabolic cutoffs begin at BMI >= 23.0. Learn practical Bangladeshi meal-portion habits, hidden salt/sugar awareness, and gentle daily walking ideas.",
            "detail_bn": "দক্ষিণ এশীয় মানদণ্ডে বিএমআই >= ২৩.০ হলে বাড়তি সচেতনতা দরকার। ভাত-সবজি-ডালের সুষম ভাগ, লবণ-চিনি কমানো ও নিয়মিত হাঁটার সহজ নিয়ম জানুন।",
            "rule_reason_en": "Triggered by South Asian BMI threshold (>=23.0 kg/m²) or positive BMI TreeSHAP shift.",
            "rule_reason_bn": "দক্ষিণ এশীয় বিএমআই সীমা (>=২৩.০) বা TreeSHAP-এ বিএমআইয়ের প্রভাব থাকায় যুক্ত হয়েছে।",
            "linked_article_id": "diabetes-south-asia-bmi",
            "linked_route": "/knowledge/articles/nutrition-note",
        })

    # Rule: Family diabetes history
    if family_diabetes == 1 or ("family_diabetes" in pos_drivers):
        items.append({
            "category": "measurement",
            "priority": "standard",
            "title_en": "Learn Accurate Blood Glucose Testing & Lab Fasting Rules",
            "title_bn": "খালি পেটে সুগার ও HbA1c পরীক্ষার সঠিক প্রস্তুতি জানুন",
            "detail_en": "A recorded family history increases the value of periodic physician-ordered glucose checks. Review fasting water/meal preparation rules before any lab visit.",
            "detail_bn": "পরিবারে ডায়াবেটিসের ইতিহাস থাকলে ডাক্তারের পরামর্শে নিয়মিত সুগার পরীক্ষা জরুরি। ল্যাবে যাওয়ার আগে খালি পেটে থাকার নিয়ম জেনে নিন।",
            "rule_reason_en": "Triggered because family diabetes history was recorded as Yes.",
            "rule_reason_bn": "পরিবারে ডায়াবেটিসের ইতিহাস 'হ্যাঁ' নির্বাচিত হওয়ায় যুক্ত হয়েছে।",
            "linked_article_id": "diabetes-education",
            "linked_route": "/knowledge/articles/diabetes-lab-preparation",
        })

    # Rule: Tobacco / Smoking exposure (WHO chart)
    if smoker == 1:
        items.append({
            "category": "lifestyle_education",
            "priority": "high",
            "title_en": "Explore Tobacco & Smokeless Tobacco (Jorda/Gul) Heart-Risk Education",
            "title_bn": "ধূমপান ও তামাক (জর্দা/গুল) ছাড়ার স্বাস্থ্য-তথ্য পড়ুন",
            "detail_en": "Smoking is a major modifiable driver on the WHO South Asia cardiovascular chart. Discuss evidence-based cessation support with a doctor.",
            "detail_bn": "WHO দক্ষিণ এশিয়া চার্টে ধূমপান হৃদঝুঁকির বড় কারণ। ধূমপান বা জর্দা ছাড়ার নিরাপদ উপায় নিয়ে চিকিৎসকের সাথে কথা বলুন।",
            "rule_reason_en": "Triggered because smoking status was recorded on the WHO chart check.",
            "rule_reason_bn": "WHO চার্টে ধূমপানের তথ্য যুক্ত থাকায় এটি দেখানো হয়েছে।",
            "linked_article_id": "tobacco-betel-sleep-stress",
            "linked_route": "/knowledge/articles/tobacco-betel-sleep-stress",
        })

    # Rule: Always include medication-safety & emergency red-flag education
    items.append({
        "category": "warning_signs",
        "priority": "standard",
        "title_en": "Know Emergency Warning Signs & Medication Safety Boundaries",
        "title_bn": "জরুরি লক্ষণ চিনুন এবং নিজে ওষুধ পরিবর্তন না করার নিয়ম মানুন",
        "detail_en": "Skip online tools and seek immediate hospital care for chest pain/pressure, sudden shortness of breath, facial droop, slurred speech, or fainting. Never change prescribed doses without your doctor.",
        "detail_bn": "বুকে ব্যথা/চাপ, হঠাৎ শ্বাসকষ্ট, মুখ বেঁকে যাওয়া, কথা জড়িয়ে যাওয়া বা অজ্ঞান হয়ে গেলে অনলাইন টুল বাদ দিয়ে সাথে সাথে হাসপাতালে যান। ডাক্তার ছাড়া ওষুধের মাত্রা বদলাবেন না।",
        "rule_reason_en": "Mandatory healthcare-ethics safety item included on every CareNexa AI educational plan.",
        "rule_reason_bn": "স্বাস্থ্য নৈতিকতার বাধ্যতামূলক নিরাপত্তা নির্দেশনা হিসেবে প্রতিটি পরিকল্পনায় যুক্ত।",
        "linked_article_id": "cardio-warning-signs",
        "linked_route": "/knowledge/articles/cardio-warning-signs",
    })

    return {
        "pathway": norm_pathway,
        "rule_version": RULE_VERSION,
        "risk_summary_en": risk_summary_en,
        "risk_summary_bn": risk_summary_bn,
        "disclaimer_en": DISCLAIMER_EN,
        "disclaimer_bn": DISCLAIMER_BN,
        "items": items,
    }


def serialize_plan(plan: ActionPlan, lang: str = "en") -> dict:
    is_bn = str(lang or "").lower().startswith("bn")
    ordered_items = sorted(plan.items, key=lambda it: (0 if it.priority == "high" else 1, it.id))
    completed = sum(1 for it in ordered_items if it.is_completed == 1)
    total = len(ordered_items)
    return {
        "id": plan.id,
        "source_screening_id": plan.source_screening_id,
        "pathway": plan.pathway,
        "rule_version": plan.rule_version,
        "educational_only": True,
        "not_medical_advice": True,
        "risk_summary": plan.risk_summary_bn if is_bn else plan.risk_summary_en,
        "risk_summary_en": plan.risk_summary_en,
        "risk_summary_bn": plan.risk_summary_bn,
        "disclaimer": plan.disclaimer_bn if is_bn else plan.disclaimer_en,
        "disclaimer_en": plan.disclaimer_en,
        "disclaimer_bn": plan.disclaimer_bn,
        "progress": {
            "completed": completed,
            "total": total,
            "percent": round((completed / total) * 100) if total else 0,
        },
        "created_at": plan.created_at.isoformat() if plan.created_at else None,
        "items": [
            {
                "id": it.id,
                "category": it.category,
                "priority": it.priority,
                "title": it.title_bn if is_bn else it.title_en,
                "title_en": it.title_en,
                "title_bn": it.title_bn,
                "detail": it.detail_bn if is_bn else it.detail_en,
                "detail_en": it.detail_en,
                "detail_bn": it.detail_bn,
                "rule_reason": it.rule_reason_bn if is_bn else it.rule_reason_en,
                "rule_reason_en": it.rule_reason_en,
                "rule_reason_bn": it.rule_reason_bn,
                "linked_article_id": it.linked_article_id,
                "linked_route": it.linked_route,
                "is_completed": bool(it.is_completed),
                "completed_at": it.completed_at.isoformat() if it.completed_at else None,
            }
            for it in ordered_items
        ],
    }


def generate_and_save_plan_for_patient(
    db: Session,
    user_id: int,
    screening_id: Optional[int] = None,
    lang: str = "en",
) -> dict:
    """Create and persist a deterministic educational action plan for a signed-in patient."""
    screening: Optional[BangladeshScreeningRecord] = None
    if screening_id is not None:
        screening = (
            db.query(BangladeshScreeningRecord)
            .filter(BangladeshScreeningRecord.id == screening_id, BangladeshScreeningRecord.user_id == user_id)
            .first()
        )
        if not screening:
            raise HTTPException(status_code=404, detail="Saved Bangladesh screening not found on your account.")
    else:
        screening = (
            db.query(BangladeshScreeningRecord)
            .filter(BangladeshScreeningRecord.user_id == user_id)
            .order_by(BangladeshScreeningRecord.id.desc())
            .first()
        )

    if screening is not None:
        spec = build_deterministic_plan_spec(
            pathway=screening.pathway,
            age=screening.age,
            bmi=screening.bmi,
            systolic_bp=screening.systolic_bp,
            diastolic_bp=screening.diastolic_bp,
            family_diabetes=screening.family_diabetes,
            smoker=screening.smoker,
            flagged=bool(screening.flagged),
            screening_score_index=screening.screening_score_index,
            risk_band=screening.risk_band,
            shap_rows=_parse_shap(screening.explanation_json),
        )
    else:
        spec = build_deterministic_plan_spec(pathway="general")

    plan = ActionPlan(
        user_id=user_id,
        source_screening_id=screening.id if screening else None,
        pathway=spec["pathway"],
        rule_version=spec["rule_version"],
        risk_summary_en=spec["risk_summary_en"],
        risk_summary_bn=spec["risk_summary_bn"],
        disclaimer_en=spec["disclaimer_en"],
        disclaimer_bn=spec["disclaimer_bn"],
        created_at=datetime.utcnow(),
    )
    db.add(plan)
    db.flush()

    for raw in spec["items"]:
        db.add(
            ActionPlanItem(
                plan_id=plan.id,
                user_id=user_id,
                category=raw["category"],
                priority=raw["priority"],
                title_en=raw["title_en"],
                title_bn=raw["title_bn"],
                detail_en=raw["detail_en"],
                detail_bn=raw["detail_bn"],
                rule_reason_en=raw["rule_reason_en"],
                rule_reason_bn=raw["rule_reason_bn"],
                linked_article_id=raw["linked_article_id"],
                linked_route=raw["linked_route"],
                is_completed=0,
                created_at=datetime.utcnow(),
            )
        )

    db.add(
        AuditLog(
            user_id=user_id,
            action="ACTION_PLAN_GENERATED",
            details=f"plan_id={plan.id};pathway={plan.pathway};items={len(spec['items'])}",
        )
    )
    db.commit()
    db.refresh(plan)
    return serialize_plan(plan, lang)
