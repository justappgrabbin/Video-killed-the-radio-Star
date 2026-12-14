// Black Book keyword lexicon — the finite vocabulary the address reads through.
// Every word is copied from the Black Book (Juxtaposition Unified Theory section).
// Page numbers are the book's printed page numbers.
// Nothing here is invented. Where the book gives no word, the slot is absent, not filled.

export const SOURCE = 'The Black Book, Juxtaposition Unified Theory (JUT), book pp. 109-119';

// The five dimensions, each with its own glyph and component.
// Glyphs: book p.111 and the "Basic Component" table.
export const DIMENSIONS = {
  Movement: {
    glyph: 'Ʒ',
    potential: 'Energy',
    component: 'Magnetic Monopole',
    human: 'Individuality',
    // Five-link chain, universe scale (macrocosm). p.115 / Basic Component table.
    macroChain: ['Movement is Energy', 'Energy is Creation', 'Creation is Seeing', 'Seeing is Landscape', 'Landscape is Environment'],
    // Five words, human scale (microcosm). p.115.
    microChain: ['Activity', 'Reaction', 'Limitation', 'Perspective', 'Relation'],
    // Paired words as printed on the Body Graph page. p.118.
    pairs: [['Activity', 'Energy'], ['Reaction', 'Creation'], ['Limitation', 'Seeing'], ['Perspective', 'Landscape'], ['Relation', 'Environment']],
    keynoteDimension: 'I Define',   // p.115, p.116 square
    keynoteComponent: 'I Create',   // p.5, Crystals and the Monopole
    quality: 'Uniqueness',          // p.115, p.118
    wheel: 'BG',                    // Body Graph, p.119
  },
  Evolution: {
    glyph: 'E',
    glyphPostBigBang: '<',          // Light, p.111 three conditions
    potential: 'Gravity',
    component: 'Personality Crystal',
    human: 'The Mind',
    macroChain: ['Evolution is Gravity', 'Gravity is Memory', 'Memory is Taste', 'Taste is Love', 'Love is Light'],
    microChain: ['Character', 'Separation', 'Nature', 'Integration', 'Spirit'],
    pairs: [['Character', 'Gravity'], ['Separation', 'Memory'], ['Nature', 'Taste'], ['Integration', 'Love'], ['Spirit', 'Light']], // p.117
    keynoteDimension: 'I Remember',
    keynoteComponent: 'I Remember',
    quality: 'Role',
    wheel: 'PW',
  },
  Being: {
    glyph: 'M',
    potential: 'Matter',
    component: 'The Atom',
    human: 'The Body',
    macroChain: ['Being is Matter', 'Matter is', 'Matter is Touch', 'Touch is Sex', 'Sex is Survival'],
    microChain: ['Biology', 'Chemistry', 'Objectivity', 'Geometry', 'Trajectory'],
    pairs: [['Biology', 'Matter'], ['Chemistry', 'Is'], ['Objectivity', 'Touch'], ['Geometry', 'Sex'], ['Trajectory', 'Survival']], // p.117
    keynoteDimension: 'I am',
    keynoteComponent: 'I Am',
    quality: 'Genetics',
    wheel: 'DW',
  },
  Design: {
    glyph: '◆',                     // the Juxtapose, p.111
    glyphPostBigBang: '≈',          // Progress, p.111 three conditions (glyph as printed; verify against scan)
    potential: 'Structure',
    component: 'Design Crystal',
    human: 'The Ego',
    macroChain: ['Design is Structure', 'Structure is Progress', 'Progress is Smelt', 'Smelling is Life', 'Life is Art'],
    microChain: ['Homo Sapiens', 'Growth', 'Decay', 'Continuity', 'Manifestation'],
    pairs: [['Homo Sapiens', 'Structure'], ['Growth', 'Progress'], ['Decay', 'Sense of Smell'], ['Continuity', 'Life'], ['Manifestation', 'Art']], // p.117
    keynoteDimension: 'I Design',
    keynoteComponent: 'I Design',
    quality: 'Self',
    wheel: 'DW',
  },
  Space: {
    glyph: null,                    // Space has no glyph: "not a contributing component", p.111
    potential: 'Form',
    component: 'Personality Crystal',
    human: 'Personality',
    macroChain: ['Space is Form', 'Form is Illusion', 'Illusion is Hearing', 'Hearing is Music', 'Music is Freedom'],
    microChain: ['Type', 'Fantasy', 'Subjectivity', 'Rhythm', 'Timing'],
    pairs: [['Type', 'Form'], ['Fantasy', 'Illusion'], ['Subjectivity', 'Hearing'], ['Rhythm', 'Music'], ['Timing', 'Freedom']], // p.117
    keynoteDimension: 'I Think',
    keynoteComponent: 'I Communicate',
    quality: 'Presence',
    wheel: 'PW',
  },
};

