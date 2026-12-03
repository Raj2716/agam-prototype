(function () {
var module = { exports: {} };
'use strict';
// Who may start the test, and when. Shared by server.js and the browser prototype.
//
// Two routes:
//   individual — registers on the website, pays by UPI, the admin verifies the UTR, then the test unlocks.
//   school     — created by the admin from a school's sheet, already paid by the school, and may only
//                write the test inside the school's test window (start → end). Unfinished tests are
//                auto-submitted when the window ends.

const PAY_STATUSES = ['unpaid', 'pending', 'paid', 'rejected', 'school'];

// 12-digit UPI transaction reference (UTR / RRN), as shown in GPay, PhonePe, Paytm and bank apps.
const normUtr = (v) => String(v ?? '').replace(/\s+/g, '');
const validUtr = (v) => /^\d{12}$/.test(normUtr(v));

/**
 * @param {object} o
 * @param {string} o.source      'individual' | 'school'
 * @param {string} o.payStatus   one of PAY_STATUSES
 * @param {number} o.fee         current fee in ₹ (0 = free)
 * @param {number|null} o.windowStart  epoch ms (school route)
 * @param {number|null} o.windowEnd    epoch ms (school route)
 * @param {number} o.now         epoch ms
 * @returns {{ canStart: boolean, reason: string, opensAt: number|null, closesAt: number|null }}
 *   reason: 'ok' | 'pay' | 'verifying' | 'rejected' | 'not_open' | 'closed' | 'no_window'
 */
// schoolPaid: whether the student's school has fully paid Nxpath (school students only).
function accessOf({ source, payStatus, fee, windowStart, windowEnd, now, schoolPaid = true }) {
  if (source === 'school') {
    const base = { opensAt: windowStart ?? null, closesAt: windowEnd ?? null };
    if (!windowStart || !windowEnd) return { canStart: false, reason: 'no_window', ...base };
    if (now > windowEnd) return { canStart: false, reason: 'closed', ...base };
    if (!schoolPaid && fee > 0) return { canStart: false, reason: 'school_unpaid', ...base };
    if (now < windowStart) return { canStart: false, reason: 'not_open', ...base };
    return { canStart: true, reason: 'ok', ...base };
  }
  const base = { opensAt: null, closesAt: null };
  if (payStatus === 'paid' || payStatus === 'school' || !(fee > 0)) return { canStart: true, reason: 'ok', ...base };
  if (payStatus === 'pending') return { canStart: false, reason: 'verifying', ...base };
  if (payStatus === 'rejected') return { canStart: false, reason: 'rejected', ...base };
  return { canStart: false, reason: 'pay', ...base };
}

// ---------- school sheet rows ----------
// Columns of the template the admin downloads and the school fills in.
const SHEET_COLUMNS = ['Student Name', 'Date of Birth (DD-MM-YYYY)', 'Grade', "Parent's Name", "Parent's Mobile", "Parent's Email"];

const clean = (v, max = 120) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const titleCase = (s) => s.replace(/\b([a-z])/g, (m) => m.toUpperCase());
const normMobile = (m) => clean(m, 20).replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '').replace(/^0(?=\d{10}$)/, '');

// Accepts DD-MM-YYYY, DD/MM/YYYY, DD.MM.YYYY, YYYY-MM-DD and Excel date serials (e.g. 40345).
function normDate(v) {
  const s = clean(v, 30);
  if (/^\d{4,5}(\.\d+)?$/.test(s)) { // Excel serial
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 864e5);
    return d.toISOString().slice(0, 10);
  }
  let m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  return '';
}
const validDate = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = new Date(iso + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === iso;
};

/** Validate one sheet row (array in SHEET_COLUMNS order). Returns { value } or { errors }. */
function checkSheetRow(cells, now = Date.now()) {
  const v = {
    name: titleCase(clean(cells[0], 80)),
    dob: normDate(cells[1]),
    grade: clean(cells[2], 10).replace(/^(class|grade|std\.?)\s*/i, '').replace(/(st|nd|rd|th)$/i, ''),
    parentName: titleCase(clean(cells[3], 80)),
    mobile: normMobile(cells[4]),
    email: clean(cells[5], 120).toLowerCase(),
  };
  const errors = [];
  if (v.name.length < 2) errors.push('student name missing');
  if (!validDate(v.dob)) errors.push('date of birth not valid (use DD-MM-YYYY)');
  else { const age = (now - Date.parse(v.dob)) / (365.25 * 864e5); if (age < 8 || age > 25) errors.push('check the date of birth'); }
  if (!/^(6|7|8|9|10|11|12)$/.test(v.grade)) errors.push('grade must be 6 to 12');
  if (v.parentName.length < 2) errors.push("parent's name missing");
  if (!/^[6-9]\d{9}$/.test(v.mobile)) errors.push("parent's mobile must be 10 digits");
  if (!v.email) errors.push("parent's email missing");
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) errors.push("parent's email not valid");
  return errors.length ? { errors, value: v } : { value: v };
}

// Easy-to-read login passwords for printed slips (no 0/O, 1/l/I).
function slipPassword(randomInt) {
  const A = 'abcdefghjkmnpqrstuvwxyz', D = '23456789';
  let s = '';
  for (let i = 0; i < 4; i++) s += A[randomInt(A.length)];
  for (let i = 0; i < 2; i++) s += D[randomInt(D.length)];
  return s;
}

// A school's payment to Nxpath, from the amount agreed and the amount received so far.
const SCHOOL_PAY_MODES = ['UPI', 'Bank transfer', 'Cheque', 'Cash'];
function schoolPayStatus(total, paid) {
  total = Number(total) || 0; paid = Number(paid) || 0;
  if (paid <= 0) return 'unpaid';
  return total > 0 && paid < total ? 'partial' : 'paid';
}

module.exports = { PAY_STATUSES, normUtr, validUtr, accessOf, SHEET_COLUMNS, checkSheetRow, normDate, slipPassword, SCHOOL_PAY_MODES, schoolPayStatus };

window.NxpathAccess = module.exports;
})();
