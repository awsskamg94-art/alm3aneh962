/* page-member.js — صفحة السيرة الذاتية لعضو */
(async () => {
  const UI = window.ALM_UI;
  const S = window.ALM_STORE;
  const user = await ALM_LAYOUT.render('members');

  const id = UI.qs('id');
  const root = document.getElementById('profileRoot');
  let lastSig = '';

  function drawNotFound() {
    document.title = 'عضو غير موجود | ALM3ANEH 962';
    document.getElementById('crumbName').textContent = 'عضو غير موجود';
    root.innerHTML = `
      <div class="gate">
        <div class="gate-icon">✕</div>
        <h2>لم يُعثر على العضو</h2>
        <p>قد يكون الحساب محذوفاً أو أن الرابط غير صحيح.</p>
        <a class="btn-primary" href="members.html">العودة إلى سجل الأعضاء</a>
      </div>`;
  }

  async function draw() {
    const [accounts, media] = await Promise.all([S.getAccounts(), S.getAllMedia()]);
    const idx = accounts.findIndex(a => a.id === id);
    const member = idx >= 0 ? accounts[idx] : null;
    const myMedia = member ? media.filter(m => m.memberId === member.id) : [];

    // لا نعيد الرسم إذا لم يتغيّر شيء يخص هذا العضو (حتى لا يتوقف تشغيل فيديو قيد المشاهدة)
    const sig = JSON.stringify([
      member ? [member.id, member.name, member.rank, member.bio, member.emblem, member.perms, member.createdAt, idx] : null,
      myMedia.map(m => [m.id, m.title, m.featured, m.memberName])
    ]);
    if (sig === lastSig) return;
    lastSig = sig;

    const oldGrid = document.getElementById('profileMedia');
    if (oldGrid && oldGrid._pool) oldGrid._pool.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) { /* ignore */ } });

    if (!member) { drawNotFound(); return; }

    document.title = member.name + ' | ALM3ANEH 962';
    document.getElementById('crumbName').textContent = member.name;

    const permTags = S.PERM_KEYS.filter(k => member.perms[k]).map(k => `<span class="perm-tag">${UI.esc(S.PERMS[k])}</span>`).join('');
    const canEdit = user && S.hasPerm(user, 'editBios');

    root.innerHTML = `
      <div class="profile-grid">
        <aside class="profile-card">
          <span class="card-corner"></span>
          <div class="profile-avatar">${UI.emblem(member, 58)}</div>
          <h1 class="profile-name">${UI.esc(member.name)}</h1>
          <p class="profile-rank">${UI.esc(member.rank)}</p>
          <div class="profile-meta">
            <div><span>شعار العضو</span><strong>${UI.esc(UI.emblemLabel(member))}</strong></div>
            <div><span>رقم العضوية</span><strong>NO. ${String(idx + 1).padStart(2, '0')} / 962</strong></div>
            <div><span>تاريخ الانضمام</span><strong>${UI.fmtDate(member.createdAt)}</strong></div>
            <div><span>المشاركات</span><strong>${myMedia.length} ملف</strong></div>
          </div>
          <div class="profile-perms">
            <p class="modal-label">الصلاحيات // ACCESS</p>
            <div class="account-row-perms">${permTags || '<span class="perm-tag" style="opacity:.5">عضو فقط</span>'}</div>
          </div>
          ${canEdit ? `<a class="btn-primary btn-sm btn-full" href="dashboard.html?tab=bios&member=${encodeURIComponent(member.id)}">تعديل السيرة</a>` : ''}
          <a class="btn-ghost btn-sm btn-full" href="members.html">← كل الأعضاء</a>
        </aside>

        <div class="profile-main">
          <div class="profile-block">
            <p class="modal-label">السيرة الذاتية // BIOGRAPHY</p>
            <div class="modal-bio">${UI.esc(member.bio)}</div>
          </div>

          <div class="profile-block">
            <div class="profile-block-head">
              <h2>مشاركات العضو <span class="gold">(${myMedia.length})</span></h2>
              <a class="view-all" href="media.html">كل الأرشيف <span>←</span></a>
            </div>
            <div class="media-grid" id="profileMedia"></div>
            ${myMedia.length ? '' : '<div class="empty-state"><div class="empty-icon">◈</div><p>لا توجد ملفات منشورة لهذا العضو بعد.</p></div>'}
          </div>
        </div>
      </div>`;

    if (myMedia.length) UI.renderMedia(document.getElementById('profileMedia'), myMedia);
  }

  await draw();

  /* تحديث لحظي لسيرة العضو ومشاركاته */
  let timer = null;
  S.onChange(() => {
    clearTimeout(timer);
    timer = setTimeout(() => { draw().catch(() => {}); }, 150);
  });
})();
