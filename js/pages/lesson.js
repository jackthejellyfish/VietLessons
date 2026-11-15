// One lesson as a stepped flow: Dialogue → Key phrases → Grammar → Exercises → Writing → Summary.
import { el, renderVi, toast, applySettings, REGION_LABELS } from '../ui.js';
import { loadLesson, lessonOrder, knownForms } from '../content.js';
import { getSettings, setSettings, getBank, addEntry, recordLesson, setDaily, splitNote } from '../store.js';
import { norm } from '../vi.js';
import { runSet, scoreText } from '../exercises/index.js';
import * as writingEx from '../exercises/writing.js';

const STEPS = ['dialogue', 'phrases', 'grammar', 'exercises', 'writing', 'summary'];

export async function render(container, id) {
  let lesson;
  try {
    lesson = await loadLesson(id);
  } catch {
    container.append(el('section', { class: 'wrap stack' },
      el('h1', {}, 'Lesson not found'),
      el('a', { class: 'btn', href: '#/lessons' }, 'All lessons')));
    return;
  }
  const order = await lessonOrder();
  const nextId = order[order.indexOf(id) + 1];

  let step = 0;
  let exResult = null;   // { correct, total, score } once exercises are finished
  let writingDone = false;
  let recorded = false;

  // "+" saves straight to the bank as one note. Only on click, never automatically.
  function saveButton(item) {
    const text = `${item.vi} = ${item.en}`;
    const inBank = () => getBank().some((e) => norm(splitNote(e.text).front) === norm(item.vi));
    const btn = el('button', { type: 'button', class: 'icon-btn save-btn' });
    const draw = () => {
      const has = inBank();
      btn.textContent = has ? '✓' : '+';
      btn.disabled = has;
      btn.title = has ? 'In your bank' : 'Save to bank';
      btn.setAttribute('aria-label', btn.title);
    };
    btn.addEventListener('click', () => {
      if (!addEntry(text)) return toast("Couldn't save.", 'error');
      toast('Saved to bank.', 'ok', 1800);
      draw();
    });
    draw();
    return btn;
  }

  const enOpt = (text) => el('p', { class: 'en-opt' }, text);
  const note = (text) => text && el('p', { class: 'note' }, text);
  const heading = (text) => el('h2', { tabindex: '-1', class: 'step-h' }, text);

  const steps = {
    dialogue(body) {
      body.append(
        heading(lesson.dialogue.title),
        el('ol', { class: 'dialogue' }, lesson.dialogue.lines.map((line) =>
          el('li', { class: 'line' },
            el('div', { class: 'line-head' }, el('span', { class: 'who' }, line.who), saveButton(line)),
            renderVi(line.vi, 'p', 'vi-main'),
            enOpt(line.en),
            note(line.note),
          ))),
      );
    },

    phrases(body) {
      body.append(
        heading('Key phrases'),
        el('ul', { class: 'phrases' }, lesson.phrases.map((p) =>
          el('li', { class: 'line' },
            el('div', { class: 'line-head' },
              el('span', { class: 'meta' },
                p.register !== 'neutral' && el('span', { class: 'badge' }, p.register),
                p.region !== 'all' && el('span', { class: 'badge badge-region' }, REGION_LABELS[p.region])),
              saveButton(p)),
            renderVi(p.vi, 'p', 'vi-main'),
            p.standard && el('p', { class: 'standard' }, '= ', renderVi(p.standard)),
            enOpt(p.en),
            note(p.note),
          ))),
      );
    },

    grammar(body) {
      const g = lesson.grammar;
      body.append(
        heading(g.title),
        el('p', { class: 'explain' }, g.explain),
        el('ul', { class: 'examples' }, g.examples.map((ex) =>
          el('li', {}, renderVi(ex.vi, 'p', 'vi-main vi-example'), enOpt(ex.en)))),
      );
    },

    exercises(body) {
      body.append(heading('Exercises'));
      const area = el('div', { class: 'card' });
      body.append(area);
      if (exResult) return showScore(area);
      runSet(area, lesson.exercises, { gradeMode: getSettings().gradeMode, lessonId: id }).then((r) => {
        if (!area.isConnected) return; // navigated away mid-way
        exResult = r;
        showScore(area);
        updateNav();
        next.focus();
      });
    },

    async writing(body) {
      body.append(heading('Writing'));
      if (writingDone) {
        body.append(el('p', { class: 'ok-text' }, '✓ Done'),
          el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { writingDone = false; draw(); } }, 'Again'));
        return;
      }
      const area = el('div', { class: 'card' });
      body.append(area);
      const forms = await knownForms();
      if (!area.isConnected) return;
      writingEx.render(area, lesson.writing, { forms }).then(() => {
        writingDone = true;
        setDaily('writing', true);
        if (area.isConnected) go(step + 1);
      });
    },

    summary(body) {
      if (!recorded && exResult) {
        recordLesson(id, exResult.score);
        recorded = true;
      }
      body.append(
        heading('Done'),
        el('p', { class: 'big-score' }, exResult ? scoreText(exResult) : ''),
        el('div', { class: 'row' },
          nextId && el('a', { class: 'btn', href: `#/lesson/${nextId}` }, 'Next lesson'),
          el('a', { class: nextId ? 'btn btn-secondary' : 'btn', href: '#/lessons' }, 'All lessons'),
          el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { exResult = null; recorded = false; go(3); } }, 'Redo exercises'),
        ),
      );
    },
  };

  function showScore(area) {
    area.replaceChildren(
      el('p', { class: 'big-score' }, scoreText(exResult)),
      el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { exResult = null; draw(); } }, 'Redo'),
    );
  }

  // ---------- Frame ----------
  const bar = el('div', { class: 'bar', role: 'progressbar', 'aria-label': 'Lesson progress', 'aria-valuemin': '1', 'aria-valuemax': String(STEPS.length) }, el('span'));
  const body = el('div', { class: 'step-body stack' });
  const back = el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => go(step - 1) }, 'Back');
  const next = el('button', { class: 'btn', type: 'button', onclick: () => go(step + 1) }, 'Next');
  const nav = el('div', { class: 'row step-nav' }, back, next);

  const enBtn = el('button', { class: 'btn btn-small btn-secondary', type: 'button' });
  const drawEn = () => {
    const on = getSettings().showEnglish;
    enBtn.textContent = on ? 'Hide English' : 'Show English';
    enBtn.setAttribute('aria-pressed', String(!on));
  };
  enBtn.addEventListener('click', () => {
    setSettings({ showEnglish: !getSettings().showEnglish });
    applySettings();
    drawEn();
  });
  drawEn();

  function updateNav() {
    const name = STEPS[step];
    back.disabled = step === 0;
    nav.hidden = name === 'summary';
    next.disabled = name === 'exercises' && !exResult;
    next.textContent = name === 'writing' && !writingDone ? 'Skip' : 'Next';
  }

  function go(i) {
    step = Math.max(0, Math.min(STEPS.length - 1, i));
    draw();
  }

  function draw() {
    bar.setAttribute('aria-valuenow', String(step + 1));
    bar.firstChild.style.width = `${((step + 1) / STEPS.length) * 100}%`;
    body.replaceChildren();
    steps[STEPS[step]](body);
    updateNav();
    body.querySelector('.step-h')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  container.append(el('article', { class: 'wrap stack lesson' },
    el('div', { class: 'lesson-head' },
      el('a', { href: '#/lessons', class: 'back-link', 'aria-label': 'All lessons' }, '←'),
      el('h1', {}, lesson.title),
    ),
    el('div', { class: 'row lesson-tools' },
      !lesson.verified && el('span', { class: 'badge badge-unverified', title: 'Not yet checked with a native speaker' }, 'unverified'),
      enBtn),
    bar,
    body,
    nav,
  ));
  draw();
}
