# AI Context — Digital Twin Berlin

> این فایل را به هر چت جدید AI بده تا درجا پروژه را بفهمد.

## ۱. پروژه چیست
Digital Twin Berlin: سامانه دوقلوی دیجیتال درختان شهری برلین.
- بک‌اند: FastAPI + PostgreSQL/PostGIS + pgvector + Groq (RAG)
- فرانت: Next.js + React + Cesium + Resium + next-intl (de/en) + recharts
- قوانین: BaumSchVO Berlin + DIN 18920
- ابزار Shade Priority: `/[locale]/shade-priority` (بخش ۷)
- داده: WFS درختان خیابانی برلین + CityGML LoD2 ساختمان‌ها
- دیتابیس ابری: Neon (PostgreSQL) — `neondb`
- دامنه Production: `https://digital-twin-berlin.vercel.app`
- Deploy: Vercel (Services: frontend + backend در یک پروژه)

## ۲. ساختار پوشه‌ها
- `api/` — بک‌اند FastAPI
- `web/` — فرانت Next.js (Root Directory در Vercel = ریشه مخزن)
- `data_pipeline/` — دانلود و آماده‌سازی داده
- `law_library/` — کتابخانه قوانین BaumSchVO
- `eval/` — ارزیابی RAG (golden_v2.json, results_v2_*.csv)
- `scripts/` — اسکریپت‌های ارزیابی
- `db/` — مایگریشن‌ها
- نکته: `law_library/` مخزن گیت جداگانه است و در `.gitignore` این پروژه قرار دارد

## ۳. پایگاه‌داده (Neon: neondb، PostGIS + pgvector)
جداول منتقل‌شده به Neon:
- `trees_current` (527,781 رکورد)
- `buildings` (38)
- `regulatory_chunks` (5)
- `violation_mapping` (3)
- `rule_explanations`
- `features` (962,547)
- `feature_types` (4)

جداول منتقل‌نشده (به دلیل سقف 1GB Neon): `feature_attributes`, `street_trees_raw`, `trees_raw`, `zones`, `sync_log`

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
- `radius_m = kronedurch/2 + 1.5` (در بک‌اند؛ روی نقشه دایره رسم نمی‌شود)
- `distance_m` = فاصله تا نزدیک‌ترین ساختمان (`ST_Distance` + `LATERAL ... ORDER BY geom <-> t.geom LIMIT 1`)
- `is_inside` = `ST_Contains(b.geom, t.geom)`
- `encroachment_m = max(0, radius_m - distance_m)`
- `verdict` فقط از `encroachment_m`
- `feature_id` prefix strip: `req.feature_id.split(":", 1)[-1]`
- `fallback_crown` از فرانت اگر `kronedurch` در DB نبود
- هندسه: اول `trees_current`، بعد `features` با `tree:`/`street_tree:`
- کش در `rule_explanations`
- اگر `distance >= radius` و بیرون ساختمان → پاسخ rule-based بدون LLM
- وگرنه RAG: `get_regulatory_chunks` → Groq (`openai/gpt-oss-120b`) → `validate_explanation`
- `references` در **همه** مسیرها (خطا، rule-based، کش، LLM)
- `PROMPT_TEMPLATE` الزام: ذکر `DIN 18920` + شماره بند، حداکثر 60 کلمه

## ۷. فرانت‌اند
- `web/app/[locale]/page.tsx` → `SiteHeader` + `HomeClient` (پوشه‌ی `src` وجود ندارد)
- `HomeClient`: state `selected`, `tab` (districts/trees/stats), `cardOpen`, `districts`؛ CustomEvent `districts-state/select/back`
- `MapLoader` → dynamic `CesiumView` (ssr:false)
- `CesiumView`:
  - مراحل `globe → city → district`
  - WMS `truedop_2022`، `bezirke.geojson`
  - `loadTreesFromFile` از `/api/trees/{gem}` (gzip + DecompressionStream)
  - **رنگ‌بندی درختان بر اساس وضعیت حفاظت (`f.p`):** سبز `#2e9e5b` (P)، قرمز `#d94a3a` (N)، زرد `#c9a227` (U)
  - کلیک درخت → `setTree` + `onSelect`؛ پنل شناور با رنگ وضعیت حفاظت
