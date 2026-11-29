/*
 * The left rail: the key (click an entry to highlight), the "needs validating" mark, and the ten categories with their sources.
 * On a phone the key is also shown as a strip above the tab bar (#key-strip) and the rail is the "Explore" screen.
 */
'use strict';

const VALIDATING_TITLE = 'Its strongest entry is a pledge not yet carried out, a claim that practice contradicts, '
  + 'or a source still to verify. Drawn as a dashed outline on the map.';

/* ---------------- sources of a category ---------------- */

/**
 * The links behind a category: those the team attached to cells of the tracker (dataset.trackerLinks, one link per cell)
 * and the public sources added to entries. Each is {state, url}, once per pair.
 */
function categorySources(index) {
  const category = CATEGORIES[index];
  const seen = new Set();
  const tracker = [];
  const added = [];
  const add = (list, state, url) => {
    const id = state + '|' + url;
    if (!isWebUrl(url) || seen.has(id)) return;
    seen.add(id);
    list.push({state, url});
  };
  const trackerLinks = (appData.trackerLinks || {})[category.kind + ':' + category.category] || [];
  trackerLinks.forEach(([state, url]) => add(tracker, state, url));
  states.forEach(state => {
    if (category.kind === DONE) {
      const action = actionOf(state, category.category);
      if (action) add(added, state.name, action.reasonUrl);
    } else {
      state.complicity[category.category].entries.forEach(entry => add(added, state.name, entry.url));
    }
  });
  return {tracker, added};
}

/** The counts under a category's description when its tab is open. */
function categoryStats(index) {
  const category = CATEGORIES[index];
  const withEntry = states.filter(state => levelIn(state, category) > 0).length;
  if (category.kind === DONE) {
    if (category.category === 'Subnational') return `${withEntry} countries have an entry`;
    const actions = states.map(state => actionOf(state, category.category));
    const withNote = actions.filter(a => a.reason).length;
    const changed = actions.filter(a => a.tier !== null && a.tier !== a.v1Tier).length;
    return `${withEntry} countries have an entry<br>${withNote} carry a note · ${changed} changed from the tracker’s score`;
  }
  let all = 0;
  let counted = 0;
  states.forEach(state => {
    const entries = state.complicity[category.category].entries;
    all += entries.length;
    counted += entries.filter(e => e.counts === 'yes').length;
  });
  return `${withEntry} countries have a counted entry<br>${counted} of ${all} entries counted`;
}

/** The open category tab's body: description, counts, sources. */
function categoryDetailHTML(index) {
  const category = CATEGORIES[index];
  const sources = categorySources(index);
  const all = sources.tracker.concat(sources.added).sort((a, b) => a.state.localeCompare(b.state) || a.url.localeCompare(b.url));
  const list = '<ul class="source-list">' + all.map(src =>
    `<li><span class="inline-link" data-state="${esc(src.state)}">${esc(src.state)}</span>${sourceLink(src.url, hostOf(src.url))}</li>`).join('') + '</ul>';
  return [
    '<li class="category-detail">',
    `<p>${esc(category.desc)}</p>`,
    `<p class="category-stats">${categoryStats(index)}</p>`,
    `<div class="sources-heading mono">SOURCES · ${all.length}</div>`,
    all.length ? list : '<p class="fine-print--small">No sources are linked for this category.</p>',
    '</li>',
  ].join('');
}

/* ---------------- the rail ---------------- */

function renderCategories() {
  const tab = index => {
    const category = CATEGORIES[index];
    const open = ui.category === index;
    const count = category.note
      ? `<em>· ${esc(category.note)}</em>`
      : `<span class="category-count" title="Countries with an entry in this category">${states.filter(s => levelIn(s, category) > 0).length}</span>`;
    return `<li class="category-tab category-tab--${category.kind === DONE ? 'done' : 'supplied'}${open ? ' active' : ''}" data-index="${index}" style="--off:${category.tabIndent}px">` +
      `<span class="category-tab-label">${esc(category.label)}${count}</span></li>` + (open ? categoryDetailHTML(index) : '');
  };
  $('#category-list').innerHTML = CATEGORY_GROUPS.map(group =>
    `<li class="category-group mono"><span>${group.title}</span><span class="swatches">${group.swatches.map(c => `<i style="background:${c}"></i>`).join('')}</span></li>` +
    group.indexes.map(tab).join('')).join('');
}

/** The key (rail and phone strip) and the "needs validating" mark, for the current view. */
function renderLegend() {
  const items = legendItems();
  const swatch = item => item.background || item.colour;
  $('#key-list').innerHTML = items.map(item =>
    `<li data-item="${esc(item.id)}" class="${ui.highlight === item.id ? 'active' : ''}" title="${esc(item.desc || '')}">` +
    `<i style="background:${swatch(item)}"></i><span>${esc(item.label)}</span><b class="mono">${states.filter(item.test).length}</b></li>`).join('');

  const marksShown = marksVisible();
  $('#marks-heading').hidden = !marksShown;
  $('#mark-list').innerHTML = marksShown
    ? `<li data-mark="flag" class="${ui.markFlagged ? 'active' : ''}" title="${VALIDATING_TITLE}"><i class="dashed-swatch"></i>` +
      `<span>Needs validating<em>dashed outline on the map</em></span><b class="mono">${states.filter(isMarked).length}</b></li>`
    : '';

  $('#key-strip').innerHTML = items.map(item =>
    `<li data-item="${esc(item.id)}" class="${ui.highlight === item.id ? 'active' : ''}"><i style="background:${swatch(item)}"></i>${esc(item.label)}</li>`).join('') +
    (marksShown ? `<li data-mark="flag" class="${ui.markFlagged ? 'active' : ''}"><i class="dashed-swatch"></i>Needs validating</li>` : '');
}
