// Today: next lesson, stats, checklist, progress rings, and a 5-item quick practice.
import { el } from '../ui.js';
import { loadAllLessons, loadUnits, unitProgress } from '../content.js';
import { getBank, getProgress, getDaily, setDaily, getSettings, streak, today, addDays } from '../store.js';
import { ring } from '../charts.js';
import { runSet, scoreText } from '../exercises/index.js';
import { fromLessons } from '../practice-gen.js';

const CHECKLIST = [['lesson', 'Lesson'], ['practice', 'Practice'], ['writing', 'Writing']];

export async function render(container) {
  getDaily(); // resets the checklist if the stored date isn't today
  const lessons = await loadAllLessons();
  const { units } = await loadUnits();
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

  // ---------- Progress rings ----------
  const progressCard = el('section', { class: 'card today-progress', 'aria-labelledby': 'tp-h' });
  const pct = (x) => `${Math.round(x * 100)}%`;
  const fig = (node, caption) => el('figure', { class: 'tp-fig' }, node, el('figcaption', {}, caption));

  function drawProgress(animate = true) {
    const p = getProgress();
    const d = getDaily();
    const doneL = lessons.filter((l) => p.lessons[l.id]?.done);
    const course = lessons.length ? doneL.length / lessons.length : 0;
    const avg = doneL.length ? doneL.reduce((s, l) => s + p.lessons[l.id].bestScore, 0) / doneL.length : null;
    const ticked = CHECKLIST.filter(([k]) => d[k]).length;
    const nextId = lessons.find((l) => !p.lessons[l.id]?.done)?.id;

    const courseRing = ring({
      fraction: course, size: 168, width: 9, cls: 'ring-course', animate,
      label: `Course: ${doneL.length} of ${lessons.length} lessons done`,
      center: [el('span', { class: 'ring-n' }, pct(course)), el('span', { class: 'ring-sub' }, `${doneL.length} / ${lessons.length}`)],
    });
    const scoreRing = ring({
      fraction: avg ?? 0, size: 84, width: 11, cls: 'ring-score', animate,
      label: avg == null ? 'Average score: no lessons yet' : `Average best score: ${pct(avg)}`,
      center: el('span', { class: 'ring-n ring-n-sm' }, avg == null ? '—' : pct(avg)),
    });
    const todayRing = ring({
      segments: CHECKLIST.map(([k]) => (d[k] ? 'on' : 'off')), size: 84, width: 11,
      label: `Today: ${ticked} of ${CHECKLIST.length} done (${CHECKLIST.map(([k, l]) => `${l} ${d[k] ? 'done' : 'not yet'}`).join(', ')})`,
      center: el('span', { class: 'ring-n ring-n-sm' }, `${ticked}/${CHECKLIST.length}`),
    });

    // One small ring per unit: a piece per lesson, plus one for the module test.
    const unitRings = units.map((u) => {
      const st = unitProgress(u, p);
      const segs = [...u.lessons.map((id) => (p.lessons[id]?.done ? 'on' : 'off')), st.passed ? 'test' : 'off'];
      const firstUndone = u.lessons.find((id) => !p.lessons[id]?.done);
      const testText = st.test ? `test ${pct(st.test.bestScore)}${st.passed ? ' ✓' : ''}` : 'test not taken';
      return el('a', {
        class: `tp-unit ${u.lessons.includes(nextId) ? 'is-current' : ''} ${st.done === st.total && st.passed ? 'is-complete' : ''}`,
        href: firstUndone ? `#/lesson/${firstUndone}` : `#/test/${u.n}`,
      }, ring({
        segments: segs, size: 58, width: 13,
        label: `Unit ${u.n}, ${u.title}: ${st.done} of ${st.total} lessons, ${testText}`,
        center: el('span', { class: 'tp-unit-n' }, String(u.n)),
      }));
    });

    // Last 7 days, oldest first.
    const t = today();
    const activeDays = new Set(p.days);
    const week = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
    const dayName = (ds) => new Date(`${ds}T12:00`).toLocaleDateString(undefined, { weekday: 'short' });

    progressCard.replaceChildren(
      el('h2', { id: 'tp-h' }, 'Progress'),
      el('div', { class: 'tp-body' },
        el('div', { class: 'tp-rings' },
          fig(courseRing, 'Course'),
          el('div', { class: 'tp-small' }, fig(scoreRing, 'Avg score'), fig(todayRing, 'Today'))),
        el('div', { class: 'tp-right' },
          el('div', { class: 'tp-units' }, unitRings),
          el('ol', { class: 'week', 'aria-label': 'Last 7 days' }, week.map((ds) => el('li', {
            class: `${activeDays.has(ds) ? 'on' : ''} ${ds === t ? 'is-today' : ''}`,
            title: `${dayName(ds)}: ${activeDays.has(ds) ? 'active' : 'no activity'}`,
          },
            el('span', { class: 'week-dot', 'aria-hidden': 'true' }),
            el('span', { class: 'week-l' }, dayName(ds).slice(0, 2)),
            el('span', { class: 'sr-only' }, activeDays.has(ds) ? 'active' : 'no activity'))))))
    );
  }
  drawProgress();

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
    drawProgress(false);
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
          onchange: (e) => { setDaily(key, e.target.checked); drawStats(); drawProgress(false); },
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
      progressCard,
      quick),
  ));
}
