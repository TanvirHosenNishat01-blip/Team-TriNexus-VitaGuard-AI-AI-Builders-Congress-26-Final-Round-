from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.database.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(64), unique=True, index=True, nullable=True)
    email = Column(String(120), unique=True, index=True, nullable=True)
    name = Column(String(120), nullable=True)
    full_name = Column(String(120), nullable=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), default="patient")
    totp_secret = Column(String(64), nullable=True)
    is_active = Column(Integer, default=1)
    blood_group = Column(String(10), default="O+")
    district = Column(String(50), default="Dhaka")
    is_donor = Column(Integer, default=0)
    donor_share_contact = Column(Integer, default=0)
    bmdc_number = Column(String(40), nullable=True)
    specialty = Column(String(80), nullable=True)
    workplace = Column(String(150), nullable=True)
    verification_status = Column(String(20), default="not_required")
    date_of_birth = Column(String(10), nullable=True)
    sex = Column(String(10), nullable=True)
    auth_provider = Column(String(20), default="password")
    google_sub = Column(String(255), unique=True, nullable=True)
    active_warning = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    predictions = relationship("PredictionRecord", back_populates="user", cascade="all, delete-orphan")
    cardio_predictions = relationship("CardioPredictionRecord", back_populates="user", cascade="all, delete-orphan")
    bangladesh_screenings = relationship("BangladeshScreeningRecord", back_populates="user", cascade="all, delete-orphan")
    received_guidelines = relationship("ClinicalGuideline", foreign_keys="[ClinicalGuideline.patient_id]", back_populates="patient", cascade="all, delete-orphan")
    blood_requests = relationship("BloodRequest", back_populates="patient", cascade="all, delete-orphan")


class PredictionRecord(Base):
    __tablename__ = "predictions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    pregnancies = Column(Integer, nullable=True)
    glucose = Column(Float, nullable=True)
    blood_pressure = Column(Float, nullable=True)
    skin_thickness = Column(Float, nullable=True)
    insulin = Column(Float, nullable=True)
    bmi = Column(Float, nullable=True)
    diabetes_pedigree = Column(Float, nullable=True)
    age = Column(Integer, nullable=True)

    prediction = Column(Integer, nullable=False)
    risk_level = Column(String(50), nullable=False)
    risk_probability_percentage = Column(Float, nullable=False)
    feature_importance = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="predictions")


class CardioPredictionRecord(Base):
    __tablename__ = "cardio_predictions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)

    age = Column(Float, nullable=False)
    sex = Column(Float, nullable=False)
    cp = Column(Float, nullable=False)
    trestbps = Column(Float, nullable=False)
    chol = Column(Float, nullable=False)
    fbs = Column(Float, nullable=False)
    restecg = Column(Float, nullable=False)
    thalach = Column(Float, nullable=False)
    exang = Column(Float, nullable=False)
    oldpeak = Column(Float, nullable=False)
    slope = Column(Float, nullable=False)
    ca = Column(Float, nullable=False)
    thal = Column(Float, nullable=False)

    prediction = Column(Integer, nullable=False)
    risk_level = Column(String(50), nullable=False)
    risk_probability_percentage = Column(Float, nullable=False)
    feature_importance = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="cardio_predictions")


class ClinicalGuideline(Base):
    __tablename__ = "clinical_guidelines"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    doctor_name = Column(String(150), nullable=False)
    assessment_type = Column(String(100), nullable=False)
    assessment_id = Column(String(50), nullable=True)
    guideline_text = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    patient = relationship("User", foreign_keys=[patient_id], back_populates="received_guidelines")


class BloodRequest(Base):
    __tablename__ = "blood_requests"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    requester_name = Column(String(120), nullable=True)
    blood_group = Column(String(10), nullable=False)
    units_needed = Column(Integer, default=1)
    hospital_name = Column(String(150), nullable=False)
    district = Column(String(50), nullable=False)
    contact_number = Column(String(20), nullable=False)
    urgency = Column(String(20), default="Urgent")
    is_demo = Column(Integer, default=1)
    duplicate_of_id = Column(Integer, nullable=True)
    moderation_note = Column(Text, nullable=True)
    closed_at = Column(DateTime, nullable=True)
    status = Column(String(20), default="Open")
    created_at = Column(DateTime, default=datetime.utcnow)

    patient = relationship("User", back_populates="blood_requests")


class HealthNotice(Base):
    __tablename__ = "health_notices"

    id = Column(Integer, primary_key=True, index=True)
    doctor_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    doctor_name = Column(String(150), nullable=False)
    title = Column(String(180), nullable=False)
    category = Column(String(80), nullable=False)
    content = Column(Text, nullable=False)
    is_hidden = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)


