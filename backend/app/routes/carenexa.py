"""CareNexa AI Core Upgrade API Router.

Exposes:
  1. Smart Health Action Planner (/api/patient/action-plans/*, /api/action-plans/preview)
  2. Consent-Based Automated Follow-Up & Reminders (/api/patient/reminders/*)
  3. Bilingual PDF Health Report Payload Generator (/api/reports/screening/{record_id}, /api/reports/summary)
  4. Unified Health Insight Dashboard (/api/patient/insights)
  5. Grounded Bengali Health Assistant (/api/assistant/ask, /api/assistant/suggestions)
  6. Public Read-Only AI Governance Dashboard (/api/ai/governance)
"""

from __future__ import annotations

import json
from datetime import datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import age_from_iso, get_current_user
from app.database.database import get_db
from app.models.models import (
    ActionPlan,
    ActionPlanItem,
    Appointment,
    AuditLog,
    BangladeshScreeningRecord,
    CardioPredictionRecord,
    ClinicalGuideline,
    FollowUpReminder,
    PredictionRecord,
    User,
)
from app.services.action_planner import (
    build_deterministic_plan_spec,
    generate_and_save_plan_for_patient,
    serialize_plan,
)
from app.services.bengali_assistant import ask_grounded_assistant, starter_questions
from app.services.care_access import doctor_can_access_patient
from app.services.intelligence import governance_snapshot
from app.services.lineage import pathway_lineage
from app.services.reminders import (
    build_ics_event,
    create_reminder,
    dispatch_due_reminders,
    get_or_default_preferences,
    serialize_reminder,
    update_reminder_preferences,
)

router = APIRouter(tags=["CareNexa AI Upgrades"])


def _require_patient(user: Optional[User]) -> User:
    if not user or (user.role or "").lower() != "patient" or getattr(user, "is_active", 1) == 0:
        raise HTTPException(status_code=403, detail="Active patient account required.")
    return user


# =====================================================================
# 1. SMART HEALTH ACTION PLANNER
# =====================================================================
class GeneratePlanPayload(BaseModel):
    screening_id: Optional[int] = None
    lang: Optional[str] = "en"


class PreviewPlanPayload(BaseModel):
    pathway: str = "diabd"
    age: Optional[int] = Field(default=None, ge=13, le=120)
    bmi: Optional[float] = Field(default=None, ge=10, le=70)
    systolic_bp: Optional[float] = Field(default=None, ge=60, le=260)
    diastolic_bp: Optional[float] = Field(default=None, ge=40, le=160)
    family_diabetes: Optional[int] = Field(default=None, ge=0, le=1)
    smoker: Optional[int] = Field(default=None, ge=0, le=1)
    flagged: Optional[bool] = None
    screening_score_index: Optional[float] = None
    risk_band: Optional[str] = None
    shap: Optional[list[dict]] = None
    lang: Optional[str] = "en"


class ToggleItemPayload(BaseModel):
    is_completed: bool


@router.post("/action-plans/preview")
def preview_action_plan(payload: PreviewPlanPayload):
    spec = build_deterministic_plan_spec(
        pathway=payload.pathway,
        age=payload.age,
        bmi=payload.bmi,
        systolic_bp=payload.systolic_bp,
        diastolic_bp=payload.diastolic_bp,
        family_diabetes=payload.family_diabetes,
        smoker=payload.smoker,
        flagged=payload.flagged,
        screening_score_index=payload.screening_score_index,
        risk_band=payload.risk_band,
        shap_rows=payload.shap,
    )
    is_bn = str(payload.lang or "").lower().startswith("bn")
    return {
        "saved": False,
        "educational_only": True,
        "not_medical_advice": True,
        "pathway": spec["pathway"],
        "rule_version": spec["rule_version"],
        "risk_summary": spec["risk_summary_bn"] if is_bn else spec["risk_summary_en"],
        "risk_summary_en": spec["risk_summary_en"],
        "risk_summary_bn": spec["risk_summary_bn"],
        "disclaimer": spec["disclaimer_bn"] if is_bn else spec["disclaimer_en"],
        "disclaimer_en": spec["disclaimer_en"],
        "disclaimer_bn": spec["disclaimer_bn"],
        "items": [
            {
                **it,
                "title": it["title_bn"] if is_bn else it["title_en"],
                "detail": it["detail_bn"] if is_bn else it["detail_en"],
                "rule_reason": it["rule_reason_bn"] if is_bn else it["rule_reason_en"],
                "is_completed": False,
            }
            for it in spec["items"]
        ],
    }


