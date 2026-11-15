import { el, renderVi, toast, downloadJSON, pickJSONFile, today, REGION_LABELS } from '../ui.js';
import { getBank, addEntry, updateEntry, deleteEntry, findDuplicate, importBank, REGIONS } from '../store.js';
import { norm, stripAll } from '../vi.js';

// Filter/sort choices live at module level, so they survive leaving and returning to the page.
const view = { q: '', tag: '', region: '', shaky: '', sort: 'newest' };
let editingId = null;
let formCount = 0;

// Reusable add/edit form. Also used for the quick edit after "+ Save" in lessons (Phase 2).
export function entryForm(initial = {}, { submitLabel = 'Save', onSubmit, onCancel } = {}) {
  const uid = `f${++formCount}`;
  const field = (name, label, control, extra) =>
    el('div', { class: `field field-${name}` },
      el('label', { for: `${uid}-${name}` }, label),
      control,
      extra,
    );

  const vi = el('input', {
    id: `${uid}-vi`, name: 'vi', lang: 'vi', class: 'vi-input', required: true,
    autocomplete: 'off', spellcheck: 'false', value: initial.vi ?? '',
  });
  const dupWarn = el('p', { class: 'warn-text small', hidden: true, 'aria-live': 'polite' });
  const en = el('input', { id: `${uid}-en`, name: 'en', required: true, autocomplete: 'off', value: initial.en ?? '' });
  const note = el('textarea', { id: `${uid}-note`, name: 'note', rows: 2, value: initial.note ?? '' });
  const tags = el('input', {
    id: `${uid}-tags`, name: 'tags', autocomplete: 'off', placeholder: 'cafe, food',
    value: (initial.tags ?? []).join(', '),
  });
  const region = el('select', { id: `${uid}-region`, name: 'region', value: initial.region ?? 'all' },
    REGIONS.map((r) => el('option', { value: r }, REGION_LABELS[r])),
  );
  const source = el('input', {
    id: `${uid}-source`, name: 'source', autocomplete: 'off', placeholder: 'partner, street, lesson…',
    value: initial.source ?? '',
  });

  // Duplicate check runs on "change" (after typing is committed), never mid-composition.
  const checkDup = () => {
    const dup = vi.value.trim() ? findDuplicate(vi.value, initial.id ?? null) : null;
    dupWarn.hidden = !dup;
    dupWarn.textContent = dup ? `You already have "${dup.vi}" (${dup.en}). You can still save it.` : '';
    return dup;
  };
  vi.addEventListener('change', checkDup);
  checkDup();

  const form = el('form', { class: 'entry-form', autocomplete: 'off' },
    el('div', { class: 'grid-2' },
      field('vi', 'Vietnamese', vi, dupWarn),
      field('en', 'English', en),
    ),
    field('note', el('span', {}, 'Note ', el('span', { class: 'muted' }, '(optional)')), note),
    el('div', { class: 'grid-3' },
      field('tags', el('span', {}, 'Tags ', el('span', { class: 'muted' }, '(comma separated)')), tags),
      field('region', 'Region', region),
      field('source', 'Source', source),
    ),
    el('div', { class: 'row' },
      el('button', { class: 'btn', type: 'submit' }, submitLabel),
      onCancel && el('button', { class: 'btn btn-secondary', type: 'button', onclick: onCancel }, 'Cancel'),
    ),
  );

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const data = {
      vi: vi.value, en: en.value, note: note.value,
      tags: tags.value, region: region.value, source: source.value,
    };
    onSubmit?.(data, { dup: checkDup(), form, focus: () => vi.focus() });
  });
  return form;
}

