/* page-home.js — الصفحة الرئيسية */
(async () => {
  const UI = window.ALM_UI;
  const S = window.ALM_STORE;

  await ALM_LAYOUT.render('home');

  async function load() {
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
    document.getElementById('featuredDesc').textContent = featured.length
      ? 'المحتوى المميز الذي ثبّته قادة المنظومة، يليه أحدث ما رُفع إلى الأرشيف.'
      : 'أبرز ما نشره أعضاء المنظومة من مقاطع مرئية وملفات صوتية.';

    /* معاينة الأعضاء */
    document.getElementById('homeMembersGrid').innerHTML =
      accounts.slice(0, 4).map((a, i) => UI.memberCard(a, i)).join('');
  }

  await load();

  /* تحديث لحظي عند أي تغيير من أي عضو (في الوضع السحابي) */
  let timer = null;
  S.onChange(() => {
    clearTimeout(timer);
    timer = setTimeout(() => { load().catch(() => {}); }, 160);
  });
})();
