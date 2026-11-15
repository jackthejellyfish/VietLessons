// Units in order, each with its lesson cards.
import { el } from '../ui.js';
import { loadUnits, loadLesson } from '../content.js';
import { getProgress } from '../store.js';

export async function render(container) {
  const { units } = await loadUnits();
  const progress = getProgress();
  const wrap = el('section', { class: 'wrap stack' },
    el('h1', {}, 'Lessons'),
    el('p', { class: 'muted' }, 'Lessons marked “unverified” haven’t been checked with a native speaker yet.'),
  );
  container.append(wrap);

  for (const unit of units) {
    const section = el('section', { class: 'unit', 'aria-labelledby': `unit-${unit.n}` },
      el('h2', { id: `unit-${unit.n}` }, el('span', { class: 'unit-n' }, `Unit ${unit.n}`), ' ', unit.title));
    wrap.append(section);

    if (!unit.lessons.length) {
      section.append(el('p', { class: 'muted small' }, 'Not written yet.'));
      continue;
    }
    const list = el('ul', { class: 'lesson-list' });
    section.append(list);

    // Load this unit's lessons in parallel; a broken file shows an error card.
    const lessons = await Promise.allSettled(unit.lessons.map(loadLesson));
    lessons.forEach((r, i) => {
      const id = unit.lessons[i];
      if (r.status === 'rejected') {
        list.append(el('li', { class: 'card lesson-card' },
          el('p', { class: 'error-text' }, `${id}: couldn't load (${r.reason.message})`)));
        return;
      }
      const lesson = r.value;
      const p = progress.lessons[id];
      list.append(el('li', {},
        el('a', { class: `card lesson-card ${p?.done ? 'is-done' : ''}`, href: `#/lesson/${id}` },
          el('span', { class: 'lesson-top' },
            el('span', { class: 'lesson-title' }, lesson.title),
            p?.done && el('span', { class: 'done-tick', 'aria-label': 'Done' }, '✓'),
          ),
          el('span', { class: 'lesson-goal muted' }, lesson.goal),
          el('span', { class: 'meta' },
            !lesson.verified && el('span', { class: 'badge badge-unverified' }, 'unverified'),
            p?.done && el('span', { class: 'badge' }, `Best ${Math.round(p.bestScore * 100)}%`),
            p?.lastDone && el('span', { class: 'muted small' }, `Last done ${p.lastDone}`),
          ),
        ),
      ));
    });
  }
}
