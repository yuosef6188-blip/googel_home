# NOVA Exchange API and Web App

این پروژه به‌صورت یک سرویس Node.js واحد اجرا می‌شود: هم سایت NOVA و هم API ثبت‌نام روی یک دامنه قرار می‌گیرند. این روش مشکل کوکی‌های بین‌دامنه‌ای مرورگر را کاهش می‌دهد.

## انتشار روی Render
1. وارد Render شوید و New > Blueprint را انتخاب کنید.
2. مخزن GitHub با نام `yuosef6188-blip/googel_home` را متصل کنید.
3. Render فایل `render.yaml` را می‌خواند و سرویس را می‌سازد.
4. در Environment سرویس، `ALLOWED_ORIGIN` را برابر آدرس دقیق HTTPS سرویس Render قرار دهید؛ نمونه: `https://nova-exchange.onrender.com`.
5. برای ارسال کد ایمیل، مقادیر SMTP_HOST، SMTP_PORT، SMTP_SECURE، SMTP_USER، SMTP_PASS و MAIL_FROM را وارد کنید.
6. برای پیامک ایران، KAVENEGAR_API_KEY و KAVENEGAR_TEMPLATE را وارد کنید.
7. پس از Deploy، آدرس سرویس را باز کنید؛ سایت و مسیرهای `/api` از همان دامنه سرو می‌شوند.

Render برای دیسک پایدار و سرویس وب همیشه‌روشن از پلن پولی استفاده می‌کند. فایل SQLite روی دیسک متصل‌شده ذخیره می‌شود. کلیدها را فقط در Environment پنل Render وارد کنید؛ هرگز در GitHub قرار ندهید.

## API
- POST /api/auth/request-otp {channel:"email"|"phone", identity:"..."}
- POST /api/auth/verify-otp {channel, identity, code}
- GET /api/auth/me
- POST /api/auth/logout
- GET /api/health

## وضعیت محصول
این نسخه شامل وب‌سایت، داده عمومی بازار و احراز هویت پایه با OTP است. هنوز موتور معاملاتی، کیف پول امانی، واریز/برداشت، احراز هویت مالی/KYC، کنترل‌های AML، پایش تقلب، حسابداری، ممیزی امنیتی و مجوزهای لازم ساخته نشده‌اند. تا تکمیل و ارزیابی مستقل این موارد، دارایی یا پول واقعی کاربران را دریافت نکنید.
