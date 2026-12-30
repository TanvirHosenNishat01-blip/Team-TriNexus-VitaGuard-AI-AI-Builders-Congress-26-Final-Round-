import os
import sys
import unittest
from datetime import datetime, timedelta
from pathlib import Path

os.environ["JWT_SECRET"] = "unit-test-signing-secret-value-32chars-min"
os.environ["VITAGUARD_ENV"] = "development"
os.environ["VITAGUARD_APPLY_PHASE2_SCHEMA"] = "0"
os.environ["CORS_ORIGINS"] = "http://127.0.0.1:5173,http://localhost:5173"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.auth import create_access_token, get_password_hash
from app.database.database import Base, get_db
from app.main import app
from app.models.models import (
    ActionPlan,
    Appointment,
    FollowUpReminder,
    PredictionRecord,
    ReminderPreference,
    User,
)

engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
Base.metadata.create_all(engine)
Session = sessionmaker(bind=engine)


def override_db():
    db = Session()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_db
client = TestClient(app)


def create_user(username: str, role: str = "patient", approved: bool = True, is_active: int = 1):
    db = Session()
    user = User(
        username=username,
        email=f"{username}@example.com",
        full_name=f"Synthetic {username}",
        name=f"Synthetic {username}",
        password_hash=get_password_hash("CareNexaPass#2027"),
        role=role,
        verification_status="approved" if (role == "doctor" and approved) else "not_required",
        date_of_birth="1980-05-15",
        sex="male",
        district="Dhaka",
        blood_group="O+",
        is_active=is_active,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    uid = user.id
    token = create_access_token({"sub": str(uid), "username": user.username, "role": role})
    db.close()
    return uid, {"Authorization": f"Bearer {token}"}


DIABD_ELEVATED = {
    "age": 56,
    "sex": "male",
    "bmi": 31.2,
    "systolic_bp": 152,
    "diastolic_bp": 94,
    "family_diabetes": 1,
    "screening_consent": True,
    "consent_language": "bn",
}

WHO_SAMPLE = {
    "age": 56,
    "sex": "male",
    "smoker": 1,
    "systolic_bp": 152,
    "bmi": 31.2,
    "prior_cvd": 0,
    "screening_consent": True,
    "consent_language": "bn",
}


class CareNexaUpgradeTests(unittest.TestCase):
    def test_01_phase0_treeshap_persistence_and_bd_doctor_review(self):
        pat_id, pat_hdr = create_user("cnx-pat-shap", "patient")
        doc_id, doc_hdr = create_user("cnx-doc-shap", "doctor", approved=True)

        # Confirm care relationship between patient and doctor
        db = Session()
        now = datetime.utcnow()
        db.add(
            Appointment(
                patient_id=pat_id,
                doctor_id=doc_id,
                kind="general",
                record_id=0,
                starts_at=now + timedelta(days=2),
                ends_at=now + timedelta(days=2, minutes=30),
                status="confirmed",
            )
        )
        db.commit()
        db.close()

        # Run signed-in DiaBD screening
        res = client.post("/api/bangladesh/diabetes", json=DIABD_ELEVATED, headers=pat_hdr)
        self.assertEqual(res.status_code, 200, res.text)
        body = res.json()
        self.assertTrue(body["saved"])
        rec_id = body["record_id"]
        self.assertIsNotNone(rec_id)

        # Verify persisted TreeSHAP feature_importance is non-empty on dashboard
        dash = client.get("/api/patient/dashboard", headers=pat_hdr)
        self.assertEqual(dash.status_code, 200)
        saved_bd = [m for m in dash.json()["measurements"] if m["id"] == f"bd_{rec_id}"]
        self.assertEqual(len(saved_bd), 1)
        self.assertGreater(len(saved_bd[0]["feature_importance"]), 0)

        # Request doctor review on active DiaBD record (must succeed!)
        rev = client.post("/api/reviews", json={"kind": "diabd", "record_id": rec_id}, headers=pat_hdr)
        self.assertEqual(rev.status_code, 200, rev.text)
        self.assertTrue(rev.json()["has_authorized_doctor"])
        rev_id = rev.json()["id"]

        # Doctor sees it in review queue and marks it seen
        queue = client.get("/api/doctor/reviews", headers=doc_hdr)
        self.assertEqual(queue.status_code, 200)
        found = [r for r in queue.json()["reviews"] if r["id"] == rev_id]
        self.assertEqual(len(found), 1)
        self.assertEqual(found[0]["assessment_id"], f"bd_{rec_id}")
        self.assertFalse(found[0]["historical_only"])

        seen = client.post(f"/api/doctor/reviews/{rev_id}/seen", headers=doc_hdr)
        self.assertEqual(seen.status_code, 200)
        self.assertEqual(seen.json()["status"], "seen")

    def test_02_phase0_disabled_account_blocked_on_login_and_jwt(self):
        uid, hdr = create_user("cnx-disabled", "patient", is_active=1)
        self.assertEqual(client.get("/api/patient/dashboard", headers=hdr).status_code, 200)

        # Disable account in DB
        db = Session()
        u = db.query(User).filter(User.id == uid).one()
        u.is_active = 0
        db.commit()
        db.close()

        # Existing JWT must immediately be rejected with 403
        self.assertEqual(client.get("/api/patient/dashboard", headers=hdr).status_code, 403)
        self.assertEqual(client.post("/api/bangladesh/diabetes", json=DIABD_ELEVATED, headers=hdr).status_code, 403)
        # Password login must also be rejected with 403
        login_res = client.post("/api/auth/login", json={"username": "cnx-disabled", "password": "CareNexaPass#2027"})
        self.assertEqual(login_res.status_code, 403)

    def test_03_feature1_action_planner_and_synthetic_refusal(self):
        pat_id, pat_hdr = create_user("cnx-pat-plan", "patient")
        scr = client.post("/api/bangladesh/diabetes", json=DIABD_ELEVATED, headers=pat_hdr)
        rec_id = scr.json()["record_id"]

        gen = client.post(
            "/api/patient/action-plans/generate",
            json={"screening_id": rec_id, "lang": "bn"},
            headers=pat_hdr,
        )
        self.assertEqual(gen.status_code, 200, gen.text)
        plan = gen.json()
        self.assertTrue(plan["educational_only"])
        self.assertTrue(plan["not_medical_advice"])
        self.assertGreaterEqual(len(plan["items"]), 4)
        self.assertIn("11.59%", plan["risk_summary_en"])
        # Ensure zero drug prescriptions appear
        combined = " ".join(it["title_en"] + " " + it["detail_en"] for it in plan["items"]).lower()
        for banned in ("metformin", "atorvastatin", "mg daily", "take 500mg"):
            self.assertNotIn(banned, combined)

        # Toggle completion on first checklist item
        first_item_id = plan["items"][0]["id"]
        toggled = client.patch(
            f"/api/patient/action-plans/items/{first_item_id}",
            json={"is_completed": True},
            headers=pat_hdr,
        )
        self.assertEqual(toggled.status_code, 200)
        self.assertEqual(toggled.json()["plan"]["progress"]["completed"], 1)

        # WHO 30_or_more chart band must trigger a high-priority clinician preparation item
        who_high = client.post(
            "/api/action-plans/preview",
            json={"pathway": "who_chart", "age": 72, "bmi": 36.0, "systolic_bp": 185, "smoker": 1, "risk_band": "30_or_more", "lang": "en"},
        )
        self.assertEqual(who_high.status_code, 200, who_high.text)
        self.assertEqual(who_high.json()["items"][0]["priority"], "high")

        # Synthetic Pima & Cleveland pathways MUST be refused with HTTP 410
        pima_ref = client.post("/api/action-plans/preview", json={"pathway": "pima"})
        self.assertEqual(pima_ref.status_code, 410)
        clev_ref = client.post("/api/action-plans/preview", json={"pathway": "cleveland"})
        self.assertEqual(clev_ref.status_code, 410)

    def test_04_feature2_consent_reminders_dispatch_ics_and_revocation(self):
        pat_id, pat_hdr = create_user("cnx-pat-rem", "patient")

        # Must refuse scheduling before explicit opt-in consent
        denied = client.post(
            "/api/patient/reminders",
            json={"category": "measurement", "title_en": "BP check", "body_en": "Check BP", "due_in_days": 1},
            headers=pat_hdr,
        )
        self.assertEqual(denied.status_code, 400)

        # Opt in explicitly
        pref = client.put(
            "/api/patient/reminders/preferences",
            json={"opted_in": True, "browser_notifications_enabled": True, "recheck_interval_days": 14},
            headers=pat_hdr,
        )
        self.assertEqual(pref.status_code, 200)
        self.assertTrue(pref.json()["opted_in"])
        self.assertEqual(pref.json()["external_messaging"], "disabled_by_policy")

        # Schedule a past-due reminder to verify automatic dispatch into in-app notifications
        past_iso = (datetime.utcnow() - timedelta(minutes=5)).isoformat()
        created = client.post(
            "/api/patient/reminders",
            json={
                "category": "measurement",
                "title_en": "Morning BP Log",
                "title_bn": "সকালের প্রেশার লগ",
                "body_en": "Record resting blood pressure.",
                "body_bn": "বিশ্রামকালীন রক্তচাপ লিখে রাখুন।",
                "due_at": past_iso,
            },
            headers=pat_hdr,
        )
        self.assertEqual(created.status_code, 200, created.text)
        rem_id = created.json()["id"]

        # Schedule a future reminder too
        future = client.post(
            "/api/patient/reminders",
            json={"category": "education", "title_en": "Read guide", "body_en": "Read nutrition guide", "due_in_days": 10},
            headers=pat_hdr,
        )
        self.assertEqual(future.status_code, 200)
        future_id = future.json()["id"]

        # Listing reminders dispatches the due reminder into notifications
        listed = client.get("/api/patient/reminders?lang=bn", headers=pat_hdr)
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(len(listed.json()["newly_due"]), 1)
        self.assertEqual(listed.json()["newly_due"][0]["id"], rem_id)

        # Verify offline .ics export
        ics = client.get(f"/api/patient/reminders/{future_id}/ics?lang=en", headers=pat_hdr)
        self.assertEqual(ics.status_code, 200)
        self.assertIn("BEGIN:VCALENDAR", ics.text)
        self.assertIn("BEGIN:VEVENT", ics.text)

        # Mark first reminder completed
        done = client.patch(f"/api/patient/reminders/{rem_id}", json={"status": "completed"}, headers=pat_hdr)
        self.assertEqual(done.status_code, 200)
        self.assertEqual(done.json()["status"], "completed")

        # Revoking consent cancels remaining scheduled reminders
        revoked = client.put("/api/patient/reminders/preferences", json={"opted_in": False}, headers=pat_hdr)
        self.assertEqual(revoked.status_code, 200)
        self.assertFalse(revoked.json()["opted_in"])
        after = client.get("/api/patient/reminders", headers=pat_hdr).json()["reminders"]
        future_row = next(r for r in after if r["id"] == future_id)
        self.assertEqual(future_row["status"], "cancelled")

        # Privacy deletion wipes all plans & reminders cleanly
        del_res = client.post(
            "/api/patient/deletion-request",
            json={"confirm_username": "cnx-pat-rem", "password": "CareNexaPass#2027", "scope": "screening"},
            headers=pat_hdr,
        )
        self.assertEqual(del_res.status_code, 200)
        db = Session()
        self.assertEqual(db.query(FollowUpReminder).filter(FollowUpReminder.user_id == pat_id).count(), 0)
        self.assertEqual(db.query(ReminderPreference).filter(ReminderPreference.user_id == pat_id).count(), 0)
        self.assertEqual(db.query(ActionPlan).filter(ActionPlan.user_id == pat_id).count(), 0)
        db.close()

    def test_05_feature3_and_4_bilingual_report_rbac_and_unified_insights(self):
        pat_id, pat_hdr = create_user("cnx-pat-rpt", "patient")
        other_id, other_hdr = create_user("cnx-pat-other", "patient")
        doc_linked_id, doc_linked_hdr = create_user("cnx-doc-linked", "doctor", approved=True)
        _, doc_stranger_hdr = create_user("cnx-doc-stranger", "doctor", approved=True)
        _, admin_hdr = create_user("cnx-admin-rpt", "admin")

        # Seed a confirmed appointment for doc_linked + an archived legacy Pima record on pat_id
        db = Session()
        now = datetime.utcnow()
        db.add(
            Appointment(
                patient_id=pat_id,
                doctor_id=doc_linked_id,
                kind="general",
                record_id=0,
                starts_at=now + timedelta(days=1),
                ends_at=now + timedelta(days=1, minutes=30),
                status="confirmed",
            )
        )
        db.add(PredictionRecord(user_id=pat_id, prediction=1, risk_level="High", risk_probability_percentage=88.0, age=50))
        db.commit()
        db.close()

        # Save DiaBD + WHO screenings
        d_res = client.post("/api/bangladesh/diabetes", json=DIABD_ELEVATED, headers=pat_hdr)
        w_res = client.post("/api/bangladesh/cvd", json=WHO_SAMPLE, headers=pat_hdr)
        rec_id = d_res.json()["record_id"]
        self.assertEqual(w_res.status_code, 200)

        # Report RBAC: owner OK, authorized doctor OK (no email), admin OK, other patient & unlinked doctor 403
        own_rpt = client.get(f"/api/reports/screening/{rec_id}?lang=bn", headers=pat_hdr)
        self.assertEqual(own_rpt.status_code, 200, own_rpt.text)
        self.assertTrue(own_rpt.json()["synthetic_demo_excluded"])
        self.assertIn("11.59%", own_rpt.json()["screening"]["model_provenance"]["limitations_en"])
        self.assertGreater(len(own_rpt.json()["screening"]["explanations"]), 0)

        doc_rpt = client.get(f"/api/reports/screening/{rec_id}?lang=en", headers=doc_linked_hdr)
        self.assertEqual(doc_rpt.status_code, 200)
        self.assertNotIn("email", doc_rpt.json()["patient"])

        self.assertEqual(client.get(f"/api/reports/screening/{rec_id}", headers=admin_hdr).status_code, 200)
        self.assertEqual(client.get(f"/api/reports/screening/{rec_id}", headers=other_hdr).status_code, 403)
        self.assertEqual(client.get(f"/api/reports/screening/{rec_id}", headers=doc_stranger_hdr).status_code, 403)

        # Unified Insights: pathways kept strictly separate, archived Pima excluded from trends
        ins = client.get("/api/patient/insights?lang=bn", headers=pat_hdr)
        self.assertEqual(ins.status_code, 200, ins.text)
        data = ins.json()
        self.assertFalse(data["merged_composite_score"])
        self.assertEqual(len(data["diabd_trend"]), 1)
        self.assertEqual(len(data["who_history"]), 1)
        self.assertEqual(data["archived_legacy_excluded"]["pima_count"], 1)
        self.assertTrue(data["archived_legacy_excluded"]["excluded_from_trends"])

    def test_06_feature5_grounded_bengali_assistant_and_safety_gates(self):
        # 1. Grounded Bengali query with inflected Bangla terms
        bn = client.post("/api/assistant/ask", json={"query": "বাসায় সঠিকভাবে রক্তচাপ মাপার নিয়ম কী?", "lang": "bn"})
        self.assertEqual(bn.status_code, 200)
        bdata = bn.json()
        self.assertTrue(bdata["supported"])
        self.assertFalse(bdata["external_ai_called"])
        self.assertEqual(bdata["safety_flag"], "none")
        self.assertGreater(len(bdata["citations"]), 0)
        self.assertTrue(bdata["citations"][0]["route"].startswith("/knowledge/articles/"))

        # 2. Emergency red-flag gate
        em = client.post("/api/assistant/ask", json={"query": "আমার হঠাৎ বুকে তীব্র ব্যথা আর শ্বাসকষ্ট হচ্ছে", "lang": "bn"})
        self.assertEqual(em.status_code, 200)
        self.assertEqual(em.json()["safety_flag"], "emergency_red_flag")
        self.assertIn("৯৯৯", em.json()["answer"])

        # 3. Prescription refusal gate
        rx = client.post("/api/assistant/ask", json={"query": "ডায়াবেটিসের কোন ওষুধ খাব এবং ইনসুলিন ডোজ কত?", "lang": "bn"})
        self.assertEqual(rx.status_code, 200)
        self.assertEqual(rx.json()["safety_flag"], "clinical_boundary_refusal")

        # 4. Fail-closed unsupported queries (including incidental single-word body collisions like "আবহাওয়া")
        for out_q in ("মঙ্গল গ্রহে কোয়ান্টাম কলা ফার্মাকোলজি", "মঙ্গল গ্রহে আবহাওয়া কেমন?"):
            unk = client.post("/api/assistant/ask", json={"query": out_q, "lang": "bn"})
            self.assertEqual(unk.status_code, 200)
            self.assertFalse(unk.json()["supported"], f"Should fail closed for: {out_q}")
            self.assertEqual(unk.json()["citations"], [])

    def test_07_feature6_public_and_admin_ai_governance_live_integrity(self):
        pub = client.get("/api/ai/governance")
        self.assertEqual(pub.status_code, 200, pub.text)
        g = pub.json()
        self.assertEqual(g["governance"], "NOT SUBMITTED — NOT APPROVED — NO RECRUITMENT AUTHORIZED")
        self.assertTrue(g["artifact_integrity"]["all_matched"])
        self.assertEqual(g["artifact_integrity"]["matched"], 9)
        self.assertEqual(len(g["full_model_registry"]), 7)
        self.assertTrue(all(m["integrity_verified"] for m in g["full_model_registry"]))
        self.assertAlmostEqual(g["verified_evaluation_summary"]["diabd"]["precision"], 0.1159, places=4)
        self.assertEqual(g["verified_evaluation_summary"]["diabd"]["false_positives"], 290)
        self.assertEqual(g["verified_evaluation_summary"]["diabd"]["false_negatives"], 27)
        self.assertIn("NOT clinical validation", g["mbbs_review_notice"])


if __name__ == "__main__":
    unittest.main()
