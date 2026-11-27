// One lesson as a slideshow: one big card at a time.
// Slides: each dialogue line → each key phrase → grammar → exercises → writing → done.
// Move with the ← → buttons, the arrow keys, or a sideways swipe on touch screens.
import { el, renderVi, toast, applySettings, REGION_LABELS } from '../ui.js';
import { loadLesson, loadUnits, lessonOrder, knownForms } from '../content.js';
import { getSettings, setSettings, getBank, addEntry, recordLesson, setDaily, splitNote } from '../store.js';
import { norm } from '../vi.js';
import { runSet, scoreText, saveToggle } from '../exercises/index.js';
import * as writingEx from '../exercises/writing.js';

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
  // Last lesson of a unit: the summary offers the module test.
  const unit = (await loadUnits()).units.find((u) => u.lessons.includes(id));
  const testUnit = unit && unit.lessons[unit.lessons.length - 1] === id ? unit : null;

  // ---------- The slide list ----------
  const lines = lesson.dialogue.lines;
  const slides = [
    ...lines.map((line, i) => ({ kind: 'line', section: lesson.dialogue.title, n: i + 1, of: lines.length, line, prev: lines[i - 1] })),
    ...lesson.phrases.map((p, i) => ({ kind: 'phrase', section: 'Key phrases', n: i + 1, of: lesson.phrases.length, p })),
    { kind: 'grammar', section: 'Grammar' },
    { kind: 'exercises', section: 'Exercises' },
    { kind: 'writing', section: 'Writing' },
    { kind: 'summary', section: 'Done' },
  ];

  let idx = 0;
  let exResult = null;   // { correct, total, score } once exercises are finished
  let writingDone = false;
  let recorded = false;

  // "+" saves straight to the bank as one note. Only on click, never automatically.
  function saveButton(item) {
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
      if (!addEntry(`${item.vi} = ${item.en}`)) return toast("Couldn't save.", 'error');
      toast('Saved to bank.', 'ok', 1800);
      draw();
    });
    draw();
    return btn;
  }

  const enOpt = (text) => el('p', { class: 'en-opt slide-en' }, text);
  const note = (text) => text && el('p', { class: 'note slide-note' }, text);

  // ---------- Slide renderers: each fills the card ----------
  const draw = {
    line(card, s) {
      card.append(
        el('div', { class: 'slide-top' }, el('span', { class: 'who' }, s.line.who), saveButton(s.line)),
        el('div', { class: 'slide-center' },
          s.prev && renderVi(s.prev.vi, 'p', 'slide-prev'),
          renderVi(s.line.vi, 'p', 'slide-vi'),
          enOpt(s.line.en),
          note(s.line.note)),
      );
    },

    phrase(card, s) {
      const p = s.p;
      card.append(
        el('div', { class: 'slide-top' },
          el('span', { class: 'meta' },
            p.register !== 'neutral' && el('span', { class: 'badge' }, p.register),
            p.region !== 'all' && el('span', { class: 'badge badge-region' }, REGION_LABELS[p.region])),
          saveButton(p)),
        el('div', { class: 'slide-center' },
          renderVi(p.vi, 'p', 'slide-vi'),
          p.standard && el('p', { class: 'standard' }, '= ', renderVi(p.standard)),
          enOpt(p.en),
          note(p.note)),
      );
    },

    grammar(card) {
      const g = lesson.grammar;
      card.append(el('div', { class: 'slide-center slide-grammar' },
        el('h2', { class: 'grammar-title' }, g.title),
        el('p', { class: 'explain' }, g.explain),
        el('ul', { class: 'examples' }, g.examples.map((ex) =>
          el('li', {}, renderVi(ex.vi, 'p', 'example-vi'), enOpt(ex.en))))));
    },

    exercises(card) {
      const area = el('div', { class: 'slide-ex' });
      card.append(area);
      if (exResult) return showScore(area);
      runSet(area, lesson.exercises, { gradeMode: getSettings().gradeMode, lessonId: id }).then((r) => {
        if (!area.isConnected) return; // moved away mid-way
        exResult = r;
        showScore(area);
        updateNav();
        nextBtn.focus();
      });
    },

    async writing(card) {
      const area = el('div', { class: 'slide-ex' });
      card.append(area);
      if (writingDone) {
        area.append(el('p', { class: 'ok-text' }, '✓'),
          el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { writingDone = false; show(idx); } }, 'Again'));
        return;
      }
      const forms = await knownForms();
      if (!area.isConnected) return;
      area.append(el('div', { class: 'ex-head' }, el('span'), saveToggle(writingEx.toItem(lesson.writing), id)));
      writingEx.render(area, lesson.writing, { forms }).then(() => {
        writingDone = true;
        setDaily('writing', true);
        if (area.isConnected) go(1);
      });
    },

    summary(card) {
      if (!recorded && exResult) {
        recordLesson(id, exResult.score);
        recorded = true;
      }
      card.append(el('div', { class: 'slide-center' },
        el('p', { class: 'done-mark' }, '✓'),
        el('p', { class: 'big-score' }, exResult ? scoreText(exResult) : ''),
        el('div', { class: 'row center' },
          testUnit && el('a', { class: 'btn', href: `#/test/${testUnit.n}` }, 'Module test'),
          nextId && el('a', { class: testUnit ? 'btn btn-secondary' : 'btn', href: `#/lesson/${nextId}` }, 'Next lesson'),
          el('a', { class: nextId || testUnit ? 'btn btn-secondary' : 'btn', href: '#/lessons' }, 'All lessons'),
          el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { exResult = null; recorded = false; show(slides.findIndex((s) => s.kind === 'exercises')); } }, 'Redo exercises'),
        )));
    },
  };

  function showScore(area) {
    area.replaceChildren(el('div', { class: 'slide-center' },
      el('p', { class: 'big-score' }, scoreText(exResult)),
      el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { exResult = null; show(idx); } }, 'Redo')));
  }

  // ---------- Frame ----------
  const label = el('span', { class: 'slide-label' });
  const count = el('span', { class: 'slide-count', 'aria-live': 'polite' });
  const bar = el('div', { class: 'bar', role: 'progressbar', 'aria-label': 'Lesson progress', 'aria-valuemin': '1', 'aria-valuemax': String(slides.length) }, el('span'));
  const stage = el('div', { class: 'slide-stage' });
  const prevBtn = el('button', { class: 'nav-btn', type: 'button', 'aria-label': 'Previous', title: 'Previous (←)', onclick: () => go(-1) }, '←');
  const nextBtn = el('button', { class: 'nav-btn nav-next', type: 'button', 'aria-label': 'Next', title: 'Next (→)', onclick: () => go(1) }, '→');
  const nav = el('div', { class: 'slide-nav' }, prevBtn, count, nextBtn);

  // Compact "EN" toggle: highlighted while English is shown.
  const enBtn = el('button', { class: 'en-toggle', type: 'button', title: 'Show / hide English', 'aria-label': 'Show English' }, 'EN');
  const drawEn = () => enBtn.setAttribute('aria-pressed', String(getSettings().showEnglish));
  enBtn.addEventListener('click', () => {
    setSettings({ showEnglish: !getSettings().showEnglish });
    applySettings();
    drawEn();
  });
  drawEn();

  const locked = () => slides[idx].kind === 'exercises' && !exResult;

  function updateNav() {
    const s = slides[idx];
    prevBtn.disabled = idx === 0;
    nextBtn.disabled = locked() || idx === slides.length - 1;
    nextBtn.textContent = s.kind === 'writing' && !writingDone ? 'Skip' : '→';
    nextBtn.classList.toggle('nav-skip', s.kind === 'writing' && !writingDone);
    nav.classList.toggle('is-last', idx === slides.length - 1);
  }

  function go(step) {
    const to = idx + step;
    if (to < 0 || to >= slides.length || (step > 0 && locked())) return;
    show(to, step);
  }

  function show(i, dir = 0) {
    idx = i;
    const s = slides[i];
    label.textContent = s.section;
    count.textContent = s.of ? `${s.n} / ${s.of}` : `${i + 1} / ${slides.length}`;
    bar.setAttribute('aria-valuenow', String(i + 1));
    bar.firstChild.style.width = `${((i + 1) / slides.length) * 100}%`;
    const card = el('div', { class: `slide slide-${s.kind} ${dir > 0 ? 'in-right' : dir < 0 ? 'in-left' : ''}` });
    stage.replaceChildren(card);
    draw[s.kind](card, s);
    updateNav();
  }

  // Arrow keys (not while typing, and not mid-exercise where they'd lose progress).
  const onKey = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (document.querySelector('dialog[open]')) return;
    if (slides[idx].kind === 'exercises' && !exResult) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  };
  document.addEventListener('keydown', onKey);

  // Sideways swipe on touch screens, only on the reading slides.
  let start = null;
  stage.addEventListener('pointerdown', (e) => {
    start = e.pointerType === 'touch' && ['line', 'phrase', 'grammar'].includes(slides[idx].kind) ? [e.clientX, e.clientY] : null;
  });
  stage.addEventListener('pointerup', (e) => {
    if (!start) return;
    const dx = e.clientX - start[0], dy = e.clientY - start[1];
    start = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  });

  container.append(el('article', { class: 'wrap lesson' },
    el('header', { class: 'lesson-bar' },
      el('a', { href: '#/lessons', class: 'back-link', 'aria-label': 'All lessons', title: 'All lessons' }, '←'),
      el('h1', {}, lesson.title),
      el('span', { class: 'lesson-tools' }, enBtn),
    ),
    el('div', { class: 'slide-head' }, label, bar),
    stage,
    nav,
  ));
  show(0);

  // Router calls this when leaving the page.
  return () => document.removeEventListener('keydown', onKey);
}
