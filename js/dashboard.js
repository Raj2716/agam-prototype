'use strict';
(async function () {
  let me;
  try { me = await api('/api/me'); }
  catch (e) { location.href = 'login.html'; return; }
  const p = me.profile, a = me.attempt;
  const senior = p.questionnaire === 'senior';

  $('#idBadge').textContent = 'ID ' + p.id;
  $('#greet').textContent = greeting() + ',';
  $('#title').textContent = p.name;
  $('#logout').onclick = async () => { await api('/api/logout', {}).catch(() => {}); location.href = 'index.html'; };

  const statusBadge = a.status === 'submitted'
    ? (a.locked ? (a.payment.status === 'pending' ? '<span class="badge warn">Payment under verification</span>' : '<span class="badge warn">Payment due</span>') : '<span class="badge ok">Completed</span>')
    : a.status === 'in_progress' ? '<span class="badge warn">In progress</span>' : '<span class="badge">Not started</span>';
  $('#profile').innerHTML = `
    <div class="avatar">${esc(p.name.trim()[0] || '?')}</div>
    <h3 style="margin-bottom:2px">${esc(p.name)}</h3>
    <div class="muted small" style="margin-bottom:14px">User ID <b style="color:var(--brand);letter-spacing:.05em">${esc(p.id)}</b></div>
    <div class="profile-rows">
    ${row('Board', p.boardName)}${row('Grade', p.grade)}${row('School', p.school)}${row('District', p.district)}
    ${row('Date of birth', fmtDate(p.dob))}${row('Parent', p.parentName)}${row("Parent's mobile", p.mobile)}${row("Parent's email", p.email || '—')}
    ${row('Assessment', p.questionnaireTitle)}
    ${row('Status', statusBadge, true)}
    </div>`;

  const main = $('#main');

  // ---------- Result Card ----------
  if (a.status === 'submitted' && a.result) {
    $('.dash-grid').classList.add('done');
    $('#headActions').innerHTML = `<button class="btn btn-outline" onclick="window.print()">⬇ Download / Print Result Card</button>`;
    main.innerHTML = renderReport(a.result, { name: p.name.split(' ')[0] });
    animateReport(main);
    const flag = sessionStorage.getItem('nxpath_just_submitted') || sessionStorage.getItem('nxpath_just_paid');
    if (flag) { sessionStorage.removeItem('nxpath_just_submitted'); sessionStorage.removeItem('nxpath_just_paid'); toast('Here is your Result Card!', 'ok'); }
    return;
  }

  // ---------- Payment (result locked) ----------
  if (a.status === 'submitted' && a.locked) {
    if (sessionStorage.getItem('nxpath_just_submitted')) { sessionStorage.removeItem('nxpath_just_submitted'); toast('Assessment submitted successfully!', 'ok'); }
    renderPayment();
    return;
  }

  // ---------- Start / resume ----------
  const resume = a.status === 'in_progress';
  const answered = resume ? Object.keys(a.answers || {}).length : 0;
  const total = senior ? 120 : 100;
  main.innerHTML = `
    <div class="card start-card">
      <span class="badge brand">${resume ? 'Resume assessment' : 'Ready when you are'}</span>
      <h2 style="font-size:1.8rem;margin-top:14px">${resume ? `You've answered ${answered} of ${total} questions` : esc(p.questionnaireTitle)}</h2>
      <p class="muted">${senior
        ? '100 questions in 5 dimensions, plus a short Student Information section at the start and a Reflection &amp; Future Preferences section at the end.'
        : '100 questions in 5 sections.'} Most questions have no right or wrong answer — answer honestly based on your own thoughts and interests.</p>
      ${resume ? `<div class="bar" style="height:10px;margin:8px 0 4px"><i class="positive" style="width:${Math.round(answered / total * 100)}%"></i></div>` : ''}
      <div class="rules">
        <div class="rule"><div class="rule-ic">⏱</div><div><b>${me.examMinutes ? me.examMinutes + ' minutes' : (senior ? 'About 40–50 minutes' : 'About 30–40 minutes')}</b><span>${me.examMinutes ? 'Auto-submits when time is up' : "No time limit — don't rush"}</span></div></div>
        <div class="rule"><div class="rule-ic">💾</div><div><b>Auto-saved</b><span>Your answers are saved as you go</span></div></div>
        <div class="rule warn"><div class="rule-ic">⛶</div><div><b>Stay on this screen</b><span>The test opens in full screen</span></div></div>
        <div class="rule warn"><div class="rule-ic">⚠</div><div><b>No tab switching</b><span>After ${a.maxViolations || 3} warnings the test is submitted automatically</span></div></div>
      </div>
      ${me.payment && me.payment.fee ? `<div class="note" style="margin-bottom:18px"><span>₹</span><span>After you submit, complete the payment of <b>₹${esc(me.payment.fee)}</b> by UPI / GPay / Paytm to unlock your Result Card.</span></div>` : ''}
      <label class="check"><input type="checkbox" id="agree"> I will answer on my own, stay on this screen and not switch tabs or apps during the assessment.</label>
      <button class="btn btn-primary btn-lg" id="start" disabled>${resume ? 'Resume assessment →' : 'Start assessment →'}</button>
    </div>`;
  $('#agree').onchange = (e) => { $('#start').disabled = !e.target.checked; };
  $('#start').onclick = () => { location.href = 'exam.html'; };

  function renderPayment() {
    const pay = a.payment, cfg = me.payment || {};
    if (pay.status === 'pending') {
      main.innerHTML = `
        <div class="card pay-card">
          <span class="badge warn">Payment under verification</span>
          <h2 style="font-size:1.6rem;margin-top:14px">Thank you! We're verifying your payment.</h2>
          <p class="muted">Your ${esc(pay.method || 'UPI')} reference <b>${esc(pay.ref || '')}</b> has been received. Your Result Card will unlock here as soon as the payment is verified.</p>
          <button class="btn btn-primary" onclick="location.reload()">Check again</button>
        </div>`;
      return;
    }
    const upiLink = cfg.upiId ? `upi://pay?pa=${encodeURIComponent(cfg.upiId)}&pn=${encodeURIComponent(cfg.upiName || 'Nxpath')}&am=${encodeURIComponent(cfg.fee)}&cu=INR&tn=${encodeURIComponent('Result Card ' + p.id)}` : '';
    main.innerHTML = `
      <div class="card pay-card">
        <span class="badge ok">✓ Assessment submitted</span>
        <h2 style="font-size:1.6rem;margin-top:14px">Unlock your Result Card</h2>
        <p class="muted">Complete the payment to view your Career Discovery Scorecard — dimension-wise scores, top interest areas, reasoning profile and suggested pathways.</p>
        <div class="small muted" style="font-weight:700">Amount</div>
        <div class="pay-amount">₹${esc(cfg.fee)}</div>
        <div class="small muted" style="font-weight:700;margin-top:16px">Pay using</div>
        <div class="pay-methods">
          ${['UPI', 'GPay', 'Paytm', 'PhonePe'].map((m, i) => `<button type="button" class="pay-method ${i === 0 ? 'sel' : ''}" data-m="${m}">${m}</button>`).join('')}
        </div>
        ${cfg.upiId ? `
          <div class="upi-box"><span>UPI ID: <span style="color:var(--brand)">${esc(cfg.upiId)}</span></span><button type="button" class="btn btn-outline btn-sm" id="copyUpi">Copy</button></div>
          <a class="btn btn-accent btn-block btn-lg" style="margin-top:12px" href="${esc(upiLink)}" id="upiApp">Pay ₹${esc(cfg.fee)} with a UPI app</a>
          <p class="small muted" style="margin:8px 0 0">On a phone this opens GPay / Paytm / PhonePe. On a computer, pay to the UPI ID above from your phone.</p>` : ''}
        <form id="payForm" novalidate style="margin-top:20px">
          <div class="form-error hidden"></div>
          <div class="field"><label>Transaction / UTR reference number</label><input class="input" name="ref" maxlength="35" placeholder="Shown in your payment app after paying" autocomplete="off"></div>
          <button class="btn btn-primary btn-block btn-lg" type="submit">I have paid — unlock my Result Card</button>
        </form>
      </div>`;
    let method = 'UPI';
    $$('.pay-method', main).forEach((b) => b.onclick = () => { method = b.dataset.m; $$('.pay-method', main).forEach((x) => x.classList.toggle('sel', x === b)); });
    const cu = $('#copyUpi'); if (cu) cu.onclick = () => navigator.clipboard?.writeText(cfg.upiId).then(() => toast('UPI ID copied', 'ok'), () => toast(cfg.upiId));
    const f = $('#payForm');
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('.form-error', f); err.classList.add('hidden');
      const btn = $('button[type=submit]', f); busy(btn, true, 'Submitting…');
      try {
        const r = await api('/api/payment', { method, ref: f.ref.value });
        if (r.attempt.result) sessionStorage.setItem('nxpath_just_paid', '1');
        location.reload();
      } catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); busy(btn, false); }
    });
  }

  function row(k, v, raw) { return `<div class="profile-row"><span>${k}</span><span>${raw ? v : esc(v)}</span></div>`; }
  function greeting() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
})();
