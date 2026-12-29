/* page-members.js — صفحة سجل الأعضاء */
(async () => {
  const UI = window.ALM_UI;
  const S = window.ALM_STORE;

  await ALM_LAYOUT.render('members');
  const grid = document.getElementById('membersGrid');
  const empty = document.getElementById('membersEmpty');
  const counter = document.getElementById('membersCount');
  const search = document.getElementById('memberSearch');
  let accounts = [];

  function draw(query) {
    const q = (query || '').trim().toLowerCase();
    const list = q
      ? accounts.filter(a => (a.name + ' ' + a.rank + ' ' + a.bio).toLowerCase().includes(q))
      : accounts;
    grid.innerHTML = list.map(a => UI.memberCard(a, accounts.indexOf(a))).join('');
    empty.classList.toggle('hidden', list.length > 0);
    counter.textContent = q
      ? `${list.length} من ${accounts.length} أعضاء`
      : `${accounts.length} أعضاء في السجل`;
  }

  async function load() {
    accounts = await S.getAccounts();
    draw(search.value);
  }

  await load();
  search.addEventListener('input', e => draw(e.target.value));

  /* تحديث لحظي عند إضافة/حذف/تعديل أي حساب */
  let timer = null;
  S.onChange(kind => {
    if (kind !== 'accounts' && kind !== 'all' && kind !== 'auth') return;
    clearTimeout(timer);
    timer = setTimeout(() => { load().catch(() => {}); }, 140);
  });
})();
