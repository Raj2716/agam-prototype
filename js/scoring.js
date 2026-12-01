(function () {
var module = { exports: {} };
var require = function () { return window.NxpathQuestions; };
'use strict';
// Scoring follows "ASSESSMENT LED PROGRAMME-admin ques.docx" §9–10, "How to Interpret Assessment Results.docx"
// and the scoring/results sections of "GRADE 11 & 12.docx". Works for every questionnaire in questions.js.
const { QUESTIONNAIRES } = require('./questions');

const BANDS = [
  { min: 80, label: 'Strong indicator', tone: 'strong' },
  { min: 60, label: 'Positive indicator', tone: 'positive' },
  { min: 40, label: 'Developing indicator', tone: 'developing' },
  { min: 0, label: 'Requires further exploration', tone: 'explore' },
];
const band = (pct) => BANDS.find((b) => pct >= b.min);
const r1 = (n) => Math.round(n * 10) / 10;

function score(qnKey, answers) {
  const qn = QUESTIONNAIRES[qnKey];
  const cfg = qn.scoring;
  const has = (id) => answers[id] !== undefined && answers[id] !== null;
  const rating = (id) => (has(id) ? Number(answers[id]) + 1 : 0); // 1..5, 0 if unanswered
  const byId = Object.fromEntries(qn.questions.map((q) => [String(q.id), q]));

  let unanswered = 0;
  const dimensions = qn.dimensions.map((d) => {
    const qs = qn.questions.filter((q) => q.dim === d.key);
    let raw = 0;
    for (const q of qs) {
      if (!has(q.id)) { unanswered++; continue; }
      raw += d.type === 'mcq' ? (Number(answers[q.id]) === q.correct ? 1 : 0) : rating(q.id);
    }
    const sc = d.type === 'mcq' ? raw : (raw / (qs.length * 5)) * d.max;
    const pct = (sc / d.max) * 100;
    return { key: d.key, name: d.name, short: d.short, raw, score: r1(sc), max: d.max, pct: Math.round(pct), weight: d.weight, weighted: r1((pct / 100) * d.weight), band: band(pct) };
  });
  // Combined score out of 100 (Interests 20 · Personality 20 · Attitude 20 · Aptitude 25 · Values 15)
  const total = r1(dimensions.reduce((s, d) => s + (d.pct / 100) * d.weight, 0) + 1e-9);

  const aptitudeAreas = qn.aptAreas.map((ar) => {
    const got = qn.questions.filter((q) => q.area === ar.key && has(q.id) && Number(answers[q.id]) === q.correct).length;
    return { ...ar, score: got, pct: ar.max ? Math.round((got / ar.max) * 100) : 0 };
  });
  const aptPct = Object.fromEntries(aptitudeAreas.map((x) => [x.key, x.pct]));

  const avgPct = (ids) => Math.round((ids.reduce((s, id) => s + rating(id), 0) / (ids.length * 5)) * 100);
  const interestAreas = cfg.interestAreas.map((ia) => ({ ...ia, pct: avgPct(ia.q) })).sort((x, y) => y.pct - x.pct || x.q[0] - y.q[0]);
  const topInterests = interestAreas.slice(0, 3);
  const groups = (list) => list.map((g) => ({ name: g.name, pct: avgPct(g.q), band: band(avgPct(g.q)) }));
  const personality = groups(cfg.personalityGroups);
  const attitude = groups(cfg.attitudeGroups);

  const values = qn.questions.filter((q) => q.dim === 'values').map((q) => ({ label: q.label, rating: rating(q.id) }));
  const topValues = [...values].sort((x, y) => y.rating - x.rating).filter((v) => v.rating >= 4).slice(0, 5);

  // Stream / pathway fit: 70% interest fit + 30% related reasoning areas
  const streams = cfg.streams.map((s) => {
    const interest = avgPct(s.interests);
    const apt = Math.round(s.apt.reduce((t, k) => t + aptPct[k], 0) / s.apt.length);
    return { key: s.key, name: s.name, why: s.why, paths: s.paths, interest, aptitude: apt, fit: Math.round(interest * 0.7 + apt * 0.3) };
  });
  const pcm = streams.find((s) => s.key === 'PCM');
  const pcb = streams.find((s) => s.key === 'PCB');
  if (pcm.fit >= 65 && pcb.fit >= 65) {
    streams.push({ key: 'PCMB', name: qnKey === 'senior' ? 'Science – Mathematics & Biology (PCMB)' : 'PCMB (Physics, Chemistry, Maths, Biology)',
      why: cfg.pcmb.why, paths: cfg.pcmb.paths, interest: Math.round((pcm.interest + pcb.interest) / 2),
      aptitude: Math.round((pcm.aptitude + pcb.aptitude) / 2), fit: Math.round((pcm.fit + pcb.fit) / 2) + 1 });
  }
  streams.sort((x, y) => y.fit - x.fit);
  streams.forEach((s) => { s.band = band(s.fit); });

  // Unscored sections (Grade 11 & 12): student information and reflections
  const textOf = (q) => {
    const v = answers[q.id];
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return null;
    if (q.type === 'text') return String(v);
    if (q.type === 'multi') return v.map((i) => q.options[i]).filter(Boolean).join(', ');
    return q.options[v] ?? null;
  };
  const extras = qn.questions.filter((q) => q.dim === 'info' || q.dim === 'reflection')
    .map((q) => ({ id: q.id, section: q.dim, text: q.text, answer: textOf(q) }));

  const nextSteps = [];
  const weakApt = aptitudeAreas.filter((x) => x.pct < 60).map((x) => x.name.toLowerCase());
  if (weakApt.length) nextSteps.push(`Practise ${weakApt.join(', ')} with short daily exercises.`);
  const lowAtt = [...attitude].sort((x, y) => x.pct - y.pct).slice(0, 2).filter((g) => g.pct < 70);
  if (lowAtt.length) nextSteps.push(`Build habits around ${lowAtt.map((g) => g.name.toLowerCase()).join(' and ')} — a simple weekly plan helps.`);
  nextSteps.push(`Explore ${topInterests.map((t) => t.name.toLowerCase()).join(', ')} through books, videos, clubs or short projects.`);
  nextSteps.push(qnKey === 'senior'
    ? `Research entrance examinations, eligibility and colleges for ${streams[0].paths.slice(0, 3).join(', ')}, and discuss your options with parents, teachers or a counsellor.`
    : `Discuss the ${streams[0].key}${streams[1] ? ' and ' + streams[1].key : ''} options with your parents and teachers, alongside your subject marks.`);

  return {
    questionnaire: qnKey, title: qn.title, total, maxTotal: 100, dimensions, aptitudeAreas, interestAreas, topInterests, personality, attitude,
    values, topValues, streamsTitle: cfg.streamsTitle, streams, recommendedStreams: streams.slice(0, 2).map((s) => s.key), extras, nextSteps, unanswered,
  };
}

module.exports = { score, BANDS };

window.NxpathScoring = module.exports;
})();
