# Project state

Snapshot so you (or Claude) can pick this up cold. **Last updated: 17 Nov 2026.**
Update the "Where I left off" and "Next up" sections whenever you stop.

## Where I left off

- All 5 phases from [PLAN.md](PLAN.md) are built, plus a round of redesign based on daily use (see "Changes from the plan").
- **33 lessons**: Units 0–10, 3 lessons each. All written by Claude, **none checked by a native speaker yet**.
- **My test** (16 Nov): ☆ on every question (lessons, practice, Today) saves it; the Practice page has a My test card to run them, list them and remove them.
- **17 Nov (not yet committed, not yet checked in a browser)**: writing prompts can be added to My test; Today has a Progress card (rings); every unit has a Module test (`#/test/<n>`).
- `tests.html`: **120/120 passing** (text helpers, streaks, bank notes, validator on every lesson).
- See History below for the latest commit. The working tree was clean.

## Next up

1. Go through [content/TODO-check.md](content/TODO-check.md) with my partner (50 questions; Unit 10 Da Nang words and Unit 9 texting matter most). Fix the lesson files, then set `"verified": true` in each one checked.
2. Use it daily for a week and note what's annoying.
3. Ideas not started (ask before building; see PLAN.md §11 for things deliberately out of scope):
   - a tiny `serve.py` that turns off browser caching during development (stale CSS/JS kept causing confusion)
   - deploy to Vercel or GitHub Pages (steps are in [README.md](README.md))
   - more lessons per unit

## How to run

```sh
python server.py                # site + SQLite progress (data/progress.db, git-ignored); replaces http.server
```

- App: http://localhost:8000
- Tests: http://localhost:8000/tests.html (must be all green after any change)
- **If the page looks old after an edit, press Ctrl+F5.** The simple server lets the browser cache files.

## How I like it (design rules learned along the way)

- **Minimal UI.** No helper text, intros or explanations unless they're essential. Fewest controls possible.
- **Vietnamese is the star.** Big (lesson slides up to about 77px on desktop, 35px on phone); English and notes small and grey.
- **Use the full page width.** No narrow centred column. Multi-column layouts on wide screens, one column on phones.
- **Lessons are a slideshow**, one big card at a time, not a list of cards.
- **Exercises fill the card**: big tiles, big words, big inputs.
- **The bank is one free-text note per entry**, not a form with fields.
- No frameworks, no npm, no build step, no audio, no accounts (PLAN.md §0–1 still apply).

## Changes from the plan

| Plan said                                                                          | Now                                                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bank entry has `vi, en, note, tags, region, source` fields; add form with 6 inputs | One `text` note per entry: `Vietnamese = meaning`, or meaning on line 2. `splitNote()` in `store.js` splits it into front/back for practice. Key is now `vd.bank.v2`; old v1 data migrates automatically (v1 kept as backup). |
| `+ Save` opens a quick-edit form                                                   | One click saves `vi = en` straight to the bank (still only on click).                                                                                                                                                         |
| Lesson is a stepped page with sections                                             | Slideshow: one card per dialogue line → per phrase → grammar → exercises → writing → done. Arrow keys, ← → buttons, swipe on touch.                                                                                           |
| "unverified" badge on lessons                                                      | Removed from the UI. `verified` stays in the JSON just for tracking.                                                                                                                                                          |
| Lessons page: units with lesson cards                                              | A path: big "Continue" card plus collapsible units with progress dots; only the current unit is open.                                                                                                                         |
| Build Units 0–1, then pause for review                                             | User asked for all units at once. Units 2–10 were written without review.                                                                                                                                                     |
| Bank page has export/import                                                        | Export/import only in Settings (covers bank + progress + settings).                                                                                                                                                           |

Small extras not in the plan:

