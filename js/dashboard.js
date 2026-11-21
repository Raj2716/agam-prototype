'use strict';
(async function () {
  let me;
  try { me = await api('/api/me'); }
  catch (e) { location.href = 'index.html#login'; return; }
  const p = me.profile, a = me.attempt;

  $('#idBadge').textContent = 'ID ' + p.id;
  $('#greet').textContent = greeting() + ',';
  $('#title').textContent = p.name;
  $('#logout').onclick = async () => { await api('/api/logout', {}).catch(() => {}); location.href = 'index.html'; };

  $('#profile').innerHTML = `
    <div class="avatar">${esc(p.name.trim()[0] || '?')}</div>
    <h3 style="margin-bottom:2px">${esc(p.name)}</h3>
    <div class="muted small" style="margin-bottom:14px">Student ID <b style="color:var(--brand);letter-spacing:.05em">${esc(p.id)}</b></div>
    <div class="profile-rows">
    ${row('Grade', p.grade)}${row('School', p.school)}${row('District', p.district)}
    ${row('Date of birth', fmtDate(p.dob))}${row('Mobile', p.mobile)}${row('Parent', p.parentName)}
    ${row('Status', a.status === 'submitted' ? '<span class="badge ok">Completed</span>' : a.status === 'in_progress' ? '<span class="badge warn">In progress</span>' : '<span class="badge">Not started</span>', true)}
    </div>`;

  const main = $('#main');
  if (a.status === 'submitted') {
    $('.dash-grid').classList.add('done');
    $('#headActions').innerHTML = `<button class="btn btn-outline" onclick="window.print()">⬇ Download / Print report</button>`;
    main.innerHTML = renderReport(a.result, { name: p.name.split(' ')[0] });
    animateReport(main);
    if (sessionStorage.getItem('agam_just_submitted')) {
      sessionStorage.removeItem('agam_just_submitted');
      toast('Assessment submitted. Here is your report!', 'ok');
    }
    return;
  }

  const resume = a.status === 'in_progress';
  const answered = resume ? Object.keys(a.answers || {}).length : 0;
  main.innerHTML = `
    <div class="card start-card">
      <span class="badge brand">${resume ? 'Resume assessment' : 'Ready when you are'}</span>
      <h2 style="font-size:1.8rem;margin-top:14px">${resume ? `You've answered ${answered} of 100 questions` : 'Assessment Led Programme'}</h2>
      <p class="muted">100 questions in 5 sections. Most questions have no right or wrong answer — answer honestly based on your own thoughts and interests.</p>
      ${resume ? `<div class="bar" style="height:10px;margin:8px 0 4px"><i class="positive" style="width:${answered}%"></i></div>` : ''}
      <div class="rules">
        <div class="rule"><div class="rule-ic">⏱</div><div><b>${me.examMinutes ? me.examMinutes + ' minutes' : 'About 30–40 minutes'}</b><span>${me.examMinutes ? 'Auto-submits when time is up' : 'No time limit — don\'t rush'}</span></div></div>
        <div class="rule"><div class="rule-ic">💾</div><div><b>Auto-saved</b><span>Your answers are saved as you go</span></div></div>
        <div class="rule warn"><div class="rule-ic">⛶</div><div><b>Stay on this screen</b><span>The test opens in full screen</span></div></div>
        <div class="rule warn"><div class="rule-ic">⚠</div><div><b>No tab switching</b><span>After ${a.maxViolations || 3} warnings the test is submitted automatically</span></div></div>
      </div>
      <label class="check"><input type="checkbox" id="agree"> I will answer on my own, stay on this screen and not switch tabs or apps during the assessment.</label>
      <button class="btn btn-primary btn-lg" id="start" disabled>${resume ? 'Resume assessment →' : 'Start assessment →'}</button>
    </div>`;
  $('#agree').onchange = (e) => { $('#start').disabled = !e.target.checked; };
  $('#start').onclick = () => { location.href = 'exam.html'; };

  function row(k, v, raw) { return `<div class="profile-row"><span>${k}</span><span>${raw ? v : esc(v)}</span></div>`; }
  function greeting() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
})();
