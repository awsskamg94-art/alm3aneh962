/* page-about.js — صفحة عن المنظومة */
(async () => {
  const S = window.ALM_STORE;
  await ALM_LAYOUT.render('about');

  async function load() {
    const [accounts, media] = await Promise.all([S.getAccounts(), S.getAllMedia()]);
    document.getElementById('numMembers').textContent = accounts.length;
    document.getElementById('numVideos').textContent = media.filter(m => m.type === 'video').length;
    document.getElementById('numAudios').textContent = media.filter(m => m.type === 'audio').length;
  }

  await load();

  /* إحصاءات لحظية */
  let timer = null;
  S.onChange(() => {
    clearTimeout(timer);
    timer = setTimeout(() => { load().catch(() => {}); }, 180);
  });
})();
