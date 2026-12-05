'use strict';
(async function () {
  let me;
  try { me = await api('/api/me'); }
  catch (e) { location.href = 'login.html'; return; }
  const p = me.profile, a = me.attempt, acc = me.access || { canStart: true, reason: 'ok' }, pay = me.payment || {}, batch = me.batch;
  const senior = p.questionnaire === 'senior';
  const school = p.source === 'school';
  const skew = (me.serverNow || Date.now()) - Date.now(); // server clock minus this device's clock
  const serverNow = () => Date.now() + skew;

  $('#idBadge').textContent = 'ID ' + p.id;
  $('#greet').textContent = greeting() + ',';
  $('#title').textContent = p.name;
  $('#logout').onclick = async () => { await api('/api/logout', {}).catch(() => {}); location.href = 'index.html'; };

  const statusBadge = a.status === 'submitted' ? '<span class="badge ok">Completed</span>'
    : a.status === 'in_progress' ? '<span class="badge warn">In progress</span>'
    : acc.reason === 'verifying' ? '<span class="badge warn">Payment under verification</span>'
    : acc.reason === 'pay' || acc.reason === 'rejected' ? '<span class="badge bad">Payment due</span>'
    : acc.reason === 'school_unpaid' ? '<span class="badge warn">Waiting for school</span>'
    : acc.reason === 'not_open' ? '<span class="badge">Opens soon</span>'
    : acc.reason === 'closed' ? '<span class="badge bad">Window closed</span>'
    : '<span class="badge">Not started</span>';
  $('#profile').innerHTML = `
    <div class="avatar">${esc(p.name.trim()[0] || '?')}</div>
    <h3 style="margin-bottom:2px">${esc(p.name)}</h3>
    <div class="muted small" style="margin-bottom:14px">User ID <b style="color:var(--brand);letter-spacing:.05em">${esc(p.id)}</b></div>
    <div class="profile-rows">
    ${row('Board', p.boardName)}${row('Grade', p.grade)}${row('School', p.school)}${row('District', p.district)}
    ${row('Date of birth', fmtDate(p.dob))}${row('Parent', p.parentName)}${row("Parent's mobile", p.mobile)}${row("Parent's email", p.email || '—')}
    ${row('Assessment', p.questionnaireTitle)}
    ${school ? row('Registered by', 'Your school') : pay.required ? row('Test fee', pay.status === 'paid' ? `<span class="badge ok">Paid</span>` : `₹${esc(pay.fee)}`, true) : ''}
    ${school && batch ? row('Test window', `${fmtWhen(batch.windowStart)} – ${fmtTime(batch.windowEnd)}`) : ''}
    ${row('Status', statusBadge, true)}
    </div>
    ${a.status === 'submitted' ? '<div class="fb-box" id="fbBox"></div>' : ''}`;

  const main = $('#main');

  // ---------- Result Card ----------
  if (a.status === 'submitted' && a.result) {
    $('.dash-grid').classList.add('done');
    $('#headActions').innerHTML = `<button class="btn btn-outline" id="printCard">⬇ Download / Print Result Card</button>`;
    $('#printCard').onclick = () => window.print(); // the site's security policy blocks inline onclick="…"
    main.innerHTML = renderReport(a.result, { name: p.name.split(' ')[0] });
    animateReport(main);
    renderFeedbackBox();
    if (sessionStorage.getItem('nxpath_just_submitted')) {
      sessionStorage.removeItem('nxpath_just_submitted'); toast('Here is your Result Card!', 'ok');
      if (!me.feedback) setTimeout(() => openFeedback(true), 1800); // ask once, right after the test
    } else if (location.hash === '#feedback') openFeedback(false);
    return;
  }

  // ---------- before the test: payment / waiting / school window ----------
  if (a.status !== 'in_progress' && !acc.canStart) {
    if (acc.reason === 'pay' || acc.reason === 'rejected') return renderPayment();
    if (acc.reason === 'verifying') return renderVerifying();
    return renderWindow();
  }

  // ---------- Start / resume ----------
  const resume = a.status === 'in_progress';
  const answered = resume ? Object.keys(a.answers || {}).length : 0;
  const total = senior ? 120 : 100;
  const closes = school && batch ? batch.windowEnd : null;
  main.innerHTML = `
    <div class="card start-card">
      ${!school && pay.required ? steps(3) : ''}
      <span class="badge brand">${resume ? 'Resume assessment' : 'Ready when you are'}</span>
      <h2 style="font-size:1.8rem;margin-top:14px">${resume ? `You've answered ${answered} of ${total} questions` : esc(p.questionnaireTitle)}</h2>
      <p class="muted">${senior
        ? '100 questions in 5 dimensions, plus a short Student Information section at the start and a Reflection &amp; Future Preferences section at the end.'
        : '100 questions in 5 sections.'} Most questions have no right or wrong answer — answer honestly based on your own thoughts and interests.</p>
      ${resume ? `<div class="bar" style="height:10px;margin:8px 0 4px"><i class="positive" style="width:${Math.round(answered / total * 100)}%"></i></div>` : ''}
      ${closes ? `<div class="note window-note" style="margin:14px 0 4px"><span>⏰</span><span>Your school's test window closes at <b>${fmtTime(closes)}</b> (<b id="closeLeft">${left(closes - serverNow())}</b> left). Anything unfinished is submitted automatically at that time.</span></div>` : ''}
      <div class="rules">
        <div class="rule"><div class="rule-ic">⏱</div><div><b>${me.examMinutes ? me.examMinutes + ' minutes' : (senior ? 'About 40–50 minutes' : 'About 30–40 minutes')}</b><span>${me.examMinutes ? 'Auto-submits when time is up' : closes ? 'Finish before the window closes' : "No time limit — don't rush"}</span></div></div>
        <div class="rule"><div class="rule-ic">💾</div><div><b>Auto-saved</b><span>Your answers are saved as you go</span></div></div>
        <div class="rule warn"><div class="rule-ic">⛶</div><div><b>Stay on this screen</b><span>The test opens in full screen</span></div></div>
        <div class="rule warn"><div class="rule-ic">⚠</div><div><b>No tab switching</b><span>After ${a.maxViolations || 3} warnings the test is submitted automatically</span></div></div>
      </div>
      <label class="check"><input type="checkbox" id="agree"> I will answer on my own, stay on this screen and not switch tabs or apps during the assessment.</label>
      <button class="btn btn-primary btn-lg" id="start" disabled>${resume ? 'Resume assessment →' : 'Start assessment →'}</button>
    </div>`;
  $('#agree').onchange = (e) => { $('#start').disabled = !e.target.checked; };
  $('#start').onclick = () => { location.href = 'exam.html'; };
  if (closes) {
    const tick = () => { const el = $('#closeLeft'); if (!el) return; const ms = closes - serverNow(); el.textContent = left(ms); if (ms <= 0) location.reload(); else setTimeout(tick, 15000); };
    setTimeout(tick, 15000);
  }
  if (sessionStorage.getItem('nxpath_just_paid')) { sessionStorage.removeItem('nxpath_just_paid'); toast('Payment verified — your test is unlocked!', 'ok'); }

  // ---------- individual: pay by UPI ----------
  function renderPayment() {
    const amount = Number(pay.fee).toFixed(2);
    const note = `Nxpath test ${p.id}`;
    const link = `upi://pay?pa=${encodeURIComponent(pay.upiId)}&pn=${encodeURIComponent(pay.upiName || 'Nxpath')}&am=${amount}&cu=INR&tn=${encodeURIComponent(note)}`;
    const rejected = acc.reason === 'rejected';
    main.innerHTML = `
      <div class="card pay-card">
        ${steps(2)}
        ${rejected ? `<div class="note bad-note" style="margin-bottom:18px"><span>!</span><span><b>We couldn't verify your payment.</b> ${esc(pay.note || '')}${pay.ref ? ` (transaction ID ${esc(pay.ref)})` : ''}<br>Please check the 12-digit transaction ID in your payment app and enter it again below.</span></div>` : ''}
        <h2 style="font-size:1.6rem;margin:0 0 6px">Pay the test fee to unlock your assessment</h2>
        <p class="muted" style="margin-bottom:18px">Pay by UPI from any app — GPay, PhonePe, Paytm or your bank app. Your test unlocks as soon as we confirm the payment.</p>
        <div class="pay-grid">
          <div class="qr-box">
            <div class="qr" id="qr" aria-label="UPI QR code for ₹${esc(pay.fee)}"></div>
            <div class="small muted" style="margin-top:8px">Scan with any UPI app</div>
          </div>
          <div>
            <div class="small muted" style="font-weight:700">Amount</div>
            <div class="pay-amount">₹${esc(pay.fee)}</div>
            <div class="pay-to small">Paying to <b>${esc(pay.upiName)}</b></div>
            <div class="upi-box"><span>UPI ID: <span style="color:var(--brand)">${esc(pay.upiId)}</span></span><button type="button" class="btn btn-outline btn-sm" id="copyUpi">Copy</button></div>
            <a class="btn btn-accent btn-block btn-lg phone-only" style="margin-top:12px" href="${esc(link)}">Pay ₹${esc(pay.fee)} with a UPI app</a>
            <p class="small muted" style="margin:10px 0 0">Please pay exactly <b>₹${esc(pay.fee)}</b>. Your User ID <b>${esc(p.id)}</b> is added to the payment note automatically.</p>
          </div>
        </div>
        <form id="payForm" novalidate class="utr-form">
          <div class="form-error hidden"></div>
          <div class="field">
            <label>After paying, enter the 12-digit UPI transaction ID</label>
            <input class="input utr-input" name="ref" inputmode="numeric" maxlength="14" placeholder="e.g. 412345678901" autocomplete="off" value="${rejected ? '' : esc(pay.ref || '')}">
          </div>
          <details class="utr-help"><summary>Where do I find the transaction ID?</summary>
            <ul>
              <li><b>Google Pay:</b> open the payment → <i>UPI transaction ID</i></li>
              <li><b>PhonePe:</b> History → the payment → <i>UTR</i></li>
              <li><b>Paytm:</b> Balance &amp; History → the payment → <i>UPI Ref. No.</i></li>
              <li><b>Bank apps / BHIM:</b> the payment details → <i>UTR / RRN / Reference No.</i></li>
            </ul>
            It is always a 12-digit number.
          </details>
          <button class="btn btn-primary btn-block btn-lg" type="submit">I have paid — submit for verification</button>
        </form>
      </div>`;
    drawQr($('#qr'), link);
    $('#copyUpi').onclick = () => navigator.clipboard?.writeText(pay.upiId).then(() => toast('UPI ID copied', 'ok'), () => toast(pay.upiId));
    const f = $('#payForm');
    f.ref.addEventListener('input', () => { f.ref.value = f.ref.value.replace(/\D/g, '').slice(0, 12); });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('.form-error', f); err.classList.add('hidden');
      const ref = f.ref.value.replace(/\D/g, '');
      if (ref.length !== 12) { err.textContent = 'The UPI transaction ID is a 12-digit number. Please check it in your payment app.'; err.classList.remove('hidden'); f.ref.focus(); return; }
      const btn = $('button[type=submit]', f); busy(btn, true, 'Submitting…');
      try { await api('/api/payment', { ref }); location.reload(); }
      catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); busy(btn, false); }
    });
  }

  function renderVerifying() {
    main.innerHTML = `
      <div class="card pay-card">
        ${steps(2)}
        <div class="verify-ic">⏳</div>
        <h2 style="font-size:1.6rem;margin:6px 0">Thank you! We're verifying your payment.</h2>
        <p class="muted">We received your UPI transaction ID <b class="tnum">${esc(pay.ref || '')}</b>${pay.submittedAt ? ` on ${fmtDateTime(pay.submittedAt)}` : ''}.
          Your test unlocks here as soon as the payment is confirmed — usually within a few hours.</p>
        <div class="note" style="margin:16px 0"><span>i</span><span>You can close this page. Log in again later with your User ID <b>${esc(p.id)}</b> and password to start the test.</span></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-primary" id="checkAgain">Check again</button>
          <button class="btn btn-outline" id="fixUtr">Entered a wrong number? Change it</button>
        </div>
      </div>`;
    $('#checkAgain').onclick = () => location.reload();
    $('#fixUtr').onclick = () => renderPayment();
    // look again every 30 s while the page is open
    const poll = async () => {
      try { const r = await api('/api/me'); if (r.access && r.access.canStart) { sessionStorage.setItem('nxpath_just_paid', '1'); location.reload(); return; } } catch {}
      setTimeout(poll, 30000);
    };
    setTimeout(poll, 30000);
  }

  // ---------- school: window not open / closed ----------
  function renderWindow() {
    if (acc.reason === 'school_unpaid') {
      const upcoming = acc.opensAt > serverNow();
      main.innerHTML = `
        <div class="card pay-card window-card">
          <span class="badge warn">Registered by your school</span>
          <div class="verify-ic" aria-hidden="true">⏳</div>
          <h2 style="font-size:1.6rem;margin:14px 0 6px">Your test will unlock once your school's payment is confirmed</h2>
          <p class="muted">${esc(p.school)} has registered you for the assessment. Nxpath is waiting to confirm the school's payment. You don't need to pay anything yourself.</p>
          <div class="note"><span>i</span><span>Test time: <b>${fmtWhen(acc.opensAt)} – ${fmtTime(acc.closesAt)}</b>. ${upcoming ? 'Once the payment is confirmed, the Start button appears here at the test time.' : 'The Start button appears here as soon as the payment is confirmed.'} This page checks again every 30 seconds. If it stays like this, please tell your school.</span></div>
        </div>`;
      setTimeout(() => location.reload(), 30000);
      return;
    }
    if (acc.reason === 'not_open') {
      main.innerHTML = `
        <div class="card pay-card window-card">
          <span class="badge brand">Registered by your school</span>
          <h2 style="font-size:1.6rem;margin:14px 0 6px">Your test opens on ${fmtWhen(acc.opensAt)}</h2>
          <p class="muted">Your school has booked the assessment for <b>${fmtWhen(acc.opensAt)} – ${fmtTime(acc.closesAt)}</b>. The Start button appears here when the test opens.</p>
          <div class="countdown" id="countdown"></div>
          <div class="note"><span>i</span><span>Keep your User ID <b>${esc(p.id)}</b> and password ready. The test must be finished before <b>${fmtTime(acc.closesAt)}</b> — anything unfinished is submitted automatically then.</span></div>
        </div>`;
      const cd = $('#countdown');
      const tick = () => {
        const ms = acc.opensAt - serverNow();
        if (ms <= 0) { location.reload(); return; }
        const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
        cd.innerHTML = [[d, 'days'], [h, 'hours'], [m, 'minutes'], [s, 'seconds']].filter(([v], i) => i > 0 || v > 0)
          .map(([v, l]) => `<div><b>${String(v).padStart(2, '0')}</b><span>${l}</span></div>`).join('');
        setTimeout(tick, 1000 - (Date.now() % 1000));
      };
      tick();
      return;
    }
    main.innerHTML = `
      <div class="card pay-card window-card">
        <span class="badge bad">${acc.reason === 'closed' ? 'Test window closed' : 'Test time not set'}</span>
        <h2 style="font-size:1.6rem;margin:14px 0 6px">${acc.reason === 'closed' ? 'The test window for your school has closed' : 'Your test time has not been set yet'}</h2>
        <p class="muted">${acc.reason === 'closed'
          ? `Your school's test was open ${fmtWhen(acc.opensAt)} – ${fmtTime(acc.closesAt)}. If you could not take it, please contact your school or Nxpath.`
          : 'Your school will tell you the date and time of the test. Please check again later.'}</p>
        <a class="btn btn-outline" href="contact.html">Contact Nxpath</a>
      </div>`;
  }

  // ---------- helpers ----------
  function steps(cur) {
    const s = ['Register', 'Pay ₹' + esc(pay.fee), 'Take the test'];
    return `<ol class="steps">${s.map((t, i) => `<li class="${i + 1 < cur ? 'done' : i + 1 === cur ? 'cur' : ''}"><span>${i + 1 < cur ? '✓' : i + 1}</span>${t}</li>`).join('')}</ol>`;
  }
  function drawQr(el, text) {
    try {
      const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
      const n = qr.getModuleCount(), m = 2; let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
      el.innerHTML = `<svg viewBox="0 0 ${n + m * 2} ${n + m * 2}" shape-rendering="crispEdges" role="img"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#10242b"/></svg>`;
    } catch { el.innerHTML = '<div class="muted small">Use the UPI ID to pay.</div>'; }
  }
  function left(ms) { if (ms <= 0) return '0 min'; const h = Math.floor(ms / 36e5), m = Math.ceil((ms % 36e5) / 6e4); return h ? `${h} h ${m} min` : `${m} min`; }
  function fmtWhen(ms) { return ms ? new Date(ms).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '—'; }
  function fmtTime(ms) { return ms ? new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '—'; }
  // ---------- feedback (after the test) ----------
  // Function declarations only: the Result Card branch above returns before any const down here is set.
  function stars(n) { return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n); }
  function renderFeedbackBox() {
    const f = me.feedback, box = $('#fbBox');
    if (!box) return;
    box.innerHTML = f
      ? `<div class="fb-title">Your feedback</div><div class="fb-stars" aria-label="${f.rating} out of 5 stars">${stars(f.rating)}</div>
         ${f.comment ? `<p class="small muted fb-quote">"${esc(f.comment.length > 140 ? f.comment.slice(0, 140) + '…' : f.comment)}"</p>` : ''}
         <button class="btn btn-ghost btn-sm" id="fbOpen">Edit feedback</button>`
      : `<div class="fb-title">How was the assessment?</div><p class="small muted" style="margin:2px 0 10px">Tell us in under a minute. It helps us improve.</p>
         <button class="btn btn-primary btn-sm" id="fbOpen">Give feedback</button>`;
    $('#fbOpen').onclick = () => openFeedback(false);
  }
  function openFeedback(justFinished) {
    const f = me.feedback || {};
    const CLARITY = [['yes', 'Yes'], ['mostly', 'Mostly'], ['no', 'No']];
    const HELPFUL = [['yes', 'Yes'], ['little', 'A little'], ['no', 'Not really']];
    const chips =(name, opts, cur) => `<div class="fb-chips" role="radiogroup">${opts.map(([v, t]) =>
      `<label class="fb-chip"><input type="radio" name="${name}" value="${v}" ${cur === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
    const m = modal(`
      <h2>${justFinished ? 'Well done! How was it?' : 'Your feedback'}</h2>
      <p class="muted">${justFinished ? 'You have finished the assessment. Tell us how it went. It takes under a minute.' : 'Tell us how the assessment went. You can change your answers any time.'}</p>
      <form id="fbForm" novalidate>
        <div class="form-error hidden"></div>
        <div class="field"><label>Overall, how was your assessment experience? <span class="req">*</span></label>
          <div class="fb-rate" role="radiogroup" aria-label="Rating">${[1, 2, 3, 4, 5].map((n) =>
            `<label title="${n} star${n > 1 ? 's' : ''}"><input type="radio" name="rating" value="${n}" ${f.rating === n ? 'checked' : ''}><span>★</span></label>`).join('')}</div></div>
        <div class="field"><label>Were the questions easy to understand?</label>${chips('clarity', CLARITY, f.clarity)}</div>
        <div class="field"><label>Did the Result Card help you think about your future?</label>${chips('helpful', HELPFUL, f.helpful)}</div>
        <div class="field"><label>Anything else you'd like to tell us?</label><textarea class="input" name="comment" rows="3" maxlength="1000" placeholder="What did you like? What could be better?">${esc(f.comment || '')}</textarea></div>
        <div class="grid-2" style="gap:10px"><button type="button" class="btn btn-ghost" data-close>${justFinished ? 'Maybe later' : 'Close'}</button><button class="btn btn-primary">Send feedback</button></div>
      </form>`);
    const form = $('#fbForm', m.el), err = $('.form-error', form);
    // light up the stars up to the one picked
    const paint = () => { const v = Number(new FormData(form).get('rating')) || 0; $$('.fb-rate label', form).forEach((l, i) => l.classList.toggle('on', i < v)); };
    form.addEventListener('change', paint); paint();
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(form));
      if (!d.rating) { err.textContent = 'Please choose a star rating.'; err.classList.remove('hidden'); return; }
      err.classList.add('hidden');
      const btn = $('.btn-primary', form); busy(btn, true, 'Sending…');
      try {
        const r = await api('/api/feedback', { ...d, rating: Number(d.rating) });
        me.feedback = r.feedback; renderFeedbackBox(); m.close(); toast('Thank you for your feedback!', 'ok');
      } catch (e2) { err.textContent = e2.message; err.classList.remove('hidden'); busy(btn, false); }
    });
  }

  function row(k, v, raw) { return `<div class="profile-row"><span>${k}</span><span>${raw ? v : esc(v)}</span></div>`; }
  function greeting() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
})();
