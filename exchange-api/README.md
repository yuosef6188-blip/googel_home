# NOVA Exchange API

این سرویس، بک‌اند اولیه احراز هویت NOVA است. آن را روی یک هاست Node.js جدا از GitHub Pages اجرا کنید.

## امکانات
- ارسال OTP شش‌رقمی از طریق SMTP یا پیامک Kavenegar
- انقضای کد پس از ۵ دقیقه، حداکثر ۵ تلاش برای هر کد و محدودیت درخواست
- ذخیره هش HMAC کدها، نه کد خام
- حساب کاربری با ایمیل یا شماره موبایل تأییدشده
- نشست JWT در کوکی HttpOnly و SameSite=Lax
- SQLite برای نمونه اولیه

## راه‌اندازی
1. Node.js 20 یا بالاتر نصب کنید.
2. در این پوشه `npm install` اجرا کنید.
3. `.env.example` را به `.env` تبدیل و مقادیر را در پنل امن هاست تنظیم کنید.
4. برای ایمیل، SMTP_HOST/PORT/USER/PASS و MAIL_FROM را وارد کنید.
5. برای پیامک، کلید API و قالب Verify سرویس Kavenegar را تنظیم کنید.
6. `npm start` را اجرا کنید.
7. دامنه API را در فرانت‌اند به‌عنوان `NOVA_API_BASE` تنظیم کنید و CORS/ALLOWED_ORIGIN را دقیقاً به دامنه سایت محدود کنید.

## API
- POST /api/auth/request-otp {channel:"email"|"phone", identity:"..."}
- POST /api/auth/verify-otp {channel, identity, code}
- GET /api/auth/me
- POST /api/auth/logout
- GET /api/health

## هشدارهای انتشار
این API فقط احراز هویت پایه را فراهم می‌کند؛ موتور معامله، کیف پول امانی، برداشت، KYC/AML، پایش تقلب، مدیریت کلیدهای دارایی، لاگ ممیزی و کنترل‌های حقوقی/مجوزی هنوز وجود ندارند. برای نگهداری پول یا معامله واقعی استفاده نکنید. برای تولید واقعی، SQLite را با PostgreSQL مدیریت‌شده جایگزین و بکاپ، پایش و بررسی امنیتی مستقل اضافه کنید. هرگز `.env` یا کلیدها را در GitHub commit نکنید.
