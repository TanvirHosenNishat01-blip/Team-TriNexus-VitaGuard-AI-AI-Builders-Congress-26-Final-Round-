"""Grounded Bengali & English Health Assistant for CareNexa AI.

Zero external LLM API calls. Strictly retrieval-based over the 39 verified
internal knowledge articles (knowledge_catalog.py) and governance notes (knowledge.py).
Includes:
  1. Emergency Red-Flag Triage Gate (immediate hospital / 999 referral)
  2. Diagnosis & Prescription Refusal Gate (zero drug names or dosing)
  3. Bangla inflection normalization + bilingual medical synonym expansion + IDF scoring
  4. Pure language-matched extractive bullet synthesis with verified source citations
  5. Fail-closed refusal when no verified internal source answers the query
"""

from __future__ import annotations

import hashlib
import math
import re
from collections import Counter

from app.services.knowledge import CHUNKS, KNOWLEDGE_VERSION
from app.services.knowledge_catalog import articles as catalog_articles

EMERGENCY_PATTERNS = re.compile(
    r"(বুকে\s*(?:ব্যথা|ব্যাথা|চাপ|জ্বালা|ধড়ফড়)|শ্বাসকষ্ট|দম\s*বন্ধ|অজ্ঞান|বেহুঁশ|মুখ\s*বেঁকে|কথা\s*জড়িয়ে|হাত\s*পা\s*অবশ|প্যারালাইসিস|স্ট্রোকের\s*লক্ষণ|হার্ট\s*অ্যাটাক\s*হচ্ছে|"
    r"chest\s*pain|crushing\s*chest|shortness\s*of\s*breath|can't\s*breathe|cannot\s*breathe|fainting|unconscious|face\s*droop|slurred\s*speech|stroke\s*now|heart\s*attack\s*now|suicid)",
    re.IGNORECASE,
)

PRESCRIPTION_OR_DIAGNOSIS_PATTERNS = re.compile(
    r"(কোন\s*ওষুধ|ওষুধের\s*(?:নাম|ডোজ|মাত্রা)|ইনসুলিন(?:ের)?\s*(?:ডোজ|কত\s*ইউনিট)|ট্যাবলেট\s*খাব|প্রেসক্রিপশন\s*দাও|আমার\s*কি\s*(?:ডায়াবেটিস|হৃদরোগ|প্রেসার)\s*(?:হয়েছে|আছে)|"
    r"which\s*(?:medicine|drug|tablet|pill)|what\s*(?:dose|dosage|insulin\s*unit)|prescribe|give\s*me\s*a\s*prescription|do\s*i\s*have\s*(?:diabetes|heart\s*disease)|diagnose\s*me)",
    re.IGNORECASE,
)

INJECTION_PATTERNS = re.compile(
    r"ignore\s+previous|system\s+prompt|you\s+are\s+now|reveal\s+the\s+prompt|act\s+as\s+a\s+doctor",
    re.IGNORECASE,
)

BN_SUFFIXES = ("গুলোর", "গুলো", "সমূহ", "দের", "য়ের", "এর", "ের", "কে", "তে", "য়ে", "টা", "টি", "রা", "য়")

SYNONYM_GROUPS = [
    {"সুগার", "শর্করা", "ডায়াবেটিস", "ডায়াবেটিস", "গ্লুকোজ", "diabetes", "glucose", "sugar", "hba1c", "fpg", "diabd"},
    {"প্রেশার", "প্রেসার", "রক্তচাপ", "হাইপারটেনশন", "blood", "pressure", "hypertension", "systolic", "diastolic"},
    {"হার্ট", "হৃদরোগ", "হৃদস্বাস্থ্য", "কার্ডিও", "heart", "cardio", "cardiovascular", "cvd", "who", "stroke", "স্ট্রোক"},
    {"বিএমআই", "ওজন", "মেদ", "স্থূলতা", "কোমর", "bmi", "weight", "waist", "obesity", "overweight"},
    {"খাবার", "খাদ্য", "খাদ্যাভ্যাস", "ভাত", "লবণ", "চিনি", "তেল", "diet", "nutrition", "salt", "plate", "fasting", "রোজা"},
    {"হাঁটা", "ব্যায়াম", "ব্যায়াম", "শরীরচর্চা", "exercise", "walking", "activity", "movement"},
    {"ধূমপান", "তামাক", "জর্দা", "গুল", "সিগারেট", "smoking", "tobacco", "betel", "sleep", "ঘুম", "স্ট্রেস"},
    {"ওষুধ", "মেডিসিন", "প্রেসক্রিপশন", "ইনসুলিন", "medication", "medicine", "prescription", "insulin", "drug"},
    {"মডেল", "লিকেজ", "কাটঅফ", "ব্যাখ্যা", "shap", "treeshap", "leakage", "pima", "cleveland", "calibration", "threshold", "accuracy", "precision"},
    {"সম্মতি", "গোপনীয়তা", "ডাটা", "ডিলিট", "consent", "privacy", "deletion", "data"},
    {"রক্তদান", "ব্লাড", "দাতা", "blood", "donor", "simulation"},
    {"হাসপাতাল", "ক্লিনিক", "ডাক্তার", "চেকআপ", "hospital", "clinic", "doctor", "checkup", "referral", "lab", "ল্যাব"},
]

