/* page-dashboard.js — لوحة تحكم المنظومة (صفحة مستقلة) */
(async () => {
  const UI = window.ALM_UI;
  const S = window.ALM_STORE;
  const E = window.ALM_EMBLEMS;
  const esc = UI.esc;

  let user = await ALM_LAYOUT.render('dashboard');
  const root = document.getElementById('dashRoot');

  /* ---------- بوابة الدخول ---------- */
  if (!user) {
    root.innerHTML = `
      <div class="gate">
        <div class="gate-icon">⚿</div>
        <h2>هذه الصفحة مخصّصة لأعضاء المنظومة</h2>
        <p>سجّل الدخول بحسابك للوصول إلى لوحة التحكم والصلاحيات الممنوحة لك.</p>
        <div class="gate-actions">
          <a class="btn-primary" href="login.html?next=dashboard.html">تسجيل الدخول</a>
          <a class="btn-ghost" href="index.html">العودة إلى الرئيسية</a>
        </div>
      </div>`;
    return;
  }

  const TABS = [
    { id: 'upload',   label: 'رفع الملفات',           allowed: p => p.upload },
    { id: 'archive',  label: 'إدارة الأرشيف',          allowed: p => p.deleteMedia || p.featureMedia },
    { id: 'bios',     label: 'تعديل السير',            allowed: p => p.editBios },
    { id: 'accounts', label: 'الحسابات والصلاحيات',   allowed: p => p.manageAccounts || p.managePerms || p.deleteAccounts },
    { id: 'audit',    label: 'سجل النشاطات',          allowed: p => p.viewAudit },
    { id: 'writer',   label: 'الكاتبة العشوائية',     allowed: p => true }
  ];
  const allowedTabs = TABS.filter(t => t.allowed(user.perms));

  if (!allowedTabs.length) {
    root.innerHTML = `
      <div class="gate">
        <div class="gate-icon">✕</div>
        <h2>لا توجد صلاحيات متاحة لحسابك</h2>
        <p>تواصل مع زعيم المنظومة أو نائبه لمنحك الصلاحيات المناسبة.</p>
        <div class="gate-actions">
          <a class="btn-primary" href="index.html">العودة إلى الرئيسية</a>
        </div>
      </div>`;
    return;
  }

  let accounts = [];
  let media = [];
  let activeTab = safeTab(UI.qs('tab'));

  function safeTab(tab) {
    return allowedTabs.some(t => t.id === tab) ? tab : allowedTabs[0].id;
  }

  /* ---------- بناء الهيكل ---------- */
  const tabsHtml = allowedTabs.map(t => `<button class="dash-tab" data-tab="${t.id}">${t.label}</button>`).join('');
  const canCreate = !!user.perms.manageAccounts;

  root.innerHTML = `
    <div class="dashboard dash-inpage" id="dashboard">
      <div class="dash-user-bar" id="dashUserBar"></div>
      <div class="dash-body">
        <aside class="dash-tabs" id="dashTabs">${tabsHtml}</aside>
        <div class="dash-content">

          <!-- UPLOAD -->
          <div class="dash-pane" data-pane="upload">
            <h3 class="pane-title">رفع فيديو أو ملف صوتي</h3>
            <p class="pane-desc">الملفات تُحفظ داخل متصفحك (IndexedDB) وتظهر مباشرة في أرشيف المنظومة.</p>
            <form id="uploadForm" class="upload-form">
              <label class="upload-drop" id="uploadDrop">
                <input type="file" id="mediaFile" accept="video/*,audio/*" required />
                <div class="upload-drop-inner">
                  <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.3">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
                  </svg>
                  <p class="upload-drop-title">اسحب الملف هنا أو اضغط للاختيار</p>
                  <p class="upload-drop-hint" id="uploadFileName">فيديو (MP4, WebM) أو صوت (MP3, WAV, OGG) — حتى 100 ميجابايت</p>
                </div>
              </label>
              <div class="field">
                <span class="field-label">عنوان الملف</span>
                <input type="text" id="mediaTitle" placeholder="اكتب عنواناً للملف (اختياري)" />
              </div>
              <button type="submit" class="btn-primary btn-full">نشر في الأرشيف</button>
              <p class="form-error hidden" id="uploadError"></p>
              <p class="form-ok hidden" id="uploadOk"></p>
            </form>
            <h4 class="pane-subtitle">ملفاتي المنشورة</h4>
            <div class="dash-list" id="myUploadsList"></div>
          </div>

          <!-- ARCHIVE ADMIN -->
          <div class="dash-pane" data-pane="archive">
            <h3 class="pane-title">إدارة الأرشيف</h3>
            <p class="pane-desc">تحكّم بكل ما نُشر في أرشيف المنظومة: تثبيت المحتوى المميز أو حذف الملفات.</p>
            <div class="toolbar toolbar-sm">
              <div class="media-filters" id="archiveFilters">
                <button class="filter-btn active" data-filter="all">الكل</button>
                <button class="filter-btn" data-filter="video">فيديو</button>
                <button class="filter-btn" data-filter="audio">صوت</button>
                <button class="filter-btn" data-filter="featured">★ مميز</button>
              </div>
              <span class="toolbar-count" id="archiveCount"></span>
            </div>
            <div class="media-grid" id="archiveGrid"></div>
            <div class="empty-state hidden" id="archiveEmpty"><div class="empty-icon">◈</div><p id="archiveEmptyText">لا يوجد محتوى في الأرشيف بعد.</p></div>
          </div>

          <!-- BIOS -->
          <div class="dash-pane" data-pane="bios">
            <h3 class="pane-title">تعديل السيرة الذاتية للأعضاء</h3>
            <p class="pane-desc">اختر العضو ثم عدّل اسمه المعروض ورتبته وسيرته في السجل التعريفي.</p>
            <div class="bio-editor">
              <label class="field">
                <span class="field-label">اختر العضو</span>
                <select id="bioMemberSelect"></select>
              </label>
              <label class="field">
                <span class="field-label">الاسم المعروض</span>
                <input type="text" id="bioDisplayName" />
              </label>
              <div class="form-row">
                <label class="field">
                  <span class="field-label">الرتبة / المكانة</span>
                  <input type="text" id="bioRank" />
                </label>
                <label class="field">
                  <span class="field-label">شعار العضو</span>
                  <div class="emblem-pick">
                    <span class="emblem-preview" id="bioEmblemPreview"></span>
                    <select id="bioEmblem"></select>
                  </div>
                </label>
              </div>
              <label class="field">
                <span class="field-label">السيرة الذاتية</span>
                <textarea id="bioText" rows="6"></textarea>
              </label>
              <button class="btn-primary" id="saveBioBtn" type="button">حفظ السيرة</button>
              <p class="form-ok hidden" id="bioOk"></p>
            </div>
          </div>

          <!-- ACCOUNTS -->
          <div class="dash-pane" data-pane="accounts">
            <h3 class="pane-title">إدارة الحسابات والصلاحيات</h3>
            <p class="pane-desc">صلاحيات كل حساب محددة أدناه. اضغط على أي صلاحية لتبديلها (تتطلب صلاحية «تعديل صلاحيات الحسابات»).</p>
            <div class="accounts-table" id="accountsTable"></div>

            <form id="createAccountForm" class="create-account">
              <h4 class="pane-subtitle">إضافة حساب جديد</h4>
              <div class="form-row">
                <label class="field">
                  <span class="field-label">اسم الحساب (للدخول)</span>
                  <input type="text" id="newUsername" placeholder="مثال: member_05" autocomplete="off" />
                </label>
                <label class="field">
                  <span class="field-label">كلمة المرور</span>
                  <input type="password" id="newPassword" placeholder="كلمة مرور قوية" autocomplete="new-password" />
                </label>
              </div>
              <div class="form-row">
                <label class="field">
                  <span class="field-label">الاسم المعروض للعضو</span>
                  <input type="text" id="newDisplayName" placeholder="مثال: عضو جديد" />
                </label>
                <label class="field">
                  <span class="field-label">الرتبة</span>
                  <input type="text" id="newRank" placeholder="مثال: عضو المنظومة" />
                </label>
              </div>
              <div class="form-row">
                <label class="field">
                  <span class="field-label">شعار العضو</span>
                  <div class="emblem-pick">
                    <span class="emblem-preview" id="newEmblemPreview"></span>
                    <select id="newEmblem"></select>
                  </div>
                </label>
                <label class="field">
                  <span class="field-label">نبذة السيرة الذاتية</span>
                  <textarea id="newBio" rows="2" placeholder="نبذة قصيرة عن العضو (اختياري)"></textarea>
                </label>
              </div>
              <div class="perms-fieldset">
                <span class="field-label">الصلاحيات الممنوحة للحساب</span>
                <div class="perm-groups" id="newPermsGrid"></div>
                <p class="perm-note hidden" id="permNote"></p>
              </div>
              <button type="submit" class="btn-primary">إنشاء الحساب</button>
              <p class="form-error hidden" id="accountError"></p>
              <p class="form-ok hidden" id="accountOk"></p>
            </form>
            <p class="perm-note hidden" id="noCreateNote">لا تملك صلاحية «إنشاء حسابات جديدة»، لذلك نموذج الإضافة غير متاح لك.</p>
          </div>

          <!-- AUDIT -->
          <div class="dash-pane" data-pane="audit">
            <div class="pane-head-row">
              <div>
                <h3 class="pane-title">سجل النشاطات</h3>
                <p class="pane-desc">كل عملية تتم داخل المنظومة تُسجَّل هنا (الأسماء والتفاصيل مشفّرة في التخزين).</p>
              </div>
            </div>
            <div class="audit-list" id="auditList"></div>
          </div>

          <!-- RANDOM WRITER -->
          <div class="dash-pane" data-pane="randomWriter">
            <!-- Content is injected dynamically by renderRandomWriter() -->
          </div>

        </div>
      </div>
    </div>`;

  /* ---------- عناصر ---------- */
  const $ = id => document.getElementById(id);
  const dashboard = $('dashboard');
  const MAX_UPLOAD_MB = Math.round(S.maxUploadBytes() / (1024 * 1024));
  const UPLOAD_FILE_HINT = `فيديو (MP4, WebM) أو صوت (MP3, WAV, OGG) — حتى ${MAX_UPLOAD_MB} ميجابايت`;
  if (S.isCloud()) {
    const upDesc = document.querySelector('[data-pane="upload"] .pane-desc');
    if (upDesc) upDesc.textContent = 'الملفات تُرفع إلى قاعدة البيانات السحابية وتظهر مباشرة لكل الزوار في الأرشيف.';
    const hintEl = $('uploadFileName');
    if (hintEl) hintEl.textContent = UPLOAD_FILE_HINT;
    const auditDesc = document.querySelector('[data-pane="audit"] .pane-desc');
    if (auditDesc) auditDesc.textContent = 'كل عملية تتم داخل المنظومة تُسجَّل هنا وتظهر مباشرة لبقية القادة.';
  }

  /* ---------- شريط معلومات المستخدم ---------- */
  function renderUserBar() {
    const p = user.perms;
    const granted = S.PERM_KEYS.filter(k => p[k]);
    $('dashUserBar').innerHTML = `
      <span>الدخول باسم:</span> <strong>${esc(user.name)}</strong>
      <span class="perm-pill">${esc(user.rank)}</span>
      <span class="dash-perm-count">${granted.length} من ${S.PERM_KEYS.length} صلاحيات</span>
      <span class="dash-perm-list">${granted.map(k => `<span class="perm-tag">${esc(S.PERMS[k])}</span>`).join('')}</span>
    `;
  }

  /* ---------- تبديل التبويبات ---------- */
  function switchTab(tab) {
    activeTab = safeTab(tab);
    $('dashTabs').querySelectorAll('.dash-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === activeTab));
    document.querySelectorAll('.dash-pane').forEach(p => p.classList.toggle('active', p.dataset.pane === activeTab));
    const url = new URL(location.href);
    url.searchParams.set('tab', activeTab);
    url.searchParams.delete('member');
    history.replaceState(null, '', url);
    if (activeTab === 'upload') renderMyUploads();
    if (activeTab === 'archive') renderArchive();
    if (activeTab === 'bios') renderBioEditor();
    if (activeTab === 'accounts') renderAccounts();
    if (activeTab === 'audit') renderAudit();
  }

  /* ================= UPLOAD ================= */
  function renderMyUploads() {
    const mine = media.filter(m => m.memberId === user.id);
    const wrap = $('myUploadsList');
    if (!mine.length) { wrap.innerHTML = '<p class="pane-desc">لم تنشر أي ملف بعد.</p>'; return; }
    wrap.innerHTML = mine.map(m => `
      <div class="dash-list-item">
        <div class="dash-list-main">
          <span class="type-chip ${m.type}">${UI.typeLabel(m.type)}</span>
          <strong>${esc(m.title)}</strong>
          <span class="dash-list-meta">${UI.fmtSize(m.size)} · ${UI.fmtDateTime(m.createdAt)}${m.featured ? ' · ★ مميز' : ''}</span>
        </div>
        <div class="dash-list-actions">
          ${user.perms.featureMedia ? `<button class="btn-mini" data-feature="${esc(m.id)}">${m.featured ? 'إلغاء التمييز' : '★ تمييز'}</button>` : ''}
          <button class="btn-delete" data-del-media="${esc(m.id)}">حذف</button>
        </div>
      </div>`).join('');
  }

  function bindUploadForm() {
    const fileInput = $('mediaFile');
    const drop = $('uploadDrop');
    if (!fileInput) return;
    fileInput.addEventListener('change', () => {
      const f = fileInput.files[0];
      $('uploadFileName').textContent = f ? `${f.name} — ${UI.fmtSize(f.size)}` : UPLOAD_FILE_HINT;
    });
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('dragover'); }));
    drop.addEventListener('drop', e => {
      const f = e.dataTransfer.files[0];
      if (f) { fileInput.files = e.dataTransfer.files; $('uploadFileName').textContent = `${f.name} — ${UI.fmtSize(f.size)}`; }
    });
    $('uploadForm').addEventListener('submit', async e => {
      e.preventDefault();
      UI.clearMsg($('uploadError'));
      const file = fileInput.files[0];
      if (!file) return UI.showError($('uploadError'), 'اختر ملف فيديو أو صوت أولاً.');
      const isVideo = file.type.startsWith('video/');
      const isAudio = file.type.startsWith('audio/');
      if (!isVideo && !isAudio) return UI.showError($('uploadError'), 'يُسمح برفع ملفات الفيديو والصوت فقط.');
      const maxBytes = S.maxUploadBytes();
      if (file.size > maxBytes) {
        return UI.showError($('uploadError'), `حجم الملف يتجاوز الحد المسموح (${Math.round(maxBytes / (1024 * 1024))} ميجابايت).`);
      }
      const title = $('mediaTitle').value.trim() || file.name.replace(/\.[^.]+$/, '');
      const submitBtn = $('uploadForm').querySelector('button[type="submit"]');
      if (submitBtn) { if (submitBtn.disabled) return; submitBtn.disabled = true; }
      const clouds = S.isCloud();
      if (clouds) UI.showOk($('uploadOk'), 'جارٍ رفع الملف إلى الخادم…');
      try {
        await S.addMedia({
          id: 'f_' + window.ALM_CRYPTO.randomHex(8),
          title,
          type: isVideo ? 'video' : 'audio',
          memberId: user.id,
          memberName: user.name,
          size: file.size,
          blob: file,
          featured: false,
          createdAt: Date.now()
        }, (done, total) => {
          if (clouds) UI.showOk($('uploadOk'), `جارٍ رفع الملف… ${Math.round((done / Math.max(1, total)) * 100)}%`);
        });
        $('uploadForm').reset();
        $('uploadFileName').textContent = UPLOAD_FILE_HINT;
        UI.clearMsg($('uploadOk'));
        await reload();
        renderMyUploads();
        UI.showOk($('uploadOk'), 'تم نشر الملف في أرشيف المنظومة بنجاح.');
        UI.toast('تم رفع الملف بنجاح');
        await S.logAudit(user.name, 'upload', `${UI.typeLabel(isVideo ? 'video' : 'audio')}: ${title}`);
      } catch (err) {
        UI.clearMsg($('uploadOk'));
        UI.showError($('uploadError'), (clouds ? '' : 'تعذّر حفظ الملف: ') + (err && err.message ? err.message : err));
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  /* ================= ARCHIVE ADMIN ================= */
  let archiveFilter = 'all';
  function renderArchive() {
    const grid = $('archiveGrid');
    if (!grid) return;
    let list = media;
    if (archiveFilter === 'video') list = list.filter(m => m.type === 'video');
    else if (archiveFilter === 'audio') list = list.filter(m => m.type === 'audio');
    else if (archiveFilter === 'featured') list = list.filter(m => m.featured);
    list = [...list.filter(m => m.featured), ...list.filter(m => !m.featured)];

    const actions = m => {
      const btns = [];
      if (user.perms.featureMedia) btns.push(`<button class="btn-mini" data-feature="${esc(m.id)}">${m.featured ? 'إلغاء التمييز' : '★ تمييز'}</button>`);
      if (user.perms.deleteMedia) btns.push(`<button class="btn-delete" data-del-media="${esc(m.id)}">حذف</button>`);
      return btns.join('');
    };
    UI.renderMedia(grid, list, { actions, sig: (user.perms.featureMedia ? 'f' : '') + (user.perms.deleteMedia ? 'd' : '') });
    $('archiveEmpty').classList.toggle('hidden', list.length > 0);
    $('archiveCount').textContent = `${list.length} من ${media.length} ملف`;
    if (!list.length) {
      $('archiveEmptyText').textContent = media.length
        ? 'لا يوجد محتوى يطابق التصنيف المحدد.'
        : 'لا يوجد محتوى في الأرشيف بعد.';
    }
  }

  function bindArchiveFilters() {
    const box = $('archiveFilters');
    if (!box) return;
    box.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        box.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        archiveFilter = btn.dataset.filter;
        renderArchive();
      });
    });
  }

  /* ================= BIOS ================= */
  function renderBioEditor() {
    const sel = $('bioMemberSelect');
    if (!sel) return;
    const wanted = UI.qs('member');
    sel.innerHTML = accounts.map(a => `<option value="${esc(a.id)}">${esc(a.name)} — ${esc(a.rank)}</option>`).join('');
    if (wanted && accounts.some(a => a.id === wanted)) sel.value = wanted;
    loadBioIntoEditor();
  }
  function loadBioIntoEditor() {
    const sel = $('bioMemberSelect');
    if (!sel) return;
    const a = accounts.find(x => x.id === sel.value);
    if (!a) return;
    $('bioDisplayName').value = a.name;
    $('bioRank').value = a.rank;
    $('bioText').value = a.bio;
    $('bioEmblem').innerHTML = E.LIST.map(e => `<option value="${e.key}">${esc(e.label)}</option>`).join('');
    $('bioEmblem').value = a.emblem;
    $('bioEmblemPreview').innerHTML = E.svg(a.emblem, 34);
  }
  function bindBioEditor() {
    const sel = $('bioMemberSelect');
    if (!sel) return;
    sel.addEventListener('change', loadBioIntoEditor);
    $('bioEmblem').addEventListener('change', e => { $('bioEmblemPreview').innerHTML = E.svg(e.target.value, 34); });
    $('saveBioBtn').addEventListener('click', async () => {
      const name = $('bioDisplayName').value.trim();
      if (!name) return UI.toast('الاسم المعروض مطلوب');
      const target = accounts.find(a => a.id === sel.value);
      if (!target) return;
      const newEmblem = $('bioEmblem').value;
      try {
        await S.updateBio(target.id, { name, rank: $('bioRank').value.trim(), bio: $('bioText').value.trim(), emblem: newEmblem });
      } catch (err) {
        return UI.toast(err && err.message ? err.message : 'تعذّر حفظ السيرة');
      }
      await reload();
      renderBioEditor();
      refreshNewEmblemOptions();
      UI.showOk($('bioOk'), 'تم تحديث سيرة العضو في السجل.');
      UI.toast('تم حفظ السيرة بنجاح');
      await S.logAudit(user.name, 'edit_bio', `تعديل سيرة العضو: ${name}${newEmblem !== target.emblem ? ' — تغيير الشعار إلى: ' + E.label(newEmblem) : ''}`);
    });
  }

  /* ================= ACCOUNTS ================= */
  function renderAccounts() {
    const wrap = $('accountsTable');
    if (!wrap) return;
    const canPerms = !!user.perms.managePerms;
    const canDelete = !!user.perms.deleteAccounts;

    wrap.innerHTML = `
      <div class="account-row head">
        <span>الاسم المعروض</span><span>اسم الحساب</span><span>الصلاحيات (${S.PERM_KEYS.length})</span><span>إجراء</span>
      </div>
      ${accounts.map(a => {
        const isSelf = a.id === user.id;
        const perms = S.PERM_KEYS.map(k => {
          const on = a.perms[k];
          const cls = `perm-tag perm-toggle ${on ? '' : 'perm-off'} ${(!canPerms || isSelf) ? 'perm-disabled' : ''}`;
          const title = isSelf ? 'لا يمكنك تعديل صلاحياتك بنفسك' : (canPerms ? 'اضغط لتبديل الصلاحية' : 'لا تملك صلاحية تعديل الصلاحيات');
          return `<${canPerms && !isSelf ? 'button type="button"' : 'span'} class="${cls}" data-toggle-perm="${k}" data-id="${esc(a.id)}" title="${title}">${esc(S.PERMS[k])}</${canPerms && !isSelf ? 'button' : 'span'}>`;
        }).join('');
        return `
          <div class="account-row" data-acc="${esc(a.id)}">
            <div class="account-row-name">
              <span class="acc-emblem" title="شعار العضو: ${esc(E.label(a.emblem))}">${E.svg(a.emblem, 26)}</span>
              <span class="acc-name-text">${esc(a.name)}<span class="account-row-sub">${esc(a.rank)} · ${esc(E.label(a.emblem))}</span></span>
            </div>
            <div class="account-row-user" dir="ltr">${esc(a.username)}</div>
            <div class="account-row-perms">${perms}</div>
            <div>${isSelf
              ? '<span class="self-badge">أنت</span>'
              : (canDelete ? `<button class="btn-delete" data-del-acc="${esc(a.id)}">حذف</button>` : '<span class="self-badge muted">—</span>')}</div>
          </div>`;
      }).join('')}`;

    // نموذج إنشاء الحساب
    if (!canCreate) { $('createAccountForm').classList.add('hidden'); $('noCreateNote').classList.remove('hidden'); }
  }

  function buildPermGroups() {
    const box = $('newPermsGrid');
    if (!box) return;
    const canPerms = !!user.perms.managePerms;
    const defaults = canPerms ? { upload: true } : { upload: !!user.perms.upload };
    box.innerHTML = S.PERM_GROUPS.map(g => `
      <div class="perm-group">
        <div class="perm-group-title">${esc(g.title)}</div>
        <div class="perm-group-items">
          ${g.perms.map(k => `
            <label class="perm-check">
              <input type="checkbox" class="new-perm" value="${k}" ${defaults[k] ? 'checked' : ''} ${canPerms ? '' : 'disabled'} />
              <span>${esc(S.PERMS[k])}</span>
            </label>`).join('')}
        </div>
      </div>`).join('');
    const note = $('permNote');
    if (!canPerms) {
      note.textContent = 'لا تملك صلاحية «تعديل صلاحيات الحسابات»، لذا يُنشأ الحساب تلقائياً بالصلاحيات الافتراضية: ' + (defaults.upload ? 'رفع فيديو وصوت.' : 'بدون صلاحيات.');
      note.classList.remove('hidden');
    }
  }

  /* ---------- منتقي الشعارات ---------- */
  function refreshNewEmblemOptions() {
    const sel = $('newEmblem');
    if (!sel) return;
    const used = new Set(accounts.map(a => a.emblem));
    const prev = sel.value;
    const autoKey = E.nextUnused(accounts);
    sel.innerHTML = `<option value="">تلقائي — ${esc(E.label(autoKey))}</option>` +
      E.LIST.map(e => `<option value="${e.key}" ${used.has(e.key) ? 'disabled' : ''}>${esc(e.label)}${used.has(e.key) ? ' (مستخدم)' : ''}</option>`).join('');
    if (prev && [...sel.options].some(o => o.value === prev && !o.disabled)) sel.value = prev;
    else sel.value = '';
    $('newEmblemPreview').innerHTML = E.svg(sel.value || autoKey, 34);
  }

  function bindAccountEvents() {
    refreshNewEmblemOptions();
    const newEmblemSel = $('newEmblem');
    if (newEmblemSel) {
      newEmblemSel.addEventListener('change', () => {
        $('newEmblemPreview').innerHTML = E.svg(newEmblemSel.value || E.nextUnused(accounts), 34);
      });
    }
    const form = $('createAccountForm');
    if (form) {
      form.addEventListener('submit', async e => {
        e.preventDefault();
        UI.clearMsg($('accountError'));
        if (!user.perms.manageAccounts) return;
        const perms = {};
        document.querySelectorAll('.new-perm').forEach(cb => { perms[cb.value] = cb.checked; });
        try {
          const acc = await S.createAccount({
            username: $('newUsername').value.trim(),
            password: $('newPassword').value,
            name: $('newDisplayName').value.trim(),
            rank: $('newRank').value.trim(),
            bio: $('newBio').value.trim(),
            emblem: $('newEmblem').value || undefined,
            perms
          });
          form.reset();
          buildPermGroups();
          refreshNewEmblemOptions();
          await reload();
          renderAccounts();
          if (activeTab === 'bios') renderBioEditor();
          UI.showOk($('accountOk'), 'تم إنشاء الحساب المشفّر بنجاح.');
          UI.toast('أُضيف عضو جديد إلى المنظومة');
          await S.logAudit(user.name, 'create_account', `إنشاء حساب جديد: ${acc.username} (${acc.name}) — الشعار: ${E.label(acc.emblem)}`);
        } catch (err) {
          UI.showError($('accountError'), err && err.message ? err.message : 'تعذّر إنشاء الحساب');
        }
      });
    }
  }

  async function togglePerm(id, key) {
    if (!user.perms.managePerms) return;
    if (id === user.id) return UI.toast('لا يمكنك تعديل صلاحياتك بنفسك');
    const acc = await S.findById(id);
    if (!acc) return;
    const perms = { ...S.normalizePerms(acc.perms) };
    perms[key] = !perms[key];
    let updated;
    try {
      updated = await S.setPerms(id, perms);
    } catch (err) {
      return UI.toast(err && err.message ? err.message : 'تعذّر تعديل الصلاحيات');
    }
    if (!updated) return;
    await reload();
    renderAccounts();
    UI.toast(`تم ${perms[key] ? 'منح' : 'سحب'} صلاحية «${S.PERMS[key]}» عن ${updated.name}`);
    await S.logAudit(user.name, 'set_perms', `الحساب: ${updated.username} — ${perms[key] ? 'منح' : 'سحب'} صلاحية: ${S.PERMS[key]}`);
  }

  /* ================= RANDOM WRITER ================= */
  function renderRandomWriter() {
    const root = document.getElementById('dashRoot');
    const writerEl = document.createElement('div');
    writerEl.className = 'dash-pane';
    writerEl.dataset.pane = 'randomWriter';
    writerEl.innerHTML = `
      <h3 class="pane-title">الكاتبة العشوائية // Random Writer</h3>
      <p class="pane-desc">اكتب نصك وسيقوم باختيار سطور عشوائية وكتابتها بسرعة محددة</p>
      <div class="writer-controls">
        <div class="field">
          <span class="field-label">النص المدخل</span>
          <textarea id="writerText" rows="4" placeholder="اكتب النص هنا ..."></textarea>
        </div>
        <div class="field">
          <span class="field-label">سرعة الكتابة (WPM)</span>
          <input type="number" id="writerSpeed" min="10" max="300" value="100" step="10" />
          <span class="hint">كلمة في الدقيقة (Word Per Minute)</span>
        </div>
        <div class="field">
          <span class="field-label">خيارات التنسيق (Taswir)</span>
          <div class="perm-check">
            <input type="checkbox" id="writerBold" checked />
            <label for="writerBold">تعريضbold</label>
          </div>
          <div class="perm-check">
            <input type="checkbox" id="writerItalic" />
            <label for="writerItalic"> 기울ic</label>
          </div>
          <div class="perm-check">
            <input type="checkbox" id="writerCode" />
            <label for="writerCode">كود (Code)</label>
          </div>
        </div>
      </div>
      <div class="writer-output" id="writerOutput">
        <p class="pane-desc">سيظهر النص المكتوب هنا</p>
      </div>
      <div class="writer-actions" style="margin-top: 1rem;">
        <button class="btn-primary" id="startWriterBtn">ابتدا الكتابة العشوائية</button>
        <button class="btn-ghost" id="clearWriterBtn">مسح</button>
      </div>
    `;
    root.insertBefore(writerEl, root.lastElementChild);
    
    const txt = $('writerText');
    const speed = $('writerSpeed');
    const output = $('writerOutput');
    const startBtn = $('startWriterBtn');
    const clearBtn = $('clearWriterBtn');
    const boldChk = document.getElementById('writerBold');
    const italicChk = document.getElementById('writerItalic');
    const codeChk = document.getElementById('writerCode');
    
    function applyTaswir(text) {
      let result = text;
      if (boldChk.checked) result = '**' + result + '**';
      if (italicChk.checked) result = '*' + result + '*';
      if (codeChk.checked) result = '`' + result + '`';
      return result;
    }
    
    function getRandomLines(text, count) {
      if (!text) return [];
      const lines = text.split('\n').filter(l => l.trim().length > 0);
      if (lines.length === 0) return [];
      const result = [];
      while (result.length < count && result.length < lines.length) {
        const idx = Math.floor(Math.random() * lines.length);
        if (!result.includes(lines[idx])) {
          result.push(lines[idx]);
        }
      }
      return result;
    }
    
    function writeLines(lines, wpm) {
      const container = document.createElement('div');
      container.className = 'writer-result';
      let i = 0;
      
      // Calculate delay per line in milliseconds
      const delay = 60000 / Math.max(1, wpm) / Math.max(1, lines.length);
      
      const interval = setInterval(() => {
        if (i >= lines.length) {
          clearInterval(interval);
          UI.toast('انتهت الكتابة!');
          return;
        }
        const line = lines[i];
        const displayed = applyTaswir(line);
        container.innerHTML += `<div>${esc(displayed)}</div>`;
        i++;
      }, delay);
      
      output.innerHTML = '';
      output.appendChild(container);
    }
    
    startBtn.addEventListener('click', () => {
      const text = txt.value.trim();
      const wpm = parseInt(speed.value) || 100;
      const count = Math.min(5, Math.max(1, Math.floor(wpm / 20)));
      const lines = getRandomLines(text, count);
      if (!lines.length) return UI.showError(output, 'لا يوجد نص صالح للكتابة');
      writeLines(lines, wpm);
    });
    
    clearBtn.addEventListener('click', () => {
      txt.value = '';
      output.innerHTML = '<p class="pane-desc">سيظهر النص المكتوب هنا</p>';
    });
  }
  
  /* ================= AUDIT ================= */
  async function renderAudit() {
    const wrap = $('auditList');
    if (!wrap) return;
    const list = await S.getAudit();
    if (!list.length) { wrap.innerHTML = '<div class="empty-state"><div class="empty-icon">◈</div><p>لا توجد نشاطات مسجّلة بعد.</p></div>'; return; }
    wrap.innerHTML = `
      <div class="audit-row head"><span>العملية</span><span>التفاصيل</span><span>المستخدم</span><span>الوقت</span></div>
      ${list.map(r => `
        <div class="audit-row">
          <span><span class="audit-badge ${UI.AUDIT_TONES[r.action] || ''}">${esc(UI.AUDIT_LABELS[r.action] || r.action)}</span></span>
          <span class="audit-detail">${esc(r.detail || '—')}</span>
          <span class="audit-actor">${esc(r.actor)}</span>
          <span class="audit-time">${UI.fmtDateTime(r.ts)}</span>
        </div>`).join('')}`;
  }

  /* ================= EVENTS عامة ================= */
  function bindGlobal() {
    $('dashTabs').querySelectorAll('.dash-tab').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

    // أحداث الصلاحيات المحمية شرطياً
    if (user.perms.upload) bindUploadForm();
    if (user.perms.deleteMedia || user.perms.featureMedia) bindArchiveFilters();
    if (user.perms.editBios) bindBioEditor();
    if (user.perms.manageAccounts || user.perms.managePerms || user.perms.deleteAccounts) {
      buildPermGroups();
      bindAccountEvents();
    }

    // تفويض النقر على أزرار البطاقات والقوائم
    dashboard.addEventListener('click', async e => {
      const featureBtn = e.target.closest('[data-feature]');
      const delBtn = e.target.closest('[data-del-media]');
      const permBtn = e.target.closest('[data-toggle-perm]');
      const delAccBtn = e.target.closest('[data-del-acc]');

      if (featureBtn && user.perms.featureMedia) {
        const id = featureBtn.dataset.feature;
        const rec = media.find(m => m.id === id);
        if (!rec) return;
        const next = !rec.featured;
        try {
          await S.updateMedia(id, { featured: next });
        } catch (err) {
          return UI.toast(err && err.message ? err.message : 'تعذّر تنفيذ العملية');
        }
        await reload();
        renderArchive();
        renderMyUploads();
        UI.toast(next ? 'تم تثبيت الملف كمحتوى مميز' : 'تم إلغاء تمييز الملف');
        await S.logAudit(user.name, 'feature_media', `${rec.title} — ${next ? 'تثبيت كمميز' : 'إلغاء التمييز'}`);
        return;
      }

      if (delBtn) {
        const id = delBtn.dataset.delMedia;
        const rec = media.find(m => m.id === id);
        if (!rec) return;
        const canDelete = user.perms.deleteMedia || (rec.memberId === user.id && user.perms.upload);
        if (!canDelete) return UI.toast('لا تملك صلاحية حذف هذا الملف');
        if (!confirm(`حذف «${rec.title}» نهائياً من الأرشيف؟`)) return;
        try {
          await S.deleteMedia(id);
        } catch (err) {
          return UI.toast(err && err.message ? err.message : 'تعذّر حذف الملف');
        }
        await reload();
        renderArchive();
        renderMyUploads();
        UI.toast('تم حذف الملف من الأرشيف');
        await S.logAudit(user.name, 'delete_media', `حذف: ${rec.title}`);
        return;
      }

      if (permBtn) {
        if (!user.perms.managePerms) return;
        await togglePerm(permBtn.dataset.id, permBtn.dataset.togglePerm);
        return;
      }

      if (delAccBtn) {
        if (!user.perms.deleteAccounts) return;
        const id = delAccBtn.dataset.delAcc;
        if (id === user.id) return;
        const acc = accounts.find(a => a.id === id);
        if (!acc) return;
        if (!confirm(`حذف حساب «${acc.name}» (${acc.username}) نهائياً؟`)) return;
        let deleted = false;
        try {
          deleted = await S.deleteAccount(id);
        } catch (err) {
          return UI.toast(err && err.message ? err.message : 'تعذّر حذف الحساب');
        }
        if (deleted) {
          await reload();
          renderAccounts();
          refreshNewEmblemOptions();
          if (activeTab === 'bios') renderBioEditor();
          UI.toast('تم حذف الحساب');
          await S.logAudit(user.name, 'delete_account', `حذف الحساب: ${acc.username} (${acc.name})`);
        } else {
          UI.toast('لا يمكن حذف آخر حساب في المنظومة');
        }
      }
    });
  }

  async function reload() {
    accounts = await S.getAccounts();
    media = await S.getAllMedia();
  }

  /* ---------- التحديث اللحظي (الوضع السحابي): كل تغيير من أي عضو يظهر هنا فوراً ---------- */
  function startLiveSync() {
    if (!S.isCloud()) return;
    let permSig = JSON.stringify(S.normalizePerms(user.perms));
    let timer = null;
    S.onChange(kind => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          const fresh = await S.currentUser();
          if (!fresh) { window.location.reload(); return; } // حُذف الحساب أو انتهت الجلسة
          const sig = JSON.stringify(S.normalizePerms(fresh.perms));
          if (sig !== permSig) { window.location.reload(); return; } // تغيّرت صلاحياتي → أعد بناء اللوحة
          user = fresh;
          await reload();
          renderUserBar();
          if (activeTab === 'upload') {
            renderMyUploads();
          } else if (activeTab === 'archive') {
            renderArchive();
          } else if (activeTab === 'bios') {
            const editor = document.querySelector('.bio-editor');
            if (kind === 'accounts' && !(editor && editor.contains(document.activeElement))) renderBioEditor();
          } else if (activeTab === 'accounts') {
            renderAccounts();
            refreshNewEmblemOptions();
          } else if (activeTab === 'audit' && kind === 'audit') {
            renderAudit();
          }
        } catch (e) { /* تجاهل أخطاء الشبكة العابرة */ }
      }, 160);
    });
  }

  /* ---------- تشغيل ---------- */
  renderUserBar();
  await reload();
  renderRandomWriter();
  bindGlobal();
  switchTab(activeTab);
  startLiveSync();
})();
