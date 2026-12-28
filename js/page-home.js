/* page-home.js — الصفحة الرئيسية */
(async () => {
  const UI = window.ALM_UI;
  const S = window.ALM_STORE;

  await ALM_LAYOUT.render('home');
  const [accounts, media] = await Promise.all([S.getAccounts(), S.getAllMedia()]);

  document.getElementById('statMembers').textContent = accounts.length;
  document.getElementById('statMedia').textContent = media.length;

  /* المحتوى: المميز أولاً ثم الأحدث (بحد أقصى 6) */
  const featured = media.filter(m => m.featured);
  const rest = media.filter(m => !m.featured);
  const list = (featured.length ? [...featured, ...rest] : rest).slice(0, 6);
  const grid = document.getElementById('homeMediaGrid');
  UI.renderMedia(grid, list);
  document.getElementById('homeMediaEmpty').classList.toggle('hidden', list.length > 0);
  if (featured.length) {
    document.getElementById('featuredDesc').textContent = 'المحتوى المميز الذي ثبّته قادة المنظومة، يليه أحدث ما رُفع إلى الأرشيف.';
  }

  /* معاينة الأعضاء */
  document.getElementById('homeMembersGrid').innerHTML =
    accounts.slice(0, 4).map((a, i) => UI.memberCard(a, i)).join('');
})();
