(function () {
var module = { exports: {} };
'use strict';
// All 100 questions from "ASSESSMENT LED PROGRAMME" (admin + student versions).
// Answer key lives ONLY on the server; publicQuestions() strips it.

const AGREE = ['Strongly Disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly Agree'];
const IMPORTANCE = ['Not Important', 'Slightly Important', 'Moderately Important', 'Important', 'Very Important'];

const DIMENSIONS = [
  { key: 'interests', name: 'Career Interests & Curiosity', short: 'Interests', max: 20, from: 1, to: 20, type: 'likert',
    about: 'What you enjoy exploring' },
  { key: 'personality', name: 'Personality-related Preferences', short: 'Personality', max: 20, from: 21, to: 40, type: 'likert',
    about: 'How you prefer to work and interact' },
  { key: 'attitude', name: 'Attitude & Learning Approach', short: 'Attitude', max: 20, from: 41, to: 60, type: 'likert',
    about: 'How you approach learning and challenges' },
  { key: 'aptitude', name: 'Aptitude & Reasoning Evidence', short: 'Aptitude', max: 25, from: 61, to: 85, type: 'mcq',
    about: 'How you approach reasoning problems' },
  { key: 'values', name: 'Values, Aspirations & Career Awareness', short: 'Values', max: 15, from: 86, to: 100, type: 'importance',
    about: 'What matters to you in a future career' },
];

const interests = [
  'I enjoy conducting experiments and discovering how things work.',
  'I like solving mathematical problems and numerical challenges.',
  'I enjoy writing stories, poems or creative content.',
  'I am interested in understanding human behaviour and emotions.',
  'I enjoy designing buildings, products or creative models.',
  'I like exploring computers, software and emerging technologies.',
  'I am curious about plants, animals and the natural environment.',
  'I enjoy organising events and coordinating activities.',
  'I am interested in understanding business, finance and entrepreneurship.',
  'I enjoy participating in debates, discussions and public speaking.',
  'I like finding solutions to practical problems in society.',
  'I enjoy learning about history, cultures and different societies.',
  'I am interested in healthcare, human biology and medical sciences.',
  'I enjoy working with machines, tools and technical equipment.',
  'I like creating videos, graphics, photographs or digital content.',
  'I enjoy teaching others and explaining difficult concepts.',
  'I am interested in agriculture, food production and sustainability.',
  'I enjoy analysing information, identifying patterns and drawing conclusions.',
  'I am curious about law, public administration and social justice.',
  'I enjoy exploring new ideas and developing innovative solutions.',
];

const personality = [
  'I prefer planning my activities before starting them.',
  'I feel comfortable interacting with people I have just met.',
  'I enjoy exploring ideas that are different from my own.',
  'I prefer completing tasks independently.',
  'I enjoy working with others towards a common goal.',
  'I usually keep my belongings and study materials organised.',
  'I feel comfortable taking the lead in group activities.',
  'I enjoy listening to different opinions before making decisions.',
  'I remain calm when unexpected changes occur.',
  'I prefer having clear instructions before beginning a task.',
  'I enjoy meeting new people and building connections.',
  'I am comfortable expressing my opinions in front of others.',
  'I prefer exploring multiple possibilities rather than following one fixed approach.',
  'I pay attention to details when completing a task.',
  'I enjoy taking responsibility for group decisions.',
  'I am willing to try unfamiliar activities even when the outcome is uncertain.',
  "I consider other people's feelings when making decisions.",
  'I prefer a structured environment with clearly defined responsibilities.',
  'I can adjust my approach when working with different people.',
  'I enjoy situations that require independent thinking and decision-making.',
];

const attitude = [
  'I continue working on a difficult task even when I do not succeed initially.',
  'I take the initiative to learn something beyond my classroom lessons.',
  'I accept constructive feedback and try to improve my work.',
  'I complete my assignments within the given deadlines.',
  'I look for alternative solutions when my first approach fails.',
  'I set personal goals and work towards achieving them.',
  'I take responsibility for my mistakes instead of blaming others.',
  'I can adapt when my study plans or routines change unexpectedly.',
  'I ask questions when I do not understand a concept.',
  'I practise regularly to improve skills that I find difficult.',
  'I can manage my time between studies and other activities.',
  'I take opportunities to participate in new learning experiences.',
  'I try to understand the reason behind a mistake rather than simply correcting it.',
  'I can work towards a long-term goal without expecting immediate results.',
  'I seek help or guidance when I face a challenge beyond my ability.',
  'I complete tasks even when they are not particularly interesting to me.',
  'I can work effectively under reasonable time constraints.',
  'I reflect on my performance to identify areas for improvement.',
  'I am willing to learn new skills when circumstances or requirements change.',
  'I take responsibility for contributing to the success of a team.',
];

// [text, options, correctIndex, area]
const aptitude = [
  ['A student scores 72 out of 90 in an examination. What is the percentage?', ['70%', '75%', '80%', '85%'], 2, 'numerical'],
  ['Find the next number in the sequence: 3, 6, 12, 24, ___', ['36', '42', '48', '54'], 2, 'numerical'],
  ['If 5 notebooks cost ₹150, what is the cost of 8 notebooks?', ['₹200', '₹220', '₹240', '₹250'], 2, 'numerical'],
  ['A vehicle travels 120 km in 2 hours. What is its average speed?', ['40 km/h', '50 km/h', '60 km/h', '80 km/h'], 2, 'numerical'],
  ['The average of 10, 20, 30 and 40 is:', ['20', '25', '30', '35'], 1, 'numerical'],
  ['A product costs ₹800. Its price increases by 10%. What is the new price?', ['₹820', '₹850', '₹880', '₹900'], 2, 'numerical'],
  ['If 3 workers complete a task in 12 days, how many days would 6 workers take, assuming equal efficiency?', ['3 days', '6 days', '9 days', '18 days'], 1, 'numerical'],
  ['Choose the synonym of "Abundant".', ['Scarce', 'Plenty', 'Limited', 'Empty'], 1, 'verbal'],
  ['Choose the antonym of "Expand".', ['Increase', 'Extend', 'Contract', 'Develop'], 2, 'verbal'],
  ['Complete the analogy:  Book : Reading :: Fork : ______', ['Writing', 'Eating', 'Drawing', 'Cooking'], 1, 'verbal'],
  ['Identify the correctly spelt word.', ['Accomodation', 'Acommodation', 'Accommodation', 'Accommadation'], 2, 'verbal'],
  ['Arrange the words to form a meaningful sentence:  always / honesty / the / policy / best / is',
    ['Honesty is always the best policy.', 'Always the best honesty is policy.', 'The policy honesty always is best.', 'Best policy is honesty always.'], 0, 'verbal'],
  ['Read the statement: "Regular exercise improves physical fitness and helps maintain mental well-being." Which conclusion is supported?',
    ['Exercise is useful only for athletes.', 'Exercise supports both physical and mental well-being.', 'Exercise replaces medical treatment.', 'Mental well-being depends only on exercise.'], 1, 'verbal'],
  ['Find the odd one out.', ['Square', 'Triangle', 'Circle', 'Rectangle'], 2, 'logical'],
  ['If all roses are flowers and some flowers fade quickly, which statement is definitely true?',
    ['All flowers are roses.', 'All roses fade quickly.', 'All roses are flowers.', 'No roses fade quickly.'], 2, 'logical'],
  ['Find the next letter:  A, C, F, J, O, ___', ['S', 'T', 'U', 'V'], 2, 'logical'],
  ['Ravi is taller than Arun. Arun is taller than Bala. Who is the shortest?', ['Ravi', 'Arun', 'Bala', 'Cannot be determined'], 2, 'logical'],
  // Option B corrected to OQSVI per the admin document (duplicate option fix).
  ['If SOUTH is coded as TPVUI, how is NORTH coded using the same pattern?', ['OPSUI', 'OQSVI', 'OPRUI', 'NPSUI'], 0, 'logical'],
  ['A clock shows 3:00. What is the angle between the hour and minute hands?', ['45°', '60°', '90°', '180°'], 2, 'logical'],
  ['A school wants to reduce plastic waste. Which action would be the most sustainable?',
    ['Burning plastic waste.', 'Using disposable plastic items.', 'Promoting reusable alternatives and waste segregation.', 'Dumping plastic waste in open spaces.'], 2, 'applied'],
  ['A student notices that a plant near a window grows towards sunlight. Which scientific concept explains this?',
    ['Evaporation', 'Phototropism', 'Condensation', 'Fermentation'], 1, 'applied'],
  ['A company receives complaints about delayed deliveries. What should it do first?',
    ['Ignore the complaints.', 'Increase product prices.', 'Identify the causes of delivery delays.', 'Stop accepting orders permanently.'], 2, 'applied'],
  ['A student has collected survey responses from 100 people. What is the most appropriate way to present the distribution of responses?',
    ['Random drawings', 'Pie chart or bar graph', 'Unrelated photographs', 'A list of names only'], 1, 'applied'],
  ['A bridge develops visible cracks. What is the most appropriate first step?',
    ['Ignore the cracks.', 'Paint over the cracks.', 'Arrange a professional structural inspection.', 'Allow unrestricted public access.'], 2, 'applied'],
  ['Two students disagree while working on a group project. What is the most effective approach?',
    ['Stop the project.', 'Allow only one student to decide.', 'Discuss both viewpoints and work towards a solution.', 'Ignore the disagreement.'], 2, 'applied'],
];

// [text, short label]
const values = [
  ['Having a career that provides financial stability.', 'Financial stability'],
  ['Choosing work that matches my interests and abilities.', 'Interests & abilities fit'],
  ['Contributing positively to society through my work.', 'Social contribution'],
  ['Having opportunities for creativity and innovation.', 'Creativity & innovation'],
  ['Achieving professional recognition and growth.', 'Professional growth'],
  ['Maintaining a healthy balance between work and personal life.', 'Work-life balance'],
  ['Having opportunities to learn and develop new skills.', 'Continuous learning'],
  ['Working in an environment that supports teamwork and respect.', 'Teamwork & respect'],
  ['Becoming financially independent at an appropriate stage of life.', 'Financial independence'],
  ['Having the freedom to make independent career decisions.', 'Independent decisions'],
  ['Pursuing opportunities that allow me to work internationally.', 'International exposure'],
  ['Building or managing my own business or enterprise.', 'Entrepreneurship'],
  ['Choosing a career that offers opportunities to serve the community.', 'Community service'],
  ['Understanding different educational pathways before selecting a course.', 'Pathway awareness'],
  ['Considering my own interests and abilities alongside family expectations when making future decisions.', 'Balanced decision-making'],
];

const QUESTIONS = [];
interests.forEach((t) => QUESTIONS.push({ id: QUESTIONS.length + 1, dim: 'interests', text: t, options: AGREE }));
personality.forEach((t) => QUESTIONS.push({ id: QUESTIONS.length + 1, dim: 'personality', text: t, options: AGREE }));
attitude.forEach((t) => QUESTIONS.push({ id: QUESTIONS.length + 1, dim: 'attitude', text: t, options: AGREE }));
aptitude.forEach(([t, o, c, area]) => QUESTIONS.push({ id: QUESTIONS.length + 1, dim: 'aptitude', text: t, options: o, correct: c, area }));
values.forEach(([t, label]) => QUESTIONS.push({ id: QUESTIONS.length + 1, dim: 'values', text: t, options: IMPORTANCE, label }));

if (QUESTIONS.length !== 100) throw new Error('Expected 100 questions, got ' + QUESTIONS.length);

function publicQuestions() {
  return {
    dimensions: DIMENSIONS.map(({ key, name, short, from, to, type, about }) => ({ key, name, short, from, to, type, about })),
    questions: QUESTIONS.map(({ id, dim, text, options }) => ({ id, dim, text, options })),
  };
}

module.exports = { QUESTIONS, DIMENSIONS, publicQuestions };

window.AGAMQuestions = module.exports;
})();
