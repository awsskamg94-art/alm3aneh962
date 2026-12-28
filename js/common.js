/* ==========================================================================
   common.js — أدوات واجهة مشتركة لكل صفحات المنظومة
   ========================================================================== */
window.ALM_UI = (() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtSize = b => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
  const fmtDate = t => new Date(t).toLocaleDateString('ar-JO', { year: 'numeric', month: 'short', day: 'numeric' });
  const fmtDateTime = t => new Date(t).toLocaleString('ar-JO', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const typeLabel = type => (type === 'video' ? 'فيديو' : 'صوت');
  const initials = name => {
    const parts = String(name || 'A').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'A';
    return (parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0].slice(0, 2)).toUpperCase();
  };
  const qs = key => new URLSearchParams(location.search).get(key) || '';
  const safeNext = (next, fallback = 'dashboard.html') => {
    const allowed = ['index.html', 'about.html', 'members.html', 'media.html', 'dashboard.html'];
    return allowed.includes(next) ? next : fallback;
  };

  let toastTimer = null;
  function toast(msg) {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }
  const showError = (el, msg) => { if (!el) return; el.textContent = msg; el.classList.remove('hidden'); };
  const clearMsg = el => { if (!el) return; el.textContent = ''; el.classList.add('hidden'); };
  const showOk = (el, msg) => { if (!el) return; el.textContent = msg; el.classList.remove('hidden'); setTimeout(() => el.classList.add('hidden'), 4000); };

  /* ---------- بطاقة محتوى (فيديو / صوت) ---------- */
  function mediaCard(m, opts, pool) {
    opts = opts || {};
    const url = URL.createObjectURL(m.blob);
    pool.push(url);
    const isVideo = m.type === 'video';
    const memberHtml = opts.linkMember === false
      ? `<span>${esc(m.memberName)}</span>`
      : `<a class="media-member" href="member.html?id=${encodeURIComponent(m.memberId)}">${esc(m.memberName)}</a>`;
    return `
      <article class="media-card ${m.featured ? 'featured' : ''}" data-media-id="${esc(m.id)}">
        <div class="media-preview">
          ${isVideo
            ? `<video src="${url}" controls preload="metadata" playsinline></video>`
            : `<div class="media-audio-art">
                 <div class="media-audio-wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
                 <span class="media-audio-label">AUDIO FILE</span>
                 <audio class="media-audio-player" src="${url}" controls preload="metadata"></audio>
               </div>`}
          <span class="media-type-tag">${isVideo ? 'VIDEO' : 'AUDIO'}</span>
          ${m.featured ? '<span class="featured-badge">★ مميز</span>' : ''}
        </div>
        <div class="media-info">
          <p class="media-title">${esc(m.title)}</p>
          <div class="media-meta">
            ${memberHtml}
            <span>${fmtSize(m.size || m.blob.size)} · ${fmtDate(m.createdAt)}</span>
          </div>
          ${opts.actions ? `<div class="media-actions">${opts.actions(m)}</div>` : ''}
        </div>
      </article>`;
  }

  function bindMedia(root) {
    root.querySelectorAll('audio, video').forEach(el => {
      el.addEventListener('play', () => {
        root.querySelectorAll('audio, video').forEach(other => { if (other !== el) other.pause(); });
      });
    });
  }

  /* يرسم قائمة ملفات داخل حاوية مع إدارة روابط الـ blob */
  function renderMedia(container, list, opts) {
    if (!container) return;
    if (container._pool) container._pool.forEach(u => URL.revokeObjectURL(u));
    const pool = [];
    container.innerHTML = list.map(m => mediaCard(m, opts, pool)).join('');
    container._pool = pool;
    bindMedia(container);
  }

  /* ---------- شعار العضو ---------- */
  const emblem = (a, size = 38) => window.ALM_EMBLEMS.svg(a && a.emblem, size);
  const emblemLabel = a => window.ALM_EMBLEMS.label(a && a.emblem);

  /* ---------- بطاقة عضو ---------- */
  function memberCard(a, index, opts) {
    opts = opts || {};
    const tag = opts.noLink ? 'article' : 'a';
    const href = opts.noLink ? '' : ` href="member.html?id=${encodeURIComponent(a.id)}"`;
    return `
      <${tag} class="member-card"${href} data-member="${esc(a.id)}">
        <div class="member-card-top">
          <div class="member-avatar">${emblem(a, 38)}</div>
          <div class="member-id">NO. ${String((index || 0) + 1).padStart(2, '0')} / 962</div>
        </div>
        <h3 class="member-name">${esc(a.name)}</h3>
        <p class="member-rank">${esc(a.rank)}</p>
        <p class="member-bio-preview">${esc(a.bio)}</p>
        <div class="member-card-bottom">
          <span class="member-badge">${opts.badge || 'MEMBER'}</span>
          <span>عرض السيرة <span class="arrow">←</span></span>
        </div>
      </${tag}>`;
  }

  /* ---------- تسميات سجل النشاطات ---------- */
  const AUDIT_LABELS = {
    login: 'تسجيل دخول',
    login_failed: 'محاولة دخول فاشلة',
    logout: 'تسجيل خروج',
    upload: 'رفع ملف',
    delete_media: 'حذف ملف',
    feature_media: 'تغيير التمييز',
    edit_bio: 'تعديل سيرة',
    create_account: 'إنشاء حساب',
    set_perms: 'تعديل صلاحيات',
    delete_account: 'حذف حساب'
  };
  const AUDIT_TONES = {
    login_failed: 'bad', delete_media: 'bad', delete_account: 'bad',
    create_account: 'good', set_perms: 'good', edit_bio: 'good'
  };

  return {
    esc, fmtSize, fmtDate, fmtDateTime, typeLabel, initials, qs, safeNext,
    toast, showError, clearMsg, showOk, mediaCard, bindMedia, renderMedia, memberCard,
    emblem, emblemLabel, AUDIT_LABELS, AUDIT_TONES
  };
})();