// The three conditions (Space's view). p.111.
export const CONDITIONS = [
  { name: 'pre-Big-Bang', formula: 'Ξ → M', note: 'Ξ the Yang, the Energy to Evolve Form; M the Yin, the Structure of Matter' },
  { name: 'Singularity', formula: 'Ʒ = ME◆', note: 'Contact. The Four Dimensions' },
  { name: 'post-Big-Bang', formula: 'Ʒ = M<²', note: 'Five-dimensional Relativity' },
];

// The Juxtapose operator, defined in the book's own words. p.111.
export const JUXTAPOSE = {
  glyph: '◆',
  definition: 'Squaring, doubling, but as we understand it in genetics. Not multiplication, but replication, positive and negative, form and mask.',
};

// The square. Corners are fixed; edges and center are renamed at each level.
// Corner positions as drawn on every square, pp.116-119.
export const SQUARE_CORNERS = { topLeft: 'Evolution', topRight: 'Design', bottomLeft: 'Being', bottomRight: 'Movement', center: 'Space' };

// Edge vocabulary per level. Edge positions stay fixed; only the word changes.
export const SQUARE_LEVELS = {
  'When 2 becomes 4': {  // universe, p.116 (no center)
    corners: { Evolution: 'Electron', Design: 'Neutrino', Being: 'Quark', Movement: 'Magnetic Monopole' },
    edges: { top: 'Speed', bottom: 'Force', left: 'Material', right: 'Position' },
    center: null,
  },
  'When 4 is 5': {       // universe with center, book p.118
    corners: { Evolution: 'Electron', Design: 'Neutrino', Being: 'Quark', Movement: 'Magnetic Monopole' },
    edges: { top: 'Speed', bottom: 'Force', left: 'Material', right: 'Position' },
    center: 'Personality / Space',
  },
  'When the 4 is 5 in us': { // human, p.116
    corners: {
      Evolution: ['Mind', 'I Remember', 'Role'],
      Design: ['Ego', 'I Design', 'Self'],
      Being: ['Body', 'I Am', 'Genetics'],
      Movement: ['Individuality', 'I Define', 'Uniqueness'],
    },
    edges: { top: 'Civilisation', bottom: 'Friction', left: 'Humanity', right: 'Earth' },
    center: ['Personality', 'I Think', 'Presence', 'Space'],
  },
  'When the 5 is a Song': { // music, p.119
    corners: {
      Evolution: ['Mind', 'Love', 'Integration'],
      Design: ['Ego', 'Life', 'Continuity'],
      Being: ['Body', 'Sex', 'Geometry'],
      Movement: ['Individuality', 'Landscape', 'Perspective'],
    },
    edges: { top: 'Tempo', bottom: 'Appeal', left: 'Musician', right: 'Audience' },
    center: ['Song', 'Music', 'Rhythm'],
    wheelTags: { Evolution: 'PW', Design: 'DW', Being: 'DW', Movement: 'BG', center: 'PW' },
  },
};

// Partial squares: which wheel opens the gate decides which parts exist. p.119-120.
// Movement (Body Graph) is present in every case: "through the Body Graph is a constant".
export const PARTIAL_SQUARES = {
  designWheelOnly: { present: ['Design', 'Being', 'Movement'], edges: ['bottom', 'right'], note: 'the role of musician no longer exists' },
  personalityWheelOnly: { present: ['Evolution', 'Space', 'Movement'], edges: [], note: 'a singer without a voice' },
};

