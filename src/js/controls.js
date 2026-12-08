/*
 * Selection and navigation, and the event wiring of every control: the category tabs, the key, the layer tabs, the panel, the tiles, the
 * zoom buttons, the table, the search box and the keyboard.
 */
'use strict';

/* ---------------- selection and views ---------------- */

/** Select a state (by name), or clear the selection with null. `outline` is the outline that was clicked, when it is a territory. */
function select(name, outline) {
  ui.subjectOpen = false;
  ui.selected = name && byName.has(name) ? name : null;
  renderPanel();
  applyStyles();
  if (ui.selected) zoomToOutline(outline || outlineOfState.get(ui.selected));
  else flyTo(homeView());
}

/** Opening a category drops the selected country and its zoom. */
function leaveCountry() {
  if (ui.selected || ui.subjectOpen) {
    ui.selected = null;
    ui.subjectOpen = false;
    flyTo(homeView());
  }
}

function openSubject() {
  ui.selected = null;
  ui.subjectOpen = true;
  renderPanel();
  applyStyles();
  zoomToOutline(subjectOutline);
}

/** Close the card or page on the right: back to the overview, or from a country to the map. */
function closePanel() {
  if (ui.selected || ui.subjectOpen) {
    ui.subjectOpen = false;
    select(null);
  } else {
    ui.category = null;
    refresh();
  }
}

function setView(view) {
  ui.view = view;
  $$('#view-tabs button').forEach(button => button.classList.toggle('active', button.dataset.view === view));
  $('#index-view').hidden = view !== 'index';
  $('#method-view').hidden = view !== 'method';
  document.body.classList.toggle('page-open', view !== 'map');
  if (view === 'index') renderIndex();
  if (view === 'method') renderMethod();
  syncScreen();
  renderLabels();
}

function syncLayerTabs() {
  $$('#layer-tabs button').forEach(button => button.classList.toggle('active', ui.category === null && button.dataset.layer === ui.layer));
}

/** Redraw everything that depends on the view or the category. */
function refresh() {
  renderCategories();
  renderLegend();
  renderPanel();
  applyStyles();
  syncLayerTabs();
}

/** Pick a category (or a layer) fresh: no highlight, no mark filter, no country. */
function resetHighlights() {
  ui.highlight = null;
  ui.markFlagged = false;
}

function toggleHighlight(id) {
  ui.highlight = ui.highlight === id ? null : id;
  renderLegend();
  applyStyles();
}

function toggleMarkFilter() {
  ui.markFlagged = !ui.markFlagged;
  renderLegend();
  applyStyles();
}

/* ---------------- search ---------------- */

function runSearch() {
  const input = $('#search-input');
  const results = $('#search-results');
  const text = input.value.trim().toLowerCase();
  if (!text) {
    results.style.display = 'none';
    results.innerHTML = '';
    return;
  }
  const startsWithText = state => state.name.toLowerCase().startsWith(text);
  const hits = states.filter(s => s.name.toLowerCase().includes(text))
    .sort((a, b) => (startsWithText(b) - startsWithText(a)) || a.name.localeCompare(b.name))
    .slice(0, 7);
  let html = hits.map((state, i) =>
    `<button data-state="${esc(state.name)}" class="${i === 0 ? 'active' : ''}"><i style="background:${swatchOf(postureOf(state))}"></i>${esc(state.name)}</button>`).join('');
  if ('occupied palestine (israel)'.includes(text)) {
    html += '<button data-subject="1"><i class="subject-dot"></i>Occupied Palestine (Israel) · subject of the index</button>';
  }
  results.innerHTML = html;
  results.style.display = html ? 'block' : 'none';
}

function pickSearchResult(button) {
  const input = $('#search-input');
  input.value = '';
  runSearch();
  input.blur();
  setScreen('map');
  if (button.dataset.subject) openSubject();
  else select(button.dataset.state);
}

/* ---------------- wiring ---------------- */

/** Attach a click handler that receives the closest ancestor of the click matching `selector`, if any. */
function onClick(root, selector, handler) {
  root.addEventListener('click', e => {
    const target = e.target.closest(selector);
    if (target) handler(target, e);
  });
}

