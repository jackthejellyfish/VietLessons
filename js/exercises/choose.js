// Multiple choice. { prompt, vi?, options, answer, why?, optionsLang? }
import { el, renderVi } from '../ui.js';
import { verdict } from './common.js';

export function render(container, item) {
  return new Promise((resolve) => {
    const lang = item.optionsLang || 'vi';
    const fb = el('div', { class: 'feedback', 'aria-live': 'polite' });
    const buttons = item.options.map((opt, i) =>
      el('button', { type: 'button', class: 'option', lang, onclick: () => pick(i) }, opt));

    container.append(el('div', { class: 'stack-sm' },
      el('p', { class: 'prompt' }, item.prompt),
      item.vi && renderVi(item.vi, 'p', 'vi-big'),
      el('div', { class: 'options', role: 'group', 'aria-label': 'Options' }, buttons),
      fb,
    ));

    function pick(i) {
      const correct = i === item.answer;
      buttons.forEach((b, j) => {
        b.disabled = true;
        if (j === item.answer) { b.classList.add('is-right'); b.prepend('✓ '); }
        else if (j === i) { b.classList.add('is-wrong'); b.prepend('✗ '); }
      });
      fb.replaceChildren(...verdict(correct, item.why && el('p', {}, item.why)));
      resolve({ correct });
    }
  });
}
