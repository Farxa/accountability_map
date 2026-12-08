/*
 * The right panel: what is shown depends on the selection. In order of precedence it is the Israel card, a country's page,
 * a category's page, or the overview. On a phone the panel is the "Details" screen.
 */
'use strict';

function renderPanel() {
  const panel = $('#detail-panel');
  if (ui.subjectOpen) panel.innerHTML = subjectHTML();
  else if (ui.selected) panel.innerHTML = stateHTML(byName.get(ui.selected));
  else if (ui.category !== null) panel.innerHTML = categoryHTML(ui.category);
  else panel.innerHTML = overviewHTML();
  panel.scrollTop = 0;
}

/** Three pips filled up to `level`, in the colours of the level. */
const pipsHTML = (level, colours) => [1, 2, 3].map(t => `<i class="pip" style="${level >= t ? 'background:' + colours[t] : ''}"></i>`).join('');

/* ---------------- overview ---------------- */

/** One paragraph explaining the colours of the current view. */
function layerNote() {
  if (ui.category !== null) {
    const category = CATEGORIES[ui.category];
    const levels = levelNames(category).slice(1).reverse().join(', ').toLowerCase();
    return `<p><b>${esc(category.label)}.</b> Colour shows the level found in this category only (${levels}).</p>`;
  }
  switch (ui.layer) {
    case 'action':
      return '<p><b>Action.</b> The strongest measure a country has in force, ignoring complicity. Colour runs cold to hot: '
        + 'pale blue is votes only, blue is rhetorical, amber is concrete but limited, red is structural action.</p>';
    case 'complicity':
      return '<p><b>Complicity.</b> The strongest support a country gives Israel: arms, economic ties, political cover, nuclear and banned weapons. '
        + 'Minor is light (visits, talks, trade, UN votes against), significant is real, practical support (licences, purchases, training, finance), '
        + 'major is core (dominant arms supplier, vetoes, energy deals). Lighter brown is minor, deeper brown is major. '
        + 'Each entry is categorised and sourced on the country page.</p>';
    case 'recognition':
      return '<p><b>Recognition.</b> Green if a country recognises Palestine, red if not, as in the current workbook. '
        + 'It records a statement, not an action or a supply.</p>';
    case 'gap':
      return '<p><b>Words vs deeds.</b> Where recognition misleads. <b class="text-complicity">Brown</b>: recognises Palestine but supplies Israel '
        + 'at a significant level or higher. <b class="text-recognises">Green</b>: recognises, but little else. '
        + '<b class="text-marked">Amber or red</b>: does not recognise but acts.</p>';
    default:
      return '<p>Each country is coloured by <b>what it does and what it supplies</b>. <b class="text-complicity">Brown</b> means it supplies or shields '
        + 'Israel more than it acts. <b>Stripes</b> mean it acts but also supplies. Otherwise the colour is the strongest action, from cold to hot: '
        + 'pale blue for votes only, blue for rhetorical, amber for concrete but limited, red for structural action.</p>';
  }
}

function overviewHTML() {
  const recognising = states.filter(s => s.recognised);
  const acted = recognising.filter(s => s.actionTier >= 2).length;
  const supplying = recognising.filter(s => s.complicityTier >= 2).length;
  const supplyingAll = states.filter(s => s.complicityTier >= 2).length;
  const supplyingMajor = states.filter(s => s.complicityTier === 3).length;
  const figure = (value, text, extraClass) => `<div class="figure${extraClass ? ' ' + extraClass : ''}"><b>${value}</b><span class="plain-label">${text}</span></div>`;
  return [
    `<div class="panel-header mono"><span>OVERVIEW</span></div>`,
    '<h1 class="page-title">What countries say vs. what they do</h1><p class="subtitle">Who acts, who supplies, and who does both?</p>',
    '<div class="figures">',
    figure(recognising.length, `of the ${states.length} countries recognise Palestine.`, 'figure--recognition'),
    figure(acted, `of those ${recognising.length} have also taken concrete or structural action.`, 'figure--recognition'),
    figure(supplying, `of those ${recognising.length} also supply or shield Israel in a significant or major way.`),
    figure(supplyingAll, `of all ${states.length} countries supply or shield Israel in a significant or major way, recognising Palestine or not. `
      + `${supplyingMajor} do so at the major level (a leading arms supplier, a UN veto, an energy deal).`),
    '</div>',
    `<hr><div class="panel-body">${layerNote()}`,
    '<p>A <b>dashed outline</b> marks a country that needs validating: its strongest entry is a pledge not yet carried out, a claim that practice '
      + 'contradicts, or a source still to verify. Click Occupied Palestine (Israel) on the map for the treaty and weapons record.</p>',
    '<p>Pick a category on the left, or click any country. Press <b>/</b> to search.</p></div>',
  ].join('');
}

