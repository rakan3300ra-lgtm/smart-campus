# Smart Campus Platform — جامعة فهد بن سلطان (FBSU)

منصة متكاملة للخدمات الطلابية والمواقف الذكية بجامعة فهد بن سلطان، مبنية بـ **Spring Boot (Java 21)** + **MySQL 8** + **Vanilla SPA Frontend** مدمجة مباشرة داخل التطبيق.

## المميزات الأساسية
- **المواقف الذكية (Smart Parking):** 30 موقفاً موزعة على 4 قطاعات (A, B, C, D) مع حجز إلكتروني، باركود/QR، وميزة **التبادل الذكي (Smart Swap)** بخصم ومكافأة للمحفظة.
- **بوابة الأمن (Security Gate):** التحقق من التصاريح عبر الباركود أو رقم الحجز وتسجيل الدخول والخروج في قاعدة البيانات مع حساب تلقائي لتجاوز المدة.
- **التدريس التشاركي (Peer Tutoring):** حجز حصص تقوية مع تحويل تلقائي للأرباح لمحفظة المدرّس وإمكانية الإلغاء والاسترداد.
- **الساعات المكتبية والقاعات:** حجز مواعيد أعضاء هيئة التدريس والمعامل/القاعات مع منع تعارض المواعيد.
- **المحفظة الجامعية والرسوم الدراسية:** رصيد رقمي، سجل عمليات، وسداد الرسوم الدراسية.
- **لوحة الإدارة (Admin):** إدارة الحسابات (إضافة، إعادة تعيين كلمة المرور، تعطيل منطقي) ومراقبة سجل البوابة.

## هيكل المشروع
```text
smart-campus/
├── demo/                         # تطبيق Spring Boot (Backend API + Static Frontend)
│   ├── src/main/java/...         # Models, Repositories, Services, Controllers
│   ├── src/main/resources/
│   │   ├── static/               # الواجهة الأمامية (HTML/CSS/JS + backend-api.js)
│   │   ├── application.properties
│   │   └── application-local.properties
│   └── pom.xml
├── UI-UX/                        # ملفات العرض التقديمي والتصميم
├── Dockerfile                    # بناء صورة الإنتاج (Java 21 Multi-stage)
├── docker-compose.yml            # تشغيل التطبيق + MySQL 8 بأمر واحد
└── .env.example                  # متغيرات البيئة المطلوبة للإنتاج
```

## التشغيل السريع

### 1. التشغيل بـ Docker Compose (الأفضل للإنتاج والاختبار بـ MySQL)
```bash
cp .env.example .env
docker compose up -d --build
```
افتح المتصفح على: `http://localhost:8080`

### 2. التشغيل المحلي السريع بدون MySQL (قاعدة بيانات H2 مؤقتة)
```bash
cd demo
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```
(على ويندوز: `.\mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=local`)

### 3. تشغيل الاختبارات
```bash
cd demo
./mvnw test
```

## الحسابات التجريبية (DataSeeder)
| الدور | اسم المستخدم | كلمة المرور |
|---|---|---|
| مدير النظام | `admin` | `Admin@1448` |
| طالب | `student` | `Student@1448` |
| حارس أمن | `guard` | `Guard@1448` |

## فحص الحالة (Health Check)
`GET /api/health`
