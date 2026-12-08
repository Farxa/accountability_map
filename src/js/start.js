/*
 * Starts the page. unlock.js calls startApp(data) with the dataset: decrypted on the published page, as is on the local one.
 */
'use strict';

/**
 * The page can be opened at a state of the page by an address like
 *   #layer=gap&state=Spain&cat=5&view=index&hl=complicity&flag=1&subject=1&screen=explore
 * layer: one of LAYERS; cat: index into CATEGORIES; state: a state name; hl: id of a key entry to highlight; flag=1: only marked states;
 * subject=1: the Israel card; view: index | method; screen: a phone's page of the map view (map | explore | detail).
 */
function openFromAddress() {
  const params = new URLSearchParams(location.hash.replace(/^#/, ''));
  readLayout();
  if (['map', 'explore', 'detail'].includes(params.get('screen'))) ui.phoneTab = params.get('screen');
  if (LAYERS.includes(params.get('layer'))) ui.layer = params.get('layer');
  const category = params.get('cat');
  if (category !== null && category !== '' && +category >= 0 && +category < CATEGORIES.length) ui.category = +category;
  if (params.get('hl')) ui.highlight = params.get('hl');
  if (params.get('flag') === '1') ui.markFlagged = true;
  if (params.get('state') && byName.has(params.get('state'))) ui.selected = params.get('state');
  if (params.get('subject') === '1') {
    ui.subjectOpen = true;
    ui.selected = null;
  }
  fitView();
  refresh();
  if (ui.selected) zoomToOutline(outlineOfState.get(ui.selected), false);
  if (ui.subjectOpen) zoomToOutline(subjectOutline, false);
  if (['index', 'method'].includes(params.get('view'))) setView(params.get('view'));
  syncScreen();
}

function startApp(data) {
  loadDataset(data);
  drawOutlines();
  setupControls();
  openFromAddress();
}
