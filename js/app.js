// Hash router: #/bank → pages/bank.js, #/lesson/u01-l01 → pages/lesson.js with "u01-l01".
// Each page module exports render(container, ...params) and may return a cleanup function.
import { storageWorks } from './store.js';
import { applySettings, initTonePopover } from './ui.js';

const PAGES = {
  today: { title: 'Today', load: () => import('./pages/today.js') },
  lessons: { title: 'Lessons', load: () => import('./pages/lessons.js') },
  lesson: { title: 'Lesson', load: () => import('./pages/lesson.js'), nav: 'lessons' },
  practice: { title: 'Practice', load: () => import('./pages/practice.js') },
  bank: { title: 'Bank', load: () => import('./pages/bank.js') },
  progress: { title: 'Progress', load: () => import('./pages/progress.js') },
  settings: { title: 'Settings', load: () => import('./pages/settings.js') },
};

const main = document.getElementById('app');
let cleanup = null;
let current = 0; // guards against a slow page load finishing after a newer one

function parseHash() {
  const [name, ...params] = location.hash.replace(/^#\/?/, '').split('/');
  return { name: name || 'today', params: params.map(decodeURIComponent) };
}

async function route() {
  const { name, params } = parseHash();
  const page = PAGES[name];
  if (!page) {
    location.replace('#/today');
    return;
  }
  const token = ++current;

  if (typeof cleanup === 'function') cleanup();
  cleanup = null;

  for (const a of document.querySelectorAll('[data-nav]')) {
    const active = a.dataset.nav === (page.nav || name);
    a.classList.toggle('active', active);
    if (active) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  document.title = `${page.title} · Tiếng Việt Daily`;

  try {
    const mod = await page.load();
    if (token !== current) return;
    main.replaceChildren();
    cleanup = await mod.render(main, ...params);
  } catch (err) {
    console.error(err);
    if (token !== current) return;
    main.replaceChildren();
    const p = document.createElement('p');
    p.className = 'wrap error-text';
    p.textContent = `Couldn't load this page: ${err.message}`;
    main.append(p);
  }
  window.scrollTo(0, 0);
}

if (!storageWorks()) document.getElementById('storage-warning').hidden = false;
applySettings();
initTonePopover();
window.addEventListener('hashchange', route);
route();
