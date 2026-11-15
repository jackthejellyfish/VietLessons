// Match pairs. { pairs: [[left, right], ...], leftLang?, rightLang? }
// Tap one item on each side. Correct only if there were no mistakes.
import { el, shuffle } from '../ui.js';

export function render(container, item) {
  return new Promise((resolve) => {
    const pairs = item.pairs;
    const leftLang = item.leftLang || 'vi';
    const rightLang = item.rightLang || 'en';
    const leftOrder = shuffle(pairs.map((_, i) => i));
    let rightOrder = shuffle(pairs.map((_, i) => i));
    let mistakes = 0;
    let matched = 0;
    const sel = { left: null, right: null };
    const status = el('p', { class: 'muted small', 'aria-live': 'polite' });
    const fb = el('div', { class: 'feedback', 'aria-live': 'polite' });

    const make = (side, i, text, lang) => el('button', {
      type: 'button', class: 'match-item', lang, 'aria-pressed': 'false',
      dataset: { side, i: String(i) },
      onclick: (e) => choose(side, i, e.currentTarget),
    }, text);

    const leftCol = el('div', { class: 'match-col' }, leftOrder.map((i) => make('left', i, pairs[i][0], leftLang)));
    const rightCol = el('div', { class: 'match-col' }, rightOrder.map((i) => make('right', i, pairs[i][1], rightLang)));

    function choose(side, i, btn) {
      const prev = sel[side];
      if (prev) prev.btn.setAttribute('aria-pressed', 'false');
      if (prev?.i === i) { sel[side] = null; return; } // tap again to deselect
      sel[side] = { i, btn };
      btn.setAttribute('aria-pressed', 'true');
      if (!sel.left || !sel.right) return;

      const { left, right } = sel;
      sel.left = sel.right = null;
      left.btn.setAttribute('aria-pressed', 'false');
      right.btn.setAttribute('aria-pressed', 'false');

      // Compare by text, so two pairs with the same English both work.
      if (pairs[left.i][1] === pairs[right.i][1]) {
        matched++;
        for (const b of [left.btn, right.btn]) {
          b.disabled = true;
          b.classList.add('is-matched');
          b.prepend(el('span', { class: 'match-num' }, String(matched)));
        }
        status.textContent = `Matched: ${pairs[left.i][0]} = ${pairs[right.i][1]}`;
        if (matched === pairs.length) finish();
      } else {
        mistakes++;
        status.textContent = `Not a pair. Mistakes: ${mistakes}`;
        for (const b of [left.btn, right.btn]) {
          b.classList.add('is-wrong');
          setTimeout(() => b.classList.remove('is-wrong'), 600);
        }
      }
    }

    function finish() {
      const correct = mistakes === 0;
      fb.replaceChildren(el('p', { class: correct ? 'ok-text' : 'warn-text' },
        correct ? '✓ All matched, no mistakes.' : `All matched, with ${mistakes} ${mistakes === 1 ? 'mistake' : 'mistakes'}. Counts as wrong.`));
      resolve({ correct });
    }

    container.append(
      el('p', { class: 'prompt' }, 'Match the pairs: tap one on each side.'),
      el('div', { class: 'match-grid' }, leftCol, rightCol),
      status,
      fb,
    );
  });
}
