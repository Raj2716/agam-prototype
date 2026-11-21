'use strict';
/*
 * In-browser backend for the static prototype (GitHub Pages).
 * Mirrors server.js routes; data lives in this browser's localStorage,
 * seeded from data/demo-data.js (dummy students).
 */
(function () {
  const { QUESTIONS, publicQuestions } = window.AGAMQuestions;
  const { score } = window.AGAMScoring;
  const DB_KEY = 'agam_demo_db_v1', SID_KEY = 'agam_demo_sid', ADMIN_KEY = 'agam_demo_admin';
  const ADMIN_PASSWORD = 'demo123';
  const MAX_VIOLATIONS = 3;

  const store = {
    get() {
      try { const s = JSON.parse(localStorage.getItem(DB_KEY)); if (s && s.students) return s; } catch {}
      return this.reset();
    },
    save(db) { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch {} },
    reset() { const db = JSON.parse(JSON.stringify(window.AGAM_SEED)); this.save(db); return db; },
  };
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { return null; } };
  const ss = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch { return null; } };

  const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
  const fail = (status, msg) => { const e = new Error(msg); e.status = status; throw e; };
  const clean = (v, max = 120) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const titleCase = (s) => s.replace(/\b([a-z])/g, (m) => m.toUpperCase());
  const normMobile = (m) => clean(m, 15).replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');

  function sanitizeAnswers(input) {
    const out = {};
    if (!input || typeof input !== 'object') return out;
    for (const q of QUESTIONS) { const v = input[q.id]; if (Number.isInteger(v) && v >= 0 && v < q.options.length) out[q.id] = v; }
    return out;
  }
  const profile = (s) => ({ id: s.id, name: s.name, dob: s.dob, grade: s.grade, school: s.school, district: s.district, mobile: s.mobile, parentName: s.parentName, createdAt: s.createdAt });
  const attemptView = (a) => !a ? { status: 'not_started' } : {
    status: a.status, violations: a.violations, maxViolations: MAX_VIOLATIONS, startedAt: a.startedAt, submittedAt: a.submittedAt,
    autoSubmitted: !!a.autoSubmitted, deadline: null, serverNow: Date.now(),
    answers: a.status === 'in_progress' ? { ...a.answers } : undefined, result: a.result || undefined,
  };
  function me(db) {
    const s = db.students.find((x) => x.id === ls(SID_KEY));
    if (!s) fail(401, 'Please log in again.');
    return s;
  }
  function admin() { if (ss(ADMIN_KEY) !== '1') fail(401, 'Admin login required.'); }
  function finalize(db, a, answers, auto) {
    a.status = 'submitted'; a.answers = answers; a.submittedAt = now(); a.autoSubmitted = !!auto; a.result = score(answers);
  }

  const routes = {
    'GET /api/health': () => ({ ok: true }),
    'GET /api/questions': () => publicQuestions(),

    'POST /api/signup': (db, b) => {
      const f = { name: titleCase(clean(b.name, 80)), dob: clean(b.dob, 10), grade: clean(b.grade, 10), school: clean(b.school, 150),
        district: titleCase(clean(b.district, 60)), mobile: normMobile(b.mobile), parentName: titleCase(clean(b.parentName, 80)) };
      if (f.name.length < 2) fail(400, "Please enter the student's full name.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f.dob) || isNaN(Date.parse(f.dob))) fail(400, 'Please enter a valid date of birth.');
      const age = (Date.now() - Date.parse(f.dob)) / (365.25 * 864e5);
      if (age < 8 || age > 25) fail(400, 'Please check the date of birth.');
      if (!f.grade) fail(400, 'Please select the grade.');
      if (f.school.length < 2) fail(400, 'Please enter the school name.');
      if (f.district.length < 2) fail(400, 'Please enter the district.');
      if (!/^[6-9]\d{9}$/.test(f.mobile)) fail(400, 'Please enter a valid 10-digit mobile number.');
      if (f.parentName.length < 2) fail(400, "Please enter the parent's name.");
      const dupe = db.students.find((s) => s.name.toLowerCase() === f.name.toLowerCase() && s.dob === f.dob && s.mobile === f.mobile);
      if (dupe) return { id: dupe.id, name: dupe.name, existing: true };
      const yy = String(new Date().getFullYear()).slice(-2);
      let id; do { id = `AGM${yy}${Math.floor(10000 + Math.random() * 90000)}`; } while (db.students.some((s) => s.id === id));
      db.students.unshift({ id, ...f, createdAt: now() });
      return { id, name: f.name, existing: false };
    },
    'POST /api/login': (db, b) => {
      const id = clean(b.id, 20).toUpperCase().replace(/\s/g, '');
      const s = db.students.find((x) => x.id === id);
      if (!s || s.dob !== clean(b.dob, 10)) fail(401, 'ID number and date of birth do not match.');
      ls(SID_KEY, s.id);
      return { ok: true };
    },
    'POST /api/find-id': (db, b) => {
      const rows = db.students.filter((s) => s.mobile === normMobile(b.mobile) && s.dob === clean(b.dob, 10));
      if (!rows.length) fail(404, 'No registration found for that mobile number and date of birth.');
      return { students: rows.map((r) => ({ id: r.id, name: r.name })) };
    },
    'POST /api/logout': () => { ls(SID_KEY, null); return { ok: true }; },
    'GET /api/me': (db) => { const s = me(db); return { profile: profile(s), attempt: attemptView(db.attempts[s.id]), examMinutes: 0 }; },

    'POST /api/exam/start': (db) => {
      const s = me(db);
      if (!db.attempts[s.id]) db.attempts[s.id] = { status: 'in_progress', answers: {}, violations: 0, violationLog: [], startedAt: now(), submittedAt: null, autoSubmitted: false, result: null };
      return { attempt: attemptView(db.attempts[s.id]), examMinutes: 0 };
    },
    'POST /api/exam/save': (db, b) => {
      const a = db.attempts[me(db).id];
      if (!a || a.status !== 'in_progress') return { ok: false };
      a.answers = sanitizeAnswers(b.answers); return { ok: true };
    },
    'POST /api/exam/violation': (db, b) => {
      const a = db.attempts[me(db).id];
      if (a && a.status === 'in_progress') { a.violations++; a.violationLog.push({ type: clean(b.type, 30), at: new Date().toISOString() }); }
      return { violations: a ? a.violations : 0, maxViolations: MAX_VIOLATIONS };
    },
    'POST /api/exam/submit': (db, b) => {
      const a = db.attempts[me(db).id];
      if (!a) fail(400, 'Exam not started.');
      if (a.status === 'submitted') return { attempt: attemptView(a) };
      const answers = sanitizeAnswers(b.answers);
      const auto = !!b.auto && a.violations >= MAX_VIOLATIONS;
      const missing = QUESTIONS.length - Object.keys(answers).length;
      if (missing > 0 && !auto) fail(400, `Please answer all questions. ${missing} remaining.`);
      finalize(db, a, answers, auto);
      return { attempt: attemptView(a) };
    },

    'POST /api/admin/login': (db, b) => { if (String(b.password || '') !== ADMIN_PASSWORD) fail(401, 'Incorrect password.'); ss(ADMIN_KEY, '1'); return { ok: true }; },
    'POST /api/admin/logout': () => { ss(ADMIN_KEY, null); return { ok: true }; },
    'GET /api/admin/students': (db) => {
      admin();
      return {
        maxViolations: MAX_VIOLATIONS,
        students: db.students.map((s) => {
          const a = db.attempts[s.id], r = a && a.result;
          return {
            ...profile(s), status: a ? a.status : 'not_started', violations: a ? a.violations : 0, startedAt: a?.startedAt || null,
            submittedAt: a?.submittedAt || null, autoSubmitted: !!a?.autoSubmitted, total: r ? r.total : null, topStream: r ? r.streams[0].key : null,
            streams: r ? r.recommendedStreams : null, dims: r ? Object.fromEntries(r.dimensions.map((d) => [d.key, d.score])) : null,
            topInterests: r ? r.topInterests.map((t) => t.name) : null,
          };
        }),
      };
    },
    'GET /api/admin/student': (db, b, url) => {
      admin();
      const s = db.students.find((x) => x.id === url.searchParams.get('id'));
      if (!s) fail(404, 'Student not found.');
      const a = db.attempts[s.id], answers = a ? a.answers : {};
      return {
        profile: profile(s),
        attempt: a ? { ...attemptView(a), answers: undefined, violationLog: a.violationLog } : { status: 'not_started' },
        responses: QUESTIONS.map((q) => ({ id: q.id, dim: q.dim, text: q.text, area: q.area, chosen: answers[q.id] ?? null,
          chosenText: answers[q.id] != null ? q.options[answers[q.id]] : null, correct: q.correct ?? null, correctText: q.correct != null ? q.options[q.correct] : null })),
      };
    },
    'POST /api/admin/reset': (db, b) => { admin(); delete db.attempts[clean(b.id, 20)]; return { ok: true }; },
    'POST /api/admin/delete': (db, b) => { admin(); const id = clean(b.id, 20); delete db.attempts[id]; db.students = db.students.filter((s) => s.id !== id); return { ok: true }; },
  };

  async function call(path, body, method) {
    await new Promise((r) => setTimeout(r, 120 + Math.random() * 120)); // feel like a network call
    const url = new URL(path, 'http://demo');
    const h = routes[`${method || (body !== undefined ? 'POST' : 'GET')} ${url.pathname}`];
    if (!h) fail(404, 'Not found');
    const db = store.get();
    const out = h(db, body || {}, url);
    store.save(db);
    return JSON.parse(JSON.stringify(out));
  }

  function exportCsv() {
    const db = store.get();
    const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const L = 'ABCDE';
    const head = ['ID', 'Name', 'DOB', 'Grade', 'School', 'District', 'Mobile', 'Parent', 'Registered', 'Status', 'Submitted', 'Auto-submitted', 'Tab violations',
      'Total /100', 'Interests /20', 'Personality /20', 'Attitude /20', 'Aptitude /25', 'Values /15', 'Numerical /7', 'Verbal /6', 'Logical /6', 'Applied /6',
      'Stream 1', 'Stream 2', 'Top interests', ...QUESTIONS.map((q) => 'Q' + q.id)];
    const lines = [head.join(',')];
    for (const s of db.students) {
      const a = db.attempts[s.id], r = a && a.result, ans = a ? a.answers : {};
      const d = r ? Object.fromEntries(r.dimensions.map((x) => [x.key, x.score])) : {};
      const ap = r ? Object.fromEntries(r.aptitudeAreas.map((x) => [x.key, x.score])) : {};
      lines.push([s.id, s.name, s.dob, s.grade, s.school, s.district, s.mobile, s.parentName, s.createdAt, a ? a.status : 'not_started', a?.submittedAt,
        a?.autoSubmitted ? 'yes' : '', a ? a.violations : 0, r?.total, d.interests, d.personality, d.attitude, d.aptitude, d.values,
        ap.numerical, ap.verbal, ap.logical, ap.applied, r?.recommendedStreams[0], r?.recommendedStreams[1], r?.topInterests.map((t) => t.name).join('; '),
        ...QUESTIONS.map((q) => (ans[q.id] != null ? L[ans[q.id]] : ''))].map(esc).join(','));
    }
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `agam-results-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  window.AGAMMock = { call, exportCsv, reset: () => { store.reset(); ls(SID_KEY, null); ss(ADMIN_KEY, null); } };

  // ---- prototype UI hints ----
  document.addEventListener('DOMContentLoaded', () => {
    const page = location.pathname.split('/').pop() || 'index.html';
    if (page === 'exam.html') return;
    const bar = document.createElement('div');
    bar.className = 'demo-bar';
    bar.innerHTML = `<b>Prototype</b> · sample data, stored only in this browser · <a href="#" id="demoReset">Reset demo data</a>`;
    document.body.prepend(bar);
    bar.querySelector('#demoReset').onclick = (e) => {
      e.preventDefault();
      if (confirm('Reset the prototype to its original sample data? Students you added in this browser will be removed.')) { window.AGAMMock.reset(); location.href = 'index.html'; }
    };
    if (page === 'index.html') {
      const login = document.querySelector('#loginForm h3');
      if (login) login.insertAdjacentHTML('afterend', `<div class="demo-hint">Try a sample student:<br>
        <button type="button" class="chip" data-id="AGM2610001" data-dob="2010-06-15">AGM2610001 · new, ready to take the test</button>
        <button type="button" class="chip" data-id="AGM2610002" data-dob="2009-11-02">AGM2610002 · completed, has a report</button></div>`);
      document.querySelectorAll('.demo-hint [data-id]').forEach((b) => b.onclick = () => {
        const f = document.querySelector('#loginForm'); f.id.value = b.dataset.id; f.dob.value = b.dataset.dob;
      });
      const nav = document.querySelector('.nav-actions');
      if (nav) nav.insertAdjacentHTML('afterbegin', '<a class="btn btn-ghost btn-sm" href="index.html#login" onclick="setTimeout(()=>location.reload(),0)">Sample login</a>');
    }
    if (page === 'admin.html') {
      const p = document.querySelector('#adminLogin .muted');
      if (p) p.innerHTML = 'Prototype password: <b>demo123</b>';
    }
  });
})();
