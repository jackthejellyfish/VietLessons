// Vietnamese text helpers. Pure functions, no DOM, so tests.html can check them.

// The five tone marks as combining characters (seen after NFD decomposition).
const TONE_MARKS = {
  '̀': 'huyền', // grave  `
  '́': 'sắc',   // acute  ´
  '̃': 'ngã',   // tilde  ~
  '̉': 'hỏi',   // hook   ̉
  '̣': 'nặng',  // dot below
};
const TONE_RE = /[̣̀́̃̉]/g;
const ALL_MARKS_RE = /[̀-ͯ]/g; // includes U+031B (horn) and vowel marks

export const TONES = ['ngang', 'huyền', 'sắc', 'hỏi', 'ngã', 'nặng'];

// Short descriptions for the tone popover (used from Phase 2).
// `mark` shows the mark on the letter a, which is clearer than a bare accent.
export const TONE_INFO = {
  ngang: { mark: 'a', desc: 'level, no mark', how: 'Flat, mid pitch. Just hold it steady.' },
  huyền: { mark: 'à', desc: 'low falling', how: 'Start lowish and fall gently. Relaxed, a bit breathy.' },
  sắc:   { mark: 'á', desc: 'rising', how: 'Start mid and rise sharply, like a surprised "huh?".' },
  hỏi:   { mark: 'ả', desc: 'dipping', how: 'Dip low, then come back up a little. In Da Nang and the South it sounds like ngã.' },
  ngã:   { mark: 'ã', desc: 'broken rising', how: 'Rise with a catch or break in the middle (North). Many speakers merge it with hỏi.' },
  nặng:  { mark: 'ạ', desc: 'low, cut off', how: 'Low and short, stopped abruptly with a tight throat.' },
};

export function nfc(s) {
  return String(s ?? '').normalize('NFC');
}

// Comparison form: NFC, trimmed, single spaces, lowercase, trailing .?! dropped.
export function norm(s) {
  return nfc(s)
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('vi')
    .replace(/[.?!]+$/, '')
    .trim();
}

// Remove only the tone marks, keep vowel marks: Việt → Viêt, được → đươc.
export function stripTones(s) {
  return nfc(s).normalize('NFD').replace(TONE_RE, '').normalize('NFC');
}

// Remove every mark and map đ → d: Đường → Duong.
export function stripAll(s) {
  return nfc(s)
    .normalize('NFD')
    .replace(ALL_MARKS_RE, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFC');
}

// Tone of one syllable. Scans the whole NFD string because mark order varies.
export function toneOf(syllable) {
  for (const ch of nfc(syllable).normalize('NFD')) {
    if (TONE_MARKS[ch]) return TONE_MARKS[ch];
  }
  return 'ngang';
}

export function syllables(s) {
  return nfc(s).trim().split(/\s+/).filter(Boolean);
}

// Answer key: norm() plus commas and other inner punctuation removed,
// so "Chào anh, ạ" still matches "Chào anh ạ".
function key(s) {
  return norm(s).replace(/[.,;:!?"“”…]/g, ' ').replace(/\s+/g, ' ').trim();
}

// Grade a typed answer. `pass` says whether it counts as right in this mode.
export function grade(answer, accepted = [], mode = 'strict') {
  const a = key(answer);
  if (!a) return { result: 'wrong', pass: false };

  if (mode === 'ignore-marks') {
    const sa = stripAll(a);
    const hit = accepted.find((x) => stripAll(key(x)) === sa);
    return hit !== undefined
      ? { result: 'correct', matched: hit, pass: true }
      : { result: 'wrong', pass: false };
  }

  const exact = accepted.find((x) => key(x) === a);
  if (exact !== undefined) return { result: 'correct', matched: exact, pass: true };

  const ta = stripTones(a);
  const near = accepted.find((x) => stripTones(key(x)) === ta);
  if (near !== undefined) {
    return { result: 'tones-off', matched: near, pass: mode === 'tone-lenient' };
  }
  return { result: 'wrong', pass: false };
}

// Character-level diff of what I typed against the expected answer.
// Returns segments { text, status, typed? }:
//   same    – matches
//   tone    – right letter, wrong/missing tone mark (text = expected, typed = mine)
//   wrong   – different letter (text = expected, typed = mine)
//   missing – in expected, not typed
//   extra   – typed, not in expected
export function diff(answer, expected) {
  const clean = (s) => nfc(s).trim().replace(/\s+/g, ' ');
  const A = [...clean(answer)];
  const E = [...clean(expected)];
  const low = (c) => c.toLocaleLowerCase('vi');

  // Substitution cost: cheaper when only marks differ, so they align together.
  const cost = (a, e) => {
    if (low(a) === low(e)) return 0;
    if (stripTones(low(a)) === stripTones(low(e))) return 0.3;
    if (stripAll(low(a)) === stripAll(low(e))) return 0.6;
    return 1;
  };

  // Standard Levenshtein table.
  const n = A.length, m = E.length;
  const d = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 0; i <= n; i++) d[i][0] = i;
  for (let j = 0; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      d[i][j] = Math.min(
        d[i - 1][j - 1] + cost(A[i - 1], E[j - 1]),
        d[i - 1][j] + 1, // extra char typed
        d[i][j - 1] + 1, // char missing
      );
    }
  }

  // Walk back from the end to recover the alignment.
  const out = [];
  let i = n, j = m;
  const eq = (x, y) => Math.abs(x - y) < 1e-9;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && eq(d[i][j], d[i - 1][j - 1] + cost(A[i - 1], E[j - 1]))) {
      const c = cost(A[i - 1], E[j - 1]);
      const status = c === 0 ? 'same' : c === 0.3 ? 'tone' : 'wrong';
      out.push(status === 'same'
        ? { text: E[j - 1], status }
        : { text: E[j - 1], typed: A[i - 1], status });
      i--; j--;
    } else if (j > 0 && eq(d[i][j], d[i][j - 1] + 1)) {
      out.push({ text: E[j - 1], status: 'missing' });
      j--;
    } else {
      out.push({ text: A[i - 1], status: 'extra' });
      i--;
    }
  }
  out.reverse();

  // Merge runs with the same status.
  const merged = [];
  for (const seg of out) {
    const last = merged[merged.length - 1];
    if (last && last.status === seg.status) {
      last.text += seg.text;
      if (seg.typed !== undefined) last.typed = (last.typed ?? '') + seg.typed;
    } else {
      merged.push({ ...seg });
    }
  }
  return merged;
}

// Strip punctuation around a word and lowercase it, for word lookups.
export function wordKey(w) {
  return nfc(w).toLocaleLowerCase('vi').replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
}

// Build the map stripAll(form) → Set(forms) from any list of Vietnamese strings.
export function buildForms(texts) {
  const map = new Map();
  for (const t of texts) {
    for (const syl of syllables(t)) {
      const w = wordKey(syl);
      if (!w) continue;
      const k = stripAll(w);
      if (!map.has(k)) map.set(k, new Set());
      map.get(k).add(w);
    }
  }
  return map;
}

// If `word` isn't a known form but looks like one with marks missing/wrong,
// return the known forms it might be. Otherwise [].
export function didYouMean(word, knownForms) {
  const w = wordKey(word);
  if (!w) return [];
  const forms = knownForms.get(stripAll(w));
  if (!forms || forms.has(w)) return [];
  return [...forms];
}
