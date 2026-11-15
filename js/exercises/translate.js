// Translate. { direction: "en-vi" | "vi-en", prompt, answers }
import { el, renderVi } from '../ui.js';
import { answerInput, gradeOnSubmit } from './common.js';

export function render(container, item, ctx) {
  const toVi = item.direction !== 'vi-en';
  const input = answerInput({
    lang: toVi ? 'vi' : 'en', 'aria-label': toVi ? 'Your Vietnamese' : 'Your English',
    class: `answer-input ${toVi ? 'vi-input' : ''}`,
  });
  const fb = el('div', { class: 'feedback', 'aria-live': 'polite' });

  const form = el('form', { class: 'stack-sm' },
    el('p', { class: 'prompt' }, toVi ? 'Say it in Vietnamese:' : 'What does this mean in English?'),
    toVi ? el('p', { class: 'translate-src' }, item.prompt) : renderVi(item.prompt, 'p', 'vi-big'),
    el('div', { class: 'answer-row' },
      input,
      el('button', { class: 'btn', type: 'submit' }, 'Check'),
    ),
  );
  container.append(form, fb);
  requestAnimationFrame(() => input.focus());

  return gradeOnSubmit(form, input, fb, {
    accepted: item.answers,
    // English answers: tone handling is irrelevant, plain comparison.
    mode: toVi ? ctx.gradeMode : 'strict',
    lang: toVi ? 'vi' : 'en',
    onGraded: (res) => {
      // English can be phrased many ways, so let me overrule a "wrong" here.
      // The runner reads res.correct when I press Next.
      if (!toVi && !res.correct) {
        const btn = el('button', {
          type: 'button', class: 'btn btn-small btn-secondary',
          onclick: () => {
            res.correct = true;
            btn.replaceWith(el('p', { class: 'ok-text' }, '✓ Counted as correct.'));
          },
        }, 'My answer means the same: count it');
        fb.append(btn);
      }
    },
  });
}
