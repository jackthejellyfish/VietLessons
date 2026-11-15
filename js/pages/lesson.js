// One lesson as a stepped flow: Dialogue → Key phrases → Grammar → Exercises → Writing → Summary.
import { el, renderVi, toast, applySettings, REGION_LABELS } from '../ui.js';
import { loadLesson, lessonOrder, knownForms } from '../content.js';
import { getSettings, setSettings, getBank, addEntry, recordLesson, setDaily, getProgress } from '../store.js';
import { norm } from '../vi.js';
import { runSet, scoreText } from '../exercises/index.js';
import * as writingEx from '../exercises/writing.js';
import { entryForm } from './bank.js';

const STEPS = [
  ['dialogue', 'Dialogue'],
  ['phrases', 'Key phrases'],
  ['grammar', 'Grammar'],
  ['exercises', 'Exercises'],
  ['writing', 'Writing'],
  ['summary', 'Summary'],
];

// Modal form to save an item to the bank, prefilled. Nothing is saved unless I press Save.
function openSaveDialog(data, onSaved) {
  const dlg = el('dialog', { class: 'dialog', 'aria-labelledby': 'save-h' });
  const form = entryForm(data, {
    submitLabel: 'Save to bank',
    onSubmit: (d, { dup }) => {
      const entry = addEntry(d);
      if (!entry) return toast("Couldn't save. Check Vietnamese and English are filled in.", 'error');
      toast(dup ? `Saved (you already had "${dup.vi}").` : `Saved "${entry.vi}" to your bank.`, dup ? 'warn' : 'ok');
      dlg.close();
      onSaved?.();
    },
    onCancel: () => dlg.close(),
  });
  dlg.append(el('h2', { id: 'save-h' }, 'Save to your bank'), form);
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
}

