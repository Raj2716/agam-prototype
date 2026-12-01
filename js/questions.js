(function () {
var module = { exports: {} };
'use strict';
// All questionnaires. Answer keys stay on the server; publicQuestionnaire() strips them.
//
//   state   – "ASSESSMENT LED PROGRAMME- qestionnaire.docx" (State Board, up to Class 10)
//   cbse    – "CBSE & INTERNATIONAL BOARD.docx", CBSE section
//   intl    – "CBSE & INTERNATIONAL BOARD.docx", International (Cambridge IGCSE & IB MYP) section
//   senior  – "GRADE 11 & 12.docx" (any board, Classes 11–12)

const SCALES = {
  agree: ['Strongly Disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly Agree'],
  agree2: ['Strongly Disagree', 'Disagree', 'Neither Agree nor Disagree', 'Agree', 'Strongly Agree'],
  interest: ['Not at all interested', 'Slightly interested', 'Moderately interested', 'Very interested', 'Extremely interested'],
  importance: ['Not Important', 'Slightly Important', 'Moderately Important', 'Important', 'Very Important'],
};

const BOARDS = {
  state: { key: 'state', name: 'State Board', short: 'State Board' },
  cbse: { key: 'cbse', name: 'CBSE', short: 'CBSE' },
  intl: { key: 'intl', name: 'International Curriculum', short: 'International', note: 'Cambridge IGCSE / IB MYP' },
};

// ---------------------------------------------------------------- Class ≤10 (state)
const STATE = {
  interests: [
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
  ],
  personality: [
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
  ],
  attitude: [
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
  ],
  // [text, options, correctIndex, area]
  aptitude: [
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
  ],
  values: [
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
  ],
};

// ---------------------------------------------------------------- CBSE & International (Class 10)
const CBSE_INTL_INTERESTS = [
  'I enjoy conducting science experiments and discovering how things work.',
  'I like solving mathematical problems and numerical challenges.',
  'I enjoy writing stories, poems, articles or creative content.',
  'I am interested in understanding human behaviour and emotions.',
  'I enjoy designing buildings, products, models or creative structures.',
  'I like exploring computers, coding, software and emerging technologies.',
  'I am curious about plants, animals and environmental conservation.',
  'I enjoy organising school events and coordinating activities.',
  'I am interested in business, finance and entrepreneurship.',
  'I enjoy participating in debates, discussions and public speaking.',
  'I like finding practical solutions to problems in society.',
  'I enjoy learning about history, geography, cultures and different societies.',
  'I am interested in healthcare, human biology and medical sciences.',
  'I enjoy understanding machines, tools and technical systems.',
  'I like creating videos, graphics, photographs or digital content.',
  'I enjoy teaching others and explaining difficult concepts.',
  'I am interested in agriculture, food production and sustainability.',
  'I enjoy analysing information, identifying patterns and drawing conclusions.',
  'I am curious about law, public administration and social justice.',
  'I enjoy exploring new ideas and developing innovative solutions.',
];
const CBSE_INTL_PERSONALITY = STATE.personality.map((t) => t.replace('I enjoy listening to different opinions before making decisions.', 'I listen to different opinions before making decisions.'));
const CBSE_INTL_ATTITUDE = STATE.attitude.map((t) => t
  .replace('I complete my assignments within the given deadlines.', 'I complete assignments within the given deadlines.')
  .replace('I take opportunities to participate in new learning experiences.', 'I participate in learning opportunities beyond the classroom.'));

const CBSE = {
  interests: CBSE_INTL_INTERESTS, personality: CBSE_INTL_PERSONALITY, attitude: CBSE_INTL_ATTITUDE,
  aptitude: [
    ['A student scores 72 out of 90 in an examination. What is the percentage?', ['70%', '75%', '80%', '85%'], 2, 'numerical'],
    ['Find the next number: 3, 6, 12, 24, ___', ['36', '42', '48', '54'], 2, 'numerical'],
    ['If 5 notebooks cost ₹150, what is the cost of 8 notebooks?', ['₹200', '₹220', '₹240', '₹250'], 2, 'numerical'],
    ['A vehicle travels 120 km in 2 hours. What is its average speed?', ['40 km/h', '50 km/h', '60 km/h', '80 km/h'], 2, 'numerical'],
    ['Find the average of 10, 20, 30 and 40.', ['20', '25', '30', '35'], 1, 'numerical'],
    ['Choose the synonym of "Abundant".', ['Scarce', 'Plentiful', 'Limited', 'Empty'], 1, 'verbal'],
    ['Choose the antonym of "Expand".', ['Increase', 'Extend', 'Contract', 'Develop'], 2, 'verbal'],
    ['Complete the analogy: Book : Reading :: Fork : ______', ['Writing', 'Eating', 'Drawing', 'Cooking'], 1, 'verbal'],
    ['Identify the correctly spelt word.', ['Accomodation', 'Acommodation', 'Accommodation', 'Accommadation'], 2, 'verbal'],
    ['Arrange the words to form a meaningful sentence:  always / honesty / the / policy / best / is',
      ['Honesty is always the best policy.', 'Always the best honesty is policy.', 'The policy honesty always is best.', 'Best policy is honesty always.'], 0, 'verbal'],
    ['Find the odd one out.', ['Square', 'Triangle', 'Circle', 'Rectangle'], 2, 'logical'],
    ['If all roses are flowers and some flowers fade quickly, which statement is definitely true?',
      ['All flowers are roses.', 'All roses fade quickly.', 'All roses are flowers.', 'No roses fade quickly.'], 2, 'logical'],
    ['Find the next letter: A, C, F, J, O, ___', ['S', 'T', 'U', 'V'], 2, 'logical'],
    ['Ravi is taller than Arun. Arun is taller than Bala. Who is the shortest?', ['Ravi', 'Arun', 'Bala', 'Cannot be determined'], 2, 'logical'],
    ['If SOUTH is coded as TPVUI, how is NORTH coded using the same pattern?', ['OPSUI', 'OPRUI', 'NPSUI', 'OPSTI'], 0, 'logical'],
    ['A school wants to reduce plastic waste. Which action is most sustainable?',
      ['Burning plastic waste', 'Using more disposable plastic items', 'Promoting reusable alternatives and waste segregation', 'Dumping plastic waste in open spaces'], 2, 'applied'],
    ['A plant near a window grows towards sunlight. Which scientific concept explains this?', ['Evaporation', 'Phototropism', 'Condensation', 'Fermentation'], 1, 'applied'],
    ['A company receives complaints about delayed deliveries. What should it do first?',
      ['Ignore the complaints', 'Increase product prices', 'Identify the causes of delivery delays', 'Stop accepting orders permanently'], 2, 'applied'],
    ['A student collects survey responses from 100 people. What is an appropriate way to present the distribution?',
      ['Random drawings', 'Pie chart or bar graph', 'Unrelated photographs', 'A list of names only'], 1, 'applied'],
    ['A bridge develops visible cracks. What is the most appropriate first step?',
      ['Ignore the cracks', 'Paint over the cracks', 'Arrange a professional structural inspection', 'Allow unrestricted public access'], 2, 'applied'],
    ['Two students disagree while working on a group project. What is the most effective approach?',
      ['Stop the project', 'Allow only one student to decide', 'Discuss both viewpoints and work towards a solution', 'Ignore the disagreement'], 2, 'applied'],
    ['A student has limited time to prepare for three examinations. What is the best approach?',
      ['Study only the easiest subject', 'Prepare a timetable based on priorities and available time', 'Avoid the most difficult subject', 'Study without taking breaks'], 1, 'applied'],
    ['A village faces water scarcity during summer. Which solution is most sustainable?',
      ['Depend entirely on water tankers', 'Increase groundwater extraction', 'Promote rainwater harvesting and water conservation', 'Ignore the problem until the monsoon'], 2, 'applied'],
    ['A student notices that the same product is sold at different prices in two shops. What should the student examine before deciding?',
      ["Only the shop's appearance", 'Product quality, quantity, price and value', 'The colour of the packaging', 'The number of customers in the shop'], 1, 'applied'],
    ['A team has completed a project but finds that some data may be inaccurate. What should it do?',
      ['Submit the project immediately', 'Remove all the data', 'Verify the data and correct errors before submission', 'Ignore the errors'], 2, 'applied'],
  ],
  values: [
    ['Having a future that provides financial stability.', 'Financial stability'],
    ['Choosing a field that matches my interests and abilities.', 'Interests & abilities fit'],
    ['Contributing positively to society through my work.', 'Social contribution'],
    ['Having opportunities for creativity and innovation.', 'Creativity & innovation'],
    ['Achieving personal and professional growth.', 'Personal & professional growth'],
    ['Maintaining a healthy balance between work and personal life.', 'Work-life balance'],
    ['Having opportunities to learn and develop new skills.', 'Continuous learning'],
    ['Working in an environment that supports teamwork and respect.', 'Teamwork & respect'],
    ['Becoming financially independent at an appropriate stage of life.', 'Financial independence'],
    ['Having the freedom to make independent future decisions.', 'Independent decisions'],
    ['Exploring opportunities to study or work internationally.', 'International exposure'],
    ['Building or managing my own business or enterprise.', 'Entrepreneurship'],
    ['Choosing a field that offers opportunities to serve the community.', 'Community service'],
    ['Understanding different educational pathways before selecting a course.', 'Pathway awareness'],
    ['Considering my own interests and abilities alongside family expectations when making future decisions.', 'Balanced decision-making'],
  ],
};

const INTL = {
  interests: CBSE_INTL_INTERESTS, personality: CBSE_INTL_PERSONALITY, attitude: CBSE_INTL_ATTITUDE,
  aptitude: [
    ['A research team records 240 observations. If 25% are related to plant growth, how many observations concern plant growth?', ['40', '50', '60', '80'], 2, 'numerical'],
    ['A sequence follows a pattern: 5, 10, 20, 40, ___. What is the next number?', ['60', '70', '80', '100'], 2, 'numerical'],
    ['A student spends 3 hours on research, 2 hours on writing and 1 hour on presentation preparation. What fraction of the total time was spent on research?', ['1/3', '1/2', '2/3', '3/4'], 1, 'numerical'],
    ['A map uses a scale of 1 cm to represent 5 km. Two locations are 7 cm apart on the map. What is the actual distance?', ['12 km', '25 km', '35 km', '40 km'], 2, 'numerical'],
    ['A survey records the following responses: 20, 30, 25 and 25. What is the mean?', ['20', '25', '30', '35'], 1, 'numerical'],
    ['Choose the word closest in meaning to "Sustainable".', ['Temporary', 'Environmentally and socially viable over time', 'Expensive', 'Unchanging'], 1, 'verbal'],
    ['Choose the antonym of "Scarce".', ['Rare', 'Limited', 'Abundant', 'Insufficient'], 2, 'verbal'],
    ['Complete the analogy: Hypothesis : Investigation :: Question : ______', ['Evidence', 'Inquiry', 'Conclusion', 'Opinion'], 1, 'verbal'],
    ['Select the sentence with correct grammar.',
      ['Each of the students have submitted their project.', 'Each of the students has submitted their project.', 'Each students has submitted their projects.', 'Each student have submitted their project.'], 1, 'verbal'],
    ['Read the statement: "Urban green spaces can reduce heat, improve air quality and provide recreational opportunities." Which conclusion is best supported?',
      ['Green spaces are useful only for recreation.', 'Urban green spaces offer multiple environmental and social benefits.', 'All cities have sufficient green spaces.', 'Green spaces completely eliminate air pollution.'], 1, 'verbal'],
    ['A researcher observes that plants exposed to different amounts of sunlight grow at different rates. What should the researcher do next?',
      ['Assume sunlight is the only factor.', 'Conduct a controlled investigation.', 'Stop the experiment.', 'Change all experimental conditions simultaneously.'], 1, 'logical'],
    ['All renewable energy sources are intended to be replenished naturally. Solar energy is renewable. Which statement follows?',
      ['Solar energy is intended to be naturally replenished.', 'All energy sources are renewable.', 'Solar energy is non-renewable.', 'Renewable energy is always inexpensive.'], 0, 'logical'],
    ['Find the next number: 2, 6, 12, 20, 30, ___', ['36', '40', '42', '48'], 2, 'logical'],
    ['Four students present their research findings. Maya presents before Liam. Liam presents before Noah. Who cannot present before Maya?',
      ['Liam', 'Noah', 'Both Liam and Noah', 'Cannot be determined'], 2, 'logical'],
    // Uses the corrected options given in the document (GLOBAL → HMPCBM).
    ['If each letter is moved one step forward in the alphabet, how is GLOBAL coded?', ['HMPCBM', 'HNQCBM', 'HMPCBA', 'HNQCBN'], 0, 'logical'],
    ['A coastal community experiences increasing plastic pollution. Which approach is likely to provide a long-term solution?',
      ['Conduct occasional beach cleaning only', 'Combine waste reduction, public awareness and effective waste management', 'Move the waste to another location', 'Ignore the problem'], 1, 'applied'],
    ['A student investigates whether different materials affect heat absorption. Which factor should be kept constant for a fair comparison?',
      ['The type of material', 'The amount of sunlight or heat exposure', 'The result of the experiment', 'The conclusion'], 1, 'applied'],
    ['A community survey shows that public transport is underused despite frequent services. What would be the most useful next step?',
      ['Immediately discontinue the service', 'Investigate reasons for low usage', 'Increase ticket prices', 'Ignore survey findings'], 1, 'applied'],
    ['A research group receives conflicting information from two online sources. What should it do?',
      ['Use the first source', 'Use whichever source agrees with its opinion', 'Check source credibility and verify the information', 'Ignore both sources'], 2, 'applied'],
    ['A town is planning to expand its residential areas. Which factor should be considered for sustainable development?',
      ['Only the number of buildings', 'Housing, transport, water, green spaces and environmental impact', 'Only the cost of construction', 'Only the appearance of buildings'], 1, 'applied'],
    ['During a group investigation, one member disagrees with the conclusion. What is the best response?',
      ['Exclude that member', 'Accept the majority opinion without discussion', 'Review the evidence and discuss alternative interpretations', 'Stop the investigation'], 2, 'applied'],
    ['A student is preparing a project using information from several sources. What is the most appropriate academic practice?',
      ['Copy information without acknowledgement', "Present others' findings as personal work", 'Acknowledge sources and distinguish original ideas from sourced information', 'Use only one source'], 2, 'applied'],
    ['A city experiences frequent flooding after heavy rainfall. Which approach best combines environmental and urban planning perspectives?',
      ['Increase construction on wetlands', 'Improve drainage, protect natural water channels and restore green spaces', 'Cover all open spaces with concrete', 'Divert all water into residential areas'], 1, 'applied'],
    ['A student wants to investigate whether exercise affects concentration. Which approach is most appropriate?',
      ['Ask only one friend', 'Design a systematic investigation and consider other influencing factors', 'Assume the result before collecting data', 'Use unrelated information'], 1, 'applied'],
    ['An organisation wants to introduce an artificial intelligence tool in schools. What should be considered before implementation?',
      ['Only the cost of the software', 'Learning benefits, privacy, accessibility, accuracy and ethical use', 'Only the popularity of the tool', 'Whether it can replace every teacher'], 1, 'applied'],
  ],
  values: [
    ['Having a future that provides financial stability.', 'Financial stability'],
    ['Choosing a field that aligns with my interests and strengths.', 'Interests & strengths fit'],
    ['Contributing to solving problems faced by society.', 'Solving societal problems'],
    ['Having opportunities for creativity, innovation and independent thinking.', 'Creativity & independent thinking'],
    ['Achieving personal and professional growth.', 'Personal & professional growth'],
    ['Maintaining a healthy balance between work and personal life.', 'Work-life balance'],
    ['Having opportunities for lifelong learning and skill development.', 'Lifelong learning'],
    ['Working with people from different backgrounds and cultures.', 'Cultural diversity'],
    ['Becoming financially independent.', 'Financial independence'],
    ['Having the freedom to make informed decisions about my future.', 'Informed independent decisions'],
    ['Exploring international study and work opportunities.', 'International opportunities'],
    ['Creating or managing my own enterprise or initiative.', 'Entrepreneurship'],
    ['Contributing to environmental sustainability and global well-being.', 'Sustainability & global well-being'],
    ['Understanding different academic qualifications, institutions and learning pathways before choosing a course.', 'Pathway awareness'],
    ['Balancing my personal aspirations, abilities, family expectations and practical opportunities when making future decisions.', 'Balanced decision-making'],
  ],
};

// ---------------------------------------------------------------- Classes 11 & 12
const SENIOR = {
  info: [
    { id: 'A1', type: 'single', text: 'Current stream / subject combination', options: ['Science – Mathematics (PCM)', 'Science – Biology (PCB)', 'Science – Mathematics & Biology (PCMB)', 'Commerce', 'Humanities / Arts', 'Other'] },
    { id: 'A2', type: 'text', text: 'Subjects currently studied', placeholder: 'e.g. Physics, Chemistry, Mathematics, Computer Science, English', optional: true },
    { id: 'A3', type: 'single', text: 'Have you identified a preferred career or professional field?', options: ['Yes', 'No', 'Not sure'] },
    { id: 'A4', type: 'text', text: 'If yes, mention your preferred career or field', placeholder: 'Leave blank if not applicable', optional: true },
    { id: 'A5', type: 'single', text: 'Have you explored alternative courses or career options?', options: ['Yes', 'No', 'To some extent'] },
  ],
  interests: [
    'I enjoy exploring scientific concepts and understanding how things work.',
    'I am interested in solving mathematical and numerical problems.',
    'I enjoy learning about human health, diseases and the functioning of the human body.',
    'I am curious about business, trade, finance and economic activities.',
    'I enjoy understanding human behaviour, society and social issues.',
    'I am interested in designing, creating or developing new products.',
    'I enjoy working with computers, software, technology or digital tools.',
    'I am interested in writing, communication, journalism or media.',
    'I enjoy understanding how companies operate and how businesses grow.',
    'I am interested in law, public administration, governance or civil services.',
    'I enjoy artistic activities such as drawing, music, photography or design.',
    'I am interested in environmental protection, sustainability and conservation.',
    'I enjoy conducting experiments, investigations or research.',
    'I am interested in working with children, young people or communities.',
    'I enjoy planning, organising and managing events or activities.',
    'I am curious about emerging fields such as artificial intelligence, robotics and biotechnology.',
    'I am interested in entrepreneurship and starting a business.',
    'I enjoy analysing information, identifying patterns and interpreting data.',
    'I am interested in exploring careers that combine different subjects or disciplines.',
    'I actively explore courses, professions and career opportunities beyond the subjects I currently study.',
  ],
  personality: [
    'I prefer completing tasks independently rather than depending on others.',
    'I enjoy working as part of a team.',
    'I feel comfortable expressing my ideas in front of others.',
    'I prefer tasks that involve creativity and original thinking.',
    'I enjoy working with clear instructions and structured procedures.',
    'I am comfortable taking responsibility for important decisions.',
    'I enjoy interacting with people from different backgrounds.',
    'I prefer practical, hands-on activities over purely theoretical work.',
    'I remain calm when faced with unexpected situations.',
    'I enjoy taking the initiative rather than waiting for instructions.',
    'I prefer analysing situations before making decisions.',
    'I am comfortable adapting to new environments and unfamiliar situations.',
    'I enjoy persuading, influencing or motivating others.',
    'I prefer tasks that require patience, accuracy and attention to detail.',
    'I am willing to take calculated risks when exploring new opportunities.',
    'I enjoy helping others solve their problems.',
    'I prefer predictable routines over constantly changing responsibilities.',
    'I am comfortable accepting different opinions, even when they differ from mine.',
    'I enjoy leading a group and coordinating its activities.',
    'I am willing to explore unfamiliar subjects and experiences.',
  ],
  attitude: [
    'I set clear academic goals for myself.',
    'I follow a regular study schedule without constant reminders.',
    'I try to understand concepts rather than memorising information alone.',
    'I seek clarification when I do not understand a topic.',
    'I can manage my time between studies and other activities.',
    'I continue working on difficult tasks even when I do not succeed initially.',
    'I accept feedback and use it to improve my performance.',
    'I take responsibility for my academic progress.',
    'I can identify the subjects or skills in which I need improvement.',
    'I explore learning resources beyond textbooks and classroom teaching.',
    'I can balance academic expectations with my personal interests.',
    'I remain motivated even when academic results are not as expected.',
    'I prepare for examinations through consistent learning rather than last-minute study.',
    'I can work towards long-term goals without expecting immediate results.',
    'I am willing to learn new skills that may be required for my future studies.',
    'I take initiative in participating in academic and extracurricular activities.',
    'I can adapt my learning methods when my existing approach is not effective.',
    'I avoid allowing social media or other distractions to interfere with my priorities.',
    'I can make academic decisions after considering available information.',
    'I feel prepared to take greater responsibility for learning in college or university.',
  ],
  aptitude: [
    ['A university receives 2,400 applications. Of these, 35% are shortlisted, and 40% of the shortlisted candidates are admitted. How many students are admitted?', ['280', '320', '336', '360'], 2, 'numerical'],
    ["A company's revenue increased from ₹12 lakh to ₹15 lakh in one year. What was the percentage increase?", ['20%', '25%', '30%', '35%'], 1, 'numerical'],
    // Document key says A (4 hours); the remaining 25% of 20 hours is 5 hours (B). Using the arithmetically correct answer.
    ['A student spends 30% of their study time on Mathematics, 25% on Physics, 20% on Chemistry and the remaining time on English. If the total study time is 20 hours, how much time is spent on English?', ['4 hours', '5 hours', '6 hours', '7 hours'], 1, 'numerical'],
    // Document key says B (72); (68+72+75+85)/4 = 75 (C). Using the arithmetically correct answer.
    ['The marks scored by five students are 68, 72, 75, 85 and 100. If the highest mark is excluded, what is the new average?', ['70', '72', '75', '80'], 2, 'numerical'],
    ['A research team completes 3/5 of a project in 12 days at a constant rate. How many additional days will it take to complete the project?', ['6 days', '8 days', '10 days', '12 days'], 1, 'numerical'],
    ['Read the statement: "Although online education increases accessibility, its effectiveness depends on student engagement, instructional design and access to appropriate technology." Which conclusion is best supported?',
      ['Online education is always more effective than classroom learning.', 'Technology alone determines learning outcomes.', 'Online education can be effective when supported by suitable learning conditions.', 'Classroom learning is no longer necessary.'], 2, 'verbal'],
    ['Choose the option that best completes the relationship:  Hypothesis : Research :: Prototype : ______', ['Production', 'Innovation', 'Evaluation', 'Observation'], 2, 'verbal'],
    ['A company advertises a product as environmentally friendly because its packaging is recyclable. Which additional information would be most useful in evaluating this claim?',
      ["The product's colour and design.", "The product's complete environmental impact, including manufacturing and disposal.", 'The popularity of the product.', 'The number of advertisements released.'], 1, 'verbal'],
    ['Read the statement: "Students who participate in internships often develop a better understanding of workplace expectations." Which assumption is most reasonable?',
      ['Every internship guarantees employment.', 'Practical exposure can help students understand professional environments.', 'Academic qualifications are unnecessary.', 'Internships are suitable only for university students.'], 1, 'verbal'],
    ['A report states that students using a particular study application scored higher in examinations. Which question should be asked before concluding that the application caused the improvement?',
      ['Is the application visually attractive?', 'Were other factors, such as prior ability and study time, considered?', 'How many colours does the application use?', 'Was the application developed recently?'], 1, 'verbal'],
    ['All research scholars are analytical thinkers. Some analytical thinkers are entrepreneurs. No entrepreneur is a full-time school student. Which statement is definitely true?',
      ['All analytical thinkers are research scholars.', 'Some research scholars are entrepreneurs.', 'All research scholars are analytical thinkers.', 'No research scholar is a school student.'], 2, 'logical'],
    ['Five students P, Q, R, S and T are presenting in a seminar. P presents before Q. R presents after Q. S presents before P. T presents after R. Who must present first?', ['P', 'Q', 'R', 'S'], 3, 'logical'],
    ['A sequence follows a consistent pattern: 2, 6, 12, 20, 30, ___', ['36', '40', '42', '44'], 2, 'logical'],
    ['If the statement "All successful projects require planning" is true, which of the following can be logically concluded?',
      ['Every planned project will succeed.', 'A project without planning cannot be considered successful.', 'Planning guarantees success.', 'Only large projects require planning.'], 1, 'logical'],
    ['In a certain code, each letter is replaced by the letter two positions ahead in the alphabet. How will the word MARKET be coded?', ['OCTMGV', 'OCUKGV', 'NBSLFU', 'OBTMGV'], 0, 'logical'],
    ['A student has received admission offers from two universities. One offers a well-known programme with higher fees, while the other offers a less expensive programme with strong industry exposure. What should the student evaluate before deciding?',
      ['Only the reputation of the university.', 'Only the tuition fee.', 'Programme quality, learning opportunities, costs and long-term goals.', 'Which university their friends have selected.'], 2, 'applied'],
    ['A survey finds that students who participate in extracurricular activities report higher confidence. Which approach would provide stronger evidence that participation contributes to confidence?',
      ['Ask only students who participate in activities.', 'Compare suitable groups while considering other influencing factors.', 'Assume participation is the only reason for confidence.', 'Ignore students who do not participate.'], 1, 'applied'],
    ['A business observes that sales have declined despite increased advertising. Which analysis would be most useful?',
      ['Increase advertising expenditure immediately.', 'Examine customer feedback, pricing, competition and product relevance.', 'Discontinue all existing products.', 'Reduce employee numbers.'], 1, 'applied'],
    ["A student is comparing two career pathways. One offers immediate employment, while the other requires further study but aligns more closely with the student's long-term interests. What is the most appropriate decision-making approach?",
      ['Select the pathway with immediate employment without further consideration.', 'Select the pathway requiring further study regardless of financial circumstances.', 'Evaluate personal interests, abilities, financial realities and long-term opportunities.', 'Choose whichever pathway is most popular among peers.'], 2, 'applied'],
    ['A research team obtains results that contradict its original hypothesis. What should the team do?',
      ['Discard the results.', 'Change the results to match the hypothesis.', 'Re-examine the methodology and interpret the evidence objectively.', 'Stop the research immediately.'], 2, 'applied'],
  ],
  values: [
    ['Personal interest is an important factor when selecting a course or career.', 'Personal interest'],
    ['I consider my abilities before deciding on a higher education pathway.', 'Ability-aware choices'],
    ['Financial stability is an important consideration in my future career.', 'Financial stability'],
    ['I value opportunities to learn and grow throughout my professional life.', 'Lifelong growth'],
    ['I would consider a career that offers opportunities to contribute to society.', 'Social contribution'],
    ["I am willing to explore a career even if it is different from my family's expectations.", 'Independent choice'],
    ['I believe job satisfaction is as important as salary.', 'Job satisfaction'],
    ['I consider the duration and cost of a course before choosing it.', 'Cost & duration awareness'],
    ['I am willing to relocate for suitable higher education or career opportunities.', 'Willing to relocate'],
    ['I understand that some careers require specific qualifications, entrance examinations or professional training.', 'Qualification awareness'],
    ['I am aware of the higher education options available after completing Class XII.', 'Higher education awareness'],
    ['I have explored the eligibility requirements for courses that interest me.', 'Eligibility research'],
    ['I understand that different courses may lead to multiple career pathways.', 'Pathway awareness'],
    ['I consider future employment opportunities while exploring courses.', 'Employment focus'],
    ['I am aware that emerging technologies may influence future job roles.', 'Future-of-work awareness'],
    ['I can distinguish between a course I genuinely like and one I am choosing due to peer influence.', 'Resists peer pressure'],
    ['I discuss my higher education plans with parents, teachers or appropriate guidance professionals.', 'Seeks guidance'],
    ['I have considered alternative options if my preferred course or institution is not available.', 'Backup planning'],
    ['I feel confident asking questions and seeking reliable information before making an important decision.', 'Information seeking'],
    ['I have a reasonably clear plan for my next academic step after Class XII.', 'Clear next step'],
  ],
  reflection: [
    { id: 'R1', type: 'multi', max: 3, text: 'Which academic subjects do you genuinely enjoy?', options: ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science', 'Accountancy', 'Business Studies', 'Economics', 'History', 'Political Science', 'Sociology', 'Psychology', 'Languages', 'Fine Arts / Performing Arts', 'Other'] },
    { id: 'R2', type: 'multi', max: 3, text: 'What type of activities interest you most?', options: ['Researching and investigating', 'Designing and creating', 'Analysing data and solving problems', 'Managing business activities', 'Communicating and presenting ideas', 'Helping and supporting people', 'Working with technology', 'Leading and organising teams', 'Writing and developing content', 'Working with nature and the environment'] },
    { id: 'R3', type: 'single', text: 'Which work environment would you prefer?', options: ['Corporate / Business organisation', 'Research laboratory', 'Hospital / Healthcare institution', 'Educational institution', 'Government / Public administration', 'Technology / IT organisation', 'Creative industry / Media', 'Independent professional practice', 'Entrepreneurial / Start-up environment', 'Field-based / Outdoor work', 'Not yet decided'] },
    { id: 'R4', type: 'multi', max: 3, text: 'What motivates you most when thinking about your future profession?', options: ['Personal interest and passion', 'Financial independence', 'Job security and stability', 'Social recognition and status', 'Opportunities for creativity and innovation', 'Helping society and making a difference', 'Leadership and professional growth', 'Flexibility and work-life balance', 'Opportunities to work internationally'] },
    { id: 'R5', type: 'single', text: 'What is your preferred way of working?', options: ['Independently', 'As part of a team', 'Leading a team', 'Supporting and coordinating others', 'A combination of independent and team-based work', 'Not sure'] },
    { id: 'R6', type: 'multi', max: 3, text: 'What kind of challenges do you enjoy?', options: ['Solving numerical and analytical problems', 'Understanding human behaviour', 'Developing new ideas and products', 'Managing people and resources', 'Investigating scientific questions', 'Communicating and influencing others', 'Solving practical, real-world problems', 'Exploring social and environmental issues'] },
    { id: 'R7', type: 'single', text: 'How clear are you about your future academic pathway?', options: ['I have a definite course and career goal.', 'I have shortlisted two or three possible pathways.', 'I know my area of interest but not the specific course.', 'I am exploring different possibilities.', 'I am completely unsure at present.'] },
    { id: 'R8', type: 'multi', max: 2, text: 'What is the main factor influencing your current career preference?', options: ['My personal interests', 'My academic strengths', "My parents' expectations", "Teachers' guidance", 'Friends and peer group', 'Employment opportunities', 'Financial considerations', 'Social influence or professional reputation', 'Exposure to a particular profession'] },
    { id: 'R9', type: 'multi', max: 2, text: 'What is your biggest concern about higher education?', options: ['Selecting the right course', 'Identifying suitable colleges or universities', 'Entrance examinations and admission requirements', 'Financial affordability', 'Competition and academic performance', 'Employment opportunities after graduation', 'Family expectations', 'Moving away from home', 'Lack of awareness about available options'] },
    { id: 'R10', type: 'single', text: 'What kind of higher education pathway are you currently considering?', options: ['Undergraduate degree in India', 'Professional degree programme', 'Integrated degree programme', 'Study abroad', 'Skill-based / Vocational programme', 'Entrepreneurship or family business', 'Not yet decided'] },
    { id: 'R11', type: 'multi', max: 2, text: 'How do you prefer to explore career opportunities?', options: ['Career assessment and individual guidance', 'Interaction with professionals', 'College and university visits', 'Internships and practical exposure', 'Career workshops and seminars', 'Online research and career platforms', 'Discussions with parents and teachers'] },
    { id: 'R12', type: 'single', text: 'If your preferred course is not available or admission is not secured, what would you consider?', options: ['An alternative course in the same field', 'Another institution offering the same course', 'A related interdisciplinary course', 'Taking another attempt at the entrance examination', 'Exploring a different career pathway', 'Seeking professional guidance before deciding', 'I have not considered an alternative yet'] },
    { id: 'R13', type: 'text', text: 'Mention one profession or field you would like to explore further.', optional: true },
    { id: 'R14', type: 'text', text: 'What is one ability or skill you would like to develop before entering college?', optional: true },
    { id: 'R15', type: 'text', text: 'What guidance or information do you expect from us?', optional: true },
  ],
};

// ---------------------------------------------------------------- scoring configuration
// Class ≤10 sets share interest/personality/attitude groupings ("How to Interpret Assessment Results.docx").
const CLASS10_SCORING = {
  interestAreas: [
    { name: 'Science & research', q: [1, 18], careers: ['Research', 'Biotechnology', 'Chemistry'] },
    { name: 'Mathematics', q: [2], careers: ['Statistics', 'Mathematics', 'Finance'] },
    { name: 'Creative arts & media', q: [3, 15], careers: ['Writing', 'Animation', 'Media', 'Design'] },
    { name: 'Human behaviour & education', q: [4, 16], careers: ['Psychology', 'Teaching', 'Counselling'] },
    { name: 'Design & architecture', q: [5], careers: ['Architecture', 'Product Design'] },
    { name: 'Technology', q: [6], careers: ['Computer Science', 'IT', 'Artificial Intelligence'] },
    { name: 'Nature & sustainability', q: [7, 17], careers: ['Agriculture', 'Environmental Science'] },
    { name: 'Business & management', q: [8, 9], careers: ['Management', 'Entrepreneurship', 'Finance'] },
    { name: 'Communication & public affairs', q: [10, 19], careers: ['Law', 'Civil Services', 'Journalism'] },
    { name: 'Social problem-solving', q: [11], careers: ['Social Work', 'Public Policy'] },
    { name: 'Humanities', q: [12], careers: ['History', 'Archaeology', 'Sociology'] },
    { name: 'Healthcare', q: [13], careers: ['Medicine', 'Allied Health Sciences'] },
    { name: 'Technical & mechanical', q: [14], careers: ['Mechanical Engineering', 'Robotics'] },
    { name: 'Innovation', q: [20], careers: ['Innovation', 'Product Development', 'Research'] },
  ],
  personalityGroups: [
    { name: 'Organisation & structure', q: [21, 26, 30, 34, 38] },
    { name: 'Social engagement & communication', q: [22, 31, 32] },
    { name: 'Openness to new ideas', q: [23, 33] },
    { name: 'Independent work', q: [24, 40] },
    { name: 'Collaboration & empathy', q: [25, 28, 37] },
    { name: 'Leadership & responsibility', q: [27, 35] },
    { name: 'Adaptability & comfort with uncertainty', q: [29, 36, 39] },
  ],
  attitudeGroups: [
    { name: 'Persistence', q: [41, 50, 54] },
    { name: 'Initiative & exploration', q: [42, 52] },
    { name: 'Feedback & improvement', q: [43, 53, 58] },
    { name: 'Responsibility', q: [44, 47, 60] },
    { name: 'Adaptability', q: [45, 48, 59] },
    { name: 'Goal-setting & time management', q: [46, 51] },
    { name: 'Help-seeking & learning', q: [49, 55] },
    { name: 'Task commitment', q: [56, 57] },
  ],
  streams: [
    { key: 'PCM', name: 'PCM (Physics, Chemistry, Maths)', interests: [2, 6, 14, 18, 20, 5], apt: ['numerical', 'logical'],
      why: 'Mathematics, technology, logical problem-solving and design', paths: ['Engineering & Technology', 'Data Science & Analytics', 'Architecture', 'Pure Sciences'] },
    { key: 'PCB', name: 'PCB (Physics, Chemistry, Biology)', interests: [13, 1, 7, 17], apt: ['logical', 'applied'],
      why: 'Biology, healthcare and scientific curiosity', paths: ['Medicine & Allied Health', 'Biotechnology', 'Agriculture & Environmental Science', 'Life Sciences Research'] },
    { key: 'Commerce', name: 'Commerce', interests: [9, 8, 2], apt: ['numerical', 'applied'],
      why: 'Business, finance, numerical reasoning and entrepreneurship', paths: ['Chartered Accountancy / Finance', 'Business Management (BBA)', 'Economics', 'Entrepreneurship'] },
    { key: 'Humanities', name: 'Humanities / Arts', interests: [12, 4, 10, 19, 11, 3, 16], apt: ['verbal'],
      why: 'History, psychology, law, communication and social sciences', paths: ['Law', 'Psychology', 'Civil Services', 'Journalism & Media', 'Education'] },
    { key: 'Vocational', name: 'Vocational / Technical', interests: [14, 5, 15, 11], apt: ['applied'],
      why: 'Practical problem-solving, machines, applied learning and technical interests', paths: ['Diploma / Polytechnic', 'ITI Trades', 'Design & Digital Media', 'Skill-based Certifications'] },
  ],
  pcmb: { why: 'Strong interest in both mathematical and biological sciences', paths: ['Engineering or Medicine', 'Biomedical Engineering', 'Bioinformatics'] },
  streamsTitle: 'Suggested academic streams',
};

// Classes 11–12 ("GRADE 11 & 12.docx" – RESULTS section; no vocational category).
const SENIOR_SCORING = {
  interestAreas: [
    { name: 'Science & research', q: [1, 13], careers: ['Physics', 'Research', 'Pure Sciences'] },
    { name: 'Mathematics & data', q: [2, 18], careers: ['Data Science', 'Statistics', 'Actuarial Science'] },
    { name: 'Healthcare & life sciences', q: [3], careers: ['Medicine', 'Pharmacy', 'Allied Health Sciences'] },
    { name: 'Business & finance', q: [4, 9, 17], careers: ['Finance', 'Business Administration', 'Entrepreneurship'] },
    { name: 'Society & human behaviour', q: [5, 14], careers: ['Psychology', 'Sociology', 'Social Work'] },
    { name: 'Design & creative arts', q: [6, 11], careers: ['Design', 'Architecture', 'Fine Arts'] },
    { name: 'Technology & emerging fields', q: [7, 16], careers: ['Computer Science', 'AI & Robotics', 'Biotechnology'] },
    { name: 'Communication & media', q: [8], careers: ['Journalism', 'Mass Communication', 'Content Writing'] },
    { name: 'Law & public service', q: [10], careers: ['Law', 'Civil Services', 'Public Policy'] },
    { name: 'Environment & sustainability', q: [12], careers: ['Environmental Science', 'Sustainability', 'Agriculture'] },
    { name: 'Management & organisation', q: [15], careers: ['Event Management', 'Operations', 'Management'] },
    { name: 'Interdisciplinary exploration', q: [19, 20], careers: ['Liberal Arts', 'Interdisciplinary Research', 'Integrated Programmes'] },
  ],
  personalityGroups: [
    { name: 'Independent work', q: [21] },
    { name: 'Teamwork & helping others', q: [22, 36] },
    { name: 'Communication & influence', q: [23, 27, 33] },
    { name: 'Creativity & openness', q: [24, 38, 40] },
    { name: 'Structure & attention to detail', q: [25, 34, 37] },
    { name: 'Leadership & initiative', q: [26, 30, 39] },
    { name: 'Practical, hands-on orientation', q: [28] },
    { name: 'Composure & adaptability', q: [29, 32, 35] },
    { name: 'Analytical decision-making', q: [31] },
  ],
  attitudeGroups: [
    { name: 'Goal-setting', q: [41, 54] },
    { name: 'Self-discipline & time management', q: [42, 45, 53, 58] },
    { name: 'Deep & self-directed learning', q: [43, 50, 55] },
    { name: 'Help-seeking & feedback', q: [44, 47] },
    { name: 'Persistence & motivation', q: [46, 52] },
    { name: 'Responsibility & self-awareness', q: [48, 49, 60] },
    { name: 'Balanced decision-making', q: [51, 59] },
    { name: 'Initiative & adaptability', q: [56, 57] },
  ],
  streams: [
    { key: 'PCM', name: 'Science – Mathematics (PCM)', interests: [1, 2, 7, 16, 18, 6], apt: ['numerical', 'logical'],
      why: 'Mathematics, physics and technology; numerical and analytical reasoning', paths: ['Engineering', 'Architecture', 'Computer Science', 'Data Science', 'Physics', 'Mathematics', 'Research'] },
    { key: 'PCB', name: 'Science – Biology (PCB)', interests: [3, 13, 12, 16], apt: ['logical', 'applied'],
      why: 'Biology, health and life sciences; research and applied sciences', paths: ['Medicine', 'Dentistry', 'Pharmacy', 'Nursing', 'Allied Health Sciences', 'Biotechnology', 'Life Sciences'] },
    { key: 'Commerce', name: 'Commerce', interests: [4, 9, 17, 15, 2], apt: ['numerical', 'applied'],
      why: 'Business, finance and economic systems; management and entrepreneurship', paths: ['Accounting', 'Finance', 'Economics', 'Business Administration', 'Banking', 'Management', 'Entrepreneurship'] },
    { key: 'Humanities', name: 'Humanities / Arts', interests: [5, 8, 10, 14, 11], apt: ['verbal'],
      why: 'Society, people, culture and human behaviour; communication and critical thinking', paths: ['Psychology', 'Law', 'Civil Services', 'Sociology', 'Journalism', 'Political Science', 'Public Policy'] },
  ],
  pcmb: { why: 'Interest in both mathematical and biological sciences', paths: ['Medicine', 'Engineering', 'Biotechnology', 'Biomedical Science', 'Bioinformatics', 'Interdisciplinary research'] },
  streamsTitle: 'Suitable higher-education pathways',
};

const APT_ABOUT = {
  numerical: 'Working with numbers, calculations and quantitative information',
  verbal: 'Understanding language, vocabulary and written information',
  logical: 'Identifying patterns, relationships and logical conclusions',
  applied: 'Applying knowledge to practical situations and problems',
};

// weight = share of the combined /100 score; max = how the dimension is reported (per document)
function build(key, src, opts) {
  const dimensions = [
    { key: 'interests', name: opts.names.interests, short: 'Interests', weight: 20, max: opts.max.interests, type: 'likert', scale: opts.scales.interests, about: 'What you enjoy exploring' },
    { key: 'personality', name: opts.names.personality, short: 'Personality', weight: 20, max: opts.max.personality, type: 'likert', scale: opts.scales.personality, about: 'How you prefer to work and interact' },
    { key: 'attitude', name: opts.names.attitude, short: 'Attitude', weight: 20, max: opts.max.attitude, type: 'likert', scale: opts.scales.attitude, about: 'How you approach learning and challenges' },
    { key: 'aptitude', name: opts.names.aptitude, short: 'Aptitude', weight: 25, max: src.aptitude.length, type: 'mcq', about: 'How you approach reasoning problems' },
    { key: 'values', name: opts.names.values, short: 'Values', weight: 15, max: opts.max.values, type: 'likert', scale: opts.scales.values, about: 'What matters to you in your future' },
  ];
  const questions = [];
  const sections = [];
  if (src.info) {
    sections.push({ key: 'info', name: 'Student Information', short: 'Info' });
    src.info.forEach((q) => questions.push({ ...q, dim: 'info' }));
  }
  let n = 0;
  for (const d of dimensions) {
    sections.push({ key: d.key, name: d.name, short: d.short, scored: true });
    const items = src[d.key];
    for (const it of items) {
      n++;
      if (d.type === 'mcq') questions.push({ id: n, dim: d.key, type: 'single', text: it[0], options: it[1], correct: it[2], area: it[3] });
      else if (Array.isArray(it)) questions.push({ id: n, dim: d.key, type: 'single', scale: d.scale, text: it[0], label: it[1], options: SCALES[d.scale] });
      else questions.push({ id: n, dim: d.key, type: 'single', scale: d.scale, text: it, options: SCALES[d.scale] });
    }
  }
  if (src.reflection) {
    sections.push({ key: 'reflection', name: 'Reflection & Future Preferences', short: 'Reflection' });
    src.reflection.forEach((q) => questions.push({ ...q, dim: 'reflection' }));
  }
  if (n !== 100) throw new Error(`${key}: expected 100 scored questions, got ${n}`);
  const aptAreas = ['numerical', 'verbal', 'logical', 'applied'].map((a) => ({
    key: a, name: opts.aptNames[a], about: APT_ABOUT[a], max: questions.filter((q) => q.area === a).length,
  }));
  return { key, title: opts.title, audience: opts.audience, dimensions, sections, questions, aptAreas, scoring: opts.scoring };
}

const CLASS10_OPTS = {
  names: { interests: 'Career Interests & Curiosity', personality: 'Personality-related Preferences', attitude: 'Attitude & Learning Approach', aptitude: 'Aptitude & Reasoning Evidence', values: 'Values, Aspirations & Career Awareness' },
  max: { interests: 20, personality: 20, attitude: 20, values: 15 },
  scales: { interests: 'agree', personality: 'agree', attitude: 'agree', values: 'importance' },
  aptNames: { numerical: 'Numerical reasoning', verbal: 'Verbal reasoning', logical: 'Logical reasoning', applied: 'Applied reasoning' },
  scoring: CLASS10_SCORING,
};

const QUESTIONNAIRES = {
  state: build('state', STATE, { ...CLASS10_OPTS, title: 'State Board Assessment', audience: 'State Board · up to Class 10' }),
  cbse: build('cbse', CBSE, { ...CLASS10_OPTS, title: 'CBSE Assessment', audience: 'CBSE · up to Class 10',
    aptNames: { ...CLASS10_OPTS.aptNames, applied: 'Applied & analytical reasoning' } }),
  intl: build('intl', INTL, { ...CLASS10_OPTS, title: 'International Curriculum Assessment', audience: 'Cambridge IGCSE & IB MYP · up to Class 10',
    names: { ...CLASS10_OPTS.names, values: 'Values, Aspirations & Global Awareness' },
    aptNames: { numerical: 'Numerical & data reasoning', verbal: 'Verbal & comprehension reasoning', logical: 'Logical & critical thinking', applied: 'Applied & interdisciplinary reasoning' } }),
  senior: build('senior', SENIOR, {
    title: 'Grade 11 & 12 Assessment', audience: 'All boards · Classes 11 & 12',
    names: { interests: 'Career Interests & Exploration', personality: 'Personality & Work Preferences', attitude: 'Attitude, Learning Approach & Self-Management', aptitude: 'Aptitude & Reasoning Abilities', values: 'Values, Aspirations & Career Readiness' },
    // "Recommended scoring framework" in the Grade 11 & 12 document: 1–5 per response (max 100), aptitude 1 mark each (max 20)
    max: { interests: 100, personality: 100, attitude: 100, values: 100 },
    scales: { interests: 'interest', personality: 'agree2', attitude: 'agree2', values: 'agree2' },
    aptNames: { numerical: 'Numerical & data interpretation', verbal: 'Verbal & critical reasoning', logical: 'Logical & deductive reasoning', applied: 'Analytical & applied reasoning' },
    scoring: SENIOR_SCORING,
  }),
};

// Classes 11–12 use the Grade 11 & 12 questionnaire whatever the board.
function questionnaireKeyFor(board, grade) {
  if (['11', '12'].includes(String(grade))) return 'senior';
  return BOARDS[board] ? board : 'state';
}

function publicQuestionnaire(key) {
  const q = QUESTIONNAIRES[key];
  return {
    key: q.key, title: q.title, audience: q.audience,
    sections: q.sections,
    questions: q.questions.map(({ correct, area, label, ...rest }) => rest),
  };
}

module.exports = { QUESTIONNAIRES, BOARDS, SCALES, questionnaireKeyFor, publicQuestionnaire };

window.NxpathQuestions = module.exports;
})();
