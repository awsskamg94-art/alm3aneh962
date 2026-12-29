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
  const showError = (el, msg) => { if (!el) return; clearTimeout(el._okTimer); el.textContent = msg; el.classList.remove('hidden'); };
  const clearMsg = el => { if (!el) return; clearTimeout(el._okTimer); el.textContent = ''; el.classList.add('hidden'); };
  const showOk = (el, msg) => {
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._okTimer);
    el._okTimer = setTimeout(() => el.classList.add('hidden'), 4000);
  };

  /* ---------- بطاقة محتوى (فيديو / صوت) ---------- */
  function audioArtHtml(url) {
    return `<div class="media-audio-art">
              <div class="media-audio-wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
              <span class="media-audio-label">AUDIO FILE</span>
              <audio class="media-audio-player" src="${url}" controls preload="metadata"></audio>
            </div>`;
  }

  function mediaCard(m, opts, pool) {
    opts = opts || {};
    const isVideo = m.type === 'video';
    const local = !!m.blob;
    let url = '';
    if (local) { url = URL.createObjectURL(m.blob); pool.push(url); }
    const size = m.size || (m.blob ? m.blob.size : 0);
    const memberHtml = opts.linkMember === false
      ? `<span>${esc(m.memberName)}</span>`
      : `<a class="media-member" href="member.html?id=${encodeURIComponent(m.memberId)}">${esc(m.memberName)}</a>`;
    const previewInner = local
      ? (isVideo ? `<video src="${url}" controls preload="metadata" playsinline></video>` : audioArtHtml(url))
      : `<div class="media-loader" data-load-media="${esc(m.id)}" data-media-type="${isVideo ? 'video' : 'audio'}" role="button" tabindex="0" aria-label="تشغيل ${esc(m.title)}">
           <span class="media-loader-ring"><span class="media-loader-icon">${isVideo ? '▶' : '♫'}</span></span>
           <span class="media-loader-text">اضغط للتشغيل</span>
           <span class="media-loader-size">${fmtSize(size)}</span>
         </div>`;
    return `
      <article class="media-card ${m.featured ? 'featured' : ''}" data-media-id="${esc(m.id)}">
        <div class="media-preview ${local ? '' : 'media-preview-cloud'}">
          ${previewInner}
          <span class="media-type-tag">${isVideo ? 'VIDEO' : 'AUDIO'}</span>
          ${m.featured ? '<span class="featured-badge">★ مميز</span>' : ''}
        </div>
        <div class="media-info">
          <p class="media-title">${esc(m.title)}</p>
          <div class="media-meta">
            ${memberHtml}
            <span>${fmtSize(size)} · ${fmtDate(m.createdAt)}</span>
          </div>
          ${opts.actions ? `<div class="media-actions">${opts.actions(m)}</div>` : ''}
        </div>
      </article>`;
  }

  function pauseOthers(root, el) {
    root.querySelectorAll('audio, video').forEach(other => { if (other !== el) other.pause(); });
  }

  /* استئناف موضع التشغيل بعد إعادة رسم القائمة (حتى لا تتوقف الفيديوهات عند وصول تحديث لحظي) */
  function seekWhenReady(el, time) {
    const seek = () => {
      if (!(time > 0.2)) return;
      try { el.currentTime = Math.min(time, Math.max(0, (isFinite(el.duration) ? el.duration : time) - 0.2)); } catch (e) { /* ignore */ }
    };
    if (el.readyState >= 1) seek(); else el.addEventListener('loadedmetadata', seek, { once: true });
  }
  function capturePlayback(container) {
    const out = [];
    container.querySelectorAll('.media-card[data-media-id]').forEach(card => {
      const el = card.querySelector('video, audio');
      if (!el) return;
      out.push({ id: card.dataset.mediaId, time: el.currentTime || 0, play: !el.paused && !el.ended });
    });
    return out;
  }
  function restorePlayback(container, saved) {
    if (!saved || !saved.length) return;
    saved.forEach(s => {
      const cards = container.querySelectorAll('.media-card[data-media-id]');
      let card = null;
      for (const c of cards) { if (c.dataset.mediaId === s.id) { card = c; break; } }
      if (!card) return;
      const loader = card.querySelector('.media-loader');
      if (loader) { loadCloudMedia(container, loader, { time: s.time, play: s.play }); return; }
      const el = card.querySelector('video, audio');
      if (!el) return;
      seekWhenReady(el, s.time);
      if (s.play) { const p = el.play(); if (p && p.catch) p.catch(() => {}); }
    });
  }

  /* تحميل ملف من الأرشيف السحابي عند الطلب (نقرة المستخدم) ثم تشغيله */
  async function loadCloudMedia(root, box, resume) {
    if (box.dataset.loading === '1') return;
    const id = box.dataset.loadMedia;
    const type = box.dataset.mediaType === 'audio' ? 'audio' : 'video';
    const text = box.querySelector('.media-loader-text');
    const shouldPlay = resume ? !!resume.play : true;
    box.dataset.loading = '1';
    box.classList.add('is-loading');
    if (text) text.textContent = 'جارٍ التحميل…';
    try {
      const blob = await window.ALM_STORE.loadMediaBlob(id, (done, total) => {
        if (text) text.textContent = `جارٍ التحميل… ${Math.round((done / Math.max(1, total)) * 100)}%`;
      });
      if (!box.isConnected) return; // أُعيد رسم القائمة أثناء التحميل
      const url = URL.createObjectURL(blob);
      if (!Array.isArray(root._pool)) root._pool = [];
      root._pool.push(url);
      if (type === 'audio') {
        const holder = document.createElement('div');
        holder.innerHTML = audioArtHtml(url);
        const art = holder.firstElementChild;
        box.replaceWith(art);
        const audio = art.querySelector('audio');
        if (audio) {
          audio.addEventListener('play', () => pauseOthers(root, audio));
          if (resume) seekWhenReady(audio, resume.time);
          if (shouldPlay) audio.play().catch(() => {});
        }
      } else {
        const video = document.createElement('video');
        video.src = url;
        video.controls = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.autoplay = shouldPlay;
        video.addEventListener('play', () => pauseOthers(root, video));
        box.replaceWith(video);
        if (resume) seekWhenReady(video, resume.time);
        if (shouldPlay) video.play().catch(() => {});
      }
    } catch (err) {
      box.dataset.loading = '';
      box.classList.remove('is-loading');
      if (text) text.textContent = 'تعذّر التشغيل — اضغط لإعادة المحاولة';
      toast(err && err.message ? err.message : 'تعذّر تحميل الملف');
    }
  }

  function bindMedia(root) {
    if (!root) return;
    root.querySelectorAll('audio, video').forEach(el => {
      el.addEventListener('play', () => pauseOthers(root, el));
    });
    root.querySelectorAll('[data-load-media]').forEach(box => {
      const run = () => loadCloudMedia(root, box);
      box.addEventListener('click', run);
      box.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); }
      });
    });
  }

  /* يرسم قائمة ملفات داخل حاوية مع إدارة روابط الـ blob.
     - لا يعيد الرسم إذا لم تتغيّر البيانات (حتى لا يتوقف فيديو قيد التشغيل عند تحديث لا يخصه).
     - إذا أعاد الرسم، يستأنف الملفات التي كانت مفتوحة/قيد التشغيل من نفس اللحظة. */
  function renderMedia(container, list, opts) {
    if (!container) return;
    list = list || [];
    const sig = JSON.stringify(list.map(m => [m.id, m.title, m.type, m.featured ? 1 : 0, m.memberName || '', m.size || 0, m.createdAt || 0, m.memberId || '', m.blob ? 1 : 0]))
      + '|' + (opts && opts.actions ? 'A' : '-')
      + '|' + (opts && opts.linkMember === false ? '0' : '1')
      + '|' + (opts && opts.sig ? String(opts.sig) : '');
    if (container._mediaSig === sig) return;
    container._mediaSig = sig;
    const saved = capturePlayback(container);
    if (container._pool) container._pool.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) { /* ignore */ } });
    const pool = [];
    container.innerHTML = list.map(m => mediaCard(m, opts, pool)).join('');
    container._pool = pool;
    bindMedia(container);
    restorePlayback(container, saved);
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
