// Practice: pick a source and type, run a session. Also "Review bank" flip cards.
import { el, renderVi, toast, shuffle } from '../ui.js';
import { loadAllLessons, knownForms } from '../content.js';
import { getBank, getProgress, getSettings, updateEntry, setDaily, splitNote, getSaved, removeSaved } from '../store.js';
import { runSet, scoreText, summarize, saveToggle, TYPE_LABELS } from '../exercises/index.js';
import * as writingEx from '../exercises/writing.js';
import { fromLessons, fromBank, writingFromLessons, writingFromBank } from '../practice-gen.js';

const TYPES = [['quiz', 'Quiz'], ['tone', 'Tones'], ['gap', 'Gaps'], ['translate', 'Translate'], ['writing', 'Writing']];
// Remembered while the app is open.
const choice = { source: 'lessons', type: 'quiz', n: 5, reviewWhich: 'all' };

export async function render(container) {
  const progress = getProgress();
  const doneIds = new Set(Object.keys(progress.lessons).filter((id) => progress.lessons[id].done));
  const lessons = (await loadAllLessons()).filter((l) => doneIds.has(l.id));
  const bank = getBank();
  if (choice.source === 'lessons' && !lessons.length && bank.length) choice.source = 'bank';

  const session = el('div', { class: 'card session', hidden: true });
  const msg = el('p', { class: 'warn-text', 'aria-live': 'polite' });

  const radio = (name, value, label, checked, onchange) => el('label', { class: 'pill' },
    el('input', { type: 'radio', name, value, checked, onchange: () => { msg.textContent = ''; onchange(); } }), ' ', label);

  const chooser = el('section', { class: 'card stack' },
    el('div', { class: 'pills', role: 'radiogroup', 'aria-label': 'From' },
      radio('source', 'lessons', `Lessons (${lessons.length})`, choice.source === 'lessons', () => { choice.source = 'lessons'; }),
      radio('source', 'bank', `Bank (${bank.length})`, choice.source === 'bank', () => { choice.source = 'bank'; }),
    ),
    el('div', { class: 'pills', role: 'radiogroup', 'aria-label': 'Type' },
      TYPES.map(([v, label]) => radio('ptype', v, label, choice.type === v, () => { choice.type = v; })),
    ),
    el('div', { class: 'row' },
      el('select', { id: 'p-n', class: 'select-inline', 'aria-label': 'Number of questions', value: String(choice.n), onchange: (e) => { choice.n = Number(e.target.value); } },
        ['5', '10', '20'].map((n) => el('option', { value: n }, n))),
      el('button', { class: 'btn', type: 'button', onclick: start }, 'Start'),
    ),
    msg,
  );

  const reviewMsg = el('p', { class: 'warn-text', 'aria-live': 'polite' });
  const review = el('section', { class: 'card stack-sm' },
    el('h2', {}, 'Review bank'),
    el('div', { class: 'row' },
      el('select', { id: 'r-which', class: 'select-inline', 'aria-label': 'Which cards', value: choice.reviewWhich, onchange: (e) => { choice.reviewWhich = e.target.value; } },
        el('option', { value: 'all' }, `All (${bank.length})`),
        el('option', { value: 'shaky' }, `Shaky (${bank.filter((e) => e.shaky).length})`)),
      el('button', { class: 'btn', type: 'button', onclick: startReview }, 'Start'),
    ),
    reviewMsg,
  );

  // ---------- My test: questions I've starred ----------
  const saved = getSaved();
  const testCount = el('span', { class: 'muted count' }, String(saved.length));
  const testList = el('ul', { class: 'saved-list' }, saved.map((s) => el('li', {},
    el('span', { class: 'badge' }, TYPE_LABELS[s.item.type] ?? s.item.type),
    el('span', { class: 'saved-text', lang: 'vi' }, summarize(s.item)),
    el('button', {
      type: 'button', class: 'icon-btn icon-danger', title: 'Remove', 'aria-label': 'Remove',
      onclick: (e) => {
        removeSaved(s.key);
        e.currentTarget.closest('li').remove();
        testCount.textContent = String(getSaved().length);
      },
    }, '×'))));
  const myTest = el('section', { class: 'card stack-sm' },
    el('h2', {}, 'My test ', testCount),
    saved.length
      ? el('div', { class: 'row' },
          el('select', { class: 'select-inline', 'aria-label': 'Number of questions', value: String(choice.testN ?? 10), onchange: (e) => { choice.testN = Number(e.target.value); } },
            ['5', '10', '20'].map((n) => el('option', { value: n }, n)), el('option', { value: '0' }, 'All')),
          el('button', { class: 'btn', type: 'button', onclick: startTest }, 'Start'))
      : el('p', { class: 'muted' }, 'Tap ☆ on any question to add it.'),
    saved.length > 0 && el('details', { class: 'saved-details' }, el('summary', {}, 'Questions'), testList),
  );

  const menu = el('div', { class: 'practice-menu' }, chooser, el('div', { class: 'stack' }, myTest, review));
  container.append(el('section', { class: 'wrap stack' }, el('h1', {}, 'Practice'), menu, session));

  function openSession() {
    menu.hidden = true;
    session.hidden = false;
    session.replaceChildren();
  }
  function closeSession() {
    // Counts may have changed (shaky flags), so redraw the page.
    container.replaceChildren();
    render(container);
  }
  const endButtons = (again) => el('div', { class: 'row' },
    el('button', { class: 'btn', type: 'button', onclick: again }, 'Again'),
    el('button', { class: 'btn btn-secondary', type: 'button', onclick: closeSession }, 'Back'),
  );

  async function startTest() {
    const all = shuffle(getSaved().map((s) => s.item));
    const n = choice.testN ?? 10;
    const items = n ? all.slice(0, n) : all;
    if (!items.length) return;
    openSession();
    const area = el('div');
    session.append(el('button', { class: 'icon-btn stop-btn', type: 'button', 'aria-label': 'Stop', title: 'Stop', onclick: closeSession }, '×'), area);
    const r = await runSet(area, items, { gradeMode: getSettings().gradeMode, from: 'my-test' });
    if (!area.isConnected) return;
    setDaily('practice', true);
    session.replaceChildren(el('p', { class: 'big-score' }, scoreText(r)), endButtons(startTest));
    session.querySelector('.btn').focus();
  }

  async function start() {
    const fromL = choice.source === 'lessons';
    if (fromL && !lessons.length) return msg.replaceChildren('Finish a lesson first.');
    if (!fromL && !bank.length) return msg.replaceChildren('Bank is empty.');

    if (choice.type === 'writing') {
      const w = fromL ? writingFromLessons(lessons) : writingFromBank(bank);
      if (!w) return (msg.textContent = 'Not enough material yet.');
      openSession();
      const forms = await knownForms();
      session.append(el('div', { class: 'ex-head' },
        el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Stop', title: 'Stop', onclick: closeSession }, '×'),
        saveToggle(writingEx.toItem(w), fromL ? 'practice' : 'bank')));
      await writingEx.render(session, w, { forms });
      if (!session.isConnected) return;
      setDaily('writing', true);
      session.replaceChildren(el('p', { class: 'ok-text' }, '✓ Done'), endButtons(start));
      return;
    }

    const items = fromL ? fromLessons(lessons, choice.type, choice.n) : fromBank(bank, choice.type, choice.n);
    if (!items.length) {
      msg.textContent = fromL ? 'Not enough material yet.' : 'Not enough entries with a meaning (write “Vietnamese = meaning”).';
      return;
    }
    openSession();
    const area = el('div');
    session.append(el('button', { class: 'icon-btn stop-btn', type: 'button', 'aria-label': 'Stop', title: 'Stop', onclick: closeSession }, '×'), area);
    const r = await runSet(area, items, { gradeMode: getSettings().gradeMode, from: 'practice' });
    if (!area.isConnected) return;
    setDaily('practice', true);
    session.replaceChildren(el('p', { class: 'big-score' }, scoreText(r)), endButtons(start));
    session.querySelector('.btn').focus();
  }

  function startReview() {
    const cards = shuffle(choice.reviewWhich === 'shaky' ? bank.filter((e) => e.shaky) : bank);
    if (!cards.length) return (reviewMsg.textContent = bank.length ? 'No shaky entries.' : 'Bank is empty.');
    openSession();
    let i = 0, got = 0, shaky = 0;

    const showCard = () => {
      if (i >= cards.length) {
        setDaily('practice', true);
        session.replaceChildren(el('p', { class: 'big-score' }, `${got} ✓ · ${shaky} ★`), endButtons(startReview));
        session.querySelector('.btn').focus();
        return;
      }
      const e = cards[i];
      const { front, back } = splitNote(e.text);
      const backEl = el('p', { class: 'flip-back', hidden: true }, back || '');
      const answerBtns = el('div', { class: 'row', hidden: true },
        el('button', { class: 'btn', type: 'button', onclick: () => mark(false) }, 'Got it'),
        el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => mark(true) }, 'Still shaky'),
      );
      const showBtn = el('button', {
        class: 'btn', type: 'button',
        onclick: () => {
          backEl.hidden = false;
          answerBtns.hidden = false;
          showBtn.hidden = true;
          answerBtns.querySelector('button').focus();
        },
      }, 'Show');

      session.replaceChildren(
        el('div', { class: 'row space-between' },
          el('span', { class: 'muted small' }, `${i + 1} / ${cards.length}`),
          el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Stop', title: 'Stop', onclick: closeSession }, '×')),
        el('div', { class: 'flip-card', 'aria-live': 'polite' }, renderVi(front, 'p', 'flip-vi'), backEl),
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
