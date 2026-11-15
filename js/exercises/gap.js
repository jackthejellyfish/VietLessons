// Fill the gap. { text: "Em chào ___ ạ.", en, answers, hint? }
import { el, renderVi } from '../ui.js';
import { answerInput, gradeOnSubmit } from './common.js';

export function render(container, item, ctx) {
  const [before, after = ''] = item.text.split('___');
  const longest = Math.max(...item.answers.map((a) => [...a].length));
  const input = answerInput({
    lang: 'vi', 'aria-label': 'Missing word', class: 'answer-input gap-input',
    style: `width: ${Math.max(5, longest + 3)}ch`,
  });
  const hint = item.hint && el('p', { class: 'muted small', hidden: true }, `Hint: ${item.hint}`);
  const fb = el('div', { class: 'feedback', 'aria-live': 'polite' });

  const form = el('form', { class: 'stack-sm' },
    el('p', { class: 'gap-line', lang: 'vi' }, renderVi(before.trimEnd()), ' ', input, ' ', renderVi(after.trimStart())),
    item.en && el('p', { class: 'muted' }, item.en),
    hint,
    el('div', { class: 'row' },
      el('button', { class: 'btn', type: 'submit' }, 'Check'),
      hint && el('button', {
        class: 'btn btn-secondary', type: 'button',
        onclick: (e) => { hint.hidden = false; e.currentTarget.remove(); },
      }, 'Hint'),
    ),
  );
  container.append(form, fb);
  requestAnimationFrame(() => input.focus());

  return gradeOnSubmit(form, input, fb, {
    accepted: item.answers,
    mode: ctx.gradeMode,
    showAnswer: false, // the full sentence below already shows it
    onGraded: (res) => {
      // When wrong, show the whole sentence with the right word in place.
      if (!res.correct) fb.append(renderVi(`${before}${item.answers[0]}${after}`.replace(/\s+/g, ' ').trim(), 'p', 'answer-shown'));
    },
  });
}
