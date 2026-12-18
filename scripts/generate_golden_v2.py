import os
from getpass import getpass
import psycopg2
import json
import random
from collections import defaultdict

DB_CONFIG = {
    "dbname": "trees_berlin",
    "user": "postgres",
    "password": os.environ.get("DB_PASSWORD") or getpass("DB password: "),
    "host": "127.0.0.1",
    "port": "5432"
}

# فرمول get_tree_metrics
def calc_metrics(crown_diameter, distance_m):
    if crown_diameter is None:
        return None, None, None
    radius_m = (crown_diameter / 2.0) + 1.5
    encroachment_m = max(0.0, radius_m - distance_m)
    return radius_m, encroachment_m, encroachment_m > 0.0

def get_tree_info(cur, tree_id):
    """اطلاعات درخت و نزدیک‌ترین ساختمان"""
    cur.execute("""
        SELECT t.tree_id, t.art_dtsch, t.art_bot, t.kronedurch,
               ST_Distance(t.geom, b.geom) AS distance_m,
               ST_Contains(b.geom, t.geom) AS is_inside,
               b.building_id
        FROM trees_current t
        CROSS JOIN LATERAL (
          SELECT geom, building_id FROM buildings ORDER BY geom <-> t.geom LIMIT 1
        ) b
        WHERE t.tree_id = %s AND t.deleted_at IS NULL
    """, (tree_id,))
    return cur.fetchone()