// Which parts of the square exist for one activation, from where it came.
// openedBy: any of 'PW', 'DW' (the Body Graph is always present).
export function presentParts(openedBy) {
  const corners = new Set(['Movement']);
  if (openedBy.includes('PW')) { corners.add('Evolution'); corners.add('Space'); }
  if (openedBy.includes('DW')) { corners.add('Design'); corners.add('Being'); }
  const edgeEnds = { top: ['Evolution', 'Design'], bottom: ['Being', 'Movement'], left: ['Evolution', 'Being'], right: ['Design', 'Movement'] };
  const edges = Object.entries(edgeEnds).filter(([, [a, b]]) => corners.has(a) && corners.has(b)).map(([k]) => k);
  return { corners: [...corners], edges, center: corners.has('Space') };
}

// Zodiac signs: mode and keywords, as printed on the Black Book gate pages ("Sign: ..." lines).
// Extracted from the book text and checked across repeated gate pages; OCR noise corrected by majority reading.
// Four-word entries are kept as printed (e.g. Scorpio, Aries); the book does not group them further.
export const SIGNS = {
  Aries:       { mode: 'Cardinal', words: ['Desire', 'Will', 'Impulse', 'Courage'] },
  Taurus:      { mode: 'Fixed',    words: ['Materialism', 'Practicality', 'Inertia'] },
  Gemini:      { mode: 'Mutable',  words: ['Changeability', 'Duality', 'Expansion'] },
  Cancer:      { mode: 'Cardinal', words: ['Receptivity', 'Sensitivity', 'Home'] },
  Leo:         { mode: 'Fixed',    words: ['Self-expression', 'Pleasure', 'Authority'] },
  Virgo:       { mode: 'Mutable',  words: ['Mental detail', 'Service', 'Judgment'] },
  Libra:       { mode: 'Cardinal', words: ['Comparison', 'Appreciation', 'Evaluation'] },
  Scorpio:     { mode: 'Fixed',    words: ['Transcendence', 'Sex', 'Death', 'Regeneration'] },
  Sagittarius: { mode: 'Mutable',  words: ['Philosophy', 'Religion', 'Idealism'] },
  Capricorn:   { mode: 'Cardinal', words: ['Ambition', 'Government', 'Status'] },
  Aquarius:    { mode: 'Fixed',    words: ['Science', 'Humanitarianism', 'Music'] },
  Pisces:      { mode: 'Mutable',  words: ['Openness', 'Devotion', 'Conflict'] },
};

// Centers: keywords as printed on the Black Book gate pages ("Center: ...") and the centers list (book p.5-ish).
export const CENTERS = {
  Head:          ['Inspiration', 'Initiation', 'Undergoing'],
  Ajna:          ['Knowing', 'Intuition', 'Understanding'],
  Throat:        ['Action', 'Metamorphosis', 'Unfolding'],
  Heart:         ['Ego', 'Zeal', 'Passion'],
  Splenic:       ['Balance', 'Judgment', 'Cleansing'],
  Sacral:        ['Maturation', 'Reproduction', 'Sexuality'],
  'Solar Plexus':['Aspiration', 'Sensitivity', 'Emotion'],
  'Base of the Spine': ['Assertion', 'Energy', 'Evolution'],
  G:             ['Spirituality', 'Gravity', 'Attraction', 'Love'],
};

// Tones, CONFIRMED from the Personality External Color Book (IHDS, 2006) key chart:
// left side tones 1-3 (Security, Uncertainty, Action), right side 4-6 (Meditation, Judgment, Acceptance),
// with their binaries: Splenic (1,2), Ajna (3,4), Solar Plexus (5,6).
export const TONES = ['Security', 'Uncertainty', 'Action', 'Meditation', 'Judgment', 'Acceptance'];
export const TONE_BINARIES = { Splenic: [1, 2], Ajna: [3, 4], 'Solar Plexus': [5, 6] };

// Personality side Color Views, CONFIRMED from the same key chart (Focused Left / Peripheral Right).
// Upper (4-6) and Lower (1-3) are split between Colors 4 and 3.
export const PERSONALITY_COLOR_VIEWS = {
  1: { view: 'Survival',    left: 'Communalist', right: 'Separatist' },
  2: { view: 'Possibility', left: 'Theist',      right: 'Anti-Theist' },
  3: { view: 'Power',       left: 'Leader',      right: 'Follower' },
  4: { view: 'Wanting',     left: 'Master',      right: 'Novice' },
  5: { view: 'Probability', left: 'Conditioner', right: 'Conditioned' },
  6: { view: 'Personal',    left: 'Observer',    right: 'Observed' },
};