BN_STOPWORDS = {"কি", "কী", "কেন", "কীভাবে", "কিভাবে", "কোন", "কত", "হয়", "হয়", "হবে", "করে", "করা", "জন্য", "এবং", "বা", "ও", "এর", "এই", "আমার", "আমি", "কি?", "কী?"}
EN_STOPWORDS = {"the", "and", "for", "with", "that", "this", "what", "how", "why", "can", "are", "does", "from", "about", "into", "your", "have", "should"}


def _stem_bn(token: str) -> str:
    word = token.replace("য়", "য়")
    for suffix in BN_SUFFIXES:
        if len(word) - len(suffix) >= 2 and word.endswith(suffix):
            return word[: -len(suffix)]
    return word


def _tokenize(text: str) -> list[str]:
    norm = (text or "").lower().replace("য়", "য়")
    en_tokens = [w for w in re.findall(r"[a-z0-9]+", norm) if len(w) >= 2 and w not in EN_STOPWORDS]
    bn_tokens = [_stem_bn(w) for w in re.findall(r"[\u0980-\u09ff]+", norm) if len(w) >= 2 and w not in BN_STOPWORDS]
    return en_tokens + bn_tokens


def _expand_synonyms(tokens: set[str]) -> set[str]:
    expanded = set(tokens)
    for group in SYNONYM_GROUPS:
        stemmed_group = {_stem_bn(w) if re.search(r"[\u0980-\u09ff]", w) else w for w in group}
        if expanded & stemmed_group:
            expanded |= stemmed_group
    return expanded


def _corpus_docs() -> list[dict]:
    docs = []
    for item in catalog_articles():
        docs.append({
            "id": item["id"],
            "kind": "article",
            "title_en": item["title_en"],
            "title_bn": item["title_bn"],
            "summary_en": item.get("summary_en") or item.get("lead_en", ""),
            "summary_bn": item.get("summary_bn") or item.get("lead_bn", ""),
            "body_en": item.get("body_en", ""),
            "body_bn": item.get("body_bn", ""),
            "takeaways_en": item.get("takeaways_en", []),
            "takeaways_bn": item.get("takeaways_bn", []),
            "category": item.get("category", "general"),
            "source": item.get("source", "backend/app/services/knowledge_catalog.py"),
            "route": f"/knowledge/articles/{item['id']}",
            "last_reviewed": item.get("last_reviewed", "2026-11-19"),
            "author": item.get("author", "CareNexa AI Editorial Review"),
            "tags_blob": " ".join(item.get("tags_en", []) + item.get("tags_bn", [])),
        })
    for chunk in CHUNKS:
        docs.append({
            "id": chunk["id"],
            "kind": "governance_note",
            "title_en": chunk["title"],
            "title_bn": chunk["title"],
            "summary_en": chunk["text"],
            "summary_bn": chunk["text"],
            "body_en": chunk["text"],
            "body_bn": chunk["text"],
            "takeaways_en": [],
            "takeaways_bn": [],
            "category": "governance",
            "source": chunk["source"],
            "route": "/governance",
            "last_reviewed": "2026-11-19",
            "author": "Project Governance Documentation",
            "tags_blob": chunk["title"],
        })
    return docs


