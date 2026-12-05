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
        <div class="field"><label>Student's date of birth</label><input class="input" type="date" name="dob" max="${today}"></div>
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

  // Forgot password: step 1 asks for the User ID and emails a code to the parent; step 2 takes the code and a new password.
  function openReset() {
    const m = modal(`
      <h2>Reset your password</h2>
      <form id="codeForm" novalidate>
        <p class="muted">Enter your User ID. We'll email a 6-digit code to the parent's email address saved at registration.</p>
        <div class="form-error hidden"></div>
        <div class="field"><label>User ID</label><input class="input" name="id" placeholder="e.g. NXP2612345" autocapitalize="characters" style="text-transform:uppercase;letter-spacing:.06em;font-weight:700"></div>
        <div class="grid-2" style="gap:10px"><button type="button" class="btn btn-ghost" data-close>Close</button><button class="btn btn-primary">Send code</button></div>
        <p class="small muted" style="margin:14px 0 0">No access to that email? <a href="contact.html#enquiry">Contact us</a> and we'll reset it for you.</p>
      </form>
      <form id="newPwForm" class="hidden" novalidate>
        <p class="muted" id="sentTo"></p>
        <div class="form-error hidden"></div>
        <div class="field"><label>6-digit code</label><input class="input" name="code" inputmode="numeric" maxlength="6" autocomplete="one-time-code" style="letter-spacing:.3em;font-weight:700;font-size:1.2rem"></div>
        <div class="field"><label>New password</label>
          <div class="pw-wrap"><input class="input" type="password" name="password" minlength="6" maxlength="64" autocomplete="new-password"><button type="button" class="pw-toggle">Show</button></div>
          <span class="hint">At least 6 characters</span></div>
        <div class="field"><label>Confirm new password</label><input class="input" type="password" name="password2" maxlength="64" autocomplete="new-password"></div>
        <div class="grid-2" style="gap:10px"><button type="button" class="btn btn-ghost" data-close>Close</button><button class="btn btn-primary">Set new password</button></div>
        <p class="small muted" style="margin:14px 0 0">Didn't get it? Check the spam folder, or <a href="#" id="resendCode">send a new code</a>.</p>
      </form>`);
    const cf = $('#codeForm', m.el), pf = $('#newPwForm', m.el);
    let id = '';
    cf.id.value = login.id.value.trim();
    (cf.id.value ? cf.querySelector('.btn-primary') : cf.id).focus();

    async function sendCode(btn, errForm) {
      showErr(errForm, '');
      busy(btn, true, 'Sending…');
      try {
        const r = await api('/api/forgot-password', { id });
        $('#sentTo', m.el).innerHTML = `We've sent a code to <b>${esc(r.email)}</b>. It works for ${r.minutes} minutes.`
          + (r.demoCode ? `<br><span class="badge brand" style="margin-top:6px">Prototype: no email is sent. Your code is ${esc(r.demoCode)}</span>` : '');
        cf.classList.add('hidden'); pf.classList.remove('hidden'); pf.code.focus();
        return true;
      } catch (err) { showErr(errForm, err.message); return false; }
      finally { busy(btn, false); }
    }
    cf.addEventListener('submit', (ev) => {
      ev.preventDefault();
      id = cf.id.value.trim().toUpperCase().replace(/\s/g, '');
      if (!id) { showErr(cf, 'Enter your User ID.'); return; }
      sendCode($('.btn-primary', cf), cf);
    });
    $('#resendCode', m.el).onclick = async (ev) => {
      ev.preventDefault();
      if (await sendCode($('.btn-primary', pf), pf)) { const s = $('#sentTo', m.el); s.innerHTML = 'New code sent. ' + s.innerHTML.replace("We've sent a code", 'It went'); }
    };
    $('.pw-toggle', pf).onclick = (e) => { const show = pf.password.type === 'password'; pf.password.type = show ? 'text' : 'password'; e.currentTarget.textContent = show ? 'Hide' : 'Show'; };
    pf.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      showErr(pf, '');
      const code = pf.code.value.replace(/\D/g, ''), password = pf.password.value;
      if (code.length !== 6) { showErr(pf, 'Enter the 6-digit code from the email.'); return; }
      if (password.length < 6) { showErr(pf, 'Password must be at least 6 characters.'); return; }
      if (password !== pf.password2.value) { showErr(pf, 'The two passwords do not match.'); return; }
      const btn = $('.btn-primary', pf); busy(btn, true, 'Saving…');
      try { await api('/api/reset-password', { id, code, password }); location.href = 'dashboard.html'; }
      catch (err) { showErr(pf, err.message); busy(btn, false); }
    });
  }
  $('#resetPwLink').addEventListener('click', (e) => { e.preventDefault(); openReset(); });
  if (location.hash === '#reset') openReset();
})();
