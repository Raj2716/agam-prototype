'use strict';
/*
 * In-browser backend for the static prototype (GitHub Pages).
 * Mirrors server.js routes; data lives in this browser's localStorage,
 * seeded from data/demo-data.js (dummy students). Payment is simulated.
 */
(function () {
  const { QUESTIONNAIRES, BOARDS, questionnaireKeyFor, publicQuestionnaire } = window.NxpathQuestions;
  const { score } = window.NxpathScoring;
  const DB_KEY = 'nxpath_demo_db_v1', SID_KEY = 'nxpath_demo_sid', ADMIN_KEY = 'nxpath_demo_admin';
  const ADMIN_PASSWORD = 'demo123';
  const MAX_VIOLATIONS = 3;
  const PAYMENT = { fee: 499, upiId: 'nxpath.demo@upi', upiName: 'Nxpath Career Navigator (demo)' };

  const store = {
    get() {
      try { const s = JSON.parse(localStorage.getItem(DB_KEY)); if (s && s.students) return s; } catch {}
      return this.reset();
    },
    save(db) { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch {} },
    reset() { const db = JSON.parse(JSON.stringify(window.NXPATH_SEED)); this.save(db); return db; },
  };
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { return null; } };
  const ss = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch { return null; } };
  async function hash(pw) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('nxpath:' + pw));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
  const fail = (status, msg) => { const e = new Error(msg); e.status = status; throw e; };
  const clean = (v, max = 120) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const titleCase = (s) => s.replace(/\b([a-z])/g, (m) => m.toUpperCase());
  const normMobile = (m) => clean(m, 15).replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');

  function sanitizeAnswers(qnKey, input) {
    const out = {};
    if (!input || typeof input !== 'object') return out;
    for (const q of QUESTIONNAIRES[qnKey].questions) {
      const v = input[q.id];
      if (q.type === 'text') { const t = clean(v, 300); if (t) out[q.id] = t; }
      else if (q.type === 'multi') { if (Array.isArray(v)) { const a = [...new Set(v.filter((x) => Number.isInteger(x) && x >= 0 && x < q.options.length))].slice(0, q.max); if (a.length) out[q.id] = a; } }
      else if (Number.isInteger(v) && v >= 0 && v < q.options.length) out[q.id] = v;
    }
    return out;
  }
  const missingRequired = (k, a) => QUESTIONNAIRES[k].questions.filter((x) => !x.optional && a[x.id] === undefined).length;
  const profile = (s) => {
    const k = questionnaireKeyFor(s.board, s.grade);
    return { id: s.id, name: s.name, dob: s.dob, grade: s.grade, school: s.school, district: s.district, mobile: s.mobile, email: s.email || '', parentName: s.parentName, createdAt: s.createdAt,
      board: s.board, boardName: (BOARDS[s.board] || BOARDS.state).name, questionnaire: k, questionnaireTitle: QUESTIONNAIRES[k].title };
  };
  const paymentOf = (a) => ({ required: true, fee: PAYMENT.fee, status: a ? a.paymentStatus : 'unpaid', method: a?.paymentMethod || null, ref: a?.paymentRef || null, paidAt: a?.paidAt || null });
  function attemptView(a, admin) {
    if (!a) return { status: 'not_started', payment: paymentOf(null) };
    const payment = paymentOf(a);
    const unlocked = admin || payment.status === 'paid';
    return {
      status: a.status, questionnaire: a.questionnaire, violations: a.violations, maxViolations: MAX_VIOLATIONS, startedAt: a.startedAt, submittedAt: a.submittedAt,
      autoSubmitted: !!a.autoSubmitted, deadline: null, serverNow: Date.now(),
      answers: a.status === 'in_progress' ? { ...a.answers } : undefined, result: a.result && unlocked ? (admin ? a.result : (({ nextSteps, ...rest }) => rest)(a.result)) : undefined, locked: !!a.result && !unlocked, payment,
    };
  }
  function me(db) { const s = db.students.find((x) => x.id === ls(SID_KEY)); if (!s) fail(401, 'Please log in again.'); return s; }
  function admin() { if (ss(ADMIN_KEY) !== '1') fail(401, 'Admin login required.'); }

  const routes = {
    'GET /api/health': () => ({ ok: true }),
    'GET /api/config': () => ({ payment: PAYMENT, boards: Object.values(BOARDS), maxViolations: MAX_VIOLATIONS }),

    'POST /api/signup': async (db, b) => {
      const f = { board: clean(b.board, 10), name: titleCase(clean(b.name, 80)), dob: clean(b.dob, 10), grade: clean(b.grade, 10), school: clean(b.school, 150),
        district: titleCase(clean(b.district, 60)), mobile: normMobile(b.mobile), email: clean(b.email, 120).toLowerCase(), parentName: titleCase(clean(b.parentName, 80)), password: String(b.password || '') };
      if (!BOARDS[f.board]) fail(400, 'Please choose your board.');
      if (f.name.length < 2) fail(400, "Please enter the student's full name.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f.dob) || isNaN(Date.parse(f.dob))) fail(400, 'Please enter a valid date of birth.');
      const age = (Date.now() - Date.parse(f.dob)) / (365.25 * 864e5);
      if (age < 8 || age > 25) fail(400, 'Please check the date of birth.');
      if (!/^(6|7|8|9|10|11|12)$/.test(f.grade)) fail(400, 'Please select the grade.');
      if (f.school.length < 2) fail(400, 'Please enter the school name.');
      if (f.district.length < 2) fail(400, 'Please enter the district.');
      if (!/^[6-9]\d{9}$/.test(f.mobile)) fail(400, "Please enter a valid 10-digit parent's mobile number.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email)) fail(400, "Please enter a valid parent's email address.");
      if (f.parentName.length < 2) fail(400, "Please enter the parent's name.");
      if (f.password.length < 6) fail(400, 'Password must be at least 6 characters.');
      const dupe = db.students.find((s) => s.name.toLowerCase() === f.name.toLowerCase() && s.dob === f.dob && s.mobile === f.mobile);
      if (dupe) return { id: dupe.id, name: dupe.name, existing: true };
      const yy = String(new Date().getFullYear()).slice(-2);
      let id; do { id = `NXP${yy}${Math.floor(10000 + Math.random() * 90000)}`; } while (db.students.some((s) => s.id === id));
      const { password, ...rest } = f;
      db.students.unshift({ id, ...rest, passwordHash: await hash(password), createdAt: now() });
      return { id, name: f.name, existing: false, questionnaire: QUESTIONNAIRES[questionnaireKeyFor(f.board, f.grade)].title };
    },
    'POST /api/login': async (db, b) => {
      const id = clean(b.id, 20).toUpperCase().replace(/\s/g, '');
      const s = db.students.find((x) => x.id === id);
      if (!s || s.passwordHash !== await hash(String(b.password || ''))) fail(401, 'User ID and password do not match.');
      ls(SID_KEY, s.id);
      return { ok: true };
    },
    'POST /api/find-id': (db, b) => {
      const rows = db.students.filter((s) => s.mobile === normMobile(b.mobile) && s.dob === clean(b.dob, 10));
      if (!rows.length) fail(404, 'No registration found for that mobile number and date of birth.');
      return { students: rows.map((r) => ({ id: r.id, name: r.name })) };
    },
    'POST /api/logout': () => { ls(SID_KEY, null); return { ok: true }; },
    'GET /api/me': (db) => { const s = me(db); return { profile: profile(s), attempt: attemptView(db.attempts[s.id]), examMinutes: 0, payment: PAYMENT }; },

    'POST /api/exam/start': (db) => {
      const s = me(db);
      if (!db.attempts[s.id]) db.attempts[s.id] = { status: 'in_progress', questionnaire: questionnaireKeyFor(s.board, s.grade), answers: {}, violations: 0, violationLog: [],
        startedAt: now(), submittedAt: null, autoSubmitted: false, result: null, paymentStatus: 'unpaid' };
      return { attempt: attemptView(db.attempts[s.id]), examMinutes: 0 };
    },
    'GET /api/questions': (db) => { const s = me(db); const a = db.attempts[s.id]; return publicQuestionnaire(a ? a.questionnaire : questionnaireKeyFor(s.board, s.grade)); },
    'POST /api/exam/save': (db, b) => {
      const a = db.attempts[me(db).id];
      if (!a || a.status !== 'in_progress') return { ok: false };
      a.answers = sanitizeAnswers(a.questionnaire, b.answers); return { ok: true };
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
      const answers = sanitizeAnswers(a.questionnaire, b.answers);
      const auto = !!b.auto && a.violations >= MAX_VIOLATIONS;
      const missing = missingRequired(a.questionnaire, answers);
      if (missing > 0 && !auto) fail(400, `Please answer all questions. ${missing} remaining.`);
      Object.assign(a, { status: 'submitted', answers, submittedAt: now(), autoSubmitted: auto, result: score(a.questionnaire, answers) });
      return { attempt: attemptView(a) };
    },
    // Prototype: the payment is simulated and verified instantly.
    'POST /api/payment': (db, b) => {
      const a = db.attempts[me(db).id];
      const ref = clean(b.ref, 40).replace(/\s/g, '');
      if (!/^[A-Za-z0-9]{6,35}$/.test(ref)) fail(400, 'Please enter the transaction / UTR reference number from your payment app (any 6+ letters/digits in this prototype).');
      if (!a || a.status !== 'submitted') fail(400, 'Payment can be submitted only after the assessment is completed.');
      Object.assign(a, { paymentStatus: 'paid', paymentMethod: clean(b.method, 20) || 'UPI', paymentRef: ref, paidAt: now() });
      return { attempt: attemptView(a) };
    },
    'POST /api/enquiry': (db, b) => {
      const e = { name: titleCase(clean(b.name, 80)), phone: normMobile(b.phone), email: clean(b.email, 120), role: clean(b.role, 40), topic: clean(b.topic, 80), message: clean(b.message, 1000) };
      if (e.name.length < 2) fail(400, 'Please enter your name.');
      if (!/^[6-9]\d{9}$/.test(e.phone)) fail(400, 'Please enter a valid 10-digit mobile number.');
      db.enquiries = db.enquiries || [];
      db.enquiries.unshift({ id: Date.now(), ...e, createdAt: now() });
      return { ok: true };
    },

    'POST /api/admin/login': (db, b) => { if (String(b.password || '') !== ADMIN_PASSWORD) fail(401, 'Incorrect password.'); ss(ADMIN_KEY, '1'); return { ok: true }; },
    'POST /api/admin/logout': () => { ss(ADMIN_KEY, null); return { ok: true }; },
    'GET /api/admin/students': (db) => {
      admin();
      return {
        maxViolations: MAX_VIOLATIONS, paymentRequired: true,
        students: db.students.map((s) => {
          const a = db.attempts[s.id], r = a && a.result, k = a ? a.questionnaire : questionnaireKeyFor(s.board, s.grade);
          return {
            ...profile(s), boardName: (BOARDS[s.board] || BOARDS.state).short, questionnaire: k, questionnaireTitle: QUESTIONNAIRES[k].title,
            status: a ? a.status : 'not_started', violations: a ? a.violations : 0, startedAt: a?.startedAt || null, submittedAt: a?.submittedAt || null,
            autoSubmitted: !!a?.autoSubmitted, total: r ? r.total : null, topStream: r ? r.streams[0].key : null, streams: r ? r.recommendedStreams : null,
            topInterests: r ? r.topInterests.map((t) => t.name) : null, payment: a && a.status === 'submitted' ? a.paymentStatus : null, paymentRef: a?.paymentRef || null, paymentMethod: a?.paymentMethod || null,
          };
        }),
      };
    },
    'GET /api/admin/student': (db, b, url) => {
      admin();
      const s = db.students.find((x) => x.id === url.searchParams.get('id'));
      if (!s) fail(404, 'Student not found.');
      const a = db.attempts[s.id], answers = a ? a.answers : {};
      const qn = QUESTIONNAIRES[a ? a.questionnaire : questionnaireKeyFor(s.board, s.grade)];
      const sec = Object.fromEntries(qn.sections.map((x) => [x.key, x.name]));
      return {
        profile: profile(s), questionnaireTitle: qn.title,
        attempt: a ? { ...attemptView(a, true), answers: undefined, violationLog: a.violationLog } : { status: 'not_started' },
        responses: qn.questions.map((q) => {
          const v = answers[q.id];
          const chosenText = v === undefined ? null : q.type === 'text' ? v : q.type === 'multi' ? v.map((i) => q.options[i]).join(', ') : q.options[v];
          return { id: q.id, dim: q.dim, section: sec[q.dim], type: q.type, text: q.text, chosen: v ?? null, chosenText, correct: q.correct ?? null, correctText: q.correct != null ? q.options[q.correct] : null };
        }),
      };
    },
    'POST /api/admin/reset': (db, b) => { admin(); delete db.attempts[clean(b.id, 20)]; return { ok: true }; },
    'POST /api/admin/delete': (db, b) => { admin(); const id = clean(b.id, 20); delete db.attempts[id]; db.students = db.students.filter((s) => s.id !== id); return { ok: true }; },
    'POST /api/admin/payment': (db, b) => {
      admin(); const a = db.attempts[clean(b.id, 20)];
      if (a) { a.paymentStatus = b.status === 'paid' ? 'paid' : 'unpaid'; a.paidAt = a.paymentStatus === 'paid' ? now() : null; }
      return { ok: true };
    },
    'POST /api/admin/reset-password': async (db, b) => {
      admin(); const s = db.students.find((x) => x.id === clean(b.id, 20));
      if (!s) fail(404, 'Student not found.');
      const pw = String(Math.floor(100000 + Math.random() * 900000));
      s.passwordHash = await hash(pw);
      return { password: pw };
    },
    'GET /api/admin/enquiries': (db) => { admin(); return { enquiries: db.enquiries || [] }; },
  };

  async function call(path, body, method) {
    await new Promise((r) => setTimeout(r, 120 + Math.random() * 120)); // feel like a network call
    const url = new URL(path, 'http://demo');
    const h = routes[`${method || (body !== undefined ? 'POST' : 'GET')} ${url.pathname}`];
    if (!h) fail(404, 'Not found');
    const db = store.get();
    const out = await h(db, body || {}, url);
    store.save(db);
    return JSON.parse(JSON.stringify(out));
  }

  function exportCsv() {
    const db = store.get();
    const esc = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const L = 'ABCDE';
    const head = ['ID', 'Name', 'DOB', 'Grade', 'Board', 'Questionnaire', 'School', 'District', 'Mobile', 'Email', 'Parent', 'Registered', 'Status', 'Submitted', 'Auto-submitted', 'Tab violations',
      'Payment', 'Payment ref', 'Total /100', 'Interests', 'Personality', 'Attitude', 'Aptitude', 'Values', 'Numerical', 'Verbal', 'Logical', 'Applied', 'Stream 1', 'Stream 2', 'Top interests',
      ...Array.from({ length: 100 }, (_, i) => 'Q' + (i + 1))];
    const lines = [head.join(',')];
    for (const s of db.students) {
      const a = db.attempts[s.id], r = a && a.result, ans = a ? a.answers : {};
      const k = a ? a.questionnaire : questionnaireKeyFor(s.board, s.grade);
      const d = r ? Object.fromEntries(r.dimensions.map((x) => [x.key, `${x.score}/${x.max}`])) : {};
      const ap = r ? Object.fromEntries(r.aptitudeAreas.map((x) => [x.key, `${x.score}/${x.max}`])) : {};
      lines.push([s.id, s.name, s.dob, s.grade, (BOARDS[s.board] || BOARDS.state).name, QUESTIONNAIRES[k].title, s.school, s.district, s.mobile, s.email, s.parentName, s.createdAt,
        a ? a.status : 'not_started', a?.submittedAt, a?.autoSubmitted ? 'yes' : '', a ? a.violations : 0, a && a.status === 'submitted' ? a.paymentStatus : '', a?.paymentRef,
        r?.total, d.interests, d.personality, d.attitude, d.aptitude, d.values, ap.numerical, ap.verbal, ap.logical, ap.applied,
        r?.recommendedStreams[0], r?.recommendedStreams[1], r?.topInterests.map((t) => t.name).join('; '),
        ...Array.from({ length: 100 }, (_, i) => (ans[i + 1] != null ? L[ans[i + 1]] : ''))].map(esc).join(','));
    }
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `nxpath-results-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  window.NxpathMock = { call, exportCsv, reset: () => { store.reset(); ls(SID_KEY, null); ss(ADMIN_KEY, null); } };

  // ---- prototype UI hints ----
  document.addEventListener('DOMContentLoaded', () => {
    const page = location.pathname.split('/').pop() || 'index.html';
    if (page === 'exam.html') return;
    const bar = document.createElement('div');
    bar.className = 'demo-bar';
    bar.innerHTML = `<b>Prototype</b> · sample data, stored only in this browser · payment is simulated · <a href="#" id="demoReset">Reset demo data</a>`;
    document.body.prepend(bar);
    bar.querySelector('#demoReset').onclick = (e) => {
      e.preventDefault();
      if (confirm('Reset the prototype to its original sample data? Students you added in this browser will be removed.')) { window.NxpathMock.reset(); location.href = 'index.html'; }
    };
    if (page === 'login.html') {
      const h = document.querySelector('#loginForm h3');
      if (h) h.insertAdjacentHTML('afterend', `<div class="demo-hint">Try a sample student (password <b>demo1234</b>):<br>
        <button type="button" class="chip" data-id="NXP2610001">NXP2610001 · State Board, Class 10 · ready to take the test</button>
        <button type="button" class="chip" data-id="NXP2610003">NXP2610003 · CBSE, Class 9 · ready to take the test</button>
        <button type="button" class="chip" data-id="NXP2610004">NXP2610004 · International, Class 12 · Grade 11 &amp; 12 test</button>
        <button type="button" class="chip" data-id="NXP2610002">NXP2610002 · completed &amp; paid · has a Result Card</button></div>`);
      document.querySelectorAll('.demo-hint [data-id]').forEach((b) => b.onclick = () => {
        const f = document.querySelector('#loginForm'); f.id.value = b.dataset.id; f.password.value = 'demo1234';
      });
    }
    if (page === 'admin.html') {
      const p = document.querySelector('#adminLogin .muted');
      if (p) p.innerHTML = 'Prototype password: <b>demo123</b>';
    }
  });
})();