@router.post("/patient/action-plans/generate")
def generate_patient_action_plan(
    payload: GeneratePlanPayload,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user),
):
    user = _require_patient(current_user)
    return generate_and_save_plan_for_patient(
        db,
        user.id,
        screening_id=payload.screening_id,
        lang=payload.lang or "en",
    )


@router.get("/patient/action-plans/current")
def get_current_action_plan(
    lang: str = "en",
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user),
):
    user = _require_patient(current_user)
    plan = (
        db.query(ActionPlan)
        .filter(ActionPlan.user_id == user.id)
        .order_by(ActionPlan.id.desc())
        .first()
    )
    history_count = db.query(ActionPlan).filter(ActionPlan.user_id == user.id).count()
    return {
        "has_plan": plan is not None,
        "plans_count": history_count,
        "plan": serialize_plan(plan, lang) if plan else None,
    }


@router.patch("/patient/action-plans/items/{item_id}")
def toggle_action_plan_item(
    item_id: int,
    payload: ToggleItemPayload,
    lang: str = "en",
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user),
):
    user = _require_patient(current_user)
    item = (
        db.query(ActionPlanItem)
        .filter(ActionPlanItem.id == item_id, ActionPlanItem.user_id == user.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Checklist item not found.")
    item.is_completed = 1 if payload.is_completed else 0
    item.completed_at = datetime.utcnow() if payload.is_completed else None
    db.commit()
    plan = db.query(ActionPlan).filter(ActionPlan.id == item.plan_id).first()
    return {
        "item_id": item.id,
        "is_completed": bool(item.is_completed),
        "plan": serialize_plan(plan, lang) if plan else None,
    }


# =====================================================================
# 2. CONSENT-BASED AUTOMATED FOLLOW-UP & REMINDERS
# =====================================================================
class ReminderPreferencesPayload(BaseModel):
    opted_in: bool
    browser_notifications_enabled: Optional[bool] = None
    measurement_reminders: Optional[bool] = None
    appointment_reminders: Optional[bool] = None
    education_reminders: Optional[bool] = None
    recheck_interval_days: Optional[int] = Field(default=None, ge=7, le=180)


class CreateReminderPayload(BaseModel):
    category: str = "measurement"
    title_en: str
    title_bn: Optional[str] = None
    body_en: str
    body_bn: Optional[str] = None
    due_at: Optional[str] = None
    due_in_days: Optional[int] = Field(default=None, ge=0, le=365)
    link: Optional[str] = "/dashboard"


class UpdateReminderStatusPayload(BaseModel):
    status: str  # "completed" | "cancelled"


@router.get("/patient/reminders")
def list_patient_reminders(
    lang: str = "en",
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user),
):
    user = _require_patient(current_user)
    newly_due = dispatch_due_reminders(db, user.id, lang=lang)
    rows = (
        db.query(FollowUpReminder)
        .filter(FollowUpReminder.user_id == user.id)
        .order_by(FollowUpReminder.due_at.asc(), FollowUpReminder.id.desc())
        .limit(60)
        .all()
    )
    return {
        "preferences": get_or_default_preferences(db, user.id),
        "newly_due": newly_due,
        "reminders": [serialize_reminder(row, lang) for row in rows],
    }


@router.put("/patient/reminders/preferences")
def save_reminder_preferences(
    payload: ReminderPreferencesPayload,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user),
):
    user = _require_patient(current_user)
    return update_reminder_preferences(
        db,
        user.id,
        opted_in=payload.opted_in,
        browser_notifications_enabled=payload.browser_notifications_enabled,
        measurement_reminders=payload.measurement_reminders,
        appointment_reminders=payload.appointment_reminders,
        education_reminders=payload.education_reminders,
        recheck_interval_days=payload.recheck_interval_days,
    )


@router.post("/patient/reminders")
def schedule_patient_reminder(
    payload: CreateReminderPayload,
    lang: str = "en",
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user),
):
    user = _require_patient(current_user)
    if payload.due_at:
        try:
            due = datetime.fromisoformat(payload.due_at.replace("Z", "+00:00")).replace(tzinfo=None)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid due_at ISO datetime.")
    else:
        days = payload.due_in_days if payload.due_in_days is not None else 7
        due = datetime.utcnow() + timedelta(days=days)

    row = create_reminder(
        db,
        user.id,
        category=payload.category,
        title_en=payload.title_en,
        title_bn=payload.title_bn or payload.title_en,
        body_en=payload.body_en,
        body_bn=payload.body_bn or payload.body_en,
        due_at=due,
        source_type="manual",
        link=payload.link or "/dashboard",
    )
    return serialize_reminder(row, lang)


