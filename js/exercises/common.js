// Shared bits for typed-answer exercises: the input, grading on submit, and the diff display.
import { el, renderVi } from '../ui.js';
import { grade, diff, norm } from '../vi.js';

// Text input set up for Vietnamese typing: no autocorrect/capitalise/spellcheck.
export function answerInput(attrs = {}) {
  return el('input', {
    type: 'text', class: 'answer-input', autocomplete: 'off', autocapitalize: 'off',
    autocorrect: 'off', spellcheck: 'false', ...attrs,
  });
}

// Count of characters that aren't "same" in the diff: lower = closer.
function distance(answer, expected) {
  return diff(answer, expected)
    .filter((s) => s.status !== 'same')
    .reduce((n, s) => n + [...s.text].length, 0);
}

export function closest(answer, accepted) {
  return [...accepted].sort((a, b) => distance(answer, a) - distance(answer, b))[0];
}

// Corrected version of my answer with each kind of mistake highlighted.
export function renderDiff(answer, expected, lang = 'vi') {
  const line = el('p', { class: 'diff', lang });
  const show = (t) => (/^\s+$/.test(t) ? '␣' : t);
  for (const s of diff(answer, expected)) {
    if (s.status === 'same') line.append(s.text);
    else if (s.status === 'extra') line.append(el('del', { class: 'd-extra', title: 'You typed this; it isn\'t needed' }, show(s.text)));
    else if (s.status === 'missing') line.append(el('ins', { class: 'd-missing', title: 'Missing' }, show(s.text)));
    else line.append(el('mark', { class: `d-${s.status}`, title: `You typed "${s.typed}"` }, s.text));
  }
  return el('div', { class: 'diff-box' },
    el('p', { class: 'small muted' }, 'Your answer, corrected:'),
    line,
    el('p', { class: 'diff-legend small muted' },
      el('mark', { class: 'd-tone' }, 'à'), ' tone mark · ',
      el('mark', { class: 'd-wrong' }, 'ê'), ' wrong letter · ',
      el('ins', { class: 'd-missing' }, 'x'), ' missing · ',
      el('del', { class: 'd-extra' }, 'x'), ' extra',
    ),
  );
}

const MODE_NOTE = {
  strict: 'Tones and marks count in strict mode.',
  'tone-lenient': '',
  'ignore-marks': '',
};

// Wait for the form to be submitted (Enter or button), grade it, show feedback.
// Grading only on submit matters: Telex/VNI build letters over several keystrokes.
// Resolves with a result object { correct, tonesOff, answer }.
export function gradeOnSubmit(form, input, fb, { accepted, mode, lang = 'vi', onGraded }) {
  return new Promise((resolve) => {
    let done = false;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (done) return;
      const answer = input.value;
      if (!answer.trim()) {
        fb.replaceChildren(el('p', { class: 'muted' }, 'Type an answer first.'));
        input.focus();
        return;
      }
      done = true;
      input.readOnly = true;
      form.querySelectorAll('button').forEach((b) => (b.disabled = true));

      const g = grade(answer, accepted, mode);
      const res = { correct: g.pass, tonesOff: g.result === 'tones-off', answer };
      const best = g.matched ?? closest(answer, accepted);
      const yours = el('p', { class: 'small' }, 'You wrote: ', lang === 'vi' ? renderVi(answer) : answer);
      const parts = [];

      if (g.result === 'correct') {
        parts.push(el('p', { class: 'ok-text' }, '✓ Correct.'));
        // In ignore-marks mode a "correct" answer may still lack marks: show the real spelling.
        if (norm(answer) !== norm(best)) parts.push(el('p', {}, 'Full spelling: ', lang === 'vi' ? renderVi(best) : best));
      } else if (g.result === 'tones-off') {
        parts.push(g.pass
          ? el('p', { class: 'warn-text' }, '✓ Accepted, but the tones or marks are off.')
          : el('p', { class: 'error-text' }, `✗ Tones or marks are off. ${MODE_NOTE[mode] || ''}`));
        parts.push(yours, renderDiff(answer, best, lang));
      } else {
        parts.push(el('p', { class: 'error-text' }, '✗ Not quite.'), yours, renderDiff(answer, best, lang));
        parts.push(el('p', {}, accepted.length > 1 ? 'Accepted answers: ' : 'Answer: ',
          ...accepted.flatMap((a, i) => [i ? ' / ' : '', lang === 'vi' ? renderVi(a) : a])));
      }
      fb.replaceChildren(...parts);
      onGraded?.(res, g);
      resolve(res);
    });
  });
}

// Standard ✓/✗ line for click-to-answer exercises.
export function verdict(correct, extra) {
  return [
    el('p', { class: correct ? 'ok-text' : 'error-text' }, correct ? '✓ Correct.' : '✗ Not quite.'),
    extra,
  ].filter(Boolean); // native append() would print "undefined"
}