class NoticeReply(Base):
    __tablename__ = "health_notice_replies"

    id = Column(Integer, primary_key=True, index=True)
    notice_id = Column(Integer, ForeignKey("health_notices.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    author_name = Column(String(150), nullable=False)
    author_role = Column(String(20), nullable=False)
    content = Column(Text, nullable=False)
    is_hidden = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)


class ScreeningReview(Base):
    __tablename__ = "screening_reviews"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    record_kind = Column(String(20), nullable=False)
    record_id = Column(Integer, nullable=False)
    status = Column(String(20), default="open")
    created_at = Column(DateTime, default=datetime.utcnow)


class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    doctor_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    kind = Column(String(20), nullable=False)
    record_id = Column(Integer, nullable=False)
    screening_risk = Column(String(50), nullable=True)
    screening_probability = Column(Float, nullable=True)
    starts_at = Column(DateTime, nullable=False, index=True)
    ends_at = Column(DateTime, nullable=False)
    status = Column(String(20), nullable=False, default="pending")
    note = Column(Text, nullable=True)
    doctor_slot = Column(String(80), unique=True, nullable=True)
    patient_slot = Column(String(80), unique=True, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    decided_at = Column(DateTime, nullable=True)


class NoticeReport(Base):
    __tablename__ = "notice_reports"

    id = Column(Integer, primary_key=True, index=True)
    notice_id = Column(Integer, ForeignKey("health_notices.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    reason = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class ScreeningConsent(Base):
    __tablename__ = "screening_consents"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    pathway = Column(String(40), nullable=False)
    consent_version = Column(String(40), nullable=False)
    language = Column(String(8), nullable=False)
    accepted_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    withdrawn_at = Column(DateTime, nullable=True)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, nullable=True)
    action = Column(String(255), nullable=False)
    details = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    kind = Column(String(40), nullable=False)
    title_en = Column(String(200), nullable=False)
    title_bn = Column(String(200), nullable=False)
    body_en = Column(Text, nullable=False)
    body_bn = Column(Text, nullable=False)
    link = Column(String(200), nullable=True)
    is_read = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)


class VerificationReview(Base):
    __tablename__ = "verification_reviews"

    id = Column(Integer, primary_key=True, index=True)
    doctor_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    admin_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    decision = Column(String(40), nullable=False)
    notes = Column(Text, nullable=True)
    checklist_json = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class PrivacyRequest(Base):
    __tablename__ = "privacy_requests"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, nullable=True)
    scope = Column(String(20), nullable=False)
    summary = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class BangladeshScreeningRecord(Base):
    __tablename__ = "bangladesh_screenings"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    pathway = Column(String(20), nullable=False)  # "diabd" | "who_chart"
    age = Column(Integer, nullable=False)
    sex = Column(String(10), nullable=False)
    bmi = Column(Float, nullable=True)
    systolic_bp = Column(Float, nullable=True)
    diastolic_bp = Column(Float, nullable=True)
    family_diabetes = Column(Integer, nullable=True)
    smoker = Column(Integer, nullable=True)
    prior_cvd = Column(Integer, nullable=True)
    screening_score_index = Column(Float, nullable=True)
    threshold_percent = Column(Float, nullable=True)
    flagged = Column(Integer, nullable=True)
    risk_band = Column(String(30), nullable=True)
    risk_label = Column(String(80), nullable=False)
    explanation_json = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="bangladesh_screenings")


class ActionPlan(Base):
    __tablename__ = "action_plans"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    source_screening_id = Column(Integer, ForeignKey("bangladesh_screenings.id"), nullable=True, index=True)
    pathway = Column(String(20), nullable=False)  # "diabd" | "who_chart" | "general"
    rule_version = Column(String(40), nullable=False, default="carenexa.action.v1")
    risk_summary_en = Column(Text, nullable=False)
    risk_summary_bn = Column(Text, nullable=False)
    disclaimer_en = Column(Text, nullable=False)
    disclaimer_bn = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    items = relationship("ActionPlanItem", back_populates="plan", cascade="all, delete-orphan")


class ActionPlanItem(Base):
    __tablename__ = "action_plan_items"

    id = Column(Integer, primary_key=True, index=True)
    plan_id = Column(Integer, ForeignKey("action_plans.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    category = Column(String(40), nullable=False)  # clinician_prep | measurement | lifestyle_education | warning_signs
    priority = Column(String(20), nullable=False, default="standard")  # high | standard
    title_en = Column(String(200), nullable=False)
    title_bn = Column(String(200), nullable=False)
    detail_en = Column(Text, nullable=False)
    detail_bn = Column(Text, nullable=False)
    rule_reason_en = Column(Text, nullable=True)
    rule_reason_bn = Column(Text, nullable=True)
    linked_article_id = Column(String(80), nullable=True)
    linked_route = Column(String(120), nullable=True)
    is_completed = Column(Integer, nullable=False, default=0)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    plan = relationship("ActionPlan", back_populates="items")


class ReminderPreference(Base):
    __tablename__ = "reminder_preferences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, unique=True, index=True)
    opted_in = Column(Integer, nullable=False, default=0)
    consent_version = Column(String(40), nullable=False, default="2026-12-30.reminders.v1")
    browser_notifications_enabled = Column(Integer, nullable=False, default=0)
    measurement_reminders = Column(Integer, nullable=False, default=1)
    appointment_reminders = Column(Integer, nullable=False, default=1)
    education_reminders = Column(Integer, nullable=False, default=1)
    recheck_interval_days = Column(Integer, nullable=False, default=30)
    accepted_at = Column(DateTime, nullable=True)
    revoked_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow)


class FollowUpReminder(Base):
    __tablename__ = "follow_up_reminders"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    category = Column(String(30), nullable=False)  # measurement | appointment | education | clinician_followup
    source_type = Column(String(30), nullable=False, default="manual")  # diabd | who_chart | appointment | manual
    source_id = Column(Integer, nullable=True)
    title_en = Column(String(200), nullable=False)
    title_bn = Column(String(200), nullable=False)
    body_en = Column(Text, nullable=False)
    body_bn = Column(Text, nullable=False)
    link = Column(String(160), nullable=True)
    due_at = Column(DateTime, nullable=False, index=True)
    status = Column(String(20), nullable=False, default="scheduled")  # scheduled | notified | completed | cancelled
    notified_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