export function render(container) {
  const countEl = el('p', { class: 'muted', 'aria-live': 'polite' });
  const list = el('ul', { class: 'entries' });

  // ---------- Add form ----------
  const addSlot = el('div');
  const buildAddForm = (keep = {}) => {
    addSlot.replaceChildren(entryForm(keep, {
      submitLabel: 'Add to bank',
      onSubmit: (data, { dup }) => {
        const entry = addEntry(data);
        if (!entry) {
          toast(data.vi.trim() && data.en.trim() ? "Couldn't save. Storage may be full or blocked." : 'Vietnamese and English are both needed.', 'error');
          return;
        }
        toast(dup ? `Added (you already had "${dup.vi}").` : `Added "${entry.vi}".`, dup ? 'warn' : 'ok');
        // Keep region and source: handy when adding several from the same place.
        buildAddForm({ region: entry.region, source: entry.source });
        addSlot.querySelector('.vi-input').focus();
        refresh();
      },
    }));
  };
  buildAddForm();

  // ---------- Filters ----------
  const search = el('input', {
    type: 'search', id: 'bank-search', placeholder: 'Search (no need to type tones)',
    autocomplete: 'off', spellcheck: 'false', value: view.q,
    oninput: () => { view.q = search.value; renderList(); },
  });
  const tagSel = el('select', { id: 'bank-tag', onchange: () => { view.tag = tagSel.value; renderList(); } });
  const regionSel = el('select', {
    id: 'bank-region', value: view.region,
    onchange: () => { view.region = regionSel.value; renderList(); },
  },
    el('option', { value: '' }, 'Any region'),
    REGIONS.map((r) => el('option', { value: r }, REGION_LABELS[r])),
  );
  const shakySel = el('select', {
    id: 'bank-shaky', value: view.shaky,
    onchange: () => { view.shaky = shakySel.value; renderList(); },
  },
    el('option', { value: '' }, 'Shaky or not'),
    el('option', { value: 'yes' }, 'Only shaky'),
    el('option', { value: 'no' }, 'Not shaky'),
  );
  const sortSel = el('select', {
    id: 'bank-sort', value: view.sort,
    onchange: () => { view.sort = sortSel.value; renderList(); },
  },
    el('option', { value: 'newest' }, 'Newest first'),
    el('option', { value: 'oldest' }, 'Oldest first'),
    el('option', { value: 'az' }, 'A–Z'),
  );
  const labelled = (id, text, control) =>
    el('div', { class: 'field' }, el('label', { for: id }, text), control);

  const filters = el('div', { class: 'filters' },
    labelled('bank-search', 'Search', search),
    labelled('bank-tag', 'Tag', tagSel),
    labelled('bank-region', 'Region', regionSel),
    labelled('bank-shaky', 'Shaky', shakySel),
    labelled('bank-sort', 'Sort', sortSel),
  );

  // Tag options depend on the bank, so rebuild them whenever it changes.
  function fillTags(bank) {
    const all = [...new Set(bank.flatMap((e) => e.tags))].sort((a, b) => a.localeCompare(b, 'vi'));
    if (view.tag && !all.includes(view.tag)) view.tag = '';
    tagSel.replaceChildren(el('option', { value: '' }, 'Any tag'), ...all.map((t) => el('option', { value: t }, t)));
    tagSel.value = view.tag;
  }

  // ---------- List ----------
  function renderList() {
    const bank = getBank();
    const q = stripAll(norm(view.q));
    let items = bank.filter((e) => {
      if (view.tag && !e.tags.includes(view.tag)) return false;
      if (view.region && e.region !== view.region) return false;
      if (view.shaky === 'yes' && !e.shaky) return false;
      if (view.shaky === 'no' && e.shaky) return false;
      if (q) {
        const hay = stripAll(norm([e.vi, e.en, e.note, e.tags.join(' ')].join(' ')));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (view.sort === 'az') items.sort((a, b) => a.vi.localeCompare(b.vi, 'vi'));
    else items.sort((a, b) => (a.added < b.added ? -1 : a.added > b.added ? 1 : 0));
    if (view.sort === 'newest') items.reverse();

    const shaky = bank.filter((e) => e.shaky).length;
    countEl.textContent = bank.length
      ? `${bank.length} ${bank.length === 1 ? 'entry' : 'entries'}, ${shaky} shaky` +
        (items.length !== bank.length ? `. Showing ${items.length}.` : '.')
      : '';
    filters.hidden = bank.length === 0;

    if (!bank.length) {
      list.replaceChildren(el('li', { class: 'empty' },
        el('p', {}, 'Your bank is empty.'),
        el('p', { class: 'muted' }, 'Add words and phrases you hear around Da Nang or learn from your partner. Nothing is added unless you add it.'),
      ));
      return;
    }
    if (!items.length) {
      list.replaceChildren(el('li', { class: 'empty' }, el('p', { class: 'muted' }, 'No entries match.')));
      return;
    }
    list.replaceChildren(...items.map((e) => (e.id === editingId ? editItem(e) : item(e))));
  }

  function item(e) {
    const date = new Date(e.added);
    return el('li', { class: 'entry card', dataset: { id: e.id } },
      el('div', { class: 'entry-main' },
        renderVi(e.vi, 'p', 'vi-big'),
        el('p', { class: 'entry-en' }, e.en),
        e.note && el('p', { class: 'entry-note' }, e.note),
        el('div', { class: 'meta' },
          e.shaky && el('span', { class: 'badge badge-shaky' }, 'shaky'),
          e.region !== 'all' && el('span', { class: 'badge' }, REGION_LABELS[e.region]),
          e.tags.map((t) => el('button', {
            type: 'button', class: 'chip', 'data-action': 'tag', 'data-tag': t, title: `Show only "${t}"`,
          }, '#' + t)),
          e.source && el('span', { class: 'muted small' }, `from ${e.source}`),
          !isNaN(date) && el('span', { class: 'muted small' },
            date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })),
        ),
      ),
      el('div', { class: 'entry-actions' },
        el('button', {
          type: 'button', class: 'btn btn-small btn-secondary', 'data-action': 'shaky',
          'aria-pressed': String(e.shaky),
        }, e.shaky ? 'Shaky ✓' : 'Mark shaky'),
        el('button', { type: 'button', class: 'btn btn-small btn-secondary', 'data-action': 'edit' }, 'Edit'),
        el('button', { type: 'button', class: 'btn btn-small btn-danger-quiet', 'data-action': 'delete' }, 'Delete'),
      ),
    );
  }

  function editItem(e) {
    const form = entryForm(e, {
      submitLabel: 'Save changes',
      onSubmit: (data, { dup }) => {
        const saved = updateEntry(e.id, data);
        if (!saved) return toast("Couldn't save. Check Vietnamese and English are filled in.", 'error');
        editingId = null;
        toast(dup ? `Saved (you also have "${dup.vi}").` : 'Saved.', dup ? 'warn' : 'ok');
        refresh();
      },
      onCancel: () => { editingId = null; renderList(); },
    });
    const li = el('li', { class: 'entry card editing', dataset: { id: e.id } }, form);
    requestAnimationFrame(() => form.querySelector('.vi-input')?.focus());
    return li;
  }

  // One click listener for the whole list (event delegation): find which
  // button was clicked and which entry it belongs to.
  list.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-action]');
    if (!btn) return;
    const id = btn.closest('[data-id]')?.dataset.id;
    const entry = getBank().find((x) => x.id === id);
    if (!entry) return;
    switch (btn.dataset.action) {
      case 'shaky':
        if (!updateEntry(id, { shaky: !entry.shaky })) toast("Couldn't save.", 'error');
        renderList();
        list.querySelector(`[data-id="${CSS.escape(id)}"] [data-action="shaky"]`)?.focus();
        break;
      case 'edit':
        editingId = id;
        renderList();
        break;
      case 'delete':
        if (!confirm(`Delete "${entry.vi}"?`)) return;
        if (deleteEntry(id)) toast(`Deleted "${entry.vi}".`, 'ok');
        else toast("Couldn't delete.", 'error');
        refresh();
        break;
      case 'tag':
        view.tag = btn.dataset.tag;
        tagSel.value = view.tag;
        renderList();
        break;
    }
  });

  function refresh() {
    fillTags(getBank());
    renderList();
  }

  // ---------- Export / import ----------
  const tools = el('div', { class: 'row' },
    el('button', { class: 'btn btn-secondary', onclick: () => {
      const bank = getBank();
      downloadJSON(`tieng-viet-bank-${today()}.json`, {
        app: 'tieng-viet-daily', version: 1, exported: new Date().toISOString(), bank,
      });
      toast(`Exported ${bank.length} entries.`, 'ok');
    } }, 'Export bank'),
    el('button', { class: 'btn btn-secondary', onclick: async () => {
      try {
        const data = await pickJSONFile();
        if (!data) return;
        const entries = Array.isArray(data) ? data : data.bank;
        if (!Array.isArray(entries)) throw new Error('No bank entries found in this file.');
        const r = importBank(entries);
        if (!r) throw new Error("Couldn't save. Storage may be full or blocked.");
        let msg = `Imported: ${r.added} added, ${r.skipped} already there`;
        if (r.invalid) msg += `, ${r.invalid} invalid skipped`;
        toast(msg + '.', 'ok', 6000);
        refresh();
      } catch (err) {
        toast(err.message, 'error', 6000);
      }
    } }, 'Import bank…'),
  );

  container.append(
    el('section', { class: 'wrap stack' },
      el('div', { class: 'page-head' }, el('h1', {}, 'My bank'), tools),
      el('section', { class: 'card', 'aria-labelledby': 'add-h' },
        el('h2', { id: 'add-h' }, 'Add an entry'),
        addSlot,
      ),
      el('section', { 'aria-label': 'Entries', class: 'stack' }, filters, countEl, list),
    ),
  );
  refresh();
}