function setupControls() {
  // The category tabs in the rail, and the state names inside an open category.
  $('#category-list').addEventListener('click', e => {
    const stateLink = e.target.closest('.category-detail [data-state]');
    if (stateLink) {
      select(stateLink.dataset.state);
      return;
    }
    const tab = e.target.closest('li.category-tab');
    if (!tab) return;
    const index = +tab.dataset.index;
    ui.category = ui.category === index ? null : index;
    resetHighlights();
    leaveCountry();
    refresh();
  });

  // The key and the "needs validating" mark, in the rail and in the phone's strip.
  onClick($('#mark-list'), 'li[data-mark]', toggleMarkFilter);
  onClick($('#key-list'), 'li', li => toggleHighlight(li.dataset.item));
  onClick($('#key-strip'), 'li', li => (li.dataset.mark ? toggleMarkFilter() : toggleHighlight(li.dataset.item)));

  // The layer tabs above the map.
  onClick($('#layer-tabs'), 'button', button => {
    ui.layer = button.dataset.layer;
    ui.category = null;
    resetHighlights();
    refresh();
  });

  // The right panel: a category link on the Israel card, a state name, the close button.
  $('#detail-panel').addEventListener('click', e => {
    const categoryLink = e.target.closest('[data-category]');
    if (categoryLink) {
      ui.category = +categoryLink.dataset.category;
      resetHighlights();
      leaveCountry();
      refresh();
      return;
    }
    const stateLink = e.target.closest('[data-state]');
    if (stateLink) {
      select(stateLink.dataset.state);
      return;
    }
    if (e.target.closest('[data-action="close"]')) closePanel();
  });

  onClick($('#small-states'), '.small-state-tile', tile => select(tile.dataset.state));

  onClick($('#zoom-controls'), 'button', button => {
    const area = freeArea();
    const x = area.x + area.w / 2;
    const y = area.y + area.h / 2;
    if (button.dataset.zoom === 'in') zoomAt(1.5, x, y);
    else if (button.dataset.zoom === 'out') zoomAt(1 / 1.5, x, y);
    else flyTo(homeView());
  });

  // The top navigation (desktop) and the bottom tab bar (phone).
  onClick($('#view-tabs'), 'button', button => setView(button.dataset.view));
  onClick($('#tab-bar'), 'button', button => setScreen(button.dataset.screen));

  // The phone's selection card.
  onClick($('#selection-card'), 'button', button => {
    if (button.dataset.action === 'details') setScreen('detail');
    else closePanel();
  });

  // The table of all countries.
  $('#index-view').addEventListener('click', e => {
    const heading = e.target.closest('th');
    if (heading) {
      sortIndexBy(heading.dataset.sortKey);
      return;
    }
    const row = e.target.closest('tr.state-row');
    if (row) {
      select(row.dataset.state);
      setScreen('map');
    }
  });
  $('#index-view').addEventListener('input', e => {
    if (e.target.id === 'index-filter') fillIndex();
  });

  setupSearch();
  setupKeyboard();
  window.addEventListener('resize', () => {
    readLayout();
    viewBox.h = viewBox.w * innerHeight / innerWidth;
    applyView();
  });
  // Crossing the breakpoint changes the stage and the layout.
  PHONE.addEventListener('change', () => {
    readLayout();
    fitView();
    renderTiles();
    if (ui.view === 'method') renderMethod();
  });
  setupMapInput();
}

function setupSearch() {
  const input = $('#search-input');
  input.addEventListener('input', runSearch);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const first = $('#search-results').querySelector('button');
      if (first) pickSearchResult(first);
    }
    if (e.key === 'Escape') {
      input.value = '';
      runSearch();
      input.blur();
    }
  });
  onClick($('#search-results'), 'button', pickSearchResult);
}

function setupKeyboard() {
  const input = $('#search-input');
  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement !== input && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
      e.preventDefault();
      input.focus();
    }
    if (e.key === 'Escape' && document.activeElement !== input) {
      if (ui.view !== 'map') setView('map');
      else if (ui.selected || ui.subjectOpen) {
        ui.subjectOpen = false;
        select(null);
      }
    }
  });
}
