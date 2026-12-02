# trach.info

Automatic, multilingual news portal. No ads, non-commercial.

- `scripts/pipeline.py` fetches RSS feeds from `config/sources.json` and translates headlines and summaries
  with NLLB-200 (CTranslate2, runs on CPU, no API or quota). Output: `data/articles.json`.
- Next.js exports a static site with one edition per country: 40 countries in 20 languages (`/us/`, `/hr/`, `/jp/` ...).
- `.github/workflows/build.yml` runs every 3 hours and on each push, then deploys to GitHub Pages.

## Sources

- **Local news per country:** Google News top stories plus its business, technology, science, sport and
  entertainment (showbiz) sections plus a politics search, fetched for each edition in that country's language (`gn` parameters on each edition). Google News has no Croatian
  edition, so Croatia uses its own sources instead.
- **Croatia only:** Kamenjar, 057info.
- **Everyone, translated:** Reuters (via Google News search), The Hacker News, Bug.hr.
- Google News items from publishers in `paywallDomains` are skipped. Sources marked `"paywalled": true` are skipped.

## Choosing the edition

The root page picks an edition like MSN does by location: the visitor's saved choice, then the country of the device's
timezone, then the region in the browser language (`es-MX` -> Mexico), then a default for the language, then the US.
The mapping is in `lib/editions.ts`.

## Story pages and sharing

Front pages show only headlines and pictures (Google News items have no picture). Each headline opens a page on this
site (`/<edition>/a/<id>/`) with the summary the publisher puts in its RSS feed (translated where needed), share
buttons, and a link to the original. That link first opens a dialog saying the reader is leaving trach.info. Full
article text is never copied. Shared links and social previews (Open Graph) point to trach.info.

## Retention

| Age | Where |
| --- | --- |
| 0-3 days | Listed on front pages. Listed stories have a static page with link previews. |
| 0-28 days | `api/archive/<edition>/<xx>.json`. A shared link to a story without a static page lands on `404.html`, which loads the story from there. |
| over 28 days | Moved by `scripts/archive_release.py` into a monthly GitHub release `archive-YYYY-MM` as `articles-YYYY-MM.jsonl.gz` (one JSON object per line). A file that would pass 1.9 GB continues in `-part2`, `-part3` ... A story is removed from `data/articles.json` only after its upload succeeded. |

`data/articles.json` lives in the GitHub Actions cache between runs. If that cache is evicted (GitHub drops caches unused
for 7 days), stories younger than 28 days are lost; the release archive is not affected.

## Local use

```
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python scripts\pipeline.py --no-translate   # fetch only
npm install
npm run dev
```

Translation locally on Windows needs the Microsoft Visual C++ Redistributable (x64).

## Adding a country or language

Add the edition to `config/sources.json` (name, language, Google News `gn` parameters) and its timezones to
`lib/editions.ts`. A new language also needs interface text in `lib/i18n-more.ts` and an NLLB code in
`scripts/pipeline.py`.

Translations come from Meta's NLLB-200, licensed CC-BY-NC, which fits non-commercial use only.

## Live sports

/live/ and /live/match/ call ESPN's unofficial public JSON endpoints directly from the visitor's browser and poll while a match is in progress. No key or server is involved. Leagues are listed in lib/espn.ts. Soccer shows lineups with formations, team stats, key events and commentary. Other sports show team stats and box scores.
