// Practice: pick a source and type, run a session. Also "Review bank" flip cards.
import { el, renderVi, toast, shuffle } from '../ui.js';
import { loadAllLessons, knownForms } from '../content.js';
import { getBank, getProgress, getSettings, updateEntry, setDaily } from '../store.js';
import { runSet, scoreText } from '../exercises/index.js';
import * as writingEx from '../exercises/writing.js';
import { fromLessons, fromBank, writingFromLessons, writingFromBank } from '../practice-gen.js';

const TYPES = [
  ['quiz', 'Quiz'],
  ['tone', 'Tone ID'],
  ['gap', 'Fill the gap'],
  ['translate', 'Translate'],
  ['writing', 'Writing'],
];
// Remembered while the app is open.
const choice = { source: 'lessons', type: 'quiz', n: 5, reviewWhich: 'all' };

export async function render(container) {
  const progress = getProgress();
  const doneIds = new Set(Object.keys(progress.lessons).filter((id) => progress.lessons[id].done));
  const lessons = (await loadAllLessons()).filter((l) => doneIds.has(l.id));
  const bank = getBank();
  if (choice.source === 'lessons' && !lessons.length && bank.length) choice.source = 'bank';

  const session = el('div', { class: 'card', hidden: true });
  const msg = el('p', { class: 'warn-text', 'aria-live': 'polite' });

  const radio = (name, value, label, checked, onchange) => el('label', { class: 'pill' },
    el('input', { type: 'radio', name, value, checked, onchange }), ' ', label);

  const chooser = el('section', { class: 'card stack' },
    el('h2', {}, 'Practice'),
    el('fieldset', { class: 'plain' },
      el('legend', {}, 'From'),
      el('div', { class: 'pills' },
        radio('source', 'lessons', `Completed lessons (${lessons.length})`, choice.source === 'lessons', () => { choice.source = 'lessons'; msg.textContent = ''; }),
        radio('source', 'bank', `My bank (${bank.length})`, choice.source === 'bank', () => { choice.source = 'bank'; msg.textContent = ''; }),
      ),
    ),
    el('fieldset', { class: 'plain' },
      el('legend', {}, 'Type'),
      el('div', { class: 'pills' },
        TYPES.map(([v, label]) => radio('ptype', v, label, choice.type === v, () => { choice.type = v; msg.textContent = ''; })),
      ),
    ),
    el('div', { class: 'row' },
      el('label', { for: 'p-n' }, 'Questions'),
      el('select', { id: 'p-n', class: 'select-inline', value: String(choice.n), onchange: (e) => { choice.n = Number(e.target.value); } },
        ['5', '10', '20'].map((n) => el('option', { value: n }, n))),
      el('button', { class: 'btn', type: 'button', onclick: start }, 'Start'),
    ),
    msg,
  );

  const reviewMsg = el('p', { class: 'warn-text', 'aria-live': 'polite' });
  const review = el('section', { class: 'card stack' },
    el('h2', {}, 'Review bank'),
    el('p', { class: 'muted' }, 'Flip cards. “Still shaky” flags an entry so it comes up first in bank practice. No scheduling.'),
    el('div', { class: 'row' },
      el('label', { for: 'r-which' }, 'Cards'),
      el('select', { id: 'r-which', class: 'select-inline', value: choice.reviewWhich, onchange: (e) => { choice.reviewWhich = e.target.value; } },
        el('option', { value: 'all' }, `All (${bank.length})`),
        el('option', { value: 'shaky' }, `Only shaky (${bank.filter((e) => e.shaky).length})`)),
      el('button', { class: 'btn', type: 'button', onclick: startReview }, 'Start review'),
    ),
    reviewMsg,
  );

  const menu = el('div', { class: 'stack' }, chooser, review);
  container.append(el('section', { class: 'wrap stack' }, el('h1', {}, 'Practice'), menu, session));

  function openSession() {
    menu.hidden = true;
    session.hidden = false;
    session.replaceChildren();
  }
  function closeSession() {
    session.hidden = true;
    menu.hidden = false;
    // Counts may have changed (shaky flags), so redraw the page.
    container.replaceChildren();
    render(container);
  }
  const endButtons = (again) => el('div', { class: 'row' },
    el('button', { class: 'btn', type: 'button', onclick: again }, 'Again'),
    el('button', { class: 'btn btn-secondary', type: 'button', onclick: closeSession }, 'Back to practice'),
  );

  async function start() {
    const fromL = choice.source === 'lessons';
    if (fromL && !lessons.length) {
      msg.replaceChildren('Finish a lesson first. ', el('a', { href: '#/lessons' }, 'Go to lessons'));
      return;
    }
    if (!fromL && !bank.length) {
      msg.replaceChildren('Your bank is empty. ', el('a', { href: '#/bank' }, 'Add some entries'));
      return;
    }

    if (choice.type === 'writing') {
      const w = fromL ? writingFromLessons(lessons) : writingFromBank(bank);
      openSession();
      session.append(el('p', { class: 'muted' }, 'Loading…'));
      const forms = await knownForms();
      session.replaceChildren();
      await writingEx.render(session, w, { forms });
      setDaily('writing', true);
      toast('Writing done. Ticked off for today.', 'ok');
      session.replaceChildren(el('p', { class: 'ok-text' }, '✓ Writing done.'), endButtons(start));
      return;
    }

    const items = fromL ? fromLessons(lessons, choice.type, choice.n) : fromBank(bank, choice.type, choice.n);
    if (!items.length) {
      msg.textContent = choice.type === 'quiz' && !fromL
        ? 'A bank quiz needs at least 3 entries.'
        : 'Not enough material for this type yet.';
      return;
    }
    openSession();
    const stop = el('button', { class: 'btn btn-small btn-secondary stop-btn', type: 'button', onclick: closeSession }, 'Stop');
    const area = el('div');
    session.append(stop, area);
    const r = await runSet(area, items, { gradeMode: getSettings().gradeMode });
    if (!area.isConnected) return;
    setDaily('practice', true);
    session.replaceChildren(
      el('h2', {}, 'Done'),
      el('p', { class: 'big-score' }, scoreText(r)),
      endButtons(start),
    );
    session.querySelector('.btn').focus();
  }

  function startReview() {
    const cards = shuffle(choice.reviewWhich === 'shaky' ? bank.filter((e) => e.shaky) : bank);
    if (!cards.length) {
      if (bank.length) reviewMsg.textContent = 'No shaky entries. Nice.';
      else reviewMsg.replaceChildren('Your bank is empty. ', el('a', { href: '#/bank' }, 'Add some entries'));
      return;
    }
    openSession();
    let i = 0, got = 0, shaky = 0;

    const showCard = () => {
      if (i >= cards.length) {
        setDaily('practice', true);
        session.replaceChildren(
          el('h2', {}, 'Review done'),
          el('p', {}, `${got} got it, ${shaky} still shaky.`),
          endButtons(startReview),
        );
        session.querySelector('.btn').focus();
        return;
      }
      const e = cards[i];
      const back = el('div', { class: 'flip-back', hidden: true },
        el('p', { class: 'flip-en' }, e.en),
        e.note && el('p', { class: 'note' }, e.note),
        e.tags.length > 0 && el('p', { class: 'muted small' }, e.tags.map((t) => '#' + t).join(' ')),
      );
      const answerBtns = el('div', { class: 'row', hidden: true },
        el('button', { class: 'btn', type: 'button', onclick: () => mark(false) }, 'Got it'),
        el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => mark(true) }, 'Still shaky'),
      );
      const showBtn = el('button', {
        class: 'btn', type: 'button',
        onclick: () => {
          back.hidden = false;
          answerBtns.hidden = false;
          showBtn.hidden = true;
          answerBtns.querySelector('button').focus();
        },
      }, 'Show answer');

      session.replaceChildren(
        el('div', { class: 'row space-between' },
          el('p', { class: 'muted small' }, `Card ${i + 1} of ${cards.length}`),
          el('button', { class: 'btn btn-small btn-secondary', type: 'button', onclick: closeSession }, 'Stop')),
        el('div', { class: 'flip-card', 'aria-live': 'polite' },
          renderVi(e.vi, 'p', 'vi-big flip-vi'),
          e.shaky && el('span', { class: 'badge badge-shaky' }, 'shaky'),
          back),
        el('div', { class: 'row' }, showBtn),
        answerBtns,
      );
      showBtn.focus();

      function mark(isShaky) {
        if (!updateEntry(e.id, { shaky: isShaky })) toast("Couldn't save.", 'error');
        if (isShaky) shaky++; else got++;
        i++;
        showCard();
      }
    };
    showCard();
  }
}
