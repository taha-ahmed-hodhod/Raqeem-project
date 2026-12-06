# دليل إعداد التسويق الإلكتروني والتحليلات والـSEO — رقيم | Raqeem

> الدومين الرسمي المعتمد: `https://raqeem-project.vercel.app`
> لا تضع أي مفاتيح سرية حقيقية داخل الكود أو داخل Git؛ جميع القيم تُضاف من خلال **Vercel Project Settings → Environment Variables**.

---

## 1. قائمة متغيرات البيئة المطلوبة في Vercel (Production)

| المتغير | النوع | الغرض |
|---|---|---|
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | عام | رمز التحقق من ملكية الموقع في Google Search Console |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | عام | معرف القياس لـ Google Analytics 4 (مثال: `G-XXXXXXXXXX`) |
| `GA4_PROPERTY_ID` | سري (خادم فقط) | رقم الخاصية الرقمي في GA4 لجلب التقارير إلى `/admin/analytics` |
| `GA4_SERVICE_ACCOUNT_EMAIL` | سري (خادم فقط) | البريد الإلكتروني لحساب الخدمة (Google Service Account) |
| `GA4_SERVICE_ACCOUNT_PRIVATE_KEY` | سري (خادم فقط) | المفتاح الخاص لحساب الخدمة (بصيغة `\n` داخل سطر واحد في Vercel) |
| `NEXT_PUBLIC_META_PIXEL_ID` | عام | معرف Meta Pixel لحملات Facebook وInstagram |
| `META_PIXEL_ID` | سري (خادم فقط) | نفس معرف Pixel للاستخدام من الخادم مع Conversions API |
| `META_CAPI_ACCESS_TOKEN` | سري (خادم فقط) | Access Token خاص بـ Meta Conversions API (اختياري) |
| `META_CAPI_TEST_EVENT_CODE` | سري (خادم فقط) | كود اختبار أحداث Meta CAPI أثناء التجربة فقط (يُحذف بعد الاختبار) |

> **ملاحظة:** جميع المتغيرات اختيارية ومُعزولة؛ حذف أي متغير يُعطّل التكامل الخاص به فورًا دون أي تأثير على الموقع أو استقبال الطلبات.

---

## 2. إنشاء وربط Google Analytics 4 (GA4)

