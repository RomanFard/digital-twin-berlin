# AI Context — Digital Twin Berlin

> این فایل را به هر چت جدید AI بده تا درجا پروژه را بفهمد.

## ۱. پروژه چیست
Digital Twin Berlin: سامانه دوقلوی دیجیتال درختان شهری برلین.
- بک‌اند: FastAPI + PostgreSQL/PostGIS + pgvector + Groq (RAG)
- فرانت: Next.js + React + Cesium + Resium + next-intl (de/en/fa)
- قوانین: BaumSchVO Berlin + DIN 18920
- داده: WFS درختان خیابانی برلین + CityGML LoD2 ساختمان‌ها

## ۲. ساختار پوشه‌ها
- `api/` — بک‌اند FastAPI
- `web/` — فرانت Next.js
- `data_pipeline/` — دانلود و آماده‌سازی داده
- `law_library/` — کتابخانه قوانین BaumSchVO
- `eval/` — ارزیابی RAG (golden_v2.json, results_v2_*.csv)
- `scripts/` — اسکریپت‌های ارزیابی
- `db/` — مایگریشن‌ها

## ۳. پایگاه‌داده (trees_berlin، PostGIS + pgvector)
جداول کلیدی:
- `trees_current` (tree_id, geom, kronedurch, stammumfg, bezirk, deleted_at)
- `trees_raw`, `street_trees_raw` (داده خام)
- `features` (feature_id, type_code, geom, deleted_at)
- `feature_types`, `feature_attributes` (EAV)
- `buildings` (geom از LoD2)
- `zones` (zone_id, polygon, filters, rules, is_active)
- `regulatory_chunks` (standard_id, section, text, embedding, embedding_ml)
- `violation_mapping` (violation_type ↔ section + priority)
- `rule_explanations` (کش LLM)
- `sync_log`

SRID ذخیره: 25833 (UTM 33N). خروجی API: 4326.

## ۴. API Endpoints
- `GET /health`, `GET /trees`, `GET /trees/{id}`, `GET /sync/status`
- `GET /api/layers`, `/api/features`, `/api/features/{id}`, `/api/scene`
- `GET /api/stats`, `/api/stats/bezirk`
- `POST /api/features/in-polygon`
- `GET/POST/PUT/DELETE /api/zones/*`, `PUT /api/zones/{id}/activate`
- `POST /api/rules/explain`
- `GET /api/protection/{feature_id}`

## ۵. منطق حفاظت (routes_protection.py)
`classify(art_gruppe, art_bot, gattung, stammumfg)`:
- آستانه 80cm (`THRESHOLD_CM`)
- `Nadelbäume`: فقط `Pinus sylvestris` ≥80 → protected
- `Obstbäume/Großsträucher/Sträucher`: فقط `Juglans regia` یا `Corylus colurna` ≥80 → protected
- `Laubbäume`: جنس `malus/prunus/pyrus` → unclear؛ ≥80 → protected
- داده ناقص → unclear
- خروجی: `likely_protected` / `likely_not_protected` / `unclear` + `reason` + `caveat`

## ۶. منطق تخلف و RAG (routes_rules.py)
- `radius_m = kronedurch/2 + 1.5`
- `distance_m` = فاصله تا نزدیک‌ترین ساختمان (`ST_Distance` + `LATERAL ... ORDER BY geom <-> t.geom LIMIT 1`)
- `is_inside` = `ST_Contains(b.geom, t.geom)`
- `encroachment_m = max(0, radius_m - distance_m)`
- `verdict` فقط از `encroachment_m` (نه از excerpt)
- `feature_id` prefix strip: `req.feature_id.split(":", 1)[-1]`
- `fallback_crown` از فرانت اگر `kronedurch` در DB نبود
- هندسه: اول `trees_current`، بعد `features` با `tree:`/`street_tree:`
- کش در `rule_explanations`
- اگر `distance >= radius` و بیرون ساختمان → پاسخ rule-based بدون LLM
- وگرنه RAG: `get_regulatory_chunks` (Hybrid: `violation_mapping` + pgvector `<=>`) → Groq (`openai/gpt-oss-120b`) → `validate_explanation`
- `references` در **همه** مسیرها (خطا، rule-based، کش، LLM) برگردانده می‌شود
- `PROMPT_TEMPLATE` الزام: ذکر `DIN 18920` + شماره بند، حداکثر 60 کلمه

