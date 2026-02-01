# مدونة مقالات (Express + EJS + Gemini)

## المتطلبات
- Node.js 18+

## الإعداد
1) انسخ ملف البيئة:

- Windows (PowerShell):

```powershell
Copy-Item .env.example .env
```

2) افتح `.env` وضع القيم:
- `GROQ_API_KEY`: مفتاح Groq API
- `LEONARDO_API_KEY`: مفتاح Leonardo.ai API (للصور المميزة)
- `ADMIN_PASSWORD`: كلمة مرور لوحة التحكم
- `SESSION_SECRET`: أي قيمة عشوائية

## إعدادات Groq
- الموديل المستخدم: `llama-3.3-70b-versatile` (يمكن تغييره عبر `GROQ_MODEL`)

## إعدادات الصور
- Leonardo.ai فقط (موديل leonardo_phoenix، 16:9، جودة عالية)

## التثبيت والتشغيل
```powershell
npm install
npm run dev
```
ثم افتح:
- الموقع: `http://localhost:3000/`
- لوحة التحكم: `http://localhost:3000/admin-secret`

## طريقة الاستخدام
- في لوحة التحكم:
  - **توليد مقال فوري (معاينة)**: اكتب عنوان ويظهر المقال مباشرة.
  - **جدولة 30 عنوان**: ضع كل عنوان في سطر.

## النشر التلقائي (Scheduling)
- يوجد Cron يعمل كل 10 دقائق ويتأكد إن مرّ **24 ساعة** منذ آخر نشر.
- عند استحقاق النشر، يأخذ أول عنوان من قائمة الانتظار ويولّد المقال وينشره.

### ملاحظات
- التخزين يتم في: `data/db.json`
- لو تريد إيقاف الكرون:
  - في `.env` ضع `ENABLE_CRON=false`
