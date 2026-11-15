# Tiếng Việt Daily: build plan

A personal, daily-use Vietnamese study site. One user (me, Jack). English speaker, lives in Da Nang, learns Vietnamese mostly through text, so every word must be readable and every pronunciation point explained in writing.

## 0. How to work with me

- Build **one phase at a time** (section 9). At the end of each phase: make sure it runs, git commit, then tell me in 5 lines or fewer what changed and how to test it. Then stop and wait.
- I have HTML/CSS and decent JS. I'm learning. When you first use a key concept (ES modules, localStorage, event delegation, Unicode normalisation, etc.), add a **1–3 line plain explanation** in your reply, not a tutorial. Keep code comments short and useful.
- Keep it **lightweight**. No frameworks, no npm packages, no build step, no backend, no accounts, **no audio**. Ask before adding any dependency or feature that isn't in this plan.
- Nothing is ever added to my vocab bank automatically. The bank starts empty.

## 1. Stack and constraints

- Plain HTML, CSS, JavaScript with **ES modules** (`<script type="module">`). No bundler.
- Static site. Run locally with `python3 -m http.server 8000` (modules and `fetch` need a server, not `file://`). Deployable as-is to Vercel or GitHub Pages.
- Storage: `localStorage` only, wrapped in `js/store.js` with try/catch (it can throw or come back empty). Keys are versioned: `vd.bank.v1`, `vd.progress.v1`, `vd.settings.v1`. Include **Export all data** and **Import** (JSON file) in Settings so I can back up.
- Hash router (`#/today`, `#/lessons`, `#/lesson/u01-l01`, `#/practice`, `#/bank`, `#/progress`, `#/settings`).
- System font stack, no external fonts or CDNs. Vietnamese text at least 18px, clear line spacing, so stacked diacritics aren't clipped. Mobile-friendly and works in light and dark mode (`prefers-color-scheme`).
- Every string of Vietnamese from any source (lesson files, user input, imports) is normalised to **NFC** before storing or comparing.
- Wrap Vietnamese text in elements with `lang="vi"`.

## 2. File structure

```
index.html
tests.html              # runs vi.js assertions, shows pass/fail
css/style.css
js/app.js               # router + mounts pages
js/store.js             # localStorage wrapper + export/import
js/vi.js                # all Vietnamese text helpers (section 4)
js/ui.js                # small helpers: el(), renderVi(), toasts
js/pages/today.js
js/pages/lessons.js     # unit list + lesson list
js/pages/lesson.js      # one lesson, runs its steps
js/pages/practice.js
js/pages/bank.js
js/pages/progress.js
js/pages/settings.js
js/exercises/           # choose.js gap.js reorder.js match.js translate.js tone.js
data/units.json         # ordered list of units and lesson ids
data/lessons/u01-l01.json
content/TODO-check.md   # things to verify with my partner (see section 8)
README.md
```

## 3. Data models

**Bank entry**
```json
{ "id": "b_1731670000000", "vi": "cho anh một ly cà phê", "en": "can I have a coffee",
  "note": "", "tags": ["cafe"], "region": "all", "source": "partner",
  "shaky": false, "added": "2026-11-15T13:00:00.000Z", "updated": "2026-11-15T13:00:00.000Z" }
```
`vi` and `en` are required. `region` is one of `all | north | central | south`. `source` is free text.

**Progress** `{ lessons: { "u01-l01": { done: true, bestScore: 0.8, lastDone: "2026-11-15" } }, days: ["2026-11-15"], daily: { date: "2026-11-15", lesson: false, practice: false, writing: false } }`. Dates use the local timezone (`YYYY-MM-DD`).

**Settings** `{ gradeMode: "strict" | "tone-lenient" | "ignore-marks", showEnglish: true, toneColours: false }`. Default `strict`.

**Lesson file** (`data/lessons/<id>.json`). The sample in section 10 is the reference.
```
id, unit, title, goal, verified (bool, default false),
dialogue: { title, lines: [{ who, vi, en, note? }] },
phrases:  [{ vi, en, register: polite|casual|neutral|text, region: all|north|central|south, note? }],
grammar:  { title, explain, examples: [{ vi, en }] },
exercises: [ ... types in section 6 ... ],
writing:  { prompt, model, hint? }
```
For Da Nang decoder items only, a phrase may also have `standard` (the Northern/standard equivalent).

## 4. `js/vi.js`: Vietnamese text helpers (the heart of the app)

Export these, all with unit-style assertions in `tests.html`:

