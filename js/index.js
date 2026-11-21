'use strict';
(function () {
  const signup = $('#signupForm');
  const login = $('#loginForm');

  function showTab(name) {
    $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    signup.classList.toggle('hidden', name !== 'signup');
    login.classList.toggle('hidden', name !== 'login');
  }
  $$('.tab').forEach((t) => t.addEventListener('click', () => showTab(t.dataset.tab)));
  if (location.hash === '#login') showTab('login');

  const showErr = (form, msg) => { const e = $('.form-error', form); e.textContent = msg; e.classList.toggle('hidden', !msg); };
  const today = new Date().toISOString().slice(0, 10);
  $$('input[type=date]').forEach((i) => { i.max = today; i.min = '1995-01-01'; });
  signup.mobile.addEventListener('input', () => { signup.mobile.value = signup.mobile.value.replace(/\D/g, '').slice(0, 10); });

  // already logged in?
  api('/api/me').then(() => {
    const note = document.createElement('div');
    note.className = 'form-error';
    note.style.cssText = 'background:var(--ok-soft);color:var(--ok)';
    note.innerHTML = 'You are already logged in. <a href="dashboard.html" style="color:inherit;text-decoration:underline">Go to your dashboard →</a>';
    $('#auth').prepend(note);
  }).catch(() => {});

  signup.addEventListener('submit', async (e) => {
    e.preventDefault();
    showErr(signup, '');
    const data = Object.fromEntries(new FormData(signup));
    let bad = null;
    for (const el of signup.querySelectorAll('[required]')) {
      const empty = !el.value.trim();
      el.classList.toggle('invalid', empty);
      if (empty && !bad) bad = el;
    }
    if (!bad && !/^[6-9]\d{9}$/.test(data.mobile)) { bad = signup.mobile; bad.classList.add('invalid'); showErr(signup, 'Please enter a valid 10-digit mobile number.'); }
    if (bad) { if (!$('.form-error', signup).textContent) showErr(signup, 'Please fill in all the fields.'); bad.focus(); return; }

    const btn = $('button[type=submit]', signup);
    busy(btn, true, 'Creating your ID…');
    try {
      const r = await api('/api/signup', data);
      showIdCard(r, data.dob);
    } catch (err) { showErr(signup, err.message); }
    finally { busy(btn, false); }
  });
  signup.addEventListener('input', (e) => e.target.classList.remove('invalid'));

  function showIdCard(r, dob) {
    const m = modal(`
      <div class="modal-icon" style="background:var(--ok-soft);color:var(--ok)">✓</div>
      <h2>${r.existing ? 'You are already registered!' : 'Registration successful!'}</h2>
      <p class="muted">${r.existing ? 'We found your earlier registration. Here is your ID number.' : 'Please write down your ID number. You need it with your date of birth to log in.'}</p>
      <div class="id-card">
        <div class="lbl">AGAM Career Navigator · Student ID</div>
        <div class="idno">${esc(r.id)}</div>
        <div class="nm">${esc(r.name)}</div>
      </div>
      <div class="grid-2" style="gap:10px">
        <button class="btn btn-outline" id="copyId">Copy ID</button>
        <button class="btn btn-outline" id="printId">Print / Save</button>
      </div>
      <button class="btn btn-primary btn-block btn-lg" id="goLogin" style="margin-top:10px">Log in & start →</button>
    `);
    $('#copyId', m.el).onclick = () => navigator.clipboard?.writeText(r.id).then(() => toast('ID copied', 'ok'), () => toast(r.id));
    $('#printId', m.el).onclick = () => window.print();
    $('#goLogin', m.el).onclick = async (ev) => {
      busy(ev.currentTarget, true, 'Logging in…');
      try { await api('/api/login', { id: r.id, dob }); location.href = 'dashboard.html'; }
      catch (err) { busy(ev.currentTarget, false); m.close(); showTab('login'); login.id.value = r.id; toast(err.message, 'bad'); }
    };
  }

  login.addEventListener('submit', async (e) => {
    e.preventDefault();
    showErr(login, '');
    const data = Object.fromEntries(new FormData(login));
    if (!data.id.trim() || !data.dob) { showErr(login, 'Enter your ID number and date of birth.'); return; }
    const btn = $('button[type=submit]', login);
    busy(btn, true, 'Logging in…');
    try { await api('/api/login', data); location.href = 'dashboard.html'; }
    catch (err) { showErr(login, err.message); busy(btn, false); }
  });

  $('#findIdLink').addEventListener('click', (e) => {
    e.preventDefault();
    const m = modal(`
      <h2>Find your ID</h2>
      <p class="muted">Enter the mobile number and date of birth used at registration.</p>
      <form id="findForm" novalidate>
        <div class="form-error hidden"></div>
        <div class="field"><label>Mobile number</label><div class="input-group"><span class="prefix">+91</span><input class="input" name="mobile" inputmode="numeric" maxlength="10"></div></div>
        <div class="field"><label>Date of birth</label><input class="input" type="date" name="dob" max="${today}"></div>
        <div id="found"></div>
        <div class="grid-2" style="gap:10px"><button type="button" class="btn btn-ghost" data-close>Close</button><button class="btn btn-primary">Find my ID</button></div>
      </form>`);
    const f = $('#findForm', m.el);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      showErr(f, '');
      const btn = $('.btn-primary', f); busy(btn, true, 'Searching…');
      try {
        const r = await api('/api/find-id', Object.fromEntries(new FormData(f)));
        $('#found', f).innerHTML = r.students.map((s) => `
          <div class="id-card" style="margin:8px 0 14px;padding:16px"><div class="lbl">Student ID</div><div class="idno" style="font-size:1.6rem;margin:2px 0 6px">${esc(s.id)}</div><div class="nm">${esc(s.name)}</div>
          <button type="button" class="btn btn-sm" style="background:#fff;color:var(--brand);margin-top:10px" data-use="${esc(s.id)}">Use this ID</button></div>`).join('');
        $$('[data-use]', f).forEach((b) => b.onclick = () => { m.close(); showTab('login'); login.id.value = b.dataset.use; login.dob.value = f.dob.value; });
      } catch (err) { showErr(f, err.message); }
      finally { busy(btn, false); }
    });
  });
})();
