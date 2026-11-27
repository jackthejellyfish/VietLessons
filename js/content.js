// Loads units and lesson files (fetch + cache) and builds the known-word map for writing checks.
import { nfc, buildForms } from './vi.js';
import { getBank, splitNote, TEST_PASS } from './store.js';

const lessonCache = new Map();
let unitsPromise = null;

// NFC-normalise every string in a JSON value, however deeply nested.
export function nfcDeep(v) {
  if (typeof v === 'string') return nfc(v);
  if (Array.isArray(v)) return v.map(nfcDeep);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, nfcDeep(x)]));
  }
  return v;
}

async function getJSON(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url} (${res.status})`);
  return res.json();
}

export function loadUnits() {
  unitsPromise ||= getJSON('data/units.json').then(nfcDeep).catch((err) => {
    unitsPromise = null;
    throw err;
  });
  return unitsPromise;
}

export const LESSON_ID = /^u\d\d-l\d\d$/;

export function loadLesson(id) {
  if (!LESSON_ID.test(id)) return Promise.reject(new Error(`"${id}" is not a lesson id.`));
  if (!lessonCache.has(id)) {
    lessonCache.set(id, getJSON(`data/lessons/${id}.json`).then(nfcDeep).catch((err) => {
      lessonCache.delete(id);
      throw err;
    }));
  }
  return lessonCache.get(id);
}

// How far through a unit I am: lessons done, and the module test result.
export function unitProgress(unit, progress) {
  const done = unit.lessons.filter((id) => progress.lessons[id]?.done).length;
  const test = progress.units?.[unit.n] ?? null;
  return { done, total: unit.lessons.length, test, passed: !!test && test.bestScore >= TEST_PASS };
}

// All lesson ids, in course order.
export async function lessonOrder() {
  const { units } = await loadUnits();
  return units.flatMap((u) => u.lessons);
}

// Every lesson that loads. A broken file is logged and skipped, not fatal.
export async function loadAllLessons() {
  const ids = await lessonOrder();
  const results = await Promise.allSettled(ids.map(loadLesson));
  return results.flatMap((r, i) => {
    if (r.status === 'fulfilled') return [r.value];
    console.warn(`Lesson ${ids[i]} failed to load:`, r.reason);
    return [];
  });
}

// Vietnamese strings in a lesson (for the "did you mean" word map and practice).
export function lessonTexts(lesson) {
  // Texting lessons are full of unmarked words (di dau day) and abbreviations:
  // counting those as "known" would hide missing marks in my writing.
  if (lesson.tags?.includes('texting')) return [];
  const out = [];
  for (const l of lesson.dialogue?.lines ?? []) out.push(l.vi);
  for (const p of lesson.phrases ?? []) {
    out.push(p.vi);
    if (p.standard) out.push(p.standard);
  }
  for (const ex of lesson.grammar?.examples ?? []) out.push(ex.vi);
  if (lesson.writing?.model) out.push(lesson.writing.model);
  return out;
}

// Map of stripped form → known spellings, from every lesson plus my bank.
export async function knownForms() {
  const lessons = await loadAllLessons();
  const texts = lessons.flatMap(lessonTexts);
  // Only the Vietnamese side of my notes: English words like "an" would mask ăn.
  for (const e of getBank()) texts.push(splitNote(e.text).front);
  return buildForms(texts);
}
