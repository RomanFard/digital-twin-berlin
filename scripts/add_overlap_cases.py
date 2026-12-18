import json
import psycopg2
import os
from getpass import getpass

DB_CONFIG = {
    "dbname": "trees_berlin",
    "user": "postgres",
    "password": os.environ.get("DB_PASSWORD") or getpass("DB password: "),
    "host": "127.0.0.1",
    "port": "5432"
}

def get_overlap_trees():
    conn = psycopg2.connect(**DB_CONFIG)
    cur = conn.cursor()
    # پیدا کردن درختانی که با ساختمان همپوشانی دارند
    cur.execute("""
        SELECT DISTINCT t.tree_id, t.art_dtsch, t.kronedurch, t.stammumfg
        FROM trees_current t
        JOIN buildings b ON ST_Intersects(t.geom, b.geom)
        WHERE t.kronedurch IS NOT NULL 
          AND t.deleted_at IS NULL
        LIMIT 5
    """)
    rows = cur.fetchall()
    conn.close()
    return rows

def main():
    trees = get_overlap_trees()
    if not trees:
        print("No overlapping trees found.")
        return

    # بارگذاری Golden Dataset
    with open("eval/golden_dataset.json", "r", encoding="utf-8") as f:
        golden = json.load(f)

    # افزودن موارد جدید
    new_cases = []
    for tree_id, species, crown, trunk in trees:
        case = {
            "id": f"overlap_{tree_id}",
            "feature_id": tree_id,
            "species": species or "Unbekannt",
            "violation_type": "root_damage",
            "crown_diameter": crown,
            "stammumfg": trunk,
            "question": f"Ist der Wurzelbereich von {species or 'Unbekannt'} durch das nahe Gebäude gefährdet?",
            "reference_answer": f"Ja, es liegt ein Verstoß vor. Der Baum steht innerhalb des Gebäudes. Gemäß DIN 18920 Abschnitt 4.10 ist der Wurzelbereich zu schützen."
        }
        new_cases.append(case)

    golden.extend(new_cases)

    # ذخیره
    with open("eval/golden_dataset.json", "w", encoding="utf-8") as f:
        json.dump(golden, f, indent=2, ensure_ascii=False)

    print(f"Added {len(new_cases)} overlap cases. Total cases: {len(golden)}")

if __name__ == "__main__":
    main()