/* ==========================================================================
   layout.js — الترويسة والتذييل المشتركان لكل صفحات المنظومة
   ========================================================================== */
window.ALM_LAYOUT = (() => {
  const NAV = [
    { id: 'home',    href: 'index.html',   label: 'الرئيسية' },
    { id: 'about',   href: 'about.html',   label: 'عن المنظومة' },
    { id: 'members', href: 'members.html', label: 'الأعضاء' },
    { id: 'media',   href: 'media.html',   label: 'الأرشيف' }
  ];

  const BRAND_SVG = `
    <svg viewBox="0 0 64 64" width="42" height="42" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M32 4L56 14V32C56 45 46.5 55.5 32 60C17.5 55.5 8 45 8 32V14L32 4Z" stroke="currentColor" stroke-width="2.2"/>
      <path d="M32 14L46 20V32C46 40.5 40.2 47.8 32 51C23.8 47.8 18 40.5 18 32V20L32 14Z" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.5"/>
      <path d="M24 38L32 22L40 38" stroke="#D7A44A" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M27 33H37" stroke="#D7A44A" stroke-width="2" stroke-linecap="round"/>
    </svg>`;

  const LOGIN_SVG = `
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8">
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/>
      <polyline points="10 17 15 12 10 7"/>
      <line x1="15" y1="12" x2="3" y2="12"/>
    </svg>`;

  const LOGOUT_SVG = `
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
      <polyline points="16 17 21 12 16 7"/>
      <line x1="21" y1="12" x2="9" y2="12"/>
    </svg>`;

  function headerHtml(active, user) {
    const links = NAV.map(n => `<a href="${n.href}" class="nav-link ${n.id === active ? 'active' : ''}">${n.label}</a>`).join('');
    const mobileLinks = NAV.map(n => `<a href="${n.href}" class="mobile-nav-link ${n.id === active ? 'active' : ''}">${n.label}</a>`).join('');
    const dashLinks = user
      ? `<a href="dashboard.html" class="nav-link nav-link-dash ${active === 'dashboard' ? 'active' : ''}"><span class="nav-dot"></span>لوحة التحكم</a>`
      : '';
    const mobileDash = user
      ? `<a href="dashboard.html" class="mobile-nav-link mobile-nav-dash">لوحة التحكم</a>`
      : '';
    const actions = user
      ? `<a class="user-chip" href="dashboard.html" title="لوحة التحكم">
           <span class="user-chip-dot"></span>
           <span class="user-chip-name">${ALM_UI.esc(user.name)}</span>
         </a>
         <button class="btn-icon" id="logoutBtn" title="تسجيل الخروج" aria-label="تسجيل الخروج">${LOGOUT_SVG}</button>`
      : `<a class="btn-login" href="login.html">
           <span class="btn-login-icon">${LOGIN_SVG}</span>
           <span>تسجيل الدخول</span>
         </a>`;

    return `
      <header class="topbar" id="topbar">
        <div class="container topbar-inner">
          <a class="brand" href="index.html" aria-label="ALM3ANEH 962 الصفحة الرئيسية">
            <span class="brand-mark">${BRAND_SVG}</span>
            <span class="brand-text">
              <span class="brand-name">ALM3ANEH</span>
              <span class="brand-tag">962 // ORGANIZATION</span>
            </span>
          </a>
          <nav class="main-nav" aria-label="التنقل الرئيسي">${links}${dashLinks}</nav>
          <div class="topbar-actions">${actions}
            <button class="mobile-menu-btn" id="mobileMenuBtn" aria-label="القائمة"><span></span><span></span><span></span></button>
          </div>
        </div>
        <div class="mobile-nav" id="mobileNav">${mobileLinks}${mobileDash}</div>
      </header>`;
  }

  function footerHtml() {
    return `
      <footer class="footer">
        <div class="container footer-inner">
          <div class="footer-brand">
            <span class="footer-name">ALM3ANEH <span class="gold">962</span></span>
            <span class="footer-sub">منظومة المعانيه — الموقع التعريفي الرسمي</span>
          </div>
          <nav class="footer-links" aria-label="روابط سريعة">
            ${NAV.map(n => `<a href="${n.href}">${n.label}</a>`).join('')}
          </nav>
          <div class="footer-meta">
            <span>ALL RIGHTS RESERVED</span>
            <span class="footer-dot">◆</span>
            <span>EST. 962</span>
          </div>
        </div>
      </footer>`;
  }

  async function render(active) {
    const user = await ALM_STORE.currentUser();
    const headerSlot = document.getElementById('siteHeader');
    const footerSlot = document.getElementById('siteFooter');
    if (headerSlot) headerSlot.outerHTML = headerHtml(active, user);
    if (footerSlot) footerSlot.outerHTML = footerHtml();

    const bar = document.getElementById('topbar');
    if (bar) {
      const onScroll = () => bar.classList.toggle('scrolled', window.scrollY > 24);
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }
    const menuBtn = document.getElementById('mobileMenuBtn');
    const mobileNav = document.getElementById('mobileNav');
    if (menuBtn && mobileNav) {
      menuBtn.addEventListener('click', () => mobileNav.classList.toggle('open'));
    }
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        if (user) await ALM_STORE.logAudit(user.name, 'logout', 'تسجيل الخروج من المنظومة');
        await ALM_STORE.logout();
        window.location.href = 'index.html';
      });
    }
    return user;
  }

  return { render, NAV };
})();