1. افتح [Google Analytics](https://analytics.google.com/) وأنشئ Property جديدة باسم `Raqeem` بتوقيت **Africa/Cairo** وعملة **EGP**.
2. أنشئ **Web Data Stream** للرابط `https://raqeem-project.vercel.app` وانسخ **Measurement ID** (`G-...`).
3. أضف `NEXT_PUBLIC_GA_MEASUREMENT_ID` في Vercel (Production فقط).
4. **لإظهار الإحصائيات داخل صفحة «الإحصائيات والتسويق» (`/admin/analytics`):**
   - فعّل **Google Analytics Data API** من Google Cloud Console.
   - أنشئ **Service Account** وحمّل مفتاح JSON.
   - أضف البريد الإلكتروني للـService Account في GA4 Property Access Management بصلاحية **Viewer**.
   - أضف `GA4_PROPERTY_ID` و`GA4_SERVICE_ACCOUNT_EMAIL` و`GA4_SERVICE_ACCOUNT_PRIVATE_KEY` في Vercel ثم أعد النشر (Redeploy).

---

## 3. ربط Google Search Console

1. افتح [Google Search Console](https://search.google.com/search-console) واختر **URL prefix**: `https://raqeem-project.vercel.app`.
2. اختر طريقة التحقق **HTML tag** وانسخ قيمة `content="..."` فقط.
3. أضفها في Vercel باسم `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` ثم أعد النشر.
4. اضغط **Verify** في Search Console، ثم أضف خريطة الموقع من قسم **Sitemaps**:
   - `https://raqeem-project.vercel.app/sitemap.xml`

---

## 4. تفعيل Meta Pixel واختبار الأحداث (Facebook & Instagram)

1. افتح **Meta Events Manager** وأنشئ Dataset / Pixel لموقع رقيم وانسخ **Pixel ID**.
2. أضف `NEXT_PUBLIC_META_PIXEL_ID` في Vercel ثم أعد النشر.
3. **(اختياري — Meta Conversions API):**
   - من إعدادات الـPixel أنشئ **Conversions API Access Token** وأضف `META_PIXEL_ID` و`META_CAPI_ACCESS_TOKEN` في Vercel.
   - يتم إرسال حدث `Lead` فقط من الخادم مع نفس `event_id` المرسل من المتصفح (Deduplication رسمي)، **بدون إرسال أي بيانات شخصية أو صور أطفال**.
4. **اختبار الأحداث:**
   - افتح الموقع في نافذة جديدة، وافق على إشعار ملفات الارتباط، ثم استخدم إضافة **Meta Pixel Helper** أو تبويب **Test Events** في Events Manager.
   - جرّب زيارة الصفحة (`PageView`)، فتح قصة كتاب (`ViewContent`)، بدء الفورم (`InitiateCheckout`)، وإرسال طلب تجريبي (`Lead`).

---

## 5. إعداد Instagram Comment-to-DM Automation (Manychat)

1. تأكد أن حساب Instagram الخاص برقيم هو **Professional (Business / Creator)** ومربوط بصفحة Facebook رسمية.
2. أنشئ حسابًا على [Manychat](https://manychat.com/) واربطه رسميًا عبر صلاحيات Meta (لا تستخدم أبدًا أدوات تطلب كلمة مرور Instagram).
3. أنشئ Automation جديدًا من نوع **Instagram Comments**:
   - **Trigger:** عند كتابة كلمة مثل `كتاب` أو `تفاصيل` في التعليقات على المنشور/الريل.
   - **Public Reply:** رد مختصر لطيف مثل: «أرسلنا لك رابط تصميم كتاب طفلك في رسالة خاصة ✨».
   - **Direct Message (DM):** رسالة ترحيبية تحتوي على الزر/الرابط المخصص التالي:
     ```
     https://raqeem-project.vercel.app/ar?utm_source=instagram&utm_medium=dm&utm_campaign=comment_automation
     ```
4. بمجرد ضغط العميل على الرابط، يحفظ الموقع مصدر الحملة تلقائيًا ويظهر في تقارير GA4 وفي جدول «مصادر الحملات التسويقية للطلبات المحفوظة» داخل `/admin/analytics`.

---

## 6. قوالب روابط الحملات التسويقية (UTM)

- **Instagram Reels (عضوي):**
  `https://raqeem-project.vercel.app/ar?utm_source=instagram&utm_medium=organic_social&utm_campaign=raqeem_launch&utm_content=reel_01`
- **إعلان ممول (Instagram / Facebook Ads):**
  `https://raqeem-project.vercel.app/ar?utm_source=instagram&utm_medium=paid_social&utm_campaign=kids_coloring`
- **رسائل الرد التلقائي (DM Automation):**
  `https://raqeem-project.vercel.app/ar?utm_source=instagram&utm_medium=dm&utm_campaign=comment_automation`

> **تنبيه خصوصية:** لا تضع أبدًا اسم عميل أو رقم هاتف أو بريد إلكتروني داخل معاملات UTM.

---

## 7. تحديث معاينة الروابط على منصات التواصل (Cache Refresh)

- صور المشاركة الرسمية محفوظة في مسار ثابت وسريع:
  - العربية: `https://raqeem-project.vercel.app/og/raqeem-social-ar.jpg` (`1200×630`)
  - الإنجليزية: `https://raqeem-project.vercel.app/og/raqeem-social-en.jpg` (`1200×630`)
- عند تعديل وصف SEO من صفحة CMS في الداشبورد، قد تحتفظ منصات مثل Facebook وWhatsApp بالمعاينة القديمة مؤقتًا. لإعادة فحص الرابط فورًا، استخدم:
  - **Facebook Sharing Debugger:** `https://developers.facebook.com/tools/debug/` ← أدخل الرابط واضغط **Scrape Again**.

---

## 8. الخصوصية وحماية الأطفال وتعطيل التكاملات

- لا تعمل GA4 أو Meta Pixel إلا بعد موافقة الزائر عبر إشعار ملفات الارتباط، ويستمر الموقع وفورم الطلب بالعمل الكامل حتى لو رفض الزائر التتبع.
- لا يتم إرسال أي بيانات شخصية أو صور أو أسماء أو أعمار أطفال أو أرقام هواتف أو عناوين إلى أي أداة تحليلية أو تسويقية.
- صفحات `/admin/**` مستبعدة بالكامل من الفهرسة ومن جميع سكربتات التتبع.
- لتعطيل أي أداة فورًا، احذف متغير البيئة الخاص بها من Vercel وأعد النشر.
