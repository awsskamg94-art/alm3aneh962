/* page-login.js — صفحة تسجيل الدخول مع أنميشن الدخول */
(async () => {
  const UI = window.ALM_UI;
  const S = window.ALM_STORE;

  const user = await ALM_LAYOUT.render('login');
  const root = document.getElementById('loginRoot');
  const next = UI.safeNext(UI.qs('next'), 'dashboard.html');

  /* إذا كان مسجّلاً بالفعل */
  if (user) {
    root.innerHTML = `
      <div class="gate">
        <div class="gate-icon">✓</div>
        <h1>أنت مسجّل الدخول بالفعل</h1>
        <p>مرحباً <strong class="gold">${UI.esc(user.name)}</strong> — ${UI.esc(user.rank)}</p>
        <div class="gate-actions">
          <a class="btn-primary" href="dashboard.html">لوحة التحكم</a>
          <button class="btn-ghost" id="gateLogout">تسجيل الخروج</button>
        </div>
      </div>`;
    document.getElementById('gateLogout').addEventListener('click', async () => {
      await S.logAudit(user.name, 'logout', 'تسجيل الخروج من المنظومة');
      await S.logout();
      location.reload();
    });
    return;
  }

  /* تشغيل أنميشن الدخول */
  requestAnimationFrame(() => root.classList.add('login-overlay-anim'));

  const form = document.getElementById('loginForm');
  const errorEl = document.getElementById('loginError');
  const shell = document.getElementById('loginShell');
  const submitBtn = document.getElementById('loginSubmitBtn');

  form.addEventListener('submit', async e => {
    e.preventDefault();
    UI.clearMsg(errorEl);
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    submitBtn.disabled = true;

    let acc = null, loginErr = null;
    try {
      acc = await S.login(username, password);
    } catch (err) { loginErr = err; }
    if (!acc) {
      await S.logAudit(username || 'غير معروف', 'login_failed', 'محاولة دخول فاشلة باسم: ' + (username || '—'));
      UI.showError(errorEl, loginErr
        ? (loginErr.message || 'تعذّر تسجيل الدخول. حاول مرة أخرى.')
        : 'بيانات الدخول غير صحيحة. تحقّق من اسم الحساب وكلمة المرور.');
      shell.classList.remove('shake');
      void shell.offsetWidth;
      shell.classList.add('shake');
      submitBtn.disabled = false;
      return;
    }

    await S.logAudit(acc.name, 'login', 'تم تسجيل الدخول إلى المنظومة');
    submitBtn.innerHTML = '<span>تم التحقق — جارٍ فتح لوحة المنظومة…</span>';
    shell.classList.add('login-granted');
    setTimeout(() => { window.location.href = next; }, 650);
  });
})();
