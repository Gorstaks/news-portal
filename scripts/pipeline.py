"""Fetch RSS feeds and write data/articles.json plus the per-edition JSON API. No translation: each edition shows its own language.

Usage: python scripts/pipeline.py [--per-feed 12]

Retention: stories are listed for 3 days and kept on the site for 28 days. Older stories are written to
data/expired.jsonl; scripts/archive_release.py moves them into a monthly GitHub release.
"""
import argparse
import hashlib
import html
import json
import re
from datetime import datetime, timedelta, timezone
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import quote, urlparse

import feedparser

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "config" / "sources.json"
OUT = ROOT / "data" / "articles.json"
EXPIRED = ROOT / "data" / "expired.jsonl"
MAX_AGE = timedelta(days=3)  # how long an article is listed on the front pages
ARCHIVE_AGE = timedelta(days=28)  # how long it stays on the site; after that it goes to a GitHub release
GNEWS_PER_FEED = 15
GNEWS_SPORT_PER_FEED = 35  # sport gets more room
SUMMARY_CHARS = 30000  # the full text the feed carries; the cap is only a safety net
UA = "Mozilla/5.0 (compatible; TrachNewsBot/1.0; +https://trach.info)"
BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
API_DIR = ROOT / "public" / "api"
TAG = re.compile(r"<[^>]+>")


def clean(text: str) -> str:
    text = html.unescape(TAG.sub(" ", text or ""))
    return re.sub(r"\s+", " ", text).strip()


def clean_text(markup: str) -> str:
    """Feed text as plain paragraphs separated by blank lines."""
    text = re.sub(r"(?i)<br\s*/?>", "\n", markup or "")
    text = re.sub(r"(?i)</(p|div|h[1-6]|li|blockquote|tr)>", "\n", text)
    text = html.unescape(TAG.sub(" ", text))
    lines = (re.sub(r"[^\S\n]+", " ", ln).strip() for ln in text.split("\n"))
    return "\n\n".join(ln for ln in lines if ln)


def entry_html(e) -> str:
    """The longest text the feed offers: full content when present, else the summary."""
    best = e.get("summary", "") or ""
    for c in e.get("content", []) or []:
        if len(c.get("value", "") or "") > len(best):
            best = c["value"]
    return best

BOILERPLATE = [
    re.compile(r"\s*(Cijeli|Cijelu)\s+\S+\s.*?pro\u010ditajte na\s.*$", re.I | re.S),  # "Cijeli clanak ... procitajte na Kamenjar ."
    re.compile(r"\s*The post .* appeared first on .*$", re.I | re.S),
    re.compile(r"\s*(Read more|Continue reading|Pro\u010ditajte vi\u0161e)\W*$", re.I),
]
def tidy_summary(text: str) -> str:
    for rx in BOILERPLATE:
        text = rx.sub("", text)
    text = re.sub(r"\s*\[(\u2026|\.\.\.)\]\s*$", "\u2026", text)
    return text.strip()
def short(text: str, n: int) -> str:
    if len(text) <= n:
        return text
    cut = text[:n].rsplit(" ", 1)[0]
    return cut.rstrip(" ,;:.-") + "…"


def image_of(e) -> str:
    for key in ("media_content", "media_thumbnail"):
        for m in e.get(key, []) or []:
            if m.get("url"):
                return m["url"]
    for l in e.get("links", []) or []:
        if l.get("rel") == "enclosure" and str(l.get("type", "")).startswith("image"):
            return l.get("href", "")
    # Index.hr and WordPress feeds put the picture as an <img> in the description or content
    for markup in [e.get("summary", "") or ""] + [c.get("value", "") or "" for c in e.get("content", []) or []]:
        m = re.search(r'<img[^>]+src="([^"]+)"', markup)
        if m:
            return m.group(1)
    return ""


def published_of(e) -> datetime:
    t = e.get("published_parsed") or e.get("updated_parsed")
    if t:
        return datetime(*t[:6], tzinfo=timezone.utc)
    return datetime.now(timezone.utc)