/* ---------------- a category ---------------- */

function categoryHTML(index) {
  const category = CATEGORIES[index];
  const names = levelNames(category);
  const supplied = category.kind === SUPPLIED;
  const atLevel = level => states.filter(s => levelIn(s, category) === level);
  const stateLinks = level => atLevel(level).map(s => `<span class="inline-link" data-state="${esc(s.name)}">${esc(s.name)}</span>`).join(', ');
  return [
    `<div class="panel-header mono"><span>${supplied ? 'WHAT THEY SUPPLY · ' : 'WHAT THEY HAVE DONE · '}${esc(category.label).toUpperCase()}</span>`,
    '<button class="back-button mono" data-action="close">× CLOSE</button></div>',
    `<h1 class="page-title">${esc(category.label)}.</h1><p class="subtitle">${esc(category.desc)}</p>`,
    '<div class="mono muted small-heading">COUNTRIES AT EACH LEVEL</div>',
    '<div class="stats">' + [3, 2, 1].map(level =>
      `<div class="stat${supplied ? ' complicity' : ''}"><b>${atLevel(level).length}</b><span class="mono">${names[level].toUpperCase()}</span></div>`).join('') + '</div>',
    category.category === 'Subnational'
      ? '<p class="fine-print">Not counted toward a country’s colour.</p>' : '',
    category.category === 'Weapons-law'
      ? '<p class="fine-print">Only sourced, dated acts by countries are scored here. Click Occupied Palestine (Israel) on the map for the treaty and weapons record these entries refer to.</p>' : '',
    [3, 2, 1].map(level => atLevel(level).length
      ? `<div class="mono muted small-heading">${names[level].toUpperCase()} · ${atLevel(level).length}</div><p class="state-list">${stateLinks(level)}</p>` : '').join(''),
  ].join('');
}

/* ---------------- a country ---------------- */

function entryHTML(entry) {
  const notCounted = entry.counts !== 'yes';
  const head = [
    `<b>${entry.tier ? 'Level ' + entry.tier : '–'}</b> ${esc(entry.typeLabel)}`,
    esc(entry.stage),
    EVIDENCE_LABELS[entry.evidence] || entry.evidence,
  ];
  if (entry.flag) head.push(FLAG_LABELS[entry.flag] || entry.flag);
  if (notCounted) head.push('not counted');
  return `<div class="entry${notCounted ? ' not-counted' : ''}"><div class="mono entry-head">${head.join(' · ')}</div><div class="entry-text">${esc(entry.text)}</div>` +
    (entry.why ? `<div class="entry-why">${esc(plain(entry.why))}</div>` : '') + (entry.url ? sourceLink(entry.url, 'Source') : '') + '</div>';
}

/** One action category on a country's page: its pips, the change from the tracker's score, the note, the original text. */
function actionBlockHTML(action) {
  const subnational = action.category === 'Subnational';
  const level = subnational ? action.v1Tier : action.tier;
  const changed = !subnational && action.tier !== action.v1Tier;
  const value = changed
    ? `<span class="score-change" title="The tracker’s score, then the score used here">${action.v1Tier} → ${action.tier}</span>`
    : `<span>${level}</span>`;
  return `<div class="category-block${subnational ? ' category-block--subnational' : ''}"><h4><span class="mono">${action.category.toUpperCase()}${subnational ? ' · NOT COUNTED' : ''}</span>` +
    `<span class="pips">${pipsHTML(level, ACTION_LEVEL_COLOURS)}${value}</span></h4>` +
    (action.reason && action.reasonKind !== 'rule' ? `<div class="adjustment-note"><b>Note:</b> ${esc(plain(action.reason))}${action.reasonUrl ? ' ' + sourceLink(action.reasonUrl, 'Source') : ''}</div>` : '') +
    (action.text ? `<details><summary class="mono">ORIGINAL TRACKER TEXT</summary><div class="verbatim">${esc(action.text)}</div></details>` : '') + '</div>';
}

