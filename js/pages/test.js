// Module test: every exercise from one unit's lessons, shuffled, in one run.
// #/test/3 → Unit 3. Best score is kept in progress.units; 80% counts as passed.
import { el, shuffle } from '../ui.js';
import { loadUnits, loadLesson, unitProgress } from '../content.js';
import { getProgress, getSettings, recordUnitTest, TEST_PASS } from '../store.js';
import { runSet, scoreText } from '../exercises/index.js';

const pct = (x) => `${Math.round(x * 100)}%`;

export async function render(container, nParam) {
  const { units } = await loadUnits();
  const ui = units.findIndex((u) => String(u.n) === nParam);
  const unit = units[ui];
  if (!unit) {
    container.append(el('section', { class: 'wrap stack' },
      el('h1', {}, 'Test not found'),
      el('a', { class: 'btn', href: '#/lessons' }, 'All lessons')));
    return;
  }
  const lessons = (await Promise.all(unit.lessons.map((id) => loadLesson(id).catch(() => null)))).filter(Boolean);
  const nextUnit = units[ui + 1];

  // Remember which lesson each question came from, for the breakdown at the end.
  const lessonOf = new Map();
  for (const l of lessons) for (const ex of l.exercises) lessonOf.set(ex, l);
  const all = [...lessonOf.keys()];

  const body = el('div', { class: 'stack' });
  container.append(el('article', { class: 'wrap lesson test-page' },
    el('header', { class: 'lesson-bar' },
      el('a', { href: '#/lessons', class: 'back-link', 'aria-label': 'All lessons', title: 'All lessons' }, '←'),
      el('h1', {}, `Unit ${unit.n} test`)),
    body));

  function intro() {
    const st = unitProgress(unit, getProgress());
    body.replaceChildren(el('section', { class: 'card test-intro' },
      el('span', { class: 'continue-kicker' }, `Module test · Unit ${unit.n}`),
      el('span', { class: 'continue-title' }, unit.title),
      el('div', { class: 'test-meta' },
        el('span', {}, `${all.length} questions`),
        el('span', {}, `${st.done}/${st.total} lessons done`),
        st.test && el('span', { class: st.passed ? 'ok-text' : '' }, `Best ${pct(st.test.bestScore)}${st.passed ? ' ✓' : ''}`)),
      el('div', { class: 'continue-foot' },
        el('button', { class: 'btn', type: 'button', onclick: start }, st.test ? 'Retake' : 'Start'),
        el('span', { class: 'muted small' }, `Pass: ${pct(TEST_PASS)}`))));
    body.querySelector('.btn').focus();
  }

  async function start() {
    const session = el('div', { class: 'card session' });
    const area = el('div');
    session.append(el('button', { class: 'icon-btn stop-btn', type: 'button', 'aria-label': 'Stop', title: 'Stop', onclick: intro }, '×'), area);
    body.replaceChildren(session);
    const r = await runSet(area, shuffle(all), { gradeMode: getSettings().gradeMode, from: `test-u${String(unit.n).padStart(2, '0')}` });
    if (!area.isConnected) return; // stopped, or left the page
    recordUnitTest(unit.n, r.score);
    results(r);
  }

  function results(r) {
    const passed = r.score >= TEST_PASS;
    // Per-lesson score, so I know which lesson to go back to.
    const per = lessons.map((l) => {
      const mine = r.results.filter((x) => lessonOf.get(x.item) === l);
      const ok = mine.filter((x) => x.correct).length;
      return { l, ok, n: mine.length, score: mine.length ? ok / mine.length : 1 };
    });
    body.replaceChildren(el('section', { class: 'card session stack' },
      el('div', { class: 'test-result' },
        el('p', { class: `done-mark ${passed ? '' : 'is-miss'}` }, passed ? '✓' : '✗'),
        el('p', { class: 'big-score' }, scoreText(r))),
      el('ol', { class: 'unit-lessons test-breakdown' }, per.map(({ l, ok, n, score }) => el('li', {},
        el('a', { class: 'lesson-row', href: `#/lesson/${l.id}` },
          el('span', { class: `lesson-num ${score >= TEST_PASS ? 'is-ok' : 'is-miss'}` }, score >= TEST_PASS ? '✓' : '!'),
          el('span', { class: 'lesson-name' }, l.title),
          el('span', { class: 'muted small' }, `${ok}/${n}`))))),
      el('div', { class: 'row center' },
        passed && nextUnit && el('a', { class: 'btn', href: `#/lesson/${nextUnit.lessons[0]}` }, `Unit ${nextUnit.n}`),
        el('button', { class: passed && nextUnit ? 'btn btn-secondary' : 'btn', type: 'button', onclick: start }, 'Again'),
        el('a', { class: 'btn btn-secondary', href: '#/lessons' }, 'All lessons'))));
    body.querySelector('.btn').focus();
  }

  intro();
}
