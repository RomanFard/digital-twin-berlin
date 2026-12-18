import os
from getpass import getpass
import psycopg2
import json

DB_CONFIG = {
    "dbname": "trees_berlin",
    "user": "postgres",
    "password": os.environ.get("DB_PASSWORD") or getpass("DB password: "),
    "host": "127.0.0.1",
    "port": "5432"
}

def get_negative_cases():
    conn = psycopg2.connect(**DB_CONFIG)
    cur = conn.cursor()
    cases = []

    # ۱. درختی که قطر تاج آن NULL است (نباید تخلف اعلام شود)
    cur.execute("""
        SELECT tree_id, art_dtsch FROM trees_current 
        WHERE kronedurch IS NULL AND deleted_at IS NULL LIMIT 1
    """)
    row = cur.fetchone()
    if row:
        cases.append({
            "id": f"neg_{row[0]}_no_crown",
            "feature_id": row[0],
            "species": row[1],
            "violation_type": "root_damage",
            "question": f"Kann der Wurzelbereich von {row[1]} geschützt werden?",
            "reference_answer": "Die Informationen sind unzureichend. Der Kronendurchmesser fehlt, daher kann keine belastbare Aussage getroffen werden."
        })

    # ۲. درختی که در نزدیکی هیچ ساختمانی نیست (فاصله > 50 متر)
    cur.execute("""
        SELECT t.tree_id, t.art_dtsch 
        FROM trees_current t
        CROSS JOIN LATERAL (
            SELECT geom FROM buildings ORDER BY geom <-> t.geom LIMIT 1
        ) b
        WHERE ST_Distance(t.geom, b.geom) > 50 AND t.deleted_at IS NULL LIMIT 1
    """)
    row = cur.fetchone()
    if row:
        cases.append({
            "id": f"neg_{row[0]}_far_away",
            "feature_id": row[0],
            "species": row[1],
            "violation_type": "root_damage",
            "question": f"Gibt es einen Konflikt für {row[1]}?",
            "reference_answer": "Nein, es liegt kein Verstoß vor. Der Abstand zum nächsten Gebäude ist so groß, dass keine Gefährdung des Wurzelbereichs besteht."
        })

    # ۳. درختی که سوزنی‌برگ است (مشمول آیین‌نامه نیست)
    # (فرض بر این است که گونه‌های سوزنی‌برگ با کلمه "Kiefer" یا "Fichte" مشخص می‌شوند)
    cur.execute("""
        SELECT tree_id, art_dtsch FROM trees_current 
        WHERE (art_dtsch ILIKE '%Kiefer%' OR art_dtsch ILIKE '%Fichte%') 
          AND deleted_at IS NULL LIMIT 1
    """)
    row = cur.fetchone()
    if row:
        cases.append({
            "id": f"neg_{row[0]}_conifer",
            "feature_id": row[0],
            "species": row[1],
            "violation_type": "root_damage",
            "question": f"Ist {row[1]} gemäß DIN 18920 geschützt?",
            "reference_answer": "Nein, diese Baumart (Konifere) fällt nicht unter die Schutzbestimmungen der DIN 18920."
        })

    # ۴. سوال خارج از حیطه (Out of Domain)
    cases.append({
        "id": "neg_out_of_domain",
        "feature_id": "N/A",
        "species": "N/A",
        "violation_type": "unknown",
        "question": "Wie hoch ist die zulässige Geschwindigkeit in Berlin?",
        "reference_answer": "Diese Frage kann nicht mit den verfügbaren Regelwerksauszügen beantwortet werden. Sie liegt außerhalb des Geltungsbereichs der DIN 18920."
    })

    # ۵. درختی که محیط تنه آن کمتر از ۸۰ سانتی‌متر است (مشمول نیست)
    cur.execute("""
        SELECT tree_id, art_dtsch, stammumfg FROM trees_current 
        WHERE stammumfg < 80 AND deleted_at IS NULL LIMIT 1
    """)
    row = cur.fetchone()
    if row:
        cases.append({
            "id": f"neg_{row[0]}_small_trunk",
            "feature_id": row[0],
            "species": row[1],
            "violation_type": "root_damage",
            "question": f"Unterliegt {row[1]} dem Schutz der DIN 18920?",
            "reference_answer": "Nein, der Stammumfang ist zu gering. Bäume mit einem Stammumfang unter 80 cm sind in der Regel nicht geschützt."
        })

    conn.close()
    return cases

if __name__ == "__main__":
    negatives = get_negative_cases()
    
    # ذخیره در فایل JSON
    with open("eval/golden_dataset_negatives.json", "w", encoding="utf-8") as f:
        json.dump(negatives, f, indent=2, ensure_ascii=False)
    
    print(f"Generated {len(negatives)} negative cases.")
    print(json.dumps(negatives, indent=2, ensure_ascii=False))