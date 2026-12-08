/*
 * Small helpers shared by every part of the page: DOM lookups, HTML escaping, source links, number formatting.
 * No page state in here.
 */
'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const HTML_ESCAPES = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => HTML_ESCAPES[ch]);

/** An external link that opens in a new tab. */
const sourceLink = (url, text) =>
  `<a class="source-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text || 'Source')} ↗</a>`;

/**
 * The dataset keeps the codebook's words in its notes ("tier", "structural trade halt"); the page shows plain ones.
 */
function plain(text) {
  return String(text == null ? '' : text)
    .replace(/\bTier (\d)/g, 'Level $1')
    .replace(/\btiers?\b/g, word => (word === 'tiers' ? 'levels' : 'level'))
    .replace(/structural trade halt/g, 'strong trade halt');
}

/** "+12", "−7" (a real minus sign), "0". */
function formatNet(net) {
  const sign = net > 0 ? '+' : net < 0 ? '−' : '';
  return sign + Math.abs(net);
}

/** Trade between a state and Israel in 2024, both directions together, in billions of US dollars. "–" when there is none. */
function formatTrade(state) {
  const billions = totalTrade(state) / 1e9;
  return billions > 0 ? `$${billions.toFixed(2)}B` : '–';
}

const totalTrade = state => state.trade.israelImports + state.trade.israelExports;

/** A share between 0 and 1 as a whole percentage. "–" when there is no value. */
const formatShare = share => (share === null ? '–' : `${Math.round(share * 100)}%`);

/** The host of a URL without "www.", for link labels. */
function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch (error) {
    return url;
  }
}

const isWebUrl = url => /^https?:\/\//i.test(url || '');
