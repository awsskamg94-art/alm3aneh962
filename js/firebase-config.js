/* ==========================================================================
   firebase-config.js — إعدادات مشروع Firebase (الوضع السحابي المشترك)
   --------------------------------------------------------------------------
   ألصق هنا كائن firebaseConfig الذي يعطيك إياه Firebase Console:
     Project settings (⚙️) → Your apps → Web app → SDK setup and configuration → Config
   مثال:
     window.ALM_FIREBASE_CONFIG = {
       apiKey: "AIza...",
       authDomain: "alm3aneh962.firebaseapp.com",
       projectId: "alm3aneh962",
       storageBucket: "alm3aneh962.firebasestorage.app",
       messagingSenderId: "1234567890",
       appId: "1:1234567890:web:abcdef123456"
     };
   --------------------------------------------------------------------------
   • ما دامت apiKey / projectId / appId فارغة، يعمل الموقع بالوضع المحلي القديم
     (البيانات في متصفح كل زائر لحاله).
   • عند تعبئتها يتحوّل الموقع تلقائياً للوضع السحابي: Firebase Auth للدخول +
     Cloud Firestore لمشاركة كل شيء لحظياً بين جميع الزوار.
   ========================================================================== */
window.ALM_FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};
