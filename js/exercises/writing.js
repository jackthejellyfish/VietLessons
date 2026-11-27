// Free writing with self-assessment. { prompt, model, hint? }
// ctx.forms: Map from knownForms(), used to flag words that look like a known
// word with marks missing or wrong (loaded here if not passed in).
// There's no automatic score: the result is { ungraded: true, ... }.
import { el, renderVi } from '../ui.js';
import { nfc, didYouMean } from '../vi.js';
import { knownForms } from '../content.js';

const CHECKS = ['Pronouns', 'Particles', 'Tones'];

// A lesson's writing block as a runnable exercise item (for My test).
// Built field by field so the same prompt always gives the same saved key.
export function toItem(w) {
  const item = { type: 'writing', prompt: w.prompt, model: w.model };
  if (w.hint) item.hint = w.hint;
  return item;
}

export function render(container, writing, ctx = {}) {
  const formsReady = ctx.forms ? Promise.resolve(ctx.forms) : knownForms().catch(() => new Map());
  return new Promise((resolve) => {
    const area = el('textarea', {
      id: 'writing-text', lang: 'vi', rows: 4, class: 'vi-input writing-input', 'aria-label': 'Your Vietnamese',
      autocapitalize: 'sentences', autocorrect: 'off', spellcheck: 'false',
    });
    const result = el('div', { class: 'stack', hidden: true, tabindex: '-1' });
    const msg = el('p', { class: 'muted small', 'aria-live': 'polite' });

    const form = el('form', { class: 'stack-sm' },
      el('p', { class: 'prompt' }, writing.prompt),
      writing.hint && el('details', {},
        el('summary', {}, 'Hint'),
        el('p', { class: 'muted' }, writing.hint)),
      area,
      el('div', { class: 'row' }, el('button', { class: 'btn', type: 'submit' }, 'Check'), msg),
    );

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = nfc(area.value).trim();
      if (!text) { msg.textContent = 'Write something first.'; area.focus(); return; }
      msg.textContent = '';
      area.value = text;
      formsReady.then((forms) => showResult(text, forms));
    });

    function showResult(text, forms) {
      // Wrap each syllable, then flag the ones that look like a known word with wrong marks.
      const mine = renderVi(text, 'p', 'writing-out');
      const flags = [];
      for (const syl of mine.querySelectorAll('.syl')) {
        const guesses = didYouMean(syl.textContent, forms);
        if (guesses.length) {
          syl.classList.add('flagged');
          syl.title = `Did you mean ${guesses.join(' or ')}?`;
          flags.push([syl.textContent.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''), guesses]);
        }
      }

      // Words that look like a known word with marks missing or different.
      const flagList = flags.length > 0 && el('ul', { class: 'flags' }, flags.map(([w, g]) => el('li', { lang: 'vi' },
        w, ' → ', ...g.flatMap((x, i) => [i ? ' / ' : '', el('strong', {}, x)]), '?')));

      const boxes = CHECKS.map((c, i) => el('label', { class: 'check' },
        el('input', { type: 'checkbox', id: `wcheck-${i}` }), ' ', c));

      result.replaceChildren(...[
        el('div', { class: 'grid-2' },
          el('div', { class: 'card card-flat' }, el('h3', {}, 'Yours'), mine),
          el('div', { class: 'card card-flat' }, el('h3', {}, 'Model'), renderVi(writing.model, 'p', 'writing-out')),
        ),
        flagList,
        el('fieldset', { class: 'self-check' }, el('legend', { class: 'sr-only' }, 'Check yourself'), boxes),
        el('div', { class: 'row' },
          el('button', {
            class: 'btn', type: 'button',
            onclick: () => {
              result.querySelectorAll('button').forEach((b) => (b.disabled = true));
              resolve({ done: true, ungraded: true, text, checks: boxes.map((b) => b.querySelector('input').checked) });
            },
          }, 'Done'),
          el('button', {
            class: 'btn btn-secondary', type: 'button',
            onclick: () => { result.hidden = true; form.hidden = false; area.focus(); },
          }, 'Edit'),
        ),
      ].filter(Boolean));
      form.hidden = true;
      result.hidden = false;
      result.focus();
    }

    container.append(form, result);
  });
}
