/* page-about.js — صفحة عن المنظومة */
(async () => {
  const S = window.ALM_STORE;
  await ALM_LAYOUT.render('about');
  const [accounts, media] = await Promise.all([S.getAccounts(), S.getAllMedia()]);
  document.getElementById('numMembers').textContent = accounts.length;
  document.getElementById('numVideos').textContent = media.filter(m => m.type === 'video').length;
  document.getElementById('numAudios').textContent = media.filter(m => m.type === 'audio').length;
})();
