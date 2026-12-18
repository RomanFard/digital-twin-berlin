import os
from getpass import getpass
import json
import time
import re
import math
from datetime import datetime
from collections import defaultdict

from groq import Groq
import psycopg2
from sentence_transformers import SentenceTransformer
from pgvector.psycopg2 import register_vector

# --- تنظیمات ---
DB_CONFIG = {
    "dbname": "trees_berlin",
    "user": "postgres",
    "password": os.environ.get("DB_PASSWORD") or getpass("DB password: "),
    "host": "127.0.0.1",
    "port": "5432"
}
GROQ_API_KEY = os.environ.get("GROQ_API_KEY")
GROQ_MODEL = "openai/gpt-oss-120b"

GOLDEN_PATH = "eval/golden_v2.json"
RESULTS_CSV = "eval/results_v2_raw.csv"
RESULTS_ML_CSV = "eval/results_v2_B3ml.csv"
SUMMARY_MD = "eval/summary_v2.md"

REPEATS = 1

# مدل‌های embedding
model_std = SentenceTransformer('all-MiniLM-L6-v2')
model_ml = SentenceTransformer('paraphrase-multilingual-MiniLM-L12-v2')

PROMPT_TEMPLATE = """Du bist ein kommunaler Planungsassistent zur Baumschutzprüfung.

REGELN:
1. Begründe die Erklärung ausschließlich mit den bereitgestellten Auszügen; ohne Auszüge: allgemeines Wissen, aber ohne Abschnittsnummer zu erfinden.
2. Berechne oder hinterfrage radius_m, distance_m, encroachment_m nicht.
3. Nenne den DIN-18920-Abschnitt, auf dem die Aussage beruht, falls einer zutrifft; sonst null.
4. verdict: 'violation' wenn encroachment_m > 0; 'no_violation' wenn encroachment_m = 0; 'insufficient_info' nur wenn crown_diameter/encroachment_m fehlt; 'out_of_scope' wenn die Frage nicht zum Baumschutz bei Bauvorhaben gehört. Das Verdikt wird allein aus encroachment_m bestimmt, nicht aus den Regelwerksauszügen.
5. Antworte NUR mit einem JSON-Objekt:
{{"verdict": "violation"|"no_violation"|"insufficient_info"|"out_of_scope", "cited_section": "<z.B. 4.10>" oder null, "explanation": "<max. 60 Wörter, Deutsch>"}}

INPUT:
question: {question}
violation_type: {violation_type}
species: {species}
crown_diameter: {crown_diameter}
radius_m: {radius_m}
distance_m: {distance_m}
encroachment_m: {encroachment_m}

REGELWERKSAUSZÜGE:
{excerpts}
"""

def get_conn():
    conn = psycopg2.connect(**DB_CONFIG)
    register_vector(conn)
    return conn

def get_regulatory_chunks(violation_type, query_text, limit=3, standard_section="4.10"):
    """B3: embedding قدیمی (all-MiniLM-L6-v2)"""
    conn = get_conn()
    try:
        cur = conn.cursor()
        query_embedding = model_std.encode(query_text, normalize_embeddings=True).tolist()
        query = """
            SELECT rc.id, rc.standard_id, rc.version, rc.section, rc.text,
                   CASE WHEN rc.embedding IS NOT NULL AND %s::text IS NOT NULL 
                        THEN 1 - (rc.embedding <=> %s::vector) 
                        ELSE 0.0 END AS similarity
            FROM regulatory_chunks rc
            JOIN violation_mapping vm ON rc.section = vm.section AND rc.standard_id = vm.standard_id
            WHERE vm.violation_type = %s
        """
        params = [query_text, query_embedding, violation_type]
        if standard_section:
            query += " AND rc.section = %s"
            params.append(standard_section)
        query += " ORDER BY similarity DESC, vm.priority ASC, rc.id ASC LIMIT %s"
        params.append(limit)
        cur.execute(query, tuple(params))
        rows = cur.fetchall()
        return [{"id": r[0], "standard_id": r[1], "version": r[2], "section": r[3], "text": r[4], "similarity": float(r[5]) if r[5] else 0.0} for r in rows]
    finally:
        conn.close()

