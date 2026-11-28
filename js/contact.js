'use strict';
(function () {
  const f = $('#enquiryForm');
  const err = $('.form-error', f);
  f.phone.addEventListener('input', () => { f.phone.value = f.phone.value.replace(/\D/g, '').slice(0, 10); });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    err.classList.add('hidden');
    const data = Object.fromEntries(new FormData(f));
    if (data.name.trim().length < 2) { err.textContent = 'Please enter your name.'; err.classList.remove('hidden'); f.name.focus(); return; }
    if (!/^[6-9]\d{9}$/.test(data.phone)) { err.textContent = 'Please enter a valid 10-digit mobile number.'; err.classList.remove('hidden'); f.phone.focus(); return; }
    const btn = $('button[type=submit]', f);
    busy(btn, true, 'Sending…');
    try {
      await api('/api/enquiry', data);
      f.innerHTML = `<div class="success-box"><div class="modal-icon" style="background:var(--ok-soft);color:var(--ok);margin:0 auto 14px">✓</div>
        <h2 style="font-size:1.4rem">Thank you, ${esc(data.name.split(' ')[0])}!</h2><p class="muted">Your enquiry has been received. We'll contact you shortly.</p>
        <a class="btn btn-outline" href="index.html">Back to home</a></div>`;
    } catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); busy(btn, false); }
  });
})();
