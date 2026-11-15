// Checks a lesson file's shape. Returns a list of problems ([] = valid).
// Used by tests.html; run it after adding or editing a lesson.
import { syllables, toneOf, TONES } from './vi.js';

const REGISTERS = ['polite', 'casual', 'neutral', 'text'];
const REGIONS = ['all', 'north', 'central', 'south'];

const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isStrArr = (v, min = 1) => Array.isArray(v) && v.length >= min && v.every(isStr);

// rawText: the file exactly as fetched, to check it's stored as NFC.
export function validateLesson(lesson, rawText, expectedId) {
  const errs = [];
  const need = (cond, msg) => { if (!cond) errs.push(msg); };

  if (rawText != null && rawText !== rawText.normalize('NFC')) {
    const line = rawText.split('\n').findIndex((l) => l !== l.normalize('NFC')) + 1;
    errs.push(`File is not NFC-normalised (first bad line: ${line}).`);
  }
  if (!lesson || typeof lesson !== 'object') return [...errs, 'Not a JSON object.'];

  need(lesson.id === expectedId, `id "${lesson.id}" should be "${expectedId}".`);
  need(Number.isInteger(lesson.unit), 'unit must be a whole number.');
  if (Number.isInteger(lesson.unit) && expectedId) {
    need(Number(expectedId.slice(1, 3)) === lesson.unit, `unit ${lesson.unit} doesn't match the id.`);
  }
  need(isStr(lesson.title), 'title missing.');
  need(isStr(lesson.goal), 'goal missing.');
  need(typeof lesson.verified === 'boolean', 'verified must be true or false.');
  if (lesson.tags !== undefined) need(isStrArr(lesson.tags, 0), 'tags must be a list of strings.');

  // Dialogue
  const d = lesson.dialogue;
  need(d && isStr(d.title), 'dialogue.title missing.');
  need(Array.isArray(d?.lines) && d.lines.length > 0, 'dialogue.lines must be a non-empty list.');
  (d?.lines ?? []).forEach((l, i) => {
    need(isStr(l.who) && isStr(l.vi) && isStr(l.en), `dialogue line ${i + 1}: needs who, vi, en.`);
    if (l.note !== undefined) need(isStr(l.note), `dialogue line ${i + 1}: note must be text.`);
  });

  // Phrases
  need(Array.isArray(lesson.phrases) && lesson.phrases.length > 0, 'phrases must be a non-empty list.');
  (lesson.phrases ?? []).forEach((p, i) => {
    const at = `phrase ${i + 1} (${p.vi ?? '?'})`;
    need(isStr(p.vi) && isStr(p.en), `${at}: needs vi and en.`);
    need(REGISTERS.includes(p.register), `${at}: register must be one of ${REGISTERS.join('/')}.`);
    need(REGIONS.includes(p.region), `${at}: region must be one of ${REGIONS.join('/')}.`);
    if (p.note !== undefined) need(isStr(p.note), `${at}: note must be text.`);
    if (p.standard !== undefined) need(isStr(p.standard), `${at}: standard must be text.`);
    if (lesson.unit === 10) need(isStr(p.standard), `${at}: Da Nang decoder phrases need a standard form.`);
  });

  // Grammar
  const g = lesson.grammar;
  need(g && isStr(g.title) && isStr(g.explain), 'grammar needs title and explain.');
  need(Array.isArray(g?.examples) && g.examples.length > 0, 'grammar.examples must be a non-empty list.');
  (g?.examples ?? []).forEach((ex, i) => need(isStr(ex.vi) && isStr(ex.en), `grammar example ${i + 1}: needs vi and en.`));

  // Exercises
  need(Array.isArray(lesson.exercises) && lesson.exercises.length > 0, 'exercises must be a non-empty list.');
  (lesson.exercises ?? []).forEach((ex, i) => {
    for (const e of exerciseErrors(ex)) errs.push(`exercise ${i + 1} (${ex?.type ?? '?'}): ${e}`);
  });

  // Writing
  const w = lesson.writing;
  need(w && isStr(w.prompt) && isStr(w.model), 'writing needs prompt and model.');
  if (w?.hint !== undefined) need(isStr(w.hint), 'writing.hint must be text.');

  return errs;
}

export function exerciseErrors(ex) {
  const errs = [];
  const need = (cond, msg) => { if (!cond) errs.push(msg); };
  switch (ex?.type) {
    case 'choose':
      need(isStr(ex.prompt), 'needs a prompt.');
      need(isStrArr(ex.options, 2), 'needs at least 2 options.');
      need(Number.isInteger(ex.answer) && ex.answer >= 0 && ex.answer < (ex.options?.length ?? 0), 'answer must be an index into options.');
      if (ex.optionsLang !== undefined) need(['vi', 'en'].includes(ex.optionsLang), 'optionsLang must be vi or en.');
      break;
    case 'gap':
      need(isStr(ex.text) && ex.text.split('___').length === 2, 'text must contain exactly one ___.');
      need(isStrArr(ex.answers), 'needs at least one answer.');
      need(isStr(ex.en), 'needs en.');
      break;
    case 'reorder':
      need(isStrArr(ex.words, 2), 'needs at least 2 words.');
      need(isStr(ex.en), 'needs en.');
      break;
    case 'match': {
      const ok = Array.isArray(ex.pairs) && ex.pairs.length >= 2 && ex.pairs.every((p) => Array.isArray(p) && p.length === 2 && p.every(isStr));
      need(ok, 'pairs must be at least 2 [left, right] pairs.');
      if (ok) {
        need(new Set(ex.pairs.map((p) => p[0])).size === ex.pairs.length, 'left items must be unique.');
        need(new Set(ex.pairs.map((p) => p[1])).size === ex.pairs.length, 'right items must be unique.');
      }
      break;
    }
    case 'translate':
      need(['en-vi', 'vi-en'].includes(ex.direction), 'direction must be en-vi or vi-en.');
      need(isStr(ex.prompt), 'needs a prompt.');
      need(isStrArr(ex.answers), 'needs at least one answer.');
      break;
    case 'tone':
      if (ex.ask === 'pick-the-word') {
        need(TONES.includes(ex.tone), `tone must be one of ${TONES.join(', ')}.`);
        need(isStrArr(ex.options, 2), 'needs at least 2 options.');
        if (isStrArr(ex.options, 2)) {
          need(ex.options.filter((o) => toneOf(o) === ex.tone).length === 1, 'exactly one option must have the target tone.');
        }
      } else {
        need(ex.ask === 'name-the-tone', 'ask must be name-the-tone or pick-the-word.');
        need(isStr(ex.word) && syllables(ex.word).length === 1, 'word must be a single syllable.');
      }
      break;
    default:
      errs.push('unknown exercise type.');
  }
  return errs;
}
