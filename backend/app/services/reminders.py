"""Consent-based automated follow-up & reminder engine for CareNexa AI.

Strict ethical & privacy constraints:
- Explicit opt-in consent is required before scheduling any personal reminder.
- Uses ONLY in-app notifications, optional user-permitted browser notifications,
  and offline RFC 5545 (.ics) calendar exports.
- NEVER sends unauthorized SMS, email, WhatsApp, or external third-party alerts.
- Revoking consent immediately cancels all scheduled future reminders.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.models import Appointment, AuditLog, FollowUpReminder, ReminderPreference
from app.services.notify import notify
from app.services.phase2 import plain_text

REMINDER_CONSENT_VERSION = "2026-12-30.reminders.v1"
ALLOWED_CATEGORIES = {"measurement", "appointment", "education", "clinician_followup"}


def get_or_default_preferences(db: Session, user_id: int) -> dict:
    pref = db.query(ReminderPreference).filter(ReminderPreference.user_id == user_id).first()
    if not pref:
        return {
            "opted_in": False,
            "consent_version": REMINDER_CONSENT_VERSION,
            "browser_notifications_enabled": False,
            "measurement_reminders": True,
            "appointment_reminders": True,
            "education_reminders": True,
            "recheck_interval_days": 30,
            "accepted_at": None,
            "revoked_at": None,
            "external_messaging": "disabled_by_policy",
        }
    return {
        "opted_in": bool(pref.opted_in) and pref.revoked_at is None,
        "consent_version": pref.consent_version,
        "browser_notifications_enabled": bool(pref.browser_notifications_enabled),
        "measurement_reminders": bool(pref.measurement_reminders),
        "appointment_reminders": bool(pref.appointment_reminders),
        "education_reminders": bool(pref.education_reminders),
        "recheck_interval_days": int(pref.recheck_interval_days or 30),
        "accepted_at": pref.accepted_at.isoformat() if pref.accepted_at else None,
        "revoked_at": pref.revoked_at.isoformat() if pref.revoked_at else None,
        "external_messaging": "disabled_by_policy",
    }


def update_reminder_preferences(
    db: Session,
    user_id: int,
    *,
    opted_in: bool,
    browser_notifications_enabled: Optional[bool] = None,
    measurement_reminders: Optional[bool] = None,
    appointment_reminders: Optional[bool] = None,
    education_reminders: Optional[bool] = None,
    recheck_interval_days: Optional[int] = None,
) -> dict:
    now = datetime.utcnow()
    pref = db.query(ReminderPreference).filter(ReminderPreference.user_id == user_id).first()
    if not pref:
        pref = ReminderPreference(user_id=user_id, consent_version=REMINDER_CONSENT_VERSION)
        db.add(pref)

    if opted_in:
        pref.opted_in = 1
        pref.consent_version = REMINDER_CONSENT_VERSION
        if not pref.accepted_at or pref.revoked_at is not None:
            pref.accepted_at = now
        pref.revoked_at = None
    else:
        pref.opted_in = 0
        pref.revoked_at = now
        db.query(FollowUpReminder).filter(
            FollowUpReminder.user_id == user_id,
            FollowUpReminder.status == "scheduled",
        ).update({FollowUpReminder.status: "cancelled"}, synchronize_session=False)

    if browser_notifications_enabled is not None:
        pref.browser_notifications_enabled = 1 if browser_notifications_enabled else 0
    if measurement_reminders is not None:
        pref.measurement_reminders = 1 if measurement_reminders else 0
    if appointment_reminders is not None:
        pref.appointment_reminders = 1 if appointment_reminders else 0
    if education_reminders is not None:
        pref.education_reminders = 1 if education_reminders else 0
    if recheck_interval_days is not None:
        days = max(7, min(int(recheck_interval_days), 180))
        pref.recheck_interval_days = days

    pref.updated_at = now
    db.add(
        AuditLog(
            user_id=user_id,
            action="REMINDER_PREFERENCES_UPDATED",
            details=f"opted_in={bool(pref.opted_in)};interval_days={pref.recheck_interval_days}",
        )
    )
    db.commit()
    return get_or_default_preferences(db, user_id)


def _assert_opted_in(db: Session, user_id: int) -> ReminderPreference:
    pref = db.query(ReminderPreference).filter(ReminderPreference.user_id == user_id).first()
    if not pref or not pref.opted_in or pref.revoked_at is not None:
        raise HTTPException(
            status_code=400,
            detail="Explicit reminder consent is required before scheduling personal reminders.",
        )
    return pref


def create_reminder(
    db: Session,
    user_id: int,
    *,
    category: str,
    title_en: str,
    title_bn: str,
    body_en: str,
    body_bn: str,
    due_at: datetime,
    source_type: str = "manual",
    source_id: Optional[int] = None,
    link: str = "/dashboard",
) -> FollowUpReminder:
    _assert_opted_in(db, user_id)
    cat = (category or "").strip().lower()
    if cat not in ALLOWED_CATEGORIES:
        raise HTTPException(status_code=400, detail="Unsupported reminder category.")
    clean_title_en = plain_text(title_en, 180)
    clean_title_bn = plain_text(title_bn or title_en, 180)
    clean_body_en = plain_text(body_en, 400)
    clean_body_bn = plain_text(body_bn or body_en, 400)
    if not clean_title_en:
        raise HTTPException(status_code=400, detail="Reminder title is required.")

    row = FollowUpReminder(
        user_id=user_id,
        category=cat,
        source_type=(source_type or "manual")[:30],
        source_id=source_id,
        title_en=clean_title_en,
        title_bn=clean_title_bn,
        body_en=clean_body_en,
        body_bn=clean_body_bn,
        link=plain_text(link or "/dashboard", 150) or "/dashboard",
        due_at=due_at,
        status="scheduled",
        created_at=datetime.utcnow(),
    )
    db.add(row)
    db.flush()
    db.add(
        AuditLog(
            user_id=user_id,
            action="REMINDER_SCHEDULED",
            details=f"reminder_id={row.id};category={cat};source={row.source_type}",
        )
    )
    db.commit()
    db.refresh(row)
    return row


def maybe_auto_schedule_screening_followup(
    db: Session,
    user_id: int,
    *,
    pathway: str,
    record_id: int,
    elevated: bool,
) -> Optional[FollowUpReminder]:
    """Automatically schedule a follow-up reminder ONLY if the patient explicitly opted in."""
    pref = db.query(ReminderPreference).filter(ReminderPreference.user_id == user_id).first()
    if not pref or not pref.opted_in or pref.revoked_at is not None:
        return None
    if elevated and not pref.appointment_reminders:
        return None
    if not elevated and not pref.measurement_reminders:
        return None

    now = datetime.utcnow()
    if elevated:
        due = now + timedelta(days=7)
        category = "clinician_followup"
        title_en = "Follow-Up Check: Discuss Your Elevated Screening Index with a Doctor"
        title_bn = "ফলো-আপ রিমাইন্ডার: উচ্চ স্ক্রিনিং সূচক নিয়ে ডাক্তারের পরামর্শ নিন"
        body_en = (
            "Your recent Bangladesh screening was elevated. Remember that screening is not a diagnosis — "
            "consider scheduling a doctor visit for confirmatory lab tests if you have not yet done so."
        )
        body_bn = (
            "আপনার সাম্প্রতিক বাংলাদেশ স্ক্রিনিং সূচক উচ্চ ছিল। মনে রাখবেন এটি রোগ নির্ণয় নয় — "
            "এখনো ডাক্তার না দেখিয়ে থাকলে নিশ্চিত পরীক্ষার জন্য সময় নিন।"
        )
        link = "/dashboard?section=appointments"
    else:
        interval = max(7, min(int(pref.recheck_interval_days or 30), 180))
        due = now + timedelta(days=interval)
        category = "measurement"
        title_en = f"Routine Health Measurement Check ({interval}-Day Reminder)"
        title_bn = f"নিয়মিত স্বাস্থ্য পরিমাপ রিমাইন্ডার ({interval} দিন পর)"
        body_en = "Log your resting blood pressure and BMI before your next preventive checkup."
        body_bn = "পরবর্তী নিয়মিত স্বাস্থ্য পরীক্ষার আগে বিশ্রামকালীন রক্তচাপ ও ওজন/বিএমআই লিখে রাখুন।"
        link = "/bangladesh"

    row = FollowUpReminder(
        user_id=user_id,
        category=category,
        source_type=pathway,
        source_id=record_id,
        title_en=title_en,
        title_bn=title_bn,
        body_en=body_en,
        body_bn=body_bn,
        link=link,
        due_at=due,
        status="scheduled",
        created_at=now,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def sync_appointment_reminders(db: Session, user_id: int) -> int:
    """Create 24-hour pre-visit reminders for upcoming confirmed appointments if opted in."""
    pref = db.query(ReminderPreference).filter(ReminderPreference.user_id == user_id).first()
    if not pref or not pref.opted_in or pref.revoked_at is not None or not pref.appointment_reminders:
        return 0
    now = datetime.utcnow()
    upcoming = (
        db.query(Appointment)
        .filter(
            Appointment.patient_id == user_id,
            Appointment.status == "confirmed",
            Appointment.starts_at > now,
        )
        .all()
    )
    created = 0
    for appt in upcoming:
        exists = (
            db.query(FollowUpReminder.id)
            .filter(
                FollowUpReminder.user_id == user_id,
                FollowUpReminder.source_type == "appointment",
                FollowUpReminder.source_id == appt.id,
            )
            .first()
        )
        if exists:
            continue
        due = max(now, appt.starts_at - timedelta(hours=24))
        db.add(
            FollowUpReminder(
                user_id=user_id,
                category="appointment",
                source_type="appointment",
                source_id=appt.id,
                title_en="Upcoming Doctor Appointment Preparation (24h Reminder)",
                title_bn="আসন্ন ডাক্তার অ্যাপয়েন্টমেন্টের প্রস্তুতি রিমাইন্ডার",
                body_en=f"Your confirmed appointment is scheduled for {appt.starts_at.strftime('%b %d, %Y %I:%M %p')}. Bring your screening summary and current medicine list.",
                body_bn=f"আপনার নিশ্চিত অ্যাপয়েন্টমেন্ট {appt.starts_at.strftime('%b %d, %Y %I:%M %p')}-এ নির্ধারিত। স্ক্রিনিং রিপোর্ট ও চলমান ওষুধের তালিকা সাথে রাখুন।",
                link="/dashboard?section=appointments",
                due_at=due,
                status="scheduled",
                created_at=now,
            )
        )
        created += 1
    if created:
        db.commit()
    return created


def dispatch_due_reminders(db: Session, user_id: int, lang: str = "en") -> list[dict]:
    """Convert any due scheduled reminders into in-app notifications (and return them for browser alerts)."""
    pref = db.query(ReminderPreference).filter(ReminderPreference.user_id == user_id).first()
    if not pref or not pref.opted_in or pref.revoked_at is not None:
        return []
    sync_appointment_reminders(db, user_id)
    now = datetime.utcnow()
    due_rows = (
        db.query(FollowUpReminder)
        .filter(
            FollowUpReminder.user_id == user_id,
            FollowUpReminder.status == "scheduled",
            FollowUpReminder.due_at <= now,
        )
        .order_by(FollowUpReminder.due_at.asc())
        .all()
    )
    if not due_rows:
        return []
    dispatched = []
    for row in due_rows:
        row.status = "notified"
        row.notified_at = now
        notify(
            db,
            user_id,
            "reminder",
            row.title_en,
            row.title_bn,
            row.body_en,
            row.body_bn,
            row.link or "/dashboard",
        )
        dispatched.append(serialize_reminder(row, lang))
    db.commit()
    return dispatched


def serialize_reminder(row: FollowUpReminder, lang: str = "en") -> dict:
    is_bn = str(lang or "").lower().startswith("bn")
    return {
        "id": row.id,
        "category": row.category,
        "source_type": row.source_type,
        "source_id": row.source_id,
        "title": row.title_bn if is_bn else row.title_en,
        "title_en": row.title_en,
        "title_bn": row.title_bn,
        "body": row.body_bn if is_bn else row.body_en,
        "body_en": row.body_en,
        "body_bn": row.body_bn,
        "link": row.link or "/dashboard",
        "due_at": row.due_at.isoformat() if row.due_at else None,
        "status": row.status,
        "notified_at": row.notified_at.isoformat() if row.notified_at else None,
        "completed_at": row.completed_at.isoformat() if row.completed_at else None,
        "created_at": row.created_at.isoformat() if row.created_at else None,
    }


def build_ics_event(row: FollowUpReminder, lang: str = "en") -> str:
    """Build a standards-compliant offline RFC 5545 .ics calendar file for a reminder."""
    is_bn = str(lang or "").lower().startswith("bn")
    start = row.due_at or datetime.utcnow()
    end = start + timedelta(minutes=30)
    stamp = datetime.utcnow().strftime("%Y%m%dT%H%M%SZ")
    dtstart = start.strftime("%Y%m%dT%H%M%SZ")
    dtend = end.strftime("%Y%m%dT%H%M%SZ")
    summary = (row.title_bn if is_bn else row.title_en).replace("\n", " ").replace(",", "\\,")
    desc = (row.body_bn if is_bn else row.body_en).replace("\n", " ").replace(",", "\\,")
    return (
        "BEGIN:VCALENDAR\r\n"
        "VERSION:2.0\r\n"
        "PRODID:-//CareNexa AI//Consent Health Reminder//EN\r\n"
        "BEGIN:VEVENT\r\n"
        f"UID:carenexa-reminder-{row.id}@carenexa.local\r\n"
        f"DTSTAMP:{stamp}\r\n"
        f"DTSTART:{dtstart}\r\n"
        f"DTEND:{dtend}\r\n"
        f"SUMMARY:{summary}\r\n"
        f"DESCRIPTION:{desc} (Educational reminder only — not medical advice.)\r\n"
        "END:VEVENT\r\n"
        "END:VCALENDAR\r\n"
    )