## ۷. فرانت‌اند
- `web/src/app/page.tsx` → `SiteHeader` + `HomeClient`
- `HomeClient`: state `selected`, `tab`, `cardOpen`, `districts`؛ CustomEvent `districts-state/select/back`
- `MapLoader` → dynamic `CesiumView` (ssr:false)
- `CesiumView`: مراحل `globe → city → district`، WMS `truedop_2022`، `bezirke.geojson`، `loadTreesFromFile` از `/api/trees/{gem}` (gzip + DecompressionStream)، کلیک درخت → `setTree` + `onSelect`
- `FeatureDetails`: `ProtectionInfo` (fetch `/api/protection` یا `_p/_r`) + `RootInfo` (دکمه `AI Analyze Root` → `POST /api/rules/explain`) + `SpeciesImage` (Wikipedia)
- `RootInfo`: نمایش `Radius`, `Distance`, `Encroachment`, `explanation` و `Legal references (n)` جمع‌شو
- `protection-codes.ts`: `PROTECTION_LABELS`, `REASON_TEXTS`, `CAVEAT` سه‌زبانه
- `api/trees/[gem]/route.ts`: سرو `{gem}.json.gz.bin` با cache immutable

## ۸. خط لوله داده
- `download_strassenbaeume.py`: WFS `baumbestand:strassenbaeume` (~435k رکورد، چانک 50k با ogr2ogr)
- `build_trees_per_bezirk.py`: فیلتر point-in-polygon → `web/public/data/trees/{gem}.json.gz` (فیلدهای کوتاه `i,k,c,a,p,r`)
- `lod2_to_geojson.py`: CityGML LoD2 → GeoJSON ساختمان‌ها (pyproj 25833→4326)

## ۹. کتابخانه قوانین
- `register.csv` منبع حقیقت
- `rules/*.json` قوانین ساختاریافته
- `validate_rules.py`: JSON Schema + تطبیق با register
- `compare_conversion.py`: مقایسه conversion با gold (`derived_class` از logic)
- `make_conversion_prompt.py`, `make_rater_prompt.py`, `compare_raters.py` (Cohen's kappa)
- `generate_non_rules.py`, `rules_report.py`

## ۱۰. ارزیابی
- `golden_v2.json`: دسته‌های `violation_outside`, `borderline`, `far`, `missing_crown`, `out_of_scope`
- `evaluate_v2.py`: B3 (embedding قدیمی) vs B3ML (چندزبانه) → `results_v2_*.csv`
- `analyze_b3_vs_b3ml.py`, `check_results.py`
- معیارها: `citation_valid`, `fabricated_number_rate`, `verdict_accuracy`

## ۱۱. اجرا و محیط
- `START_EVERYTHING.bat`, `run_api.bat` (پورت 8001), `start_dev.bat`
- Env: `DB_PASSWORD`, `GROQ_API_KEY`, `NEXT_PUBLIC_CESIUM_ION_TOKEN`
- DB: `trees_berlin` روی `localhost`، کاربر `postgres`

## ۱۲. قواعد کار با AI
- **مرحله‌ای و دقیق**: هر تغییر را با «قبل/بعد» و آدرس کامل فایل بده
- **تک‌تک**: تغییرات را یکی‌یکی بگو، نه یکجا
- **بعد از تغییر بک‌اند**: سرور را کامل ری‌استارت کن (چون `reload=False`)
- **تست**: با `curl.exe` (نه `curl` در PowerShell) و F12 → Network
- **`feature_id`**: در فرانت `tree:...` یا `street_tree:...`؛ در بک‌اند strip شود
- **`verdict`**: فقط از `encroachment_m`
- **قانون جدید**: اول در `law_library` + `validate_rules`، بعد API
- **Vercel**: push به branch Production (`main`) لازم است؛ push به `maplibre-3d` فقط Preview می‌سازد
- **`references`**: باید در همه مسیرهای `explain` برگردد
- **`crown_diameter`**: اگر در DB نبود، از فرانت fallback شود

## ۱۳. تغییرات اخیر (خلاصه)
- `RootInfo` با دکمه `AI Analyze Root` اضافه شد
- `references` جمع‌شو زیر `explanation`
- `fallback_crown` در `get_tree_metrics`
- هندسه fallback به `features` اگر در `trees_current` نبود
- `req.feature_id` prefix strip
- `ExplainRequest.crown_diameter` اضافه شد
- `_refs_for` helper برای RAG در همه مسیرها

## ۱۴. دستورات مفید
```powershell
# تست API
curl.exe -X POST http://127.0.0.1:8001/api/rules/explain -H "Content-Type: application/json" --data-binary "@req.json"

# چک تغییرات
Select-String -Path C:\Users\Roman\Documents\code\api\routes_rules.py -Pattern "crown_diameter"

# git
git status
git add .
git commit -m "message"
git push origin main