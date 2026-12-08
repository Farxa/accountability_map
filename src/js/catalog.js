/*
 * The fixed vocabulary of the page: the ten categories, the level names, the colour categories ("postures") and the labels of flags.
 * Colours come from the stylesheet's tokens (theme.js). The words here are the page's own; the dataset holds the numbers.
 */
'use strict';

/*
 * A category records either what a state has done about Israel's conduct (DONE) or what it supplies to Israel (SUPPLIED).
 * The two letters are also the prefixes of dataset.trackerLinks keys ("p:Military") and the classes of the rail's category tabs.
 */
const DONE = 'p';
const SUPPLIED = 'c';

/** The four complicity categories as the dataset names them (dataset.states[].complicity). */
const COMPLICITY_CATEGORIES = ['Military', 'Economic', 'Political cover', 'Weapons-law'];

/** The ten categories, in the order of their `data-index` index. `tabIndent` staggers the tabs in the rail (px). */
const CATEGORIES = [
  {kind: DONE, category: 'Military', label: 'Military', tabIndent: 0,
    desc: 'Arms embargoes and export halts, licence suspensions, ending contracts with Israeli arms firms, refusing arms shipments at ports.'},
  {kind: DONE, category: 'Economic', label: 'Economic', tabIndent: 34,
    desc: 'Trade halts, settlement-goods bans, divestment, boycotts, cancelled energy deals, public procurement bans.'},
  {kind: DONE, category: 'Diplomatic', label: 'Diplomatic', tabIndent: 12,
    desc: 'Summoning, recalling or expelling ambassadors, downgrading or cutting ties, visa bans.'},
  {kind: DONE, category: 'Political', label: 'Political', tabIndent: 28,
    desc: 'Sanctions on ministers, settlers and settler groups, official designations.'},
  {kind: DONE, category: 'Accountability', label: 'Accountability', tabIndent: 16,
    desc: 'ICJ and ICC action, settler sanctions, universal jurisdiction.'},
  {kind: SUPPLIED, category: 'Military', label: 'Arms supply', tabIndent: 22,
    desc: 'Arms exports and licences, purchases from Israeli arms firms, co-production, training, transit, intelligence and cyber.'},
  {kind: SUPPLIED, category: 'Economic', label: 'Economic ties', tabIndent: 4,
    desc: 'Energy deals, financial roles, free-trade agreements and trade of $1B or more.'},
  {kind: SUPPLIED, category: 'Political cover', label: 'Political cover', tabIndent: 28,
    desc: 'UN votes against, vetoes, blocking sanctions, ICC non-cooperation, lobbying, visits, obstruction of aid.'},
  {kind: SUPPLIED, category: 'Weapons-law', label: 'Nuclear weapons', tabIndent: 10,
    desc: 'Supplying or financing nuclear-capable platforms, and voting against resolutions on Israel’s nuclear status. '
      + 'Weapons banned or restricted by treaty count here too; no state is recorded for them.'},
  {kind: DONE, category: 'Subnational', label: 'Subnational', tabIndent: 6, note: 'not counted',
    desc: 'City, regional and council-level measures. They do not colour a country.'},
];

/** The two groups of tabs in the rail: which categories (by index) and which three level colours head each. */
const CATEGORY_GROUPS = [
  {title: 'WHAT THEY HAVE DONE', indexes: [0, 1, 2, 3, 4, 9], swatches: [token('c-t1'), token('c-t2'), token('c-t3')]},
  {title: 'WHAT THEY SUPPLY', indexes: [5, 6, 7, 8], swatches: [token('k-t1'), token('k-t2'), token('k-t3')]},
];

/** What each level 0 to 3 is called, for action and for complicity. */
const ACTION_LEVEL_NAMES = ['Nothing found', 'Rhetorical', 'Concrete but limited', 'Structural action'];
const SUPPLY_LEVEL_NAMES = ['None found', 'Minor', 'Significant', 'Major'];

