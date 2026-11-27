// Small SVG progress rings for the Today page. Colours come from CSS classes,
// so light and dark mode both work.
import { el } from './ui.js';

const NS = 'http://www.w3.org/2000/svg';

function svgEl(tag, attrs) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// One arc of a circle, from `start` to `start + len` (both in % of the circle).
function arc(r, start, len, cls) {
  const c = svgEl('circle', { cx: 50, cy: 50, r, pathLength: 100, class: cls });
  c.style.strokeDasharray = `${len} ${100 - len}`;
  c.style.strokeDashoffset = String(-start);
  return c;
}

// A progress ring.
//   fraction: 0–1 for one continuous arc, or
//   segments: ['on', 'off', 'accent', …] for equal pieces with gaps (lessons in a unit, today's checklist).
// center: node(s) shown in the middle. label: accessible name.
export function ring({ fraction, segments, size = 120, width = 10, center, label, cls = '', animate = true }) {
  const r = 50 - width / 2;
  const svg = svgEl('svg', { viewBox: '0 0 100 100', width: size, height: size, 'aria-hidden': 'true', class: 'ring-svg' });
  svg.style.setProperty('--w', width);

  if (segments) {
    const gap = segments.length > 1 ? Math.min(6, 40 / segments.length) : 0;
    const len = 100 / segments.length;
    segments.forEach((s, i) => svg.append(arc(r, i * len + gap / 2, len - gap, `ring-seg ring-${s}`)));
  } else {
    const f = Math.max(0, Math.min(1, fraction || 0));
    svg.append(arc(r, 0, 100, 'ring-track'));
    if (f > 0) {
      const v = arc(r, 0, f * 100, 'ring-val');
      if (animate && !reduceMotion()) {
        v.style.strokeDasharray = '0 100';
        requestAnimationFrame(() => requestAnimationFrame(() => { v.style.strokeDasharray = `${f * 100} ${100 - f * 100}`; }));
      }
      svg.append(v);
    }
  }

  return el('div', { class: `ring ${cls}`.trim(), role: 'img', 'aria-label': label, title: label, style: `width:${size}px;height:${size}px` },
    svg, center && el('div', { class: 'ring-center' }, center));
}
