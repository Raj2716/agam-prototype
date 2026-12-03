'use strict';
// Styled, searchable dropdown for text inputs that use a <datalist>
// (e.g. District on the registration form). Replaces the browser's own
// suggestion popup. The input keeps its name and value, so form handling
// is unchanged. Keyboard: Up/Down to move, Enter to pick, Esc to close.
(function () {
  let uid = 0;
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const DISTRICTS = ['Ariyalur', 'Chengalpattu', 'Chennai', 'Coimbatore', 'Cuddalore', 'Dharmapuri', 'Dindigul', 'Erode', 'Kallakurichi', 'Kancheepuram',
    'Kanniyakumari', 'Karur', 'Krishnagiri', 'Madurai', 'Mayiladuthurai', 'Nagapattinam', 'Namakkal', 'Nilgiris', 'Perambalur', 'Pudukkottai', 'Ramanathapuram',
    'Ranipet', 'Salem', 'Sivaganga', 'Tenkasi', 'Thanjavur', 'Theni', 'Thoothukudi', 'Tiruchirappalli', 'Tirunelveli', 'Tirupathur', 'Tiruppur', 'Tiruvallur',
    'Tiruvannamalai', 'Tiruvarur', 'Vellore', 'Viluppuram', 'Virudhunagar'];

  // Turns every <input list="..."> inside root into the styled dropdown (also used for fields in modals).
  function enhance(root) {
  root.querySelectorAll('input[list]').forEach((input) => {
    const dl = document.getElementById(input.getAttribute('list'));
    if (!dl) return;
    const all = Array.from(dl.options).map((o) => o.value || o.textContent).filter(Boolean);
    input.removeAttribute('list');
    input.setAttribute('autocomplete', 'off');

    const id = 'combo' + (++uid);
    const wrap = document.createElement('div');
    wrap.className = 'combo';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'combo-btn';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', 'Show all options');
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    wrap.appendChild(btn);

    const list = document.createElement('ul');
    list.className = 'combo-list';
    list.id = id + '-list';
    list.setAttribute('role', 'listbox');
    wrap.appendChild(list);

    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', list.id);
    input.setAttribute('aria-expanded', 'false');

    let shown = [];
    let active = -1;

    const render = () => {
      const q = input.value.trim().toLowerCase();
      const starts = all.filter((v) => v.toLowerCase().startsWith(q));
      const inner = q ? all.filter((v) => !v.toLowerCase().startsWith(q) && v.toLowerCase().includes(q)) : [];
      shown = starts.concat(inner);
      if (!shown.length) {
        list.innerHTML = '<li class="combo-empty">No matching district</li>';
        active = -1;
        return;
      }
      const cur = input.value.trim().toLowerCase();
      list.innerHTML = shown.map((v, i) => {
        const lo = v.toLowerCase();
        const at = q ? lo.indexOf(q) : -1;
        const label = at >= 0 ? esc(v.slice(0, at)) + '<mark>' + esc(v.slice(at, at + q.length)) + '</mark>' + esc(v.slice(at + q.length)) : esc(v);
        const sel = lo === cur;
        return `<li role="option" id="${id}-o${i}" data-i="${i}" aria-selected="${sel}" class="${sel ? 'sel' : ''}"><span>${label}</span></li>`;
      }).join('');
      if (active >= shown.length) active = shown.length - 1;
      paint();
    };
    const paint = () => {
      list.querySelectorAll('[role=option]').forEach((li) => li.classList.toggle('active', +li.dataset.i === active));
      const a = list.querySelector('.active');
      if (a) { input.setAttribute('aria-activedescendant', a.id); a.scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
    };
    const open = () => {
      if (wrap.classList.contains('open')) return;
      wrap.classList.add('open');
      input.setAttribute('aria-expanded', 'true');
      active = -1;
      render();
      const sel = list.querySelector('.sel');
      if (sel) { active = +sel.dataset.i; paint(); }
    };
    const close = () => {
      wrap.classList.remove('open');
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      active = -1;
    };
    const pick = (i) => {
      if (i < 0 || i >= shown.length) return;
      input.value = shown[i];
      input.classList.remove('invalid');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      close();
    };

    input.addEventListener('focus', open);
    input.addEventListener('click', open);
    input.addEventListener('input', () => { if (!wrap.classList.contains('open')) open(); active = input.value.trim() ? 0 : -1; render(); });
    input.addEventListener('keydown', (e) => {
      const isOpen = wrap.classList.contains('open');
      if (e.key === 'ArrowDown') { e.preventDefault(); if (!isOpen) open(); active = Math.min(shown.length - 1, active + 1); paint(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (!isOpen) open(); active = Math.max(0, active - 1); paint(); }
      else if (e.key === 'Enter' && isOpen && active >= 0) { e.preventDefault(); pick(active); }
      else if (e.key === 'Escape' && isOpen) { e.preventDefault(); close(); }
      else if (e.key === 'Tab' && isOpen) {
        // Tab accepts an exact or single match, then moves on as normal
        const q = input.value.trim().toLowerCase();
        const exact = shown.findIndex((v) => v.toLowerCase() === q);
        if (exact >= 0) pick(exact); else if (q && shown.length === 1) pick(0); else close();
      }
    });
    input.addEventListener('blur', () => {
      // tidy the casing when the typed text matches a district exactly
      const q = input.value.trim().toLowerCase();
      const m = all.find((v) => v.toLowerCase() === q);
      if (m && input.value !== m) input.value = m;
      setTimeout(close, 120);
    });
    list.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus in the input
    list.addEventListener('click', (e) => { const li = e.target.closest('[role=option]'); if (li) pick(+li.dataset.i); });
    list.addEventListener('mousemove', (e) => { const li = e.target.closest('[role=option]'); if (li && +li.dataset.i !== active) { active = +li.dataset.i; paint(); } });
    btn.addEventListener('mousedown', (e) => e.preventDefault());
    btn.addEventListener('click', () => {
      if (wrap.classList.contains('open')) { close(); return; }
      input.focus();
      open();
      // show the full list from the button, whatever has been typed
      const q = input.value;
      input.value = '';
      render();
      input.value = q;
      const sel = all.findIndex((v) => v.toLowerCase() === q.trim().toLowerCase());
      if (sel >= 0) { active = sel; list.querySelectorAll('[role=option]').forEach((li) => { const on = +li.dataset.i === sel; li.classList.toggle('sel', on); li.setAttribute('aria-selected', String(on)); }); paint(); }
    });
    document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) close(); });
  });
  }
  enhance(document);
  window.NxCombo = { enhance, DISTRICTS };
})();
