/*
 * The page's state and the rules that turn the dataset and that state into colours, marks and key entries.
 * loadDataset() is called once, by startApp(). The dataset (`appData`) has this shape. Levels are whole numbers 0 to 3; shares and breadths run from 0 to 1.
 *
 *   mapSize {width, height} | graticulePath, spherePath (SVG paths) | outlines | states | subject | sources | trackerLinks
 *
 *   outlines[]  name, path, width, height, labelX, labelY (where the label hangs), and one of:
 *               state (the scored state it is) | partOf (a territory: takes that state's colour) | isSubject (the subject of the index: not scored)
 *               | label (a fixed hover label) | note (why it is not scored)
 *   states[]    name, recognised (year or ""), groups, isTile (also shown as a tile), posture (the colour category), net (-100 to 100),
 *               actionTier, actionBreadth, actionNeedsValidating, votesOnly, supportShare, againstShare,
 *               complicityTier, complicityBreadth, complicityNeedsValidating, trade {israelImports, israelExports} (USD, 2024),
 *               actions[]      category, v1Tier (the team's score), tier (what counts; null for Subnational), reason, reasonKind
 *                              (rule | flag | source), reasonUrl, flag, text (verbatim tracker text)
 *               complicity     {Military, Economic, "Political cover", "Weapons-law"}, each {tier, entries[]}:
 *                              type, typeLabel, tier, stage, counts ("yes" enters the score), evidence (conf | rep | claim), flag, text, url, why
 *   subject     the Israel card: [{heading, items: [{text (HTML), links: [{url, text}]}]}]
 *   sources     public sources listed on "How it works": [{label, url}]
 *   trackerLinks  links the team attached in the tracker, by category: {"p:Military": [[state, url], ...], "c:Economic": [...]}
 */
'use strict';

let appData;   // the whole dataset
let states;    // appData.states: the 193 scored states
let byName;    // Map: state name -> state

function loadDataset(data) {
  appData = data;
  states = data.states;
  byName = new Map(states.map(state => [state.name, state]));
}

/** Everything the reader can change. */
const ui = {
  layer: 'posture',        // which view of the map (LAYERS)
  category: null,          // index into CATEGORIES when one is picked, else null
  selected: null,          // name of the selected state
  subjectOpen: false,      // the Israel card is open
  hovered: null,           // the outline under the pointer
  highlight: null,         // id of the key entry that is clicked to highlight
  markFlagged: false,      // only states that need validating are lit
  view: 'map',             // map | index | method
  phoneTab: 'map',         // phones: which page of the map view is open (map | explore | detail)
};
let highlightTest = null;   // the test of the highlighted key entry, set by applyStyles()

/* ---------------- reading a state ---------------- */

const postureOf = state => POSTURES.find(p => p.key === state.posture);
/** Which band of the "Action" view a state falls in. */
const actionBandKey = state => (state.actionTier > 0 ? 't' + state.actionTier : (state.votesOnly ? 'words' : 'none'));
const actionOf = (state, category) => state.actions.find(a => a.category === category);

/** The level of an action category that counts: the adjusted one, or the team's v1 score where none was set. */
function actionLevel(state, category) {
  const action = actionOf(state, category);
  return action.tier !== null ? action.tier : action.v1Tier;
}

/** A state's level, 0 to 3, in one of the ten categories. */
const levelIn = (state, category) =>
  (category.kind === DONE ? actionLevel(state, category.category) : state.complicity[category.category].tier);

/* The three kinds of mismatch between words and deeds in the "Words vs deeds" view. */
const recognisesButSupplies = state => !!state.recognised && state.complicityTier >= 2;
const recognisesButLittle = state => !!state.recognised && state.actionTier <= 1 && state.complicityTier < 2;
const actsButDoesNotRecognise = state => !state.recognised && state.actionTier >= 2;

/* ---------------- colours ---------------- */

/** Action colour: cold to hot by level; breadth (how many categories) moves it within the level. */
function actionFill(state) {
  const {actionTier: tier, actionBreadth: breadth} = state;
  if (tier === 3) return mixColours(token('c-t3lo'), token('c-t3hi'), breadth);
  if (tier === 2) return mixColours(token('c-t2lo'), token('c-t2hi'), breadth / 0.6);
  if (tier === 1) return mixColours(token('c-t1lo'), token('c-t1hi'), breadth / 0.4);
  if (state.votesOnly) return mixColours(token('c-wordslo'), token('c-wordshi'), ((state.supportShare || 0.5) - 0.5) / 0.5);
  return token('c-none');
}

