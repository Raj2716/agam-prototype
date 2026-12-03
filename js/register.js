'use strict';
(function () {
  const BOARDS = {
    state: { name: 'State Board', icon: '🏫', sub: 'State Board registration' },
    cbse: { name: 'CBSE', icon: '📘', sub: 'CBSE registration' },
    intl: { name: 'International Curriculum', icon: '🌐', sub: 'Cambridge IGCSE / IB MYP registration' },
  };
  const board = new URLSearchParams(location.search).get('board');
  if (!BOARDS[board]) { $('#boardStep').classList.remove('hidden'); return; }

  const B = BOARDS[board];
  document.title = `${B.name} Registration — Nxpath Career Navigator`;
  $('#formStep').classList.remove('hidden');
  $('#boardPill').textContent = `${B.icon} ${B.name}`;
  $('#formTitle').textContent = `${B.name} — create your profile`;
  $('#formSub').textContent = 'All fields are required. You will receive a unique User ID after registering.';

  const f = $('#signupForm');
  const showErr = (msg) => { const e = $('.form-error', f); e.textContent = msg; e.classList.toggle('hidden', !msg); if (msg) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
  const today = new Date().toISOString().slice(0, 10);
  f.dob.max = today; f.dob.min = '1995-01-01';
  f.mobile.addEventListener('input', () => { f.mobile.value = f.mobile.value.replace(/\D/g, '').slice(0, 10); });
  f.grade.addEventListener('change', () => $('#seniorNote').classList.toggle('hidden', !['11', '12'].includes(f.grade.value)));
  $('.pw-toggle', f).onclick = (e) => { const show = f.password.type === 'password'; f.password.type = f.password2.type = show ? 'text' : 'password'; e.currentTarget.textContent = show ? 'Hide' : 'Show'; };
  f.addEventListener('input', (e) => e.target.classList.remove('invalid'));

  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    showErr('');
    const data = Object.fromEntries(new FormData(f));
    let bad = null;
    for (const el of f.querySelectorAll('[required]')) { const empty = !el.value.trim(); el.classList.toggle('invalid', empty); if (empty && !bad) bad = el; }
    if (bad) { showErr('Please fill in all the fields.'); bad.focus(); return; }
    if (!/^[6-9]\d{9}$/.test(data.mobile)) { f.mobile.classList.add('invalid'); showErr("Please enter a valid 10-digit parent's mobile number."); f.mobile.focus(); return; }
    data.email = data.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) { f.email.classList.add('invalid'); showErr("Please enter a valid parent's email address."); f.email.focus(); return; }
    if (data.password.length < 6) { f.password.classList.add('invalid'); showErr('Password must be at least 6 characters.'); f.password.focus(); return; }
    if (data.password !== data.password2) { f.password2.classList.add('invalid'); showErr('The two passwords do not match.'); f.password2.focus(); return; }
    delete data.password2;
    data.board = board;

    const btn = $('button[type=submit]', f);
    busy(btn, true, 'Creating your User ID…');
    try {
      const r = await api('/api/signup', data);
      showIdCard(r, data.password);
    } catch (err) { showErr(err.message); }
    finally { busy(btn, false); }
  });

  function showIdCard(r, password) {
    const m = modal(`
      <div class="modal-icon" style="background:var(--ok-soft);color:var(--ok)">✓</div>
      <h2>${r.existing ? 'You are already registered!' : 'Registration successful!'}</h2>
      <p class="muted">${r.existing ? 'We found your earlier registration. Log in with this User ID and the password you created then.' : 'Please write down your User ID. You need it with your password to log in.'}</p>
      <div class="id-card">
        <div class="lbl">Nxpath Career Navigator · User ID</div>
        <div class="idno">${esc(r.id)}</div>
        <div class="nm">${esc(r.name)} · ${esc(B.name)}</div>
      </div>
      ${r.questionnaire ? `<p class="small muted" style="margin-top:-6px">Your assessment: <b>${esc(r.questionnaire)}</b></p>` : ''}
      ${!r.existing && r.fee ? `<div class="note" style="margin-bottom:14px;text-align:left"><span>₹</span><span><b>Next step:</b> pay the test fee of <b>₹${esc(r.fee)}</b> by UPI to unlock your assessment.</span></div>` : ''}
      <div class="grid-2" style="gap:10px">
        <button class="btn btn-outline" id="copyId">Copy User ID</button>
        <button class="btn btn-outline" id="printId">Print / Save</button>
      </div>
      <button class="btn btn-primary btn-block btn-lg" id="goLogin" style="margin-top:10px">${r.existing ? 'Go to login →' : r.fee ? 'Continue to payment →' : 'Log in &amp; continue →'}</button>
    `);
    $('#copyId', m.el).onclick = () => navigator.clipboard?.writeText(r.id).then(() => toast('User ID copied', 'ok'), () => toast(r.id));
    $('#printId', m.el).onclick = () => window.print();
    $('#goLogin', m.el).onclick = async (ev) => {
      if (r.existing) { location.href = 'login.html?id=' + encodeURIComponent(r.id); return; }
      busy(ev.currentTarget, true, 'Logging in…');
      try { await api('/api/login', { id: r.id, password }); location.href = 'dashboard.html'; }
      catch (err) { location.href = 'login.html?id=' + encodeURIComponent(r.id); }
    };
  }
})();
