/*
 * The two full-page views: the table of all countries ("Countries") and the explanation ("How it works").
 */
'use strict';

/* ---------------- the table of all countries ---------------- */

const TABLE_COLUMNS = [
  {key: 'name', title: 'COUNTRY'},
  {key: 'posture', title: 'OVERALL', hint: 'What the colour on the map shows: action and complicity together'},
  {key: 'action', title: 'ACTION', hint: 'The strongest level of action the country has taken'},
  {key: 'complicity', title: 'COMPLICITY', hint: 'The strongest level of support it gives Israel'},
  {key: 'net', title: 'NET SCORE', hint: 'Action minus complicity, from −100 to +100'},
  {key: 'trade', title: 'TRADE 2024', hint: 'Trade with Israel in 2024, both directions together'},
  {key: 'against', title: 'UN VOTES AGAINST',
    hint: 'Share of its recorded votes on the tracked UN General Assembly resolutions that were votes against'},
  {key: 'recognised', title: 'RECOGNISED', hint: 'The year it recognised the State of Palestine'},
  {key: 'flag', title: 'NEEDS VALIDATING',
    hint: 'Its strongest entry is a pledge not yet carried out, a claim that practice contradicts, or a source still to verify. '
      + 'Shown as a dashed outline on the map.'},
];

const POSTURE_ORDER = {complicit: 0, mixed: 1, t3: 2, t2: 3, t1: 4, words: 5, none: 6};
/** What each column sorts by. */
const SORT_KEYS = {
  name: s => s.name.toLowerCase(),
  posture: s => -POSTURE_ORDER[s.posture],
  action: s => s.actionTier + s.actionBreadth / 2,
  complicity: s => s.complicityTier + s.complicityBreadth / 2,
  net: s => s.net,
  trade: totalTrade,
  against: s => (s.againstShare === null ? -1 : s.againstShare),
  recognised: s => (s.recognised ? +s.recognised || 0 : -1),
  flag: s => (s.actionNeedsValidating || s.complicityNeedsValidating ? 1 : 0),
};
const tableSort = {key: 'name', direction: 1};   // direction: 1 ascending, -1 descending

function renderIndex() {
  const heading = column => {
    const sorted = tableSort.key === column.key;
    const arrow = sorted ? (tableSort.direction < 0 ? ' ↓' : ' ↑') : '';
    return `<th class="mono${sorted ? ' sorted' : ''}" data-sort-key="${column.key}" title="${esc(column.hint || '')}">${column.title}${arrow}</th>`;
  };
  $('#index-view').innerHTML = [
    '<h2>All countries</h2>',
    '<p class="lead">Every country: the overall picture on the map, the strongest action it has taken, and the strongest support it gives Israel. '
      + 'The net score is action minus complicity, from −100 to +100. Click a column to sort, a row to open the country. '
      + 'Hover a column name to see what it means.</p>',
    '<div class="index-filter-bar"><input id="index-filter" aria-label="Filter the table by country name" placeholder="FILTER COUNTRIES…" autocomplete="off">'
      + '<span class="mono muted" id="index-count"></span></div>',
    `<table><thead><tr>${TABLE_COLUMNS.map(heading).join('')}</tr></thead><tbody id="index-rows"></tbody></table>`,
  ].join('');
  fillIndex();
}

/** The table rows: filtered by the text in the filter box, sorted by the chosen column. */
function fillIndex() {
  const filter = ($('#index-filter') ? $('#index-filter').value : '').trim().toLowerCase();
  const sortKey = SORT_KEYS[tableSort.key];
  const compare = (a, b) => {
    const x = sortKey(a);
    const y = sortKey(b);
    return (x < y ? -1 : x > y ? 1 : 0) * tableSort.direction || a.name.localeCompare(b.name);
  };
  const rows = states.filter(s => !filter || s.name.toLowerCase().includes(filter)).sort(compare);
  $('#index-count').textContent = `${rows.length} of ${states.length} countries`;
  $('#index-rows').innerHTML = rows.map(state => {
    const posture = postureOf(state);
    return `<tr class="state-row" data-state="${esc(state.name)}"><td>${esc(state.name)}</td>` +
      `<td><i class="swatch swatch--small" style="background:${swatchOf(posture)}"></i>${posture.label}</td>` +
      `<td>${state.actionTier ? ACTION_LEVEL_NAMES[state.actionTier] : '–'}</td>` +
      `<td class="text-complicity">${state.complicityTier ? SUPPLY_LEVEL_NAMES[state.complicityTier] : '–'}</td>` +
      `<td class="monospace-cell">${formatNet(state.net)}</td><td class="monospace-cell">${formatTrade(state)}</td><td class="monospace-cell">${formatShare(state.againstShare)}</td>` +
      `<td class="monospace-cell">${state.recognised || '–'}</td>` +
      `<td class="text-marked">${state.actionNeedsValidating || state.complicityNeedsValidating ? 'Yes' : ''}</td></tr>`;
  }).join('');
}