// Relations between two values on a six-position scale.
// Resonance: the same value ("they resonate to what is good for them").
// Harmony: values three apart (1-4, 2-5, 3-6). Source: Personality External Color Book,
//   "The Harmony of the 5 is the 2" and Ra's "natural distraction to move from the 6 to the 3";
//   nodal distraction "is always to the harmonic, except for the 4".
// Dissonance: everything else (MY CLOSEST UNDERSTANDING: the source gives one example, not the full rule). Source example: Ra Uru Hu, Rave Cosmology V,
//   "I'm a 1st line being. There is dissonance for me in most 6th line themes."
export function relation6(a, b) {
  if (a === b) return 'resonance';
  if (Math.abs(a - b) === 3) return 'harmony';
  return 'dissonance';
}

// Color and Tone names. SECONDARY: taken from the user's archive doc
// ("Synthia Swarm — Original Architecture & Research Archive"), not yet checked
// against the primary source (Ra Uru Hu, Colors in Human Design). Verify before treating as canonical.
export const COLORS_SECONDARY = ['Fear', 'Hope', 'Desire', 'Need', 'Guilt', 'Innocence'];
export const TONES_SECONDARY = ['Security', 'Uncertainty', 'Action', 'Meditation', 'Judgement', 'Acceptance'];

// ---- VERIFIED from user's source page (PHS/Color course p.39-40, sent Dec 13 2026) ----
// "Below gate is line. Below line is color. Below color is tone. Below tone is base."
export const COLORS = [null,
  { n:1, response:'Fear',      mode:['Communalist','Separatist'], binary:'Splenic' },
  { n:2, response:'Hope',      mode:['Theist','Anti-theist'],     binary:'Splenic' },
  { n:3, response:'Desire',    mode:['Leader','Follower'],        binary:'Ajna' },
  { n:4, response:'Need',      mode:['Master','Novice'],          binary:'Ajna' },
  { n:5, response:'Guilt',     mode:['Conditioner','Conditioned'],binary:'Solar Plexus' },
  { n:6, response:'Innocence', mode:['Observer','Observed'],      binary:'Solar Plexus' },
];
export const TONE_LAYER = 'Sound';
export const TONES_FULL = [null,
  { n:1, theme:'Security',    department:'Smell',        binary:'Splenic' },
  { n:2, theme:'Uncertainty', department:'Taste',        binary:'Splenic' },
  { n:3, theme:'Action',      department:'Outer Vision', binary:'Ajna' },
  { n:4, theme:'Meditation',  department:'Inner Vision', binary:'Ajna' },
  { n:5, theme:'Judgement',   department:'Feeling',      binary:'Solar Plexus' },
  { n:6, theme:'Acceptance',  department:'Touch',        binary:'Solar Plexus' },
];
export const BASES = [null,
  { n:1, dimension:'Movement',  field:'Individuality', polarity:'Yang/Yang', nature:'Reactive',    question:'Where?', sense:'Seeing',   function:'Location',        role:'I Define',   note:'Uniqueness: to measure, to name' },
  { n:2, dimension:'Evolution', field:'Mind',          polarity:'Yang/Yin',  nature:'Integrative', question:'What?',  sense:'Taste',    function:'Identification',  role:'I Remember', note:'transgenerational consciousness' },
  { n:3, dimension:'Being',     field:'Body',          polarity:'Yin/Yin',   nature:'Objective',   question:'When?',  sense:'Touching', function:'Collaboration',   role:'I Am',       note:'Genetics: Matter is Being' },
  { n:4, dimension:'Design',    field:'Ego',           polarity:'Yin/Yang',  nature:'Progressive', question:'Why?',   sense:'Smell',    function:'Manifestation',   role:'I Design',   note:'information feed' },
  { n:5, dimension:'Space',     field:'Personality',   polarity:'Space/Illusion', nature:'Subjective', question:'Who?', sense:'Hearing', function:'Mutation', role:'I Think',  note:'Presence; Communication' },
];
