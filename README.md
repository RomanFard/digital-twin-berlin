# Digital Twin Berlin - project map

این پوشه کل پروژه است. فقط همین پوشه را در VS Code باز کن.

## نقشه‌ی پوشه‌ها

- api: بک‌اند (FastAPI) — endpointها. سایت در api/static و api/templates است.
- web: فرانت Next.js + Cesium.
- core: کد مشترک (config, database).
- analyses: تحلیل‌ها (protection, encroachment, root_risk).
- laws: کتابخانه‌ی قوانین (raw + rules) — BaumSchVO Berlin، DIN 18920، Vancouver.
- data_pipeline: دانلود داده و upsert.sql. اسکریپت‌های آزمایشی SQL در sql_scratch هستند (ایگنور).
- database: مایگریشن‌های دیتابیس (منتقل‌شده از db/).
- eval و scripts: ارزیابی و golden dataset.
- data: داده‌ی دانلودشده (بزرگ، ایگنور).
- _to_delete: موارد اضافه که خودت پاک می‌کنی (ایگنور).

## برای هر کار کجا بروم

- بهبود سایت: web/components و web/app
- لایه‌ی protection: analyses/protection/classify.py و api/routes_protection.py
- تجاوز به ساختمان: analyses/encroachment/geometry.py و api/routes_rules.py
- افزودن یا اصلاح قانون: laws/rules/berlin و laws/raw/berlin، بعد اعتبارسنجی
- دانلود یا ورود داده: data_pipeline و import_to_db.bat
- ارزیابی: eval و scripts

## قاعده

قانون جدید اول در laws ساخته و اعتبارسنجی شود، بعد سایت از آن استفاده کند.

## اجرای سایت

START_EVERYTHING.bat را اجرا کن. رمز دیتابیس: متغیر محیطی DB_PASSWORD، یا در اسکریپت‌ها با getpass پرسیده می‌شود.