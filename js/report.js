'use strict';
// Renders the full student report (used by student dashboard and admin drawer).
function renderReport(r, opts = {}) {
  const bandBadge = (b) => `<span class="badge ${b.tone}"><span class="dot"></span>${esc(b.label)}</span>`;
  const pct = Math.round(r.total);
  const C = 2 * Math.PI * 74;
  const top = r.streams.slice(0, 2);
  const apt = r.dimensions.find((d) => d.key === 'aptitude');
  const senior = r.questionnaire === 'senior';
  const info = (r.extras || []).filter((x) => x.section === 'info' && x.answer);
  const refl = (r.extras || []).filter((x) => x.section === 'reflection' && x.answer);

  const html = `
  <div class="report">
    <section class="score-hero">
      <div class="ring">
        <svg width="170" height="170" viewBox="0 0 170 170">
          <circle cx="85" cy="85" r="74" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="14"/>
          <circle class="ring-fg" cx="85" cy="85" r="74" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round"
            stroke-dasharray="${C}" stroke-dashoffset="${C}" data-target="${C * (1 - pct / 100)}" style="transition:stroke-dashoffset 1.2s cubic-bezier(.2,.8,.2,1)"/>
        </svg>
        <div class="val"><div><b>${r.total}</b><small>out of 100</small></div></div>
      </div>
      <div>
        <div class="small" style="opacity:.75;font-weight:700;letter-spacing:.08em;text-transform:uppercase">Career Discovery Scorecard${r.title ? ' · ' + esc(r.title) : ''}</div>
        <h2>${opts.name ? esc(opts.name) + ', your' : 'Your'} ${senior ? 'suitable pathways' : 'suggested streams'} to explore</h2>
        <p>Based on your interests, reasoning, attitude and values together — not on the total score alone.</p>
        <div class="stream-pills">${top.map((s, i) => `<span class="stream-pill ${i === 0 ? 'top' : ''}">${i === 0 ? '★ ' : ''}${esc(s.name)}</span>`).join('')}</div>
      </div>
    </section>

    <div class="two-col">
      <section class="card card-pad">
        <div class="section-title"><h3>Five dimensions</h3></div>
        ${r.dimensions.map((d) => `
          <div class="dim-row">
            <div class="nm">${esc(d.name)} ${bandBadge(d.band)}</div>
            <div class="sc">${d.score}<small>/${d.max}</small></div>
            <div class="bar"><i class="${d.band.tone}" data-w="${d.pct}"></i></div>
          </div>`).join('')}
      </section>

      <section class="card card-pad">
        <div class="section-title"><h3>Top interest areas</h3><span class="badge brand">Top 3</span></div>
        ${r.topInterests.map((t, i) => `
          <div class="interest">
            <div class="rank">${i + 1}</div>
            <div style="flex:1">
              <h4>${esc(t.name)} <span class="muted small">· ${t.pct}%</span></h4>
              <div class="chips">${t.careers.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</div>
            </div>
          </div>`).join('')}
      </section>
    </div>

    <section class="card card-pad">
      <div class="section-title"><h3>${esc(r.streamsTitle || 'Academic stream fit')}</h3><span class="muted small">70% interest fit · 30% related reasoning</span></div>
      <div class="streams">
        ${r.streams.map((s, i) => `
          <div class="stream ${i < 2 ? 'rec' : ''}">
            <h4>${esc(s.name)} ${i < 2 ? '<span class="badge brand" style="margin-left:6px">Suggested</span>' : ''}</h4>
            <div class="fit">${s.fit}%</div>
            <p>${esc(s.why)} · Interest ${s.interest}% · Reasoning ${s.aptitude}%</p>
            <div class="bar" style="grid-column:1/-1;height:7px"><i class="${s.band.tone}" data-w="${s.fit}"></i></div>
            ${i < 2 ? `<div class="paths">${s.paths.map((p) => `<span class="chip">${esc(p)}</span>`).join('')}</div>` : ''}
          </div>`).join('')}
      </div>
    </section>

    <section class="card card-pad">
      <div class="section-title"><h3>Reasoning profile</h3><span class="muted small">Aptitude ${apt.score}/${apt.max}</span></div>
      <div class="apt-grid">
        ${r.aptitudeAreas.map((a) => `
          <div class="apt">
            <div class="t">${esc(a.name)}</div>
            <b>${a.score}<small>/${a.max}</small></b>
            <div class="bar" style="height:6px;margin-top:8px"><i class="${a.pct >= 80 ? 'strong' : a.pct >= 60 ? 'positive' : a.pct >= 40 ? 'developing' : 'explore'}" data-w="${a.pct}"></i></div>
            <p>${esc(a.about)}</p>
          </div>`).join('')}
      </div>
    </section>

    <div class="two-col">
      <section class="card card-pad">
        <div class="section-title"><h3>Working preferences</h3><span class="muted small">Personality</span></div>
        ${r.personality.map((g) => `<div class="mini"><span>${esc(g.name)}</span><b>${g.pct}%</b><div class="bar" style="grid-column:1/-1"><i class="${g.band.tone}" data-w="${g.pct}"></i></div></div>`).join('')}
        <p class="small muted" style="margin:6px 0 0">These are preferences, not strengths or weaknesses.</p>
      </section>
      <section class="card card-pad">
        <div class="section-title"><h3>Learning approach</h3><span class="muted small">Attitude</span></div>
        ${r.attitude.map((g) => `<div class="mini"><span>${esc(g.name)}</span><b>${g.pct}%</b><div class="bar" style="grid-column:1/-1"><i class="${g.band.tone}" data-w="${g.pct}"></i></div></div>`).join('')}
      </section>
    </div>

    <div class="${opts.admin ? 'two-col' : ''}">
      <section class="card card-pad">
        <div class="section-title"><h3>What matters most to you</h3><span class="muted small">Values</span></div>
        <div class="values-list">${(r.topValues.length ? r.topValues : r.values.slice().sort((a, b) => b.rating - a.rating).slice(0, 3))
          .map((v) => `<span class="value-tag">${esc(v.label)}</span>`).join('')}</div>
        <p class="small muted" style="margin:14px 0 0">Values show what is important to you — not what you are capable of.</p>
      </section>
      ${opts.admin && r.nextSteps ? `<section class="card card-pad admin-only">
        <div class="section-title"><h3>Recommended next steps</h3><span class="badge brand">Admin only</span></div>
        <ul class="next-steps">${r.nextSteps.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      </section>` : ''}
    </div>

    ${info.length || refl.length ? `
    <div class="two-col">
      ${info.length ? `<section class="card card-pad">
        <div class="section-title"><h3>Student information</h3></div>
        <div class="extras-list">${info.map((x) => `<div><span>${esc(x.text)}</span><span>${esc(x.answer)}</span></div>`).join('')}</div>
      </section>` : ''}
      ${refl.length ? `<section class="card card-pad">
        <div class="section-title"><h3>Your reflections &amp; future preferences</h3></div>
        <div class="extras-list">${refl.map((x) => `<div><span>${esc(x.text)}</span><span>${esc(x.answer)}</span></div>`).join('')}</div>
      </section>` : ''}
    </div>` : ''}

    <p class="disclaimer">These results are exploration suggestions, not a definitive career decision. Please discuss them with your parents and teachers, and consider your subject marks and eligibility requirements before choosing a stream. ${r.unanswered ? `<b>${r.unanswered} question(s) were left unanswered.</b>` : ''}</p>
  </div>`;
  return html;
}

function animateReport(root) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    $$('[data-w]', root).forEach((el) => { el.style.width = Math.max(2, el.dataset.w) + '%'; });
    $$('.ring-fg', root).forEach((el) => { el.style.strokeDashoffset = el.dataset.target; });
  }));
}
