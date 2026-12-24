import os
from groq import Groq
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from core.database import get_connection, return_connection
from queries_rules import get_regulatory_chunks
from analyses.encroachment.geometry import get_tree_metrics
from analyses.encroachment.validate import validate_explanation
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
   "Die verfأ¼gbaren Regelwerksauszأ¼ge reichen fأ¼r eine belastbare Erklأ¤rung nicht aus."
5. You MUST explicitly mention "DIN 18920" and the section number (e.g., "DIN 18920 Abschnitt 4.10") in your answer.
6. Answer in {language_name}.
7. Maximum 60 words.
8. Structure: violation â†’ reason â†’ practical mitigation.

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
    ظ…ط­ط§ط³ط¨ظ‡ radius_mطŒ distance_m ظˆ encroachment_m ط¨ط±ط§غŒ غŒع© ط¯ط±ط®طھ.
    ط§ظˆظ„ ط¯ط± trees_currentطŒ ط§ع¯ط± ظ†ط¨ظˆط¯ ط¯ط± features.
    """
    # غ±. ظ‚ط·ط± طھط§ط¬ ط§ط² trees_current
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

    # غ². ظ‡ظ†ط¯ط³ظ‡ ط¯ط±ط®طھ: ط§ظˆظ„ trees_currentطŒ ط¨ط¹ط¯ features (ط¨ط§ ظ¾غŒط´ظˆظ†ط¯ظ‡ط§غŒ tree:/street_tree:)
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
            "error": "Die Informationen sind unzureichend. Kein nahegelegenes Gebأ¤ude gefunden.",
            "radius_m": radius_m,
            "distance_m": None,
            "encroachment_m": None,
            "is_inside": False
        }

    # غ³. ظپط§طµظ„ظ‡ طھط§ ظ†ط²ط¯غŒع©â€Œطھط±غŒظ† ط³ط§ط®طھظ…ط§ظ† ظˆ ط¨ط±ط±ط³غŒ ط¯ط§ط®ظ„ ط¨ظˆط¯ظ†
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
            "error": "Die Informationen sind unzureichend. Kein nahegelegenes Gebأ¤ude gefunden.",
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
    ط¨ط±ط±ط³غŒ ظ…غŒâ€Œع©ظ†ط¯ ع©ظ‡ ط¢غŒط§ ظ¾ط§ط³ط® AI ظ…ط¹غŒط§ط±ظ‡ط§غŒ ظ„ط§ط²ظ… ط±ط§ ط¯ط§ط±ط¯ غŒط§ ظ†ظ‡.
    ط®ط±ظˆط¬غŒ: (ط¢غŒط§ ظ…ط¹طھط¨ط± ط§ط³طھطŒ ظ¾غŒط§ظ… ط®ط·ط§)
    """
    # غ±. ط¨ط±ط±ط³غŒ ط·ظˆظ„
    word_count = len(explanation.split())
    if word_count > 80:
        return False, f"Response too long ({word_count} words, max 80)."

    if word_count < 10:
        return False, "Response too short (min 10 words)."

    # غ². ط¨ط±ط±ط³غŒ ط§ط±ط¬ط§ط¹ ظ‚ط§ظ†ظˆظ†غŒ (ظ…ظ†ط¹ط·ظپâ€Œطھط±: DIN غŒط§ Norm غŒط§ Vorschrift)
    has_citation = any(
        phrase in explanation
        for phrase in ["DIN 18920", "DIN", "Norm", "Vorschrift", "Regelwerk"]
    )
    if not has_citation:
        return False, "Response does not cite a regulatory standard (DIN, Norm, etc.)."

    # غ³. ط¨ط±ط±ط³غŒ ط²ط¨ط§ظ† (ط¨ط±ط§غŒ ط¢ظ„ظ…ط§ظ†غŒ)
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

        # غ±. ظ…ط­ط§ط³ط¨ظ‡ radius_mطŒ distance_mطŒ encroachment_m
        metrics = get_tree_metrics(cur, req.feature_id, req.crown_diameter)

        # غ². ط§ع¯ط± ط®ط·ط§ (ظ†ط¨ظˆط¯ ظ‚ط·ط± طھط§ط¬ غŒط§ ط³ط§ط®طھظ…ط§ظ†): ظ¾ط§ط³ط® 200 ط¨ط§ ظ¾غŒط§ظ… ط¢ظ„ظ…ط§ظ†غŒ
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

        # غ³. ط¨ط±ط±ط³غŒ ع©ط´ (ط§ع¯ط± skip_cache=False)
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

        # غ´. ط§ع¯ط± ظپط§طµظ„ظ‡ >= radius ظˆ ط¯ط±ط®طھ ط¨غŒط±ظˆظ† ط³ط§ط®طھظ…ط§ظ† ط¨ط§ط´ط¯: ظ¾ط§ط³ط® ظ‚ط§ط¹ط¯ظ‡â€Œظ…ط­ظˆط± (ط¨ط¯ظˆظ† LLM)
        if distance_m >= radius_m and not is_inside:
            refs = _refs_for(req.violation_type, f"{req.violation_type} bei {req.species}", req.standard_section)
            cur.close()
            return {
                "explanation": f"Kein Konflikt: Der Abstand zum nأ¤chsten Gebأ¤ude betrأ¤gt {distance_m:.2f} m. Daher ist keine DIN 18920 Erklأ¤rung erforderlich.",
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

        # --- ط¯ط±غŒط§ظپطھ chunkظ‡ط§غŒ ظ…ط±طھط¨ط· ط§ط² ظ¾ط§غŒع¯ط§ظ‡ ط¯ط§ظ†ط´ ---
        query_text = f"{req.violation_type} bei {req.species} mit أœberlappung von {encroachment_m} m"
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

        # --- ط§ط¹طھط¨ط§ط±ط³ظ†ط¬غŒ ظ¾ط§ط³ط® ---
        is_valid, error_msg = validate_explanation(explanation, req.language)
        if not is_valid:
            raise HTTPException(
                status_code=422,
                detail=f"AI response failed validation: {error_msg}"
            )

        # --- ط°ط®غŒط±ظ‡ ط¯ط± ع©ط´ (ظپظ‚ط· ط§ع¯ط± ظ…ط¹طھط¨ط± ط¨ط§ط´ط¯ ظˆ skip_cache=False) ---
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