export async function render(container, id) {
  let lesson;
  try {
    lesson = await loadLesson(id);
  } catch {
    container.append(el('section', { class: 'wrap stack' },
      el('h1', {}, 'Lesson not found'),
      el('p', { class: 'muted' }, `There's no lesson "${id}". If you just added it, check the file name in data/lessons/ and its entry in data/units.json.`),
      el('a', { class: 'btn', href: '#/lessons' }, 'All lessons')));
    return;
  }
  const order = await lessonOrder();
  const nextId = order[order.indexOf(id) + 1];

  let step = 0;
  let exResult = null;   // { correct, total, score } once exercises are finished
  let writingDone = false;
  let recorded = false;

  // ---------- Save buttons ----------
  function saveButton(item) {
    const btn = el('button', { type: 'button', class: 'btn btn-small btn-secondary save-btn' });
    const refresh = () => {
      const has = getBank().some((e) => norm(e.vi) === norm(item.vi));
      btn.textContent = has ? 'Saved ✓' : '+ Save';
      btn.title = has ? 'Already in your bank. Click to save another copy.' : 'Save to my bank';
    };
    btn.addEventListener('click', () => openSaveDialog({
      vi: item.vi,
      en: item.en,
      note: item.standard ? `Standard: ${item.standard}. ${item.note ?? ''}`.trim() : item.note ?? '',
      region: item.region ?? 'all',
      tags: lesson.tags ?? [],
      source: `lesson ${id}`,
    }, refresh));
    refresh();
    return btn;
  }

  const enOpt = (text) => el('p', { class: 'en-opt' }, text);
  const note = (text) => text && el('p', { class: 'note' }, text);
  const heading = (text) => el('h2', { tabindex: '-1', class: 'step-h' }, text);

  // ---------- Steps ----------
  const steps = {
    dialogue(body) {
      body.append(
        heading(`Dialogue: ${lesson.dialogue.title}`),
        el('p', { class: 'muted small' }, 'Tap any Vietnamese word to see its tone.'),
        el('ol', { class: 'dialogue' }, lesson.dialogue.lines.map((line) =>
          el('li', { class: 'line' },
            el('div', { class: 'line-head' }, el('span', { class: 'who' }, line.who), saveButton(line)),
            renderVi(line.vi, 'p', 'line-vi'),
            enOpt(line.en),
            note(line.note),
          ))),
      );
    },

    phrases(body) {
      body.append(
        heading('Key phrases'),
        el('ul', { class: 'phrases' }, lesson.phrases.map((p) =>
          el('li', { class: 'card phrase' },
            el('div', { class: 'line-head' }, renderVi(p.vi, 'p', 'vi-big'), saveButton(p)),
            enOpt(p.en),
            p.standard && el('p', { class: 'small' }, 'Standard: ', renderVi(p.standard)),
            el('div', { class: 'meta' },
              el('span', { class: 'badge' }, p.register),
              p.region !== 'all' && el('span', { class: 'badge badge-region' }, REGION_LABELS[p.region]),
            ),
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
          el('li', {}, renderVi(ex.vi, 'p', 'line-vi'), enOpt(ex.en)))),
      );
    },

    exercises(body) {
      body.append(heading('Exercises'));
      const area = el('div', { class: 'card' });
      body.append(area);
      if (exResult) return showScore(area);
      const ctx = { gradeMode: getSettings().gradeMode, lessonId: id };
      runSet(area, lesson.exercises, ctx).then((r) => {
        if (!area.isConnected) return; // I navigated away mid-way
        exResult = r;
        showScore(area);
        updateNav();
        next.focus();
      });
    },

    async writing(body) {
      body.append(heading('Writing'));
      if (writingDone) {
        body.append(el('p', { class: 'ok-text' }, '✓ Writing done.'),
          el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { writingDone = false; draw(); } }, 'Write again'));
        return;
      }
      const area = el('div', { class: 'card' }, el('p', { class: 'muted' }, 'Loading…'));
      body.append(area);
      const forms = await knownForms();
      if (!area.isConnected) return;
      area.replaceChildren();
      writingEx.render(area, lesson.writing, { forms }).then(() => {
        writingDone = true;
        setDaily('writing', true);
        toast('Writing done.', 'ok');
        if (area.isConnected) go(step + 1);
      });
    },

    summary(body) {
      if (!recorded && exResult) {
        recordLesson(id, exResult.score);
        recorded = true;
      }
      const best = getProgress().lessons[id]?.bestScore;
      body.append(
        heading('Lesson complete'),
        el('p', { class: 'big-score' }, exResult ? scoreText(exResult) : '—'),
        el('ul', { class: 'summary-list' },
          el('li', {}, 'Exercises: ', exResult ? scoreText(exResult) : 'not done'),
          el('li', {}, 'Writing: ', writingDone ? 'done' : 'skipped'),
          best != null && el('li', {}, `Best score for this lesson: ${Math.round(best * 100)}%`),
        ),
        el('div', { class: 'row' },
          nextId && el('a', { class: 'btn', href: `#/lesson/${nextId}` }, 'Next lesson'),
          el('a', { class: nextId ? 'btn btn-secondary' : 'btn', href: '#/lessons' }, 'All lessons'),
          el('a', { class: 'btn btn-secondary', href: '#/practice' }, 'Practice'),
          el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { exResult = null; recorded = false; go(3); } }, 'Redo exercises'),
        ),
      );
    },
  };

  function showScore(area) {
    area.replaceChildren(
      el('p', { class: 'big-score' }, scoreText(exResult)),
      el('p', { class: 'muted' }, getSettings().gradeMode === 'strict' ? 'Strict mode: answers with tones off count as wrong.' : ''),
      el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { exResult = null; draw(); } }, 'Redo exercises'),
    );
  }

  // ---------- Frame ----------
  const stepper = el('ol', { class: 'stepper' });
  const bar = el('div', { class: 'bar', role: 'progressbar', 'aria-label': 'Lesson progress', 'aria-valuemin': '1', 'aria-valuemax': String(STEPS.length) }, el('span'));
  const body = el('div', { class: 'step-body stack' });
  const back = el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => go(step - 1) }, 'Back');
  const next = el('button', { class: 'btn', type: 'button', onclick: () => go(step + 1) }, 'Next');
  const navHint = el('span', { class: 'muted small' });
  const nav = el('div', { class: 'row step-nav' }, back, next, navHint);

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
    const name = STEPS[step][0];
    back.disabled = step === 0;
    nav.hidden = name === 'summary';
    next.disabled = name === 'exercises' && !exResult;
    next.textContent = name === 'writing' && !writingDone ? 'Skip writing' : name === 'writing' ? 'Finish' : 'Next';
    navHint.textContent = name === 'exercises' && !exResult ? 'Finish the exercises to continue.' : '';
  }

  function go(i) {
    step = Math.max(0, Math.min(STEPS.length - 1, i));
    draw();
  }

  function draw() {
    stepper.replaceChildren(...STEPS.map(([, label], i) => el('li', {
      class: i < step ? 'done' : i === step ? 'current' : '',
      'aria-current': i === step ? 'step' : null,
    }, label)));
    bar.setAttribute('aria-valuenow', String(step + 1));
    bar.firstChild.style.width = `${((step + 1) / STEPS.length) * 100}%`;
    body.replaceChildren();
    steps[STEPS[step][0]](body);
    updateNav();
    body.querySelector('.step-h')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  container.append(el('article', { class: 'wrap stack lesson' },
    el('a', { href: '#/lessons', class: 'back-link' }, '← All lessons'),
    el('header', { class: 'lesson-head' },
      el('p', { class: 'muted small' }, `Unit ${lesson.unit}`),
      el('h1', {}, lesson.title),
      el('div', { class: 'meta' },
        !lesson.verified && el('span', { class: 'badge badge-unverified', title: 'Not yet checked with a native speaker' }, 'unverified'),
        enBtn),
      el('p', { class: 'goal' }, lesson.goal),
    ),
    el('nav', { 'aria-label': 'Lesson steps' }, stepper),
    bar,
    body,
    nav,
  ));
  draw();
}