/** One complicity category on a country's page: its pips and its entries. */
function complicityBlockHTML(state, category) {
  const {tier, entries} = state.complicity[category];
  const counted = entries.filter(e => e.counts === 'yes').length;
  const body = entries.length
    ? `<details${tier > 0 ? ' open' : ''}><summary class="mono">${entries.length} ENTRIES · ${counted} COUNTED</summary>${entries.map(entryHTML).join('')}</details>`
    : '<div class="empty-note">No entry identified.</div>';
  return `<div class="category-block"><h4><span class="mono">${COMPLICITY_HEADINGS[category]}</span>` +
    `<span class="pips">${pipsHTML(tier, SUPPLY_LEVEL_COLOURS)}<span>${tier}</span></span></h4>${body}</div>`;
}

function stateHTML(state) {
  const posture = postureOf(state);
  const badges = [
    `<span class="badge mono">${state.recognised ? 'RECOGNISED ' + esc(state.recognised) : 'DOES NOT RECOGNISE'}</span>`,
    state.groups ? `<span class="badge mono">${esc(state.groups)}</span>` : '',
    state.actionNeedsValidating || state.complicityNeedsValidating ? '<span class="badge badge--marked mono">NEEDS VALIDATING · DASHED OUTLINE</span>' : '',
  ].join('');
  return [
    '<div class="panel-header mono"><span>COUNTRY</span><button class="back-button mono" data-action="close">← OVERVIEW</button></div>',
    `<h1 class="page-title">${esc(state.name)}</h1>`,
    `<p class="subtitle"><i class="swatch" style="background:${swatchOf(posture)}"></i><b>${posture.label}</b> <span class="muted">· ${esc(POSTURE_LINES[state.posture])}</span></p>`,
    `<div class="badges">${badges}</div>`,
    '<div class="stats">',
    `<div class="stat"><b>${state.actionTier}<small>/3</small></b><span class="plain-label">action level<i>${ACTION_LEVEL_NAMES[state.actionTier]}</i></span></div>`,
    `<div class="stat complicity"><b>${state.complicityTier}<small>/3</small></b><span class="plain-label">complicity level<i>${SUPPLY_LEVEL_NAMES[state.complicityTier]}</i></span></div>`,
    `<div class="stat"><b>${formatNet(state.net)}</b><span class="plain-label">net score: action minus complicity, −100 to +100</span></div></div>`,
    `<div class="section-heading"><b>Action</b><span class="mono">MEASURES TAKEN · LEVEL ${state.actionTier} OF 3</span></div>`,
    state.actions.map(actionBlockHTML).join(''),
    `<div class="section-heading complicity"><b>Complicity</b><span class="mono">SUPPORT GIVEN · LEVEL ${state.complicityTier} OF 3</span></div>`,
    `<div class="exposure-figures mono"><span>TRADE WITH ISRAEL 2024 <b>${formatTrade(state)}</b></span>` +
      `<span>UN VOTES AGAINST <b>${formatShare(state.againstShare)}</b></span><span>UN VOTES IN FAVOUR <b>${formatShare(state.supportShare)}</b></span></div>`,
    COMPLICITY_CATEGORIES.map(category => complicityBlockHTML(state, category)).join(''),
  ].join('');
}

/* ---------------- the subject of the index ---------------- */

/** The Israel card. Its sections and sources are research text, so they come from the dataset (appData.subject). */
function subjectHTML() {
  const item = entry => `<div class="card-item">${entry.text}${entry.links.length ? '<br>' + entry.links.map(l => sourceLink(l.url, l.text)).join('') : ''}</div>`;
  return [
    '<div class="panel-header mono"><span>SUBJECT OF THE INDEX</span><button class="back-button mono" data-action="close">← OVERVIEW</button></div>',
    '<h1 class="page-title page-title--small">Occupied Palestine (Israel).</h1>',
    '<p class="subtitle">The subject of the index. Not scored: the index scores what other countries do about Israel’s conduct, and what they supply to it.</p>',
    '<div class="subject-card">',
    appData.subject.map(section => `<h3 class="mono">${section.heading}</h3>` + section.items.map(item).join('')).join(''),
    '</div><div class="card-footer mono">SOURCES ARE LINKED · LEGAL CHARACTERISATIONS ARE THOSE OF THE SOURCES</div>',
  ].join('');
}
