/* page-members.js — صفحة سجل الأعضاء */
(async () => {
  const UI = window.ALM_UI;
  const S = window.ALM_STORE;

  await ALM_LAYOUT.render('members');
  const accounts = await S.getAccounts();
  const grid = document.getElementById('membersGrid');
  const empty = document.getElementById('membersEmpty');
  const counter = document.getElementById('membersCount');

  function draw(query) {
    const q = (query || '').trim().toLowerCase();
    const list = q
      ? accounts.filter(a => (a.name + ' ' + a.rank + ' ' + a.bio).toLowerCase().includes(q))
      : accounts;
    grid.innerHTML = list.map((a, i) => UI.memberCard(a, accounts.indexOf(a))).join('');
    empty.classList.toggle('hidden', list.length > 0);
    counter.textContent = q
      ? `${list.length} من ${accounts.length} أعضاء`
      : `${accounts.length} أعضاء في السجل`;
  }

  draw('');
  document.getElementById('memberSearch').addEventListener('input', e => draw(e.target.value));
})();
