/* ==========================================================================
   store.js — قاعدة بيانات منظومة المعانيه ALM3ANEH 962
   وضعان:
   - سحابي (Firebase): عند تعبئة js/firebase-config.js
       • الدخول: Firebase Auth (بريد مشتق من اسم الحساب + كلمة المرور) — لا تُحفظ كلمات المرور في قاعدة البيانات.
       • البيانات: Cloud Firestore مشتركة ولحظية لكل الزوار (الحسابات، الصلاحيات، السير، الأرشيف، السجل).
       • الوسائط: تُقسَّم إلى مقاطع Base64 داخل Firestore (حد 20 ميجابايت للملف) وتُخزَّن نسخة مؤقتة في IndexedDB لتسريع إعادة التشغيل.
   - محلي (بدون إعدادات Firebase): localStorage + IndexedDB — بيانات كل متصفح لحاله.
   ========================================================================== */
window.ALM_STORE = (() => {
  const C = window.ALM_CRYPTO;
  const LS_KEY = 'alm3aneh962_v2';
  const OLD_KEY = 'alm3aneh962_v1';
  const AUDIT_KEY = 'alm3aneh962_audit_v1';
  const SESSION_KEY = 'alm3aneh962_session';
  const DB_NAME = 'alm3aneh962_media';
  const STORE = 'files';
  const AUDIT_MAX = 400;

  /* ---------- إعدادات الوضع السحابي ---------- */
  const CLOUD_CHUNK_BYTES = 512 * 1024;      // 512 كيلوبايت لكل مقطع (Base64 ≈ 683 كيلوبايت < حد 1 ميجا للمستند)
  const CLOUD_MAX_BYTES = 20 * 1024 * 1024;   // 20 ميجابايت كحد أقصى للملف على الخطة المجانية
  const CLOUD_MAX_CHUNKS = 40;
  const AUTH_EMAIL_DOMAIN = 'alm3aneh962.app'; // بريد داخلي مشتق من اسم الحساب (لا يحتاج بريد حقيقي)
  const CACHE_DB = 'alm3aneh962_cache_v1';
  const CACHE_STORE = 'files';

  const cloudConfigured = !!(
    window.ALM_FB && window.ALM_FIREBASE_CONFIG &&
    window.ALM_FIREBASE_CONFIG.apiKey && window.ALM_FIREBASE_CONFIG.projectId && window.ALM_FIREBASE_CONFIG.appId
  );
  let mode = cloudConfigured ? 'cloud' : 'local';

  /* ---------- الصلاحيات ---------- */
  const PERM_GROUPS = [
    { key: 'content', title: 'المحتوى والأرشيف', perms: ['upload', 'deleteMedia', 'featureMedia'] },
    { key: 'members', title: 'الأعضاء والسير', perms: ['editBios'] },
    { key: 'admin',   title: 'إدارة الحسابات', perms: ['manageAccounts', 'managePerms', 'deleteAccounts'] },
    { key: 'system',  title: 'النظام', perms: ['viewAudit'] }
  ];
  const PERMS = {
    upload:         'رفع فيديو وصوت',
    deleteMedia:    'حذف أي ملف من الأرشيف',
    featureMedia:   'تثبيت المحتوى المميز',
    editBios:       'تعديل سيرة الأعضاء',
    manageAccounts: 'إنشاء حسابات جديدة',
    managePerms:    'تعديل صلاحيات الحسابات',
    deleteAccounts: 'حذف الحسابات',
    viewAudit:      'عرض سجل النشاطات'
  };
  const PERM_KEYS = Object.keys(PERMS);

  function normalizePerms(p) {
    const out = {};
    PERM_KEYS.forEach(k => { out[k] = !!(p && p[k]); });
    return out;
  }
  function allPerms() { return normalizePerms(Object.fromEntries(PERM_KEYS.map(k => [k, true]))); }
  function hasPerm(user, key) { return !!(user && user.perms && user.perms[key]); }

  const EMBLEM_KEYS = () => (window.ALM_EMBLEMS ? window.ALM_EMBLEMS.keys() : []);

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
      perms: normalizePerms({ upload: true, deleteMedia: true, featureMedia: true, editBios: true, manageAccounts: true, managePerms: true, viewAudit: true })
    },
    {
      username: 'kand', password: 'Kand962#', name: 'كند', emblem: 'fortress',
      rank: 'عضو المنظومة',
      bio: 'عضوٌ في منظومة المعانيه، يحمل الراية ويُسهم في أرشيف المرئيات والصوتيات بصوته وأثره.',
      perms: normalizePerms({ upload: true })
    },
    {
      username: 'rolo', password: 'Rolo962#', name: 'رولو', emblem: 'serpent',
      rank: 'عضو المنظومة',
      bio: 'من أعضاء ALM3ANEH 962، حاضرٌ في الصفوف ومُشارك في حفظ لحظات المنظومة داخل الأرشيف.',
      perms: normalizePerms({ upload: true })
    }
  ];

  /* ---------- حالة مشتركة ---------- */
  let readyPromise = null;
  const listeners = new Set();

  function notify(kind) {
    listeners.forEach(fn => {
      try { fn(kind || 'all'); } catch (e) { console.error('ALM_STORE listener', e); }
    });
  }
  function onChange(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  /* ======================================================================
     الجزء السحابي (Firebase)
     ====================================================================== */
  let fb = null, fdb = null, fauth = null, uid = null;
  let cloudInitPromise = null;
  let accountsRaw = [];   // مستندات الحسابات كما في Firestore (id = uid)
  let mediaRaw = [];      // مستندات وسائط الأرشيف (بدون المقاطع)
  const accCache = new Map();   // id → { sig, value }
  const blobMem = new Map();    // id → Blob (ذاكرة الصفحة)

  function safeDecrypt(v) { return Promise.resolve(v ? C.decrypt(v) : '').catch(() => ''); }

  function emailFor(username) {
    const u = C.norm(username).replace(/\s+/g, '');
    return /^[a-z0-9][a-z0-9._-]{1,29}$/.test(u) ? u + '@' + AUTH_EMAIL_DOMAIN : '';
  }

  function friendlyCloudError(err) {
    const code = String((err && (err.code || err.message)) || err || '');
    const mk = msg => new Error(msg);
    if (code.includes('EMAIL_EXISTS')) return mk('اسم الحساب مستخدم مسبقاً');
    if (code.includes('WEAK_PASSWORD')) return mk('كلمة المرور قصيرة جداً (6 أحرف على الأقل)');
    if (code.includes('OPERATION_NOT_ALLOWED') || code.includes('PASSWORD_LOGIN_DISABLED') || code.includes('auth/operation-not-allowed')) {
      return mk('تسجيل الدخول بكلمة المرور غير مفعّل في مشروع Firebase — فعّل Email/Password من Authentication.');
    }
    if (code.includes('INVALID_EMAIL') || code.includes('INVALID_LOGIN_CREDENTIALS')) return mk('اسم الحساب غير صالح: استخدم أحرفاً إنجليزية وأرقاماً و _ . - فقط.');
    if (code.includes('TOO_MANY_ATTEMPTS_TRY_LATER') || code.includes('auth/too-many-requests')) return mk('محاولات كثيرة، انتظر قليلاً ثم أعد المحاولة.');
    if (code.includes('permission-denied') || code.includes('PERMISSION_DENIED')) return mk('لا تملك صلاحية تنفيذ هذه العملية.');
    if (code.includes('unauthenticated') || code.includes('auth/unauthorized') || code.includes('auth/user-token-expired')) return mk('انتهت الجلسة، سجّل الدخول من جديد.');
    if (code.includes('unavailable') || code.includes('auth/network-request-failed') || code.includes('Failed to fetch') || code.includes('network')) return mk('تعذّر الاتصال بالخادم. تحقّق من اتصالك بالإنترنت ثم أعد المحاولة.');
    if (code.includes('resource-exhausted') || code.includes('quota')) return mk('تم استهلاك الحصة المجانية من Firebase مؤقتاً. حاول لاحقاً أو راجع صاحب المشروع.');
    if (code.includes('not-found')) return mk('العنصر المطلوب غير موجود.');
    return err instanceof Error ? err : mk(code || 'حدث خطأ غير متوقع');
  }

  /* ---------- REST مساعد لإنشاء/حذف حسابات Firebase Auth (لا يبدّل جلسة الأدمن الحالية) ---------- */
  async function authRest(path, body) {
    const key = window.ALM_FIREBASE_CONFIG.apiKey;
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/${path}?key=${encodeURIComponent(key)}`, {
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

  /* ---------- هيدرات الحسابات مع كاش ---------- */
  async function hydrateAccountCached(a) {
    const perms = normalizePerms(a.perms);
    const sig = [a.userEnc, a.nameEnc, a.rankEnc, a.bioEnc, a.emblem, JSON.stringify(perms), a.createdAt].join('|');
    const hit = accCache.get(a.id);
    if (hit && hit.sig === sig) return hit.value;
    const value = await hydrateAccount(a);
    accCache.set(a.id, { sig, value });
    return value;
  }

  function sortAccounts() {
    accountsRaw.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  }
  function upsertAccountLocal(doc) {
    if (!doc || !doc.id) return;
    const i = accountsRaw.findIndex(a => a.id === doc.id);
    if (i >= 0) accountsRaw[i] = doc; else accountsRaw.push(doc);
    sortAccounts();
    accCache.delete(doc.id);
  }
  function removeAccountLocal(id) {
    accountsRaw = accountsRaw.filter(a => a.id !== id);
    accCache.delete(id);
  }

  function sortMedia() {
    mediaRaw.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }
  function upsertMediaLocal(doc) {
    if (!doc || !doc.id) return;
    const i = mediaRaw.findIndex(m => m.id === doc.id);
    if (i >= 0) mediaRaw[i] = doc; else mediaRaw.push(doc);
    sortMedia();
  }
  function removeMediaLocal(id) {
    mediaRaw = mediaRaw.filter(m => m.id !== id);
    blobMem.delete(id);
  }

  async function cloudHydrateMedia(m) {
    const rawAcc = accountsRaw.find(a => a.id === m.memberId);
    let memberName = 'عضو سابق';
    if (rawAcc) {
      try { const h = await hydrateAccountCached(rawAcc); memberName = h.name; } catch (e) { /* ignore */ }
    }
    return {
      id: m.id,
      title: m.title || 'بدون عنوان',
      type: m.type === 'audio' ? 'audio' : 'video',
      mime: m.mime || '',
      size: m.size || 0,
      memberId: m.memberId,
      memberName,
      featured: !!m.featured,
      createdAt: m.createdAt || 0,
      chunkCount: m.chunkCount || 0,
      cloud: true
    };
  }

  function initCloud() {
    if (cloudInitPromise) return cloudInitPromise;
    cloudInitPromise = (async () => {
      fb = window.ALM_FB;
      const cfg = window.ALM_FIREBASE_CONFIG;
      const app = fb.initializeApp(cfg);
      fauth = fb.getAuth(app);
      try {
        fdb = fb.initializeFirestore(app, {
          localCache: fb.persistentLocalCache({ tabManager: fb.persistentMultipleTabManager() })
        });
      } catch (e) {
        fdb = fb.getFirestore(app);
      }
      if (typeof fb.readyDb === 'function') { try { await fb.readyDb(fdb); } catch (e) { /* ignore */ } }
      try { await fb.setPersistence(fauth, fb.browserLocalPersistence); } catch (e) { /* ignore */ }
      localStorage.removeItem(SESSION_KEY);

      const authP = new Promise(resolve => {
        let first = true;
        fb.onAuthStateChanged(fauth, u => {
          uid = u ? u.uid : null;
          if (first) { first = false; resolve(); }
          else notify('auth');
        }, () => { if (first) { first = false; resolve(); } });
      });

      const accP = new Promise(resolve => {
        let first = true;
        fb.onSnapshot(fb.collection(fdb, 'accounts'), snap => {
          accountsRaw = snap.docs.map(d => Object.assign({}, d.data(), { id: d.id }));
          sortAccounts();
          if (first) { first = false; resolve(); }
          notify('accounts');
        }, err => {
          console.warn('ALM accounts watch:', err && err.code);
          if (first) { first = false; resolve(); }
        });
      });

      const mediaP = new Promise(resolve => {
        let first = true;
        fb.onSnapshot(fb.collection(fdb, 'media'), snap => {
          mediaRaw = snap.docs.map(d => Object.assign({}, d.data(), { id: d.id }));
          sortMedia();
          if (first) { first = false; resolve(); }
          notify('media');
        }, err => {
          console.warn('ALM media watch:', err && err.code);
          if (first) { first = false; resolve(); }
        });
      });

      await Promise.all([authP, accP, mediaP]);
    })();
    return cloudInitPromise;
  }

  async function cloudCurrentUser() {
    if (!uid) return null;
    const raw = accountsRaw.find(a => a.id === uid);
    if (raw) return hydrateAccountCached(raw);
    // ربما لم يصل المستند ضمن اللقطة الأولى — نجلب مستند الحساب مباشرة
    let snap = null;
    try { snap = await fb.getDoc(fb.doc(fdb, 'accounts', uid)); } catch (e) { snap = null; }
    if (snap && snap.exists()) {
      const data = Object.assign({}, snap.data(), { id: snap.id });
      upsertAccountLocal(data);
      return hydrateAccountCached(data);
    }
    if (snap) {
      // الحساب محذوف من المنظومة
      try { await fb.signOut(fauth); } catch (e) { /* ignore */ }
      uid = null;
      notify('auth');
    }
    return null;
  }

  async function cloudLogin(username, password) {
    const email = emailFor(username);
    if (!email) return null;
    let cred;
    try {
      cred = await fb.signInWithEmailAndPassword(fauth, email, password);
    } catch (err) {
      const code = String((err && err.code) || '');
      if ([
        'auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/wrong-password',
        'auth/user-not-found', 'auth/invalid-email', 'auth/user-disabled', 'auth/missing-password',
        'auth/missing-email'
      ].includes(code)) return null;
      throw friendlyCloudError(err);
    }
    uid = cred.user.uid;
    let data = null;
    try {
      const snap = await fb.getDoc(fb.doc(fdb, 'accounts', uid));
      if (snap.exists()) data = Object.assign({}, snap.data(), { id: snap.id });
    } catch (e) { data = null; }
    if (!data) {
      try { await fb.signOut(fauth); } catch (e) { /* ignore */ }
      uid = null;
      return null;
    }
    upsertAccountLocal(data);
    notify('accounts');
    return hydrateAccountCached(data);
  }

  async function cloudLogout() {
    try { if (fauth) await fb.signOut(fauth); } catch (e) { /* ignore */ }
    uid = null;
    localStorage.removeItem(SESSION_KEY);
    notify('auth');
  }

  const ACCOUNT_CREATE_KEYS = ['emblem', 'userHash', 'userEnc', 'nameEnc', 'rankEnc', 'bioEnc', 'perms', 'createdAt', 'updatedAt'];
  function stripAccountLocal(data) {
    const out = {};
    ACCOUNT_CREATE_KEYS.forEach(k => { out[k] = data[k]; });
    return out;
  }

  async function cloudCreateAccount({ username, password, name, rank, bio, perms, emblem }) {
    username = String(username || '').trim();
    if (!username || !password || !name) throw new Error('الاسم واسم الحساب وكلمة المرور حقول مطلوبة');
    const email = emailFor(username);
    if (!email) throw new Error('اسم الحساب يجب أن يكون 3–30 حرفاً إنجليزياً (a-z, 0-9, _ . -) ويبدأ بحرف أو رقم');
    if (String(password).length < 6) throw new Error('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
    const hashU = await C.hashUsername(username);
    if (accountsRaw.some(a => a.userHash === hashU)) throw new Error('اسم الحساب مستخدم مسبقاً');

    const E = window.ALM_EMBLEMS;
    const emblemKey = (emblem && E && E.has(emblem)) ? emblem : (E ? E.nextUnused(accountsRaw) : 'shield');

    // إنشاء مستخدم Firebase Auth (بريد مشتق داخلياً) عبر REST حتى لا تتغيّر جلسة الأدمن الحالية
    let signup;
    try {
      signup = await authRest('accounts:signUp', { email, password, returnSecureToken: true });
    } catch (err) {
      throw friendlyCloudError(err);
    }
    const newUid = signup.localId;
    const now = Date.now();
    const data = {
      id: newUid,
      emblem: emblemKey,
      userHash: hashU,
      userEnc: await C.encrypt(username),
      nameEnc: await C.encrypt(name.trim()),
      rankEnc: await C.encrypt((rank || 'عضو المنظومة').trim()),
      bioEnc: await C.encrypt((bio || 'عضوٌ في منظومة المعانيه ALM3ANEH 962.').trim()),
      perms: normalizePerms(perms),
      createdAt: now,
      updatedAt: now
    };
    try {
      await fb.setDoc(fb.doc(fdb, 'accounts', newUid), stripAccountLocal(data));
    } catch (err) {
      // تنظيف: حذف مستخدم Auth الذي أُنشئ للتو
      try { await authRest('accounts:delete', { idToken: signup.idToken }); } catch (e) { /* ignore */ }
      throw friendlyCloudError(err);
    }
    upsertAccountLocal(data);
    notify('accounts');
    return hydrateAccountCached(data);
  }

  async function cloudUpdateBio(id, { name, rank, bio, emblem }) {
    const raw = accountsRaw.find(a => a.id === id);
    if (!raw) return null;
    const fields = {
      nameEnc: await C.encrypt(String(name || '').trim()),
      rankEnc: await C.encrypt(String(rank || '').trim()),
      bioEnc: await C.encrypt(String(bio || '').trim()),
      updatedAt: Date.now()
    };
    if (emblem && window.ALM_EMBLEMS && window.ALM_EMBLEMS.has(emblem)) fields.emblem = emblem;
    try {
      await fb.setDoc(fb.doc(fdb, 'accounts', id), fields, { merge: true });
    } catch (err) { throw friendlyCloudError(err); }
    const next = Object.assign({}, raw, fields);
    upsertAccountLocal(next);
    notify('accounts');
    return hydrateAccountCached(next);
  }

  async function cloudSetPerms(id, perms) {
    const raw = accountsRaw.find(a => a.id === id);
    if (!raw) return null;
    const fields = { perms: normalizePerms(perms), updatedAt: Date.now() };
    try {
      await fb.setDoc(fb.doc(fdb, 'accounts', id), fields, { merge: true });
    } catch (err) { throw friendlyCloudError(err); }
    const next = Object.assign({}, raw, fields);
    upsertAccountLocal(next);
    notify('accounts');
    return hydrateAccountCached(next);
  }

  async function cloudDeleteAccount(id) {
    if (accountsRaw.length <= 1) return false;
    if (id === uid) return false;
    if (!accountsRaw.some(a => a.id === id)) return false;
    try {
      await fb.deleteDoc(fb.doc(fdb, 'accounts', id));
    } catch (err) { throw friendlyCloudError(err); }
    removeAccountLocal(id);
    notify('accounts');
    return true;
  }

  /* ---------- سجل النشاطات السحابي (مشفّر + لحظي) ---------- */
  let auditWatch = null, auditReady = false, auditListRaw = [], auditWaiters = [];

  async function cloudLogAudit(actorName, action, detail) {
    try {
      if (!uid || !fdb) return;
      const payload = {
        ts: Date.now(),
        action: String(action || ''),
        actorEnc: await C.encrypt(actorName || 'غير معروف'),
        detailEnc: await C.encrypt(detail || ''),
        actorUid: uid
      };
      await fb.addDoc(fb.collection(fdb, 'audit'), payload);
    } catch (e) { /* لا نُفشل العملية الأساسية بسبب السجل */ }
  }

  async function decryptAuditList(list) {
    return Promise.all(list.map(async r => ({
      id: r.id, ts: r.ts, action: r.action,
      actor: await safeDecrypt(r.actorEnc),
      detail: await safeDecrypt(r.detailEnc)
    })));
  }

  async function cloudGetAudit() {
    if (!auditWatch) {
      const q = fb.query(fb.collection(fdb, 'audit'), fb.orderBy('ts', 'desc'), fb.limit(AUDIT_MAX));
      auditWatch = fb.onSnapshot(q, snap => {
        auditListRaw = snap.docs.map(d => Object.assign({}, d.data(), { id: d.id }));
        const first = !auditReady;
        auditReady = true;
        if (first) { const ws = auditWaiters; auditWaiters = []; ws.forEach(w => w()); }
        else notify('audit');
      }, err => {
        console.warn('ALM audit watch:', err && err.code);
        auditReady = true;
        const ws = auditWaiters; auditWaiters = [];
        ws.forEach(w => w());
      });
    }
    if (!auditReady) await new Promise(resolve => auditWaiters.push(resolve));
    return decryptAuditList(auditListRaw);
  }

  /* ---------- وسائط سحابية: رفع/جلب/حذف ---------- */
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        const s = String(r.result || '');
        const i = s.indexOf(',');
        resolve(i >= 0 ? s.slice(i + 1) : s);
      };
      r.onerror = () => reject(r.error || new Error('تعذّر قراءة الملف'));
      r.readAsDataURL(blob);
    });
  }
  function base64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function cloudAddMedia(rec, onProgress) {
    if (!uid) throw new Error('يجب تسجيل الدخول أولاً.');
    const file = rec && rec.blob;
    if (!file) throw new Error('لم يتم اختيار ملف.');
    if (file.size <= 0) throw new Error('الملف فارغ.');
    if (file.size > CLOUD_MAX_BYTES) throw new Error('حجم الملف يتجاوز الحد المسموح (20 ميجابايت) على الخطة المجانية.');
    const type = rec.type === 'audio' ? 'audio' : 'video';
    const mime = String(file.type || (type === 'video' ? 'video/mp4' : 'audio/mpeg')).slice(0, 100);
    const id = /^f_[a-z0-9]{6,24}$/i.test(String(rec.id || '')) ? rec.id : ('f_' + C.randomHex(8));
    const chunkCount = Math.max(1, Math.ceil(file.size / CLOUD_CHUNK_BYTES));
    if (chunkCount > CLOUD_MAX_CHUNKS) throw new Error('حجم الملف يتجاوز الحد المسموح.');
    const now = Date.now();
    const meta = {
      title: (String(rec.title || 'بدون عنوان').trim() || 'بدون عنوان').slice(0, 200),
      type,
      mime,
      size: file.size,
      memberId: uid,
      featured: false,
      createdAt: rec.createdAt || now,
      updatedAt: now,
      chunkCount,
      chunkBytes: CLOUD_CHUNK_BYTES
    };
    if (onProgress) { try { onProgress(0, chunkCount); } catch (e) { /* ignore */ } }

    const mediaRef = fb.doc(fdb, 'media', id);
    let written = 0;
    try {
      for (let i = 0; i < chunkCount; i++) {
        const start = i * CLOUD_CHUNK_BYTES;
        const end = Math.min(file.size, start + CLOUD_CHUNK_BYTES);
        const b64 = await blobToBase64(file.slice(start, end, mime));
        await fb.setDoc(fb.doc(fdb, 'media', id, 'chunks', String(i)), { i, data: b64, size: end - start });
        written++;
        if (onProgress) { try { onProgress(written, chunkCount); } catch (e) { /* ignore */ } }
      }
      await fb.setDoc(mediaRef, meta);
    } catch (err) {
      // تنظيف المقاطع التي رُفعت قبل الفشل (أفضل جهد)
      try {
        for (let i = 0; i < written; i++) await fb.deleteDoc(fb.doc(fdb, 'media', id, 'chunks', String(i)));
        await fb.deleteDoc(mediaRef);
      } catch (e) { /* ignore */ }
      throw friendlyCloudError(err);
    }
    const raw = Object.assign({}, meta, { id });
    upsertMediaLocal(raw);
    notify('media');
    return raw;
  }

  async function cloudUpdateMedia(id, patch) {
    const raw = mediaRaw.find(m => m.id === id);
    if (!raw) return null;
    const fields = { updatedAt: Date.now() };
    if ('featured' in patch) fields.featured = !!patch.featured;
    if ('title' in patch) fields.title = String(patch.title || 'بدون عنوان').slice(0, 200);
    try {
      await fb.setDoc(fb.doc(fdb, 'media', id), fields, { merge: true });
    } catch (err) { throw friendlyCloudError(err); }
    const next = Object.assign({}, raw, fields);
    upsertMediaLocal(next);
    notify('media');
    return cloudHydrateMedia(next);
  }

  async function cloudDeleteMedia(id) {
    const raw = mediaRaw.find(m => m.id === id);
    if (!raw) return;
    try {
      const chunks = await fb.getDocs(fb.collection(fdb, 'media', id, 'chunks'));
      let batch = fb.writeBatch(fdb), n = 0;
      for (const d of chunks.docs) {
        batch.delete(d.ref);
        n++;
        if (n >= 400) { await batch.commit(); batch = fb.writeBatch(fdb); n = 0; }
      }
      if (n > 0) await batch.commit();
      await fb.deleteDoc(fb.doc(fdb, 'media', id));
    } catch (err) { throw friendlyCloudError(err); }
    removeMediaLocal(id);
    cacheDelete(id);
    notify('media');
  }

  /* ---------- كاش Blob في IndexedDB (لتسريع إعادة التشغيل وتوفير قراءات Firestore) ---------- */
  let cacheDbP = null;
  function cacheDb() {
    if (!cacheDbP) {
      cacheDbP = new Promise((resolve, reject) => {
        if (!window.indexedDB) return reject(new Error('no indexedDB'));
        const req = indexedDB.open(CACHE_DB, 1);
        req.onupgradeneeded = () => {
          const d = req.result;
          if (!d.objectStoreNames.contains(CACHE_STORE)) d.createObjectStore(CACHE_STORE, { keyPath: 'id' });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return cacheDbP;
  }
  async function cacheGet(id) {
    try {
      const d = await cacheDb();
      return await new Promise((resolve, reject) => {
        const txn = d.transaction(CACHE_STORE, 'readonly');
        const req = txn.objectStore(CACHE_STORE).get(id);
        req.onsuccess = () => resolve(req.result && req.result.blob ? req.result.blob : null);
        req.onerror = () => reject(req.error);
      });
    } catch (e) { return null; }
  }
  async function cachePut(id, blob) {
    try {
      const d = await cacheDb();
      await new Promise((resolve, reject) => {
        const txn = d.transaction(CACHE_STORE, 'readwrite');
        txn.objectStore(CACHE_STORE).put({ id, blob, cachedAt: Date.now() });
        txn.oncomplete = () => resolve();
        txn.onerror = () => reject(txn.error);
        txn.onabort = () => reject(txn.error);
      });
    } catch (e) { /* تجاهل فشل الكاش */ }
  }
  async function cacheDelete(id) {
    try {
      const d = await cacheDb();
      await new Promise(resolve => {
        const txn = d.transaction(CACHE_STORE, 'readwrite');
        txn.objectStore(CACHE_STORE).delete(id);
        txn.oncomplete = () => resolve();
        txn.onerror = () => resolve();
        txn.onabort = () => resolve();
      });
    } catch (e) { /* ignore */ }
  }

  async function cloudLoadMediaBlob(id, onProgress) {
    if (blobMem.has(id)) return blobMem.get(id);
    const cached = await cacheGet(id);
    if (cached) { blobMem.set(id, cached); return cached; }
    const raw = mediaRaw.find(m => m.id === id);
    if (!raw) throw new Error('الملف غير موجود في الأرشيف.');
    let snap;
    try {
      snap = await fb.getDocs(fb.query(fb.collection(fdb, 'media', id, 'chunks'), fb.orderBy('i', 'asc')));
    } catch (err) { throw friendlyCloudError(err); }
    const docs = snap.docs.filter(d => d.data() && typeof d.data().data === 'string');
    if (!docs.length) throw new Error('تعذّر العثور على بيانات هذا الملف.');
    const total = raw.chunkCount || docs.length;
    const parts = [];
    let done = 0;
    for (const d of docs) {
      parts.push(base64ToBytes(d.data().data));
      done++;
      if (onProgress) { try { onProgress(done, total); } catch (e) { /* ignore */ } }
    }
    const blob = new Blob(parts, { type: raw.mime || (raw.type === 'video' ? 'video/mp4' : 'audio/mpeg') });
    blobMem.set(id, blob);
    cachePut(id, blob);
    return blob;
  }

  /* ======================================================================
     الجزء المحلي (localStorage + IndexedDB) — يعمل بدون إنترنت/بدون إعدادات
     ====================================================================== */
  let state = null;
  let audit = null;

  async function ensureEmblems() {
    const E = window.ALM_EMBLEMS;
    if (!E || !state || !Array.isArray(state.accounts)) return;
    const keys = E.keys();
    const used = new Set(state.accounts.map(a => a.emblem).filter(k => k && E.has(k)));
    let changed = false;
    for (let i = 0; i < state.accounts.length; i++) {
      const a = state.accounts[i];
      if (a.emblem && E.has(a.emblem)) continue;
      const [nm, un] = await Promise.all([C.decrypt(a.nameEnc), C.decrypt(a.userEnc)]);
      let key = E.guess(nm, un);
      if (!key || used.has(key)) key = keys.find(k => !used.has(k)) || keys[i % keys.length];
      a.emblem = key;
      used.add(key);
      changed = true;
    }
    if (changed) localSave();
  }

  function localSave() { localStorage.setItem(LS_KEY, JSON.stringify(state)); }

  async function initLocal() {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      try { state = JSON.parse(raw); await ensureEmblems(); return; } catch (e) { /* rebuild */ }
    }

    // ترحيل قاعدة البيانات القديمة (v1) إن وُجدت
    const oldRaw = localStorage.getItem(OLD_KEY);
    if (oldRaw) {
      try {
        const old = JSON.parse(oldRaw);
        if (old && Array.isArray(old.accounts) && old.accounts.length) {
          state = { accounts: [] };
          for (const a of old.accounts) {
            const name = await C.decrypt(a.nameEnc);
            const canManage = !!(a.perms && a.perms.manageAccounts);
            const isBoss = name.includes('راقنر');
            a.perms = normalizePerms({
              upload: !!(a.perms && a.perms.upload),
              deleteMedia: canManage,
              featureMedia: canManage,
              editBios: !!(a.perms && a.perms.editBios),
              manageAccounts: canManage,
              managePerms: canManage,
              deleteAccounts: canManage && isBoss,
              viewAudit: canManage
            });
            state.accounts.push(a);
          }
          await ensureEmblems();
          localSave();
          return;
        }
      } catch (e) { /* fall back to seed */ }
    }

    state = { accounts: [] };
    for (const s of SEED) {
      const salt = C.randomHex(16);
      state.accounts.push({
        id: 'm_' + C.randomHex(6),
        emblem: s.emblem,
        userHash: await C.hashUsername(s.username),
        userEnc: await C.encrypt(s.username),
        passSalt: salt,
        passHash: await C.hashPassword(s.password, salt),
        nameEnc: await C.encrypt(s.name),
        rankEnc: await C.encrypt(s.rank),
        bioEnc: await C.encrypt(s.bio),
        perms: normalizePerms(s.perms),
        createdAt: Date.now()
      });
    }
    localSave();
  }

  async function localGetAccounts() {
    return Promise.all(state.accounts.map(hydrateAccount));
  }
  async function localGetAccount(id) {
    const a = state.accounts.find(x => x.id === id);
    return a ? hydrateAccount(a) : null;
  }
  function localFindByUserHash(hash) {
    return state.accounts.find(a => a.userHash === hash) || null;
  }
  function localFindById(id) {
    return state.accounts.find(a => a.id === id) || null;
  }

  async function localLogin(username, password) {
    const acc = localFindByUserHash(await C.hashUsername(username));
    if (!acc) return null;
    const hash = await C.hashPassword(password, acc.passSalt);
    if (hash !== acc.passHash) return null;
    localStorage.setItem(SESSION_KEY, acc.id);
    return hydrateAccount(acc);
  }
  function localLogout() { localStorage.removeItem(SESSION_KEY); }

  async function localCurrentUser() {
    const id = localStorage.getItem(SESSION_KEY);
    if (!id) return null;
    const acc = localFindById(id);
    return acc ? hydrateAccount(acc) : null;
  }

  async function localCreateAccount({ username, password, name, rank, bio, perms, emblem }) {
    if (!username || !password || !name) throw new Error('الاسم واسم الحساب وكلمة المرور حقول مطلوبة');
    const hashU = await C.hashUsername(username);
    if (localFindByUserHash(hashU)) throw new Error('اسم الحساب مستخدم مسبقاً');
    const salt = C.randomHex(16);
    const E = window.ALM_EMBLEMS;
    const emblemKey = (emblem && E && E.has(emblem)) ? emblem : (E ? E.nextUnused(state.accounts) : 'shield');
    const acc = {
      id: 'm_' + C.randomHex(6),
      emblem: emblemKey,
      userHash: hashU,
      userEnc: await C.encrypt(username.trim()),
      passSalt: salt,
      passHash: await C.hashPassword(password, salt),
      nameEnc: await C.encrypt(name.trim()),
      rankEnc: await C.encrypt((rank || 'عضو المنظومة').trim()),
      bioEnc: await C.encrypt((bio || 'عضوٌ في منظومة المعانيه ALM3ANEH 962.').trim()),
      perms: normalizePerms(perms),
      createdAt: Date.now()
    };
    state.accounts.push(acc);
    localSave();
    return hydrateAccount(acc);
  }

  async function localUpdateBio(id, { name, rank, bio, emblem }) {
    const acc = localFindById(id);
    if (!acc) return null;
    acc.nameEnc = await C.encrypt(name.trim());
    acc.rankEnc = await C.encrypt((rank || '').trim());
    acc.bioEnc = await C.encrypt((bio || '').trim());
    if (emblem && window.ALM_EMBLEMS && window.ALM_EMBLEMS.has(emblem)) acc.emblem = emblem;
    localSave();
    return hydrateAccount(acc);
  }

  async function localSetPerms(id, perms) {
    const acc = localFindById(id);
    if (!acc) return null;
    acc.perms = normalizePerms(perms);
    localSave();
    return hydrateAccount(acc);
  }

  function localDeleteAccount(id) {
    if (!state || state.accounts.length <= 1) return false;
    const i = state.accounts.findIndex(a => a.id === id);
    if (i < 0) return false;
    state.accounts.splice(i, 1);
    localSave();
    return true;
  }

  /* ---------- سجل النشاطات المحلي ---------- */
  async function localLogAudit(actorName, action, detail) {
    try {
      if (!audit) {
        try { audit = JSON.parse(localStorage.getItem(AUDIT_KEY)) || []; } catch (e) { audit = []; }
      }
      audit.push({
        id: 'a_' + C.randomHex(6),
        ts: Date.now(),
        action,
        actorEnc: await C.encrypt(actorName || 'غير معروف'),
        detailEnc: await C.encrypt(detail || '')
      });
      if (audit.length > AUDIT_MAX) audit = audit.slice(-AUDIT_MAX);
      localStorage.setItem(AUDIT_KEY, JSON.stringify(audit));
    } catch (e) { /* لا نُفشل العملية الأساسية بسبب السجل */ }
  }
  async function localGetAudit() {
    if (!audit) {
      try { audit = JSON.parse(localStorage.getItem(AUDIT_KEY)) || []; } catch (e) { audit = []; }
    }
    const list = await Promise.all(audit.map(async r => ({
      id: r.id, ts: r.ts, action: r.action,
      actor: await safeDecrypt(r.actorEnc),
      detail: await safeDecrypt(r.detailEnc)
    })));
    return list.reverse();
  }

  /* ---------- IndexedDB media المحلي ---------- */
  let dbPromise = null;
  function db() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const d = req.result;
          if (!d.objectStoreNames.contains(STORE)) {
            const s = d.createObjectStore(STORE, { keyPath: 'id' });
            s.createIndex('createdAt', 'createdAt');
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  }
  function tx(mode, fn) {
    return db().then(d => new Promise((resolve, reject) => {
      const t = d.transaction(STORE, mode);
      const req = fn(t.objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }));
  }
  const localAddMedia = rec => tx('readwrite', s => s.add(rec));
  const localGetAllMedia = () => tx('readonly', s => s.getAll()).then(r => (r || []).sort((a, b) => b.createdAt - a.createdAt));
  const localGetMedia = id => tx('readonly', s => s.get(id));
  const localDeleteMedia = id => tx('readwrite', s => s.delete(id));
  async function localUpdateMedia(id, patch) {
    const rec = await localGetMedia(id);
    if (!rec) return null;
    const next = { ...rec, ...patch };
    await tx('readwrite', s => s.put(next));
    return next;
  }

  /* ======================================================================
     الواجهة الموحّدة (تختار السحابي أو المحلي تلقائياً)
     ====================================================================== */
  function init() {
    if (readyPromise) return readyPromise;
    readyPromise = (async () => {
      if (mode === 'cloud') {
        try {
          await initCloud();
          return;
        } catch (e) {
          console.error('ALM cloud init failed — falling back to local mode:', e);
          mode = 'local';
        }
      }
      await initLocal();
    })();
    return readyPromise;
  }

  async function hydrateAccount(a) {
    return {
      id: a.id,
      username: await safeDecrypt(a.userEnc),
      name: await safeDecrypt(a.nameEnc),
      rank: await safeDecrypt(a.rankEnc),
      bio: await safeDecrypt(a.bioEnc),
      emblem: (a.emblem && window.ALM_EMBLEMS && window.ALM_EMBLEMS.has(a.emblem)) ? a.emblem : 'shield',
      perms: normalizePerms(a.perms),
      createdAt: a.createdAt
    };
  }

  async function getAccounts() {
    await init();
    if (mode === 'cloud') return Promise.all(accountsRaw.map(hydrateAccountCached));
    return localGetAccounts();
  }
  async function getAccount(id) {
    await init();
    if (mode === 'cloud') {
      const a = accountsRaw.find(x => x.id === id);
      return a ? hydrateAccountCached(a) : null;
    }
    return localGetAccount(id);
  }
  async function findById(id) {
    await init();
    if (mode === 'cloud') return accountsRaw.find(x => x.id === id) || null;
    return localFindById(id);
  }
  async function findByUserHash(hash) {
    await init();
    if (mode === 'cloud') return accountsRaw.find(a => a.userHash === hash) || null;
    return localFindByUserHash(hash);
  }

  async function login(username, password) {
    await init();
    if (mode === 'cloud') return cloudLogin(username, password);
    return localLogin(username, password);
  }
  async function logout() {
    if (mode === 'cloud' && fb) return cloudLogout();
    localLogout();
  }
  async function currentUser() {
    await init();
    if (mode === 'cloud') return cloudCurrentUser();
    return localCurrentUser();
  }

  async function createAccount(data) {
    await init();
    if (mode === 'cloud') return cloudCreateAccount(data);
    return localCreateAccount(data);
  }
  async function updateBio(id, patch) {
    await init();
    if (mode === 'cloud') return cloudUpdateBio(id, patch);
    return localUpdateBio(id, patch);
  }
  async function setPerms(id, perms) {
    await init();
    if (mode === 'cloud') return cloudSetPerms(id, perms);
    return localSetPerms(id, perms);
  }
  async function deleteAccount(id) {
    await init();
    if (mode === 'cloud') return cloudDeleteAccount(id);
    return localDeleteAccount(id);
  }

  async function logAudit(actorName, action, detail) {
    if (mode === 'cloud') return cloudLogAudit(actorName, action, detail);
    return localLogAudit(actorName, action, detail);
  }
  async function getAudit() {
    await init();
    if (mode === 'cloud') return cloudGetAudit();
    return localGetAudit();
  }

  async function addMedia(rec, onProgress) {
    await init();
    if (mode === 'cloud') return cloudAddMedia(rec, onProgress);
    return localAddMedia(rec);
  }
  async function getAllMedia() {
    await init();
    if (mode === 'cloud') return Promise.all(mediaRaw.map(cloudHydrateMedia));
    return localGetAllMedia();
  }
  async function getMedia(id) {
    await init();
    if (mode === 'cloud') return mediaRaw.find(m => m.id === id) || null;
    return localGetMedia(id);
  }
  async function deleteMedia(id) {
    await init();
    if (mode === 'cloud') return cloudDeleteMedia(id);
    return localDeleteMedia(id);
  }
  async function updateMedia(id, patch) {
    await init();
    if (mode === 'cloud') return cloudUpdateMedia(id, patch);
    return localUpdateMedia(id, patch);
  }
  async function loadMediaBlob(id, onProgress) {
    await init();
    if (mode === 'cloud') return cloudLoadMediaBlob(id, onProgress);
    const rec = await localGetMedia(id);
    if (!rec || !rec.blob) throw new Error('الملف غير موجود.');
    return rec.blob;
  }

  function save() {
    if (mode === 'cloud') return;
    if (state) localSave();
  }

  return {
    PERMS, PERM_GROUPS, PERM_KEYS, normalizePerms, hasPerm,
    isCloud: () => mode === 'cloud',
    cloudConfigured,
    onChange,
    maxUploadBytes: () => (mode === 'cloud' ? CLOUD_MAX_BYTES : 100 * 1024 * 1024),
    init, save, getAccounts, getAccount, findById, findByUserHash,
    login, logout, currentUser,
    createAccount, updateBio, setPerms, deleteAccount,
    logAudit, getAudit,
    addMedia, getAllMedia, getMedia, deleteMedia, updateMedia, loadMediaBlob
  };
})();