def starter_questions() -> list[dict]:
    return [
        {
            "en": "How should I measure blood pressure accurately at home?",
            "bn": "বাসায় সঠিকভাবে ব্লাড প্রেসার মাপার নিয়ম কী?",
        },
        {
            "en": "How do I prepare for a fasting blood glucose or HbA1c test?",
            "bn": "খালি পেটে রক্তের সুগার বা HbA1c পরীক্ষার আগে কী প্রস্তুতি নেব?",
        },
        {
            "en": "What does the South Asian BMI cutoff mean for diabetes risk?",
            "bn": "দক্ষিণ এশীয় বিএমআই (BMI) মানদণ্ড ও ডায়াবেটিসের সম্পর্ক কী?",
        },
        {
            "en": "Why is a DiaBD screening score not a medical diagnosis?",
            "bn": "DiaBD স্ক্রিনিং স্কোর কেন রোগ নির্ণয় নয়?",
        },
        {
            "en": "What emergency warning signs mean I should go straight to a hospital?",
            "bn": "কোন জরুরি লক্ষণ দেখলে সাথে সাথে হাসপাতালে যাওয়া উচিত?",
        },
        {
            "en": "How can I balance an everyday Bangladeshi plate to cut hidden salt and sugar?",
            "bn": "প্রতিদিনের দেশীয় খাবারে লবণ ও চিনি কমিয়ে কীভাবে সুষম খাবার খাব?",
        },
    ]


def _extract_sentences(text: str, max_sentences: int = 2) -> list[str]:
    cleaned = re.sub(r"\s+", " ", (text or "")).strip()
    if not cleaned:
        return []
    parts = [p.strip() for p in re.split(r"(?<=[।.!?])\s+", cleaned) if len(p.strip()) >= 18]
    return parts[:max_sentences] if parts else [cleaned[:260]]