def get_regulatory_chunks_ml(violation_type, query_text, limit=3, standard_section="4.10"):
    """B3ML: embedding جدید (paraphrase-multilingual-MiniLM-L12-v2) روی ستون embedding_ml"""
    conn = get_conn()
    try:
        cur = conn.cursor()
        query_embedding = model_ml.encode(query_text, normalize_embeddings=True).tolist()
        query = """
            SELECT rc.id, rc.standard_id, rc.version, rc.section, rc.text,
                   CASE WHEN rc.embedding_ml IS NOT NULL AND %s::text IS NOT NULL 
                        THEN 1 - (rc.embedding_ml <=> %s::vector) 
                        ELSE 0.0 END AS similarity
            FROM regulatory_chunks rc
            JOIN violation_mapping vm ON rc.section = vm.section AND rc.standard_id = vm.standard_id
            WHERE vm.violation_type = %s
        """
        params = [query_text, query_embedding, violation_type]
        if standard_section:
            query += " AND rc.section = %s"
            params.append(standard_section)
        query += " ORDER BY similarity DESC, vm.priority ASC, rc.id ASC LIMIT %s"
        params.append(limit)
        cur.execute(query, tuple(params))
        rows = cur.fetchall()
        return [{"id": r[0], "standard_id": r[1], "version": r[2], "section": r[3], "text": r[4], "similarity": float(r[5]) if r[5] else 0.0} for r in rows]
    finally:
        conn.close()

def get_all_chunks():
    conn = get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT id, standard_id, version, section, text FROM regulatory_chunks ORDER BY id")
        rows = cur.fetchall()
        return [{"id": r[0], "standard_id": r[1], "version": r[2], "section": r[3], "text": r[4]} for r in rows]
    finally:
        conn.close()

def build_excerpts(condition, scenario, all_chunks_cache):
    """خروجی: (excerpts_text, retrieved_chunk_ids)"""
    if condition == "B0":
        return "Keine Regelwerksauszüge bereitgestellt.", []
    elif condition == "B1":
        chunks = all_chunks_cache
        chunk_ids = [c["id"] for c in chunks]
        text = "\n\n".join(f"[DIN 18920 Abschnitt {c['section']}]\n{c['text']}" for c in chunks)
        return text, chunk_ids
    elif condition == "B3":
        query_text = f"{scenario['violation_type']} bei {scenario['species']} mit Überlappung von {scenario.get('encroachment_m') or 0} m"
        chunks = get_regulatory_chunks(scenario["violation_type"], query_text, limit=3, standard_section="4.10")
        chunk_ids = [c["id"] for c in chunks]
        text = "\n\n".join(f"[DIN 18920 Abschnitt {c['section']}]\n{c['text']}" for c in chunks)
        return text, chunk_ids
    elif condition == "B3ML":
        query_text = f"{scenario['violation_type']} bei {scenario['species']} mit Überlappung von {scenario.get('encroachment_m') or 0} m"
        chunks = get_regulatory_chunks_ml(scenario["violation_type"], query_text, limit=3, standard_section="4.10")
        chunk_ids = [c["id"] for c in chunks]
        text = "\n\n".join(f"[DIN 18920 Abschnitt {c['section']}]\n{c['text']}" for c in chunks)
        return text, chunk_ids
    return "", []

def call_groq(client, prompt):
    for attempt in range(6):
        try:
            resp = client.chat.completions.create(
                model=GROQ_MODEL,
                messages=[{"role": "user", "content": prompt}],
                temperature=0,
                max_tokens=1500,
            )
            return resp
        except Exception as e:
            if "429" in str(e) or "rate" in str(e).lower():
                time.sleep(2 ** attempt)
            else:
                time.sleep(2)
    return None

def parse_response(raw):
    if not raw:
        return None, None, None, False
    try:
        json_match = re.search(r'\{.*\}', raw, re.DOTALL)
        if not json_match:
            return None, None, None, False
        data = json.loads(json_match.group())
        return data.get("verdict"), data.get("cited_section"), data.get("explanation"), True
    except:
        return None, None, None, False

