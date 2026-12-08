/*
 * The map: drawing the outlines, the visible rectangle (zoom, pan, fly-to), the pointer input, the labels and the small-states tiles.
 *
 * The drawing space is the dataset's `mapSize` (1000 units wide). `viewBox` is the part of it that is visible; it is written to the
 * svg's viewBox attribute, so zooming is a change of that rectangle, not of the paths.
 */
'use strict';

const SVG_NS = 'http://www.w3.org/2000/svg';
const svg = $('#map');
const outlineLayer = $('#outline-layer');   // one <path> per outline
const hatchLayer = $('#stripe-layer');     // the stripes drawn over states that are "acts, but also supplies"

const outlineViews = [];            // {outline, state, el} for every outline, in dataset order
const outlineOfState = new Map();   // state name -> its own outline
let subjectOutline;                 // Israel's outline, the subject of the index

const stateOfOutline = outline => {
  const name = outline.state || outline.partOf;   // partOf: a territory takes its state's colour
  return name ? byName.get(name) : null;
};

function drawOutlines() {
  $('#sphere').setAttribute('d', appData.spherePath);
  $('#graticule').setAttribute('d', appData.graticulePath);
  subjectOutline = appData.outlines.find(o => o.isSubject);
  appData.outlines.forEach((outline, i) => {
    const el = document.createElementNS(SVG_NS, 'path');
    el.setAttribute('d', outline.path);
    el.setAttribute('class', 'outline' + (outline.state || outline.partOf ? '' : (outline.isSubject ? ' is-subject' : ' not-scored')));
    el.dataset.index = i;
    outlineLayer.appendChild(el);
    if (outline.state) outlineOfState.set(outline.state, outline);
    outlineViews.push({outline, state: stateOfOutline(outline), el});
  });
}

/* ---------------- the visible rectangle ---------------- */

let viewBox = {x: 0, y: 0, w: 1000, h: 500};
let homeScale = 1;   // pixels per drawing unit when the whole world is fitted
const pixelsPerUnit = () => svg.clientWidth / viewBox.w;
const zoomLevel = () => pixelsPerUnit() / homeScale;   // 1 = the whole world

/** Room kept under the map. On a phone the selection card takes some of it. */
const bottomReserve = () => px('stage-bottom') + (PHONE.matches && !$('#selection-card').hidden ? $('#selection-card').offsetHeight + 8 : 0);

/** The height of the small-states box before it is drawn: heading, rows of tiles, padding (one row on a phone). */
function tilesHeightEstimate() {
  const gap = px('tile-gap');
  const boxWidth = Math.min(620, innerWidth - px('rail-w') - px('panel-w') - 40);
  const perRow = Math.max(1, Math.floor((boxWidth - 20 + gap) / (px('tile-w') + gap)));
  const rows = PHONE.matches ? 1 : Math.ceil(states.filter(s => s.isTile).length / perRow);
  return 21 + rows * (px('tile-h') + gap) - gap + 18;
}

/** Where the map may sit: between the side panels, below the top bar, above the small-states box. */
function freeArea() {
  const left = px('rail-w');
  const right = px('panel-w');
  const top = px('stage-top');
  const bleedStart = px('stage-bleed-start');
  const bleedEnd = px('stage-bleed-end');
  return {
    x: left - bleedStart,
    y: top,
    w: Math.max(px('stage-min-w'), innerWidth - left - right + bleedStart + bleedEnd),
    h: Math.max(px('stage-min-h'), innerHeight - top - bottomReserve() - 18 - tilesHeightEstimate()),
  };
}

/** The small-states box sits just under the map; when the map fills the screen it stays at the bottom, with a margin. */
function placeTiles() {
  const box = $('#small-states');
  const height = box.offsetHeight || tilesHeightEstimate();
  box.style.top = Math.min((appData.mapSize.height - viewBox.y) * pixelsPerUnit() + 18, innerHeight - bottomReserve() - height) + 'px';
}

