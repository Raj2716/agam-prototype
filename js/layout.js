'use strict';
// Shared header (with mobile menu) and footer for the public pages.
// Change the brand name here in one place.
window.SITE = {
  brand: 'AGAM',
  tagline: 'Career Navigator',
  programme: 'Creative Assessment Led Programme (CALP)',
};

(function () {
  const S = window.SITE;
  const page = document.body.dataset.page || '';
  const NAV = [
    ['index.html', 'Home', 'home'],
    ['about.html', 'About Us', 'about'],
    ['why.html', 'Why Creative Career Assessment', 'why'],
    ['services.html', 'Our Services', 'services'],
    ['contact.html', 'Contact', 'contact'],
  ];
  const header = document.getElementById('site-header');
  if (header) {
    header.className = 'topbar';
    header.innerHTML = `
      <div class="container nav-wrap">
        <a class="logo" href="index.html"><span class="logo-mark">★</span><span>${S.brand}<small>${S.tagline}</small></span></a>
        <nav class="site-nav" id="siteNav" aria-label="Main">
          ${NAV.map(([href, label, key]) => `<a href="${href}" class="${page === key ? 'active' : ''}">${label}</a>`).join('')}
          <div class="nav-cta">
            <a class="btn btn-outline btn-sm" href="login.html">Login</a>
            <a class="btn btn-primary btn-sm" href="register.html">Register</a>
          </div>
        </nav>
        <button class="nav-toggle" id="navToggle" aria-label="Open menu" aria-expanded="false"><span></span><span></span><span></span></button>
      </div>`;
    const t = header.querySelector('#navToggle');
    t.addEventListener('click', () => {
      const open = header.classList.toggle('menu-open');
      t.setAttribute('aria-expanded', String(open));
    });
    header.querySelectorAll('.site-nav a').forEach((a) => a.addEventListener('click', () => header.classList.remove('menu-open')));
  }

  const footer = document.getElementById('site-footer');
  if (footer) {
    footer.className = 'site-footer';
    footer.innerHTML = `
      <div class="container footer-grid">
        <div>
          <a class="logo" href="index.html"><span class="logo-mark">★</span><span>${S.brand}<small>${S.tagline}</small></span></a>
          <p class="muted small" style="margin-top:12px;max-width:340px">${S.programme} — self-discovery, career exploration, higher education awareness and skill development.</p>
        </div>
        <div>
          <h4>Explore</h4>
          <a href="about.html">About Us</a><a href="why.html">Why Creative Career Assessment</a><a href="services.html">Our Services</a><a href="contact.html">Contact</a>
        </div>
        <div>
          <h4>Students</h4>
          <a href="register.html">Register</a><a href="login.html">Login</a><a href="login.html#find">Find my User ID</a><a href="admin.html">Admin login</a>
        </div>
      </div>
      <div class="container footer-base small muted">© ${new Date().getFullYear()} ${S.brand} ${S.tagline}. Assessment findings support self-awareness and career exploration; they complement academic performance and counselling.</div>`;
  }
})();
