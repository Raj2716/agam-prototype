'use strict';
// Motion for the public website: scroll reveal, scroll progress bar,
// back-to-top button and the cursor spotlight on cards.
// Loaded after layout.js. Respects "reduce motion" in the operating system.
(function () {
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  // ---- scroll progress bar + back-to-top ----
  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);

  const top = document.createElement('button');
  top.className = 'to-top';
  top.type = 'button';
  top.setAttribute('aria-label', 'Back to top');
  top.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>';
  top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }));
  document.body.appendChild(top);

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const max = root.scrollHeight - window.innerHeight;
      bar.style.setProperty('--p', max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : 0);
      top.classList.toggle('show', window.scrollY > 600);
      const t = document.querySelector('.topbar');
      if (t) t.classList.toggle('scrolled', window.scrollY > 4);
      ticking = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  // ---- cursor spotlight on cards ----
  const SPOT = '.feature, .vmv .card, .aap .card, .big-q, .svc, .board-card, .why-item';
  if (window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll(SPOT).forEach((el) => {
      el.classList.add('spot');
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        el.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  // ---- scroll reveal ----
  if (reduce || !('IntersectionObserver' in window)) return;
  const GROUPS = [
    '.home-hero .wrap > div > *', '.page-hero .container > *', '.section-head',
    '.grid > *', '.why-grid > *', '.big-qs > *', '.aap > *', '.vmv > *', '.pillars > *',
    '.boards > *', '.timeline > *', '.svc-wheel > *', '.split > *', '.prose > *',
    '.connect-list > li', '.contact-grid > .card', 'main .note', '.hero-ctas',
  ];
  const seen = new Set();
  const items = [];
  GROUPS.forEach((sel) => document.querySelectorAll(sel).forEach((el) => {
    if (seen.has(el) || el.closest('.hidden')) return;
    seen.add(el);
    items.push(el);
  }));
  const zoom = document.querySelectorAll('.hero-art, .founder-card');
  zoom.forEach((el) => { if (!seen.has(el)) { seen.add(el); items.push(el); el.dataset.reveal = 'zoom'; } });

  items.forEach((el) => {
    if (!el.dataset.reveal) el.dataset.reveal = '';
    // stagger siblings that share a parent
    const sibs = Array.prototype.filter.call(el.parentElement.children, (c) => seen.has(c));
    const i = Math.max(0, sibs.indexOf(el));
    el.style.setProperty('--d', Math.min(i * 70, 420) + 'ms');
  });
  root.classList.add('js-motion');

  const done = (el) => {
    // hand control back to the element's own hover transitions once revealed
    el.removeAttribute('data-reveal');
    el.classList.remove('in');
    el.style.removeProperty('--d');
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      io.unobserve(el);
      el.classList.add('in');
      const wait = 800 + (parseInt(el.style.getPropertyValue('--d'), 10) || 0);
      setTimeout(() => done(el), wait);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  // Content already on screen animates in straight away (no waiting on the observer);
  // everything further down reveals as it scrolls into view.
  const fold = window.innerHeight * 0.95;
  const now = [];
  items.forEach((el) => { if (el.getBoundingClientRect().top < fold) now.push(el); else io.observe(el); });
  void document.body.offsetHeight; // apply the hidden start state before animating
  now.forEach((el) => {
    el.classList.add('in');
    setTimeout(() => done(el), 800 + (parseInt(el.style.getPropertyValue('--d'), 10) || 0));
  });
})();
