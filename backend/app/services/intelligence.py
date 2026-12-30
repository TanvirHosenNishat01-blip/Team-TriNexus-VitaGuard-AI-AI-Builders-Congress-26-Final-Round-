"""Read-only intelligence views. They do not score patients or change model files."""

import hashlib
import json
from datetime import datetime
from pathlib import Path

from fastapi import HTTPException

from app.services.knowledge import CHUNKS, GRAPH, KNOWLEDGE_VERSION
from app.services.lineage import artifact_baseline, pathway_lineage

ROOT = Path(__file__).resolve().parents[3]
DIABD_METRICS = ROOT / "ML_Model" / "evaluation" / "bd_diabetes_metrics.json"
CARDIO_METRICS = ROOT / "ML_Model" / "evaluation" / "cardio_metrics.json"
MODEL_REGISTRY_PATH = ROOT / "docs" / "governance" / "MODEL_REGISTRY.json"

SHAP_POLICY = {
    "diabd": "Existing local TreeSHAP on the DiaBD model. A feature contribution is not a cause.",
    "cleveland": "Global model coefficients only. They are not an individual SHAP explanation.",
    "who_chart": "Deterministic published-chart lookup. There is no trained model and no SHAP vector.",
    "pima": "Historical model with confirmed target leakage. Only fixed synthetic profiles can run.",
}


def explain_center() -> dict:
    lineage = pathway_lineage(None)
    return {
        "educational_label": "Educational knowledge assistant. Not a diagnostic or treatment service.",
        "separate_from_prediction_engine": True,
        "shap_policy": SHAP_POLICY,
        "pathways": lineage["pathways"],
        "limitations": lineage["limitations"],
        "governance": lineage["governance"],
        "new_thresholds": False,
    }


def fairness_report() -> dict:
    recorded = json.loads(DIABD_METRICS.read_text(encoding="utf-8"))
    matrix = recorded.get("confusion_matrix")
    return {
        "synthetic_evaluation_run": False,
        "real_world_fairness_claimed": False,
        "historical_repository_evidence": {
            "evidence_class": "historical_file_already_in_repository",
            "source": "ML_Model/evaluation/bd_diabetes_metrics.json",
            "dataset": recorded.get("dataset"),
            "test_rows": recorded.get("test_rows"),
            "test_metrics": recorded.get("test_metrics"),
            "confusion_matrix": matrix,
            "note": recorded.get("note"),
            "license_status_in_data_card": "NOT VERIFIED",
        },
        "suppressed": [
            {
                "metric": "subgroup_sensitivity",
                "reason": "No approved subgroup ground-truth table is available.",
            },
            {
                "metric": "subgroup_specificity",
                "reason": "No approved subgroup ground-truth table is available.",
            },
            {
                "metric": "fairness_gap",
                "reason": "A gap would require labeled subgroups that this module does not have.",
            },
            {
                "metric": "calibration_by_group",
                "reason": "DiaBD remains an uncalibrated screening score. Group calibration is not calculated here.",
            },
        ],
        "pathways_not_recomputed": ["cleveland", "pima", "who_chart"],
    }


def graph_node(node_id: str) -> dict:
    node = next((item for item in GRAPH["nodes"] if item["id"] == node_id), None)
    if not node:
        raise HTTPException(status_code=404, detail="Concept not found")
    edges = [
        edge for edge in GRAPH["edges"]
        if edge["from"] == node_id or edge["to"] == node_id
    ]
    return {
        "node": node,
        "edges": edges,
        "causal_claims": False,
        "knowledge_version": KNOWLEDGE_VERSION,
    }


def _verify_file_sha256(rel_path: str, expected_sha256: str) -> dict:
    target = ROOT / rel_path
    if not target.exists():
        return {
            "path": rel_path,
            "expected_sha256": expected_sha256,
            "actual_sha256": None,
            "bytes": None,
            "status": "MISSING",
        }
    raw = target.read_bytes()
    actual = hashlib.sha256(raw).hexdigest()
    return {
        "path": rel_path,
        "expected_sha256": expected_sha256,
        "actual_sha256": actual,
        "bytes": len(raw),
        "status": "MATCH" if actual == expected_sha256 else "MISMATCH",
    }