/** The whole world, fitted between the side panels, with the small-states box centred under it. */
function homeView() {
  const area = freeArea();
  const scale = Math.min(area.w / appData.mapSize.width, area.h / appData.mapSize.height);
  homeScale = scale;
  const offsetX = area.x + (area.w - appData.mapSize.width * scale) / 2;
  const contentHeight = appData.mapSize.height * scale + 18 + tilesHeightEstimate();
  const offsetY = px('stage-top') + Math.max(0, (innerHeight - px('stage-top') - bottomReserve() - contentHeight) / 2);
  return {x: -offsetX / scale, y: -offsetY / scale, w: innerWidth / scale, h: innerHeight / scale};
}

function fitView() {
  viewBox = homeView();
  applyView();
}

function applyView() {
  svg.setAttribute('viewBox', `${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`);
  placeTiles();
  renderLabels();
}

/** Zoom by factor `factor` around the screen point (clientX, clientY). */
function zoomAt(factor, clientX, clientY) {
  const level = zoomLevel() * factor;
  if (level < 0.8 || level > 60) return;
  const box = svg.getBoundingClientRect();
  const anchorX = viewBox.x + (clientX - box.left) / box.width * viewBox.w;
  const anchorY = viewBox.y + (clientY - box.top) / box.height * viewBox.h;
  viewBox = {
    x: anchorX - (anchorX - viewBox.x) / factor,
    y: anchorY - (anchorY - viewBox.y) / factor,
    w: viewBox.w / factor,
    h: viewBox.h / factor,
  };
  applyView();
}

/* ---- fly-to: an eased move to another rectangle ---- */
let flightId = 0;   // bumped to cancel a running flight when the reader zooms or drags

function flyTo(target, duration) {
  const id = ++flightId;
  const from = {...viewBox};
  const start = performance.now();
  const ms = duration === undefined ? 450 : duration;
  if (!ms) {
    viewBox = {...target};
    applyView();
    return;
  }
  const ease = u => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
  let ticket = 0;
  // The timer keeps the flight moving when animation frames are paused (a background tab, a headless browser).
  const schedule = () => {
    const mine = ++ticket;
    const run = () => { if (mine === ticket) step(); };
    requestAnimationFrame(run);
    setTimeout(run, 40);
  };
  const step = () => {
    if (id !== flightId) return;
    const progress = Math.min(1, (performance.now() - start) / ms);
    const e = ease(progress);
    const w = from.w * Math.pow(target.w / from.w, e);
    const h = w * from.h / from.w;
    const centreX = (from.x + from.w / 2) * (1 - e) + (target.x + target.w / 2) * e;
    const centreY = (from.y + from.h / 2) * (1 - e) + (target.y + target.h / 2) * e;
    viewBox = {x: centreX - w / 2, y: centreY - h / 2, w, h};
    applyView();
    if (progress < 1) schedule();
  };
  step();
}

/* ---- zooming to an outline ---- */
const landmassCache = new Map();   // outline -> bounding box of its main landmass

/** The bounding box of an outline's main landmass: the piece holding its label point, plus pieces close to it (not far overseas territories). */
function landmassBounds(outline) {
  if (landmassCache.has(outline)) return landmassCache.get(outline);
  const pieces = outline.path.split('M').filter(Boolean).map(piece => {
    const numbers = piece.replace(/Z/g, ' ').trim().split(/[\s,]+/).map(Number);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i + 1 < numbers.length; i += 2) {
      x0 = Math.min(x0, numbers[i]);
      x1 = Math.max(x1, numbers[i]);
      y0 = Math.min(y0, numbers[i + 1]);
      y1 = Math.max(y1, numbers[i + 1]);
    }
    return {x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, size: Math.max(x1 - x0, y1 - y0)};
  });
  const holdingLabel = pieces.filter(p => outline.labelX >= p.x0 && outline.labelX <= p.x1 && outline.labelY >= p.y0 && outline.labelY <= p.y1);
  const main = (holdingLabel.length ? holdingLabel : pieces).reduce((a, p) => (p.size > a.size ? p : a));
  const near = pieces.filter(p => Math.hypot(p.cx - main.cx, p.cy - main.cy) <= Math.max(25, 2 * main.size));
  const bounds = {
    x0: Math.min(...near.map(p => p.x0)), y0: Math.min(...near.map(p => p.y0)),
    x1: Math.max(...near.map(p => p.x1)), y1: Math.max(...near.map(p => p.y1)),
  };
  landmassCache.set(outline, bounds);
  return bounds;
}