/** Complicity colour: light to deep brown by level, moved by breadth. */
function supplyFill(state) {
  const {complicityTier: tier, complicityBreadth: breadth} = state;
  if (tier === 3) return mixColours(token('k-t3lo'), token('k-t3hi'), breadth);
  if (tier === 2) return mixColours(token('k-t2lo'), token('k-t2hi'), breadth / 0.5);
  if (tier === 1) return mixColours(token('k-t1lo'), token('k-t1hi'), breadth / 0.35);
  return token('c-none');
}

/** The colour of a state on the map in the current view. `null` (an outline that is not scored) is grey. */
function fillFor(state) {
  if (!state) return NOT_SCORED_COLOUR;
  if (ui.category !== null) {
    const category = CATEGORIES[ui.category];
    return levelColours(category)[levelIn(state, category)];
  }
  switch (ui.layer) {
    case 'recognition':
      return state.recognised ? RECOGNISES_COLOUR : DOES_NOT_RECOGNISE_COLOUR;
    case 'gap':
      if (recognisesButSupplies(state)) return supplyFill(state);
      if (recognisesButLittle(state)) return RECOGNISES_BUT_LITTLE_COLOUR;
      return actsButDoesNotRecognise(state) ? actionFill(state) : token('c-none');
    case 'complicity':
      return supplyFill(state);
    case 'action':
      return actionFill(state);
    default:
      return state.posture === 'complicit' ? supplyFill(state) : actionFill(state);
  }
}

/* ---------------- marks and dimming ---------------- */

/** Does a state get the dashed outline ("needs validating") in the current view? */
function isMarked(state) {
  if (ui.category !== null) return false;
  switch (ui.layer) {
    case 'posture':
      if (state.posture === 'complicit') return state.complicityNeedsValidating;
      if (state.posture === 'mixed') return state.actionNeedsValidating || state.complicityNeedsValidating;
      return state.actionTier > 0 && state.actionNeedsValidating;
    case 'complicity':
      return state.complicityNeedsValidating;
    case 'action':
    case 'gap':
      return state.actionNeedsValidating;
    default:
      return false;
  }
}

/** The dashed outline is drawn in every view except a single category and recognition. */
const marksVisible = () => ui.category === null && ui.layer !== 'recognition';

/** Is a state faded out, because something else is highlighted or only marked states are lit? */
const isDimmed = state => !!state && ((highlightTest && !highlightTest(state)) || (ui.markFlagged && marksVisible() && !isMarked(state)));

/* ---------------- the key ---------------- */

/**
 * The entries of the key for the current view. Each has an `id`, a `label`, a `colour` (and a `background` for stripes), a
 * `test` that says which states it covers, and sometimes a `desc`. Clicking an entry highlights the states that pass its test.
 */
function legendItems() {
  if (ui.category !== null) {
    const category = CATEGORIES[ui.category];
    const names = levelNames(category);
    const colours = levelColours(category);
    return [3, 2, 1, 0].map(level => ({id: 'e' + level, label: names[level], colour: colours[level],
      test: state => levelIn(state, category) === level}));
  }
  switch (ui.layer) {
    case 'recognition':
      return [
        {id: 'rec', label: 'Recognises Palestine', colour: RECOGNISES_COLOUR, test: s => !!s.recognised},
        {id: 'norec', label: 'Does not recognise', colour: DOES_NOT_RECOGNISE_COLOUR, test: s => !s.recognised},
      ];
    case 'gap':
      return [
        {id: 'A', label: 'Recognises, but supplies', colour: token('k-post'), test: recognisesButSupplies,
          desc: 'Supplies or shields Israel at a significant level or higher'},
        {id: 'B', label: 'Recognises, but little else', colour: RECOGNISES_BUT_LITTLE_COLOUR, test: recognisesButLittle,
          desc: 'Rhetorical at most, nothing significant supplied'},
        {id: 'C', label: 'Does not recognise, but acts', colour: token('c-t2'), test: actsButDoesNotRecognise,
          desc: 'Concrete or structural action'},
        {id: 'rest', label: 'No mismatch', colour: token('c-none'),
          test: s => !recognisesButSupplies(s) && !recognisesButLittle(s) && !actsButDoesNotRecognise(s)},
      ];
    case 'complicity':
      return [3, 2, 1, 0].map(level => ({id: 'c' + level, label: SUPPLY_LEVEL_NAMES[level], colour: SUPPLY_LEVEL_COLOURS[level],
        test: s => s.complicityTier === level, desc: SUPPLY_LEVEL_HINTS[level]}));
    case 'action':
      return ACTION_BANDS.map(band => ({id: band.key, label: band.label, desc: band.desc, colour: band.colour,
        test: s => actionBandKey(s) === band.key}));
    default:
      return POSTURES.map(posture => ({id: posture.key, label: posture.label, desc: posture.desc, colour: posture.colour,
        background: posture.background, test: s => s.posture === posture.key}));
  }
}