- **My test**: starred questions, stored as the exact exercise item in `vd.saved.v1` (`{ key, item, from, added }`, de-duped by `JSON.stringify(item)`). The toggle lives in the runner (`saveToggle` in `js/exercises/index.js`), so any new place that uses `runSet` gets it for free. Included in Export/Import (merged).
- **Writing in My test**: `writingEx.toItem(lesson.writing)` gives `{ type: 'writing', prompt, model, hint? }`. `writing` is in the runner's `TYPES`; it resolves `{ ungraded: true }`, so `runSet` counts it in `written` (not the score) and skips the extra Next press. `scoreText` shows "… · 2 written". Writing loads `knownForms()` itself when `ctx.forms` isn't passed. Not allowed in lesson `exercises` (validator still rejects it there).
- **Module tests**: `js/pages/test.js`, route `#/test/<unit n>`. All exercises from the unit's lessons, shuffled; results per lesson at the end. Stored in `progress.units[n] = { bestScore, lastScore, lastDone }` via `recordUnitTest` (ticks Practice). Pass = `TEST_PASS` (0.8) in `store.js`. `unitProgress(unit, progress)` in `content.js`. Shown on the Lessons path (last row in each unit, ◆ dot), on the last lesson's summary, and on Today's unit rings.
- **Today progress card**: `js/charts.js` `ring()` draws SVG rings (one arc, or segments with gaps). Course %, average best score, today's checklist, one ring per unit (a piece per lesson + one for the test), last 7 days.
- vi→en translate questions have a "Mine is right too" button (English answers vary).
- Optional lesson fields: `tags`; `optionsLang` and `vi` on `choose`; `leftLang` and `rightLang` on `match`.
- Lessons tagged `texting` (Unit 9) are excluded from the writing check's word list, because their unmarked words would hide real mistakes.

## Where things are

```
index.html, tests.html       app shell; tests + lesson validator
css/style.css                all styles; later blocks override earlier ones
                             (sections: tokens → base → pages → "Full-width layout" →
                              "Lesson slideshow" → "Exercises fill the big card")
js/app.js                    hash router; pages export render() and may return a cleanup fn
js/store.js                  localStorage (try/catch), bank notes + splitNote, progress,
                             daily checklist, streaks, export/import
js/vi.js                     NFC, stripTones, stripAll, toneOf, grade, diff, didYouMean
js/ui.js                     el(), renderVi(), tone popover, toasts, applySettings
js/content.js                loads units/lessons (NFC), knownForms() for writing checks
js/validate.js               lesson file validator (used by tests.html)
js/charts.js                 SVG progress rings (Today)
js/practice-gen.js           builds practice questions from lessons or bank notes
js/pages/*.js                today, lessons, lesson (slideshow), test (module test), practice, bank, progress, settings
js/exercises/*.js            choose, gap, translate, reorder, match, tone, writing, common, index (runner)
data/units.json              unit order + lesson ids
data/lessons/uXX-lYY.json    lesson content (format: README "Adding a lesson")
content/TODO-check.md        everything to verify with a native speaker
```

Data lives only in the browser: `vd.bank.v2`, `vd.saved.v1` (My test), `vd.progress.v1`, `vd.settings.v1`. Back up with Settings → Export.

## Gotchas

- **Caching**: after editing CSS/JS, hard-refresh (Ctrl+F5). It caught out testing more than once.
- **Specificity**: the generic `input:not([type=radio]):not([type=checkbox])` rule is fairly specific. Override inputs with `input.some-class`, not just `.some-class`.
- **Writing check (`didYouMean`)** only flags words whose unmarked form matches a known word. Any unmarked word in lesson content (or the English side of a note) weakens it.
- Exercise modules resolve a result object; the runner reads `res.correct` only when Next is pressed, so translate's "Mine is right too" can change it.
- The tone popover is mouse/touch only (making every syllable a tab stop would be too noisy).

## History

| Commit    | What                                                                           |
| --------- | ------------------------------------------------------------------------------ |
| `d1adfe8` | Phase 1: shell, store, vi.js + tests, settings, bank                           |
| `8c85c09` | Phases 2–4: lesson engine, all exercises, practice, today, progress, Units 0–1 |
| `aff6fdd` | Phase 5: accessibility, README, deploy notes                                   |
| `4569a47` | Single-note bank, less text, bigger Vietnamese, Units 2–10                     |
| `0a61fda` | Lesson slideshow, full-width layout                                            |
| `4e0e191` | Lessons page as a path; unverified badges removed                              |
| `adcf936` | Exercises fill the slide                                                       |
| `6dee044` | PROJECT-STATE.md                                                               |
| `d551b02` | My test: ☆ on questions, My test card in Practice                              |
| `a35149c` | Prominent "Add to My test" pill on every question                              |
