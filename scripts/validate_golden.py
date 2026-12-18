import json, re, math
from collections import Counter

data = json.load(open("eval/golden_dataset.json", encoding="utf-8"))
problems, warnings = [], []

ids = Counter(c.get("id") for c in data)
for i, n in ids.items():
    if n > 1:
        problems.append(f"id تکراری: {i}")

BAD_TEXT = ["4.10", "2021-06", "vom Stamm", "Stammmittelpunkt"]

for c in data:
    cid = c.get("id", "?")
    ans = str(c.get("reference_answer", ""))

    # 1) محاسبه‌ی دوباره‌ی موارد عددی
    if all(k in c for k in ("crown_diameter", "distance_m", "radius_m", "encroachment_m")):
        r = c["crown_diameter"] / 2 + (5.0 if c.get("columnar") else 1.5)
        e = max(0.0, r - c["distance_m"])
        if not math.isclose(r, c["radius_m"], abs_tol=0.01):
            problems.append(f"{cid}: شعاع {c['radius_m']} ولی محاسبه {r}")
        if not math.isclose(e, c["encroachment_m"], abs_tol=0.01):
            problems.append(f"{cid}: تجاوز {c['encroachment_m']} ولی محاسبه {e}")
        if c.get("is_violation") != (e > 0):
            problems.append(f"{cid}: is_violation با تجاوز نمی‌خواند")
        if "protected_status" not in c and "schutzpflichtig" not in c:
            warnings.append(f"{cid}: فیلد وضعیت مشمول بودن ندارد")
    else:
        warnings.append(f"{cid}: فیلدهای عددی ندارد (احتمالاً متنی یا منفی)")

    # 2) قاعده‌ی گونه
    sp = str(c.get("species", ""))
    if "Pinus sylvestris" in sp and re.search(r"nicht.*(geschützt|erfasst)|مشمول نیست", ans):
        problems.append(f"{cid}: کاج جنگلی مشمول است")

    # 3) محیط تنه کوچک
    t = c.get("stammumfg")
    if t is not None and 50 <= t < 80 and re.search(r"nicht geschützt|مشمول نیست", ans):
        problems.append(f"{cid}: محیط تنه {t} بین ۵۰ و ۷۹ است و باید «نامعلوم» باشد")

    # 4) عبارت‌های تأییدنشده
    for bad in BAD_TEXT:
        if bad in ans or bad in str(c.get("source_citation", "")):
            problems.append(f"{cid}: عبارت تأییدنشده «{bad}»")

    # 5) موارد متنی باید منبع داشته باشند
    if str(cid).startswith("text") and not c.get("source_url"):
        problems.append(f"{cid}: بدون source_url")

print("تعداد:", len(data))
print("مشکلات:", *problems, sep="\n  - ") if problems else print("مشکلی پیدا نشد")
print("هشدارها:", *warnings, sep="\n  - ") if warnings else print("بدون هشدار")