// Placeholder until Phase 2.
import { el } from '../ui.js';

export function render(container) {
  container.append(
    el('section', { class: 'wrap' },
      el('h1', {}, 'Lessons'),
      el('p', { class: 'muted' }, 'Coming in Phase 2. For now, use the ', el('a', { href: '#/bank' }, 'Bank'), '.'),
    ),
  );
}
