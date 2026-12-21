import os
from groq import Groq
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from database import get_connection, return_connection
from queries_rules import get_regulatory_chunks

router = APIRouter()
client = Groq(api_key=os.environ["GROQ_API_KEY"])

GROQ_MODEL = "openai/gpt-oss-120b"


class ExplainRequest(BaseModel):
    feature_id: str
    violation_type: str
    species: str
    language: str = "de"
    standard_section: str = "4.10"
    skip_cache: bool = False
    crown_diameter: float | None = None


PROMPT_TEMPLATE = """You are a municipal planning assistant explaining a previously detected
construction-rule violation to a non-expert municipal employee.

STRICT RULES:
1. Use ONLY the provided regulatory excerpts below.
2. Do not add legal interpretations beyond the excerpts.
3. Do not calculate, correct, or question the provided encroachment_m.
4. If the excerpts do not support the explanation, reply:
   "Die verfügbaren Regelwerksauszüge reichen für eine belastbare Erklärung nicht aus."
5. You MUST explicitly mention "DIN 18920" and the section number (e.g., "DIN 18920 Abschnitt 4.10") in your answer.
6. Answer in {language_name}.
7. Maximum 60 words.
8. Structure: violation → reason → practical mitigation.

INPUT:
violation_type: {violation_type}
species: {species}
encroachment_m: {encroachment_m} m

REGULATORY EXCERPTS:
{retrieved_chunks}
"""

LANGUAGE_NAMES = {"de": "German", "en": "English", "fa": "Persian (Farsi)"}


def get_tree_metrics(cur, feature_id: str, fallback_crown: float | None = None):
    """
    محاسبه radius_m، distance_m و encroachment_m برای یک درخت.
    اول در trees_current، اگر نبود در features.
    """
    # ۱. قطر تاج از trees_current
    cur.execute(
        "SELECT kronedurch FROM trees_current WHERE tree_id = %s AND deleted_at IS NULL",
        (feature_id,)
    )
    row = cur.fetchone()
    crown_val = None
    if row and row[0] is not None:
        crown_val = float(row[0])
    elif fallback_crown is not None:
        crown_val = float(fallback_crown)

    if crown_val is None:
        return {
            "error": "Die Informationen sind unzureichend. Der Kronendurchmesser fehlt, daher kann keine belastbare Aussage getroffen werden.",
            "radius_m": None,
            "distance_m": None,
            "encroachment_m": None,
            "is_inside": False
        }

    crown_diameter = crown_val
    radius_m = (crown_diameter / 2.0) + 1.5

    # ۲. هندسه درخت: اول trees_current، بعد features (با پیشوندهای tree:/street_tree:)
    geom = None
    cur.execute(
        "SELECT geom FROM trees_current WHERE tree_id = %s AND deleted_at IS NULL",
        (feature_id,)
    )
    row = cur.fetchone()
    if row and row[0] is not None:
        geom = row[0]

    if geom is None:
        for prefix in ("tree:", "street_tree:"):
            cur.execute(
                "SELECT geom FROM features WHERE feature_id = %s AND deleted_at IS NULL",
                (prefix + feature_id,)
            )
            row = cur.fetchone()
            if row and row[0] is not None:
                geom = row[0]
                break

    if geom is None:
        return {
            "error": "Die Informationen sind unzureichend. Kein nahegelegenes Gebäude gefunden.",
            "radius_m": radius_m,
            "distance_m": None,
            "encroachment_m": None,
            "is_inside": False
        }

    # ۳. فاصله تا نزدیک‌ترین ساختمان و بررسی داخل بودن
    cur.execute("""
        SELECT 
            ST_Distance(%s::geometry, b.geom) AS distance_m,
            ST_Contains(b.geom, %s::geometry) AS is_inside
        FROM (
          SELECT geom FROM buildings ORDER BY geom <-> %s::geometry LIMIT 1
        ) b
    """, (geom, geom, geom))
    row = cur.fetchone()
    if not row:
        return {
            "error": "Die Informationen sind unzureichend. Kein nahegelegenes Gebäude gefunden.",
            "radius_m": radius_m,
            "distance_m": None,
            "encroachment_m": None,
            "is_inside": False
        }

    distance_m = float(row[0]) if row[0] is not None else 999.0
    is_inside = bool(row[1])
    encroachment_m = max(0.0, radius_m - distance_m)

    return {
        "error": None,
        "radius_m": radius_m,
        "distance_m": distance_m,
        "encroachment_m": encroachment_m,
        "is_inside": is_inside
    }


def validate_explanation(explanation: str, language: str) -> tuple[bool, str]:
    """
    بررسی می‌کند که آیا پاسخ AI معیارهای لازم را دارد یا نه.
    خروجی: (آیا معتبر است، پیام خطا)
    """
    # ۱. بررسی طول
    word_count = len(explanation.split())
    if word_count > 80:
        return False, f"Response too long ({word_count} words, max 80)."

    if word_count < 10:
        return False, "Response too short (min 10 words)."

    # ۲. بررسی ارجاع قانونی (منعطف‌تر: DIN یا Norm یا Vorschrift)
    has_citation = any(
        phrase in explanation
        for phrase in ["DIN 18920", "DIN", "Norm", "Vorschrift", "Regelwerk"]
    )
    if not has_citation:
        return False, "Response does not cite a regulatory standard (DIN, Norm, etc.)."

    # ۳. بررسی زبان (برای آلمانی)
    if language == "de":
        german_words = ["der", "die", "das", "und", "ist", "nicht", "sind"]
        if not any(word in explanation.lower() for word in german_words):
            return False, "Response does not appear to be in German."

    return True, ""


