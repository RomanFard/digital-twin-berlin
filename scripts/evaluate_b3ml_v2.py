import os
from getpass import getpass
import json
import time
import re
import sys
import pandas as pd
from groq import Groq
from sentence_transformers import SentenceTransformer
from pgvector.psycopg2 import register_vector
import psycopg2

# --- Import از evaluate_v2.py اصلی ---
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from evaluate_v2 import (
    PROMPT_TEMPLATE,       # همان prompt اصلی
    get_conn,              # همان اتصال
    build_excerpts,        # همان تابع (برای B0/B1/B3)
    call_groq,             # همان تابع
    parse_response,        # همان تابع
    get_all_chunks,        # همان تابع
    # get_regulatory_chunks را import نمی‌کنیم، چون می‌خواهیم نسخه ML را بسازیم
)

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
RESULTS_ML_CSV = "eval/results_v2_B3ml_v2.csv"

model_ml = SentenceTransformer('paraphrase-multilingual-MiniLM-L12-v2')

# --- تابع بازیابی B3ML (دقیقاً مثل B3، فقط ستون و مدل embedding متفاوت) ---
def get_regulatory_chunks_ml(violation_type, query_text, limit=3, standard_section="4.10"):
    conn = psycopg2.connect(**DB_CONFIG)
    register_vector(conn)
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

def build_excerpts_ml(scenario, all_chunks_cache):
    """B3ML: دقیقاً مثل B3، با مدل ML."""
    violation_type = scenario["violation_type"]
    query_text = f"{violation_type} bei {scenario['species']} mit Überlappung von {scenario.get('encroachment_m') or 0} m"
    chunks = get_regulatory_chunks_ml(violation_type, query_text, limit=3, standard_section="4.10")
    if not chunks:
        return "Keine Regelwerksauszüge bereitgestellt.", []
    chunk_ids = [c["id"] for c in chunks]
    text = "\n\n".join(f"[DIN 18920 Abschnitt {c['section']}]\n{c['text']}" for c in chunks)
    return text, chunk_ids

def main():
    with open(GOLDEN_PATH, "r", encoding="utf-8") as f:
        scenarios = json.load(f)

    all_chunks_cache = get_all_chunks()
    client = Groq(api_key=GROQ_API_KEY)

    results = []
    for scenario in scenarios:
        excerpts, chunk_ids = build_excerpts_ml(scenario, all_chunks_cache)
        
        prompt = PROMPT_TEMPLATE.format(
            question=scenario["question"],
            violation_type=scenario["violation_type"],
            species=scenario["species"],
            crown_diameter=scenario.get("crown_diameter"),
            radius_m=scenario.get("radius_m"),
            distance_m=scenario.get("distance_m"),
            encroachment_m=scenario.get("encroachment_m"),
            excerpts=excerpts,
        )
        
        print(f"B3ML: {scenario['id']}")
        resp = call_groq(client, prompt)
        if resp:
            raw = resp.choices[0].message.content
            finish = resp.choices[0].finish_reason
            pt = resp.usage.prompt_tokens
            ct = resp.usage.completion_tokens
        else:
            raw, finish, pt, ct = "", "failed", 0, 0
        
        verdict, section, explanation, parse_ok = parse_response(raw)
        
        results.append({
            "scenario_id": scenario["id"],
            "category": scenario["category"],
            "violation_type": scenario["violation_type"],
            "condition": "B3ML",
            "status": "ok" if resp else "failed",
            "finish_reason": finish,
            "prompt_tokens": pt,
            "completion_tokens": ct,
            "raw_response": raw,
            "parsed_verdict": verdict,
            "parsed_section": section,
            "parsed_explanation": explanation,
            "parse_ok": parse_ok,
            "retrieval_empty": len(chunk_ids) == 0,
            "retrieved_chunk_ids": json.dumps(chunk_ids),
        })
        time.sleep(1)

    pd.DataFrame(results).to_csv(RESULTS_ML_CSV, index=False, encoding="utf-8-sig")
    print(f"\n✅ Saved {len(results)} rows to {RESULTS_ML_CSV}")

if __name__ == "__main__":
    main()