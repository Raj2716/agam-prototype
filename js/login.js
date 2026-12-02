'use strict';
(function () {
  const login = $('#loginForm');
  const showErr = (form, msg) => { const e = $('.form-error', form); e.textContent = msg; e.classList.toggle('hidden', !msg); };
  const today = new Date().toISOString().slice(0, 10);
  const pre = new URLSearchParams(location.search).get('id');
  if (pre) { login.id.value = pre; login.password.focus(); }
  $('.pw-toggle', login).onclick = (e) => { const show = login.password.type === 'password'; login.password.type = show ? 'text' : 'password'; e.currentTarget.textContent = show ? 'Hide' : 'Show'; };

  api('/api/me').then(() => {
    const note = document.createElement('div');
    note.className = 'form-error';
    note.style.cssText = 'background:var(--ok-soft);color:var(--ok)';
    note.innerHTML = 'You are already logged in. <a href="dashboard.html" style="color:inherit;text-decoration:underline">Go to your dashboard →</a>';
    $('#auth').prepend(note);
  }).catch(() => {});

  login.addEventListener('submit', async (e) => {
    e.preventDefault();
    showErr(login, '');
    const data = Object.fromEntries(new FormData(login));
    if (!data.id.trim() || !data.password) { showErr(login, 'Enter your User ID and password.'); return; }
    const btn = $('button[type=submit]', login);
    busy(btn, true, 'Logging in…');
    try { await api('/api/login', data); location.href = 'dashboard.html'; }
    catch (err) { showErr(login, err.message); busy(btn, false); }
  });

  function openFind() {
    const m = modal(`
      <h2>Find your User ID</h2>
      <p class="muted">Enter the parent's mobile number and the student's date of birth used at registration.</p>
      <form id="findForm" novalidate>
        <div class="form-error hidden"></div>
        <div class="field"><label>Parent's mobile number</label><div class="input-group"><span class="prefix">+91</span><input class="input" name="mobile" inputmode="numeric" maxlength="10"></div></div>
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
          <div class="id-card" style="margin:8px 0 14px;padding:16px"><div class="lbl">User ID</div><div class="idno" style="font-size:1.6rem;margin:2px 0 6px">${esc(s.id)}</div><div class="nm">${esc(s.name)}</div>
          <button type="button" class="btn btn-sm" style="background:#fff;color:var(--brand);margin-top:10px" data-use="${esc(s.id)}">Use this ID</button></div>`).join('');
        $$('[data-use]', f).forEach((b) => b.onclick = () => { m.close(); login.id.value = b.dataset.use; login.password.focus(); });
      } catch (err) { showErr(f, err.message); }
      finally { busy(btn, false); }
    });
  }
  $('#findIdLink').addEventListener('click', (e) => { e.preventDefault(); openFind(); });
  if (location.hash === '#find') openFind();
})();
