// Builds practice exercises from completed lessons or from my bank.
// Types: quiz, tone, gap, translate, mixed. Writing prompts are built separately.
import { shuffle } from './ui.js';
import { syllables, wordKey, toneOf, norm } from './vi.js';
import { lessonTexts } from './content.js';
import { splitNote } from './store.js';

const pickN = (arr, n) => shuffle(arr).slice(0, n);

// Remove duplicates by a key function.
function uniqueBy(arr, key) {
  const seen = new Set();
  return arr.filter((x) => {
    const k = key(x);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ---------- Tone items from any Vietnamese text ----------
function toneItems(texts, n) {
  const words = uniqueBy(texts.flatMap(syllables).map(wordKey).filter((w) => w && /\p{L}/u.test(w)), (w) => w);
  if (words.length < 3) return [];
  const items = [];
  for (const w of pickN(words, n)) {
    const t = toneOf(w);
    const others = uniqueBy(words.filter((x) => toneOf(x) !== t), toneOf); // one word per other tone
    // Every other item: "which word has tone X?" when there are distractors.
    if (items.length % 2 === 1 && others.length >= 2) {
      items.push({ type: 'tone', ask: 'pick-the-word', tone: t, options: shuffle([w, ...pickN(others, 2)]) });
    } else {
      items.push({ type: 'tone', ask: 'name-the-tone', word: w });
    }
  }
  return items;
}

// ---------- Gap items: blank one word of a sentence ----------
function gapFrom(vi, en) {
  const parts = syllables(vi);
  if (parts.length < 2) return null;
  const candidates = parts.map((p, i) => [i, wordKey(p)]).filter(([, w]) => w);
  if (!candidates.length) return null;
  const [i] = candidates[Math.floor(Math.random() * candidates.length)];
  // Split "đấy?" into lead punctuation / word / trailing punctuation, and keep the punctuation.
  const [, lead, answer, trail] = parts[i].match(/^([^\p{L}]*)(.*?)([^\p{L}]*)$/u);
  const blanked = parts.map((p, j) => (j === i ? `${lead}___${trail}` : p));
  return { type: 'gap', text: blanked.join(' '), en, answers: [answer] };
}

// ---------- From lessons ----------
function lessonPairs(lessons) {
  // Vietnamese/English pairs I can be tested on.
  return uniqueBy(lessons.flatMap((l) => [
    ...l.phrases.map((p) => ({ vi: p.vi, en: p.en })),
    ...l.dialogue.lines.map((d) => ({ vi: d.vi, en: d.en })),
    ...l.grammar.examples.map((g) => ({ vi: g.vi, en: g.en })),
  ]), (p) => norm(p.vi));
}

export function fromLessons(lessons, type, n = 5) {
  if (!lessons.length) return [];
  const exercises = lessons.flatMap((l) => l.exercises);
  const pairs = lessonPairs(lessons);
  switch (type) {
    case 'quiz':
      return pickN(exercises.filter((e) => ['choose', 'match', 'reorder', 'tone'].includes(e.type)), n);
    case 'tone':
      return toneItems(lessons.flatMap(lessonTexts), n);
    case 'gap':
      return pickN([
        ...exercises.filter((e) => e.type === 'gap'),
        ...pairs.map((p) => gapFrom(p.vi, p.en)).filter(Boolean),
      ], n);
    case 'translate':
      return pickN([
        ...exercises.filter((e) => e.type === 'translate'),
        ...lessons.flatMap((l) => l.phrases).map((p) => ({ type: 'translate', direction: 'en-vi', prompt: p.en, answers: [p.vi] })),
      ], n);
    case 'mixed':
    default: {
      const mix = [
        ...pickN(exercises, n),
        ...toneItems(lessons.flatMap(lessonTexts), 2),
        ...pickN(pairs.map((p) => gapFrom(p.vi, p.en)).filter(Boolean), 2),
      ];
      return pickN(mix, n);
    }
  }
}

// ---------- From the bank ----------
function bankChoose(entry, bank) {
  const others = pickN(uniqueBy(bank.filter((e) => e.id !== entry.id), (e) => norm(e.en)), 2);
  if (others.length < 2) return null;
  const toEn = Math.random() < 0.5;
  const options = shuffle([entry, ...others]);
  return toEn
    ? { type: 'choose', prompt: 'What does this mean?', vi: entry.vi, options: options.map((e) => e.en), optionsLang: 'en', answer: options.indexOf(entry), why: entry.note || undefined }
    : { type: 'choose', prompt: `Which one means “${entry.en}”?`, options: options.map((e) => e.vi), answer: options.indexOf(entry), why: entry.note || undefined };
}

// Bank notes become { vi, en } pairs; only notes with a meaning part can be quizzed.
function bankPairs(bank) {
  return bank.map((e) => {
    const { front, back } = splitNote(e.text);
    return { id: e.id, vi: front, en: back, shaky: e.shaky };
  });
}

export function fromBank(rawBank, type, n = 5) {
  const all = bankPairs(rawBank);
  if (type === 'tone') return toneItems(all.map((e) => e.vi), n);
  const bank = all.filter((e) => e.en);
  if (!bank.length) return [];
  // Shaky entries come up first.
  const ordered = [...shuffle(bank.filter((e) => e.shaky)), ...shuffle(bank.filter((e) => !e.shaky))];
  switch (type) {
    case 'quiz': {
      const items = ordered.slice(0, n).map((e) => bankChoose(e, bank)).filter(Boolean);
      if (bank.length >= 4 && n >= 4) {
        items.splice(n - 1, 1, { type: 'match', pairs: pickN(uniqueBy(bank, (e) => e.en), 4).map((e) => [e.vi, e.en]) });
      }
      return items.slice(0, n);
    }
    case 'gap':
      return ordered.map((e) => gapFrom(e.vi, e.en)).filter(Boolean).slice(0, n);
    case 'translate':
      return ordered.slice(0, n).map((e) => ({ type: 'translate', direction: 'en-vi', prompt: e.en, answers: [e.vi] }));
    default:
      return pickN([...fromBank(rawBank, 'quiz', n), ...fromBank(rawBank, 'gap', 2), ...fromBank(rawBank, 'translate', 2)], n);
  }
}

// ---------- Writing prompts ----------
export function writingFromLessons(lessons) {
  const withWriting = lessons.filter((l) => l.writing);
  return withWriting.length ? withWriting[Math.floor(Math.random() * withWriting.length)].writing : null;
}

export function writingFromBank(rawBank) {
  const bank = bankPairs(rawBank);
  if (!bank.length) return null;
  const picks = [...shuffle(bank.filter((e) => e.shaky)), ...shuffle(bank.filter((e) => !e.shaky))].slice(0, 3);
  return {
    prompt: `Write 2–3 sentences using: ${picks.map((e) => e.vi).join(' · ')}`,
    model: picks.map((e) => e.vi).join(' / '),
  };
}
