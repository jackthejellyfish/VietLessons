// Small DOM helpers shared by every page.
import { nfc, toneOf, TONE_INFO } from './vi.js';
import { getSettings } from './store.js';

// el('button', { class: 'btn', onclick: fn }, 'Save') → <button class="btn">Save</button>
// Attributes starting with "on" become event listeners; null/false are skipped.
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
    else if (k === 'class') node.className = v;
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k === 'value') continue; // set after children, so <select> has its options
    else if (k in node && typeof v !== 'string') node[k] = v; // e.g. checked, hidden
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.append(c instanceof Node ? c : String(c));
  }
  if (attrs && attrs.value != null) node.value = attrs.value;
  return node;
}

// Vietnamese text with each syllable in <span class="syl" data-tone="…">.
// Spaces and line breaks are kept as plain text between the spans.
export function renderVi(text, tag = 'span', extraClass = '') {
  const wrap = el(tag, { lang: 'vi', class: `vi ${extraClass}`.trim() });
  for (const part of nfc(text).split(/(\s+)/)) {
    if (!part) continue;
    if (/^\s+$/.test(part)) wrap.append(part);
    else wrap.append(el('span', { class: 'syl', 'data-tone': toneOf(part) }, part));
  }
  return wrap;
}

// Brief message in the corner. type: 'info' | 'ok' | 'warn' | 'error'
export function toast(message, type = 'info', ms = 3500) {
  let box = document.getElementById('toasts');
  if (!box) {
    box = el('div', { id: 'toasts', 'aria-live': 'polite' });
    document.body.append(box);
  }
  const t = el('div', { class: `toast toast-${type}`, role: type === 'error' ? 'alert' : 'status' }, message);
  box.append(t);
  setTimeout(() => {
    t.classList.add('leaving');
    setTimeout(() => t.remove(), 300);
  }, ms);
}

// Save an object as a .json file via a temporary download link.
export function downloadJSON(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Open a file picker and resolve with the parsed JSON (or null if cancelled).
export function pickJSONFile() {
  return new Promise((resolve, reject) => {
    const input = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.remove();
      if (!file) return resolve(null);
      try {
        resolve(JSON.parse(await file.text()));
      } catch {
        reject(new Error('That file is not valid JSON.'));
      }
    });
    document.body.append(input);
    input.click();
  });
}

export { today } from './store.js';

// Vietnamese text with no syllable spans: no tone colours, no popover.
// Used where showing the tone would give away a quiz answer.
export function plainVi(text, tag = 'span', extraClass = '') {
  return el(tag, { lang: 'vi', class: `vi ${extraClass}`.trim() }, nfc(text));
}

// Fisher–Yates shuffle, returns a new array.
export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Body classes driven by settings: tone colours on/off, English shown/hidden.
export function applySettings(s = getSettings()) {
  document.body.classList.toggle('tone-colours', !!s.toneColours);
  document.body.classList.toggle('hide-en', !s.showEnglish);
}

// ---------- Tone popover ----------
// One popover for the whole app. A single document-level click listener
// (event delegation) catches clicks on any .syl, wherever it is.
let pop = null;
let popFor = null;

function hidePop() {
  if (pop) pop.hidden = true;
  popFor = null;
}

function showPop(syl) {
  const tone = syl.dataset.tone;
  const info = TONE_INFO[tone];
  if (!info) return;
  if (!pop) {
    pop = el('div', { id: 'tone-pop', role: 'status' });
    document.body.append(pop);
  }
  pop.replaceChildren(
    el('span', { class: 'pop-head' },
      el('span', { lang: 'vi', class: 'pop-mark', 'data-tone': tone }, info.mark),
      el('strong', { lang: 'vi' }, tone),
      el('span', {}, info.desc),
    ),
    el('span', { class: 'pop-how' }, info.how),
  );
  pop.hidden = false;
  popFor = syl;
  const r = syl.getBoundingClientRect();
  const w = pop.offsetWidth;
  const maxLeft = document.documentElement.clientWidth - w - 8;
  const left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, maxLeft));
  pop.style.left = `${left + window.scrollX}px`;
  pop.style.top = `${r.bottom + window.scrollY + 6}px`;
}

export function initTonePopover() {
  document.addEventListener('click', (e) => {
    const syl = e.target.closest?.('.syl');
    // Skip syllables inside buttons/links/labels: there the click means something else.
    if (!syl || syl.closest('button, a, label, [data-no-pop]')) {
      if (!e.target.closest?.('#tone-pop')) hidePop();
      return;
    }
    if (popFor === syl) hidePop();
    else showPop(syl);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hidePop(); });
  window.addEventListener('resize', hidePop);
  window.addEventListener('hashchange', hidePop);
}

export const REGION_LABELS = { all: 'All regions', north: 'North', central: 'Central', south: 'South' };