- `FeatureDetails`: `ProtectionInfo` + `RootInfo` (دکمه `AI Analyze Root` → `POST /api/rules/explain`) + `SpeciesImage` (Wikipedia)
- `RootInfo`: نمایش `Radius`, `Distance`, `Encroachment`, `explanation` و `Legal references (n)` جمع‌شو
- `StatsPanel` (`web/components/stats/StatsPanel.tsx`):
  - نمودار دایره‌ای (Pie) + میله‌ای (Bar) با `recharts`
  - منوی کشویی انتخاب منطقه (`all` / `001`..`012`)
  - خواندن `web/public/data/stats/all.stats.json` و `{gem}.stats.json`
- `protection-codes.ts`: `PROTECTION_LABELS`, `REASON_TEXTS`, `CAVEAT` سه‌زبانه
- `api/trees/[gem]/route.ts`: سرو `{gem}.json.gz.bin` با cache immutable
- آدرس API در فرانت: نسبی (`/api/rules/explain`، `/api/protection`) — Vercel Services هم‌دامنه
- `nav-items.ts`: لینک‌های منو به سایت اصلی `roman-fard.vercel.app` می‌روند (`siteHref`)
- `favicon.ico` در `web/app/`، `logo.png` در `web/public/`
- `sitemap.ts` و `robots.ts` در `web/app/` با دامنه `https://digital-twin-berlin.vercel.app`

### ابزار Shade Priority (منتشرشده: 2026-12-28)
- صفحه: `web/app/[locale]/shade-priority/page.tsx`
- کلاینت: `web/components/shade/ShadePriorityClient.tsx` (نوار 0 تا 133، پیش‌فرض 44، سه روش، پنل کلیک)
- نقشه: `web/components/map/ShadePriorityMap.tsx` (درختان موجود از `/api/trees/008`)
- محاسبه: `web/lib/shade-priority.ts` (تابع `allocate`)
- داده: `web/public/data/shade_priority_sides.geojson` (215 خط)
- متن‌ها: بخش `shadePriority` در `web/messages/en.json` و `de.json`
- لینک سربرگ در `SiteHeader.tsx`؛ دکمه‌های زبان در `LanguageSwitch.tsx` (در همان صفحه می‌ماند)
- توکن Cesium: `web/components/map/cesium-base.ts` از `NEXT_PUBLIC_CESIUM_ION_TOKEN`
- محدودیت‌ها: فقط سایه (21 ژوئن، 10 تا 16)، یک محله، مدل هندسی؛ امکان کاشت بررسی نشده؛ سود هر طرف خیابان جدا اندازه‌گیری شده
- کد و داده: https://doi.org/10.5281/zenodo.25688726

## ۸. خط لوله داده
- `download_strassenbaeume.py`: WFS `baumbestand:strassenbaeume` (~435k رکورد، چانک 50k با ogr2ogr)
- `build_trees_per_bezirk.py`: فیلتر point-in-polygon → `web/public/data/trees/{gem}.json.gz` + `web/public/data/stats/{gem}.stats.json`
  - فیلدهای کوتاه درخت: `i,k,c,a,p,r` (p = P/N/U، r = کد دلیل)
  - آمار هر منطقه: `{gem, namgem, total, by_label: {protected, not_protected, unclear}, by_reason, unmatched}`
