// Put the words in order. { en, words } — words[] is the correct order.
import { el, renderVi, shuffle } from '../ui.js';
import { norm } from '../vi.js';
import { verdict } from './common.js';

export function render(container, item) {
  return new Promise((resolve) => {
    const words = item.words;
    // Shuffle until the order differs from the answer (when that's possible).
    let order = shuffle(words.map((_, i) => i));
    for (let t = 0; t < 10 && words.length > 1 && order.every((v, i) => words[v] === words[i]); t++) {
      order = shuffle(order);
    }

    const placed = []; // indices into words, in the order I tapped them
    const answerBox = el('div', { class: 'chips answer-chips', 'aria-label': 'Your sentence', role: 'group' });
    const pool = el('div', { class: 'chips', 'aria-label': 'Words to use', role: 'group' });
    const check = el('button', { class: 'btn', type: 'button', disabled: true, onclick: grade }, 'Check');
    const reset = el('button', {
      class: 'btn btn-secondary', type: 'button',
      onclick: () => { placed.length = 0; draw(); },
    }, 'Reset');
    const fb = el('div', { class: 'feedback', 'aria-live': 'polite' });
    let locked = false;

    function draw() {
      answerBox.replaceChildren(...(placed.length
        ? placed.map((wi, pos) => el('button', {
            type: 'button', class: 'chip-word', lang: 'vi', disabled: locked,
            'aria-label': `${words[wi]}, remove`,
            onclick: () => { placed.splice(pos, 1); draw(); },
          }, words[wi]))
        : [el('span', { class: 'muted small' }, 'Tap the words below in order.')]));
      pool.replaceChildren(...order.filter((wi) => !placed.includes(wi)).map((wi) =>
        el('button', {
          type: 'button', class: 'chip-word', lang: 'vi', disabled: locked,
          onclick: () => { placed.push(wi); draw(); (pool.querySelector('button') || check).focus(); },
        }, words[wi])));
      check.disabled = locked || placed.length !== words.length;
    }

    function grade() {
      locked = true;
      const mine = placed.map((i) => words[i]).join(' ');
      const correct = norm(mine) === norm(words.join(' '));
      draw();
      reset.disabled = true;
      fb.replaceChildren(...verdict(correct,
        !correct && el('p', {}, 'Correct order: ', renderVi(words.join(' ')))));
      resolve({ correct });
    }

    container.append(
      el('p', { class: 'prompt' }, 'Put the words in order:'),
      el('p', { class: 'translate-src' }, item.en),
      answerBox,
      pool,
      el('div', { class: 'row' }, check, reset),
      fb,
    );
    draw();
  });
}