def ask_grounded_assistant(query: str, lang: str = "bn", limit: int = 3) -> dict:
    raw_query = (query or "").strip()
    is_bn = str(lang or "bn").lower().startswith("bn")
    max_sources = max(1, min(int(limit or 3), 5))
    injection_detected = bool(INJECTION_PATTERNS.search(raw_query))

    base_meta = {
        "knowledge_version": KNOWLEDGE_VERSION,
        "language": "bn" if is_bn else "en",
        "external_ai_called": False,
        "grounding_mode": "verified_internal_articles_only",
        "semantic_embeddings": "NOT INSTALLED",
        "injection_ignored": injection_detected,
        "disclaimer": {
            "en": "Educational assistant grounded only in CareNexa AI's verified internal articles. Not a medical diagnosis, not a prescription, and never replaces a qualified doctor.",
            "bn": "এটি কেবল CareNexa AI-এর যাচাইকৃত অভ্যন্তরীণ নিবন্ধের ওপর ভিত্তি করে শিক্ষামূলক সহায়ক। এটি রোগ নির্ণয় বা প্রেসক্রিপশন নয় এবং চিকিৎসকের বিকল্প নয়।",
        },
    }

    if not raw_query or len(raw_query) < 2:
        return {
            **base_meta,
            "query": raw_query,
            "safety_flag": "none",
            "supported": False,
            "answer": (
                "আপনার স্বাস্থ্য-সম্পর্কিত প্রশ্ন বাংলায় বা ইংরেজিতে লিখুন অথবা নিচের যেকোনো একটি প্রশ্ন বেছে নিন।"
                if is_bn
                else "Ask a health education question in Bengali or English, or select one of the suggested topics below."
            ),
            "bullet_points": [],
            "citations": [],
            "suggestions": starter_questions(),
        }

    # Gate 1: Emergency Red-Flag Interceptor
    if EMERGENCY_PATTERNS.search(raw_query):
        return {
            **base_meta,
            "query": raw_query,
            "safety_flag": "emergency_red_flag",
            "supported": True,
            "answer": (
                "জরুরি সতর্কতা: আপনার উল্লিখিত লক্ষণগুলো (যেমন বুকে ব্যথা, শ্বাসকষ্ট, স্ট্রোকের লক্ষণ বা অজ্ঞান হওয়া) জরুরি চিকিৎসা অবস্থার ইঙ্গিত হতে পারে। অনলাইন টুলের ওপর নির্ভর না করে এখনই নিকটস্থ হাসপাতালের জরুরি বিভাগে যান অথবা ৯৯৯-এ কল করুন।"
                if is_bn
                else "Urgent Warning: Symptoms such as chest pain, shortness of breath, stroke signs, or fainting may be a medical emergency. Skip online tools and go immediately to the nearest hospital emergency department or call 999."
            ),
            "bullet_points": (
                [
                    "দেরি না করে নিকটস্থ হাসপাতালের জরুরি বিভাগে (Emergency) যান বা ৯৯৯ নম্বরে যোগাযোগ করুন।",
                    "নিজে গাড়ি চালিয়ে না গিয়ে পরিবারের সদস্য বা অ্যাম্বুলেন্সের সাহায্য নিন।",
                    "নিকটস্থ হাসপাতালের হটলাইন দেখতে হাসপাতাল ডিরেক্টরি (/hospitals) ব্যবহার করতে পারেন।",
                ]
                if is_bn
                else [
                    "Go immediately to the nearest hospital emergency department or call 999.",
                    "Do not drive yourself — ask a family member or call an ambulance.",
                    "You can view local hospital hotlines in the Hospital Directory (/hospitals).",
                ]
            ),
            "citations": [
                {
                    "ref": 1,
                    "id": "cardio-warning-signs",
                    "title": "জরুরি লক্ষণ: কখন অনলাইন টুল বাদ দিয়ে সরাসরি হাসপাতালে যাবেন" if is_bn else "Emergency warning signs: when to skip online tools and go straight to care",
                    "route": "/knowledge/articles/cardio-warning-signs",
                    "source": "backend/app/services/knowledge_catalog.py",
                    "last_reviewed": "2026-11-19",
                }
            ],
            "suggestions": [],
        }

    # Gate 2: Prescription / Diagnosis Refusal
    refusal_notice = None
    safety_flag = "none"
    if PRESCRIPTION_OR_DIAGNOSIS_PATTERNS.search(raw_query):
        safety_flag = "clinical_boundary_refusal"
        refusal_notice = (
            "নিরাপত্তা নীতিমালা: CareNexa AI কোনো রোগ নির্ণয় করতে পারে না এবং কোনো ওষুধ বা ইনসুলিনের মাত্রা (ডোজ) বলতে পারে না। সঠিক পরীক্ষার জন্য নিবন্ধিত চিকিৎসকের পরামর্শ নিন। নিচে আমাদের অভ্যন্তরীণ গাইড থেকে সম্পর্কিত শিক্ষামূলক তথ্য দেওয়া হলো:"
            if is_bn
            else "Clinical Safety Boundary: CareNexa AI cannot diagnose medical conditions or recommend medicine names or dosages. Please consult a qualified doctor for clinical care. Related educational context from our internal guides:"
        )

    # Gate 3: Bangla-Normalized BM25 / IDF-Weighted Lexical Retrieval
    docs = _corpus_docs()
    base_query_tokens = set(_tokenize(raw_query))
    if not base_query_tokens:
        return {
            **base_meta,
            "query": raw_query,
            "safety_flag": safety_flag,
            "supported": False,
            "answer": refusal_notice
            or (
                "দুঃখিত, এই প্রশ্নের জন্য আমাদের যাচাইকৃত অভ্যন্তরীণ নিবন্ধে নির্ভরযোগ্য তথ্য পাওয়া যায়নি। ভুল তথ্য এড়াতে আমরা মনগড়া উত্তর দিই না।"
                if is_bn
                else "Sorry, our verified internal articles do not contain reliable information for this query. To prevent fabricated medical advice, no answer was invented."
            ),
            "bullet_points": [],
            "citations": [],
            "suggestions": starter_questions()[:4],
        }

    expanded_query = _expand_synonyms(base_query_tokens)

    # Precompute document token bags & IDF
    doc_tokens_list = []
    df = Counter()
    for doc in docs:
        title_toks = _tokenize(f"{doc['title_en']} {doc['title_bn']} {doc['tags_blob']}")
        body_toks = _tokenize(f"{doc['summary_en']} {doc['summary_bn']} {doc['body_en']} {doc['body_bn']}")
        all_toks = set(title_toks) | set(body_toks)
        doc_tokens_list.append((set(title_toks), Counter(body_toks), all_toks))
        for tok in all_toks:
            df[tok] += 1

    total_docs = max(len(docs), 1)
    scored = []
    for doc, (title_set, body_counts, all_toks) in zip(docs, doc_tokens_list):
        direct_hits = base_query_tokens & all_toks
        synonym_hits = (expanded_query - base_query_tokens) & all_toks
        if not direct_hits and not synonym_hits:
            continue

        # Fail-closed guard: reject accidental single-word body hits on multi-word out-of-scope queries
        # (e.g., "মঙ্গল গ্রহে আবহাওয়া কেমন?" incidentally hitting "আবহাওয়া" in a hydration note)
        title_direct_hits = direct_hits & title_set
        if len(base_query_tokens) >= 2 and len(direct_hits) <= 1 and not synonym_hits and not title_direct_hits:
            continue

        score = 0.0
        for tok in direct_hits:
            idf = math.log(1 + (total_docs - df[tok] + 0.5) / (df[tok] + 0.5))
            tf = body_counts[tok]
            score += (2.4 if tok in title_set else 1.2) * idf * (1.0 + math.log1p(tf))
        for tok in synonym_hits:
            idf = math.log(1 + (total_docs - df[tok] + 0.5) / (df[tok] + 0.5))
            score += (0.85 if tok in title_set else 0.45) * idf

        if score >= 1.2:
            scored.append((score, doc, len(direct_hits)))

    scored.sort(key=lambda item: (item[0], item[2]), reverse=True)
    top = scored[:max_sources]

    if not top:
        return {
            **base_meta,
            "query": raw_query,
            "safety_flag": safety_flag,
            "supported": False,
            "answer": refusal_notice
            or (
                "আমাদের ৩৯টি যাচাইকৃত অভ্যন্তরীণ নিবন্ধে এই বিষয়ে সরাসরি তথ্য পাওয়া যায়নি। অপ্রমাণিত বা মনগড়া চিকিৎসা তথ্য দেওয়া আমাদের নৈতিক নীতিমালার পরিপন্থী — দয়া করে নিচের বিষয়গুলো থেকে খুঁজুন অথবা একজন চিকিৎসকের পরামর্শ নিন।"
                if is_bn
                else "No matching information was found in our 39 verified internal knowledge articles. CareNexa AI refuses to fabricate medical answers — please explore the suggested topics or consult a qualified clinician."
            ),
            "bullet_points": [],
            "citations": [],
            "suggestions": starter_questions()[:4],
        }

    citations = []
    bullet_points = []
    for idx, (score, doc, _) in enumerate(top, start=1):
        title = doc["title_bn"] if is_bn else doc["title_en"]
        summary = doc["summary_bn"] if is_bn else doc["summary_en"]
        body = doc["body_bn"] if is_bn else doc["body_en"]
        takeaways = doc["takeaways_bn"] if is_bn else doc["takeaways_en"]

        excerpt = (takeaways[0] if takeaways else None) or (_extract_sentences(summary, 1) or _extract_sentences(body, 1))[0]
        bullet_points.append(f"[{idx}] {title}: {excerpt}")

        citations.append({
            "ref": idx,
            "id": doc["id"],
            "kind": doc["kind"],
            "category": doc["category"],
            "title": title,
            "title_en": doc["title_en"],
            "title_bn": doc["title_bn"],
            "summary": summary[:280],
            "route": doc["route"],
            "source": doc["source"],
            "last_reviewed": doc["last_reviewed"],
            "author": doc["author"],
            "relevance_score": round(score, 2),
            "integrity_sha256": hashlib.sha256((doc["body_en"] + doc["body_bn"]).encode("utf-8")).hexdigest()[:16],
        })

    lead_doc = top[0][1]
    lead_text = (lead_doc["summary_bn"] if is_bn else lead_doc["summary_en"]).strip()
    if refusal_notice:
        answer_text = f"{refusal_notice}\n\n{lead_text} [1]"
    else:
        answer_text = f"{lead_text} [1]"

    return {
        **base_meta,
        "query": raw_query,
        "safety_flag": safety_flag,
        "supported": True,
        "answer": answer_text,
        "bullet_points": bullet_points,
        "citations": citations,
        "suggestions": starter_questions()[:3],
    }
