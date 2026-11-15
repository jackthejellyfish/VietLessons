import { el, toast, downloadJSON, pickJSONFile, today } from '../ui.js';
import { getSettings, setSettings, exportAll, importAll, hasExtras, resetProgress } from '../store.js';

const MODES = [
  ['strict', 'Strict', 'Tone marks must be right. A missing or wrong tone counts as wrong.'],
  ['tone-lenient', 'Tone-lenient', 'A wrong tone still passes, but you get a warning.'],
  ['ignore-marks', 'Ignore all marks', 'Only the letters are checked: "Duong" matches "Đường".'],
];

export function render(container) {
  const settings = getSettings();

  const modeGroup = el('fieldset', { class: 'card' },
    el('legend', {}, 'Grading mode'),
    MODES.map(([value, label, help]) =>
      el('label', { class: 'radio' },
        el('input', {
          type: 'radio', name: 'gradeMode', value,
          checked: settings.gradeMode === value,
          onchange: () => {
            if (setSettings({ gradeMode: value })) toast(`Grading mode: ${label}`, 'ok');
            else toast("Couldn't save the setting.", 'error');
          },
        }),
        el('span', {}, el('strong', {}, label), el('br'), el('span', { class: 'muted small' }, help)),
      ),
    ),
  );

  const dataCard = el('section', { class: 'card' },
    el('h2', {}, 'Backup'),
    el('p', { class: 'muted' },
      'Everything is stored only in this browser. Export regularly so you have a copy. ',
      'Import merges bank entries by id: entries you already have are skipped.'),
    el('div', { class: 'row' },
      el('button', { class: 'btn', onclick: () => {
        downloadJSON(`tieng-viet-daily-${today()}.json`, exportAll());
        toast('Exported all data.', 'ok');
      } }, 'Export all data'),
      el('button', { class: 'btn btn-secondary', onclick: onImport }, 'Import…'),
    ),
  );

  const dangerCard = el('section', { class: 'card' },
    el('h2', {}, 'Reset progress'),
    el('p', { class: 'muted' }, 'Clears lesson scores, streak and the daily checklist. Your bank is never touched.'),
    el('button', { class: 'btn btn-danger', onclick: () => {
      if (!confirm('Reset all lesson progress and your streak? Your bank stays as it is.')) return;
      if (resetProgress()) toast('Progress reset.', 'ok');
      else toast("Couldn't reset progress.", 'error');
    } }, 'Reset progress'),
  );

  container.append(
    el('section', { class: 'wrap stack' },
      el('h1', {}, 'Settings'),
      modeGroup,
      dataCard,
      dangerCard,
    ),
  );
}

async function onImport() {
  try {
    const data = await pickJSONFile();
    if (!data) return;
    let replaceOthers = false;
    if (hasExtras(data)) {
      replaceOthers = confirm(
        'This file also has progress and settings.\n\nOK: replace your progress and settings with the ones in the file.\nCancel: only merge the bank.');
    }
    const r = importAll(data, { replaceOthers });
    let msg = `Bank: ${r.added} added, ${r.skipped} already there`;
    if (r.invalid) msg += `, ${r.invalid} invalid skipped`;
    if (replaceOthers) msg += '. Progress and settings replaced';
    toast(msg + '.', 'ok', 6000);
    // Re-run the router so this page redraws with the imported settings.
    if (replaceOthers) window.dispatchEvent(new HashChangeEvent('hashchange'));
  } catch (err) {
    toast(err.message, 'error', 6000);
  }
}
