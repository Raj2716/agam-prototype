'use strict';
/*
 * In-browser backend for the static prototype (GitHub Pages).
 * Mirrors server.js routes; data lives in this browser's localStorage,
 * seeded from data/demo-data.js (dummy students). No real money moves:
 * the UPI transaction ID is checked by hand in Admin → Payments, as on the real site.
 */
(function () {
  const { QUESTIONNAIRES, BOARDS, questionnaireKeyFor, publicQuestionnaire } = window.NxpathQuestions;
  const { score } = window.NxpathScoring;
  const { normUtr, validUtr, accessOf, checkSheetRow, slipPassword, SCHOOL_PAY_MODES, schoolPayStatus } = window.NxpathAccess;
  const DB_KEY = 'nxpath_demo_db_v4', SID_KEY = 'nxpath_demo_sid', ADMIN_KEY = 'nxpath_demo_admin';
  const ADMIN_PASSWORD = 'demo123';
  const MAX_VIOLATIONS = 3;
  const randInt = (n) => Math.floor(Math.random() * n);

  const store = {
    get() {
      try { const s = JSON.parse(localStorage.getItem(DB_KEY)); if (s && s.students) return s; } catch {}
      return this.reset();
    },
    save(db) { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch {} },
    reset() {
      const db = JSON.parse(JSON.stringify(window.NXPATH_SEED));
      const hour = new Date(); hour.setMinutes(0, 0, 0);
      (db.batches || []).forEach((b) => { if (b.rel) { b.windowStart = hour.getTime() + b.rel[0] * 3600e3; b.windowEnd = hour.getTime() + b.rel[1] * 3600e3; delete b.rel; } });
      this.save(db); return db;
    },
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
      board: s.board, boardName: (BOARDS[s.board] || BOARDS.state).name, questionnaire: k, questionnaireTitle: QUESTIONNAIRES[k].title, source: s.source || 'individual', batchId: s.batchId || null };
  };
  const batchOf = (db, s) => (s.source === 'school' ? (db.batches || []).find((b) => b.id === s.batchId) || null : null);
  const batchView = (b) => (b ? { id: b.id, school: b.school, district: b.district, board: b.board, windowStart: b.windowStart || null, windowEnd: b.windowEnd || null } : null);
  const accessFor = (db, s) => { const b = batchOf(db, s); return accessOf({ source: s.source, payStatus: s.payStatus, fee: db.settings.fee, schoolPaid: !!b && schoolPayStatus(b.feeTotal, b.feePaid) === 'paid', windowStart: b?.windowStart || null, windowEnd: b?.windowEnd || null, now: Date.now() }); };
  const payView = (db, s) => ({ required: s.source !== 'school' && db.settings.fee > 0, fee: db.settings.fee, status: s.source === 'school' ? 'school' : s.payStatus,
    ref: s.payRef || null, note: s.payNote || null, submittedAt: s.payAt || null, paidAt: s.paidAt || null });
  const deadlineOf = (a, b) => (a && b && b.windowEnd ? b.windowEnd : null);
  function closeIfOverdue(db, s, a) {
    const dl = deadlineOf(a, batchOf(db, s));
    if (a && a.status === 'in_progress' && dl && Date.now() > dl + 30e3) Object.assign(a, { status: 'submitted', submittedAt: now(), autoSubmitted: true, result: score(a.questionnaire, a.answers) });
    return a;
  }
  function attemptView(a, admin, batch) {
    if (!a) return { status: 'not_started' };
    return {
      status: a.status, questionnaire: a.questionnaire, violations: a.violations, maxViolations: MAX_VIOLATIONS, startedAt: a.startedAt, submittedAt: a.submittedAt,
      autoSubmitted: !!a.autoSubmitted, deadline: deadlineOf(a, batch), serverNow: Date.now(),
      answers: a.status === 'in_progress' ? { ...a.answers } : undefined, result: a.result ? (admin ? a.result : (({ nextSteps, ...rest }) => rest)(a.result)) : undefined,
    };
  }
  const FEEDBACK = { clarity: { yes: 'Yes', mostly: 'Mostly', no: 'No' }, helpful: { yes: 'Yes', little: 'A little', no: 'Not really' } };
  const fbOf = (db, id) => (db.feedback || {})[id] || null;
  const maskEmail = (e) => { const [n, d] = String(e).split('@'); return d ? n.slice(0, 2) + '•'.repeat(Math.max(3, n.length - 2)) + '@' + d : ''; };
  function me(db) { const s = db.students.find((x) => x.id === ls(SID_KEY)); if (!s) fail(401, 'Please log in again.'); return s; }
  function admin() { if (ss(ADMIN_KEY) !== '1') fail(401, 'Admin login required.'); }

  const routes = {
    'GET /api/health': () => ({ ok: true }),
    'GET /api/config': (db) => ({ payment: { fee: db.settings.fee }, boards: Object.values(BOARDS), maxViolations: MAX_VIOLATIONS }),

    'POST /api/signup': async (db, b) => {
      const f = { board: clean(b.board, 10), name: titleCase(clean(b.name, 80)), dob: clean(b.dob, 10), grade: clean(b.grade, 10), school: clean(b.school, 150),
        district: titleCase(clean(b.district, 60)), mobile: normMobile(b.mobile), email: clean(b.email, 120).toLowerCase(), parentName: titleCase(clean(b.parentName, 80)), password: String(b.password || '') };
      if (!BOARDS[f.board]) fail(400, 'Please choose your board.');
      if (f.name.length < 2) fail(400, "Please enter the student's full name.");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f.dob) || isNaN(Date.parse(f.dob))) fail(400, 'Please enter a valid date of birth.');
      const age = (Date.now() - Date.parse(f.dob)) / (365.25 * 864e5);
      if (age < 8 || age > 25) fail(400, 'Please check the date of birth.');
      if (!/^(9|10|11|12)$/.test(f.grade)) fail(400, 'Please select the grade.');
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
      db.students.unshift({ id, ...rest, passwordHash: await hash(password), createdAt: now(), source: 'individual', payStatus: 'unpaid' });
      return { id, name: f.name, existing: false, questionnaire: QUESTIONNAIRES[questionnaireKeyFor(f.board, f.grade)].title, fee: db.settings.fee };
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
    'GET /api/me': (db) => {
      const s = me(db), b = batchOf(db, s), a = closeIfOverdue(db, s, db.attempts[s.id]);
      return { profile: profile(s), attempt: attemptView(a, false, b), access: accessFor(db, s), batch: batchView(b), serverNow: Date.now(), examMinutes: 0,
        payment: { ...payView(db, s), upiId: db.settings.upiId, upiName: db.settings.upiName }, feedback: fbOf(db, s.id) };
    },
    'POST /api/feedback': (db, b) => {
      const s = me(db), a = db.attempts[s.id];
      if (!a || a.status !== 'submitted') fail(400, 'You can give feedback after finishing the assessment.');
      const rating = Number(b.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail(400, 'Please choose a rating from 1 to 5 stars.');
      db.feedback = db.feedback || {};
      const prev = db.feedback[s.id];
      db.feedback[s.id] = { rating, clarity: FEEDBACK.clarity[b.clarity] ? b.clarity : '', helpful: FEEDBACK.helpful[b.helpful] ? b.helpful : '',
        comment: String(b.comment ?? '').trim().slice(0, 1000), createdAt: prev ? prev.createdAt : now(), updatedAt: now() };
      return { feedback: db.feedback[s.id] };
    },
    // Prototype: no email is sent; the code is shown on screen instead.
    'POST /api/forgot-password': (db, b) => {
      const id = clean(b.id, 20).toUpperCase().replace(/\s/g, '');
      if (!id) fail(400, 'Enter your User ID.');
      const s = db.students.find((x) => x.id === id);
      if (!s) fail(404, 'No student found with that User ID. Check it, or use "Find your User ID" below the login form.');
      if (!s.email) fail(400, "There's no parent email saved for this User ID. Please contact us to reset the password.");
      const code = String(randInt(1e6)).padStart(6, '0');
      ss('nxpath_demo_reset', JSON.stringify({ id, code, exp: Date.now() + 10 * 60e3, tries: 0 }));
      return { email: maskEmail(s.email), minutes: 10, demoCode: code };
    },
    'POST /api/reset-password': async (db, b) => {
      const id = clean(b.id, 20).toUpperCase().replace(/\s/g, ''), code = clean(b.code, 12).replace(/\D/g, ''), pw = String(b.password || '');
      if (!/^\d{6}$/.test(code)) fail(400, 'Enter the 6-digit code from the email.');
      if (pw.length < 6 || pw.length > 64) fail(400, 'Password must be at least 6 characters.');
      let r = null; try { r = JSON.parse(ss('nxpath_demo_reset')); } catch {}
      if (!r || r.id !== id || r.exp < Date.now()) fail(400, 'This code has expired. Please ask for a new one.');
      if (r.tries >= 5) fail(400, 'Too many wrong codes. Please ask for a new one.');
      if (r.code !== code) { r.tries++; ss('nxpath_demo_reset', JSON.stringify(r)); const left = 5 - r.tries; fail(400, left > 0 ? `That code is not right. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'That code is not right. Please ask for a new one.'); }
      const s = db.students.find((x) => x.id === id);
      s.passwordHash = await hash(pw); delete s.issuedPassword;
      ss('nxpath_demo_reset', null); ls(SID_KEY, s.id);
      return { ok: true };
    },

    'POST /api/exam/start': (db) => {
      const s = me(db), b = batchOf(db, s);
      if (!db.attempts[s.id]) {
        const acc = accessFor(db, s);
        if (!acc.canStart) fail(403, 'The test is not available yet.');
        db.attempts[s.id] = { status: 'in_progress', questionnaire: questionnaireKeyFor(s.board, s.grade), answers: {}, violations: 0, violationLog: [],
          startedAt: now(), submittedAt: null, autoSubmitted: false, result: null };
      }
      return { attempt: attemptView(closeIfOverdue(db, s, db.attempts[s.id]), false, b), examMinutes: 0 };
    },
    'GET /api/questions': (db) => { const s = me(db); const a = db.attempts[s.id]; return publicQuestionnaire(a ? a.questionnaire : questionnaireKeyFor(s.board, s.grade)); },
    'POST /api/exam/save': (db, b) => {
      const s = me(db), a = db.attempts[s.id];
      if (!a) return { ok: false };
      if (a.status !== 'in_progress') return { ok: false, submitted: true };
      a.answers = sanitizeAnswers(a.questionnaire, b.answers);
      if (closeIfOverdue(db, s, a).status === 'submitted') return { ok: false, submitted: true };
      return { ok: true };
    },
    'POST /api/exam/violation': (db, b) => {
      const a = db.attempts[me(db).id];
      if (a && a.status === 'in_progress') { a.violations++; a.violationLog.push({ type: clean(b.type, 30), at: new Date().toISOString() }); }
      return { violations: a ? a.violations : 0, maxViolations: MAX_VIOLATIONS };
    },
    'POST /api/exam/submit': (db, b) => {
      const s = me(db), a = db.attempts[s.id], bt = batchOf(db, s);
      if (!a) fail(400, 'Exam not started.');
      if (a.status === 'submitted') return { attempt: attemptView(a) };
      const answers = sanitizeAnswers(a.questionnaire, b.answers);
      const dl = deadlineOf(a, bt);
      const auto = !!b.auto && (a.violations >= MAX_VIOLATIONS || (dl && Date.now() > dl - 15e3));
      const missing = missingRequired(a.questionnaire, answers);
      if (missing > 0 && !auto) fail(400, `Please answer all questions. ${missing} remaining.`);
      Object.assign(a, { status: 'submitted', answers, submittedAt: now(), autoSubmitted: auto, result: score(a.questionnaire, answers) });
      return { attempt: attemptView(a) };
    },
    // Prototype: no money moves. The admin approves the UTR in Admin → Payments (password demo123).
    'POST /api/payment': (db, b) => {
      const s = me(db);
      if (s.source === 'school') fail(400, 'Your school has already paid for your test.');
      if (s.payStatus === 'paid') fail(400, 'Your payment is already verified.');
      const ref = normUtr(b.ref);
      if (!validUtr(ref)) fail(400, 'Please enter the 12-digit UPI transaction ID (UTR) shown in your payment app (any 12 digits in this prototype).');
      if (db.students.some((x) => x.payRef === ref && x.id !== s.id)) fail(409, 'This transaction ID has already been used. Please check the number and try again.');
      Object.assign(s, { payStatus: 'pending', payRef: ref, payNote: null, payAt: now() });
      return { payment: payView(db, s) };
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
        maxViolations: MAX_VIOLATIONS, paymentRequired: db.settings.fee > 0,
        students: db.students.map((s) => {
          const a = db.attempts[s.id], r = a && a.result, k = a ? a.questionnaire : questionnaireKeyFor(s.board, s.grade);
          return {
            ...profile(s), boardName: (BOARDS[s.board] || BOARDS.state).short, questionnaire: k, questionnaireTitle: QUESTIONNAIRES[k].title,
            status: a ? a.status : 'not_started', violations: a ? a.violations : 0, startedAt: a?.startedAt || null, submittedAt: a?.submittedAt || null,
            autoSubmitted: !!a?.autoSubmitted, total: r ? r.total : null, topStream: r ? r.streams[0].key : null, streams: r ? r.recommendedStreams : null,
            topInterests: r ? r.topInterests.map((t) => t.name) : null, source: s.source || 'individual', batchId: s.batchId || null,
            payment: s.source === 'school' ? (schoolPayStatus(batchOf(db, s)?.feeTotal, batchOf(db, s)?.feePaid) === 'paid' ? 'school' : 'school_due') : db.settings.fee > 0 ? s.payStatus : 'free', paymentRef: s.payRef || null, paymentNote: s.payNote || null, paymentAt: s.payAt || null, paidAt: s.paidAt || null,
          };
        }),
        fee: db.settings.fee,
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
        profile: profile(s), questionnaireTitle: qn.title, payment: payView(db, s), batch: batchView(batchOf(db, s)), access: accessFor(db, s),
        attempt: a ? { ...attemptView(a, true, batchOf(db, s)), answers: undefined, violationLog: a.violationLog } : { status: 'not_started' },
        feedback: fbOf(db, s.id), feedbackLabels: FEEDBACK,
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
      admin(); const s = db.students.find((x) => x.id === clean(b.id, 20) && x.source !== 'school');
      if (!s) fail(404, 'Student not found (school students are already paid by their school).');
      const st = ['paid', 'rejected', 'unpaid'].includes(b.status) ? b.status : fail(400, 'Unknown payment status.');
      Object.assign(s, { payStatus: st, payNote: st === 'rejected' ? clean(b.note, 200) || 'The payment could not be found.' : null, paidAt: st === 'paid' ? now() : null });
      return { ok: true };
    },
    'POST /api/admin/reset-password': async (db, b) => {
      admin(); const s = db.students.find((x) => x.id === clean(b.id, 20));
      if (!s) fail(404, 'Student not found.');
      const pw = s.source === 'school' ? slipPassword(randInt) : String(Math.floor(100000 + Math.random() * 900000));
      s.passwordHash = await hash(pw);
      if (s.source === 'school') s.issuedPassword = pw;
      return { password: pw };
    },
    'GET /api/admin/settings': (db) => { admin(); return { ...db.settings }; },
    'POST /api/admin/settings': (db, b) => {
      admin();
      const fee = Number(b.fee), upiId = clean(b.upiId, 100).replace(/\s/g, ''), upiName = clean(b.upiName, 60);
      if (!Number.isInteger(fee) || fee < 0 || fee > 100000) fail(400, 'Enter the fee in whole rupees (0 to make the test free).');
      if (fee > 0 && !/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9]{2,64}$/.test(upiId)) fail(400, 'Enter a valid UPI ID, for example yourname@okaxis.');
      if (upiName.length < 2) fail(400, 'Enter the name shown to students when they pay.');
      db.settings = { fee, upiId, upiName };
      return { ...db.settings };
    },
    'GET /api/admin/batches': (db) => {
      admin();
      return { batches: [...(db.batches || [])].sort((x, y) => y.id - x.id).map((bt) => {
        const st = db.students.filter((s) => s.batchId === bt.id);
        const payment = { total: bt.feeTotal ?? null, paid: bt.feePaid || 0, mode: bt.payMode || '', ref: bt.payRef || '', paidOn: bt.paidOn || '', note: bt.payNote || '', status: schoolPayStatus(bt.feeTotal, bt.feePaid) };
        return { ...batchView(bt), note: bt.note || '', createdAt: bt.createdAt, students: st.length, payment,
          done: st.filter((s) => db.attempts[s.id]?.status === 'submitted').length, writing: st.filter((s) => db.attempts[s.id]?.status === 'in_progress').length };
      }) };
    },
    'POST /api/admin/batch': (db, b) => {
      admin();
      const f = { school: clean(b.school, 150), district: titleCase(clean(b.district, 60)), board: clean(b.board, 10), start: Number(b.windowStart), end: Number(b.windowEnd), note: clean(b.note, 200) };
      if (f.school.length < 2) fail(400, 'Enter the school name.');
      if (f.district.length < 2) fail(400, 'Enter the district.');
      if (!BOARDS[f.board]) fail(400, 'Choose the board.');
      if (!Number.isFinite(f.start) || !Number.isFinite(f.end) || f.start <= 0) fail(400, 'Set the test date, start time and end time.');
      if (f.end <= f.start) fail(400, 'The end time must be after the start time.');
      if (f.end - f.start < 30 * 60e3) fail(400, 'Give the students at least 30 minutes.');
      db.batches = db.batches || [];
      if (b.id) {
        const bt = db.batches.find((x) => x.id === Number(b.id)); if (!bt) fail(404, 'School not found.');
        Object.assign(bt, { school: f.school, district: f.district, board: f.board, windowStart: f.start, windowEnd: f.end, note: f.note });
        db.students.filter((s) => s.batchId === bt.id).forEach((s) => Object.assign(s, { school: f.school, district: f.district, board: f.board }));
        return { id: bt.id };
      }
      const id = db.batches.reduce((m, x) => Math.max(m, x.id), 0) + 1;
      db.batches.push({ id, school: f.school, district: f.district, board: f.board, windowStart: f.start, windowEnd: f.end, note: f.note, createdAt: now() });
      return { id };
    },
    'POST /api/admin/batch/payment': (db, b) => {
      admin();
      const bt = (db.batches || []).find((x) => x.id === Number(b.id)); if (!bt) fail(404, 'School not found.');
      const money = (v) => (v === '' || v == null ? null : Number(v));
      const total = money(b.total), paid = money(b.paid) ?? 0;
      if (total != null && (!Number.isInteger(total) || total < 0 || total > 10000000)) fail(400, 'Enter the amount agreed in whole rupees.');
      if (!Number.isInteger(paid) || paid < 0 || paid > 10000000) fail(400, 'Enter the amount received in whole rupees (0 if nothing yet).');
      const mode = clean(b.mode, 20), ref = clean(b.ref, 60), paidOn = clean(b.paidOn, 10), note = clean(b.note, 200);
      if (paid > 0) {
        if (!SCHOOL_PAY_MODES.includes(mode)) fail(400, 'Choose how the school paid.');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(paidOn)) fail(400, 'Enter the date the payment was received.');
      }
      Object.assign(bt, { feeTotal: total, feePaid: paid, payMode: paid > 0 ? mode : null, payRef: paid > 0 ? ref : null, paidOn: paid > 0 ? paidOn : null, payNote: note });
      return { ok: true, status: schoolPayStatus(total, paid) };
    },
    'POST /api/admin/batch/delete': (db, b) => {
      admin(); const id = Number(b.id);
      if (db.students.some((s) => s.batchId === id)) fail(400, 'Only a school with no students can be deleted.');
      db.batches = (db.batches || []).filter((x) => x.id !== id); return { ok: true };
    },
    'POST /api/admin/batch/import': async (db, b) => {
      admin();
      const bt = (db.batches || []).find((x) => x.id === Number(b.batchId)); if (!bt) fail(404, 'School not found.');
      if (!Array.isArray(b.rows) || !b.rows.length) fail(400, 'The sheet has no student rows.');
      if (b.rows.length > 2000) fail(400, 'Please upload at most 2,000 students at a time.');
      const seen = new Map(), checked = [];
      b.rows.forEach((row, i) => {
        const r = checkSheetRow((Array.isArray(row) ? row : []).slice(0, 6).map((c) => String(c ?? '')));
        const v = r.value, key = v.name.toLowerCase() + '|' + v.dob + '|' + v.mobile;
        let note = '';
        if (!r.errors) {
          if (seen.has(key)) note = 'same student as row ' + seen.get(key);
          else { const d = db.students.find((x) => x.name.toLowerCase() === v.name.toLowerCase() && x.dob === v.dob && x.mobile === v.mobile); if (d) note = 'already registered as ' + d.id; }
          seen.set(key, i + 1);
        }
        checked.push({ row: i + 1, ...v, errors: r.errors || [], skip: note });
      });
      const ok = checked.filter((r) => !r.errors.length && !r.skip);
      if (b.dryRun) return { rows: checked, valid: ok.length };
      const yy = String(new Date().getFullYear()).slice(-2);
      for (const r of ok) {
        let id; do { id = 'NXP' + yy + Math.floor(10000 + Math.random() * 90000); } while (db.students.some((x) => x.id === id));
        const pw = slipPassword(randInt);
        db.students.unshift({ id, name: r.name, dob: r.dob, grade: r.grade, board: bt.board, school: bt.school, district: bt.district, mobile: r.mobile, email: r.email || '',
          parentName: r.parentName, passwordHash: await hash(pw), createdAt: now(), source: 'school', batchId: bt.id, payStatus: 'school', issuedPassword: pw, paidAt: now() });
      }
      return { created: ok.length, skipped: checked.length - ok.length };
    },
    'GET /api/admin/batch/logins': (db, b, url) => {
      admin();
      const bt = (db.batches || []).find((x) => x.id === Number(url.searchParams.get('id'))); if (!bt) fail(404, 'School not found.');
      return { batch: batchView(bt), students: db.students.filter((s) => s.batchId === bt.id).sort((x, y) => Number(x.grade) - Number(y.grade) || x.name.localeCompare(y.name))
        .map((s) => ({ id: s.id, name: s.name, grade: s.grade, dob: s.dob, parentName: s.parentName, mobile: s.mobile, email: s.email || '', password: s.issuedPassword || '', status: db.attempts[s.id]?.status || 'not_started', total: db.attempts[s.id]?.result?.total ?? null })) };
    },
    'GET /api/admin/feedback': (db) => {
      admin();
      return { labels: FEEDBACK, feedback: Object.entries(db.feedback || {}).map(([id, f]) => {
        const s = db.students.find((x) => x.id === id);
        return s ? { id, name: s.name, grade: s.grade, school: s.school, district: s.district, boardName: (BOARDS[s.board] || BOARDS.state).short, source: s.source || 'individual', ...f } : null;
      }).filter(Boolean).sort((x, y) => y.updatedAt.localeCompare(x.updatedAt)) };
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
      'Route', 'Payment', 'UPI transaction ID', 'Total /100', 'Interests', 'Personality', 'Attitude', 'Aptitude', 'Values', 'Numerical', 'Verbal', 'Logical', 'Applied', 'Stream 1', 'Stream 2', 'Top interests',
      ...Array.from({ length: 100 }, (_, i) => 'Q' + (i + 1))];
    const lines = [head.join(',')];
    for (const s of db.students) {
      const a = db.attempts[s.id], r = a && a.result, ans = a ? a.answers : {};
      const k = a ? a.questionnaire : questionnaireKeyFor(s.board, s.grade);
      const d = r ? Object.fromEntries(r.dimensions.map((x) => [x.key, `${x.score}/${x.max}`])) : {};
      const ap = r ? Object.fromEntries(r.aptitudeAreas.map((x) => [x.key, `${x.score}/${x.max}`])) : {};
      lines.push([s.id, s.name, s.dob, s.grade, (BOARDS[s.board] || BOARDS.state).name, QUESTIONNAIRES[k].title, s.school, s.district, s.mobile, s.email, s.parentName, s.createdAt,
        a ? a.status : 'not_started', a?.submittedAt, a?.autoSubmitted ? 'yes' : '', a ? a.violations : 0, s.source === 'school' ? 'School' : 'Individual', s.source === 'school' ? 'paid by school' : s.payStatus, s.payRef,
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
    bar.innerHTML = `<b>Prototype</b> · sample data, stored only in this browser · no real money: enter any 12 digits as the UPI transaction ID, then approve it in <a href="admin.html">Admin → Payments</a> (password demo123) · <a href="#" id="demoReset">Reset demo data</a>`;
    document.body.prepend(bar);
    bar.querySelector('#demoReset').onclick = (e) => {
      e.preventDefault();
      if (confirm('Reset the prototype to its original sample data? Students you added in this browser will be removed.')) { window.NxpathMock.reset(); location.href = 'index.html'; }
    };
    if (page === 'login.html') {
      const h = document.querySelector('#loginForm h3');
      if (h) h.insertAdjacentHTML('afterend', `<div class="demo-hint">Try a sample student (password <b>demo1234</b>):<br>
        <button type="button" class="chip" data-id="NXP2610003">NXP2610003 · new registration · pays ₹999 by UPI QR first</button>
        <button type="button" class="chip" data-id="NXP2610001">NXP2610001 · State Board, Class 10 · paid, ready to take the test</button>
        <button type="button" class="chip" data-id="NXP2610004">NXP2610004 · International, Class 12 · paid · Grade 11 &amp; 12 test</button>
        <button type="button" class="chip" data-id="NXP2610005">NXP2610005 · school login · test window open today</button>
        <button type="button" class="chip" data-id="NXP2610002">NXP2610002 · completed · has a Result Card</button></div>`);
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
