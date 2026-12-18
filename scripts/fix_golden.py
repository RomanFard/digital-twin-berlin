import json
import re

# بارگذاری فایل
with open("eval/golden_dataset.json", "r", encoding="utf-8") as f:
    data = json.load(f)

# لیست گونه‌های سوزنی‌برگ غیرمشمول (برای ساده‌سازی، فقط چند نمونه)
CONIFER_NON_PROTECTED = [
    "Kiefer", "Fichte", "Tanne", "Lärche", "Wacholder", 
    "Scheinzypresse", "Lebensbaum", "Fichten"
]

def is_protected(species, stammumfg=None):
    """تشخیص وضعیت مشمول بودن بر اساس قوانین برلین"""
    if not species:
        return "unknown"
    
    # ۱. بررسی سوزنی‌برگ بودن (غیرمشمول به جز کاج جنگلی)
    for conifer in CONIFER_NON_PROTECTED:
        if conifer.lower() in species.lower():
            if "Waldkiefer" in species or "Pinus sylvestris" in species:
                return "protected" # کاج جنگلی مشمول است
            return "not_protected"
    
    # ۲. بررسی محیط تنه (اگر موجود باشد)
    if stammumfg is not None:
        if stammumfg < 80:
            return "not_protected" # محیط تنه کم است
    
    # ۳. در غیر این صورت (پهن‌برگ)، مشمول است
    return "protected"

# اعمال اصلاحات
for case in data:
    cid = case.get("id", "")
    
    # ۱. افزودن stammumfg به مورد small_trunk
    if "small_trunk" in cid:
        case["stammumfg"] = 65  # فرض می‌کنیم محیط تنه ۶۵ سانتی‌متر است
    
    # ۲. افزودن distance_m به مورد far_away
    if "far_away" in cid:
        case["distance_m"] = 55.0  # فرض می‌کنیم فاصله ۵۵ متر است
    
    # ۳. افزودن protected_status به موارد محاسباتی
    if cid.startswith("calc_"):
        species = case.get("species", "")
        stammumfg = case.get("stammumfg") # اگر موجود باشد
        status = is_protected(species, stammumfg)
        case["protected_status"] = status

# ذخیره فایل اصلاح‌شده
with open("eval/golden_dataset.json", "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2, ensure_ascii=False)

print("اصلاحات با موفقیت اعمال شد.")