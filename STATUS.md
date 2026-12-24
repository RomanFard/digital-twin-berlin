# STATUS — Digital Twin Berlin

## وضعیت کلی
- بک‌اند: FastAPI + Neon (PostGIS + pgvector) + Groq RAG
- فرانت: Next.js + Cesium/Resium + next-intl (de/en/fa)
- Production: https://digital-twin-berlin.vercel.app
- Deploy: Vercel Services (frontend `web/` + backend `api/`) از branch `main`

## ساختار (خلاصه)
- `core/` — کد مشترک (config, database)
- `analyses/` — تحلیل‌ها (protection, encroachment, root_risk)
- `laws/` — کتابخانه قوانین (raw + rules)
- `data_pipeline/` — دانلود و آماده‌سازی داده
- `database/` — مایگریشن‌ها
- `api/` — endpointهای FastAPI
- `web/` — فرانت Next.js
- `eval/` — ارزیابی RAG

## مرحله فعلی مهاجرت
- [x] هماهنگ‌سازی `law_library` با GitHub (push شد)
- [x] ساخت پوشه‌ها و READMEها
- [x] انتقال `core/` به `api/core/` (برای Vercel)
- [x] انتقال `analyses/` به `api/analyses/` (برای Vercel)
- [x] انتقال `database/migrations`
- [x] انتقال `laws/`
- [x] اصلاح `vercel.json` و `sys.path`
- [ ] merge به `main` (deploy Production)
- [ ] افزودن `root_risk` و سناریوها

## نکات ثابت
- `verdict` فقط از `encroachment_m`
- `references` در همه مسیرهای `explain`
- `feature_id` در بک‌اند strip شود
- `sentence-transformers` موقتاً غیرفعال در Vercel