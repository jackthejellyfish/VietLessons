// localStorage wrapper. Every read/write is in try/catch: storage can be
// blocked (private mode, full disk) and must never crash the app.
import { nfc, norm } from './vi.js';

const KEYS = {
  bank: 'vd.bank.v1',
  progress: 'vd.progress.v1',
  settings: 'vd.settings.v1',
};

export const REGIONS = ['all', 'north', 'central', 'south'];
export const GRADE_MODES = ['strict', 'tone-lenient', 'ignore-marks'];

const DEFAULT_SETTINGS = { gradeMode: 'strict', showEnglish: true, toneColours: false };
const emptyProgress = () => ({
  lessons: {},
  days: [],
  daily: { date: '', lesson: false, practice: false, writing: false },
});

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const val = JSON.parse(raw);
    return val ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// ---------- Settings ----------

export function getSettings() {
  const s = { ...DEFAULT_SETTINGS, ...read(KEYS.settings, {}) };
  if (!GRADE_MODES.includes(s.gradeMode)) s.gradeMode = 'strict';
  return s;
}

export function setSettings(patch) {
  return write(KEYS.settings, { ...getSettings(), ...patch });
}

// ---------- Progress ----------

export function getProgress() {
  const p = read(KEYS.progress, null);
  if (!p || typeof p !== 'object') return emptyProgress();
  return { ...emptyProgress(), ...p };
}

export function saveProgress(p) {
  return write(KEYS.progress, p);
}

export function resetProgress() {
  return write(KEYS.progress, emptyProgress());
}

// ---------- Bank ----------

export function getBank() {
  const b = read(KEYS.bank, []);
  return Array.isArray(b) ? b : [];
}

function saveBank(bank) {
  return write(KEYS.bank, bank);
}

function newId(bank) {
  const taken = new Set(bank.map((e) => e.id));
  let t = Date.now();
  while (taken.has('b_' + t)) t++;
  return 'b_' + t;
}

function cleanTags(tags) {
  const list = Array.isArray(tags) ? tags : String(tags ?? '').split(',');
  const out = [];
  for (const t of list) {
    const tag = nfc(t).trim().toLocaleLowerCase('vi');
    if (tag && !out.includes(tag)) out.push(tag);
  }
  return out;
}

// Turn any input object into a valid bank entry, or null if vi/en are missing.
export function cleanEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const vi = nfc(raw.vi).trim();
  const en = nfc(raw.en).trim();
  if (!vi || !en) return null;
  const now = new Date().toISOString();
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : '',
    vi,
    en,
    note: nfc(raw.note).trim(),
    tags: cleanTags(raw.tags),
    region: REGIONS.includes(raw.region) ? raw.region : 'all',
    source: nfc(raw.source).trim(),
    shaky: !!raw.shaky,
    added: typeof raw.added === 'string' ? raw.added : now,
    updated: typeof raw.updated === 'string' ? raw.updated : now,
  };
}

// Existing entry with the same norm(vi), ignoring `exceptId`.
export function findDuplicate(vi, exceptId = null) {
  const k = norm(vi);
  return getBank().find((e) => e.id !== exceptId && norm(e.vi) === k) || null;
}

// Returns the saved entry, or null if invalid or storage failed.
export function addEntry(data) {
  const bank = getBank();
  const entry = cleanEntry({ ...data, id: '', added: null, updated: null });
  if (!entry) return null;
  entry.id = newId(bank);
  bank.push(entry);
  return saveBank(bank) ? entry : null;
}

export function updateEntry(id, patch) {
  const bank = getBank();
  const i = bank.findIndex((e) => e.id === id);
  if (i < 0) return null;
  const entry = cleanEntry({ ...bank[i], ...patch, id, added: bank[i].added, updated: null });
  if (!entry) return null;
  bank[i] = entry;
  return saveBank(bank) ? entry : null;
}

export function deleteEntry(id) {
  return saveBank(getBank().filter((e) => e.id !== id));
}

// Merge entries by id: new ids are added, existing ids skipped.
// Returns { added, skipped, invalid } or null if storage failed.
export function importBank(entries) {
  const bank = getBank();
  const ids = new Set(bank.map((e) => e.id));
  let added = 0, skipped = 0, invalid = 0;
  for (const raw of Array.isArray(entries) ? entries : []) {
    const entry = cleanEntry(raw);
    if (!entry) { invalid++; continue; }
    if (!entry.id) entry.id = newId(bank);
    if (ids.has(entry.id)) { skipped++; continue; }
    ids.add(entry.id);
    bank.push(entry);
    added++;
  }
  if (added && !saveBank(bank)) return null;
  return { added, skipped, invalid };
}

// ---------- Export / import of everything ----------

export function exportAll() {
  return {
    app: 'tieng-viet-daily',
    version: 1,
    exported: new Date().toISOString(),
    bank: getBank(),
    progress: getProgress(),
    settings: getSettings(),
  };
}

// Accepts a full export, { bank: [...] }, or a bare array of entries.
// The bank is always merged; progress/settings are replaced only if asked.
export function importAll(data, { replaceOthers = false } = {}) {
  const entries = Array.isArray(data) ? data : data?.bank;
  if (!Array.isArray(entries)) throw new Error('No bank entries found in this file.');
  const result = importBank(entries);
  if (!result) throw new Error('Could not save. Browser storage may be full or blocked.');
  if (replaceOthers && !Array.isArray(data)) {
    if (data.progress && typeof data.progress === 'object') saveProgress({ ...emptyProgress(), ...data.progress });
    if (data.settings && typeof data.settings === 'object') setSettings(data.settings);
  }
  return result;
}

// True if the file has progress or settings that could be imported.
export function hasExtras(data) {
  return !Array.isArray(data) && !!(data?.progress || data?.settings);
}

// Quick check that storage works at all, for a warning banner.
export function storageWorks() {
  try {
    const k = 'vd.test';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}
