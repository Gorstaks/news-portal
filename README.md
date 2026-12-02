# trach.info

Automatic, multilingual news portal. No ads, non-commercial.

- `scripts/pipeline.py` fetches RSS feeds from `config/sources.json` and translates headlines and summaries
  with NLLB-200 (CTranslate2, runs on CPU, no API or quota). Output: `data/articles.json`.
- Next.js exports a static site with one edition per country (`/us/`, `/gb/`, `/hr/`, `/fr/`, `/de/`).
  The root page picks an edition from the browser language and timezone. The choice can be overridden and is remembered.
- `.github/workflows/build.yml` runs every 3 hours and on each push, then deploys to GitHub Pages.

## Local use

```
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python scripts\pipeline.py --no-translate   # fetch only
npm install
npm run dev
```

Translation locally on Windows needs the Microsoft Visual C++ Redistributable (x64).

## Adding a country or source

Edit `config/sources.json`. A new language also needs strings in `lib/i18n.ts`, an NLLB code in
`scripts/pipeline.py`, and an entry in `components/Redirect.tsx`.

Translations come from Meta's NLLB-200, licensed CC-BY-NC, which fits non-commercial use only.

## Article pages
Every headline opens a page on this site (`/<edition>/a/<id>/`). The pipeline downloads the article text with trafilatura and translates it with NLLB. Body translation is capped at 45 minutes per run, and the rest is done on the next run. Sources that block bots or sit behind paywalls, and the Google News sources, fall back to the feed summary plus a link to the original. Set `"fulltext": false` on a source in `config/sources.json` to opt it out of text extraction.
## Live sports

/live/ and /live/match/ call ESPN's unofficial public JSON endpoints directly from the visitor's browser and poll while a match is in progress. No key or server is involved. Leagues are listed in lib/espn.ts. Soccer shows lineups with formations, team stats, key events and commentary. Other sports show team stats and box scores.
