// Exercise registry and a runner that steps through a list of exercises.
import { el } from '../ui.js';
import * as choose from './choose.js';
import * as gap from './gap.js';
import * as reorder from './reorder.js';
import * as match from './match.js';
import * as translate from './translate.js';
import * as tone from './tone.js';

export const TYPES = { choose, gap, reorder, match, translate, tone };

// Each module's render() returns a Promise that resolves once I've answered.
export function renderExercise(container, item, ctx) {
  const mod = TYPES[item.type];
  if (!mod) {
    container.append(el('p', { class: 'error-text' }, `Unknown exercise type "${item.type}". Skipped.`));
    return Promise.resolve({ correct: false, skipped: true });
  }
  return mod.render(container, item, ctx);
}

// Run exercises one at a time. Resolves with { correct, total, score, results }.
export async function runSet(container, items, ctx) {
  const results = [];
  for (let i = 0; i < items.length; i++) {
    const area = el('div', { class: 'exercise' });
    const bar = el('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(items.length), 'aria-valuenow': String(i), 'aria-label': 'Exercises done' },
      el('span', { style: `width: ${(i / items.length) * 100}%` }));
    container.replaceChildren(
      el('p', { class: 'muted small ex-count' }, `Question ${i + 1} of ${items.length}`),
      bar,
      area,
    );
    const res = await renderExercise(area, items[i], ctx);

    const next = el('button', { class: 'btn', type: 'button' }, i === items.length - 1 ? 'See results' : 'Next');
    area.append(el('div', { class: 'row ex-next' }, next));
    next.focus();
    await new Promise((r) => next.addEventListener('click', r, { once: true }));
    // Read res.correct now: some exercises let me overrule the grade before moving on.
    if (!res.skipped) results.push({ item: items[i], correct: !!res.correct, tonesOff: !!res.tonesOff });
  }
  const correct = results.filter((r) => r.correct).length;
  const total = results.length;
  return { correct, total, score: total ? correct / total : 1, results };
}

// "4 of 5 (80%)"
export function scoreText({ correct, total }) {
  return `${correct} of ${total} (${total ? Math.round((correct / total) * 100) : 100}%)`;
}
