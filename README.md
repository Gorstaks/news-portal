# trach.info

This ad-free site groups English and Croatian headlines by country. Follow the publisher link for the full story and check its date before sharing.

- `scripts/pipeline.py` fetches RSS feeds from `config/sources.json`. Nothing is translated: every story is shown as its publisher
  wrote it. Output: `data/articles.json`.
- Next.js exports a static site with one edition per country: 9 English-language countries (`/us/`, `/gb/`, `/ca/`, `/au/`, `/nz/`, `/ie/`, `/za/`, `/sg/`, `/ph/`) and Croatia (`/hr/`).
- `.github/workflows/build.yml` runs every 3 hours and on each push, then deploys to GitHub Pages.

## Sources
- **All editions except Croatia:** Reuters (via Google News search, English only) and Google News (business, technology, science and sport sections plus a politics search, fetched with each edition's `gn` parameters). The site supports only Reuters' language (English) plus Croatian, so no translation is needed.
- **Croatia (`hr`) only:** Kamenjar for politics, Bug.hr for technology, business and science, Index.hr for sport. Google News and Reuters are not shown there.
- Google News items from publishers in `paywallDomains` are skipped. Sources marked `"paywalled": true` are skipped.

## Choosing the edition

The root page picks an edition like MSN does by location: the visitor's saved choice, then the country of the device's
timezone, then the region in the browser language (`es-MX` -> Mexico), then a default for the language, then the US.
The mapping is in `lib/editions.ts`.

## Story pages and sharing

Front pages show only headlines and pictures. Google News feeds carry neither picture nor text, so `scripts/pipeline.py` resolves each new Google News link to the publisher's article (`googlenewsdecoder`) and takes its `og:image` and `og:description`; stories without a picture are left off the front pages. Each headline opens a page on this
site (`/<edition>/a/<id>/`) with the full text the publisher puts in its RSS feed (Google News feeds carry none), share
buttons, and a link to the original. That link first opens a dialog saying the reader is leaving trach.info. That is all the text shown; nothing is scraped from the publisher's site. Shared links and social previews (Open Graph) point to trach.info.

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
.venv\Scripts\python scripts\pipeline.py   # fetch only
npm install
npm run dev
```


## Adding a country or language
Add the edition to `config/sources.json` (name, language, Google News `gn` parameters) and its timezones to `lib/editions.ts`. A new language also needs interface text in `lib/i18n.ts`. Stories are never translated, so a new language needs its own sources.

## Live sports

/live/ and /live/match/ call ESPN's unofficial public JSON endpoints directly from the visitor's browser and poll while a match is in progress. No key or server is involved. Leagues are listed in lib/espn.ts. Soccer shows lineups with formations, team stats, key events and commentary. Other sports show team stats and box scores.

## Legal disclaimer

Automated aggregation can omit context or repeat outdated headlines. Check the original publisher and date before relying on a story. Third-party articles and images retain their original rights.

This project is provided as is. To the extent permitted by law, the authors and contributors disclaim warranties and liability for harm arising from its use. This notice does not change any applicable license or limit rights that the law protects.
