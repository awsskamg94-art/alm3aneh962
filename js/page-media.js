/* page-media.js — صفحة الأرشيف */
(async () => {
  const UI = window.ALM_UI;
  const S = window.ALM_STORE;

  const user = await ALM_LAYOUT.render('media');
  const grid = document.getElementById('mediaGrid');
  const empty = document.getElementById('mediaEmpty');
  const emptyText = document.getElementById('mediaEmptyText');
  const counter = document.getElementById('mediaCount');

  if (user && S.hasPerm(user, 'upload')) {
    document.getElementById('mediaUploadCta').classList.remove('hidden');
  }

  let media = [];
  let filter = 'all';
  let query = '';

  function apply() {
    let list = media;
    if (filter === 'video') list = list.filter(m => m.type === 'video');
    else if (filter === 'audio') list = list.filter(m => m.type === 'audio');
    else if (filter === 'featured') list = list.filter(m => m.featured);

    const q = query.trim().toLowerCase();
    if (q) list = list.filter(m => (m.title + ' ' + m.memberName).toLowerCase().includes(q));

    // المميز أولاً
    list = [...list.filter(m => m.featured), ...list.filter(m => !m.featured)];

    UI.renderMedia(grid, list);
    empty.classList.toggle('hidden', list.length > 0);
    counter.textContent = list.length ? `${list.length} من ${media.length} ملف` : '';
    if (!list.length) {
      emptyText.textContent = media.length
        ? 'لا يوجد محتوى يطابق البحث أو التصنيف المحدد.'
        : 'لا يوجد محتوى في الأرشيف بعد. سجّل الدخول وارفع أول فيديو أو ملف صوتي.';
    }
  }

  async function load() {
    media = await S.getAllMedia();
    apply();
  }

  document.getElementById('mediaFilters').querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('mediaFilters').querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      filter = btn.dataset.filter;
      apply();
    });
  });
  document.getElementById('mediaSearch').addEventListener('input', e => { query = e.target.value; apply(); });

  await load();

  /* تحديث لحظي: أي فيديو/صوت جديد أو تعديل يظهر فوراً لكل الزوار */
  let timer = null;
  S.onChange(kind => {
    if (kind !== 'media' && kind !== 'accounts' && kind !== 'all' && kind !== 'auth') return;
    clearTimeout(timer);
    timer = setTimeout(() => { load().catch(() => {}); }, 150);
  });
})();
