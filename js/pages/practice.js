// Placeholder until Phase 3.
import { el } from '../ui.js';

export function render(container) {
  container.append(
    el('section', { class: 'wrap' },
      el('h1', {}, 'Practice'),
      el('p', { class: 'muted' }, 'Coming in Phase 3. For now, use the ', el('a', { href: '#/bank' }, 'Bank'), '.'),
    ),
  );
}
