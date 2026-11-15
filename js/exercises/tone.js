// Tone exercises.
//   { ask: "name-the-tone", word: "má" }
//   { ask: "pick-the-word", tone: "hỏi", options: ["ma", "mả", "mã"] }
// Words are shown with plainVi (no tone colours) so the answer isn't given away.
import { el, plainVi } from '../ui.js';
import { toneOf, TONES, TONE_INFO } from '../vi.js';
import { verdict } from './common.js';

const label = (t) => `${t} (${TONE_INFO[t].mark})`;

export function render(container, item) {
  return item.ask === 'pick-the-word' ? pickWord(container, item) : nameTone(container, item);
}

function nameTone(container, item) {
  return new Promise((resolve) => {
    const answer = toneOf(item.word);
    const fb = el('div', { class: 'feedback', 'aria-live': 'polite' });
    const buttons = TONES.map((t) => el('button', {
      type: 'button', class: 'option', lang: 'vi', onclick: () => pick(t),
    }, label(t)));

    container.append(
      el('p', { class: 'prompt' }, 'Which tone is this?'),
      plainVi(item.word, 'p', 'tone-word'),
      el('div', { class: 'options options-grid', role: 'group', 'aria-label': 'Tones' }, buttons),
      fb,
    );

    function pick(t) {
      const correct = t === answer;
      buttons.forEach((b, i) => {
        b.disabled = true;
        if (TONES[i] === answer) { b.classList.add('is-right'); b.prepend('✓ '); }
        else if (TONES[i] === t) { b.classList.add('is-wrong'); b.prepend('✗ '); }
      });
      fb.replaceChildren(...verdict(correct,
        el('p', {}, el('span', { lang: 'vi' }, item.word), ` is ${answer}: ${TONE_INFO[answer].desc}. ${TONE_INFO[answer].how}`)));
      resolve({ correct });
    }
  });
}

function pickWord(container, item) {
  return new Promise((resolve) => {
    const fb = el('div', { class: 'feedback', 'aria-live': 'polite' });
    const buttons = item.options.map((w) => el('button', {
      type: 'button', class: 'option', lang: 'vi', onclick: () => pick(w),
    }, w));

    container.append(
      el('p', { class: 'prompt' }, 'Which word has the ',
        el('strong', { lang: 'vi' }, item.tone), ` tone (${TONE_INFO[item.tone].desc})?`),
      el('div', { class: 'options', role: 'group', 'aria-label': 'Words' }, buttons),
      fb,
    );

    function pick(w) {
      const correct = toneOf(w) === item.tone;
      buttons.forEach((b, i) => {
        b.disabled = true;
        const opt = item.options[i];
        b.append(el('span', { class: 'small muted' }, ` · ${toneOf(opt)}`));
        if (toneOf(opt) === item.tone) { b.classList.add('is-right'); b.prepend('✓ '); }
        else if (opt === w) { b.classList.add('is-wrong'); b.prepend('✗ '); }
      });
      fb.replaceChildren(...verdict(correct));
      resolve({ correct });
    }
  });
}