def feed_jobs(cfg, per_feed):
    """One job per feed URL. Google News is expanded into top stories and topic feeds for every edition."""
    jobs = []
    for src in cfg["sources"]:
        if src.get("paywalled"):
            continue  # do not list or link to paid content
        if src.get("google_local"):
            for ed_id, ed in cfg["editions"].items():
                if not ed.get("gn"):
                    continue
                for category, topic in src["topics"].items():
                    url = (f"https://news.google.com/rss/headlines/section/topic/{topic}?{ed['gn']}" if topic
                           else f"https://news.google.com/rss?{ed['gn']}")
                    limit = GNEWS_SPORT_PER_FEED if category == "sport" else GNEWS_PER_FEED
                    jobs.append((src, url, category, ed_id, ed["lang"], limit, None))
                # topics without a Google News section (politics) are a search for one word in the edition's language
                for category, words in src.get("queries", {}).items():
                    word = words.get(ed["lang"])
                    if word:
                        url = f"https://news.google.com/rss/search?q={quote(word)}+when:2d&{ed['gn']}"
                        jobs.append((src, url, category, ed_id, ed["lang"], GNEWS_PER_FEED, None))
            continue
        for feed in src["feeds"]:
            match = re.compile(feed["match"], re.I) if feed.get("match") else None
            jobs.append((src, feed["url"], feed["category"], src["edition"], src["lang"], feed.get("limit", per_feed), match))
    return jobs


def domain(url: str) -> str:
    host = (urlparse(url).hostname or "").lower()
    return host[4:] if host.startswith("www.") else host


def fetch(cfg, per_feed):
    now = datetime.now(timezone.utc)
    paywalls = set(cfg.get("paywallDomains", []))

    def paywalled(host):
        return any(host == d or host.endswith("." + d) for d in paywalls)

    jobs = feed_jobs(cfg, per_feed)

    def get(job):
        src, url = job[0], job[1]
        try:
            return feedparser.parse(url, agent=BROWSER_UA if src.get("browser_ua") or src.get("google_local") else UA)
        except Exception as ex:  # one bad feed must not stop the run
            print(f"! {url}: {ex}")
            return None

    with ThreadPoolExecutor(8) as pool:
        parsed = list(pool.map(get, jobs))
    items = {}
    skipped_paywall = 0
    for (src, url, category, ed_id, lang, limit, match), d in zip(jobs, parsed):
        if d is None:
            continue
        google = src.get("google") or src.get("google_local")
        n = 0
        for e in d.entries:
            link = e.get("link")
            title = clean(e.get("title", ""))
            name = src["name"]
            if src.get("google_local"):
                publisher = e.get("source") or {}
                name = clean(publisher.get("title", "")) or "Google News"
                if paywalled(domain(publisher.get("href", ""))):
                    skipped_paywall += 1
                    continue
            if google:
                # Google News appends " - Publisher" to titles and has no real summary
                title = re.sub(r"\s+-\s+" + re.escape(name) + r"$", "", title)
                if title.strip().upper() == name.upper():
                    continue
            if not link or not title:
                continue
            if match and not match.search(title + " " + clean(e.get("summary", ""))):
                continue  # general feed used for one category: keep only the stories that fit it
            pub = min(published_of(e), now)
            if now - pub > MAX_AGE:
                continue
            # the same Google News story can appear in several editions; give each edition its own copy
            key = f"{ed_id}|{link}" if src.get("google_local") else link
            aid = hashlib.sha1(key.encode()).hexdigest()[:16]
            if aid in items:
                # a source's general feed and its section feeds overlap; the later, more specific feed decides
                if items[aid]["source"] == src["id"]:
                    items[aid]["category"] = category
                continue
            items[aid] = {
                "id": aid,
                "google": bool(google),
                "source": src["id"],
                "sourceName": name,
                "edition": ed_id,
                "lang": lang,
                "category": category,
                "url": link,
                "image": "" if google else image_of(e),
                "published": pub.isoformat(),
                "title": title,
                "summary": "" if google else short(tidy_summary(clean_text(entry_html(e))), SUMMARY_CHARS),
            }
            n += 1
            if n >= limit:
                break
        if not src.get("google_local"):
            print(f"{n:3d} {url}")
    gn = sum(1 for a in items.values() if a["source"] == "gnews")
    print(f"{gn} Google News stories, {skipped_paywall} skipped as paywalled")
    return items


