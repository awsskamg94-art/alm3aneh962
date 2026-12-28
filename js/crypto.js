/* ==========================================================================
   crypto.js — تشفير الأسماء وتجزئة كلمات المرور
   - كلمات المرور: SHA-256 مع ملح عشوائي لكل حساب (لا تُحفظ كنص صريح أبداً)
   - الأسماء: تشفير AES-GCM بمفتاح مشتق من سر المنظومة (مع بديل XOR عند غياب WebCrypto)
   - بصمة الاسم: SHA-256 للمقارنة عند تسجيل الدخول دون كشف النص المخزّن
   ========================================================================== */
window.ALM_CRYPTO = (() => {
  const SECRET = 'ALM3ANEH-962::ORDER-OF-MAANeh::KEY';
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  /* ---- Pure JS SHA-256 fallback (works even on file:// without crypto.subtle) ---- */
  function sha256Fallback(ascii) {
    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    const bytes = enc.encode(ascii);
    const bitLen = bytes.length * 8;
    const padded = new Uint8Array((Math.ceil((bytes.length + 9) / 64)) * 64);
    padded.set(bytes);
    padded[bytes.length] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(padded.length - 8, Math.floor(bitLen / 0x100000000));
    view.setUint32(padded.length - 4, bitLen >>> 0);
    let h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const w = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < padded.length; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i-15],7) ^ rotr(w[i-15],18) ^ (w[i-15] >>> 3);
        const s1 = rotr(w[i-2],17) ^ rotr(w[i-2],19) ^ (w[i-2] >>> 10);
        w[i] = (w[i-16] + s0 + w[i-7] + s1) >>> 0;
      }
      let [a,b,c,d,e,f,g,hh] = h;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e,6) ^ rotr(e,11) ^ rotr(e,25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a,2) ^ rotr(a,13) ^ rotr(a,22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      h = [ (h[0]+a)>>>0, (h[1]+b)>>>0, (h[2]+c)>>>0, (h[3]+d)>>>0,
            (h[4]+e)>>>0, (h[5]+f)>>>0, (h[6]+g)>>>0, (h[7]+hh)>>>0 ];
    }
    return h.map(x => x.toString(16).padStart(8, '0')).join('');
  }

  async function sha256(str) {
    if (window.crypto && window.crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', enc.encode(str));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return sha256Fallback(str);
  }

  function toB64(bytes) {
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  }
  function fromB64(str) {
    const s = atob(str);
    return Uint8Array.from(s, c => c.charCodeAt(0));
  }
  function randomHex(n = 16) {
    const a = new Uint8Array(n);
    if (window.crypto && window.crypto.getRandomValues) crypto.getRandomValues(a);
    else for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
    return Array.from(a).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  function xorCipher(str, keyBytes) {
    const data = enc.encode(str);
    const out = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i++) out[i] = data[i] ^ keyBytes[i % keyBytes.length];
    return out;
  }

  let keyPromise = null;
  function getKey() {
    if (!keyPromise) keyPromise = sha256(SECRET).then(hex => fromB64(toB64(fromHex(hex))));
    return keyPromise;
  }
  function fromHex(hex) {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return out;
  }

  async function encrypt(text) {
    const keyBytes = await getKey();
    if (window.crypto && window.crypto.subtle) {
      const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
      const iv = new Uint8Array(12);
      if (crypto.getRandomValues) crypto.getRandomValues(iv);
      else for (let i = 0; i < 12; i++) iv[i] = Math.floor(Math.random() * 256);
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(text)));
      const combined = new Uint8Array(iv.length + ct.length);
      combined.set(iv); combined.set(ct, iv.length);
      return 'A1:' + toB64(combined);
    }
    const prefix = randomHex(6);
    return 'X1:' + toB64(xorCipher(prefix + text, keyBytes));
  }

  async function decrypt(payload) {
    if (!payload) return '';
    const keyBytes = await getKey();
    if (payload.startsWith('A1:')) {
      const raw = fromB64(payload.slice(3));
      const iv = raw.slice(0, 12), ct = raw.slice(12);
      const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
      return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct));
    }
    if (payload.startsWith('X1:')) {
      const plain = dec.decode(xorCipher(fromB64(payload.slice(3)), keyBytes));
      return plain.slice(6);
    }
    return payload;
  }

  const norm = s => String(s || '').trim().toLowerCase();

  return {
    sha256,
    norm,
    randomHex,
    hashUsername: async u => sha256('USER::' + norm(u) + '::962'),
    hashPassword: async (pw, salt) => sha256('PASS::' + norm(salt) + '::' + pw + '::962'),
    encrypt,
    decrypt
  };
})();