def main():
    with open(GOLDEN_PATH, "r", encoding="utf-8") as f:
        scenarios = json.load(f)

    all_chunks_cache = get_all_chunks()
    client = Groq(api_key=GROQ_API_KEY)

    # --- B3 و B3ML ---
    results_b3 = []
    results_b3ml = []

    for scenario in scenarios:
        # B3
        excerpts, chunk_ids = build_excerpts("B3", scenario, all_chunks_cache)
        prompt = PROMPT_TEMPLATE.format(
            question=scenario["question"], violation_type=scenario["violation_type"],
            species=scenario["species"], crown_diameter=scenario.get("crown_diameter"),
            radius_m=scenario.get("radius_m"), distance_m=scenario.get("distance_m"),
            encroachment_m=scenario.get("encroachment_m"), excerpts=excerpts,
        )
        print(f"B3: {scenario['id']}")
        resp = call_groq(client, prompt)
        if resp:
            raw = resp.choices[0].message.content
            finish = resp.choices[0].finish_reason
            pt = resp.usage.prompt_tokens
            ct = resp.usage.completion_tokens
        else:
            raw, finish, pt, ct = "", "failed", 0, 0
        verdict, section, explanation, parse_ok = parse_response(raw)
        results_b3.append({
            "scenario_id": scenario["id"], "category": scenario["category"],
            "violation_type": scenario["violation_type"], "condition": "B3",
            "status": "ok" if resp else "failed", "finish_reason": finish,
            "prompt_tokens": pt, "completion_tokens": ct,
            "raw_response": raw, "parsed_verdict": verdict, "parsed_section": section,
            "parsed_explanation": explanation, "parse_ok": parse_ok,
            "retrieval_empty": len(chunk_ids) == 0,
            "retrieved_chunk_ids": json.dumps(chunk_ids),
        })
        time.sleep(1)

        # B3ML
        excerpts_ml, chunk_ids_ml = build_excerpts("B3ML", scenario, all_chunks_cache)
        prompt_ml = PROMPT_TEMPLATE.format(
            question=scenario["question"], violation_type=scenario["violation_type"],
            species=scenario["species"], crown_diameter=scenario.get("crown_diameter"),
            radius_m=scenario.get("radius_m"), distance_m=scenario.get("distance_m"),
            encroachment_m=scenario.get("encroachment_m"), excerpts=excerpts_ml,
        )
        print(f"B3ML: {scenario['id']}")
        resp_ml = call_groq(client, prompt_ml)
        if resp_ml:
            raw_ml = resp_ml.choices[0].message.content
            finish_ml = resp_ml.choices[0].finish_reason
            pt_ml = resp_ml.usage.prompt_tokens
            ct_ml = resp_ml.usage.completion_tokens
        else:
            raw_ml, finish_ml, pt_ml, ct_ml = "", "failed", 0, 0
        verdict_ml, section_ml, explanation_ml, parse_ok_ml = parse_response(raw_ml)
        results_b3ml.append({
            "scenario_id": scenario["id"], "category": scenario["category"],
            "violation_type": scenario["violation_type"], "condition": "B3ML",
            "status": "ok" if resp_ml else "failed", "finish_reason": finish_ml,
            "prompt_tokens": pt_ml, "completion_tokens": ct_ml,
            "raw_response": raw_ml, "parsed_verdict": verdict_ml, "parsed_section": section_ml,
            "parsed_explanation": explanation_ml, "parse_ok": parse_ok_ml,
            "retrieval_empty": len(chunk_ids_ml) == 0,
            "retrieved_chunk_ids": json.dumps(chunk_ids_ml),
        })
        time.sleep(1)

    import pandas as pd
    pd.DataFrame(results_b3).to_csv(RESULTS_CSV, index=False, encoding="utf-8-sig")
    pd.DataFrame(results_b3ml).to_csv(RESULTS_ML_CSV, index=False, encoding="utf-8-sig")
    print(f"\n✅ B3 saved to {RESULTS_CSV}")
    print(f"✅ B3ML saved to {RESULTS_ML_CSV}")

if __name__ == "__main__":
    main()