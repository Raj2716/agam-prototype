(function () {
var module = { exports: {} };
var require = function () { return window.AGAMQuestions; };
'use strict';
// Scoring follows "ASSESSMENT LED PROGRAMME-admin ques.docx" §9–10 and
// "How to Interpret Assessment Results.docx" §2–6.
const { QUESTIONS, DIMENSIONS } = require('./questions');

const BANDS = [
  { min: 80, label: 'Strong indicator', tone: 'strong' },
  { min: 60, label: 'Positive indicator', tone: 'positive' },
  { min: 40, label: 'Developing indicator', tone: 'developing' },
  { min: 0, label: 'Requires further exploration', tone: 'explore' },
];
const band = (pct) => BANDS.find((b) => pct >= b.min);
const r1 = (n) => Math.round(n * 10) / 10;

// Interest question numbers (1–20) -> interest area & career clusters (Interpretation doc §4)
const INTEREST_AREAS = [
  { key: 'science', name: 'Science & research', q: [1, 18], careers: ['Research', 'Biotechnology', 'Chemistry'] },
  { key: 'maths', name: 'Mathematics', q: [2], careers: ['Statistics', 'Mathematics', 'Finance'] },
  { key: 'creative', name: 'Creative arts & media', q: [3, 15], careers: ['Writing', 'Animation', 'Media', 'Design'] },
  { key: 'human', name: 'Human behaviour & education', q: [4, 16], careers: ['Psychology', 'Teaching', 'Counselling'] },
  { key: 'design', name: 'Design & architecture', q: [5], careers: ['Architecture', 'Product Design'] },
  { key: 'tech', name: 'Technology', q: [6], careers: ['Computer Science', 'IT', 'Artificial Intelligence'] },
  { key: 'nature', name: 'Nature & sustainability', q: [7, 17], careers: ['Agriculture', 'Environmental Science'] },
  { key: 'business', name: 'Business & management', q: [8, 9], careers: ['Management', 'Entrepreneurship', 'Finance'] },
  { key: 'comm', name: 'Communication & public affairs', q: [10, 19], careers: ['Law', 'Civil Services', 'Journalism'] },
  { key: 'social', name: 'Social problem-solving', q: [11], careers: ['Social Work', 'Public Policy'] },
  { key: 'humanities', name: 'Humanities', q: [12], careers: ['History', 'Archaeology', 'Sociology'] },
  { key: 'health', name: 'Healthcare', q: [13], careers: ['Medicine', 'Allied Health Sciences'] },
  { key: 'mech', name: 'Technical & mechanical', q: [14], careers: ['Mechanical Engineering', 'Robotics'] },
  { key: 'innovation', name: 'Innovation', q: [20], careers: ['Innovation', 'Product Development', 'Research'] },
];

// Personality (question numbers 21–40). Doc §2B: examine preferences rather than label types.
const PERSONALITY_GROUPS = [
  { name: 'Organisation & structure', q: [21, 26, 30, 34, 38] },
  { name: 'Social engagement & communication', q: [22, 31, 32] },
  { name: 'Openness to new ideas', q: [23, 33] },
  { name: 'Independent work', q: [24, 40] },
  { name: 'Collaboration & empathy', q: [25, 28, 37] },
  { name: 'Leadership & responsibility', q: [27, 35] },
  { name: 'Adaptability & comfort with uncertainty', q: [29, 36, 39] },
];

// Attitude (question numbers 41–60). Doc §2C indicator groupings.
const ATTITUDE_GROUPS = [
  { name: 'Persistence', q: [41, 50, 54] },
  { name: 'Initiative & exploration', q: [42, 52] },
  { name: 'Feedback & improvement', q: [43, 53, 58] },
  { name: 'Responsibility', q: [44, 47, 60] },
  { name: 'Adaptability', q: [45, 48, 59] },
  { name: 'Goal-setting & time management', q: [46, 51] },
  { name: 'Help-seeking & learning', q: [49, 55] },
  { name: 'Task commitment', q: [56, 57] },
];

const APT_AREAS = [
  { key: 'numerical', name: 'Numerical reasoning', max: 7, about: 'Working with numbers, calculations and quantitative information' },
  { key: 'verbal', name: 'Verbal reasoning', max: 6, about: 'Understanding language, vocabulary and written information' },
  { key: 'logical', name: 'Logical reasoning', max: 6, about: 'Identifying patterns, relationships and logical conclusions' },
  { key: 'applied', name: 'Applied reasoning', max: 6, about: 'Applying knowledge to practical situations and problems' },
];

// Academic streams (Interpretation doc §6). Interest items + relevant reasoning areas.
const STREAMS = [
  { key: 'PCM', name: 'PCM (Physics, Chemistry, Maths)', interests: [2, 6, 14, 18, 20, 5], apt: ['numerical', 'logical'],
    why: 'Mathematics, technology, logical problem-solving and design',
    paths: ['Engineering & Technology', 'Data Science & Analytics', 'Architecture', 'Pure Sciences'] },
  { key: 'PCB', name: 'PCB (Physics, Chemistry, Biology)', interests: [13, 1, 7, 17], apt: ['logical', 'applied'],
    why: 'Biology, healthcare and scientific curiosity',
    paths: ['Medicine & Allied Health', 'Biotechnology', 'Agriculture & Environmental Science', 'Life Sciences Research'] },
  { key: 'Commerce', name: 'Commerce', interests: [9, 8, 2], apt: ['numerical', 'applied'],
    why: 'Business, finance, numerical reasoning and entrepreneurship',
    paths: ['Chartered Accountancy / Finance', 'Business Management (BBA)', 'Economics', 'Entrepreneurship'] },
  { key: 'Humanities', name: 'Humanities / Arts', interests: [12, 4, 10, 19, 11, 3, 16], apt: ['verbal'],
    why: 'History, psychology, law, communication and social sciences',
    paths: ['Law', 'Psychology', 'Civil Services', 'Journalism & Media', 'Education'] },
  { key: 'Vocational', name: 'Vocational / Technical', interests: [14, 5, 15, 11], apt: ['applied'],
    why: 'Practical problem-solving, machines, applied learning and technical interests',
    paths: ['Diploma / Polytechnic', 'ITI Trades', 'Design & Digital Media', 'Skill-based Certifications'] },
];

function score(answers) {
  const a = (id) => (answers[id] === undefined || answers[id] === null ? null : Number(answers[id]));
  const rating = (id) => { const v = a(id); return v === null ? 0 : v + 1; }; // 1..5, 0 if unanswered

  const dims = {};
  let unanswered = 0;
  for (const d of DIMENSIONS) {
    const qs = QUESTIONS.filter((q) => q.dim === d.key);
    let raw = 0;
    for (const q of qs) {
      if (a(q.id) === null) { unanswered++; continue; }
      raw += d.type === 'mcq' ? (a(q.id) === q.correct ? 1 : 0) : rating(q.id);
    }
    const sc = d.type === 'mcq' ? raw : raw / 5;
    const pct = (sc / d.max) * 100;
    dims[d.key] = { key: d.key, name: d.name, short: d.short, raw, score: r1(sc), max: d.max, pct: Math.round(pct), band: band(pct) };
  }
  const total = r1(Object.values(dims).reduce((s, d) => s + d.score, 0));

  // Aptitude sub-areas
  const aptAreas = APT_AREAS.map((ar) => {
    const qs = QUESTIONS.filter((q) => q.area === ar.key);
    const got = qs.filter((q) => a(q.id) === q.correct).length;
    return { ...ar, score: got, pct: Math.round((got / ar.max) * 100) };
  });
  const aptPct = Object.fromEntries(aptAreas.map((x) => [x.key, x.pct]));

  // Interest areas (avg rating %)
  const avgPct = (ids) => Math.round((ids.reduce((s, id) => s + rating(id), 0) / (ids.length * 5)) * 100);
  const interestAreas = INTEREST_AREAS.map((ia) => ({ ...ia, pct: avgPct(ia.q) }))
    .sort((x, y) => y.pct - x.pct || x.q[0] - y.q[0]);
  const topInterests = interestAreas.slice(0, 3);

  const groupScores = (groups) => groups.map((g) => ({ name: g.name, pct: avgPct(g.q), band: band(avgPct(g.q)) }));
  const personality = groupScores(PERSONALITY_GROUPS);
  const attitude = groupScores(ATTITUDE_GROUPS);

  const valueItems = QUESTIONS.filter((q) => q.dim === 'values').map((q) => ({ label: q.label, rating: rating(q.id) }));
  const topValues = [...valueItems].sort((x, y) => y.rating - x.rating).filter((v) => v.rating >= 4).slice(0, 5);

  // Streams: 70% interest fit + 30% relevant reasoning
  const streams = STREAMS.map((s) => {
    const interest = avgPct(s.interests);
    const apt = Math.round(s.apt.reduce((t, k) => t + aptPct[k], 0) / s.apt.length);
    return { key: s.key, name: s.name, why: s.why, paths: s.paths, interest, aptitude: apt, fit: Math.round(interest * 0.7 + apt * 0.3) };
  });
  const pcm = streams.find((s) => s.key === 'PCM');
  const pcb = streams.find((s) => s.key === 'PCB');
  if (pcm.fit >= 65 && pcb.fit >= 65) {
    streams.push({ key: 'PCMB', name: 'PCMB (Physics, Chemistry, Maths, Biology)',
      why: 'Strong interest in both mathematical and biological sciences',
      paths: ['Engineering or Medicine', 'Biomedical Engineering', 'Bioinformatics'],
      interest: Math.round((pcm.interest + pcb.interest) / 2), aptitude: Math.round((pcm.aptitude + pcb.aptitude) / 2),
      fit: Math.round((pcm.fit + pcb.fit) / 2) + 1 });
  }
  streams.sort((x, y) => y.fit - x.fit);
  streams.forEach((s) => { s.band = band(s.fit); });

  // Next steps / development areas
  const nextSteps = [];
  const weakApt = aptAreas.filter((x) => x.pct < 60).map((x) => x.name.toLowerCase());
  if (weakApt.length) nextSteps.push(`Practise ${weakApt.join(', ')} with short daily exercises.`);
  const lowAtt = [...attitude].sort((x, y) => x.pct - y.pct).slice(0, 2).filter((g) => g.pct < 70);
  if (lowAtt.length) nextSteps.push(`Build habits around ${lowAtt.map((g) => g.name.toLowerCase()).join(' and ')} — a simple weekly plan helps.`);
  nextSteps.push(`Explore ${topInterests.map((t) => t.name.toLowerCase()).join(', ')} through books, videos, clubs or short projects.`);
  nextSteps.push(`Discuss the ${streams[0].key}${streams[1] ? ' and ' + streams[1].key : ''} options with your parents and teachers, alongside your subject marks.`);

  return {
    total, maxTotal: 100, dimensions: DIMENSIONS.map((d) => dims[d.key]), aptitudeAreas: aptAreas,
    interestAreas, topInterests, personality, attitude, values: valueItems, topValues,
    streams, recommendedStreams: streams.slice(0, 2).map((s) => s.key), nextSteps, unanswered,
  };
}

module.exports = { score, BANDS };

window.AGAMScoring = module.exports;
})();
