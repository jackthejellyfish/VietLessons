# Tiếng Việt Daily

A personal, daily-use Vietnamese study site. Plain HTML, CSS and JavaScript (ES modules). No build step, no dependencies. See `PLAN.md` for the full plan.

## Run locally

ES modules and `fetch` need a server (opening `index.html` directly from disk won't work):

```sh
python -m http.server 8000      # on Windows; use python3 on macOS/Linux
```

Then open:

- http://localhost:8000/ for the app
- http://localhost:8000/tests.html for the `vi.js` tests (should be all green)

## Your data

Everything is stored in this browser's `localStorage` (`vd.bank.v1`, `vd.progress.v1`, `vd.settings.v1`). Use **Settings → Export all data** to back up, and **Import** to restore or merge.
