/* ==========================================================================
   emblems.js — شعارات أعضاء منظومة المعانيه ALM3ANEH 962
   مكتبة شعارات SVG مرسومة يدوياً بلون الواجهة (currentColor) بدل الحروف.
   ========================================================================== */
window.ALM_EMBLEMS = (() => {
  const LIST = [
    {
      key: 'crown',
      label: 'التاج',
      svg: `
        <path d="M13 43 L10 20 L23 31 L32 13 L41 31 L54 20 L51 43 Z" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M25 45 V49 M39 45 V49" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M13 51 H51" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>
        <circle cx="10" cy="16" r="3" fill="currentColor"/>
        <circle cx="32" cy="9" r="3.2" fill="currentColor"/>
        <circle cx="54" cy="16" r="3" fill="currentColor"/>
        <path d="M32 41 L36 36 L32 31 L28 36 Z" fill="currentColor"/>`
    },
    {
      key: 'broken_sword',
      label: 'السيف المكسور',
      svg: `
        <path d="M32 7 L38 20 L38 25 L26 31 L26 20 Z" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M26 35 L38 29 L38 42 L26 42 Z" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M40 24 L45 21 L44 27 Z" fill="currentColor"/>
        <path d="M18 45 H46" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
        <path d="M32 45 V53" stroke="currentColor" stroke-width="3.4"/>
        <circle cx="32" cy="56" r="2.8" fill="currentColor"/>`
    },
    {
      key: 'fortress',
      label: 'الحصن',
      svg: `
        <path d="M16 56 V27 H22 V19 H29 V27 H35 V19 H42 V27 H48 V56 Z" fill="currentColor" fill-opacity=".13" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/>
        <path d="M32 27 V8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M32 8 L45 12 L32 16 Z" fill="currentColor"/>
        <path d="M27 56 V47 A5 5 0 0 1 37 47 V56" fill="currentColor" fill-opacity=".45" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M32 33 V39" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M10 56 H54" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>`
    },
    {
      key: 'serpent',
      label: 'الحيّة',
      svg: `
        <path d="M45 22 C45 11 25 11 25 22 C25 32 45 32 45 42 C45 53 25 53 19 46" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round"/>
        <path d="M19 46 L9 44 L13 52 Z" fill="currentColor"/>
        <path d="M43 13 L55 19 L43 27 Z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M55 19 L60 17 M55 19 L59 23" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`
    },
    {
      key: 'flame',
      label: 'اللهب',
      svg: `
        <path d="M33 6 C35 16 46 21 45 35 C44 48 38 57 32 57 C25 57 19 49 19 38 C19 30 25 27 27 18 C29 24 31 27 34 25 C34 19 33 12 33 6 Z" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/>
        <path d="M32 48 C28 44 28 38 32 32 C36 38 36 44 32 48 Z" fill="currentColor"/>`
    },
    {
      key: 'star',
      label: 'النجمة الثمانية',
      svg: `
        <path d="M32 6 L37.5 22.5 L52 12 L41.5 26.5 L58 32 L41.5 37.5 L52 52 L37.5 41.5 L32 58 L26.5 41.5 L12 52 L22.5 37.5 L6 32 L22.5 26.5 L12 12 L26.5 22.5 Z" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="32" cy="32" r="4" fill="currentColor"/>`
    },
    {
      key: 'eye',
      label: 'العين',
      svg: `
        <path d="M6 32 C17 17 47 17 58 32 C47 47 17 47 6 32 Z" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/>
        <circle cx="32" cy="32" r="8.5" stroke="currentColor" stroke-width="2.3"/>
        <circle cx="32" cy="32" r="3.4" fill="currentColor"/>
        <path d="M32 11 V5 M19 15 L14 10 M45 15 L50 10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`
    },
    {
      key: 'lightning',
      label: 'الصاعقة',
      svg: `
        <path d="M36 6 L15 35 H29 L25 58 L49 27 H35 Z" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/>`
    },
    {
      key: 'crescent',
      label: 'الهلال',
      svg: `
        <path d="M44 9 A24 24 0 1 0 44 55 A19 19 0 1 1 44 9 Z" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/>
        <path d="M46 25 L48.6 30 L53.5 32.5 L48.6 35 L46 40 L43.4 35 L38.5 32.5 L43.4 30 Z" fill="currentColor"/>`
    },
    {
      key: 'shield',
      label: 'الدرع',
      svg: `
        <path d="M32 7 L53 15 V31 C53 43 44 52 32 57 C20 52 11 43 11 31 V15 Z" fill="currentColor" fill-opacity=".13" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M23 31 L32 22 L41 31 M23 40 H41" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`
    }
  ];

  const byKey = Object.fromEntries(LIST.map(e => [e.key, e]));
  const keys = () => LIST.map(e => e.key);
  const has = key => !!byKey[key];
  const get = key => byKey[key] || LIST[0];
  const label = key => get(key).label;

  function svg(key, size = 34, cls = '') {
    const e = get(key);
    return `<svg class="emblem-svg ${cls}" viewBox="0 0 64 64" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${e.svg}</svg>`;
  }

  /* تخمين شعار العضو من اسمه (للبيانات القديمة أو الحسابات بلا شعار) */
  function guess(name, username) {
    const n = String(name || ''), u = String(username || '').toLowerCase();
    if (n.includes('راقنر') || u.includes('ragnar')) return 'crown';
    if (n.includes('كسرة') || u.includes('kasra')) return 'broken_sword';
    if (n.includes('كند') || u === 'kand') return 'fortress';
    if (n.includes('رولو') || u.includes('rolo')) return 'serpent';
    return null;
  }

  function nextUnused(accounts) {
    const used = new Set((accounts || []).map(a => a && a.emblem));
    return keys().find(k => !used.has(k)) || keys()[(accounts || []).length % keys().length];
  }

  return { LIST, keys, has, get, label, svg, guess, nextUnused };
})();
