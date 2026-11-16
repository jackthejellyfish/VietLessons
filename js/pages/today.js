// Today: next lesson, a 5-item quick practice, the daily checklist and stats.
import { el } from '../ui.js';
import { loadAllLessons } from '../content.js';
import { getBank, getProgress, getDaily, setDaily, getSettings, streak } from '../store.js';
import { runSet, scoreText } from '../exercises/index.js';
import { fromLessons } from '../practice-gen.js';

const CHECKLIST = [['lesson', 'Lesson'], ['practice', 'Practice'], ['writing', 'Writing']];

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
    const shaky = bank.filter((e) => e.shaky).length;
    stats.replaceChildren(
      el('div', { class: 'stat' }, el('span', { class: 'stat-n' }, String(s)), el('span', { class: 'stat-l' }, 'day streak')),
      el('a', { class: 'stat', href: '#/bank' }, el('span', { class: 'stat-n' }, String(bank.length)), el('span', { class: 'stat-l' }, 'in bank')),
      el('a', { class: 'stat', href: '#/practice' }, el('span', { class: 'stat-n' }, String(shaky)), el('span', { class: 'stat-l' }, 'shaky')),
    );
  };
  drawStats();

  // ---------- Next lesson ----------
  const lessonCard = nextLesson
    ? el('a', { class: 'card next-lesson', href: `#/lesson/${nextLesson.id}` },
        el('span', { class: 'muted small' }, 'Next lesson'),
        el('span', { class: 'lesson-title' }, nextLesson.title),
        el('span', { class: 'btn' }, 'Start'))
    : el('a', { class: 'card next-lesson', href: '#/lessons' }, el('span', { class: 'lesson-title' }, 'All lessons done ✓'));

  // ---------- Quick practice ----------
  const quick = el('section', { class: 'card stack-sm' });
  const drawQuickIntro = () => {
    quick.replaceChildren(el('h2', {}, 'Quick practice'));
    quick.append(done.length
      ? el('button', { class: 'btn', type: 'button', onclick: runQuick }, 'Start')
      : el('p', { class: 'muted' }, 'Finish a lesson first.'));
  };
  async function runQuick() {
    const area = el('div');
    quick.replaceChildren(area);
    const r = await runSet(area, fromLessons(done, 'mixed', 5), { gradeMode: getSettings().gradeMode, from: 'today' });
    if (!area.isConnected) return;
    setDaily('practice', true);
    drawChecklist();
    drawStats();
    quick.replaceChildren(
      el('h2', {}, 'Quick practice'),
      el('p', { class: 'big-score' }, scoreText(r)),
      el('button', { class: 'btn btn-secondary', type: 'button', onclick: runQuick }, 'Again'),
    );
  }
  drawQuickIntro();

  // ---------- Checklist (ticks itself; tick by hand for practice done elsewhere) ----------
  const checklist = el('ul', { class: 'checklist' });
  function drawChecklist() {
    const d = getDaily();
    checklist.replaceChildren(...CHECKLIST.map(([key, label]) => el('li', {},
      el('label', { class: 'check' },
        el('input', {
          type: 'checkbox', checked: !!d[key],
          onchange: (e) => { setDaily(key, e.target.checked); drawStats(); },
        }),
        label))));
  }
  drawChecklist();

  container.append(el('section', { class: 'wrap stack' },
    el('h1', {}, 'Today'),
    el('div', { class: 'today-grid' },
      lessonCard,
      el('div', { class: 'today-side' },
        stats,
        el('section', { class: 'card stack-sm', 'aria-labelledby': 'cl-h' },
          el('h2', { id: 'cl-h' }, 'Checklist'),
          checklist)),
      quick),
  ));
}
