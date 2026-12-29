# المصدر المصدري لشعار الصفحة الرئيسية ثلاثي الأبعاد

الملف `js/emblem3d.bundle.js` (المحمّل في `index.html`) ناتج بناء (bundle) من الملف الموجود هنا.

- `src.js` — كود المشهد (Three.js r170): الإطار السداسي الذهبي، حرف A، الذيل، المدارات، الجزيئات، الإضاءة، والتفاعل مع المؤشر.
- إعادة البناء (اختياري، يحتاج Node + esbuild + three@0.170.0):

```powershell
npm i esbuild@0.24.2 three@0.170.0
npx esbuild tools/emblem3d/src.js --bundle --minify --format=iife --target=es2019 --legal-comments=inline --outfile=js/emblem3d.bundle.js
```

ملاحظة: الملفات المولّدة داخل `js/vendor/` غير مستخدمة وقت التشغيل (ثلاثي الأبعاد مدمج داخل الـ bundle).
