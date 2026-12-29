/* ==========================================================================
   seed.mjs — تهيئة الحسابات الافتراضية الأربعة في مشروع Firebase
   --------------------------------------------------------------------------
   التشغيل (بعد تعبئة js/firebase-config.js ونشر قواعد tools/firebase/firestore.rules):
       node tools/firebase/seed.mjs

   ماذا يفعل؟
   • ينشئ حسابات Firebase Auth الأربعة (بريد داخلي = اسم الحساب + @alm3aneh962.app).
   • ينشئ مستند حساب كل عضو في Firestore (بنفس تشفير الأسماء في المتصفح).
   • آمن للتشغيل المتكرر: يتجاوز أي حساب موجود مسبقاً.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.resolve(__dirname, '../../js/firebase-config.js');
const CRYPTO_PATH = path.resolve(__dirname, '../../js/crypto.js');
const EMAIL_DOMAIN = 'alm3aneh962.app';

const PERM_KEYS = ['upload', 'deleteMedia', 'featureMedia', 'editBios', 'manageAccounts', 'managePerms', 'deleteAccounts', 'viewAudit'];
const normPerms = p => Object.fromEntries(PERM_KEYS.map(k => [k, !!(p && p[k])]));
const allPerms = () => normPerms(Object.fromEntries(PERM_KEYS.map(k => [k, true])));

const SEED = [
  {
    username: 'ragnar_boss', password: 'Boss962#', name: 'راقنر البوس', emblem: 'crown',
    rank: 'زعيم المنظومة',
    bio: 'قائد منظومة المعانيه ومؤسس راية ALM3ANEH 962. صاحب الكلمة الأولى والسند الأخير، يحفظ العهد ويُدير شؤون السجل وأهله.',
    perms: allPerms()
  },
  {
    username: 'kasra_anid', password: 'Kasra962#', name: 'كسرة عنيد', emblem: 'broken_sword',
    rank: 'نائب الزعيم',
    bio: 'اليد القوية والرأي الذي لا يلين. يشرف على سجل الأعضاء وسيرهم، ويشارك في إدارة الحسابات وصلاحيات المنظومة وأرشيفها.',
    perms: normPerms({ upload: true, deleteMedia: true, featureMedia: true, editBios: true, manageAccounts: true, managePerms: true, viewAudit: true })
  },
  {
    username: 'kand', password: 'Kand962#', name: 'كند', emblem: 'fortress',
    rank: 'عضو المنظومة',
    bio: 'عضوٌ في منظومة المعانيه، يحمل الراية ويُسهم في أرشيف المرئيات والصوتيات بصوته وأثره.',
    perms: normPerms({ upload: true })
  },
  {
    username: 'rolo', password: 'Rolo962#', name: 'رولو', emblem: 'serpent',
    rank: 'عضو المنظومة',
    bio: 'من أعضاء ALM3ANEH 962، حاضرٌ في الصفوف ومُشارك في حفظ لحظات المنظومة داخل الأرشيف.',
    perms: normPerms({ upload: true })
  }
];

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) throw new Error('لم يُعثر على js/firebase-config.js');
  const src = fs.readFileSync(CONFIG_PATH, 'utf8');
  // تجاهل التعليقات (فيها مثال للتوضيح) حتى لا يُقرأ المثال بدل الإعدادات الحقيقية
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const m = code.match(/window\.ALM_FIREBASE_CONFIG\s*=\s*(\{[\s\S]*?\});/);
  if (!m) throw new Error('صيغة js/firebase-config.js غير متوقعة');
  const cfg = Function('"use strict"; return (' + m[1] + ');')();
  if (!cfg.apiKey || !cfg.projectId) throw new Error('املأ apiKey و projectId في js/firebase-config.js أولاً');
  return cfg;
}

function toFsValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } };
  if (typeof v === 'object') return { mapValue: { fields: toFsMap(v) } };
  throw new Error('نوع غير مدعوم: ' + typeof v);
}
function toFsMap(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) fields[k] = toFsValue(v);
  return fields;
}

async function idPost(cfg, endpoint, body) {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/${endpoint}?key=${encodeURIComponent(cfg.apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  let json = {};
  try { json = await res.json(); } catch (e) { /* ignore */ }
  if (!res.ok) {
    const raw = (json && json.error && json.error.message) || ('HTTP_' + res.status);
    const err = new Error(raw);
    err.code = raw.split(':')[0] || raw;
    throw err;
  }
  return json;
}