RESOLVE_MAX = 600  # Google News links resolved per run; the rest wait for the next run
RESOLVE_TRIES = 2  # give up on a link after this many failed runs
META = re.compile(r"<meta\b[^>]*>", re.I)
ATTR = re.compile(r'(\w[\w:-]*)\s*=\s*("([^"]*)"|\'([^\']*)\')')


def page_meta(url: str) -> dict:
    """og:image and og:description of a publisher page (first 600 kB only)."""
    import urllib.request

    req = urllib.request.Request(url, headers={"User-Agent": BROWSER_UA, "Accept-Language": "en"})
    with urllib.request.urlopen(req, timeout=15) as r:
        raw = r.read(600_000).decode(r.headers.get_content_charset() or "utf-8", "replace")
    found = {}
    for tag in META.findall(raw):
        attrs = {m.group(1).lower(): html.unescape(m.group(3) if m.group(3) is not None else m.group(4)) for m in ATTR.finditer(tag)}
        key = (attrs.get("property") or attrs.get("name") or "").lower()
        if key in ("og:image", "twitter:image", "og:description", "description") and attrs.get("content"):
            found.setdefault(key, attrs["content"].strip())
    return {
        "image": found.get("og:image") or found.get("twitter:image") or "",
        "summary": found.get("og:description") or found.get("description") or "",
    }


def resolve_google(items, paywalled):
    """Google News feeds have no picture or text: find the publisher's article and read its preview metadata."""
    from googlenewsdecoder import gnewsdecoder

    todo = [a for a in items.values() if a.get("google") and not a.get("resolved") and not a.get("expired")]
    todo.sort(key=lambda a: a["published"], reverse=True)
    links = list(dict.fromkeys(a["url"] for a in todo))[:RESOLVE_MAX]
    if not links:
        return

    def decode(chunk):
        try:
            res = gnewsdecoder(chunk, interval=None, timeout=15)
            res = res if isinstance(res, list) else [res]
            return [r.get("decoded_url") if r.get("success") else None for r in res]
        except Exception as ex:
            print(f"! decode failed ({ex})")
            return [None] * len(chunk)

    chunks = [links[i : i + 20] for i in range(0, len(links), 20)]
    with ThreadPoolExecutor(4) as pool:
        decoded = dict(zip(links, (u for part in pool.map(decode, chunks) for u in part)))

    def meta(url):
        if not url or paywalled(domain(url)):
            return None
        try:
            return page_meta(url)
        except Exception:
            return None

    real = [u for u in dict.fromkeys(decoded.values()) if u]
    with ThreadPoolExecutor(12) as pool:
        metas = dict(zip(real, pool.map(meta, real)))

    ok = 0
    for a in todo:
        if a["url"] not in decoded:
            continue  # over this run's budget
        real_url = decoded[a["url"]]
        m = metas.get(real_url) if real_url else None
        if m and m["image"]:
            a["url"], a["image"] = real_url, m["image"]
            a["summary"] = short(clean(m["summary"]), SUMMARY_CHARS)
            a["resolved"] = True
            ok += 1
        else:
            a["resolveTries"] = a.get("resolveTries", 0) + 1
            if real_url:
                a["url"] = real_url
            if a["resolveTries"] >= RESOLVE_TRIES:
                a["resolved"] = True
    print(f"resolved {len(links)} Google News links: {sum(1 for u in decoded.values() if u)} decoded, {ok} stories got a picture")

