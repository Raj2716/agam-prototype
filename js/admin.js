'use strict';
(function () {
  let all = [], enquiries = [], maxV = 3, payRequired = false, sortKey = 'submittedAt', sortDir = -1, refreshTimer;
  const STATUS = { submitted: '<span class="badge ok">Completed</span>', in_progress: '<span class="badge warn">In progress</span>', not_started: '<span class="badge">Not started</span>' };
  const PAY = { paid: '<span class="badge ok">Paid</span>', pending: '<span class="badge warn">To verify</span>', unpaid: '<span class="badge bad">Not paid</span>', free: '<span class="badge">Free</span>' };

  async function load(silent) {
    try {
      const [r, e] = await Promise.all([api('/api/admin/students'), api('/api/admin/enquiries')]);
      all = r.students; maxV = r.maxViolations; payRequired = r.paymentRequired; enquiries = e.enquiries;
      $('#loginView').classList.add('hidden');
      $('#dashView').classList.remove('hidden');
      $('#adminNav').classList.remove('hidden');
      fillFilters(); renderStats(); renderTable(); renderEnquiries();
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
  $$('.admin-tabs button').forEach((b) => b.onclick = () => {
    $$('.admin-tabs button').forEach((x) => x.classList.toggle('active', x === b));
    $('#tabStudents').classList.toggle('hidden', b.dataset.tab !== 'students');
    $('#tabEnquiries').classList.toggle('hidden', b.dataset.tab !== 'enquiries');
  });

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
    const flagged = all.filter((s) => s.violations > 0).length;
    const toVerify = all.filter((s) => s.payment === 'pending').length;
    const paid = all.filter((s) => s.payment === 'paid').length;
    $('#stats').innerHTML = [
      ['Registered', all.length, `${new Set(all.map((s) => s.school)).size} schools`],
      ['Completed', done.length, all.length ? Math.round(done.length / all.length * 100) + '% of registered' : ''],
      ['Writing now', prog, 'In progress'],
      ['Average score', avg, 'out of 100'],
      payRequired ? ['Payments to verify', toVerify, `${paid} paid`] : ['Flagged', flagged, 'Left the exam screen'],
    ].map(([k, v, s]) => `<div class="card stat"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`).join('');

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
    const board = $('#fBoard').value, school = $('#fSchool').value, dist = $('#fDistrict').value, grade = $('#fGrade').value, st = $('#fStatus').value;
    const stOk = (s) => !st || (st === 'flagged' ? s.violations > 0 : st === 'pay_pending' ? s.payment === 'pending' : st === 'pay_unpaid' ? s.payment === 'unpaid' : s.status === st);
    return all.filter((s) =>
      (!q || [s.id, s.name, s.school, s.district, s.mobile, s.parentName, s.paymentRef].some((v) => String(v ?? '').toLowerCase().includes(q))) &&
      (!board || s.boardName === board) && (!school || s.school === school) && (!dist || s.district === dist) && (!grade || s.grade === grade) && stOk(s))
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
        <td>${s.payment ? PAY[s.payment] : '<span class="muted">—</span>'}</td>
        <td class="tnum">${s.total != null ? s.total : '—'}</td>
        <td>${s.topStream ? `<span class="badge brand">${esc(s.topStream)}</span>` : '—'}</td>
        <td>${s.violations ? `<span class="badge ${s.violations >= maxV ? 'bad' : 'warn'}">${s.violations}</span>` : '<span class="muted">0</span>'}</td>
        <td class="muted">${fmtDateTime(s.submittedAt)}</td>
      </tr>`).join('') : `<tr><td colspan="12" class="empty">${all.length ? 'No students match these filters.' : 'No students have registered yet.'}</td></tr>`;
  }

  function renderEnquiries() {
    $('#enqCount').textContent = enquiries.length ? `(${enquiries.length})` : '';
    $('#enqRows').innerHTML = enquiries.length ? enquiries.map((e) => `
      <tr><td class="muted" style="white-space:nowrap">${fmtDateTime(e.createdAt)}</td><td><b>${esc(e.name)}</b></td><td>${esc(e.phone)}</td><td>${esc(e.email || '—')}</td>
      <td>${esc(e.role || '')}</td><td>${esc(e.topic || '')}</td><td style="min-width:240px">${esc(e.message || '')}</td></tr>`).join('')
      : '<tr><td colspan="7" class="empty">No enquiries yet.</td></tr>';
  }

  ['#q', '#fBoard', '#fSchool', '#fDistrict', '#fGrade', '#fStatus'].forEach((s) => $(s).addEventListener('input', renderTable));
  $$('th[data-sort]').forEach((th) => th.onclick = () => {
    const k = th.dataset.sort; sortDir = sortKey === k ? -sortDir : 1; sortKey = k; renderTable();
  });
  $('#rows').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) openStudent(tr.dataset.id); });

  async function openStudent(id) {
    const back = document.createElement('div'); back.className = 'drawer-back';
    const dr = document.createElement('div'); dr.className = 'drawer';
    dr.innerHTML = '<div class="empty">Loading…</div>';
    document.body.append(back, dr);
    const close = () => { back.remove(); dr.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    back.onclick = close; document.addEventListener('keydown', onKey);

    let d;
    try { d = await api('/api/admin/student?id=' + encodeURIComponent(id)); } catch (e) { dr.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
    const p = d.profile, a = d.attempt;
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
    const pay = a.payment || {};
    const answeredCount = d.responses.filter((r) => r.chosen != null).length;

    dr.innerHTML = `
      <div class="drawer-head">
        <div><div class="muted small" style="font-weight:700">${esc(p.id)} · ${esc(p.boardName)}</div><h3 style="margin:0">${esc(p.name)}</h3></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
          <button class="btn btn-outline btn-sm" id="pwBtn">Reset password</button>
          ${a.status !== 'not_started' ? '<button class="btn btn-outline btn-sm" id="resetBtn">Reset attempt</button>' : ''}
          <button class="btn btn-danger btn-sm" id="delBtn">Delete</button>
          <button class="btn btn-ghost btn-sm" id="closeBtn">✕</button>
        </div>
      </div>
      <div class="drawer-body">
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
          ${a.status !== 'not_started' ? `<div style="margin-top:14px" class="small">
            <b>Started:</b> ${fmtDateTime(a.startedAt)} &nbsp;·&nbsp; <b>Submitted:</b> ${fmtDateTime(a.submittedAt)} &nbsp;·&nbsp;
            <b>Tab / screen warnings:</b> <span class="badge ${a.violations ? 'bad' : 'ok'}">${a.violations || 0}</span>
            ${(a.violationLog || []).length ? `<div class="muted" style="margin-top:6px">${a.violationLog.map((v) => `${esc(v.type.replace('_', ' '))} at ${new Date(v.at).toLocaleTimeString('en-IN')}`).join(' · ')}</div>` : ''}
          </div>` : ''}
          ${a.status === 'submitted' && pay.required ? `<div class="note" style="margin-top:14px;align-items:center;flex-wrap:wrap">
            <span><b>Payment:</b> ${PAY[pay.status] || ''} ${pay.ref ? `· ${esc(pay.method || '')} ref <b>${esc(pay.ref)}</b>` : ''} ${pay.paidAt ? `· verified ${fmtDateTime(pay.paidAt)}` : ''}</span>
            <span style="margin-left:auto;display:flex;gap:8px">
              ${pay.status !== 'paid' ? '<button class="btn btn-primary btn-sm" id="markPaid">Mark as paid</button>' : '<button class="btn btn-outline btn-sm" id="markUnpaid">Mark as unpaid</button>'}
            </span></div>` : ''}
        </section>
        ${a.result ? renderReport(a.result, { name: p.name.split(' ')[0], admin: true }) : '<div class="card card-pad muted">This student has not submitted the assessment yet.</div>'}
        <section class="card">
          <div class="section-title" style="padding:20px 20px 0"><h3>All responses</h3><span class="muted small">${answeredCount} / ${d.responses.length} answered</span></div>
          <div class="table-wrap" style="max-height:none"><table class="data resp-table"><tbody>${respRows}</tbody></table></div>
        </section>
      </div>`;
    if (a.result) animateReport(dr);
    $('#closeBtn', dr).onclick = close;
    const rb = $('#resetBtn', dr);
    if (rb) rb.onclick = () => confirmAction(`Reset ${p.name}'s attempt?`, 'All answers, results and payment status for this student will be erased so they can take the assessment again. This cannot be undone.', 'Reset attempt', async () => {
      await api('/api/admin/reset', { id: p.id }); toast('Attempt reset', 'ok'); close(); load();
    });
    $('#delBtn', dr).onclick = () => confirmAction(`Delete ${p.name}?`, 'The student registration, answers and results will be permanently deleted. This cannot be undone.', 'Delete student', async () => {
      await api('/api/admin/delete', { id: p.id }); toast('Student deleted', 'ok'); close(); load();
    });
    $('#pwBtn', dr).onclick = () => confirmAction(`Reset ${p.name}'s password?`, 'A new 6-digit password will be created. Their current password will stop working.', 'Create new password', async () => {
      const r = await api('/api/admin/reset-password', { id: p.id });
      modal(`<div class="modal-icon" style="background:var(--ok-soft);color:var(--ok)">✓</div><h2>New password created</h2>
        <p class="muted">Share these login details with ${esc(p.name)}:</p>
        <div class="id-card"><div class="lbl">User ID</div><div class="idno" style="font-size:1.6rem">${esc(p.id)}</div><div class="lbl">Password</div><div class="idno" style="font-size:1.6rem;margin-bottom:0">${esc(r.password)}</div></div>
        <button class="btn btn-primary btn-block" data-close>Done</button>`);
    }, 'btn-primary');
    const mp = $('#markPaid', dr), mu = $('#markUnpaid', dr);
    if (mp) mp.onclick = async () => { busy(mp, true); await api('/api/admin/payment', { id: p.id, status: 'paid' }).catch((e) => toast(e.message, 'bad')); toast('Marked as paid — Result Card unlocked', 'ok'); close(); load(); openStudent(p.id); };
    if (mu) mu.onclick = async () => { busy(mu, true); await api('/api/admin/payment', { id: p.id, status: 'unpaid' }).catch((e) => toast(e.message, 'bad')); toast('Marked as unpaid'); close(); load(); openStudent(p.id); };
  }

  function confirmAction(title, msg, label, fn, cls = 'btn-danger') {
    const m = modal(`<div class="modal-icon" style="background:var(--bad-soft);color:var(--bad)">!</div><h2>${esc(title)}</h2><p class="muted">${esc(msg)}</p>
      <div class="grid-2" style="gap:10px"><button class="btn btn-outline" data-close>Cancel</button><button class="btn ${cls}" id="ok">${esc(label)}</button></div>`);
    $('#ok', m.el).onclick = async (e) => { busy(e.currentTarget, true); try { m.close(); await fn(); } catch (ex) { toast(ex.message, 'bad'); } };
  }
  function kv(k, v, raw) { return `<div class="profile-row"><span>${k}</span><span>${raw ? v : esc(v)}</span></div>`; }

  load();
})();
