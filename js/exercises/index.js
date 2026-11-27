// Exercise registry and a runner that steps through a list of exercises.
import { el, toast } from '../ui.js';
import { isSaved, toggleSaved } from '../store.js';
import * as choose from './choose.js';
import * as gap from './gap.js';
import * as reorder from './reorder.js';
import * as match from './match.js';
import * as translate from './translate.js';
import * as tone from './tone.js';
import * as writing from './writing.js';

export const TYPES = { choose, gap, reorder, match, translate, tone, writing };

// Each module's render() returns a Promise that resolves once I've answered.
export function renderExercise(container, item, ctx) {
  const mod = TYPES[item.type];
  if (!mod) {
    container.append(el('p', { class: 'error-text' }, `Unknown exercise type "${item.type}". Skipped.`));
    return Promise.resolve({ correct: false, skipped: true });
  }
  return mod.render(container, item, ctx);
}

// ☆ / ★ toggle: adds the question to (or removes it from) My test.
export function saveToggle(item, from = '') {
  const btn = el('button', { type: 'button', class: 'save-q' });
  const draw = (on) => {
    btn.replaceChildren(
      el('span', { class: 'save-q-star', 'aria-hidden': 'true' }, on ? '★' : '☆'),
      el('span', {}, on ? 'In My test' : 'Add to My test'));
    btn.setAttribute('aria-pressed', String(on));
    btn.title = on ? 'Tap to remove from My test' : 'Add this question to My test';
  };
  btn.addEventListener('click', () => {
    const now = toggleSaved(item, from);
    if (now === null) return toast("Couldn't save.", 'error');
    draw(now);
    toast(now ? 'Added to My test.' : 'Removed from My test.', 'ok', 1500);
  });
  draw(isSaved(item));
  return btn;
}

// Run exercises one at a time. Resolves with { correct, total, score, results, written }.
// ctx.from labels where the questions came from (lesson id, "practice", …).
// Writing is self-checked, so it's counted in `written`, not in the score.
export async function runSet(container, items, ctx) {
  const results = [];
  let written = 0;
  for (let i = 0; i < items.length; i++) {
    const area = el('div', { class: 'exercise' });
    const bar = el('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(items.length), 'aria-valuenow': String(i), 'aria-label': 'Exercises done' },
      el('span', { style: `width: ${(i / items.length) * 100}%` }));
    container.replaceChildren(
      el('div', { class: 'ex-head' },
        el('p', { class: 'muted small ex-count' }, `${i + 1} / ${items.length}`),
        TYPES[items[i].type] && saveToggle(items[i], ctx.from ?? ctx.lessonId ?? '')),
      bar,
      area,
    );
    const res = await renderExercise(area, items[i], ctx);
    if (res.ungraded) { written++; continue; } // its own Done button already moved on

    const next = el('button', { class: 'btn', type: 'button' }, i === items.length - 1 ? 'Finish' : 'Next');
    area.append(el('div', { class: 'row ex-next' }, next));
    next.focus();
    await new Promise((r) => next.addEventListener('click', r, { once: true }));
    // Read res.correct now: some exercises let me overrule the grade before moving on.
    if (!res.skipped) results.push({ item: items[i], correct: !!res.correct, tonesOff: !!res.tonesOff });
  }
  const correct = results.filter((r) => r.correct).length;
  const total = results.length;
  return { correct, total, score: total ? correct / total : 1, results, written };
}

// One-line description of a question, for the My test list.
export function summarize(item) {
  switch (item.type) {
    case 'choose': return item.vi ? `${item.vi} · ${item.prompt}` : item.prompt;
    case 'gap': return item.text;
    case 'translate': return item.prompt;
    case 'reorder': return `${item.words.join(' ')}`;
    case 'match': return item.pairs.map((p) => p[0]).join(' · ');
    case 'tone': return item.ask === 'pick-the-word' ? `${item.tone}: ${item.options.join(' / ')}` : item.word;
    case 'writing': return item.prompt;
    default: return item.type;
  }
}

export const TYPE_LABELS = { choose: 'Quiz', gap: 'Gap', translate: 'Translate', reorder: 'Order', match: 'Match', tone: 'Tone', writing: 'Writing' };

// "4 of 5 (80%)", plus "· 2 written" when there was writing in the set.
export function scoreText({ correct, total, written = 0 }) {
  const w = written ? `${written} written` : '';
  if (!total) return w || '0 of 0';
  return `${correct} of ${total} (${Math.round((correct / total) * 100)}%)${w ? ` · ${w}` : ''}`;
}
