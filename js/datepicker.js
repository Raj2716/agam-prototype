'use strict';
// Modern date picker that replaces the browser's own calendar on every
// <input type="date">, including ones added later (modals). The original
// input stays in the form as a hidden field holding YYYY-MM-DD, so form code
// that reads input.value, min and max keeps working. Students can also type
// the date as DD-MM-YYYY. Keyboard: arrows move, Enter picks, Esc closes.
(function () {
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
  const parseIso = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null; };
  const toText = (s) => { const p = parseIso(s); return p ? `${pad(p.d)}-${pad(p.m + 1)}-${p.y}` : ''; };
  const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
  const todayIso = () => { const t = new Date(); return iso(t.getFullYear(), t.getMonth(), t.getDate()); };
  const ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M7.5 13.5h.01M12 13.5h.01M16.5 13.5h.01M7.5 17h.01M12 17h.01"/></svg>';
  const ARROW = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

  let openPicker = null;

  function enhance(input) {
    if (input.dataset.dp) return;
    input.dataset.dp = '1';
    const wrap = document.createElement('div');
    wrap.className = 'dp';
    input.parentNode.insertBefore(wrap, input);
    const text = document.createElement('input');
    text.className = input.className + ' dp-text';
    text.type = 'text';
    text.inputMode = 'numeric';
    text.autocomplete = 'off';
    text.placeholder = 'DD-MM-YYYY';
    text.maxLength = 10;
    text.setAttribute('aria-haspopup', 'dialog');
    if (input.id) { text.id = input.id; input.removeAttribute('id'); }
    const label = wrap.closest('.field')?.querySelector('label');
    if (label) text.setAttribute('aria-label', label.textContent.replace('*', '').trim());
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dp-btn';
    btn.setAttribute('aria-label', 'Open calendar');
    btn.innerHTML = ICON;
    wrap.append(text, btn);
    input.type = 'hidden';
    wrap.appendChild(input);
    text.value = toText(input.value);
    input.focus = () => text.focus();
    // code that sets input.value itself can fire a "sync" event to refresh the shown date
    input.addEventListener('sync', () => { text.value = toText(input.value); text.classList.remove('invalid'); });

    // mirror the red "invalid" outline that form code puts on the original input
    new MutationObserver(() => text.classList.toggle('invalid', input.classList.contains('invalid'))).observe(input, { attributes: true, attributeFilter: ['class'] });

    const limits = () => ({ min: input.min || '', max: input.max || '' });
    const allowed = (s) => { const { min, max } = limits(); return (!min || s >= min) && (!max || s <= max); };
    const set = (val) => {
      input.value = val;
      text.value = toText(val);
      text.classList.remove('invalid');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    text.addEventListener('input', () => {
      let digits = text.value.replace(/\D/g, '').slice(0, 8);
      let out = digits.slice(0, 2);
      if (digits.length > 2) out += '-' + digits.slice(2, 4);
      if (digits.length > 4) out += '-' + digits.slice(4);
      text.value = out;
      const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(out);
      let val = '';
      if (m) {
        const d = +m[1], mo = +m[2] - 1, y = +m[3];
        if (mo >= 0 && mo < 12 && d >= 1 && d <= daysIn(y, mo) && allowed(iso(y, mo, d))) val = iso(y, mo, d);
      }
      if (input.value !== val) { input.value = val; input.dispatchEvent(new Event('change', { bubbles: true })); }
      if (openPicker && openPicker.input === input && val) openPicker.show(val);
    });
    text.addEventListener('blur', () => {
      if (text.value && !input.value) text.classList.add('invalid');
    });
    text.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || (e.key === 'Enter' && !openPicker)) { e.preventDefault(); open(); }
      else if (e.key === 'Escape' && openPicker) { e.preventDefault(); close(); }
    });
    text.addEventListener('click', () => { if (!openPicker) open(); });
    btn.addEventListener('click', () => (openPicker && openPicker.input === input ? close() : open()));

    function open() { close(); openPicker = picker(input, text, wrap, set, allowed, limits); }
  }

  function close() { if (openPicker) { openPicker.destroy(); openPicker = null; } }

  function picker(input, text, wrap, set, allowed, limits) {
    const pop = document.createElement('div');
    pop.className = 'dp-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Choose a date');
    document.body.appendChild(pop);
    wrap.classList.add('open');

    const sel = parseIso(input.value);
    const { min, max } = limits();
    const span = min && max ? (+max.slice(0, 4)) - (+min.slice(0, 4)) : 0;
    const start = sel || (span > 5 ? { y: +max.slice(0, 4) - 14, m: 0, d: 1 } : parseIso(allowed(todayIso()) ? todayIso() : (min || max || todayIso())));
    let view = sel || span <= 5 ? 'days' : 'years';
    let y = start.y, m = start.m, focus = sel ? input.value : null, yearPage = y - (y % 12);

    function render() {
      const minY = min ? +min.slice(0, 4) : 1900, maxY = max ? +max.slice(0, 4) : 2100;
      let head, body;
      if (view === 'years') {
        head = `${yearPage} – ${yearPage + 11}`;
        body = '<div class="dp-grid dp-grid-3">' + Array.from({ length: 12 }, (_, i) => yearPage + i).map((yy) =>
          `<button type="button" class="dp-cell${sel && yy === sel.y ? ' sel' : ''}${yy === new Date().getFullYear() ? ' now' : ''}" data-year="${yy}" ${yy < minY || yy > maxY ? 'disabled' : ''}>${yy}</button>`).join('') + '</div>';
      } else if (view === 'months') {
        head = String(y);
        body = '<div class="dp-grid dp-grid-3">' + MONTHS.map((name, i) => {
          const off = (min && iso(y, i, daysIn(y, i)) < min) || (max && iso(y, i, 1) > max);
          return `<button type="button" class="dp-cell${sel && sel.y === y && sel.m === i ? ' sel' : ''}" data-month="${i}" ${off ? 'disabled' : ''}>${name.slice(0, 3)}</button>`;
        }).join('') + '</div>';
      } else {
        head = `${MONTHS[m]} ${y}`;
        const first = (new Date(y, m, 1).getDay() + 6) % 7;
        const t = todayIso();
        let cells = DAYS.map((d) => `<span class="dp-dow">${d}</span>`).join('');
        for (let i = 0; i < first; i++) cells += '<span></span>';
        for (let d = 1; d <= daysIn(y, m); d++) {
          const v = iso(y, m, d);
          cells += `<button type="button" class="dp-day${v === input.value ? ' sel' : ''}${v === t ? ' now' : ''}" data-day="${v}" tabindex="${v === (focus || '') ? 0 : -1}" ${allowed(v) ? '' : 'disabled'} aria-label="${d} ${MONTHS[m]} ${y}">${d}</button>`;
        }
        body = '<div class="dp-grid dp-grid-7">' + cells + '</div>';
      }
      pop.innerHTML = `
        <div class="dp-head">
          <button type="button" class="dp-nav" data-nav="-1" aria-label="Previous">${ARROW('m15 18-6-6 6-6')}</button>
          <button type="button" class="dp-title" data-up aria-label="Change ${view === 'days' ? 'month and year' : 'view'}">${head}${view !== 'years' ? ARROW('m6 9 6 6 6-6') : ''}</button>
          <button type="button" class="dp-nav" data-nav="1" aria-label="Next">${ARROW('m9 18 6-6-6-6')}</button>
        </div>
        <div class="dp-body dp-${view}">${body}</div>
        <div class="dp-foot">
          <button type="button" class="dp-link" data-clear>Clear</button>
          ${span <= 5 && allowed(todayIso()) ? '<button type="button" class="dp-link dp-today" data-today>Today</button>' : ''}
        </div>`;
      place();
    }

    function place() {
      const r = text.getBoundingClientRect();
      const w = Math.min(320, window.innerWidth - 24);
      pop.style.width = w + 'px';
      const left = Math.max(12, Math.min(r.left, window.innerWidth - w - 12));
      const h = pop.offsetHeight;
      const below = window.innerHeight - r.bottom;
      const top = below < h + 16 && r.top > h + 16 ? r.top - h - 8 : r.bottom + 8;
      pop.style.left = left + 'px';
      pop.style.top = Math.max(12, Math.min(top, window.innerHeight - h - 12)) + 'px';
    }

    pop.addEventListener('mousedown', (e) => e.preventDefault());
    pop.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.nav) {
        const d = +b.dataset.nav;
        if (view === 'years') yearPage += 12 * d;
        else if (view === 'months') y += d;
        else { m += d; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } }
      } else if ('up' in b.dataset) { view = view === 'days' ? 'months' : 'years'; yearPage = y - (y % 12); }
      else if (b.dataset.year) { y = +b.dataset.year; view = 'months'; }
      else if (b.dataset.month) { m = +b.dataset.month; view = 'days'; }
      else if (b.dataset.day) { set(b.dataset.day); close(); text.focus(); return; }
      else if ('today' in b.dataset) { set(todayIso()); close(); text.focus(); return; }
      else if ('clear' in b.dataset) { set(''); close(); text.focus(); return; }
      render();
    });
    pop.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); text.focus(); return; }
      const cur = e.target.closest('[data-day]');
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (cur && step) {
        e.preventDefault();
        const p = parseIso(cur.dataset.day);
        const dt = new Date(p.y, p.m, p.d + step);
        y = dt.getFullYear(); m = dt.getMonth(); focus = iso(y, m, dt.getDate());
        render();
        pop.querySelector(`[data-day="${focus}"]`)?.focus();
      }
    });
    const onDoc = (e) => { if (!pop.contains(e.target) && !wrap.contains(e.target)) close(); };
    const onMove = () => place();
    document.addEventListener('mousedown', onDoc, true);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    render();

    return {
      input,
      show(val) { const p = parseIso(val); y = p.y; m = p.m; view = 'days'; render(); },
      destroy() {
        pop.remove(); wrap.classList.remove('open');
        document.removeEventListener('mousedown', onDoc, true);
        window.removeEventListener('resize', onMove);
        window.removeEventListener('scroll', onMove, true);
      },
    };
  }

  const scan = (root) => root.querySelectorAll && root.querySelectorAll('input[type=date]').forEach(enhance);
  scan(document);
  new MutationObserver((list) => list.forEach((r) => r.addedNodes.forEach((n) => { if (n.nodeType === 1) { if (n.matches('input[type=date]')) enhance(n); else scan(n); } })))
    .observe(document.body, { childList: true, subtree: true });
  // a modal closing removes its fields; drop a picker left open for them
  new MutationObserver(() => { if (openPicker && !document.body.contains(openPicker.input)) close(); }).observe(document.body, { childList: true });
  window.NxDate = { enhance };
})();