/** The view that centres an outline between the side panels and fills about half the free space. */
function viewCentredOn(outline) {
  const bounds = landmassBounds(outline);
  const area = freeArea();
  const width = Math.max(bounds.x1 - bounds.x0, 14);
  const height = Math.max(bounds.y1 - bounds.y0, 14);
  const scale = Math.max(1, Math.min(30, Math.min(area.w * 0.5 / width, area.h * 0.5 / height) / homeScale)) * homeScale;
  return {
    x: (bounds.x0 + bounds.x1) / 2 - (area.x + area.w / 2) / scale,
    y: (bounds.y0 + bounds.y1) / 2 - (area.y + area.h / 2) / scale,
    w: innerWidth / scale,
    h: innerHeight / scale,
  };
}

function zoomToOutline(outline, animate) {
  if (outline) flyTo(viewCentredOn(outline), animate === false ? 0 : undefined);
}

/* ---------------- pointer input: wheel, drag, pinch, hover, click ---------------- */

let drag = null;        // the drag in progress: where it started and the view then
let moved = false;      // the pointer moved far enough to be a drag, not a click
const touches = new Map();   // the pointers that are down, for pinch zoom
let pinchDistance = 0;

const pinchPair = () => {
  const [a, b] = Array.from(touches.values());
  return {distance: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2};
};

function setupMapInput() {
  svg.addEventListener('wheel', e => {
    e.preventDefault();
    flightId++;
    zoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY);
  }, {passive: false});

  svg.addEventListener('pointerdown', onPointerDown);

  outlineLayer.addEventListener('mouseover', e => {
    const path = e.target.closest('path.outline');
    if (!path) return;
    ui.hovered = appData.outlines[+path.dataset.index];
    renderLabels();
  });
  outlineLayer.addEventListener('mouseout', () => {
    ui.hovered = null;
    renderLabels();
  });
  svg.addEventListener('click', e => {
    if (moved) return;
    const path = e.target.closest('path.outline');
    if (!path) {
      select(null);
      return;
    }
    const outline = appData.outlines[+path.dataset.index];
    if (outline.isSubject) openSubject();
    else select(outline.state || outline.partOf || null, outline);
  });
}

