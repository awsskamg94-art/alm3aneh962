# الوضع السحابي المشترك — Firebase (Spark المجاني)

الموقع يعمل بوضعين تلقائياً:

- **محلي (افتراضي):** إذا كانت `js/firebase-config.js` فارغة — كل البيانات في متصفح الزائر لحاله (localStorage + IndexedDB).
- **سحابي مشترك:** عند تعبئة `js/firebase-config.js` — كل شيء يُحفظ في Cloud Firestore ويظهر **لحظياً لكل الزوار** (رفع فيديو/صوت، تعديل الصلاحيات، السير، الحذف، التمييز، الحسابات الجديدة، السجل).

## لماذا هذا التصميم؟

- **Firebase Authentication (Email/Password):** الدخول باسم الحساب وكلمة المرور، حيث يُشتق بريد داخلي `اسم_الحساب@alm3aneh962.app`. كلمات المرور لا تُخزَّن في Firestore أبداً؛ Firebase يتولى تجزئتها.
- **Cloud Firestore:** الحسابات (`accounts`)، بيانات الأرشيف (`media`)، مقاطع الملفات (`media/{id}/chunks`)، وسجل النشاطات (`audit`).
- **الوسائط:** لأن Cloud Storage الجديد في Firebase يتطلب خطة Blaze ببطاقة، تُقسَّم الملفات إلى مقاطع Base64 بحجم 512 كيلوبايت داخل Firestore.
  - الحد الأقصى للملف: **20 ميجابايت** (40 مقطعاً كحد أقصى).
  - Firestore Spark: **1 جيجا تخزين** → تكفي تقريباً 30–35 ملفاً بحجم 20 ميجا (Base64 يضخّم الحجم ~33%).
  - **50,000 قراءة/يوم** → تشغيل ملف 20 ميجا يستهلك ~40 قراءة (والنسخة تُحفظ في كاش المتصفح فلا تتكرر على نفس الجهاز).
  - **20,000 كتابة/يوم** → رفع ملف 20 ميجا يستهلك ~41 كتابة.
- **قواعد الأمان** في `firestore.rules`: القراءة العامة للحسابات والوسائط، والكتابة فقط لمستخدم مسجَّل يملك الصلاحية المناسبة.

## خطوات التهيئة (مرة واحدة)

1. أنشئ مشروع Firebase على خطة **Spark** (بدون بطاقة) وفعّل **Cloud Firestore** (Production mode).
2. من **Authentication → Sign-in method** فعّل **Email/Password**.
3. من **Firestore Database → Rules** الصق محتوى `tools/firebase/firestore.rules` ثم **Publish**.
4. من **Project settings → Your apps → Web app** انسخ كائن `firebaseConfig` وألصقه داخل `js/firebase-config.js`.
5. شغّل تهيئة الحسابات الافتراضية الأربعة (مرة واحدة):

```powershell
node tools/firebase/seed.mjs
```

6. انشر الموقع على GitHub Pages (أو شغّل الخادم المحلي) وسجّل الدخول بأي حساب من الحسابات الافتراضية.

> ملاحظة: يمكن تشغيل `seed.mjs` أكثر من مرة بأمان — يتجاوز الحسابات الموجودة.

## الحسابات الافتراضية

| اسم الحساب | كلمة المرور | البريد الداخلي في Firebase Auth | الشعار | الصلاحيات |
|---|---|---|---|---|
| `ragnar_boss` | `Boss962#` | `ragnar_boss@alm3aneh962.app` | التاج | 8 من 8 |
| `kasra_anid` | `Kasra962#` | `kasra_anid@alm3aneh962.app` | السيف المكسور | 7 (بدون حذف الحسابات) |
| `kand` | `Kand962#` | `kand@alm3aneh962.app` | الحصن | رفع الملفات |
| `rolo` | `Rolo962#` | `rolo@alm3aneh962.app` | الحيَّة | رفع الملفات |

## ملاحظات أمنية

- قواعد Firestore تتحقق من الصلاحيات في كل عملية كتابة: رفع/حذف/تمييز الوسائط، تعديل السير، إنشاء الحسابات، تعديل الصلاحيات (لا يستطيع العضو تعديل صلاحيات نفسه)، حذف الحسابات (لا يستطيع حذف نفسه)، وقراءة السجل.
- حذف حساب يحذف مستند الحساب من Firestore فيُمنع صاحبه فوراً من الدخول للمنظومة (يبقى مستخدم Auth يتيماً في لوحة Firebase ولا يستطيع فعل شيء).
- مفاتيح `firebaseConfig` عامة بطبيعتها (تظهر في كود أي موقع Firebase)؛ الحماية الحقيقية في القواعد.

## إعادة بناء حزمة Firebase

`js/firebase.bundle.js` هي دمج مباشر لثلاثة ملفات Firebase JS SDK (compat) الرسمية من CDN الخاص بـ Google بإصدار مثبّت **11.6.0**، ثم جسر `entry.js`:

1. `https://www.gstatic.com/firebasejs/11.6.0/firebase-app-compat.js`
2. `https://www.gstatic.com/firebasejs/11.6.0/firebase-auth-compat.js`
3. `https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore-compat.js`
4. `tools/firebase/entry.js` — جسر `ALM_FB` الذي يوفّر لـ `store.js` سطحاً بأسلوب Firebase v9 Modular (collection / doc / getDoc / setDoc / onSnapshot / query / writeBatch …) فوق SDK التوافقي، مع تفعيل الكاش الدائم متعدد التبويبات `enablePersistence({ synchronizeTabs: true })`.

الدمج: تنزيل الملفات الثلاثة، حذف أسطر `//# sourceMappingURL=…` منها، ثم لصقها بالترتيب مع `entry.js` في ملف واحد (UTF-8 بدون BOM). حجم الحزمة الناتج ≈ 516 كيلوبايت وبدون أي اتصال شبكي خارجي غير مشروع Firebase نفسه.