/** The map colour of each level 0 to 3: action runs cold to hot, complicity runs light to deep brown. */
const ACTION_LEVEL_COLOURS = [token('c-none'), token('c-t1'), token('c-t2'), token('c-t3')];
const SUPPLY_LEVEL_COLOURS = [token('c-none'), token('k-t1'), token('k-t2'), token('k-t3')];

const levelNames = category => (category.kind === DONE ? ACTION_LEVEL_NAMES : SUPPLY_LEVEL_NAMES);
const levelColours = category => (category.kind === DONE ? ACTION_LEVEL_COLOURS : SUPPLY_LEVEL_COLOURS);

/** Short hints under each complicity level in the key. Index = level. */
const SUPPLY_LEVEL_HINTS = [
  '',
  'Visits, caucuses, talks, FTAs, trade of $1B or more, small deliveries, UN votes against',
  'Licences, purchases, F-35 supply chain, training, transit, finance, lobbying',
  'Dominant arms supplier, $500M+ purchases, energy deals, vetoes, blocking sanctions, ICC withdrawal',
];

/** Headings of the four complicity blocks on a country's page. */
const COMPLICITY_HEADINGS = {
  'Military': 'ARMS AND SECURITY SUPPLY',
  'Economic': 'ECONOMIC AND FINANCIAL TIES',
  'Political cover': 'POLITICAL AND DIPLOMATIC COVER',
  'Weapons-law': 'NUCLEAR AND BANNED WEAPONS',
};

/**
 * The colour categories of the overall view, strongest claim first. `key` is the dataset's `posture`.
 * `background` is set where a plain colour is not enough (the stripes of "acts, but also supplies").
 */
const POSTURES = [
  {key: 'complicit', label: 'Complicit', colour: token('k-post'),
    desc: 'Supplies or shields Israel more than it acts (significant or major)'},
  {key: 'mixed', label: 'Acts, but also supplies', colour: token('c-t2'),
    background: `repeating-linear-gradient(45deg,${token('c-t2')} 0 4px,${token('k-post')} 4px 7px)`,
    desc: 'Takes real action and also supplies Israel: both significant or higher'},
  {key: 't3', label: 'Structural action', colour: token('c-t3'),
    desc: 'Embargo, trade halt, cut ties or a court case; nothing significant supplied'},
  {key: 't2', label: 'Concrete but limited', colour: token('c-t2'),
    desc: 'Licence suspensions, individual sanctions, divestment or an ICC referral; nothing significant supplied'},
  {key: 't1', label: 'Rhetorical', colour: token('c-t1'), desc: 'Statements, condemnations and joint calls'},
  {key: 'words', label: 'Votes only', colour: token('c-words'), desc: 'No measure found; mostly supportive UN votes'},
  {key: 'none', label: 'Nothing found', colour: token('c-none'), desc: 'No measure found; few supportive UN votes'},
];
/** What a swatch of a posture is painted with. */
const swatchOf = posture => posture.background || posture.colour;

/** The postures that describe action alone (the "Action" view). */
const ACTION_BANDS = POSTURES.filter(p => ['t3', 't2', 't1', 'words', 'none'].includes(p.key));

const POSTURE_LINES = {
  complicit: 'supplies or shields Israel more than it acts',
  mixed: 'takes real action and also supplies Israel',
  t3: 'nothing significant supplied',
  t2: 'nothing significant supplied',
  t1: 'statements and condemnations only',
  words: 'no measure found, mostly supportive UN votes',
  none: 'no measure found, few supportive UN votes',
};

const EVIDENCE_LABELS = {conf: 'confirmed', rep: 'reported', claim: 'claimed'};
const FLAG_LABELS = {
  claim_gap: 'says one thing, does another',
  verify: 'source to verify',
  indirect: 'indirect',
  pointer: 'points to another document',
  company: 'company, not government',
};

/** The five views of the map, as the tabs above it. */
const LAYERS = ['posture', 'action', 'complicity', 'recognition', 'gap'];

const RECOGNISES_COLOUR = token('r-yes');
const DOES_NOT_RECOGNISE_COLOUR = token('r-no');
const RECOGNISES_BUT_LITTLE_COLOUR = token('r-gap');
const NOT_SCORED_COLOUR = token('c-off');