/** Click on a column heading: sort by it, or reverse the sort if it is already the sort column. */
function sortIndexBy(key) {
  tableSort.direction = tableSort.key === key ? -tableSort.direction : (key === 'name' ? 1 : -1);
  tableSort.key = key;
  renderIndex();
}

/* ---------------- "How it works" ---------------- */

/** Phones: each section of "How it works" becomes a block you open, the first one already open. */
function foldSections(root) {
  let current = null;
  Array.from(root.children).forEach(el => {
    if (el.tagName === 'H3') {
      current = document.createElement('details');
      current.className = 'method-section';
      current.open = !root.querySelector('.method-section');
      const summary = document.createElement('summary');
      summary.textContent = el.textContent;
      current.appendChild(summary);
      root.replaceChild(current, el);
    } else if (current) {
      current.appendChild(el);
    }
  });
}

const paragraph = text => `<p>${text}</p>`;
const heading = text => `<h3>${text}</h3>`;
const dot = colour => `<i class="swatch" style="background:${colour}"></i>`;
/** A cell of a method table in monospace. */
const monoCell = text => ({mono: text});

/** A table of the "How it works" page. A cell is HTML, or monoCell(text); a cell that starts with a swatch does not wrap. */
function methodTable(head, rows) {
  const cell = x => {
    if (typeof x === 'object') return `<td class="monospace-cell">${x.mono}</td>`;
    return `<td${/^<i class="swatch"/.test(x) ? ' class="no-wrap"' : ''}>${x}</td>`;
  };
  return '<table class="method-table"><thead><tr>' + head.map(h => `<th class="mono">${h}</th>`).join('') + '</tr></thead><tbody>' +
    rows.map(row => `<tr>${row.map(cell).join('')}</tr>`).join('') + '</tbody></table>';
}

/** The scores the page uses where they differ from the tracker's, with the reason. */
function adjustedScores() {
  const adjustments = [];
  states.forEach(state => state.actions.forEach(action => {
    if (action.category !== 'Subnational' && action.reason && action.tier !== action.v1Tier) {
      adjustments.push({state: state.name, category: action.category, v1: action.v1Tier, now: action.tier, reason: action.reason, url: action.reasonUrl});
    }
  }));
  return adjustments;
}

const COLOUR_RULES = {
  complicit: 'Complicity is level 2 or higher and stronger than action.',
  mixed: 'Action and complicity are both level 2 or higher, and action is at least as strong. Drawn as stripes.',
  t3: 'Its strongest action is structural, and nothing significant is supplied.',
  t2: 'Its strongest action is concrete but limited, and nothing significant is supplied.',
  t1: 'Its strongest action is rhetorical, and nothing significant is supplied.',
  words: 'No measure and nothing significant supplied, and it voted in favour or abstained on at least half of the 35 tracked UN General Assembly resolutions.',
  none: 'No measure, nothing significant supplied, and fewer supportive votes.',
};

function methodActionSection() {
  return [
    heading('Action: what a country has done'),
    paragraph('A country’s action level is set by the strongest measure it has in force. The levels are the codebook’s tiers.'),
    methodTable(['LEVEL', 'NAME', 'WHAT IT MEANS'], [
      ['3', dot(token('c-t3')) + 'Structural action', 'Embargo, trade halt, cut ties, or a court case (for example at the ICJ).'],
      ['2', dot(token('c-t2')) + 'Concrete but limited', 'Licence suspensions, individual sanctions, divestment, an ICC referral.'],
      ['1', dot(token('c-t1')) + 'Rhetorical', 'Statements, condemnations, joint calls.'],
    ]),
    paragraph('Action is tracked in five categories: military, economic, diplomatic, political and accountability. '
      + 'How many categories a country acts in, and how strongly, only deepens the colour inside a level.'),
    paragraph('A pledge that has not been carried out, or a claim that practice contradicts, steps down one level. '
      + 'Two measures that were lifted are corrected from public sources: US settler sanctions (lifted Jan 2025) and Germany’s partial arms halt '
      + '(lifted Nov 2025). A country’s own pending ICJ case for genocide or complicity in genocide (South Africa, Nicaragua) counts as '
      + 'structural action while it is pending. Subnational measures (cities, regions) are shown but do not colour a country, for now. '
      + 'The table at the bottom of this page lists every adjustment.'),
  ].join('');
}

