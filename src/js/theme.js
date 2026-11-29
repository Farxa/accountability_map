/*
 * What the page reads from the stylesheet. The data colours and the layout measurements are defined once, as CSS custom properties in
 * src/css/tokens.css; the script reads them here instead of repeating the numbers.
 */
'use strict';

const rootStyle = getComputedStyle(document.documentElement);
/** The value of a CSS custom property, e.g. token('c-t3'). */
const token = name => rootStyle.getPropertyValue('--' + name).trim();

/** Phones and small tablets show one screen at a time. The same breakpoint is in the stylesheet. */
const PHONE = matchMedia('(width <= 900px)');

/* ---- Layout measurements, in pixels. Some tokens are calc() expressions, so they are measured on a hidden element. ---- */
const LAYOUT_TOKENS = ['rail-w', 'panel-w', 'stage-top', 'stage-bottom', 'stage-bleed-start', 'stage-bleed-end',
  'stage-min-w', 'stage-min-h', 'tile-w', 'tile-h', 'tile-gap'];
const layout = {};
const px = name => layout[name];

function readLayout() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none';
  document.body.appendChild(probe);
  LAYOUT_TOKENS.forEach(name => {
    probe.style.inlineSize = `var(--${name})`;
    layout[name] = probe.getBoundingClientRect().width;
  });
  probe.remove();
}

/* ---- Colour arithmetic on #rrggbb strings ---- */
const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/** The colour a fraction `amount` (0 to 1) of the way from `from` to `to`. */
function mixColours(from, to, amount) {
  const t = Math.max(0, Math.min(1, amount));
  const a = hexToRgb(from);
  const b = hexToRgb(to);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(v => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Dark text on a light background, light text on a dark one. */
const inkOn = background => (relativeLuminance(background) > 0.3 ? token('ink') : token('bg'));