def write_api(cfg, articles):
    """Per edition, already localized: api/<edition>.json lists the last 3 days (embed widget, third parties);
    api/archive/<edition>/<xx>.json holds every story of the last 28 days, sharded by the first two hex digits
    of its id, so a shared link to an older story can still be shown."""
    import shutil

    API_DIR.mkdir(parents=True, exist_ok=True)
    archive_dir = API_DIR / "archive"
    shutil.rmtree(archive_dir, ignore_errors=True)
    now = datetime.now(timezone.utc)
    generated = now.isoformat()
    for ed_id, ed in cfg["editions"].items():
        lang = ed["lang"]
        rows, shards = [], {}
        for a in articles:
            if a.get("expired"):
                continue
            if a["lang"] != lang:
                continue
            row = {
                    "id": a["id"],
                    "title": a["title"],
                    "summary": a["summary"],
                    "url": a["url"],
                    "page": f"https://trach.info/{ed_id}/a/{a['id']}/",
                    "image": a["image"],
                    "source": a["sourceName"],
                    "category": a["category"],
                    "published": a["published"],
                    "local": a["edition"] == ed_id,
            }
            shards.setdefault(a["id"][:2], []).append(row)
            if now - datetime.fromisoformat(a["published"]) <= MAX_AGE:
                rows.append(row)
        doc = {"edition": ed_id, "name": ed["name"], "lang": lang, "generated": generated, "articles": rows[:200]}
        (API_DIR / f"{ed_id}.json").write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")
        (archive_dir / ed_id).mkdir(parents=True, exist_ok=True)
        for prefix, shard in shards.items():
            (archive_dir / ed_id / f"{prefix}.json").write_text(json.dumps(shard, ensure_ascii=False), encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--per-feed", type=int, default=12)
    args = ap.parse_args()

    cfg = json.loads(CONFIG.read_text(encoding="utf-8"))
    items = fetch(cfg, args.per_feed)

    # keep recent articles that left the feeds as an archive; drop those of editions, sources or categories
    # that are no longer configured
    sections = {}
    for s in cfg["sources"]:
        if s.get("paywalled"):
            continue
        if s.get("google_local"):
            sections[s["id"]] = set(s["topics"]) | set(s.get("queries", {}))
        else:
            sections[s["id"]] = {f["category"] for f in s["feeds"]}
    now = datetime.now(timezone.utc)
    if OUT.exists():
        for old in json.loads(OUT.read_text(encoding="utf-8")).get("articles", []):
            new = items.get(old["id"])
            if new is not None:
                # fetched again this run: keep what earlier runs found on the publisher page
                for key in ("url", "image", "summary", "resolved", "resolveTries"):
                    if key in old and (key != "summary" or old.get("resolved")) and (key != "image" or old.get("image")):
                        new[key] = old[key]
                continue
            for key in ("body", "bodyTries", "tr", "norm", "only"):
                old.pop(key, None)
            if now - datetime.fromisoformat(old["published"]) >= ARCHIVE_AGE:
                # stays in articles.json until archive_release.py confirms the upload, then it is removed
                old["expired"] = True
                items[old["id"]] = old
            elif old["edition"] in cfg["editions"] and old["category"] in sections.get(old["source"], ()):
                items[old["id"]] = old
    paywalls = set(cfg.get("paywallDomains", []))
    resolve_google(items, lambda host: any(host == d or host.endswith("." + d) for d in paywalls))

    articles = sorted(items.values(), key=lambda a: a["published"], reverse=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(
            {"generated": datetime.now(timezone.utc).isoformat(), "articles": articles},
            ensure_ascii=False,
            indent=1,
        ),
        encoding="utf-8",
    )
    write_api(cfg, articles)
    expired = [a for a in articles if a.get("expired")]
    if expired:
        EXPIRED.write_text("".join(json.dumps(a, ensure_ascii=False) + "\n" for a in expired), encoding="utf-8")
    elif EXPIRED.exists():
        EXPIRED.unlink()
    print(f"wrote {len(articles)} articles ({len(expired)} waiting for the release archive)")


if __name__ == "__main__":
    main()

