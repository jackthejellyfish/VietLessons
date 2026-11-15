// Free writing with self-assessment. { prompt, model, hint? }
// ctx.forms: Map from knownForms(), used to flag words that look like a known
// word with marks missing or wrong. There's no automatic score.
import { el, renderVi } from '../ui.js';
import { nfc, didYouMean } from '../vi.js';

const CHECKS = ['Pronouns right', 'Particle used (ạ, nhé, nha…)', 'Tones and marks checked'];

export function render(container, writing, ctx) {
  return new Promise((resolve) => {
    const area = el('textarea', {
      id: 'writing-text', lang: 'vi', rows: 4, class: 'vi-input',
      autocapitalize: 'sentences', autocorrect: 'off', spellcheck: 'false',
    });
    const result = el('div', { class: 'stack', hidden: true, tabindex: '-1' });
    const msg = el('p', { class: 'muted small', 'aria-live': 'polite' });

    const form = el('form', { class: 'stack-sm' },
      el('p', { class: 'prompt' }, writing.prompt),
      writing.hint && el('details', {},
        el('summary', {}, 'Hint'),
        el('p', { class: 'muted' }, writing.hint)),
      el('label', { for: 'writing-text', class: 'field-label' }, 'Your Vietnamese'),
      area,
      el('div', { class: 'row' }, el('button', { class: 'btn', type: 'submit' }, 'Check my writing'), msg),
    );

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = nfc(area.value).trim();
      if (!text) { msg.textContent = 'Write something first.'; area.focus(); return; }
      msg.textContent = '';
      area.value = text;
      showResult(text);
    });

    function showResult(text) {
      // Wrap each syllable, then flag the ones that look like a known word with wrong marks.
      const mine = renderVi(text, 'p', 'writing-out');
      const flags = [];
      for (const syl of mine.querySelectorAll('.syl')) {
        const guesses = didYouMean(syl.textContent, ctx.forms);
        if (guesses.length) {
          syl.classList.add('flagged');
          syl.title = `Did you mean ${guesses.join(' or ')}?`;
          flags.push([syl.textContent, guesses]);
        }
      }

      const flagList = flags.length
        ? el('div', { class: 'flags' },
            el('p', { class: 'warn-text' }, `${flags.length} ${flags.length === 1 ? 'word looks' : 'words look'} like a known word with marks missing or different:`),
            el('ul', {}, flags.map(([w, g]) => el('li', {},
              el('span', { lang: 'vi' }, w), ' → ',
              ...g.flatMap((x, i) => [i ? ' or ' : '', el('strong', { lang: 'vi' }, x)]),
              '?'))))
        : el('p', { class: 'muted small' }, 'No obvious missing marks. (This only checks words that appear in your lessons and bank.)');

      const boxes = CHECKS.map((c, i) => el('label', { class: 'check' },
        el('input', { type: 'checkbox', id: `wcheck-${i}` }), ' ', c));

      result.replaceChildren(
        el('div', { class: 'grid-2' },
          el('div', { class: 'card card-flat' }, el('h3', {}, 'Yours'), mine),
          el('div', { class: 'card card-flat' }, el('h3', {}, 'Model answer'), renderVi(writing.model, 'p', 'writing-out')),
        ),
        flagList,
        el('fieldset', { class: 'self-check' }, el('legend', {}, 'Check yourself'), boxes),
        el('div', { class: 'row' },
          el('button', {
            class: 'btn', type: 'button',
            onclick: () => {
              result.querySelectorAll('button').forEach((b) => (b.disabled = true));
              resolve({ done: true, text, checks: boxes.map((b) => b.querySelector('input').checked) });
            },
          }, 'Mark done'),
          el('button', {
            class: 'btn btn-secondary', type: 'button',
            onclick: () => { result.hidden = true; form.hidden = false; area.focus(); },
          }, 'Edit and check again'),
        ),
      );
      form.hidden = true;
      result.hidden = false;
      result.focus();
    }

    container.append(form, result);
  });
}