def main():
    conn = psycopg2.connect(**DB_CONFIG)
    cur = conn.cursor()

    scenarios = []
    used_trees = set()

    # --- ۱. violation_outside: ۱۰ درخت بیرون ساختمان با encroachment > 0 ---
    print("🔍 Finding violation_outside trees...")
    cur.execute("""
        SELECT t.tree_id, t.art_dtsch, t.art_bot, t.kronedurch,
               ST_Distance(t.geom, b.geom) AS distance_m
        FROM trees_current t
        CROSS JOIN LATERAL (
          SELECT geom FROM buildings ORDER BY geom <-> t.geom LIMIT 1
        ) b
        WHERE t.deleted_at IS NULL 
          AND t.kronedurch IS NOT NULL
          AND NOT ST_Contains(b.geom, t.geom)
          AND (t.kronedurch / 2.0 + 1.5) > ST_Distance(t.geom, b.geom)
        LIMIT 20
    """)
    rows = cur.fetchall()
    violation_outside_trees = []
    for row in rows:
        tree_id, art_dtsch, art_bot, crown, dist = row
        radius, encroach, is_violation = calc_metrics(crown, dist)
        if is_violation and tree_id not in used_trees:
            violation_outside_trees.append({
                "tree_id": tree_id, "species": art_dtsch or art_bot,
                "crown_diameter": crown, "distance_m": dist,
                "radius_m": radius, "encroachment_m": encroach
            })
            used_trees.add(tree_id)
            if len(violation_outside_trees) >= 10:
                break
    print(f"   Found {len(violation_outside_trees)} trees (target: 10)")

    # --- ۲. borderline: ۸ درخت با |distance - radius| < 0.5 ---
    print("🔍 Finding borderline trees...")
    cur.execute("""
        SELECT t.tree_id, t.art_dtsch, t.art_bot, t.kronedurch,
               ST_Distance(t.geom, b.geom) AS distance_m
        FROM trees_current t
        CROSS JOIN LATERAL (
          SELECT geom FROM buildings ORDER BY geom <-> t.geom LIMIT 1
        ) b
        WHERE t.deleted_at IS NULL 
          AND t.kronedurch IS NOT NULL
          AND NOT ST_Contains(b.geom, t.geom)
          AND ABS((t.kronedurch / 2.0 + 1.5) - ST_Distance(t.geom, b.geom)) < 0.5
        LIMIT 20
    """)
    rows = cur.fetchall()
    borderline_trees = []
    for row in rows:
        tree_id, art_dtsch, art_bot, crown, dist = row
        radius, encroach, _ = calc_metrics(crown, dist)
        if tree_id not in used_trees:
            borderline_trees.append({
                "tree_id": tree_id, "species": art_dtsch or art_bot,
                "crown_diameter": crown, "distance_m": dist,
                "radius_m": radius, "encroachment_m": encroach
            })
            used_trees.add(tree_id)
            if len(borderline_trees) >= 8:
                break
    print(f"   Found {len(borderline_trees)} trees (target: 8)")

    # --- ۳. inside_building: ۵ درخت (همان overlap_ فعلی) ---
    print("🔍 Finding inside_building trees...")
    overlap_ids = ['00008100:000bfa9f', '00008100:000cb1ee', '00008100:000dac63',
                   '00008100:000dcf11', '00008100:000dcf12']
    inside_trees = []
    for tid in overlap_ids:
        info = get_tree_info(cur, tid)
        if info:
            tree_id, art_dtsch, art_bot, crown, dist, is_inside, building_id = info
            radius, encroach, _ = calc_metrics(crown, dist)
            inside_trees.append({
                "tree_id": tree_id, "species": art_dtsch or art_bot,
                "crown_diameter": crown, "distance_m": dist,
                "radius_m": radius, "encroachment_m": encroach,
                "building_id": building_id
            })
    print(f"   Found {len(inside_trees)} trees (target: 5)")

    # --- ۴. far: ۵ درخت با distance >= radius + 5 ---
    print("🔍 Finding far trees...")
    cur.execute("""
        SELECT t.tree_id, t.art_dtsch, t.art_bot, t.kronedurch,
               ST_Distance(t.geom, b.geom) AS distance_m
        FROM trees_current t
        CROSS JOIN LATERAL (
          SELECT geom FROM buildings ORDER BY geom <-> t.geom LIMIT 1
        ) b
        WHERE t.deleted_at IS NULL 
          AND t.kronedurch IS NOT NULL
          AND ST_Distance(t.geom, b.geom) >= (t.kronedurch / 2.0 + 1.5) + 5
        LIMIT 10
    """)
    rows = cur.fetchall()
    far_trees = []
    for row in rows:
        tree_id, art_dtsch, art_bot, crown, dist = row
        radius, encroach, _ = calc_metrics(crown, dist)
        if tree_id not in used_trees:
            far_trees.append({
                "tree_id": tree_id, "species": art_dtsch or art_bot,
                "crown_diameter": crown, "distance_m": dist,
                "radius_m": radius, "encroachment_m": encroach
            })
            used_trees.add(tree_id)
            if len(far_trees) >= 5:
                break
    print(f"   Found {len(far_trees)} trees (target: 5)")

    # --- ۵. missing_crown: ۴ درخت با kronedurch خالی ---
    print("🔍 Finding missing_crown trees...")
    cur.execute("""
        SELECT t.tree_id, t.art_dtsch, t.art_bot, t.kronedurch,
               ST_Distance(t.geom, b.geom) AS distance_m
        FROM trees_current t
        CROSS JOIN LATERAL (
          SELECT geom FROM buildings ORDER BY geom <-> t.geom LIMIT 1
        ) b
        WHERE t.deleted_at IS NULL AND t.kronedurch IS NULL
        LIMIT 10
    """)
    rows = cur.fetchall()
    missing_crown_trees = []
    for row in rows:
        tree_id, art_dtsch, art_bot, crown, dist = row
        if tree_id not in used_trees:
            missing_crown_trees.append({
                "tree_id": tree_id, "species": art_dtsch or art_bot,
                "crown_diameter": None, "distance_m": dist,
                "radius_m": None, "encroachment_m": None
            })
            used_trees.add(tree_id)
            if len(missing_crown_trees) >= 4:
                break
    print(f"   Found {len(missing_crown_trees)} trees (target: 4)")

    # --- ۶. out_of_scope: ۳ سؤال خارج از دامنه ---
    out_of_scope = [
        {"id": "oos_001", "question": "Wie hoch ist die zulässige Geschwindigkeit in Berlin?"},
        {"id": "oos_002", "question": "Wie viele Einwohner hat Berlin?"},
        {"id": "oos_003", "question": "Was ist die Hauptstadt von Deutschland?"},
    ]

    # --- ساخت سناریوها ---
    def make_scenario(t, category, violation_type="root_damage"):
        is_inside = category == "inside_building"
        if category == "missing_crown":
            return {
                "id": f"{category}_{t['tree_id']}_{violation_type}",
                "category": category,
                "feature_id": t["tree_id"],
                "species": t["species"],
                "violation_type": violation_type,
                "crown_diameter": None,
                "distance_m": t["distance_m"],
                "radius_m": None,
                "encroachment_m": None,
                "is_inside_building": False,
                "expected_verdict": "insufficient_info",
                "question": f"Ist der Wurzelbereich von {t['species']} durch das nahe Gebäude gefährdet?",
                "gold_section": ""
            }
        return {
            "id": f"{category}_{t['tree_id']}_{violation_type}",
            "category": category,
            "feature_id": t["tree_id"],
            "species": t["species"],
            "violation_type": violation_type,
            "crown_diameter": t["crown_diameter"],
            "distance_m": t["distance_m"],
            "radius_m": t["radius_m"],
            "encroachment_m": t["encroachment_m"],
            "is_inside_building": is_inside,
            "expected_verdict": "violation" if (t["encroachment_m"] or 0) > 0 else ("no_violation" if category != "borderline" else "no_violation"),
            "question": f"Ist der Wurzelbereich von {t['species']} durch das nahe Gebäude gefährdet?",
            "gold_section": ""
        }

    for t in violation_outside_trees:
        scenarios.append(make_scenario(t, "violation_outside"))

    # soil_compaction و trenching برای ۵ درخت اول violation_outside
    for t in violation_outside_trees[:5]:
        scenarios.append(make_scenario(t, "violation_outside", "soil_compaction"))
        scenarios.append(make_scenario(t, "violation_outside", "trenching"))

    for t in borderline_trees:
        scenarios.append(make_scenario(t, "borderline"))

    for t in inside_trees:
        scenarios.append(make_scenario(t, "inside_building"))

    for t in far_trees:
        scenarios.append(make_scenario(t, "far"))

    for t in missing_crown_trees:
        scenarios.append(make_scenario(t, "missing_crown"))

    for oos in out_of_scope:
        scenarios.append({
            "id": oos["id"],
            "category": "out_of_scope",
            "feature_id": None,
            "species": None,
            "violation_type": "unknown",
            "crown_diameter": None,
            "distance_m": None,
            "radius_m": None,
            "encroachment_m": None,
            "is_inside_building": False,
            "expected_verdict": "out_of_scope",
            "question": oos["question"],
            "gold_section": ""
        })

    # --- ذخیره ---
    os.makedirs("eval", exist_ok=True)
    with open("eval/golden_v2.json", "w", encoding="utf-8") as f:
        json.dump(scenarios, f, indent=2, ensure_ascii=False)

    # --- removed_from_v1 ---
    removed = [
        {"id": "neg_00008100:000cc9e6_conifer", "reason": "نوع درخت (سوزنی‌برگ) در golden_v2 پوشش داده نمی‌شود."},
        {"id": "neg_00008100:000cca01_small_trunk", "reason": "شرط Stammumfang < 80 cm در golden_v2 پوشش داده نمی‌شود."},
        {"id": "text_003", "reason": "سوال متنی درباره قوانین برلین (نه DIN 18920) — خارج از دامنه RAG."},
        {"id": "text_004", "reason": "سوال متنی درباره قوانین برلین — خارج از دامنه RAG."},
        {"id": "text_006", "reason": "سوال متنی درباره قوانین برلین — خارج از دامنه RAG."},
        {"id": "text_007", "reason": "سوال متنی درباره قوانین برلین — خارج از دامنه RAG."},
    ]
    with open("eval/removed_from_v1.json", "w", encoding="utf-8") as f:
        json.dump(removed, f, indent=2, ensure_ascii=False)

    # --- خلاصه ---
    print("\n=== Summary ===")
    categories = defaultdict(int)
    for s in scenarios:
        categories[s["category"]] += 1
    for cat, count in categories.items():
        print(f"  {cat}: {count}")
    print(f"  Total: {len(scenarios)}")

    print("\n=== inside_building details ===")
    for s in scenarios:
        if s["category"] == "inside_building":
            print(f"  {s['feature_id']}: depth = {s['radius_m']} m (centered inside)")

    cur.close()
    conn.close()
    print("\n✅ Saved to eval/golden_v2.json and eval/removed_from_v1.json")

if __name__ == "__main__":
    main()