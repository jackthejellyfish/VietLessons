// Bank: one note per entry. Add, search (no tones needed), edit, delete, mark shaky.
import { el, renderVi, toast } from '../ui.js';
import { getBank, addEntry, updateEntry, deleteEntry, findDuplicate, splitNote } from '../store.js';
import { norm, stripAll } from '../vi.js';

let query = ''; // remembered while the app is open
let editingId = null;

const noteBox = (value = '') => el('textarea', {
  lang: 'vi', rows: 2, class: 'vi-input note-input', 'aria-label': 'Note',
  placeholder: 'Đi đâu đấy? = where are you going?',
  autocapitalize: 'off', spellcheck: 'false', value,
});

export function render(container) {
  const title = el('h1', {}, 'Bank');
  const list = el('ul', { class: 'entries' });

  // ---------- Add ----------
  const box = noteBox();
  const addForm = el('form', { class: 'add-note' }, box, el('button', { class: 'btn', type: 'submit' }, 'Add'));
  addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!box.value.trim()) return box.focus();
    const dup = findDuplicate(box.value);
    if (!addEntry(box.value)) return toast("Couldn't save.", 'error');
    if (dup) toast('Already in your bank (saved anyway).', 'warn');
    box.value = '';
    box.focus();
    renderList();
  });
  // Ctrl/Cmd+Enter adds; plain Enter makes a new line.
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) addForm.requestSubmit();
  });

  const search = el('input', {
    type: 'search', placeholder: 'Search', 'aria-label': 'Search', class: 'search',
    autocomplete: 'off', spellcheck: 'false', value: query,
    oninput: () => { query = search.value; renderList(); },
  });

  // ---------- List ----------
  function renderList() {
    const bank = getBank();
    title.replaceChildren('Bank ', bank.length ? el('span', { class: 'muted count' }, String(bank.length)) : '');
    search.hidden = bank.length < 2;
    const q = stripAll(norm(query));
    const items = bank
      .filter((e) => !q || stripAll(norm(e.text)).includes(q))
      .sort((a, b) => (a.added < b.added ? 1 : a.added > b.added ? -1 : 0));

    if (!bank.length) return list.replaceChildren(el('li', { class: 'empty muted' }, 'Empty.'));
    if (!items.length) return list.replaceChildren(el('li', { class: 'empty muted' }, 'No matches.'));
    list.replaceChildren(...items.map((e) => (e.id === editingId ? editItem(e) : item(e))));
  }

  function item(e) {
    const { front, back } = splitNote(e.text);
    return el('li', { class: `entry ${e.shaky ? 'is-shaky' : ''}`, dataset: { id: e.id } },
      el('div', { class: 'entry-main' },
        renderVi(front, 'p', 'entry-front'),
        back && el('p', { class: 'entry-back' }, back),
      ),
      el('div', { class: 'entry-actions' },
        el('button', {
          type: 'button', class: 'icon-btn', 'data-action': 'shaky', 'aria-pressed': String(e.shaky),
          title: 'Shaky', 'aria-label': 'Shaky',
        }, e.shaky ? '★' : '☆'),
        el('button', { type: 'button', class: 'icon-btn', 'data-action': 'edit', title: 'Edit', 'aria-label': 'Edit' }, '✎'),
        el('button', { type: 'button', class: 'icon-btn icon-danger', 'data-action': 'delete', title: 'Delete', 'aria-label': 'Delete' }, '×'),
      ),
    );
  }

  function editItem(e) {
    const t = noteBox(e.text);
    t.rows = Math.max(2, e.text.split('\n').length);
    const form = el('form', { class: 'add-note' }, t,
      el('div', { class: 'row' },
        el('button', { class: 'btn', type: 'submit' }, 'Save'),
        el('button', { class: 'btn btn-secondary', type: 'button', onclick: () => { editingId = null; renderList(); } }, 'Cancel')));
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!updateEntry(e.id, { text: t.value })) return toast("Couldn't save.", 'error');
      editingId = null;
      renderList();
    });
    requestAnimationFrame(() => t.focus());
    return el('li', { class: 'entry editing', dataset: { id: e.id } }, form);
  }

  // One click listener for the whole list (event delegation).
  list.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-action]');
    if (!btn) return;
    const id = btn.closest('[data-id]')?.dataset.id;
    const entry = getBank().find((x) => x.id === id);
    if (!entry) return;
    if (btn.dataset.action === 'shaky') {
      updateEntry(id, { shaky: !entry.shaky });
      renderList();
      list.querySelector(`[data-id="${CSS.escape(id)}"] [data-action="shaky"]`)?.focus();
    } else if (btn.dataset.action === 'edit') {
      editingId = id;
      renderList();
    } else if (btn.dataset.action === 'delete') {
      if (!confirm(`Delete "${splitNote(entry.text).front}"?`)) return;
      deleteEntry(id);
      renderList();
    }
  });

  container.append(el('section', { class: 'wrap stack' },
    title,
    el('div', { class: 'bank-layout' },
      el('div', { class: 'bank-side' }, addForm),
      el('div', { class: 'stack-sm' }, search, list))));
  renderList();
}
