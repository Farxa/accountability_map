/*
 * Accountability map: the unlock step. Runs after app.js has defined startApp().
 *
 * The published page carries its dataset encrypted, so nothing readable is in the repository or on the web.
 * This script shows the lock card, derives the key from what the visitor types, decrypts and unzips the dataset in the browser, and hands it to startApp().
 * A page whose data block is not encrypted (a local build) skips the card and starts straight away.
 * The passphrase is never stored: not in the page, the address, localStorage or a cookie.
 */
(function(){
'use strict';
const holder = document.getElementById('app-data');
const payload = JSON.parse(holder.textContent);
if (!payload.enc){ startApp(payload); return; }

const lock = document.getElementById('lock-card');
const behind = ['ui-layer', 'map'].map(id => document.getElementById(id));   // inert: no focus, no clicks while the card is up
const form = lock.querySelector('form'), field = lock.querySelector('input'), go = lock.querySelector('button'), msg = lock.querySelector('.message');
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const say = (text) => { msg.textContent = text; };

async function decrypt(pass){
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass.trim().normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey(
    {name: 'PBKDF2', hash: 'SHA-256', salt: fromB64(payload.salt), iterations: payload.iter},
    material, {name: 'AES-GCM', length: 256}, false, ['decrypt']);
  const zipped = await crypto.subtle.decrypt({name: 'AES-GCM', iv: fromB64(payload.iv)}, key, fromB64(payload.ct));   // throws when the passphrase is wrong
  const text = await new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  return JSON.parse(text);
}

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (!field.value.trim()) { say('Type the passphrase first.'); field.focus(); return; }
  go.disabled = field.disabled = true; say('Opening…');
  let data;
  try { data = await decrypt(field.value); }
  catch (err) { go.disabled = field.disabled = false; say('That passphrase does not work. Check it and try again.'); field.select(); field.focus(); return; }
  field.value = '';
  document.documentElement.removeAttribute('data-locked');
  lock.hidden = true;
  behind.forEach(el => { el.inert = false; });
  startApp(data);
});

document.documentElement.setAttribute('data-locked', '');
behind.forEach(el => { el.inert = true; });
lock.hidden = false;
if (!(window.crypto && crypto.subtle)) { say('This page needs a secure connection (https) to open.'); go.disabled = field.disabled = true; }
else if (typeof DecompressionStream === 'undefined') { say('This browser is too old to open the page. Use a recent Chrome, Safari, Firefox or Edge.'); go.disabled = field.disabled = true; }
else field.focus();
})();
