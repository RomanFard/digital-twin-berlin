import os
from getpass import getpass
import psycopg2
import json
import random

DB_CONFIG = {
    "dbname": "trees_berlin",
    "user": "postgres",
    "password": os.environ.get("DB_PASSWORD") or getpass("DB password: "),
    "host": "127.0.0.1",
    "port": "5432"
}

def get_random_trees(limit=15):
    conn = psycopg2.connect(**DB_CONFIG)
    cur = conn.cursor()
    # انتخاب درختانی که اطلاعات قطر تاج و گونه دارند
    cur.execute("""
        SELECT tree_id, art_bot, art_dtsch, kronedurch, stammumfg, geom
        FROM trees_current 
        WHERE kronedurch IS NOT NULL AND kronedurch > 0 
          AND art_bot IS NOT NULL
          AND deleted_at IS NULL
        LIMIT %s
    """, (limit,))
    rows = cur.fetchall()
    conn.close()
    return rows

def calculate_case(tree_id, art_bot, art_dtsch, crown_diameter, trunk_circumference, geom_wkt):
    conn = psycopg2.connect(**DB_CONFIG)
    cur = conn.cursor()
    
    # محاسبه فاصله تا نزدیک‌ترین ساختمان
    cur.execute("""
        SELECT b.building_id, ST_Distance(t.geom, b.geom) AS dist_m
        FROM trees_current t
        CROSS JOIN LATERAL (
          SELECT building_id, geom
          FROM buildings
          ORDER BY geom <-> t.geom
          LIMIT 1
        ) b
        WHERE t.tree_id = %s
    """, (tree_id,))
    dist_row = cur.fetchone()
    conn.close()

    if not dist_row:
        return None

    building_id, dist_m = dist_row
    
    # محاسبه شعاع حفاظتی (فرمول شما)
    radius = (crown_diameter / 2.0) + 1.5
    
    # محاسبه تجاوز
    encroachment = max(0.0, radius - dist_m)
    
    # تعیین وضعیت تخلف (فقط اگر اکیداً بزرگتر از صفر باشد)
    is_violation = encroachment > 0.0

    # ساخت پاسخ مرجع (Ground Truth)
    if is_violation:
        reference_answer = (
            f"Ja, es liegt ein Verstoß vor. Der Wurzelbereich (Radius {radius:.2f} m) "
            f"überlappt mit dem Gebäude um {encroachment:.2f} m. "
            f"Gemäß DIN 18920 Abschnitt 4.10 ist der Wurzelbereich zu schützen."
        )
    else:
        reference_answer = (
            f"Nein, es liegt kein Verstoß vor. Der Abstand zum nächsten Gebäude beträgt "
            f"{dist_m:.2f} m, was größer als der Wurzelbereich (Radius {radius:.2f} m) ist."
        )

    return {
        "id": f"calc_{tree_id}",
        "feature_id": tree_id,
        "species": art_dtsch or art_bot,
        "violation_type": "root_damage",
        "crown_diameter": crown_diameter,
        "distance_m": dist_m,
        "radius_m": radius,
        "encroachment_m": encroachment,
        "is_violation": is_violation,
        "question": f"Ist der Wurzelbereich von {art_dtsch or art_bot} durch das nahe Gebäude gefährdet?",
        "reference_answer": reference_answer
    }

if __name__ == "__main__":
    trees = get_random_trees(15)
    golden_dataset = []
    
    for tree in trees:
        case = calculate_case(*tree)
        if case:
            golden_dataset.append(case)
    
    # ذخیره به فایل JSON
    with open("eval/golden_dataset_calc.json", "w", encoding="utf-8") as f:
        json.dump(golden_dataset, f, indent=2, ensure_ascii=False)
    
    print(f"Generated {len(golden_dataset)} cases.")
    print("First case sample:")
    if golden_dataset:
        print(json.dumps(golden_dataset[0], indent=2, ensure_ascii=False))