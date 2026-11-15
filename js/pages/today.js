// Today: next lesson, a 5-item quick practice, the daily checklist and stats.
import { el, toast } from '../ui.js';
import { loadAllLessons } from '../content.js';
import { getBank, getProgress, getDaily, setDaily, getSettings, streak } from '../store.js';
import { runSet, scoreText } from '../exercises/index.js';
import { fromLessons } from '../practice-gen.js';

const CHECKLIST = [
  ['lesson', 'Lesson', 'Finish a lesson (or redo one).'],
  ['practice', 'Practice', 'A practice session or bank review.'],
  ['writing', 'Writing', 'Write a few lines in Vietnamese.'],
];

export async function render(container) {
  getDaily(); // resets the checklist if the stored date isn't today
  const lessons = await loadAllLessons();
  const progress = getProgress();
  const bank = getBank();
  const done = lessons.filter((l) => progress.lessons[l.id]?.done);
  const nextLesson = lessons.find((l) => !progress.lessons[l.id]?.done);

  // ---------- Stats ----------
  const stats = el('div', { class: 'stats' });
  const drawStats = () => {
    const s = streak(getProgress().days);
    stats.replaceChildren(
      el('div', { class: 'stat' }, el('span', { class: 'stat-n' }, String(s)), el('span', { class: 'stat-l' }, s === 1 ? 'day streak' : 'days streak')),
      el('a', { class: 'stat', href: '#/bank' }, el('span', { class: 'stat-n' }, String(bank.length)), el('span', { class: 'stat-l' }, 'in bank')),
      el('a', { class: 'stat', href: '#/practice' }, el('span', { class: 'stat-n' }, String(bank.filter((e) => e.shaky).length)), el('span', { class: 'stat-l' }, 'shaky')),
    );
  };
  drawStats();

  // ---------- Next lesson ----------
  const lessonCard = el('section', { class: 'card stack-sm' },
    el('h2', {}, 'Next lesson'),
    ...(nextLesson
      ? [
          el('p', { class: 'lesson-title' }, nextLesson.title),
          el('p', { class: 'muted' }, nextLesson.goal),
          el('a', { class: 'btn', href: `#/lesson/${nextLesson.id}` }, progress.lessons[nextLesson.id] ? 'Continue' : 'Start lesson'),
        ]
      : [
          el('p', {}, lessons.length ? 'You’ve done every lesson so far. More units are coming.' : 'No lessons found.'),
          el('a', { class: 'btn btn-secondary', href: '#/lessons' }, 'Redo a lesson'),
        ]),
  );

  // ---------- Quick practice ----------
  const quick = el('section', { class: 'card stack-sm' }, el('h2', {}, 'Quick practice'));
  const drawQuickIntro = () => {
    quick.replaceChildren(el('h2', {}, 'Quick practice'));
    if (!done.length) {
      quick.append(el('p', { class: 'muted' }, 'Finish your first lesson to unlock 5 quick questions here.'));
      return;
    }
    quick.append(
      el('p', { class: 'muted' }, `5 questions from the ${done.length} ${done.length === 1 ? 'lesson' : 'lessons'} you’ve finished.`),
      el('button', { class: 'btn', type: 'button', onclick: runQuick }, 'Start'),
    );
  };
  async function runQuick() {
    const area = el('div');
    quick.replaceChildren(el('h2', {}, 'Quick practice'), area);
    const r = await runSet(area, fromLessons(done, 'mixed', 5), { gradeMode: getSettings().gradeMode });
    if (!area.isConnected) return;
    setDaily('practice', true);
    toast('Practice ticked off for today.', 'ok');
    drawChecklist();
    drawStats();
    quick.replaceChildren(
      el('h2', {}, 'Quick practice'),
      el('p', { class: 'big-score' }, scoreText(r)),
      el('div', { class: 'row' },
        el('button', { class: 'btn btn-secondary', type: 'button', onclick: runQuick }, 'Another 5'),
        el('a', { class: 'btn btn-secondary', href: '#/practice' }, 'More practice')),
    );
  }
  drawQuickIntro();

  // ---------- Checklist ----------
  const checklist = el('ul', { class: 'checklist' });
  function drawChecklist() {
    const d = getDaily();
    checklist.replaceChildren(...CHECKLIST.map(([key, label, help]) => el('li', {},
      el('label', { class: 'check' },
        el('input', {
          type: 'checkbox', checked: !!d[key],
          onchange: (e) => { setDaily(key, e.target.checked); drawStats(); },
        }),
        el('span', {}, el('strong', {}, label), el('span', { class: 'muted small' }, ` ${help}`)),
      ))));
  }
  drawChecklist();

  const dateText = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
  container.append(el('section', { class: 'wrap stack' },
    el('div', {},
      el('h1', {}, 'Today'),
      el('p', { class: 'muted' }, dateText),
    ),
    stats,
    lessonCard,
    quick,
    el('section', { class: 'card stack-sm', 'aria-labelledby': 'cl-h' },
      el('h2', { id: 'cl-h' }, 'Daily checklist'),
      el('p', { class: 'muted small' }, 'Ticks itself when you do things here. Tick by hand for practice with your partner or on paper. Resets each day.'),
      checklist),
  ));
}
