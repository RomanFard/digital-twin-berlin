# Digital Twin Berlin - project map

این پوشه کل پروژه است. فقط همین پوشه را در VS Code باز کن.

## نقشه‌ی پوشه‌ها

- api: بک‌اند (FastAPI) و خود سایت. سایت در api/static و api/templates است.
- law_library: کتابخانه‌ی قوانین BaumSchVO (قوانین، ثبت، ارزیابی). تاریخچه‌ی git جدا دارد و در این ریپو ایگنور است.
- data_pipeline: دانلود داده و upsert.sql. اسکریپت‌های آزمایشی SQL در sql_scratch هستند (ایگنور).
- db: مایگریشن‌های دیتابیس.
- eval و scripts: ارزیابی و golden dataset.
- data: داده‌ی دانلودشده (بزرگ، ایگنور).
- _to_delete: موارد اضافه که خودت پاک می‌کنی (ایگنور).

## برای هر کار کجا بروم

- بهبود سایت: api/static/app.js، api/static/style.css، api/templates/index.html
- لایه‌ی protection سایت: api/routes_protection.py
- افزودن یا اصلاح قانون: law_library/berlin/rules و law_library/berlin/registers، بعد اعتبارسنجی با law_library/src/validate_rules.py
- دانلود یا ورود داده: data_pipeline و import_to_db.bat
- ارزیابی: eval و scripts

## قاعده

قانون جدید اول در law_library ساخته و اعتبارسنجی شود، بعد سایت از آن استفاده کند.

## اجرای سایت

START_EVERYTHING.bat را اجرا کن. رمز دیتابیس: متغیر محیطی DB_PASSWORD، یا در اسکریپت‌ها با getpass پرسیده می‌شود.