def _live_artifact_integrity() -> dict:
    baseline = artifact_baseline()
    checks = []
    for group in ("production_runtime", "research_not_loaded_by_api"):
        for item in baseline.get(group, []):
            res = _verify_file_sha256(item["path"], item["sha256"])
            checks.append({**res, "group": group})
    matched = sum(1 for c in checks if c["status"] == "MATCH")
    return {
        "verified_at": datetime.utcnow().isoformat() + "Z",
        "total": len(checks),
        "matched": matched,
        "all_matched": matched == len(checks) and len(checks) > 0,
        "artifacts": checks,
    }


def _registered_models_with_integrity() -> list[dict]:
    if not MODEL_REGISTRY_PATH.exists():
        return []
    reg = json.loads(MODEL_REGISTRY_PATH.read_text(encoding="utf-8"))
    entries = []
    for entry in reg.get("entries", []):
        art_checks = [
            _verify_file_sha256(path_str, sha)
            for path_str, sha in (entry.get("artifacts") or {}).items()
        ]
        entries.append({
            **entry,
            "artifact_checks": art_checks,
            "integrity_verified": bool(art_checks) and all(c["status"] == "MATCH" for c in art_checks),
        })
    return entries


def governance_snapshot() -> dict:
    diabd = json.loads(DIABD_METRICS.read_text(encoding="utf-8")) if DIABD_METRICS.exists() else {}
    cardio = json.loads(CARDIO_METRICS.read_text(encoding="utf-8")) if CARDIO_METRICS.exists() else {}
    d_cm = diabd.get("confusion_matrix") or [[0, 0], [0, 0]]
    c_cm = cardio.get("confusion_matrix") or [[0, 0], [0, 0]]
    integrity = _live_artifact_integrity()
    registry_entries = _registered_models_with_integrity()

    return {
        "platform_name": "CareNexa AI (upgraded from VitaGuard AI research baseline)",
        "admin_approval_is_not_regulatory_approval": True,
        "governance": "NOT SUBMITTED — NOT APPROVED — NO RECRUITMENT AUTHORIZED",
        "mbbs_review_notice": (
            "An MBBS-qualified physician reviewed the earlier VitaGuard AI website and provided written UX/clinical feedback. "
            "This qualitative review is NOT clinical validation, NOT regulatory approval, and NOT institutional endorsement."
        ),
        "model_registry": explain_center()["pathways"],
        "full_model_registry": registry_entries,
        "artifact_integrity": integrity,
        "verified_evaluation_summary": {
            "diabd": {
                "status_tier": "EXPERIMENTAL_SCREENING",
                "model": diabd.get("selected_model", "XGBClassifier"),
                "cutoff": 0.51,
                "clean_rows": diabd.get("clean_rows", 5119),
                "test_rows": diabd.get("test_rows", 1024),
                "accuracy": round((diabd.get("test_metrics") or {}).get("accuracy", 0.6904), 4),
                "precision": round((diabd.get("test_metrics") or {}).get("precision", 0.1159), 4),
                "recall": round((diabd.get("test_metrics") or {}).get("recall", 0.5846), 4),
                "roc_auc": round((diabd.get("test_metrics") or {}).get("roc_auc", 0.6943), 4),
                "true_positives": d_cm[1][1],
                "false_negatives": d_cm[1][0],
                "false_positives": d_cm[0][1],
                "true_negatives": d_cm[0][0],
                "limitations": [
                    "Uncalibrated screening index (low precision 11.59%, 290 false positives vs 38 true positives on locked test).",
                    "27 of 65 positive cases missed on locked test; low score never rules out diabetes.",
                    "Offline subgroup study: 13/53 younger positives (<=40) detected with age vs 26/53 without age (+276 FPs, AP 0.1466 -> 0.1326).",
                    "Dataset sampling frame not independently verified; no Bangladesh external clinical validation.",
                ],
            },
            "who_chart": {
                "status_tier": "ELIGIBLE_PUBLISHED_LOOKUP",
                "model": "Deterministic Published Chart Lookup (Not ML)",
                "eligible_ages": "40-74",
                "consistency_cells": "700/700 matched",
                "limitations": [
                    "Applies only to adults aged 40–74 without prior heart attack or stroke.",
                    "Table consistency (700/700) is NOT ML accuracy and NOT local outcome validation.",
                ],
            },
            "pima": {
                "status_tier": "SYNTHETIC_DEMO_ONLY_COMPROMISED",
                "legacy_endpoints": "HTTP 410 (PIMA_SYNTHETIC_ONLY)",
                "legacy_accuracy_invalid": "87.66% invalidated by outcome-conditioned insulin imputation target leakage",
                "leakage_free_oof_pr_auc": 0.7166,
                "leakage_free_oof_brier": 0.1627,
                "limitations": [
                    "Historical Phoenix-area women (768 rows, ages 21–81); unsuitable for Bangladesh personal screening.",
                    "Locked to two fixed synthetic demo profiles with saved=false.",
                ],
            },
            "cleveland": {
                "status_tier": "SYNTHETIC_DEMO_ONLY_REFERRAL_COHORT",
                "legacy_endpoints": "HTTP 410 (CLEVELAND_SYNTHETIC_ONLY)",
                "model": cardio.get("selected_model", "LogisticRegression"),
                "test_rows": cardio.get("test_rows", 60),
                "accuracy": round((cardio.get("test_metrics") or {}).get("accuracy", 0.9167), 4),
                "true_positives": c_cm[1][1],
                "false_negatives": c_cm[1][0],
                "false_positives": c_cm[0][1],
                "true_negatives": c_cm[0][0],
                "limitations": [
                    "1984 US catheterization referral cohort (297 rows) — not community screening.",
                    "Global logistic weights only (not local SHAP); locked to two fixed synthetic profiles with saved=false.",
                ],
            },
            "offline_candidates_decision": (
                "Three offline spline candidate models (diabd_offline, pima_offline, cleveland_offline) remain RETAIN_OFFLINE; "
                "none cleared pre-registered promotion criteria without sacrificing sensitivity."
            ),
        },
        "dataset_registry": [
            {
                "name": "DiaBD",
                "source": "docs/governance/DATA_CARDS.md (Mendeley DOI 10.17632/m8cgwxs9s6)",
                "rows": 5119,
                "license": "NOT VERIFIED",
                "intended_use": "Experimental uncalibrated screening score (cutoff 0.51)",
                "redistribution": "NOT VERIFIED",
            },
            {
                "name": "Pima",
                "source": "docs/governance/DATA_CARDS.md (Canonical 768-row Phoenix-area female cohort)",
                "rows": 768,
                "license": "NOT VERIFIED",
                "intended_use": "Synthetic demonstration only (HTTP 410 on personal inference). Legacy 87.66% invalid due to target leakage.",
                "redistribution": "NOT VERIFIED",
            },
            {
                "name": "Cleveland",
                "source": "docs/governance/DATA_CARDS.md (1984 Cleveland Clinic catheterization cohort)",
                "rows": 297,
                "license": "NOT VERIFIED",
                "intended_use": "Fixed synthetic profiles only (HTTP 410 on personal inference). Referral cohort, not community screening.",
                "redistribution": "NOT VERIFIED",
            },
            {
                "name": "WHO South Asia chart",
                "source": "docs/governance/DATA_CARDS.md (Published WHO/Lancet South Asia non-lab chart)",
                "rows": 700,
                "license": "NOT VERIFIED",
                "intended_use": "Deterministic 10-year lookup for ages 40–74 without prior heart attack or stroke",
                "redistribution": "NOT VERIFIED",
            },
        ],
        "rag_documents": [
            {
                "id": chunk["id"],
                "source": chunk["source"],
                "license": chunk["license"],
                "version": KNOWLEDGE_VERSION,
                "ingestion": "in_process_project_text",
                "retrieval": "lexical_token_overlap",
                "review_status": "project_note_not_external_publication",
            }
            for chunk in CHUNKS
        ],
        "graph": {
            "nodes": len(GRAPH["nodes"]),
            "edges": len(GRAPH["edges"]),
            "causal_claims": False,
            "every_edge_has_source": all(edge.get("source") for edge in GRAPH["edges"]),
        },
        "semantic_embeddings": "NOT INSTALLED",
    }