function onPointerDown(e) {
  if (e.button !== 0) return;
  if (e.pointerType === 'mouse') touches.clear();
  touches.set(e.pointerId, {x: e.clientX, y: e.clientY});
  flightId++;
  if (touches.size > 1) {   // a second finger: pinch instead of drag, and not a tap
    moved = true;
    pinchDistance = pinchPair().distance;
    return;
  }
  drag = {x: e.clientX, y: e.clientY, viewX: viewBox.x, viewY: viewBox.y};
  moved = false;

  const onMove = ev => {
    if (!touches.has(ev.pointerId)) return;
    touches.set(ev.pointerId, {x: ev.clientX, y: ev.clientY});
    if (touches.size > 1) {
      const pair = pinchPair();
      if (pinchDistance) zoomAt(pair.distance / pinchDistance, pair.x, pair.y);
      pinchDistance = pair.distance;
      return;
    }
    const dx = ev.clientX - drag.x;
    const dy = ev.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
    if (moved) {
      const scale = pixelsPerUnit();
      viewBox.x = drag.viewX - dx / scale;
      viewBox.y = drag.viewY - dy / scale;
      svg.classList.add('dragging');
      applyView();
    }
  };
  const onUp = ev => {
    touches.delete(ev.pointerId);
    if (touches.size === 1) {   // back to one finger: carry on dragging from here
      const [finger] = Array.from(touches.values());
      drag = {x: finger.x, y: finger.y, viewX: viewBox.x, viewY: viewBox.y};
      pinchDistance = 0;
      return;
    }
    if (touches.size > 1) return;
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    svg.classList.remove('dragging');
    drag = null;
    pinchDistance = 0;
    setTimeout(() => { moved = false; }, 0);   // after the click that ends a drag has been ignored
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

/* ---------------- labels: only for a selected, hovered or highlighted state ---------------- */

/** The colour of a state's label border: that state's colour in the current view. */
function labelColour(state) {
  if (ui.category !== null) {
    const category = CATEGORIES[ui.category];
    return levelColours(category)[levelIn(state, category)];
  }
  if (ui.layer === 'recognition') return state.recognised ? RECOGNISES_COLOUR : DOES_NOT_RECOGNISE_COLOUR;
  if (ui.layer === 'complicity') return state.complicityTier ? token('k-t2') : token('dim');
  if (ui.layer === 'action') return ACTION_BANDS.find(b => b.key === actionBandKey(state)).colour;
  return postureOf(state).colour;
}

/** What a state's label says in the current view: its name and its level or colour category. */
function labelText(state) {
  if (ui.category !== null) {
    const category = CATEGORIES[ui.category];
    return `${state.name} · ${levelNames(category)[levelIn(state, category)]}`;
  }
  if (ui.layer === 'complicity') {
    const level = SUPPLY_LEVEL_NAMES[state.complicityTier].toLowerCase();
    return `${state.name} · ${state.complicityTier ? level + ' complicity' : 'no complicity found'}`;
  }
  if (ui.layer === 'action') return `${state.name} · ${ACTION_BANDS.find(b => b.key === actionBandKey(state)).label}`;
  if (ui.layer === 'recognition') return state.name + (state.recognised ? ` · recognised ${state.recognised}` : ' · does not recognise');
  return `${state.name} · ${postureOf(state).label}`;
}

/** The label of an outline under the pointer: a state, one of its territories, the subject of the index, or an unscored region. */
function hoverText(outline, state) {
  if (state) return outline.partOf ? `${outline.name} · part of ${labelText(state)}` : labelText(state);
  if (outline.isSubject) return 'Occupied Palestine (Israel) · subject of the index';
  return outline.label || `${outline.name} · ${outline.note || 'not scored'}`;
}

const LABEL_HEIGHT = 22;
const LABEL_CHAR_WIDTH = 6.9;
const PRIORITY_HIGHLIGHT = 1, PRIORITY_HOVER = 9, PRIORITY_SELECTED = 10;   // labels of lower priority are dropped when they overlap

function renderLabels() {
  const host = $('#map-labels');
  host.textContent = '';
  if (ui.view !== 'map') return;
  const scale = pixelsPerUnit();
  const candidates = new Map();   // outline name -> best label for it
  const keepClearLeft = px('rail-w') + 30;
  const keepClearRight = innerWidth - px('panel-w') - 40;

  const consider = (outline, priority, text, colour, dashed) => {
    const x = (outline.labelX - viewBox.x) * scale;
    const y = (outline.labelY - viewBox.y) * scale;
    if (x < -30 || y < -10 || x > innerWidth + 30 || y > innerHeight + 10) return;
    if (priority < PRIORITY_HOVER && (x < keepClearLeft || x > keepClearRight)) return;   // keep names out from under the side panels
    const existing = candidates.get(outline.name);
    if (existing && existing.priority >= priority) return;
    candidates.set(outline.name, {x, y, priority, text, colour, dashed});
  };

  if (ui.highlight || (ui.markFlagged && marksVisible())) {
    states.forEach(state => {
      const outline = outlineOfState.get(state.name);
      if (outline && !isDimmed(state) && Math.max(outline.width, outline.height) * scale > 36) {
        consider(outline, PRIORITY_HIGHLIGHT, state.name, labelColour(state), isMarked(state));
      }
    });
  }
  if (ui.hovered) {
    const outline = ui.hovered;
    const state = stateOfOutline(outline);
    consider(outline, PRIORITY_HOVER, hoverText(outline, state), state ? labelColour(state) : token('dim'), !!(state && isMarked(state)));
  }
  if (ui.selected) {
    const state = byName.get(ui.selected);
    const outline = outlineOfState.get(ui.selected);
    if (outline) consider(outline, PRIORITY_SELECTED, labelText(state), labelColour(state), isMarked(state));
  }
  if (ui.subjectOpen && subjectOutline) consider(subjectOutline, PRIORITY_SELECTED, 'Occupied Palestine (Israel)', token('dim'), false);

  const placed = [];
  Array.from(candidates.values()).sort((a, b) => b.priority - a.priority).forEach(label => {
    const width = label.text.length * LABEL_CHAR_WIDTH + 20;
    const box = {x0: label.x - width / 2 - 4, x1: label.x + width / 2 + 4, y0: label.y - LABEL_HEIGHT / 2 - 3, y1: label.y + LABEL_HEIGHT / 2 + 3};
    const overlaps = placed.some(p => !(box.x1 < p.x0 || box.x0 > p.x1 || box.y1 < p.y0 || box.y0 > p.y1));
    if (label.priority < PRIORITY_HOVER && overlaps) return;
    placed.push(box);
    const chip = document.createElement('div');
    chip.className = 'map-label' + (label.dashed ? ' marked' : '');
    chip.style.left = label.x + 'px';
    chip.style.top = label.y + 'px';
    chip.style.borderColor = label.colour;
    chip.textContent = label.text;
    host.appendChild(chip);
  });
}

/* ---------------- painting ---------------- */

/** Names of the states that get stripes: "acts, but also supplies", in the overall view only. */
function stripedStates() {
  const striped = new Set();
  if (ui.category === null && ui.layer === 'posture') {
    states.forEach(state => { if (state.posture === 'mixed') striped.add(state.name); });
  }
  return striped;
}

/** Repaint after any change of view, selection or highlight: fills, marks, stripes, tiles, labels, the phone's selection card. */
function applyStyles() {
  const item = ui.highlight ? legendItems().find(i => i.id === ui.highlight) : null;
  highlightTest = item ? item.test : null;
  outlineViews.forEach(({outline, state, el}) => {
    el.style.fill = fillFor(state);
    el.classList.toggle('dimmed', !!isDimmed(state));
    el.classList.toggle('marked', !!(state && isMarked(state)));
    el.classList.toggle('selected', !!((state && ui.selected === state.name) || (ui.subjectOpen && outline.isSubject)));
  });
  hatchLayer.textContent = '';
  const striped = stripedStates();
  outlineViews.forEach(({outline, state}) => {
    if (!state || !striped.has(state.name)) return;
    const stripes = document.createElementNS(SVG_NS, 'path');
    stripes.setAttribute('d', outline.path);
    stripes.setAttribute('class', 'stripes');
    if (isDimmed(state)) stripes.style.opacity = '.14';
    hatchLayer.appendChild(stripes);
  });
  renderTiles();
  renderLabels();
  renderSelectionCard();
}

/** "United Arab Emirates" -> "UAE", "Malta" -> "MAL": the text on a tile. */
function abbreviate(name) {
  const words = name.replace(/[’']/g, '').split(/\s+/).filter(w => !/^(and|of|the)$/i.test(w));
  return (words.length > 1 ? words.map(w => w[0]).join('').slice(0, 3) : name.slice(0, 3)).toUpperCase();
}

/** The tiles for states too small to see on the map. */
function renderTiles() {
  const tiles = states.filter(s => s.isTile).map(state => {
    const fill = fillFor(state);
    const classes = 'small-state-tile' + (isDimmed(state) ? ' dimmed' : '') + (ui.selected === state.name ? ' selected' : '') + (isMarked(state) ? ' marked' : '');
    return `<button class="${classes}" data-state="${esc(state.name)}" style="background:${fill};color:${inkOn(fill)}" ` +
      `title="${esc(state.name + ' · ' + postureOf(state).label)}">${esc(abbreviate(state.name))}</button>`;
  });
  $('#small-states').innerHTML = '<div class="tiles-heading mono">SMALL COUNTRIES · TOO SMALL TO SEE AT THIS SCALE</div>' +
    `<div class="tile-grid">${tiles.join('')}</div>`;
  placeTiles();
}