async function main() {
  const cfg = loadConfig();
  console.log('المشروع:', cfg.projectId);

  // تحميل وحدة التشفير نفسها المستخدمة في الموقع
  globalThis.window = globalThis;
  await import(pathToFileURL(CRYPTO_PATH).href);
  const C = globalThis.ALM_CRYPTO;
  if (!C) throw new Error('تعذّر تحميل js/crypto.js');

  const baseTime = Date.now() - 60000;
  let created = 0, skipped = 0;

  for (let i = 0; i < SEED.length; i++) {
    const s = SEED[i];
    const email = `${s.username.toLowerCase()}@${EMAIL_DOMAIN}`;
    let auth;
    try {
      auth = await idPost(cfg, 'accounts:signUp', { email, password: s.password, returnSecureToken: true });
    } catch (err) {
      if (err.code === 'EMAIL_EXISTS') {
        try {
          auth = await idPost(cfg, 'accounts:signInWithPassword', { email, password: s.password, returnSecureToken: true });
        } catch (e2) {
          throw new Error(`الحساب ${s.username} موجود في Firebase Auth لكن كلمة المرور لا تطابق الكلمة الافتراضية (${e2.code}).`);
        }
      } else if (err.code === 'OPERATION_NOT_ALLOWED' || err.code === 'PASSWORD_LOGIN_DISABLED') {
        throw new Error('تسجيل الدخول بالبريد/كلمة المرور غير مفعّل. فعّل Email/Password من Firebase Console → Authentication → Sign-in method.');
      } else {
        throw err;
      }
    }

    const uid = auth.localId;
    const docUrl = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents/accounts/${uid}`;
    const authHeader = { Authorization: 'Bearer ' + auth.idToken };

    // هل المستند موجود؟
    const check = await fetch(docUrl, { headers: authHeader });
    if (check.status === 200) {
      console.log(`↷ ${s.username}: الحساب مهيأ مسبقاً (${uid}) — تم التجاوز`);
      skipped++;
      continue;
    }

    const now = baseTime + i * 1000;
    const doc = {
      emblem: s.emblem,
      userHash: await C.hashUsername(s.username),
      userEnc: await C.encrypt(s.username),
      nameEnc: await C.encrypt(s.name),
      rankEnc: await C.encrypt(s.rank),
      bioEnc: await C.encrypt(s.bio),
      perms: normPerms(s.perms),
      createdAt: now,
      updatedAt: now
    };

    const put = await fetch(docUrl + '?currentDocument.exists=false', {
      method: 'PATCH',
      headers: { ...authHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: toFsMap(doc) })
    });
    if (put.status === 409) {
      console.log(`↷ ${s.username}: المستند موجود مسبقاً — تم التجاوز`);
      skipped++;
      continue;
    }
    if (!put.ok) {
      const txt = await put.text();
      if (put.status === 403 || /PERMISSION_DENIED/.test(txt)) {
        throw new Error(`رفضت قواعد Firestore إنشاء حساب ${s.username}. تأكد من نشر ملف tools/firebase/firestore.rules في تبويب Rules أولاً.\n${txt}`);
      }
      throw new Error(`فشل إنشاء مستند ${s.username}: HTTP ${put.status} ${txt}`);
    }
    console.log(`✓ ${s.username}: تم إنشاء الحساب (${uid})`);
    created++;
  }

  console.log(`\nانتهى: أُنشئ ${created} — تُجوفز ${skipped}.`);
  console.log('الآن انشر القواعد النهائية إن لم تكن نشرتها، ثم سجّل الدخول من الموقع.');
}

main().catch(err => {
  console.error('\n✕ خطأ:', err && err.message ? err.message : err);
  process.exitCode = 1;
});
