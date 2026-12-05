'use strict';
(function () {
  let all = [], enquiries = [], feedback = [], fbLabels = { clarity: {}, helpful: {} }, batches = [], settings = { fee: 0, upiId: '', upiName: '' };
  let maxV = 3, payRequired = false, sortKey = 'createdAt', sortDir = -1, refreshTimer;
  const STATUS = { submitted: '<span class="badge ok">Completed</span>', in_progress: '<span class="badge warn">In progress</span>', not_started: '<span class="badge">Not started</span>' };
  const PAY = { paid: '<span class="badge ok">Paid</span>', pending: '<span class="badge warn">To verify</span>', unpaid: '<span class="badge bad">Not paid</span>',
    rejected: '<span class="badge bad">Rejected</span>', school: '<span class="badge brand">School · paid</span>', school_due: '<span class="badge warn">School · not paid</span>', free: '<span class="badge">Free</span>' };
  const BOARD_NAMES = { state: 'State Board', cbse: 'CBSE', intl: 'International' };
  const TEMPLATE_COLS = ['Student Name', 'Date of Birth (DD-MM-YYYY)', 'Grade', "Parent's Name", "Parent's Mobile", "Parent's Email"];

  async function load(silent) {
    try {
      const [r, e, b, s, f] = await Promise.all([api('/api/admin/students'), api('/api/admin/enquiries'), api('/api/admin/batches'), api('/api/admin/settings'), api('/api/admin/feedback')]);
      all = r.students; maxV = r.maxViolations; payRequired = r.paymentRequired; enquiries = e.enquiries; batches = b.batches; settings = s;
      feedback = f.feedback; fbLabels = f.labels;
      $('#loginView').classList.add('hidden');
      $('#dashView').classList.remove('hidden');
      $('#adminNav').classList.remove('hidden');
      fillFilters(); renderStats(); renderTable(); renderPayments(); renderSchools(); renderEnquiries(); renderFeedback();
      if (!silent) fillSettings();
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => load(true), 15000);
    } catch (e) {
      if (e.status === 401) { $('#loginView').classList.remove('hidden'); $('#dashView').classList.add('hidden'); $('#adminNav').classList.add('hidden'); }
      else if (!silent) toast(e.message, 'bad');
      else refreshTimer = setTimeout(() => load(true), 15000);
    }
  }

  $('#adminLogin').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget, err = $('.form-error', f), btn = $('button', f);
    err.classList.add('hidden'); busy(btn, true, 'Checking…');
    try { await api('/api/admin/login', { password: f.password.value }); f.reset(); load(); }
    catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); }
    finally { busy(btn, false); }
  });
  $('#logout').onclick = async () => { await api('/api/admin/logout', {}).catch(() => {}); location.reload(); };
  $('#exportCsv').onclick = () => { if (window.NxpathMock) window.NxpathMock.exportCsv(); else location.href = 'api/admin/export.csv'; };
  const TABS = ['students', 'payments', 'schools', 'enquiries', 'feedback', 'settings'];
  const showTab = (name) => {
    $$('.admin-tabs button').forEach((x) => x.classList.toggle('active', x.dataset.tab === name));
    TABS.forEach((t) => $('#tab' + t[0].toUpperCase() + t.slice(1)).classList.toggle('hidden', t !== name));
  };
  $$('.admin-tabs button').forEach((b) => b.onclick = () => showTab(b.dataset.tab));

  // ================= Students =================
  function fillFilters() {
    const opts = (sel, vals) => {
      const el = $(sel), cur = el.value, first = el.options[0].outerHTML;
      el.innerHTML = first + [...new Set(vals)].filter(Boolean).sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true })).map((v) => `<option>${esc(v)}</option>`).join('');
      el.value = cur;
    };
    opts('#fBoard', all.map((s) => s.boardName));
    opts('#fSchool', all.map((s) => s.school));
    opts('#fDistrict', all.map((s) => s.district));
    opts('#fGrade', all.map((s) => s.grade));
  }

  function renderStats() {
    const done = all.filter((s) => s.status === 'submitted');
    const prog = all.filter((s) => s.status === 'in_progress').length;
    const avg = done.length ? (done.reduce((t, s) => t + s.total, 0) / done.length).toFixed(1) : '—';
    const toVerify = all.filter((s) => s.payment === 'pending').length;
    const paid = all.filter((s) => s.payment === 'paid').length;
    const viaSchool = all.filter((s) => s.source === 'school').length;
    $('#payCount').textContent = toVerify ? toVerify : '';
    const schoolsDue = batches.filter((b) => b.payment && b.payment.status !== 'paid').length;
    $('#schoolCount').textContent = schoolsDue ? schoolsDue : '';
    $('#stats').innerHTML = [
      ['Registered', all.length, `${viaSchool} through schools · ${all.length - viaSchool} individual`],
      ['Completed', done.length, all.length ? Math.round(done.length / all.length * 100) + '% of registered' : ''],
      ['Writing now', prog, 'In progress'],
      ['Average score', avg, 'out of 100'],
      ['Payments to verify', toVerify, `${paid} paid online`],
    ].map(([k, v, s], i) => `<div class="card stat ${i === 4 && toVerify ? 'stat-alert' : ''}" ${i === 4 ? 'data-goto="payments" role="button" tabindex="0"' : ''}><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`).join('');
    const go = $('[data-goto]', $('#stats')); if (go) go.onclick = () => showTab('payments');

    const hbars = (pairs, max) => pairs.length ? pairs.map(([k, v]) => `
      <div class="hbar"><span title="${esc(k)}">${esc(k)}</span><div class="bar"><i class="positive" style="width:${max ? Math.max(2, v / max * 100) : 0}%"></i></div><b>${v}</b></div>`).join('')
      : '<div class="muted small">Nothing to show yet.</div>';
    const count = (list, key) => { const c = {}; list.forEach((s) => { c[s[key]] = (c[s[key]] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1]); };
    const sp = count(done, 'topStream'); $('#streamChart').innerHTML = hbars(sp, sp[0]?.[1]);
    const bp = count(all, 'boardName'); $('#boardChart').innerHTML = hbars(bp, bp[0]?.[1]);
    const scp = count(all, 'school').slice(0, 6); $('#schoolChart').innerHTML = hbars(scp, scp[0]?.[1]);
  }

  function filtered() {
    const q = $('#q').value.trim().toLowerCase();
    const board = $('#fBoard').value, school = $('#fSchool').value, dist = $('#fDistrict').value, grade = $('#fGrade').value, st = $('#fStatus').value, route = $('#fRoute').value;
    const stOk = (s) => !st || (st === 'flagged' ? s.violations > 0 : st === 'pay_pending' ? s.payment === 'pending' : st === 'pay_unpaid' ? ['unpaid', 'rejected'].includes(s.payment) : s.status === st);
    return all.filter((s) =>
      (!q || [s.id, s.name, s.school, s.district, s.mobile, s.parentName, s.paymentRef].some((v) => String(v ?? '').toLowerCase().includes(q))) &&
      (!board || s.boardName === board) && (!school || s.school === school) && (!dist || s.district === dist) && (!grade || s.grade === grade) &&
      (!route || s.source === route) && stOk(s))
      .sort((a, b) => {
        const x = a[sortKey] ?? '', y = b[sortKey] ?? '';
        return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * sortDir;
      });
  }

  function renderTable() {
    const rows = filtered();
    $('#count').textContent = `${rows.length} of ${all.length}`;
    $('#rows').innerHTML = rows.length ? rows.map((s) => `
      <tr data-id="${esc(s.id)}">
        <td class="tnum" style="color:var(--brand)">${esc(s.id)}</td>
        <td><b>${esc(s.name)}</b><div class="muted small">${esc(s.mobile)}</div></td>
        <td>${esc(s.boardName)}${s.questionnaire === 'senior' ? '<div class="muted small">Gr 11–12 set</div>' : ''}</td>
        <td style="max-width:220px;overflow:hidden;text-overflow:ellipsis">${esc(s.school)}</td>
        <td>${esc(s.district)}</td><td>${esc(s.grade)}</td>
        <td>${STATUS[s.status]}${s.autoSubmitted ? ' <span class="badge bad">Auto</span>' : ''}</td>
        <td>${PAY[s.payment] || '<span class="muted">—</span>'}</td>
        <td class="tnum">${s.total != null ? s.total : '—'}</td>
        <td>${s.topStream ? `<span class="badge brand">${esc(s.topStream)}</span>` : '—'}</td>
        <td>${s.violations ? `<span class="badge ${s.violations >= maxV ? 'bad' : 'warn'}">${s.violations}</span>` : '<span class="muted">0</span>'}</td>
        <td class="muted">${fmtDateTime(s.submittedAt)}</td>
      </tr>`).join('') : `<tr><td colspan="12" class="empty">${all.length ? 'No students match these filters.' : 'No students have registered yet.'}</td></tr>`;
  }

  ['#q', '#fBoard', '#fSchool', '#fDistrict', '#fGrade', '#fStatus', '#fRoute'].forEach((s) => $(s).addEventListener('input', renderTable));
  $$('th[data-sort]').forEach((th) => th.onclick = () => {
    const k = th.dataset.sort; sortDir = sortKey === k ? -sortDir : 1; sortKey = k; renderTable();
  });
  $('#rows').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) openStudent(tr.dataset.id); });

  // ================= Payments =================
  function renderPayments() {
    const q = $('#pq').value.trim().toLowerCase(), st = $('#pStatus').value;
    const list = all.filter((s) => s.source !== 'school' && s.payment !== 'free')
      .filter((s) => (!st || s.payment === st) && (!q || [s.id, s.name, s.mobile, s.paymentRef].some((v) => String(v ?? '').toLowerCase().includes(q))))
      .sort((a, b) => String(st === 'pending' ? a.paymentAt : b.paymentAt || b.createdAt).localeCompare(String(st === 'pending' ? b.paymentAt : a.paymentAt || a.createdAt)));
    $('#pCount').textContent = `${list.length} student${list.length === 1 ? '' : 's'}`;
    $('#payRows').innerHTML = list.length ? list.map((s) => `
      <tr>
        <td class="muted" style="white-space:nowrap">${s.paymentAt ? fmtDateTime(s.paymentAt) : '—'}</td>
        <td><b>${esc(s.name)}</b><div class="muted small"><span class="tnum" style="color:var(--brand)">${esc(s.id)}</span> · ${esc(s.mobile)}</div></td>
        <td class="tnum"><b>₹${esc(settings.fee)}</b></td>
        <td>${s.paymentRef ? `<span class="utr">${esc(s.paymentRef)}</span> <button class="btn btn-ghost btn-sm" data-copy="${esc(s.paymentRef)}" title="Copy">⧉</button>` : '<span class="muted">—</span>'}
          ${s.payment === 'rejected' && s.paymentNote ? `<div class="muted small">Reason: ${esc(s.paymentNote)}</div>` : ''}</td>
        <td>${PAY[s.payment] || ''}${s.paidAt && s.payment === 'paid' ? `<div class="muted small">${fmtDateTime(s.paidAt)}</div>` : ''}</td>
        <td style="text-align:right;white-space:nowrap">
          ${s.payment === 'pending' ? `<button class="btn btn-primary btn-sm" data-approve="${esc(s.id)}">✓ Approve</button> <button class="btn btn-outline btn-sm" data-reject="${esc(s.id)}">Reject</button>`
          : s.payment === 'paid' ? `<button class="btn btn-ghost btn-sm" data-open="${esc(s.id)}">View</button>`
          : `<button class="btn btn-outline btn-sm" data-markpaid="${esc(s.id)}">Mark as paid</button>`}
        </td>
      </tr>`).join('') : `<tr><td colspan="6" class="empty">${st === 'pending' ? 'No payments waiting for verification. 🎉' : 'Nothing to show.'}</td></tr>`;
  }
  ['#pq', '#pStatus'].forEach((s) => $(s).addEventListener('input', renderPayments));
  $('#payRows').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.copy) { navigator.clipboard?.writeText(b.dataset.copy).then(() => toast('UTR copied', 'ok')); return; }
    if (b.dataset.open) { openStudent(b.dataset.open); return; }
    const id = b.dataset.approve || b.dataset.markpaid || b.dataset.reject;
    const s = all.find((x) => x.id === id); if (!s) return;
    if (b.dataset.reject) { rejectPayment(s); return; }
    if (b.dataset.markpaid) { confirmAction(`Mark ${s.name} as paid?`, `Use this when the fee of ₹${settings.fee} was received another way (cash, bank transfer). Their test unlocks immediately.`, 'Mark as paid', () => setPayment(s, 'paid'), 'btn-primary'); return; }
    busy(b, true, ''); await setPayment(s, 'paid');
  });
  async function setPayment(s, status, note) {
    try { await api('/api/admin/payment', { id: s.id, status, note }); toast(status === 'paid' ? `${s.name}'s test is unlocked` : status === 'rejected' ? 'Payment rejected — the student will be asked to check the UTR' : 'Marked as not paid', 'ok'); }
    catch (e) { toast(e.message, 'bad'); }
    await load(true);
  }
  function rejectPayment(s, after) {
    const reasons = ['No payment with this transaction ID was received.', 'The amount received is less than the test fee.', 'This transaction ID belongs to a different payment.'];
    const m = modal(`<div class="modal-icon" style="background:var(--bad-soft);color:var(--bad)">!</div><h2>Reject ${esc(s.name)}'s payment?</h2>
      <p class="muted">The student will see this reason and can enter the correct transaction ID again.</p>
      <div class="field" style="text-align:left"><label>Reason</label><select class="input" id="rjReason">${reasons.map((r) => `<option>${esc(r)}</option>`).join('')}</select></div>
      <div class="grid-2" style="gap:10px"><button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-danger" id="rjOk">Reject payment</button></div>`);
    $('#rjOk', m.el).onclick = async (e) => { busy(e.currentTarget, true); await setPayment(s, 'rejected', $('#rjReason', m.el).value); m.close(); after && after(); };
  }

  // ================= Schools =================
  function renderSchools() {
    const now = Date.now();
    $('#schoolList').innerHTML = batches.length ? batches.map((b) => {
      const state = !b.windowStart ? ['', 'Time not set'] : now < b.windowStart ? ['brand', 'Upcoming'] : now <= b.windowEnd ? ['ok', 'Open now'] : ['', 'Finished'];
      return `
      <div class="card school-card" data-batch="${b.id}">
        <div class="school-main">
          <div>
            <h4>${esc(b.school)}</h4>
            <div class="muted small">${esc(b.district)} · ${esc(BOARD_NAMES[b.board] || b.board)}${b.note ? ' · ' + esc(b.note) : ''}</div>
          </div>
          <div class="school-window"><span class="badge ${state[0]}">${state[1]}</span><div><b>${fmtWindow(b.windowStart, b.windowEnd)}</b></div></div>
          <div class="school-nums"><div><b>${b.students}</b><span>students</span></div><div><b>${b.done}</b><span>completed</span></div><div><b>${b.writing}</b><span>writing</span></div></div>
        </div>
        ${schoolPayLine(b)}
        <div class="school-actions">
          <button class="btn btn-primary btn-sm" data-act="upload">⬆ Upload students</button>
          <button class="btn btn-outline btn-sm" data-act="logins" ${b.students ? '' : 'disabled'}>⬇ Logins (Excel)</button>
          <button class="btn btn-outline btn-sm" data-act="slips" ${b.students ? '' : 'disabled'}>🖨 Print login slips</button>
          <button class="btn btn-outline btn-sm" data-act="students" ${b.students ? '' : 'disabled'}>View students</button>
          <button class="btn btn-ghost btn-sm" data-act="edit">Edit / test time</button>
          ${b.students ? '' : '<button class="btn btn-ghost btn-sm" data-act="delete">Delete</button>'}
        </div>
      </div>`;
    }).join('') : `<div class="card card-pad empty">No schools yet. Click <b>+ Add school</b>, set the test date and time, then upload the school's student sheet.</div>`;
  }
  $('#schoolList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    const b = batches.find((x) => x.id === Number(btn.closest('[data-batch]').dataset.batch)); if (!b) return;
    ({ pay: () => schoolPayForm(b), upload: () => uploadStudents(b), logins: () => downloadLogins(b), slips: () => printSlips(b), edit: () => schoolForm(b),
      students: () => { showTab('students'); $('#fSchool').value = b.school; $('#fRoute').value = 'school'; renderTable(); },
      delete: () => confirmAction(`Delete ${b.school}?`, 'This school has no students yet, so only the school entry is removed.', 'Delete school', async () => { await api('/api/admin/batch/delete', { id: b.id }); toast('School deleted', 'ok'); load(true); }) })[btn.dataset.act]();
  });
  $('#addSchool').onclick = () => schoolForm(null);

  // ---- what each school has paid Nxpath ----
  const rupees = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
  function schoolPayLine(b) {
    const p = b.payment || { status: 'unpaid', paid: 0, total: null };
    const how = [p.mode, p.paidOn ? fmtDate(p.paidOn) : '', p.ref ? 'Ref ' + esc(p.ref) : ''].filter(Boolean).join(' · ');
    const text = p.status === 'paid'
      ? `<b>${rupees(p.paid)} received</b>${how ? ' · ' + how : ''}`
      : p.status === 'partial'
        ? `<b>${rupees(p.paid)} of ${rupees(p.total)} received · ${rupees(p.total - p.paid)} due</b>${how ? ' · ' + how : ''}`
        : `<b>No payment recorded</b>${p.total ? ' · ' + rupees(p.total) + ' agreed' : ''}`;
    const badge = { paid: '<span class="badge ok">✓ Paid</span>', partial: '<span class="badge warn">Part paid</span>', unpaid: '<span class="badge bad">Not paid</span>' }[p.status];
    return `<div class="school-pay ${p.status}">${badge}<span class="small">${text}${p.note ? `<span class="muted"> · ${esc(p.note)}</span>` : ''}</span>
      <button class="btn ${p.status === 'paid' ? 'btn-ghost' : 'btn-outline'} btn-sm" data-act="pay">${p.status === 'unpaid' ? '₹ Record payment' : 'Edit payment'}</button></div>`;
  }
  function schoolPayForm(b) {
    const p = b.payment || {};
    const suggest = b.students && settings.fee ? b.students * settings.fee : 0;
    const today = new Date(); const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const m = modal(`
      <h2>Payment from ${esc(b.school)}</h2>
      <p class="muted small">Record what the school has paid Nxpath. <b>The school's students can start the test only once the full amount is received.</b></p>
      <form id="spForm" novalidate style="text-align:left">
        <div class="form-error hidden"></div>
        <div class="grid-2">
          <div class="field"><label>Amount agreed (₹)</label><input class="input" name="total" inputmode="numeric" placeholder="${suggest || 'e.g. 25000'}" value="${p.total ?? ''}">
            ${suggest ? `<div class="muted small" style="margin-top:6px">${b.students} students × ${rupees(settings.fee)} = <a href="#" id="useSuggest">${rupees(suggest)}</a></div>` : ''}</div>
          <div class="field"><label>Amount received (₹)</label><input class="input" name="paid" inputmode="numeric" placeholder="0" value="${p.paid || ''}"></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Received on</label><input class="input" type="date" name="paidOn" max="${iso}" value="${esc(p.paidOn || '')}"></div>
          <div class="field"><label>Paid by</label><select class="input" name="mode"><option value="">Choose…</option>${['UPI', 'Bank transfer', 'Cheque', 'Cash'].map((x) => `<option ${p.mode === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label>Reference (UTR, cheque or receipt number)</label><input class="input" name="ref" maxlength="60" placeholder="Optional" value="${esc(p.ref || '')}"></div>
        <div class="field"><label>Note</label><input class="input" name="note" maxlength="200" placeholder="Optional, e.g. balance on the test day" value="${esc(p.note || '')}"></div>
        <div class="grid-2" style="gap:10px"><button type="button" class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" type="submit">Save payment</button></div>
      </form>`);
    const f = $('#spForm', m.el);
    ['total', 'paid'].forEach((n) => f[n].addEventListener('input', () => { f[n].value = f[n].value.replace(/\D/g, '').slice(0, 8); }));
    const use = $('#useSuggest', f); if (use) use.onclick = (e) => { e.preventDefault(); f.total.value = suggest; };
    f.paid.addEventListener('change', () => { if (Number(f.paid.value) > 0 && !f.paidOn.value) { f.paidOn.value = iso; f.paidOn.dispatchEvent(new Event('sync')); } });
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('.form-error', f); err.classList.add('hidden');
      const btn = $('button[type=submit]', f); busy(btn, true, 'Saving…');
      try {
        const r = await api('/api/admin/batch/payment', { id: b.id, total: f.total.value, paid: f.paid.value || 0, paidOn: f.paidOn.value, mode: f.mode.value, ref: f.ref.value, note: f.note.value });
        m.close(); toast({ paid: 'Marked as paid', partial: 'Part payment saved', unpaid: 'Saved — not paid yet' }[r.status], 'ok'); load(true);
      } catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); busy(btn, false); }
    });
  }
  $('#dlTemplate').onclick = () => NxSheet.downloadBlob(NxSheet.xlsxBlob([TEMPLATE_COLS], { sheetName: 'Students', widths: [28, 26, 10, 26, 18, 30], textColumns: true }), 'nxpath-school-students-template.xlsx');

  function schoolForm(b) {
    const d = (ms) => (ms ? toLocalInput(ms) : ['', '']);
    const [sd, st] = d(b?.windowStart), [, et] = d(b?.windowEnd);
    const m = modal(`
      <h2>${b ? 'Edit school' : 'Add a school'}</h2>
      <p class="muted small">Students uploaded for this school can take the test only between the start and end time. Unfinished tests are submitted automatically at the end time.</p>
      <form id="schoolForm" novalidate style="text-align:left">
        <div class="form-error hidden"></div>
        <div class="field"><label>School name</label><input class="input" name="school" maxlength="150" value="${esc(b?.school || '')}"></div>
        <div class="grid-2">
          <div class="field"><label>District</label><input class="input" name="district" list="schoolDistricts" maxlength="60" placeholder="Start typing…" value="${esc(b?.district || '')}">
            <datalist id="schoolDistricts">${(window.NxCombo ? NxCombo.DISTRICTS : []).map((d) => `<option>${d}</option>`).join('')}</datalist></div>
          <div class="field"><label>Board</label><select class="input" name="board">${Object.entries(BOARD_NAMES).map(([k, v]) => `<option value="${k}" ${b?.board === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        </div>
        <div class="field"><label>Test date</label><input class="input" type="date" name="date" value="${sd}"></div>
        <div class="grid-2">
          <div class="field"><label>Start time</label><input class="input" type="time" name="start" value="${st || '10:00'}"></div>
          <div class="field"><label>End time</label><input class="input" type="time" name="end" value="${et || '12:00'}"></div>
        </div>
        <div class="field"><label>Note (optional)</label><input class="input" name="note" maxlength="200" placeholder="e.g. Classes 9 & 10, fee received 2 Dec" value="${esc(b?.note || '')}"></div>
        <div class="grid-2" style="gap:10px"><button type="button" class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" type="submit">${b ? 'Save changes' : 'Add school'}</button></div>
      </form>`);
    const f = $('#schoolForm', m.el);
    if (window.NxCombo) NxCombo.enhance(m.el);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('.form-error', f); err.classList.add('hidden');
      const show = (msg) => { err.textContent = msg; err.classList.remove('hidden'); };
      if (!f.date.value || !f.start.value || !f.end.value) return show('Set the test date, start time and end time.');
      const windowStart = new Date(`${f.date.value}T${f.start.value}`).getTime(), windowEnd = new Date(`${f.date.value}T${f.end.value}`).getTime();
      const btn = $('button[type=submit]', f); busy(btn, true, 'Saving…');
      try {
        const r = await api('/api/admin/batch', { id: b?.id, school: f.school.value, district: f.district.value, board: f.board.value, windowStart, windowEnd, note: f.note.value });
        m.close(); toast(b ? 'School updated' : 'School added', 'ok');
        await load(true);
        if (!b) { const nb = batches.find((x) => x.id === r.id); if (nb) uploadStudents(nb); }
      } catch (ex) { show(ex.message); busy(btn, false); }
    });
  }

  function uploadStudents(b) {
    const m = modal(`
      <h2>Upload students · ${esc(b.school)}</h2>
      <p class="muted small">Use the Excel template (or any sheet with these columns): <b>${TEMPLATE_COLS.map(esc).join(' · ')}</b>. School, district and board are taken from this school's details. Every student gets a User ID and password, already marked as paid by the school.</p>
      <label class="dropzone" id="dz"><input type="file" id="sheetFile" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden>
        <b>Choose the school's Excel / CSV file</b><span class="muted small">or drop it here</span></label>
      <div id="preview"></div>
      <button type="button" class="btn btn-ghost btn-sm" data-close style="margin-top:8px">Close</button>`, { wide: true });
    const input = $('#sheetFile', m.el), dz = $('#dz', m.el);
    input.onchange = () => input.files[0] && handle(input.files[0]);
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('over'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('over'));
    dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('over'); if (e.dataTransfer.files[0]) handle(e.dataTransfer.files[0]); });

    async function handle(file) {
      const pv = $('#preview', m.el);
      pv.innerHTML = '<div class="empty"><span class="spin"></span> Reading the file…</div>';
      let rows;
      try { rows = mapRows(await NxSheet.readSheet(file)); }
      catch (e) { pv.innerHTML = `<div class="form-error">${esc(e.message)}</div>`; return; }
      if (!rows.length) { pv.innerHTML = '<div class="form-error">No student rows found in this file.</div>'; return; }
      let check;
      try { check = await api('/api/admin/batch/import', { batchId: b.id, rows, dryRun: true }); }
      catch (e) { pv.innerHTML = `<div class="form-error">${esc(e.message)}</div>`; return; }
      const bad = check.rows.filter((r) => r.errors.length), skip = check.rows.filter((r) => !r.errors.length && r.skip);
      pv.innerHTML = `
        <div class="import-sum">
          <div class="ok"><b>${check.valid}</b> ready</div>
          <div class="${bad.length ? 'bad' : ''}"><b>${bad.length}</b> with problems</div>
          <div><b>${skip.length}</b> skipped (already registered)</div>
          <div class="muted small" style="margin-left:auto">${esc(file.name)}</div>
        </div>
        ${bad.length ? '<p class="small" style="margin:8px 0">Rows with problems are left out. Fix them in the sheet and upload it again later — students already created are skipped automatically.</p>' : ''}
        <div class="table-wrap" style="max-height:340px"><table class="data">
          <thead><tr><th>Row</th><th>Student</th><th>Date of birth</th><th>Grade</th><th>Parent</th><th>Mobile</th><th>Check</th></tr></thead>
          <tbody>${check.rows.map((r) => `<tr class="${r.errors.length ? 'row-bad' : r.skip ? 'row-skip' : ''}">
            <td class="muted">${r.row}</td><td><b>${esc(r.name || '—')}</b></td><td>${r.dob ? fmtDate(r.dob) : '—'}</td><td>${esc(r.grade)}</td><td>${esc(r.parentName)}</td><td>${esc(r.mobile)}</td>
            <td>${r.errors.length ? `<span class="badge bad">${esc(r.errors.join(', '))}</span>` : r.skip ? `<span class="badge">${esc(r.skip)}</span>` : '<span class="badge ok">OK</span>'}</td></tr>`).join('')}</tbody>
        </table></div>
        <button class="btn btn-primary btn-lg btn-block" id="doImport" style="margin-top:14px" ${check.valid ? '' : 'disabled'}>Create ${check.valid} student login${check.valid === 1 ? '' : 's'}</button>`;
      const go = $('#doImport', pv);
      go.onclick = async () => {
        busy(go, true, `Creating ${check.valid} logins…`);
        try {
          const r = await api('/api/admin/batch/import', { batchId: b.id, rows });
          await load(true);
          const nb = batches.find((x) => x.id === b.id) || b;
          pv.innerHTML = `
            <div class="import-done">
              <div class="modal-icon" style="background:var(--ok-soft);color:var(--ok)">✓</div>
              <h3>${r.created} student login${r.created === 1 ? '' : 's'} created</h3>
              <p class="muted">${r.skipped ? `${r.skipped} row${r.skipped === 1 ? ' was' : 's were'} skipped. ` : ''}Send the login list or the printed slips to the school. Students can log in from <b>${esc(location.host || 'the website')}</b> during the test window: <b>${fmtWindow(nb.windowStart, nb.windowEnd)}</b>.</p>
              <div class="grid-2" style="gap:10px"><button class="btn btn-primary" id="dlNow">⬇ Download logins (Excel)</button><button class="btn btn-outline" id="printNow">🖨 Print login slips</button></div>
            </div>`;
          $('#dlNow', pv).onclick = () => downloadLogins(nb);
          $('#printNow', pv).onclick = () => { m.close(); printSlips(nb); };
        } catch (e) { toast(e.message, 'bad'); busy(go, false); }
      };
    }
  }

  // Sheet rows → [name, dob, grade, parentName, mobile, email] using the header row when there is one.
  function mapRows(raw) {
    const rows = raw.map((r) => (r || []).map((c) => String(c ?? '').trim())).filter((r) => r.some(Boolean));
    if (!rows.length) return [];
    const hi = rows.slice(0, 5).findIndex((r) => r.some((c) => /name/i.test(c)) && r.some((c) => /birth|dob|grade|class|mobile|phone/i.test(c)));
    let order = [0, 1, 2, 3, 4, 5], start = 0;
    if (hi >= 0) {
      const h = rows[hi].map((c) => c.toLowerCase()); start = hi + 1;
      const find = (re, not) => h.findIndex((c) => re.test(c) && !(not && not.test(c)));
      order = [find(/name|student/, /parent|father|mother|guardian|school/), find(/birth|dob/), find(/grade|class|std|standard/), find(/(parent|father|mother|guardian).*name|^(parent|father|mother|guardian)$/),
        find(/mobile|phone|contact|whatsapp/), find(/mail/)];
    }
    return rows.slice(start).map((r) => order.map((i) => (i >= 0 ? r[i] ?? '' : '')));
  }

  async function fetchLogins(b) { return api('/api/admin/batch/logins?id=' + b.id); }
  async function downloadLogins(b) {
    try {
      const d = await fetchLogins(b);
      const status = { submitted: 'Completed', in_progress: 'In progress', not_started: 'Not started' };
      const rows = [['User ID', 'Student Name', 'Grade', 'Password', 'Date of Birth', "Parent's Mobile", "Parent's Email", 'Test status', 'Test window'],
        ...d.students.map((s) => [s.id, s.name, s.grade, s.password || '(reset in admin)', fmtDate(s.dob), s.mobile, s.email || '', status[s.status] || s.status, fmtWindow(d.batch.windowStart, d.batch.windowEnd)])];
      NxSheet.downloadBlob(NxSheet.xlsxBlob(rows, { sheetName: 'Logins', widths: [14, 28, 8, 12, 14, 16, 30, 14, 34] }), `nxpath-logins-${slug(b.school)}.xlsx`);
    } catch (e) { toast(e.message, 'bad'); }
  }
  async function printSlips(b) {
    let d; try { d = await fetchLogins(b); } catch (e) { toast(e.message, 'bad'); return; }
    const site = location.origin && location.origin.startsWith('http') ? location.host + location.pathname.replace(/admin\.html$/, '').replace(/\/$/, '') + '/login' : 'the Nxpath website';
    $('#printArea').innerHTML = `<div class="slips">${d.students.map((s) => `
      <div class="slip">
        <div class="slip-head"><b>Nxpath</b> Career Assessment · Login slip</div>
        <div class="slip-name">${esc(s.name)} <span>· Class ${esc(s.grade)}</span></div>
        <div class="slip-school">${esc(d.batch.school)}</div>
        <div class="slip-creds"><div><span>User ID</span><b>${esc(s.id)}</b></div><div><span>Password</span><b>${esc(s.password || '—')}</b></div></div>
        <div class="slip-foot">Test: <b>${fmtWindow(d.batch.windowStart, d.batch.windowEnd)}</b><br>Log in at <b>${esc(site)}</b></div>
      </div>`).join('')}</div>`;
    document.body.classList.add('print-slips');
    const done = () => { document.body.classList.remove('print-slips'); $('#printArea').innerHTML = ''; window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    setTimeout(() => window.print(), 50);
  }

  // ================= Enquiries =================
  function renderEnquiries() {
    $('#enqCount').textContent = enquiries.length ? `(${enquiries.length})` : '';
    $('#enqRows').innerHTML = enquiries.length ? enquiries.map((e) => `
      <tr><td class="muted" style="white-space:nowrap">${fmtDateTime(e.createdAt)}</td><td><b>${esc(e.name)}</b></td><td>${esc(e.phone)}</td><td>${esc(e.email || '—')}</td>
      <td>${esc(e.role || '')}</td><td>${esc(e.topic || '')}</td><td style="min-width:240px">${esc(e.message || '')}</td></tr>`).join('')
      : '<tr><td colspan="7" class="empty">No enquiries yet.</td></tr>';
  }

  // ================= Feedback =================
  const fbStars = (n) => `<span class="fb-pill" aria-label="${n} out of 5">${'★★★★★'.slice(0, n)}<span style="color:var(--line)">${'★★★★★'.slice(0, 5 - n)}</span></span>`;
  function renderFeedback() {
    const n = feedback.length;
    $('#fbCount').textContent = n ? `(${n})` : '';
    const done = all.filter((s) => s.status === 'submitted').length;
    const pct = (key, val) => { const answered = feedback.filter((f) => f[key]); return answered.length ? Math.round(answered.filter((f) => f[key] === val).length / answered.length * 100) + '%' : '—'; };
    const avg = n ? (feedback.reduce((t, f) => t + f.rating, 0) / n).toFixed(1) : '—';
    const low = feedback.filter((f) => f.rating <= 2).length;
    $('#fbStats').innerHTML = [
      ['Feedback received', n, done ? `from ${Math.round(n / done * 100)}% of students who finished` : 'No completed tests yet'],
      ['Average rating', avg === '—' ? avg : avg + ' ★', 'out of 5'],
      ['Questions easy', pct('clarity', 'yes'), 'answered "Yes"'],
      ['Result Card helpful', pct('helpful', 'yes'), 'answered "Yes"'],
      ['Low ratings', low, '1 or 2 stars'],
    ].map(([k, v, s]) => `<div class="card stat"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`).join('');
    const fsel = $('#fbFilter').value;
    const rows = feedback.filter((f) => !fsel || (fsel === 'comment' ? !!f.comment : f.rating === Number(fsel)));
    $('#fbShown').textContent = n ? `${rows.length} of ${n} shown` : '';
    $('#fbRows').innerHTML = rows.length ? rows.map((f) => `
      <tr data-id="${esc(f.id)}" style="cursor:pointer"><td class="muted" style="white-space:nowrap">${fmtDateTime(f.updatedAt)}</td>
      <td><b>${esc(f.name)}</b><div class="muted small">${esc(f.id)} · Class ${esc(f.grade)} · ${esc(f.boardName)}</div></td>
      <td>${esc(f.school)}<div class="muted small">${esc(f.district)}</div></td><td>${fbStars(f.rating)}</td>
      <td>${esc(fbLabels.clarity[f.clarity] || '—')}</td><td>${esc(fbLabels.helpful[f.helpful] || '—')}</td>
      <td style="min-width:240px;white-space:pre-line">${esc(f.comment || '')}</td></tr>`).join('')
      : `<tr><td colspan="7" class="empty">${n ? 'No feedback matches this filter.' : 'No feedback yet. Students are asked for it right after they finish the test.'}</td></tr>`;
  }
  $('#fbFilter').addEventListener('input', renderFeedback);
  $('#fbRows').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) openStudent(tr.dataset.id); });

  // ================= Settings =================
  function fillSettings() {
    const f = $('#settingsForm');
    f.fee.value = settings.fee; f.upiId.value = settings.upiId; f.upiName.value = settings.upiName;
    previewQr();
  }
  function previewQr() {
    const f = $('#settingsForm');
    const fee = Number(f.fee.value) || 0;
    const link = `upi://pay?pa=${encodeURIComponent(f.upiId.value.trim())}&pn=${encodeURIComponent(f.upiName.value.trim())}&am=${fee.toFixed(2)}&cu=INR&tn=${encodeURIComponent('Nxpath test NXP2600000')}`;
    $('#settingsAmt').textContent = fee ? '₹' + fee : 'Free';
    $('#settingsTo').innerHTML = fee ? `to <b>${esc(f.upiName.value)}</b> · ${esc(f.upiId.value)}` : 'Students start the test without paying.';
    const el = $('#settingsQr');
    el.style.visibility = fee && f.upiId.value.includes('@') ? 'visible' : 'hidden';
    try {
      const qr = qrcode(0, 'M'); qr.addData(link); qr.make();
      const n = qr.getModuleCount(); let d = '';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
      el.innerHTML = `<svg viewBox="0 0 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#10242b"/></svg>`;
    } catch { el.innerHTML = ''; }
  }
  $('#settingsForm').addEventListener('input', previewQr);
  $('#settingsForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.currentTarget, err = $('.form-error', f), btn = $('button[type=submit]', f);
    err.classList.add('hidden'); busy(btn, true, 'Saving…');
    try { settings = await api('/api/admin/settings', { fee: Number(f.fee.value), upiId: f.upiId.value, upiName: f.upiName.value }); toast('Settings saved', 'ok'); fillSettings(); load(true); }
    catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); }
    finally { busy(btn, false); }
  });

  // ================= Print / PDF of one student =================
  function printStudent(p, a) {
    const go = (mode) => {
      m.close();
      const title = document.title;
      document.title = `Nxpath ${mode === 'student' ? 'Result Card' : 'Report'} - ${p.name} - ${p.id}`; // becomes the PDF file name
      document.body.classList.add('print-student', 'print-' + mode);
      const done = () => { document.body.classList.remove('print-student', 'print-student-card', 'print-full'); document.title = title; window.removeEventListener('afterprint', done); };
      window.addEventListener('afterprint', done);
      setTimeout(() => window.print(), 80);
    };
    const m = modal(`
      <h2>Print or save as PDF</h2>
      <p class="muted">Choose what to include. In the print window, pick <b>Save as PDF</b> as the printer to download a PDF.</p>
      <div class="print-choices">
        <button class="print-choice" data-mode="student-card"><b>Result Card</b><span>What the student and parent see: profile and results. Leaves out the admin-only next steps and the answers.</span></button>
        <button class="print-choice" data-mode="full"><b>Full admin report</b><span>Everything: profile, payment, tab warnings, results with recommended next steps, and all ${a.status === 'not_started' ? '' : 'their '}answers.</span></button>
      </div>
      <button class="btn btn-ghost" data-close style="width:100%;margin-top:10px">Cancel</button>`);
    $$('.print-choice', m.el).forEach((b) => b.onclick = () => go(b.dataset.mode));
  }

  // ================= Student drawer =================
  async function openStudent(id) {
    const back = document.createElement('div'); back.className = 'drawer-back';
    const dr = document.createElement('div'); dr.className = 'drawer';
    dr.innerHTML = '<div class="empty">Loading…</div>';
    document.body.append(back, dr);
    const close = () => { back.remove(); dr.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    back.onclick = close; document.addEventListener('keydown', onKey);
    const reopen = () => { close(); openStudent(id); };

    let d;
    try { d = await api('/api/admin/student?id=' + encodeURIComponent(id)); } catch (e) { dr.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
    const p = d.profile, a = d.attempt, pay = d.payment || {};
    const L = 'ABCDEFGHIJKLMNO';
    let lastSec = '';
    const respRows = d.responses.map((r) => {
      const head = r.section !== lastSec ? `<tr><td colspan="3" style="background:var(--surface-2);font-weight:800;font-size:.8rem;text-transform:uppercase;letter-spacing:.05em;color:var(--ink-2)">${esc(r.section)}</td></tr>` : '';
      lastSec = r.section;
      let ans;
      if (r.chosen == null) ans = '<span class="badge">Not answered</span>';
      else if (r.type === 'text' || r.type === 'multi') ans = esc(r.chosenText);
      else ans = `<b>${L[r.chosen]}.</b> ${esc(r.chosenText)}`;
      if (r.correct != null && r.chosen != null) ans += r.chosen === r.correct ? ' <span class="badge ok">✓ Correct</span>' : ` <span class="badge bad">✗</span> <span class="muted small">Correct: ${L[r.correct]}. ${esc(r.correctText)}</span>`;
      return `${head}<tr><td>${esc(r.id)}</td><td>${esc(r.text)}</td><td style="min-width:220px">${ans}</td></tr>`;
    }).join('');
    const answeredCount = d.responses.filter((r) => r.chosen != null).length;

    let payBox = '';
    if (pay.status === 'school') {
      const due = d.access && d.access.reason === 'school_unpaid';
      payBox = `<div class="note" style="margin-top:14px"><span>🏫</span><span><b>Registered through the school</b> — ${due ? `<b style="color:var(--bad)">${esc(p.school)} has not fully paid yet, so the test is locked.</b> Record the payment in Schools.` : `paid by ${esc(p.school)}.`} Test window: <b>${d.batch ? fmtWindow(d.batch.windowStart, d.batch.windowEnd) : 'not set'}</b>.</span></div>`;
    } else if (pay.required) {
      payBox = `<div class="note" style="margin-top:14px;align-items:center;flex-wrap:wrap">
        <span><b>Test fee ₹${esc(pay.fee)}:</b> ${PAY[pay.status] || ''} ${pay.ref ? `· UTR <b class="utr">${esc(pay.ref)}</b>` : ''} ${pay.submittedAt ? `· sent ${fmtDateTime(pay.submittedAt)}` : ''} ${pay.paidAt ? `· verified ${fmtDateTime(pay.paidAt)}` : ''}
          ${pay.status === 'rejected' && pay.note ? `<br><span class="muted small">Reason: ${esc(pay.note)}</span>` : ''}</span>
        <span style="margin-left:auto;display:flex;gap:8px">
          ${pay.status === 'pending' ? '<button class="btn btn-primary btn-sm" id="approve">✓ Approve</button><button class="btn btn-outline btn-sm" id="reject">Reject</button>'
          : pay.status === 'paid' ? '<button class="btn btn-outline btn-sm" id="markUnpaid">Mark as not paid</button>'
          : '<button class="btn btn-primary btn-sm" id="markPaid">Mark as paid</button>'}
        </span></div>`;
    }

    dr.innerHTML = `
      <div class="drawer-head">
        <div><div class="muted small" style="font-weight:700">${esc(p.id)} · ${esc(p.boardName)} · ${p.source === 'school' ? 'Through school' : 'Individual'}</div><h3 style="margin:0">${esc(p.name)}</h3></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
          <button class="btn btn-primary btn-sm" id="printBtn">🖨 Print / PDF</button>
          <button class="btn btn-outline btn-sm" id="pwBtn">Reset password</button>
          ${a.status !== 'not_started' ? '<button class="btn btn-outline btn-sm" id="resetBtn">Reset attempt</button>' : ''}
          <button class="btn btn-danger btn-sm" id="delBtn">Delete</button>
          <button class="btn btn-ghost btn-sm" id="closeBtn">✕</button>
        </div>
      </div>
      <div class="drawer-body">
        <div class="print-only print-brand"><img src="img/favicon.svg" alt=""><div><b>N<span>x</span>path Career Navigator</b><div class="print-sub">Career Discovery Report · ${esc(p.name)} · User ID ${esc(p.id)} · printed ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div></div></div>
        <section class="card card-pad">
          <div class="two-col" style="gap:0 30px">
            <div>
              ${kv('Board', p.boardName)}${kv('Assessment', d.questionnaireTitle)}${kv('Grade', p.grade)}${kv('School', p.school)}${kv('District', p.district)}
            </div>
            <div>
              ${kv('Date of birth', fmtDate(p.dob))}${kv('Parent', p.parentName)}${kv("Parent's mobile", p.mobile)}${kv("Parent's email", p.email || '—')}${kv('Registered', fmtDateTime(p.createdAt))}
              ${kv('Status', (STATUS[a.status] || '') + (a.autoSubmitted ? ' <span class="badge bad">Auto-submitted</span>' : ''), true)}
            </div>
          </div>
          ${a.status !== 'not_started' ? `<div style="margin-top:14px" class="small admin-only">
            <b>Started:</b> ${fmtDateTime(a.startedAt)} &nbsp;·&nbsp; <b>Submitted:</b> ${fmtDateTime(a.submittedAt)} &nbsp;·&nbsp;
            <b>Tab / screen warnings:</b> <span class="badge ${a.violations ? 'bad' : 'ok'}">${a.violations || 0}</span>
            ${(a.violationLog || []).length ? `<div class="muted" style="margin-top:6px">${a.violationLog.map((v) => `${esc(v.type.replace('_', ' '))} at ${new Date(v.at).toLocaleTimeString('en-IN')}`).join(' · ')}</div>` : ''}
          </div>` : ''}
          ${payBox}
          ${d.feedback ? `<div class="admin-only fb-admin" style="margin-top:14px;padding-top:14px;border-top:1px dashed var(--line)">
            <b>Student feedback</b> · ${fbStars(d.feedback.rating)} <span class="muted small">${fmtDateTime(d.feedback.updatedAt)}</span>
            <div class="small" style="margin-top:6px">Questions easy to understand: <b>${esc(d.feedbackLabels.clarity[d.feedback.clarity] || '—')}</b> &nbsp;·&nbsp;
              Result Card helpful: <b>${esc(d.feedbackLabels.helpful[d.feedback.helpful] || '—')}</b></div>
            ${d.feedback.comment ? `<p class="small" style="margin:6px 0 0;white-space:pre-line">"${esc(d.feedback.comment)}"</p>` : ''}
          </div>` : a.status === 'submitted' ? '<div class="admin-only muted small" style="margin-top:14px">No feedback from this student yet.</div>' : ''}
        </section>
        ${a.result ? renderReport(a.result, { name: p.name.split(' ')[0], admin: true }) : '<div class="card card-pad muted">This student has not submitted the assessment yet.</div>'}
        <section class="card resp-section">
          <div class="section-title" style="padding:20px 20px 0"><h3>All responses</h3><span class="muted small">${answeredCount} / ${d.responses.length} answered</span></div>
          <div class="table-wrap" style="max-height:none"><table class="data resp-table"><tbody>${respRows}</tbody></table></div>
        </section>
      </div>`;
    if (a.result) animateReport(dr);
    $('#closeBtn', dr).onclick = close;
    $('#printBtn', dr).onclick = () => printStudent(p, a);
    const rb = $('#resetBtn', dr);
    if (rb) rb.onclick = () => confirmAction(`Reset ${p.name}'s attempt?`, 'All answers and results for this student will be erased so they can take the assessment again. Their payment stays as it is. This cannot be undone.', 'Reset attempt', async () => {
      await api('/api/admin/reset', { id: p.id }); toast('Attempt reset', 'ok'); close(); load(true);
    });
    $('#delBtn', dr).onclick = () => confirmAction(`Delete ${p.name}?`, 'The student registration, answers and results will be permanently deleted. This cannot be undone.', 'Delete student', async () => {
      await api('/api/admin/delete', { id: p.id }); toast('Student deleted', 'ok'); close(); load(true);
    });
    $('#pwBtn', dr).onclick = () => confirmAction(`Reset ${p.name}'s password?`, 'A new password will be created. Their current password will stop working.', 'Create new password', async () => {
      const r = await api('/api/admin/reset-password', { id: p.id });
      modal(`<div class="modal-icon" style="background:var(--ok-soft);color:var(--ok)">✓</div><h2>New password created</h2>
        <p class="muted">Share these login details with ${esc(p.name)}:</p>
        <div class="id-card"><div class="lbl">User ID</div><div class="idno" style="font-size:1.6rem">${esc(p.id)}</div><div class="lbl">Password</div><div class="idno" style="font-size:1.6rem;margin-bottom:0">${esc(r.password)}</div></div>
        <button class="btn btn-primary btn-block" data-close>Done</button>`);
    }, 'btn-primary');
    const sObj = { id: p.id, name: p.name };
    const on = (sel, fn) => { const el = $(sel, dr); if (el) el.onclick = fn; };
    on('#approve', async (e) => { busy(e.currentTarget, true); await setPayment(sObj, 'paid'); reopen(); });
    on('#reject', () => rejectPayment(sObj, reopen));
    on('#markPaid', () => confirmAction(`Mark ${p.name} as paid?`, `Use this when the fee was received another way (cash, bank transfer). Their test unlocks immediately.`, 'Mark as paid', async () => { await setPayment(sObj, 'paid'); reopen(); }, 'btn-primary'));
    on('#markUnpaid', () => confirmAction(`Mark ${p.name} as not paid?`, 'If they have not started the test yet, it will be locked again until they pay.', 'Mark as not paid', async () => { await setPayment(sObj, 'unpaid'); reopen(); }));
  }

  function confirmAction(title, msg, label, fn, cls = 'btn-danger') {
    const m = modal(`<div class="modal-icon" style="background:${cls === 'btn-danger' ? 'var(--bad-soft);color:var(--bad)' : 'var(--brand-soft);color:var(--brand)'}">!</div><h2>${esc(title)}</h2><p class="muted">${esc(msg)}</p>
      <div class="grid-2" style="gap:10px"><button class="btn btn-outline" data-close>Cancel</button><button class="btn ${cls}" id="ok">${esc(label)}</button></div>`);
    $('#ok', m.el).onclick = async (e) => { busy(e.currentTarget, true); try { m.close(); await fn(); } catch (ex) { toast(ex.message, 'bad'); } };
  }
  function kv(k, v, raw) { return `<div class="profile-row"><span>${k}</span><span>${raw ? v : esc(v)}</span></div>`; }
  function slug(s) { return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'school'; }
  function toLocalInput(ms) { const d = new Date(ms), z = (n) => String(n).padStart(2, '0'); return [`${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`, `${z(d.getHours())}:${z(d.getMinutes())}`]; }
  function fmtWindow(s, e) {
    if (!s || !e) return 'Not set';
    const day = new Date(s).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    const t = (ms) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
    return `${day}, ${t(s)} – ${t(e)}`;
  }

  load();
})();