def _refs_for(violation_type: str, query_text: str, section: str, limit: int = 3):
    try:
        chunks = get_regulatory_chunks(violation_type, query_text=query_text, limit=limit, standard_section=section)
    except Exception:
        return []
    return [
        {
            "standard_id": c["standard_id"],
            "section": c["section"],
            "text": c["text"],
            "similarity": round(float(c.get("similarity", 0.0)), 3),
        }
        for c in chunks
    ]


@router.post("/api/rules/explain")
def explain_violation(req: ExplainRequest):
    req.feature_id = req.feature_id.split(":", 1)[-1]
    conn = get_connection()
    try:
        cur = conn.cursor()

        # ۱. محاسبه radius_m، distance_m، encroachment_m
        metrics = get_tree_metrics(cur, req.feature_id, req.crown_diameter)

        # ۲. اگر خطا (نبود قطر تاج یا ساختمان): پاسخ 200 با پیام آلمانی
        if metrics["error"]:
            refs = _refs_for(req.violation_type, f"{req.violation_type} bei {req.species}", req.standard_section)
            cur.close()
            return {
                "explanation": metrics["error"],
                "cached": False,
                "overlap_amount": None,
                "radius_m": metrics["radius_m"],
                "distance_m": metrics["distance_m"],
                "encroachment_m": metrics["encroachment_m"],
                "source_section": req.standard_section,
                "model_version": "rule-based",
                "language": req.language,
                "data_quality_warning": False,
                "references": refs
            }

        radius_m = metrics["radius_m"]
        distance_m = metrics["distance_m"]
        encroachment_m = metrics["encroachment_m"]
        is_inside = metrics["is_inside"]

        # ۳. بررسی کش (اگر skip_cache=False)
        if not req.skip_cache:
            cur.execute(
                "SELECT explanation FROM rule_explanations WHERE feature_id = %s AND violation_type = %s",
                (req.feature_id, req.violation_type),
            )
            row = cur.fetchone()
            if row:
                refs = _refs_for(req.violation_type, f"{req.violation_type} bei {req.species}", req.standard_section)
                cur.close()
                return {
                    "explanation": row[0],
                    "cached": True,
                    "overlap_amount": encroachment_m,
                    "radius_m": radius_m,
                    "distance_m": distance_m,
                    "encroachment_m": encroachment_m,
                    "data_quality_warning": is_inside,
                    "references": refs,
                }

        # ۴. اگر فاصله >= radius و درخت بیرون ساختمان باشد: پاسخ قاعده‌محور (بدون LLM)
        if distance_m >= radius_m and not is_inside:
            refs = _refs_for(req.violation_type, f"{req.violation_type} bei {req.species}", req.standard_section)
            cur.close()
            return {
                "explanation": f"Kein Konflikt: Der Abstand zum nächsten Gebäude beträgt {distance_m:.2f} m. Daher ist keine DIN 18920 Erklärung erforderlich.",
                "cached": False,
                "overlap_amount": encroachment_m,
                "radius_m": radius_m,
                "distance_m": distance_m,
                "encroachment_m": encroachment_m,
                "source_section": req.standard_section,
                "model_version": "rule-based",
                "language": req.language,
                "data_quality_warning": is_inside,
                "references": refs,
            }

        # --- دریافت chunkهای مرتبط از پایگاه دانش ---
        query_text = f"{req.violation_type} bei {req.species} mit Überlappung von {encroachment_m} m"
        chunks = get_regulatory_chunks(req.violation_type, query_text=query_text, limit=3,
                                       standard_section=req.standard_section)
        if not chunks:
            raise HTTPException(
                status_code=404,
                detail="No regulatory chunks found for this violation type."
            )

        refs = [
            {
                "standard_id": c["standard_id"],
                "section": c["section"],
                "text": c["text"],
                "similarity": round(float(c.get("similarity", 0.0)), 3),
            }
            for c in chunks
        ]

        retrieved_chunks = "\n\n".join(
            f"[{c['standard_id']} Abschnitt {c['section']}]\n{c['text']}"
            for c in chunks
        )

        prompt = PROMPT_TEMPLATE.format(
            violation_type=req.violation_type,
            species=req.species,
            encroachment_m=encroachment_m,
            language_name=LANGUAGE_NAMES.get(req.language, "German"),
            retrieved_chunks=retrieved_chunks,
        )

        completion = client.chat.completions.create(
            model=GROQ_MODEL,
            max_tokens=1000,
            temperature=0,
            messages=[{"role": "user", "content": prompt}],
        )
        explanation = completion.choices[0].message.content.strip()

        # --- اعتبارسنجی پاسخ ---
        is_valid, error_msg = validate_explanation(explanation, req.language)
        if not is_valid:
            raise HTTPException(
                status_code=422,
                detail=f"AI response failed validation: {error_msg}"
            )

        # --- ذخیره در کش (فقط اگر معتبر باشد و skip_cache=False) ---
        if not req.skip_cache:
            cur.execute(
                """
                INSERT INTO rule_explanations 
                    (feature_id, violation_type, explanation, source_section, model_version, language)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (
                    req.feature_id,
                    req.violation_type,
                    explanation,
                    req.standard_section,
                    GROQ_MODEL,
                    req.language
                ),
            )
            conn.commit()
        cur.close()

        return {
            "explanation": explanation,
            "cached": False,
            "overlap_amount": encroachment_m,
            "radius_m": radius_m,
            "distance_m": distance_m,
            "encroachment_m": encroachment_m,
            "source_section": req.standard_section,
            "model_version": GROQ_MODEL,
            "language": req.language,
            "data_quality_warning": is_inside,
            "references": refs,
        }
    finally:
        return_connection(conn)