@router.patch("/patient/reminders/{reminder_id}")
def update_reminder_status(
    reminder_id: int,
    payload: UpdateReminderStatusPayload,
    lang: str = "en",
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user),
):
    user = _require_patient(current_user)
    target_status = (payload.status or "").strip().lower()
    if target_status not in {"completed", "cancelled"}:
        raise HTTPException(status_code=400, detail="Reminder status must be completed or cancelled.")
    row = (
        db.query(FollowUpReminder)
        .filter(FollowUpReminder.id == reminder_id, FollowUpReminder.user_id == user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Reminder not found.")
    row.status = target_status
    if target_status == "completed":
        row.completed_at = datetime.utcnow()
    db.add(AuditLog(user_id=user.id, action="REMINDER_STATUS_UPDATED", details=f"reminder_id={row.id};status={target_status}"))
    db.commit()
    db.refresh(row)
    return serialize_reminder(row, lang)


@router.get("/patient/reminders/{reminder_id}/ics")
def download_reminder_ics(
    reminder_id: int,
    lang: str = "en",
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user),
):
    user = _require_patient(current_user)
    row = (
        db.query(FollowUpReminder)
        .filter(FollowUpReminder.id == reminder_id, FollowUpReminder.user_id == user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=404, detail="Reminder not found.")
    ics_text = build_ics_event(row, lang)
    return Response(
        content=ics_text.encode("utf-8"),
        media_type="text/calendar; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="carenexa-reminder-{row.id}.ics"',
            "Cache-Control": "private, no-store",
        },
    )


# =====================================================================
# 3. BILINGUAL PDF HEALTH REPORT PAYLOAD GENERATOR
# =====================================================================
def _can_access_patient_report(db: Session, viewer: User, patient_id: int) -> bool:
    role = (viewer.role or "").lower()
    if viewer.id == patient_id:
        return True
    if role == "admin":
        return True
    if role == "doctor" and doctor_can_access_patient(db, viewer, patient_id):
        return True
    return False


def _serialize_screening_for_report(row: BangladeshScreeningRecord) -> dict:
    try:
        expl = json.loads(row.explanation_json) if row.explanation_json else []
    except Exception:
        expl = []
    lineage_info = (pathway_lineage(row.pathway).get("pathways") or [{}])[0]
    is_diabd = row.pathway == "diabd"
    return {
        "record_id": row.id,
        "pathway": row.pathway,
        "pathway_title_en": "Bangladesh DiaBD Experimental Screening Index" if is_diabd else "WHO South Asia 10-Year Non-Lab CVD Chart",
        "pathway_title_bn": "বাংলাদেশ DiaBD পরীক্ষামূলক স্ক্রিনিং সূচক" if is_diabd else "WHO দক্ষিণ এশিয়া ১০ বছরের হৃদঝুঁকি ছক",
        "created_at": row.created_at.isoformat() if row.created_at else None,
        "inputs": {
            "age": row.age,
            "sex": row.sex,
            "bmi": row.bmi,
            "systolic_bp": row.systolic_bp,
            "diastolic_bp": row.diastolic_bp,
            "family_diabetes": row.family_diabetes,
            "smoker": row.smoker,
            "prior_cvd": row.prior_cvd,
        },
        "screening_score_index": round(row.screening_score_index, 1) if row.screening_score_index is not None else None,
        "threshold_percent": row.threshold_percent if is_diabd else None,
        "flagged": bool(row.flagged) if is_diabd else None,
        "risk_band": row.risk_band,
        "risk_label": row.risk_label,
        "explanations": expl,
        "model_provenance": {
            "engine": lineage_info.get("engine"),
            "artifact": lineage_info.get("artifact"),
            "artifact_sha256": lineage_info.get("artifact_sha256"),
            "shap_method": lineage_info.get("shap"),
            "version": "xgb-d9a921af71c2" if is_diabd else "chart-source-6571630535f8",
            "limitations_en": (
                "Uncalibrated experimental screening score (active cutoff 0.51). Locked test precision is 11.59% (290 false positives, 27 missed cases out of 65 positives). Not a clinical diagnosis."
                if is_diabd
                else "Published deterministic WHO South Asia chart for ages 40–74 without prior heart attack or stroke (700/700 cells consistency-verified; not ML accuracy or local clinical validation)."
            ),
            "limitations_bn": (
                "এটি একটি আনক্যালিব্রেটেড পরীক্ষামূলক স্ক্রিনিং সূচক (সক্রিয় কাটঅফ ০.৫১)। লকড টেস্টে প্রিসিশন ১১.৫৯% (২৯০টি ভুল অ্যালার্ম, ৬৫ জনের মধ্যে ২৭ জন মিস)। এটি রোগ নির্ণয় নয়।"
                if is_diabd
                else "৪০–৭৪ বছর বয়সীদের (আগে হার্ট অ্যাটাক বা স্ট্রোক না থাকলে) জন্য প্রকাশিত WHO দক্ষিণ এশিয়া চার্ট (৭০০/৭০০ ঘর যাচাইকৃত; এটি ক্লিনিক্যাল ডায়াগনসিস নয়)।"
            ),
        },
    }


@router.get("/reports/screening/{record_id}")
def get_bilingual_screening_report(
    record_id: int,
    lang: str = "bn",
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user),
):
    if not current_user:
        raise HTTPException(status_code=401, detail="Authentication required.")
    if getattr(current_user, "is_active", 1) == 0:
        raise HTTPException(status_code=403, detail="This account has been disabled.")
    row = db.query(BangladeshScreeningRecord).filter(BangladeshScreeningRecord.id == record_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Permitted personal screening record not found. Synthetic demo predictions cannot be exported as personal health reports.")
    if not _can_access_patient_report(db, current_user, row.user_id):
        raise HTTPException(status_code=403, detail="Not authorized to access this patient health report.")

    patient = db.query(User).filter(User.id == row.user_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient account not found.")

    viewer_role = (current_user.role or "").lower()
    guidelines = (
        db.query(ClinicalGuideline)
        .filter(
            ClinicalGuideline.patient_id == patient.id,
            ClinicalGuideline.assessment_id == f"bd_{row.id}",
        )
        .order_by(ClinicalGuideline.id.desc())
        .all()
    )
    plan = (
        db.query(ActionPlan)
        .filter(ActionPlan.user_id == patient.id, ActionPlan.source_screening_id == row.id)
        .order_by(ActionPlan.id.desc())
        .first()
    )
    if not plan:
        plan = (
            db.query(ActionPlan)
            .filter(ActionPlan.user_id == patient.id)
            .order_by(ActionPlan.id.desc())
            .first()
        )

    db.add(
        AuditLog(
            user_id=current_user.id,
            action="HEALTH_REPORT_GENERATED",
            details=f"record_id={row.id};pathway={row.pathway};viewer_role={viewer_role}",
        )
    )
    db.commit()

    return {
        "report_id": f"CNX-RPT-{row.id}",
        "platform": "CareNexa AI (Explainable Bilingual Health Screening & Education)",
        "generated_at": datetime.utcnow().isoformat() + "Z",
        "language": "bn" if str(lang or "").lower().startswith("bn") else "en",
        "synthetic_demo_excluded": True,
        "governance_status": "NOT SUBMITTED — NOT APPROVED — NO RECRUITMENT AUTHORIZED",
        "disclaimers": {
            "en": "Screening Support & Health Education Report ONLY — NOT a medical diagnosis, NOT a prescription, and NOT clinically validated. Bring this summary to a licensed physician for clinical interpretation and confirmatory lab testing.",
            "bn": "এটি শুধুমাত্র প্রাথমিক স্ক্রিনিং সহায়তা ও স্বাস্থ্য শিক্ষা রিপোর্ট — কোনো রোগ নির্ণয়, প্রেসক্রিপশন বা ক্লিনিক্যালি অনুমোদিত ফলাফল নয়। নিশ্চিত পরীক্ষার জন্য এই রিপোর্টটি নিবন্ধিত চিকিৎসককে দেখান।",
        },
        "patient": {
            "id": patient.id,
            "name": patient.full_name or patient.name or patient.username or "Patient",
            "age": age_from_iso(patient.date_of_birth) or row.age,
            "sex": patient.sex or row.sex,
            "district": patient.district,
            "blood_group": patient.blood_group,
            # Privacy rule: never expose patient email to doctors in reports
            **({"email": patient.email} if viewer_role != "doctor" else {}),
        },
        "screening": _serialize_screening_for_report(row),
        "action_plan": serialize_plan(plan, lang) if plan else None,
        "doctor_guidelines": [
            {
                "id": g.id,
                "doctor_name": g.doctor_name,
                "guideline_text": g.guideline_text,
                "created_at": g.created_at.isoformat() if g.created_at else None,
            }
            for g in guidelines
        ],
    }


@router.get("/reports/summary")
def get_patient_summary_report(
    lang: str = "bn",
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user),
):
    user = _require_patient(current_user)
    rows = (
        db.query(BangladeshScreeningRecord)
        .filter(BangladeshScreeningRecord.user_id == user.id)
        .order_by(BangladeshScreeningRecord.created_at.desc())
        .limit(10)
        .all()
    )
    plan = (
        db.query(ActionPlan)
        .filter(ActionPlan.user_id == user.id)
        .order_by(ActionPlan.id.desc())
        .first()
    )
    guidelines = (
        db.query(ClinicalGuideline)
        .filter(ClinicalGuideline.patient_id == user.id)
        .order_by(ClinicalGuideline.id.desc())
        .limit(10)
        .all()
    )
    db.add(AuditLog(user_id=user.id, action="HEALTH_SUMMARY_REPORT_GENERATED", details=f"records={len(rows)}"))
    db.commit()
    return {
        "report_id": f"CNX-SUM-{user.id}",
        "platform": "CareNexa AI (Explainable Bilingual Health Screening & Education)",
        "generated_at": datetime.utcnow().isoformat() + "Z",
        "language": "bn" if str(lang or "").lower().startswith("bn") else "en",
        "synthetic_demo_excluded": True,
        "governance_status": "NOT SUBMITTED — NOT APPROVED — NO RECRUITMENT AUTHORIZED",
        "disclaimers": {
            "en": "Unified Screening-Support Summary ONLY — NOT a medical diagnosis or prescription. Incompatible pathway scores are listed separately and never merged.",
            "bn": "এটি শুধুমাত্র সমন্বিত স্ক্রিনিং সহায়তা সারাংশ — কোনো রোগ নির্ণয় বা প্রেসক্রিপশন নয়। ভিন্ন পাথওয়ের স্কোরগুলো আলাদা রাখা হয়েছে এবং কখনো একত্রে মেলানো হয়নি।",
        },
        "patient": {
            "id": user.id,
            "name": user.full_name or user.name or user.username or "Patient",
            "age": age_from_iso(user.date_of_birth),
            "sex": user.sex,
            "district": user.district,
            "blood_group": user.blood_group,
        },
        "screenings": [_serialize_screening_for_report(r) for r in rows],
        "action_plan": serialize_plan(plan, lang) if plan else None,
        "doctor_guidelines": [
            {
                "id": g.id,
                "doctor_name": g.doctor_name,
                "assessment_type": g.assessment_type,
                "guideline_text": g.guideline_text,
                "created_at": g.created_at.isoformat() if g.created_at else None,
            }
            for g in guidelines
        ],
    }


# =====================================================================
# 4. UNIFIED HEALTH INSIGHT DASHBOARD
# =====================================================================
@router.get("/patient/insights")
def get_patient_unified_insights(
    lang: str = "en",
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user),
):
    user = _require_patient(current_user)
    dispatch_due_reminders(db, user.id, lang=lang)

    bd_rows = (
        db.query(BangladeshScreeningRecord)
        .filter(BangladeshScreeningRecord.user_id == user.id)
        .order_by(BangladeshScreeningRecord.created_at.asc())
        .all()
    )

    diabd_trend = []
    who_history = []
    vitals_trend = []

    for r in bd_rows:
        dt_iso = r.created_at.isoformat() if r.created_at else None
        dt_label = r.created_at.strftime("%b %d") if r.created_at else ""
        if r.bmi is not None or r.systolic_bp is not None:
            vitals_trend.append({
                "record_id": r.id,
                "pathway": r.pathway,
                "date": dt_iso,
                "label": dt_label,
                "bmi": r.bmi,
                "systolic_bp": r.systolic_bp,
                "diastolic_bp": r.diastolic_bp,
            })
        if r.pathway == "diabd":
            try:
                shap_rows = json.loads(r.explanation_json) if r.explanation_json else []
            except Exception:
                shap_rows = []
            top_driver = shap_rows[0]["feature"] if shap_rows and isinstance(shap_rows[0], dict) else None
            diabd_trend.append({
                "record_id": r.id,
                "date": dt_iso,
                "label": dt_label,
                "score_index": round(r.screening_score_index, 1) if r.screening_score_index is not None else 0.0,
                "threshold_percent": float(r.threshold_percent or 51),
                "flagged": bool(r.flagged),
                "risk_band": r.risk_band,
                "top_driver": top_driver,
            })
        elif r.pathway == "who_chart":
            who_history.append({
                "record_id": r.id,
                "date": dt_iso,
                "label": dt_label,
                "risk_band": r.risk_band,
                "risk_label": r.risk_label,
                "systolic_bp": r.systolic_bp,
                "bmi": r.bmi,
                "smoker": bool(r.smoker),
            })

    plan = (
        db.query(ActionPlan)
        .filter(ActionPlan.user_id == user.id)
        .order_by(ActionPlan.id.desc())
        .first()
    )
    plan_data = serialize_plan(plan, lang) if plan else None

    upcoming_appointments = (
        db.query(Appointment)
        .filter(
            Appointment.patient_id == user.id,
            Appointment.status.in_(["pending", "confirmed", "reschedule_requested"]),
        )
        .order_by(Appointment.starts_at.asc())
        .limit(5)
        .all()
    )
    active_reminders = (
        db.query(FollowUpReminder)
        .filter(
            FollowUpReminder.user_id == user.id,
            FollowUpReminder.status.in_(["scheduled", "notified"]),
        )
        .order_by(FollowUpReminder.due_at.asc())
        .limit(5)
        .all()
    )
    completed_reminders_count = (
        db.query(FollowUpReminder)
        .filter(FollowUpReminder.user_id == user.id, FollowUpReminder.status == "completed")
        .count()
    )
    guidelines_count = db.query(ClinicalGuideline).filter(ClinicalGuideline.patient_id == user.id).count()
    archived_pima = db.query(PredictionRecord).filter(PredictionRecord.user_id == user.id).count()
    archived_cleveland = db.query(CardioPredictionRecord).filter(CardioPredictionRecord.user_id == user.id).count()

    return {
        "merged_composite_score": False,
        "pathway_separation_note": {
            "en": "DiaBD screening indices, WHO South Asia 10-year chart bands, and archived historical scores are scientifically distinct and are NEVER merged into one composite health score.",
            "bn": "DiaBD স্ক্রিনিং সূচক, WHO ১০ বছরের হৃদঝুঁকি ছক এবং পুরনো আর্কাইভ রেকর্ডগুলো বৈজ্ঞানিকভাবে আলাদা — এগুলো কখনো একটি মিশ্র স্কোরে যুক্ত করা হয় না।",
        },
        "diabd_trend": diabd_trend,
        "who_history": who_history,
        "vitals_trend": vitals_trend,
        "latest_screening_id": bd_rows[-1].id if bd_rows else None,
        "action_plan_summary": plan_data["progress"] if plan_data else {"completed": 0, "total": 0, "percent": 0},
        "has_action_plan": plan_data is not None,
        "reminder_preferences": get_or_default_preferences(db, user.id),
        "upcoming_reminders": [serialize_reminder(r, lang) for r in active_reminders],
        "completed_reminders_count": completed_reminders_count,
        "upcoming_appointments": [
            {
                "id": a.id,
                "kind": a.kind,
                "status": a.status,
                "starts_at": a.starts_at.isoformat() if a.starts_at else None,
            }
            for a in upcoming_appointments
        ],
        "doctor_guidelines_count": guidelines_count,
        "archived_legacy_excluded": {
            "pima_count": archived_pima,
            "cleveland_count": archived_cleveland,
            "excluded_from_trends": True,
        },
    }


# =====================================================================
# 5. GROUNDED BENGALI HEALTH ASSISTANT
# =====================================================================
class AssistantAskPayload(BaseModel):
    query: str
    lang: Optional[str] = "bn"
    limit: Optional[int] = Field(default=3, ge=1, le=5)


@router.get("/assistant/suggestions")
def assistant_suggestions():
    return {
        "suggestions": starter_questions(),
        "external_ai_called": False,
        "grounding_mode": "verified_internal_articles_only",
    }


@router.post("/assistant/ask")
def assistant_ask(payload: AssistantAskPayload):
    return ask_grounded_assistant(payload.query, lang=payload.lang or "bn", limit=payload.limit or 3)


# =====================================================================
# 6. PUBLIC READ-ONLY AI GOVERNANCE DASHBOARD
# =====================================================================
@router.get("/ai/governance")
def public_ai_governance():
    """Public read-only transparency view of CareNexa AI models, metrics, limitations, and live SHA-256 artifact integrity."""
    return governance_snapshot()
