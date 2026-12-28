/* ==========================================================================
   store.js — قاعدة بيانات منظومة المعانيه ALM3ANEH 962
   - الحسابات والسير: localStorage بصيغة مشفّرة (الأسماء مشفّرة AES-GCM، كلمات المرور SHA-256 + ملح)
   - الفيديو والصوت: IndexedDB لحفظ الملفات الثنائية محلياً
   - سجل النشاطات: مشفّر أيضاً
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

  let state = null;
  let audit = null;

  /* ---------- ضمان أن لكل حساب شعاراً خاصاً به ---------- */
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
    if (changed) save();
  }

  /* ---------- التهيئة والترحيل ---------- */
  async function init() {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      try { state = JSON.parse(raw); await ensureEmblems(); return state; } catch (e) { /* rebuild */ }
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
          save();
          return state;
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
    save();
    return state;
  }

  function save() { localStorage.setItem(LS_KEY, JSON.stringify(state)); }

  async function hydrateAccount(a) {
    return {
      id: a.id,
      username: await C.decrypt(a.userEnc),
      name: await C.decrypt(a.nameEnc),
      rank: await C.decrypt(a.rankEnc),
      bio: await C.decrypt(a.bioEnc),
      emblem: (a.emblem && window.ALM_EMBLEMS && window.ALM_EMBLEMS.has(a.emblem)) ? a.emblem : 'shield',
      perms: normalizePerms(a.perms),
      createdAt: a.createdAt
    };
  }
  async function getAccounts() {
    if (!state) await init();
    return Promise.all(state.accounts.map(hydrateAccount));
  }
  async function getAccount(id) {
    if (!state) await init();
    const a = state.accounts.find(x => x.id === id);
    return a ? hydrateAccount(a) : null;
  }
  async function findByUserHash(hash) {
    if (!state) await init();
    return state.accounts.find(a => a.userHash === hash) || null;
  }
  async function findById(id) {
    if (!state) await init();
    return state.accounts.find(a => a.id === id) || null;
  }

  /* ---------- الجلسة ---------- */
  async function login(username, password) {
    const acc = await findByUserHash(await C.hashUsername(username));
    if (!acc) return null;
    const hash = await C.hashPassword(password, acc.passSalt);
    if (hash !== acc.passHash) return null;
    // الجلسة تُحفظ في localStorage لتعمل التنقلات بين الصفحات حتى عند الفتح المباشر file://
    localStorage.setItem(SESSION_KEY, acc.id);
    return hydrateAccount(acc);
  }
  function logout() { localStorage.removeItem(SESSION_KEY); }
  async function currentUser() {
    const id = localStorage.getItem(SESSION_KEY);
    if (!id) return null;
    const acc = await findById(id);
    return acc ? hydrateAccount(acc) : null;
  }

  /* ---------- إدارة الحسابات ---------- */
  async function createAccount({ username, password, name, rank, bio, perms, emblem }) {
    if (!username || !password || !name) throw new Error('الاسم واسم الحساب وكلمة المرور حقول مطلوبة');
    const hashU = await C.hashUsername(username);
    if (await findByUserHash(hashU)) throw new Error('اسم الحساب مستخدم مسبقاً');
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
    save();
    return hydrateAccount(acc);
  }

  async function updateBio(id, { name, rank, bio, emblem }) {
    const acc = await findById(id);
    if (!acc) return null;
    acc.nameEnc = await C.encrypt(name.trim());
    acc.rankEnc = await C.encrypt((rank || '').trim());
    acc.bioEnc = await C.encrypt((bio || '').trim());
    if (emblem && window.ALM_EMBLEMS && window.ALM_EMBLEMS.has(emblem)) acc.emblem = emblem;
    save();
    return hydrateAccount(acc);
  }

  async function setPerms(id, perms) {
    const acc = await findById(id);
    if (!acc) return null;
    acc.perms = normalizePerms(perms);
    save();
    return hydrateAccount(acc);
  }

  function deleteAccount(id) {
    if (!state || state.accounts.length <= 1) return false;
    const i = state.accounts.findIndex(a => a.id === id);
    if (i < 0) return false;
    state.accounts.splice(i, 1);
    save();
    return true;
  }

  /* ---------- سجل النشاطات (مشفّر) ---------- */
  async function logAudit(actorName, action, detail) {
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
  async function getAudit() {
    if (!audit) {
      try { audit = JSON.parse(localStorage.getItem(AUDIT_KEY)) || []; } catch (e) { audit = []; }
    }
    const list = await Promise.all(audit.map(async r => ({
      id: r.id, ts: r.ts, action: r.action,
      actor: await C.decrypt(r.actorEnc),
      detail: await C.decrypt(r.detailEnc)
    })));
    return list.reverse();
  }

  /* ---------- IndexedDB media ---------- */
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
  const addMedia = rec => tx('readwrite', s => s.add(rec));
  const getAllMedia = () => tx('readonly', s => s.getAll()).then(r => (r || []).sort((a, b) => b.createdAt - a.createdAt));
  const getMedia = id => tx('readonly', s => s.get(id));
  const deleteMedia = id => tx('readwrite', s => s.delete(id));
  async function updateMedia(id, patch) {
    const rec = await getMedia(id);
    if (!rec) return null;
    const next = { ...rec, ...patch };
    await tx('readwrite', s => s.put(next));
    return next;
  }

  return {
    PERMS, PERM_GROUPS, PERM_KEYS, normalizePerms, hasPerm,
    init, save, getAccounts, getAccount, findById,
    login, logout, currentUser,
    createAccount, updateBio, setPerms, deleteAccount,
    logAudit, getAudit,
    addMedia, getAllMedia, getMedia, deleteMedia, updateMedia
  };
})();