- `nfc(s)`: `s.normalize("NFC")`.
- `norm(s)`: NFC, trim, collapse whitespace, lowercase using `toLocaleLowerCase("vi")`. Used for comparing answers. (Optionally ignore trailing `.?!`.)
- `stripTones(s)`: NFD, then remove **only** the five tone marks: U+0300 (huyền), U+0301 (sắc), U+0303 (ngã), U+0309 (hỏi), U+0323 (nặng), then NFC. This must **keep** vowel marks: `Việt` → `Viêt`, `được` → `đươc`.
- `stripAll(s)`: remove all combining marks (U+0300–U+036F **and** U+031B horn), and map `đ→d`, `Đ→D` (đ doesn't decompose, so it needs its own replace). `Đường` → `Duong`.
- `toneOf(syllable)`: returns `"ngang" | "huyền" | "sắc" | "hỏi" | "ngã" | "nặng"` by scanning the NFD string for the tone marks. The order of combining marks varies, so scan for any of them rather than relying on position. `ma`→ngang, `má`→sắc, `mà`→huyền, `mả`→hỏi, `mã`→ngã, `mạ`→nặng, `Việt`→nặng, `ắ`→sắc.
- `grade(answer, accepted[], mode)`: returns `{ result: "correct" | "tones-off" | "wrong", matched?: string }`.
  - `strict`: `norm` equality with any accepted answer is `correct`; otherwise, if it matches after `stripTones`, return `tones-off`; otherwise `wrong`.
  - `tone-lenient`: `tones-off` counts as pass, but still returns `tones-off` so the UI can warn.
  - `ignore-marks`: compare using `stripAll`.
- `diff(answer, expected)`: character-level alignment (Levenshtein is fine). Returns segments `{ text, status: "same" | "wrong" | "missing" | "extra" | "tone" }`, where `tone` means the base letter is right but the tone mark is wrong or missing. The UI highlights these so I can see exactly what I got wrong.
- `syllables(s)`: split on whitespace; each token is one syllable.
- `didYouMean(word, knownForms)`: where `knownForms` is a map `stripAll(form) → Set(forms)`. Returns the known forms if my typed word isn't exact but its stripped form matches (e.g. I typed `toi`, known `tôi`).

**Text-first pronunciation help (replaces audio).** `ui.renderVi(text)` wraps each syllable in a `<span class="syl" data-tone="sắc">`. If `toneColours` is on, colour by tone, with 6 colours that are distinguishable and not the only cue (the mark itself is still shown). Tapping or clicking a syllable shows a small popover with the tone name and its mark (for example `sắc ´ rising`). Use it everywhere Vietnamese appears.

## 5. Pages

- **Today**: one screen. Shows the next unfinished lesson (button), a 5-item quick practice from lessons I've completed, and a daily checklist (Lesson / Practice / Writing) that resets each day. Also shows streak, bank count and how many are marked shaky.
- **Lessons**: units in order, with lesson cards (done tick, best score, a small "unverified" badge if `verified` is false).
- **Lesson**: stepped flow with a progress bar: Dialogue, then Key phrases, then Grammar, then Exercises, then Writing, then Summary. Dialogue and phrases show a `+ Save` button per item that adds it to my bank with `source: "lesson <id>"` and opens a quick edit (region and tags prefilled). It is **only added when I click**. English can be toggled on and off (`showEnglish`).
- **Practice**: pick a source (completed lessons / my bank) and a type (quiz, tone ID, fill the gap, translate, writing). Includes **Review bank** as simple flip cards: show `vi`, flip for `en` and note, buttons *Got it* and *Still shaky* (sets the `shaky` flag). This is optional and has no scheduling.
- **Bank**: see section 7.
- **Progress**: lessons done, average scores, streak, last 30 days as a simple row of dots (plain DOM, no chart library).
- **Settings**: grading mode, show English, tone colours, export, import, and a "reset progress" button (with confirm; it never touches the bank).

## 6. Exercise types (each is a module that exports `render(container, item, ctx)` and resolves with `{ correct: boolean, tonesOff?: boolean }`)

```jsonc
{ "type": "choose",   "prompt": "…", "options": ["…","…","…"], "answer": 1, "why": "short explanation" }
{ "type": "gap",      "text": "Em chào ___ ạ.", "en": "…", "answers": ["anh"], "hint": "older man" }
{ "type": "reorder",  "en": "…", "words": ["Cho","anh","một","ly","cà phê","nhé"] }   // words[] is the correct order, shuffled for display
{ "type": "match",    "pairs": [["anh","older man / brother"],["chị","older woman / sister"]] }
{ "type": "translate","direction": "en-vi", "prompt": "…", "answers": ["…","alternative…"] }   // also "vi-en"
{ "type": "tone",     "word": "má", "ask": "name-the-tone" }                          // or "pick-the-word": options with a target tone
```
- Typed answers use `grade()` with my chosen mode. Show the `diff()` when wrong or tones-off, and always reveal accepted answers after a wrong try.
- **Grade on submit** (Enter or button), never on each keystroke. Vietnamese input methods (Telex/VNI) compose characters over several keystrokes, so checking mid-typing misfires.
- Lesson score = correct / total. Tones-off counts as wrong in `strict` mode.

**Writing practice** (the lesson's last step and a Practice option): show the `prompt`, a textarea, then on submit:
1. NFC-normalise my text and show it back with `renderVi`.
2. Run `didYouMean` over each word using a map built from all lesson phrases and my bank. Flag words that look like a known word with the tones/marks missing or wrong.
3. Show the `model` answer beside mine. I self-assess with a 3-item checkbox list ("pronouns right", "particle used", "tones/marks checked") and mark it done. No automatic score for free writing.

## 7. Bank page

- Add form at the top (Vietnamese, English, note, tags, region, source). On save: NFC-normalise, warn (don't block) if the same `norm(vi)` already exists.
- List with live search (matches `vi` using `stripAll` so I can search without typing tones, and `en`, `note`, `tags`), filter by tag, region, shaky. Sort: newest, oldest, A–Z (`localeCompare(b, "vi")`).
- Edit and delete (confirm) on each entry. Shaky toggle. Entry count.
- Export bank as JSON, import with a merge by `id` that skips duplicates and reports how many were added.
- Empty state: a friendly message. **No seed data.**

## 8. Content rules (real spoken Vietnamese)

When writing lesson files:
- Teach **how people actually talk in daily life**, built around situations, not textbook phrases. Don't present `Bạn khỏe không?` as the default greeting. It's natural mainly for someone you haven't seen in a while. Everyday check-ins are situational (`Ăn cơm chưa?`, `Đi đâu đấy?`, `Đang làm gì đó?`, `Dạo này thế nào?`).
- Pronouns are kinship-based (`anh / chị / em / cô / chú / bác / ông / bà`, with `tôi`, `mình` and `tui` for "I"). `Bạn` is mostly for peers, so teach that limit. Teach asking age and choosing the right pair.
- Teach **sentence-final particles early** (`ạ`, `nhé`/`nha`, `nhỉ`, `à`, `hả`, `đấy`/`đó`, `thôi`, `mà`) with tone and region notes.
- Model for production: **standard Northern-based spoken Vietnamese**. Mark region on every item. Unit 10 (**Da Nang decoder**) is for recognising what locals say: `mô` (đâu), `tê` (kia), `răng` (sao), `rứa` (vậy), `chi` (gì), `ni` (này), `nớ` (đó), `tui` (tôi), plus others I'll add. Each has `region: "central"` and a `standard` field.
- Grammar is a light, **one point per lesson**: SVO, no conjugation, `đã/đang/sẽ`, `rồi/chưa`, classifiers (`cái`, `con`, `người`, `quyển`), modifier after the noun, `có … không`, `… phải không?`.
- No audio, so add a short **sound note** (the `note` field) wherever a sound is tricky for English speakers: tone contrasts, `d / gi / r`, `đ`, `ng/nh` finals, unreleased `-c/-t/-p` finals, `ư/ơ/â/ă`. Keep notes short and don't use IPA.
- **Every lesson is `verified: false`.** The UI shows an "unverified" badge. I flip it to `true` after checking with my partner. If you're unsure whether a phrase is natural, leave it out and add a line to `content/TODO-check.md` (lesson id, phrase, what you're unsure about). Do not invent slang.
- Be careful about accuracy: all Vietnamese must be NFC with full tone marks and correct vowel marks.

**Curriculum (build Units 0–1 first; add more in batches of ~3 lessons):**
0 Sound check (tone IDs by mark, similar letters, finals) · 1 Addressing people and asking age · 2 Everyday check-ins · 3 Food, drinks, ordering · 4 Money, numbers, shopping, Grab · 5 Time and plans (`đã/đang/sẽ/rồi/chưa`) · 6 Talking about myself (work, teaching, learning Vietnamese) · 7 Opinions, feelings, particles · 8 Family meals and visits · 9 Texting/Zalo and abbreviations · 10 Da Nang decoder.

## 9. Phases (stop after each)

**Phase 1: Shell and bank** (useful immediately)
- Project structure, router, `store.js`, `vi.js` with `tests.html`, `ui.js`, Settings (grading mode, export/import), and the full Bank page.
- Done when: I can add, search (without typing tones), edit, delete and export/import bank entries, all state survives reloads, and `tests.html` is all green, including the examples in section 4.

**Phase 2: Lesson engine (vertical slice)**
- Lessons page, Lesson page (all steps), `renderVi` with tone popovers and colours, `choose`, `gap` and `translate` exercises with `diff()`, and the sample lesson from section 10.
- Done when: I can complete `u01-l01` end to end, `+ Save` adds to the bank only on click, and progress is recorded.

**Phase 3: Everything else in the app**
- `reorder`, `match`, `tone` exercises, Writing step and `didYouMean`, Practice page with Review bank, Today page and checklist, Progress page.
- Done when: all pages in section 5 work with the one lesson, and the daily checklist and streak behave across a day change (test by editing the stored date).

**Phase 4: Content batches**
- Unit 0 (3 lessons) and Unit 1 (3 lessons), with `content/TODO-check.md` updated. Then pause for me to review before further units.
- Done when: all lessons load and pass a small validator script (`tests.html`) that checks required fields, NFC, and exercise shapes.

**Phase 5: Polish and ship**
- Accessibility pass (focus states, labels, contrast), mobile layout check, README (how to run, how to add a lesson, how to back up data), deploy notes for Vercel/GitHub Pages.

## 10. Reference lesson: `data/lessons/u01-l01.json`

Use as the format reference and as the first real lesson. All content `verified: false`.

```json
{
  "id": "u01-l01",
  "unit": 1,
  "title": "Calling people anh, chị, em",
  "goal": "Greet and address someone politely without using 'bạn', and order a coffee.",
  "verified": false,
  "dialogue": {
    "title": "At the café",
    "lines": [
      { "who": "Staff", "vi": "Chào anh ạ. Anh uống gì ạ?", "en": "Hello. What would you like to drink?", "note": "The staff member is younger, so she calls the customer anh. ạ keeps it polite." },
      { "who": "You", "vi": "Cho anh một ly cà phê sữa đá nhé.", "en": "One iced milk coffee, please.", "note": "You call yourself anh too, to match how she addresses you. nhé softens the request." },
      { "who": "Staff", "vi": "Dạ, anh đợi chút ạ.", "en": "Sure, wait a moment please.", "note": "Dạ is a polite 'yes / I hear you'." }
    ]
  },
  "phrases": [
    { "vi": "Chào anh ạ", "en": "Hello (to an older man, polite)", "register": "polite", "region": "all", "note": "Pattern: Chào + who you're talking to + ạ." },
    { "vi": "Chào em", "en": "Hello (to someone younger)", "register": "neutral", "region": "all" },
    { "vi": "Cho anh một ly cà phê", "en": "Can I have a coffee (you call yourself anh)", "register": "neutral", "region": "all", "note": "Cho + yourself + thing: 'give me'." },
    { "vi": "Chị sinh năm bao nhiêu ạ?", "en": "What year were you born? (polite way to ask age)", "register": "polite", "region": "all", "note": "Asking age is normal here; it tells you which pronoun to use." }
  ],
  "grammar": {
    "title": "Pronoun pairs: how you call yourself matches how you call them",
    "explain": "Vietnamese uses family words instead of I/you. Choose the pair by relative age and gender. Older man to younger person: anh ↔ em. Younger person to older woman: em ↔ chị. Bạn is mainly for people your own age, so don't use it as a default 'you'.",
    "examples": [
      { "vi": "Em chào chị ạ.", "en": "Hello (younger speaker to an older woman)." },
      { "vi": "Anh chào em.", "en": "Hello (older man to a younger person)." },
      { "vi": "Chị sinh năm bao nhiêu ạ?", "en": "What year were you born? (to an older woman)." }
    ]
  },
  "exercises": [
    { "type": "choose", "prompt": "You are talking to a woman clearly older than you. Which greeting fits?", "options": ["Chào bạn", "Chào chị ạ", "Chào em"], "answer": 1, "why": "Older woman: chị. ạ adds politeness." },
    { "type": "gap", "text": "Cho ___ một ly cà phê nhé.", "en": "Can I have a coffee? (you are an older man)", "answers": ["anh"], "hint": "how an older man calls himself" },
    { "type": "translate", "direction": "en-vi", "prompt": "Hello (to an older man, polite)", "answers": ["Chào anh ạ", "Chào anh ạ."] },
    { "type": "tone", "word": "ạ", "ask": "name-the-tone" },
    { "type": "reorder", "en": "Can I have a coffee?", "words": ["Cho", "anh", "một", "ly", "cà phê", "nhé"] }
  ],
  "writing": {
    "prompt": "Write 3 short lines: greet a younger person, say you'd like a drink, and ask how old / what year they were born, using the right pronouns.",
    "model": "Chào em. Cho anh một ly cà phê nhé. Em sinh năm bao nhiêu?",
    "hint": "You are the older man, so anh for yourself and em for them."
  }
}
```

## 11. Out of scope (maybe later)

Audio, accounts and sync, AI feedback on writing, spaced-repetition scheduling, a dictionary lookup, PWA/offline mode.