function methodComplicitySection() {
  return [
    heading('Complicity: what a country supplies to Israel'),
    paragraph('Four categories, each scored 0 to 3: arms and security supply, economic and financial ties, political and diplomatic cover, '
      + 'and nuclear and banned weapons. A country’s level is its strongest counted entry: 1 minor, 2 significant, 3 major '
      + '(the codebook’s soft, material and structural). Every entry is categorised and shows whether it counts and why. '
      + 'How widely a country supplies across the four only deepens the colour inside a level.'),
    methodTable(['LEVEL', 'NAME', 'EXAMPLES'], [
      ['3', dot(token('k-t3')) + 'Major',
        'Dominant arms supplier (20%+ of Israel’s arms imports); purchases from Israeli arms firms of $500M+; energy supply deals; '
        + 'vetoes, blocking sanctions, ICC withdrawal.'],
      ['2', dot(token('k-t2')) + 'Significant',
        'Purchases from Israeli arms firms of $50M+; deliveries since Oct 2023 of EUR 20M+; F-35 supply chain; '
        + 'arms licences, training, transit, finance, lobbying.'],
      ['1', dot(token('k-t1')) + 'Minor',
        'Free-trade agreement; trade of $1B+ in a year; UN votes against on 10%+ of recorded votes; visits, caucuses, talks, small deliveries.'],
    ]),
    paragraph('Trade volume alone never goes above minor. '
      + 'A UN vote is a statement, so votes alone never go above minor, whatever the size of the country.'),
    heading('What counts'),
    paragraph('Only entries that are confirmed or reported, and current, count. History (licences before Oct 2023), halted items, rumours and '
      + 'bare assertions are shown and categorised but not counted. Talks count at level 1. A case brought against a country, by other states '
      + 'or organisations, is not a measure by it: it sits in its complicity record as an allegation and is not counted unless a court finds against it.'),
  ].join('');
}

function methodColourSection() {
  const flagged = states.filter(s => s.actionNeedsValidating || s.complicityNeedsValidating).length;
  return [
    heading('The colour on the map'),
    methodTable(['COLOUR', 'WHEN'], POSTURES.map(posture => [dot(swatchOf(posture)) + posture.label, COLOUR_RULES[posture.key]])),
    paragraph('The net score is action minus complicity, from −100 to +100.'),
    heading('Needs validating'),
    paragraph('A country gets a dashed outline when its strongest entry carries an open flag: a pledge not yet carried out, a claim that practice '
      + `contradicts, or a source still to verify. The country page says which. ${flagged} countries have one.`),
  ].join('');
}

function methodCoverageSection() {
  const territories = appData.outlines.filter(o => o.partOf).length;
  const readableNames = {'W. Sahara': 'Western Sahara', 'N. Cyprus': 'Northern Cyprus'};
  const awaitingCoding = appData.outlines.filter(o => o.note && /own coding/.test(o.note)).map(o => readableNames[o.name] || o.name);
  return [
    heading('What the map covers'),
    paragraph(`193 states are scored: the team’s index. ${territories} dependent territories take the colour of the state they belong to: `
      + 'Greenland and the Faroe Islands are Denmark, New Caledonia and French Polynesia are France, Hong Kong is China, and so on '
      + '. '
      + `${awaitingCoding.slice(0, -1).join(', ')} and ${awaitingCoding[awaitingCoding.length - 1]} are disputed or only partly recognised. `
      + 'They are drawn but not scored. Israel is the subject of the index and is not scored; '
      + 'the map names it Occupied Palestine (Israel). The West Bank and the Gaza Strip are named West Bank - Occupied Palestine and '
      + 'Gaza Strip - Occupied Palestine, and are not scored either.'),
    paragraph('The EU and other blocs are not in the data. States too small to see appear as tiles. Borders are Natural Earth 1:50m, not edited.'),
  ].join('');
}

function methodSourcesSection() {
  return [
    heading('Where the data comes from'),
    paragraph('The map is built from two of the team’s own files:'),
    '<ul class="notes-list">'
      + '<li><b>The Accountability Index (v1):</b> the action scores, and the text behind each one.</li>'
      + '<li><b>The Recognition, Accountability, and Complicity tracker:</b> recognition of Palestine, UN General Assembly votes, '
      + 'trade figures for 2024 and the notes behind the complicity entries.</li></ul>',
    paragraph('A few entries and two corrections are not from these files. They come from public sources (for example SIPRI, UN Comtrade and '
      + 'news reports) and are linked where they appear. The Israel card has its own sources.'),
  ].join('');
}

function methodAdjustmentsSection() {
  const adjustments = adjustedScores();
  return [
    heading(`Scores changed from the tracker · ${adjustments.length}`),
    paragraph('Where the score used here differs from the tracker’s, and why.'),
    methodTable(['COUNTRY', 'CATEGORY', 'TRACKER → HERE', 'REASON'], adjustments.map(a =>
      [esc(a.state), esc(a.category), monoCell(`${a.v1} → ${a.now}`), esc(plain(a.reason)) + (a.url ? ' ' + sourceLink(a.url, 'Source') : '')])),
  ].join('');
}

function renderMethod() {
  $('#method-view').innerHTML = [
    '<div class="method-page"><h2>How it works</h2>',
    '<p class="lead">Every country gets two scores. <b>Action</b> is what it has done about Israel’s conduct. <b>Complicity</b> is what it supplies '
      + 'to Israel or shields it from. The colour on the map shows both.</p>',
    methodActionSection(),
    methodComplicitySection(),
    methodColourSection(),
    methodCoverageSection(),
    methodSourcesSection(),
    methodAdjustmentsSection(),
    '</div>',
  ].join('');
  if (PHONE.matches) foldSections($('#method-view .method-page'));
}
