// Progress: totals, streaks, last 30 days as dots, and per-lesson scores.
import { el } from '../ui.js';
import { loadAllLessons } from '../content.js';
import { getProgress, streak, longestStreak, today, addDays } from '../store.js';

export async function render(container) {
  const lessons = await loadAllLessons();
  const p = getProgress();
  const done = lessons.filter((l) => p.lessons[l.id]?.done);
  const avg = done.length ? done.reduce((s, l) => s + p.lessons[l.id].bestScore, 0) / done.length : null;
  const days = new Set(p.days);

  const stat = (n, label) => el('div', { class: 'stat' }, el('span', { class: 'stat-n' }, n), el('span', { class: 'stat-l' }, label));

  // Last 30 days, oldest first, ending today.
  const t = today();
  const last30 = Array.from({ length: 30 }, (_, i) => addDays(t, i - 29));
  const active = last30.filter((d) => days.has(d)).length;
  const fmt = (d) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  container.append(el('section', { class: 'wrap stack' },
    el('h1', {}, 'Progress'),
    el('div', { class: 'stats' },
      stat(`${done.length}/${lessons.length}`, 'lessons done'),
      stat(avg == null ? '—' : `${Math.round(avg * 100)}%`, 'average best score'),
      stat(String(streak(p.days)), 'current streak'),
      stat(String(longestStreak(p.days)), 'longest streak'),
    ),
    el('div', { class: 'progress-grid' },
    el('section', { class: 'card stack-sm', 'aria-labelledby': 'days-h' },
      el('h2', { id: 'days-h' }, 'Last 30 days'),
      el('p', { class: 'muted small' }, `Active on ${active} of the last 30 days.`),
      el('ol', { class: 'dots', 'aria-label': `Active on ${active} of the last 30 days` },
        last30.map((d) => el('li', {
          class: `dot ${days.has(d) ? 'on' : ''} ${d === t ? 'is-today' : ''}`,
          title: `${fmt(d)}: ${days.has(d) ? 'active' : 'no activity'}`,
        }, el('span', { class: 'sr-only' }, `${fmt(d)}: ${days.has(d) ? 'active' : 'no activity'}`)))),
      el('div', { class: 'row space-between small muted' }, el('span', {}, fmt(last30[0])), el('span', {}, 'Today')),
    ),
    el('section', { class: 'card stack-sm', 'aria-labelledby': 'ls-h' },
      el('h2', { id: 'ls-h' }, 'Lessons'),
      lessons.length
        ? el('div', { class: 'table-wrap' }, el('table', { class: 'table' },
            el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Lesson'), el('th', { scope: 'col' }, 'Best'), el('th', { scope: 'col' }, 'Last done'))),
            el('tbody', {}, lessons.map((l) => {
              const r = p.lessons[l.id];
              return el('tr', {},
                el('td', {}, el('a', { href: `#/lesson/${l.id}` }, `${l.unit}. ${l.title}`)),
                el('td', {}, r?.done ? `${Math.round(r.bestScore * 100)}%` : '—'),
                el('td', {}, r?.lastDone ? fmt(r.lastDone) : '—'));
            }))))
        : el('p', { class: 'muted' }, 'No lessons found.'),
    )),
  ));
}
