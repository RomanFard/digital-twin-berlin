import pandas as pd
import json

df = pd.read_csv("eval/results_v2_raw.csv")
golden = json.load(open("eval/golden_v2.json"))

# ۱. سه مورد fabricated
print("=== FABRICATED ===")
fabricated = df[df["fabricated_number"] == True]
print(fabricated[["scenario_id", "condition", "parsed_explanation"]])

# ۲. citation_rate برای B1 و B3
print("\n=== CITATION RATE ===")
for cond in ["B1", "B3"]:
    sub = df[df["condition"] == cond]
    print(f"\n{cond}:")
    for cat in sub["category"].unique():
        cat_sub = sub[sub["category"] == cat]
        cited = cat_sub["parsed_section"].notna().sum()
        total = len(cat_sub)
        print(f"  {cat}: {cited}/{total} = {cited/total:.3f}")

# ۳. دو سناریوی borderline که در هر سه حالت غلط شدند
print("\n=== BORDERLINE ERRORS ===")
borderline = [s for s in golden if s["category"] == "borderline"]
for s in borderline:
    sid = s["id"]
    rows = df[df["scenario_id"] == sid]
    if len(rows) == 3:
        verdicts = rows["parsed_verdict"].tolist()
        expected = s["expected_verdict"]
        if all(v != expected for v in verdicts):
            print(f"\n=== {sid} ===")
            print(f"expected: {expected}")
            print(f"parsed: {verdicts}")
            print(f"radius_m: {s['radius_m']:.6f}")
            print(f"distance_m: {s['distance_m']:.6f}")
            print(f"encroachment_m: {s['encroachment_m']:.6f}")
            print(f"explanation (B0): {rows[rows['condition']=='B0']['parsed_explanation'].iloc[0]}")

# ۴. encroachment_m برای هر ۸ سناریوی borderline
print("\n=== ALL BORDERLINE ENCROACHMENT ===")
for s in borderline:
    print(f"{s['id']}: {s['encroachment_m']:.6f}")