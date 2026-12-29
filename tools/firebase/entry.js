/* ==========================================================================
   ALM_FB — جسر مبسّط فوق Firebase JS SDK (compat: app + auth + firestore)
   يُلحق في نهاية js/firebase.bundle.js بعد ملفات Firebase الرسمية الثلاثة.
   يوفّر لـ store.js سطحاً برمجياً صغيراً بأسلوب Firebase v9 Modular
   (collection / doc / getDoc / setDoc / onSnapshot / query ...) فوق SDK التوافقي.
   ========================================================================== */
(function () {
  var firebase = window.firebase;
  if (!firebase) return;

  function segs(args, from) {
    var out = [];
    for (var i = from; i < args.length; i++) {
      if (args[i] !== undefined && args[i] !== null && args[i] !== '') out.push(args[i]);
    }
    return out.join('/');
  }

  function collection(db) { return db.collection(segs(arguments, 1)); }
  function doc(db) { return db.doc(segs(arguments, 1)); }

  function wrapDoc(d) {
    return {
      id: d.id,
      ref: d.ref,
      exists: function () { return !!d.exists; },
      data: function () { return d.data(); }
    };
  }
  function getDoc(ref) { return ref.get().then(wrapDoc); }
  function getDocs(ref) { return ref.get(); }
  function setDoc(ref, data, opts) { return opts ? ref.set(data, opts) : ref.set(data); }
  function addDoc(ref, data) { return ref.add(data); }
  function deleteDoc(ref) { return ref.delete(); }
  function onSnapshot(target, next, err) { return target.onSnapshot(next, err || function () {}); }

  function orderBy(field, dir) { return { __c: 'orderBy', a: field, b: dir || 'asc' }; }
  function limit(n) { return { __c: 'limit', a: n }; }
  function query(ref) {
    var q = ref;
    for (var i = 1; i < arguments.length; i++) {
      var c = arguments[i];
      if (!c || !c.__c) continue;
      if (c.__c === 'orderBy') q = q.orderBy(c.a, c.b);
      else if (c.__c === 'limit') q = q.limit(c.a);
    }
    return q;
  }

  function writeBatch(db) {
    var b = db.batch();
    return {
      'delete': function (ref) { b['delete'](ref); return this; },
      set: function (ref, data, opts) { b.set(ref, data, opts || {}); return this; },
      update: function (ref, data) { b.update(ref, data); return this; },
      commit: function () { return b.commit(); }
    };
  }

  function initializeApp(cfg) { return firebase.initializeApp(cfg); }
  function getAuth() { return firebase.auth(); }
  function onAuthStateChanged(auth, next, err) { return auth.onAuthStateChanged(next, err); }
  function signInWithEmailAndPassword(auth, email, password) { return auth.signInWithEmailAndPassword(email, password); }
  function signOut(auth) { return auth.signOut(); }
  function setPersistence(auth) { return auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL); }

  // تخزين مؤقت دائم متعدد التبويبات (IndexedDB) — يجب تفعيله قبل أول عملية Firestore
  function initializeFirestore() {
    var db = firebase.firestore();
    try {
      db.__persistP = db.enablePersistence({ synchronizeTabs: true }).catch(function () {});
    } catch (e) { db.__persistP = Promise.resolve(); }
    return db;
  }
  function readyDb(db) { return db && db.__persistP ? db.__persistP : Promise.resolve(); }
  function getFirestore() { return firebase.firestore(); }

  window.ALM_FB = {
    initializeApp: initializeApp,
    getAuth: getAuth, onAuthStateChanged: onAuthStateChanged,
    signInWithEmailAndPassword: signInWithEmailAndPassword, signOut: signOut,
    setPersistence: setPersistence, browserLocalPersistence: {},
    getFirestore: getFirestore, initializeFirestore: initializeFirestore, readyDb: readyDb,
    persistentLocalCache: function () { return {}; }, persistentMultipleTabManager: function () { return {}; },
    collection: collection, doc: doc, getDoc: getDoc, getDocs: getDocs,
    setDoc: setDoc, addDoc: addDoc, deleteDoc: deleteDoc, onSnapshot: onSnapshot,
    query: query, orderBy: orderBy, limit: limit, writeBatch: writeBatch
  };
})();
