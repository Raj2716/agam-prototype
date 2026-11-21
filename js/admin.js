'use strict';
(function () {
  let all = [], maxV = 3, sortKey = 'submittedAt', sortDir = -1, refreshTimer;
  const DIM_LABELS = { interests: ['Interests', 20], personality: ['Personality', 20], attitude: ['Attitude', 20], aptitude: ['Aptitude', 25], values: ['Values', 15] };
  const STATUS = { submitted: '<span class="badge ok">Completed</span>', in_progress: '<span class="badge warn">In progress</span>', not_started: '<span class="badge">Not started</span>' };

  async function load(silent) {
    try {
      const r = await api('/api/admin/students');
      all = r.students; maxV = r.maxViolations;
      $('#loginView').classList.add('hidden');
      $('#dashView').classList.remove('hidden');
      $('#adminNav').classList.remove('hidden');
      fillFilters(); renderStats(); renderTable();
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
  $('#exportCsv').onclick = () => { if (window.AGAMMock) window.AGAMMock.exportCsv(); else location.href = 'api/admin/export.csv'; };

  function fillFilters() {
    const opts = (sel, vals) => {
      const el = $(sel), cur = el.value, first = el.options[0].outerHTML;
      el.innerHTML = first + [...new Set(vals)].filter(Boolean).sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true })).map((v) => `<option>${esc(v)}</option>`).join('');
      el.value = cur;
    };
    opts('#fSchool', all.map((s) => s.school));
    opts('#fDistrict', all.map((s) => s.district));
    opts('#fGrade', all.map((s) => s.grade));
  }

  function renderStats() {
    const done = all.filter((s) => s.status === 'submitted');
    const prog = all.filter((s) => s.status === 'in_progress').length;
    const avg = done.length ? (done.reduce((t, s) => t + s.total, 0) / done.length).toFixed(1) : '—';
    const flagged = all.filter((s) => s.violations > 0).length;
    $('#stats').innerHTML = [
      ['Registered', all.length, `${new Set(all.map((s) => s.school)).size} schools`],
      ['Completed', done.length, all.length ? Math.round(done.length / all.length * 100) + '% of registered' : ''],
      ['Writing now', prog, 'In progress'],
      ['Average score', avg, 'out of 100'],
      ['Flagged', flagged, 'Left the exam screen'],
    ].map(([k, v, s]) => `<div class="card stat"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`).join('');

    const hbars = (pairs, max, fmt = (v) => v) => pairs.length ? pairs.map(([k, v]) => `
      <div class="hbar"><span title="${esc(k)}">${esc(k)}</span><div class="bar"><i class="positive" style="width:${max ? Math.max(2, v / max * 100) : 0}%"></i></div><b>${fmt(v)}</b></div>`).join('')
      : '<div class="muted small">No completed assessments yet.</div>';
    const streamCounts = {};
    done.forEach((s) => { streamCounts[s.topStream] = (streamCounts[s.topStream] || 0) + 1; });
    const sp = Object.entries(streamCounts).sort((a, b) => b[1] - a[1]);
    $('#streamChart').innerHTML = hbars(sp, sp[0]?.[1]);
    const dp = Object.entries(DIM_LABELS).map(([k, [lab, mx]]) => [lab + ' /' + mx, done.length ? Math.round(done.reduce((t, s) => t + s.dims[k], 0) / done.length / mx * 100) : 0]);
    $('#dimChart').innerHTML = done.length ? hbars(dp, 100, (v) => v + '%') : hbars([], 0);
    const sc = {};
    all.forEach((s) => { sc[s.school] = (sc[s.school] || 0) + 1; });
    const scp = Object.entries(sc).sort((a, b) => b[1] - a[1]).slice(0, 6);
    $('#schoolChart').innerHTML = scp.length ? hbars(scp, scp[0][1]) : '<div class="muted small">No registrations yet.</div>';
  }

  function filtered() {
    const q = $('#q').value.trim().toLowerCase();
    const school = $('#fSchool').value, dist = $('#fDistrict').value, grade = $('#fGrade').value, st = $('#fStatus').value;
    return all.filter((s) =>
      (!q || [s.id, s.name, s.school, s.district, s.mobile, s.parentName].some((v) => String(v).toLowerCase().includes(q))) &&
      (!school || s.school === school) && (!dist || s.district === dist) && (!grade || s.grade === grade) &&
      (!st || (st === 'flagged' ? s.violations > 0 : s.status === st)))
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
        <td style="max-width:220px;overflow:hidden;text-overflow:ellipsis">${esc(s.school)}</td>
        <td>${esc(s.district)}</td><td>${esc(s.grade)}</td>
        <td>${STATUS[s.status]}${s.autoSubmitted ? ' <span class="badge bad">Auto</span>' : ''}</td>
        <td class="tnum">${s.total != null ? s.total : '—'}</td>
        <td>${s.topStream ? `<span class="badge brand">${esc(s.topStream)}</span>` : '—'}</td>
        <td>${s.violations ? `<span class="badge ${s.violations >= maxV ? 'bad' : 'warn'}">${s.violations}</span>` : '<span class="muted">0</span>'}</td>
        <td class="muted">${fmtDateTime(s.submittedAt)}</td>
      </tr>`).join('') : `<tr><td colspan="10" class="empty">${all.length ? 'No students match these filters.' : 'No students have registered yet.'}</td></tr>`;
  }

  ['#q', '#fSchool', '#fDistrict', '#fGrade', '#fStatus'].forEach((s) => $(s).addEventListener('input', renderTable));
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
    const L = 'ABCDE';
    const dimNames = { interests: 'Career Interests & Curiosity', personality: 'Personality-related Preferences', attitude: 'Attitude & Learning Approach', aptitude: 'Aptitude & Reasoning Evidence', values: 'Values, Aspirations & Career Awareness' };
    let lastDim = '';
    const respRows = d.responses.map((r) => {
      const head = r.dim !== lastDim ? `<tr><td colspan="3" style="background:var(--surface-2);font-weight:800;font-size:.8rem;text-transform:uppercase;letter-spacing:.05em;color:var(--ink-2)">${dimNames[r.dim]}</td></tr>` : '';
      lastDim = r.dim;
      let ans = r.chosen == null ? '<span class="badge">Not answered</span>' : `<b>${L[r.chosen]}.</b> ${esc(r.chosenText)}`;
      if (r.correct != null && r.chosen != null) ans += r.chosen === r.correct ? ' <span class="badge ok">✓ Correct</span>' : ` <span class="badge bad">✗</span> <span class="muted small">Correct: ${L[r.correct]}. ${esc(r.correctText)}</span>`;
      return `${head}<tr><td>${r.id}</td><td>${esc(r.text)}</td><td style="min-width:220px">${ans}</td></tr>`;
    }).join('');

    dr.innerHTML = `
      <div class="drawer-head">
        <div><div class="muted small" style="font-weight:700">${esc(p.id)}</div><h3 style="margin:0">${esc(p.name)}</h3></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
          ${a.status !== 'not_started' ? '<button class="btn btn-outline btn-sm" id="resetBtn">Reset attempt</button>' : ''}
          <button class="btn btn-danger btn-sm" id="delBtn">Delete</button>
          <button class="btn btn-ghost btn-sm" id="closeBtn">✕</button>
        </div>
      </div>
      <div class="drawer-body">
        <section class="card card-pad">
          <div class="two-col" style="gap:0 30px">
            <div>
              ${kv('Grade', p.grade)}${kv('School', p.school)}${kv('District', p.district)}${kv('Date of birth', fmtDate(p.dob))}
            </div>
            <div>
              ${kv('Mobile', p.mobile)}${kv('Parent', p.parentName)}${kv('Registered', fmtDateTime(p.createdAt))}
              ${kv('Status', (STATUS[a.status] || '') + (a.autoSubmitted ? ' <span class="badge bad">Auto-submitted</span>' : ''), true)}
            </div>
          </div>
          ${a.status !== 'not_started' ? `<div style="margin-top:14px" class="small">
            <b>Started:</b> ${fmtDateTime(a.startedAt)} &nbsp;·&nbsp; <b>Submitted:</b> ${fmtDateTime(a.submittedAt)} &nbsp;·&nbsp;
            <b>Tab / screen warnings:</b> <span class="badge ${a.violations ? 'bad' : 'ok'}">${a.violations || 0}</span>
            ${(a.violationLog || []).length ? `<div class="muted" style="margin-top:6px">${a.violationLog.map((v) => `${esc(v.type.replace('_', ' '))} at ${new Date(v.at).toLocaleTimeString('en-IN')}`).join(' · ')}</div>` : ''}
          </div>` : ''}
        </section>
        ${a.result ? renderReport(a.result, { name: p.name.split(' ')[0] }) : '<div class="card card-pad muted">This student has not submitted the assessment yet.</div>'}
        <section class="card">
          <div class="section-title" style="padding:20px 20px 0"><h3>All responses</h3><span class="muted small">${d.responses.filter((r) => r.chosen != null).length} / 100 answered</span></div>
          <div class="table-wrap" style="max-height:none"><table class="data resp-table"><tbody>${respRows}</tbody></table></div>
        </section>
      </div>`;
    if (a.result) animateReport(dr);
    $('#closeBtn', dr).onclick = close;
    const rb = $('#resetBtn', dr);
    if (rb) rb.onclick = () => confirmAction(`Reset ${p.name}'s attempt?`, 'All answers and results for this student will be erased so they can take the assessment again. This cannot be undone.', 'Reset attempt', async () => {
      await api('/api/admin/reset', { id: p.id }); toast('Attempt reset', 'ok'); close(); load();
    });
    $('#delBtn', dr).onclick = () => confirmAction(`Delete ${p.name}?`, 'The student registration, answers and results will be permanently deleted. This cannot be undone.', 'Delete student', async () => {
      await api('/api/admin/delete', { id: p.id }); toast('Student deleted', 'ok'); close(); load();
    });
  }

  function confirmAction(title, msg, label, fn) {
    const m = modal(`<div class="modal-icon" style="background:var(--bad-soft);color:var(--bad)">!</div><h2>${esc(title)}</h2><p class="muted">${esc(msg)}</p>
      <div class="grid-2" style="gap:10px"><button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-danger" id="ok">${esc(label)}</button></div>`);
    $('#ok', m.el).onclick = async (e) => { busy(e.currentTarget, true); try { await fn(); m.close(); } catch (ex) { toast(ex.message, 'bad'); busy(e.currentTarget, false); } };
  }
  function kv(k, v, raw) { return `<div class="profile-row"><span>${k}</span><span>${raw ? v : esc(v)}</span></div>`; }

  load();
})();
