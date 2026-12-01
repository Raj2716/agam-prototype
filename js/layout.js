'use strict';
// Shared header (with mobile menu) and footer for the public pages.
// Change the brand name here in one place.
window.SITE = {
  brand: 'Nxpath',
  tagline: 'Career Navigator',
  programme: 'Creative Assessment Led Programme (CALP)',
};

// The Nxpath logo: the Horizon road symbol (a road running to a rising sun) + "Nx" bold / "path" light in Poppins.
// Colours and sizes come from CSS (.nx-logo in style.css).
let nxLogoCount = 0;
const nxIcon = () => {
  const id = 'nxclip' + (++nxLogoCount);
  return `<svg class="nx-icon" viewBox="0 0 64 64" aria-hidden="true">
    <clipPath id="${id}"><rect width="64" height="64" rx="16"/></clipPath>
    <rect width="64" height="64" rx="16" fill="#4F3DF0"/>
    <g clip-path="url(#${id})"><circle cx="32" cy="27" r="9" fill="#FF7A45"/><rect x="0" y="27" width="64" height="37" fill="#3324C9"/>
    <path d="M29.6 27 H34.4 L50 64 H14 Z" fill="#fff"/><path d="M31.4 33 h1.2 l.5 5 h-2.2z M30.9 42 h2.2 l.8 8 h-3.8z M30.2 55 h3.6 l1 9 h-5.6z" fill="#FF7A45"/></g>
  </svg>`;
};
window.nxLogo = function (href = 'index.html', extra = '') {
  const open = href === 'none' ? '<span class="nx-logo" role="img" aria-label="Nxpath">' : `<a class="nx-logo" href="${href}" aria-label="Nxpath — home">`;
  const logo = `${open}${nxIcon()}<span class="nx-word" aria-hidden="true"><b>Nx</b><span>path</span></span>${href === 'none' ? '</span>' : '</a>'}`;
  return extra ? `<span class="nx-brand">${logo}${extra}</span>` : logo;
};

(function () {
  const S = window.SITE;
  const page = document.body.dataset.page || '';
  // pages with their own header (dashboard, exam, admin) place the logo with <span data-nx-logo="href">
  document.querySelectorAll('[data-nx-logo]').forEach((el) => { el.outerHTML = window.nxLogo(el.dataset.nxLogo || 'index.html', el.dataset.nxExtra ? `<span class="nx-tag">${el.dataset.nxExtra}</span>` : ''); });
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
        ${window.nxLogo('index.html')}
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
          ${window.nxLogo('index.html')}
          <p class="muted small" style="margin-top:14px;max-width:340px">${S.programme} — self-discovery, career exploration, higher education awareness and skill development.</p>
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
