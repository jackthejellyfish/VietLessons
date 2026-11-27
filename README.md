# Tiếng Việt Daily

Coming back to this? Start with [PROJECT-STATE.md](PROJECT-STATE.md).

A personal, daily-use Vietnamese study site. Plain HTML, CSS and JavaScript (ES modules). No build step, no dependencies, no backend. Everything you do is saved in your browser. See [PLAN.md](PLAN.md) for the full plan.

## Run locally

ES modules and `fetch` need a web server. Opening `index.html` straight from disk won't work.

```sh
python server.py                  # serves the site + saves your data to data/progress.db
```

Then open:

- <http://localhost:8000/> for the app
- <http://localhost:8000/tests.html> for the tests: the `vi.js` text helpers, streak dates, and a validator for every lesson file. Everything should be green.

## Using it

| Page | What it's for |
|---|---|
| **Today** | Next lesson, 5 quick questions from finished lessons, the daily checklist (Lesson / Practice / Writing) and your streak. The checklist ticks itself, and you can tick it by hand for practice done elsewhere. It resets each day. |
| **Lessons** | A path: the next lesson up top, units below. Tap a unit to open it. |
| **Lesson** | Dialogue → Key phrases → Grammar → Exercises → Writing → Summary. **+** saves that line to your bank. Nothing goes in unless you tap it. |
| **Practice** | Quiz, tones, gaps, translate or writing, from finished lessons or from your bank. **My test** runs the questions you've starred (tap ☆ on any question, anywhere). **Review bank** gives flip cards with *Got it* / *Still shaky*. |
| **Bank** | One free-text note per entry. Write `Vietnamese = meaning` (or put the meaning on the next line) and practice uses the part before `=` as the front of the card. Search works without tones (`di dau` finds `Đi đâu đấy?`). Ctrl+Enter adds. |
| **Progress** | Lessons done, scores, streaks, last 30 days. |
| **Settings** | Grading mode, show English, tone colours, export/import, reset progress. |

Tap any Vietnamese word to see its tone and how to say it.

**Grading modes.** *Strict*: tones and marks must be right. *Tone-lenient*: a wrong tone passes, with a warning. *Ignore all marks*: only letters count. Answers are checked when you press Enter or **Check**, never while you type, so Telex/VNI input works normally.

## Backing up your data

Everything lives in this browser's `localStorage`: `vd.bank.v2`, `vd.saved.v1` (My test), `vd.progress.v1` and `vd.settings.v1`. (An old `vd.bank.v1` from the first version is converted automatically and left in place as a backup.) Clearing site data, or using another browser or device, means starting empty.

- **Settings → Export all data** downloads one JSON file with your bank, progress and settings. Do this regularly.
- **Settings → Import…** merges the bank by entry id (entries you already have are skipped). If the file also has progress and settings, it asks whether to replace yours.

Data is per site address: `localhost:8000`, `localhost:8765` and your deployed URL each have their own separate storage. Export from one and import into the other to move data.

## Adding a lesson

1. Copy an existing file in `data/lessons/` and rename it to the new id, e.g. `u02-l01.json` (`u` + two-digit unit, `-l` + two-digit lesson).
2. Fill it in. [data/lessons/u01-l01.json](data/lessons/u01-l01.json) is the reference, and [PLAN.md](PLAN.md) sections 3, 6 and 8 cover the format and content rules. Set `"verified": false`.
3. Add the id to its unit's `lessons` list in [data/units.json](data/units.json), in the order it should appear.
4. Open `tests.html`. The validator checks required fields, NFC encoding and every exercise's shape, and names the line or field that's wrong.
5. Add anything you're unsure about to [content/TODO-check.md](content/TODO-check.md).

Optional fields beyond the plan:

- `tags` on a lesson (lessons tagged `texting` are left out of the writing check's word list, because their words are deliberately unmarked).
- `optionsLang: "en"` on a `choose` exercise whose options are English.
- `vi` on a `choose` exercise shows a Vietnamese line above the options.
- `leftLang` and `rightLang` on `match` (defaults `vi` and `en`).

Exercise types:

```jsonc
{ "type": "choose",    "prompt": "…", "options": ["…","…","…"], "answer": 1, "why": "…" }
{ "type": "gap",       "text": "Em chào ___ ạ.", "en": "…", "answers": ["anh"], "hint": "…" }
{ "type": "reorder",   "en": "…", "words": ["Cho","anh","một","ly","cà phê","nhé"] }  // correct order
{ "type": "match",     "pairs": [["anh","older man"],["chị","older woman"]] }
{ "type": "translate", "direction": "en-vi", "prompt": "…", "answers": ["…"] }          // or "vi-en"
{ "type": "tone",      "ask": "name-the-tone", "word": "má" }                           // one syllable
{ "type": "tone",      "ask": "pick-the-word", "tone": "hỏi", "options": ["ma","mả","mã"] }
```

**Verifying content.** Go through `content/TODO-check.md` with your partner, fix the lesson file, then change `"verified": false` to `true` (the app doesn't show this; it's just for keeping track).

## Sync across devices (Supabase)

Free, about 5 minutes, and only needed once. Your progress is then stored in the cloud and follows you between phone and laptop with no login.

1. Create a project at [supabase.com](https://supabase.com) (free tier).
2. *SQL Editor → New query*: paste [data/supabase.sql](data/supabase.sql) and Run.
3. *Project Settings → API Keys*: copy the Project URL and the `anon` / publishable key into [js/config.js](js/config.js).
4. Deploy (see below). No sign-in is needed.

There's no sign-in: anyone with the site's link and key could read or overwrite your progress, so don't share the link. Without these values the app falls back to `server.py` (local only).

## Deploying

It's a static site: deploy the folder as it is. There's no build command and no output directory.

**Vercel**
1. Push the repo to GitHub.
2. In Vercel: *Add New → Project*, import the repo, set *Framework Preset* to **Other**, and leave the build command empty.
3. Deploy. Each push to `main` redeploys.

**GitHub Pages**
1. Push the repo to GitHub.
2. *Settings → Pages → Build and deployment*: Source **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. The site appears at `https://<user>.github.io/<repo>/`. All paths are relative, so the sub-path works. `.nojekyll` stops GitHub from processing the files.

Your data doesn't travel with the deploy unless sync is set up (above); otherwise export locally and import on the live site.

## Files

```
index.html            app shell
tests.html            tests + lesson validator
css/style.css         all styles (light/dark tokens at the top)
js/app.js             hash router
js/store.js           localStorage wrapper, export/import, progress and streak
js/vi.js              Vietnamese text helpers (NFC, tones, grading, diff)
js/ui.js              DOM helpers, renderVi, tone popover, toasts
js/content.js         loads units and lessons
js/validate.js        lesson file validator
js/practice-gen.js    builds practice questions from lessons or the bank
js/pages/*.js         one module per page
js/exercises/*.js     one module per exercise type, plus the runner
data/units.json       unit order and lesson ids
data/lessons/*.json   lesson content
content/TODO-check.md things to verify with a native speaker
```
