/*
 * Phones (windows up to 900px wide) show one screen at a time instead of the map with two side panels.
 * The stylesheet shows the screen named in body[data-screen]; this file keeps that attribute and the bottom tab bar in step with the page's state,
 * and draws the card above the tab bar that says what is selected.
 *
 * The five screens: map, explore (the rail), detail (the panel), index (the table), method (How it works).
 */
'use strict';

/** Which screen is open: the map view's page, or the full-page view. Wider windows ignore it. */
function syncScreen() {
  const name = ui.view === 'map' ? ui.phoneTab : ui.view;
  document.body.dataset.screen = name;
  $$('#tab-bar button').forEach(button => button.classList.toggle('active', button.dataset.screen === name));
}

function setScreen(name) {
  if (name === 'index' || name === 'method') {
    setView(name);
  } else {
    ui.phoneTab = name;
    setView('map');
  }
}

/** The card above the tab bar that says what is selected on the map and opens its page. */
function renderSelectionCard() {
  const card = $('#selection-card');
  let title = '';
  let subtitle = '';
  let swatch = '';
  if (ui.subjectOpen) {
    title = 'Occupied Palestine (Israel)';
    subtitle = 'Subject of the index';
    swatch = token('c-off');
  } else if (ui.selected) {
    const state = byName.get(ui.selected);
    const posture = postureOf(state);
    title = state.name;
    subtitle = posture.label;
    swatch = swatchOf(posture);
  } else if (ui.category !== null) {
    const category = CATEGORIES[ui.category];
    title = category.label;
    subtitle = category.kind === SUPPLIED ? 'What they supply' : 'What they have done';
    swatch = category.kind === SUPPLIED ? token('k-t3') : token('c-t3');
  }
  card.hidden = !title;
  if (title) {
    card.innerHTML = `<i class="swatch" style="background:${swatch}"></i><div class="card-text"><b>${esc(title)}</b><span>${esc(subtitle)}</span></div>` +
      '<button class="card-details-button" data-action="details">Details</button><button class="card-clear-button" data-action="clear" aria-label="Clear">✕</button>';
  }
  placeTiles();   // the small-states box makes room for the card
}
