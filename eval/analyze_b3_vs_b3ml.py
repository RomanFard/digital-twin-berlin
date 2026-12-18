import pandas as pd
import json

df_b3 = pd.read_csv("eval/results_v2_raw.csv")
df_ml = pd.read_csv("eval/results_v2_B3ml.csv")
golden = json.load(open("eval/golden_v2.json"))

# --- الف) جدول verdict_accuracy, citation_rate, avg_prompt_tokens ---
print("=== A) Metrics ===")
for name, df in [("B3", df_b3), ("B3ML", df_ml)]:
    print(f"\n{name}:")
    print(f"  citation_rate: {df['parsed_section'].notna().sum()}/{len(df)} = {df['parsed_section'].notna().mean():.3f}")
    print(f"  avg_prompt_tokens: {df['prompt_tokens'].mean():.1f}")
    print("  verdict_accuracy by category:")
    for cat in df['category'].unique():
        sub = df[df['category'] == cat]
        # expected verdict از golden
        expected = None
        for s in golden:
            if s['id'] == sub.iloc[0]['scenario_id']:
                expected = s.get('expected_verdict')
                break
        if expected:
            correct = (sub['parsed_verdict'] == expected).sum()
            print(f"    {cat}: {correct}/{len(sub)} = {correct/len(sub):.3f}")

# --- ب) retrieved_chunk_ids برای هر 45 سناریو ---
print("\n=== B) Retrieved chunks per scenario ===")
for sid in df_b3['scenario_id'].unique():
    b3_ids = df_b3[df_b3['scenario_id']==sid]['retrieved_chunk_ids'].iloc[0]
    ml_ids = df_ml[df_ml['scenario_id']==sid]['retrieved_chunk_ids'].iloc[0]
    print(f"{sid}: B3={b3_ids}, B3ML={ml_ids}")

# --- ج) root_zone_hit ---
print("\n=== C) root_zone_hit ===")
root_cats = ["violation_outside", "borderline", "inside_building", "far", "missing_crown"]
for name, df in [("B3", df_b3), ("B3ML", df_ml)]:
    sub = df[df['category'].isin(root_cats) & (df['violation_type'] == 'root_damage')]
    hit = 0
    for _, r in sub.iterrows():
        ids = json.loads(r['retrieved_chunk_ids'])
        if 1 in ids or 4 in ids:
            hit += 1
    print(f"{name}: {hit}/{len(sub)} = {hit/len(sub):.3f}")

# --- د) 3 مثال تفاوت chunkها ---
print("\n=== D) Diff examples ===")
count = 0
for sid in df_b3['scenario_id'].unique():
    b3_ids = json.loads(df_b3[df_b3['scenario_id']==sid]['retrieved_chunk_ids'].iloc[0])
    ml_ids = json.loads(df_ml[df_ml['scenario_id']==sid]['retrieved_chunk_ids'].iloc[0])
    if b3_ids != ml_ids and count < 3:
        print(f"\n{sid}:")
        print(f"  B3: {b3_ids}")
        print(f"  B3ML: {ml_ids}")
        # متن 100 کاراکتر اول هر chunk
        for cid in set(b3_ids + ml_ids):
            # جستجو در دیتابیس نیاز نیست، از golden استفاده می‌کنیم
            pass
        count += 1