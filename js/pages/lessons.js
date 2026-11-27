// Lessons as a path: a big "Continue" card, then the units as a collapsible list.
// Only the unit you're working on is open; the rest show progress dots.
import { el } from '../ui.js';
import { loadUnits, loadAllLessons, unitProgress } from '../content.js';
import { getProgress } from '../store.js';

export async function render(container) {
  const { units } = await loadUnits();
  const byId = new Map((await loadAllLessons()).map((l) => [l.id, l]));
  const progress = getProgress();
  const done = (id) => !!progress.lessons[id]?.done;

  const order = units.flatMap((u) => u.lessons).filter((id) => byId.has(id));
  const nextId = order.find((id) => !done(id));
  const doneCount = order.filter(done).length;
  const currentUnit = units.find((u) => u.lessons.includes(nextId));

  // ---------- Continue card ----------
  let hero;
  if (nextId) {
    const lesson = byId.get(nextId);
    const k = currentUnit.lessons.indexOf(nextId) + 1;
    hero = el('a', { class: 'card continue-card', href: `#/lesson/${nextId}` },
      el('span', { class: 'continue-kicker' }, `Unit ${currentUnit.n} · ${currentUnit.title}`),
      el('span', { class: 'continue-title' }, lesson.title),
      el('span', { class: 'continue-foot' },
        el('span', { class: 'btn' }, doneCount ? 'Continue' : 'Start'),
        el('span', { class: 'muted' }, `Lesson ${k} of ${currentUnit.lessons.length}`)));
  } else {
    hero = el('a', { class: 'card continue-card', href: '#/practice' },
      el('span', { class: 'continue-title' }, 'All lessons done ✓'),
      el('span', { class: 'continue-foot' }, el('span', { class: 'btn' }, 'Practice')));
  }

  // ---------- Units ----------
  const list = el('div', { class: 'unit-list' });
  for (const unit of units) {
    const ids = unit.lessons.filter((id) => byId.has(id));
    if (!ids.length) continue;
    const unitDone = ids.filter(done).length;
    const st = unitProgress(unit, progress);
    const testReady = unitDone === ids.length && !st.passed;

    list.append(el('details', { class: `unit-row ${unitDone === ids.length ? 'is-complete' : ''}`, open: unit === currentUnit },
      el('summary', {},
        el('span', { class: 'unit-num' }, String(unit.n)),
        el('span', { class: 'unit-name' }, unit.title),
        el('span', { class: 'unit-dots', 'aria-label': `${unitDone} of ${ids.length} done${st.passed ? ', test passed' : ''}` },
          ids.map((id) => el('span', { class: `udot ${done(id) ? 'on' : ''} ${id === nextId ? 'next' : ''}` })),
          el('span', { class: `udot udot-test ${st.passed ? 'on' : ''} ${testReady ? 'next' : ''}`, title: 'Module test' }))),
      el('ol', { class: 'unit-lessons' }, ids.map((id, i) => {
        const r = progress.lessons[id];
        return el('li', {},
          el('a', { class: `lesson-row ${id === nextId ? 'is-next' : ''}`, href: `#/lesson/${id}` },
            el('span', { class: 'lesson-num' }, r?.done ? '✓' : String(i + 1)),
            el('span', { class: 'lesson-name' }, byId.get(id).title),
            r?.done
              ? el('span', { class: 'muted small' }, `${Math.round(r.bestScore * 100)}%`)
              : id === nextId && el('span', { class: 'next-tag' }, 'Next')));
      }),
      el('li', {},
        el('a', { class: `lesson-row test-row ${testReady ? 'is-next' : ''}`, href: `#/test/${unit.n}` },
          el('span', { class: `lesson-num ${st.passed ? 'is-ok' : ''}` }, st.passed ? '✓' : '◆'),
          el('span', { class: 'lesson-name' }, 'Module test'),
          st.test
            ? el('span', { class: 'muted small' }, `${Math.round(st.test.bestScore * 100)}%`)
            : testReady && el('span', { class: 'next-tag' }, 'Ready'))))));
  }

  container.append(el('section', { class: 'wrap stack' },
    el('div', { class: 'page-head' },
      el('h1', {}, 'Lessons'),
      el('span', { class: 'muted' }, `${doneCount} / ${order.length}`)),
    el('div', { class: 'lessons-layout' }, hero, list)));
}