- `build_all_stats.py`: جمع‌بندی `{gem}.stats.json` → `web/public/data/stats/all.stats.json` (کل برلین + by_bezirk)
- توجه: `/api/trees` فایل `{gem}.json.gz.bin` را می‌خواند، نه `{gem}.json.gz`؛ بعد از ساخت دوباره‌ی داده این را بررسی کن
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
- لوکال: `START_EVERYTHING.bat`, `run_api.bat` (پورت 8001), `start_dev.bat`
- `python api/debug_server.py` از `.venv\Scripts\python.exe`
- Env لوکال: `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_PORT`, `GROQ_API_KEY`, `NEXT_PUBLIC_CESIUM_ION_TOKEN`
- Env Vercel: همین‌ها + `UV_EXTRA_INDEX_URL=https://download.pytorch.org/whl/cpu` + `VERCEL_SUPPORT_LARGE_FUNCTIONS=1`
- DB ابری: Neon (`ep-delicate-hall-bglmi6r6.c-9.eu-central-1.aws.neon.tech`، `neondb`، `neondb_owner`)
- بک‌اند Neon: `sslmode="require"`، در محیط Serverless اتصال جدید در هر درخواست
- `pg_dump`/`psql` از `C:\Program Files\QGIS 4.2.1\bin\`
- Vercel: Root Directory = خالی؛ `vercel.json` در ریشه `code/`
- Rewrites: `/api/trees/(.*)` → frontend، `/api/rules/(.*)` و `/api/protection/(.*)` → backend، `/api/(.*)` → backend، `/(.*)` → frontend
- Deploy از branch `main`

## ۱۲. قواعد کار با AI
- **مرحله‌ای و دقیق**: هر تغییر با «قبل/بعد» و آدرس کامل فایل
- **تک‌تک**: تغییرات یکی‌یکی
- **بعد از تغییر بک‌اند لوکال**: سرور را کامل ری‌استارت کن (`reload=False`)
- **تست**: `curl.exe` (نه `curl` در PowerShell) و F12 → Network
- **`feature_id`**: در فرانت `tree:...` یا `street_tree:...`؛ در بک‌اند strip شود
- **`verdict`**: فقط از `encroachment_m`
- **قانون جدید**: اول در `law_library` + `validate_rules`، بعد API
- **Vercel**: push به `main` → deploy خودکار Production
- **`references`**: باید در همه مسیرهای `explain` برگردد
- **`crown_diameter`**: اگر در DB نبود، از فرانت fallback شود
- **فایل‌های بزرگ**: `dump*.sql` و `req.json` در `.gitignore`؛ commit نکن
- **مسیرهای گیت**: `web/app/...` و `web/components/...` (بدون `src` در گیت)
- **`sentence-transformers`**: در Vercel موقتاً غیرفعال؛ RAG فعلاً بدون رتبه‌بندی معنایی
- **دامنه Production**: `https://digital-twin-berlin.vercel.app`
- **رنگ درختان**: P سبز، N قرمز، U زرد
- **StatsPanel**: `all.stats.json` برای کل، `{gem}.stats.json` برای منطقه

## ۱۳. تغییرات اخیر (خلاصه)
- انتقال دیتابیس به Neon (جداول لازم)
- `config.py`/`database.py` با env vars + `sslmode="require"`
- `vercel.json` با Services (frontend `web/` + backend `api/`)
- Rewrites برای `/api/trees`, `/api/rules`, `/api/protection`
- آدرس API فرانت به نسبی تغییر کرد
- `requirements.txt` کامل شد + `UV_EXTRA_INDEX_URL` + `VERCEL_SUPPORT_LARGE_FUNCTIONS`
- `sentence-transformers` موقتاً کامنت شد (رفع 500 در Vercel)
- `nav-items.ts`: Projects لینک مستقیم
- `favicon.ico` جدید + `logo.png`
- `sitemap.ts` + `robots.ts` با دامنه Production
- `build_trees_per_bezirk.py`: افزودن `{gem}.stats.json`
- `build_all_stats.py`: ساخت `all.stats.json` (کل برلین + by_bezirk)
- `recharts` نصب شد
- `StatsPanel` با نمودار Pie + Bar و منوی انتخاب منطقه
- `HomeClient`: تب سوم `stats`
- `CesiumView`: رنگ‌بندی درختان بر اساس `f.p` (P/N/U)
- `AI_CONTEXT.md` به‌روز شد
- 2026-12-28: افزودن Shade Priority، لینک سربرگ و اصلاح تغییر زبان

## ۱۴. دستورات مفید
```powershell
# تست API لوکال
curl.exe http://127.0.0.1:8001/health
curl.exe -X POST http://127.0.0.1:8001/api/rules/explain -H "Content-Type: application/json" --data-binary "@req.json"

# اجرای سرور از venv
.\.venv\Scripts\python.exe api\debug_server.py

# ساخت آمار
.\.venv\Scripts\python.exe data_pipeline\build_trees_per_bezirk.py <gem>
.\.venv\Scripts\python.exe data_pipeline\build_all_stats.py

# git
git status
git add <file>
git commit -m "message"
git push origin main

# dump/restore (QGIS)
& "C:\Program Files\QGIS 4.2.1\bin\pg_dump.exe" -U postgres -d trees_berlin --no-owner --no-privileges -t <table> -f dump.sql
& "C:\Program Files\QGIS 4.2.1\bin\psql.exe" "<NEON_CONNECTION_STRING>" -f dump.sql