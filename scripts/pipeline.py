"""Fetch RSS feeds, translate headlines/summaries with NLLB (CTranslate2), write data/articles.json.

Usage: python scripts/pipeline.py [--model models/nllb] [--no-translate] [--per-feed 12]

Retention: stories are listed for 3 days and kept on the site for 28 days. Older stories are written to
data/expired.jsonl; scripts/archive_release.py moves them into a monthly GitHub release.
"""
import argparse
import hashlib
import html
import json
import re
import time
import urllib.request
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
SUMMARY_CHARS = 1000  # feeds send short teasers; show them whole, cap only as a safety net
BODY_SLICE = 8  # full texts translated per language pair before the time budget is checked again
TITLE_SLICE = 48  # titles+summaries translated per language pair before the time budget is checked again
NLLB = {
    "en": "eng_Latn", "es": "spa_Latn", "pt": "por_Latn", "fr": "fra_Latn", "de": "deu_Latn", "it": "ita_Latn",
    "nl": "nld_Latn", "pl": "pol_Latn", "ru": "rus_Cyrl", "uk": "ukr_Cyrl", "tr": "tur_Latn", "ar": "arb_Arab",
    "hi": "hin_Deva", "zh": "zho_Hans", "ja": "jpn_Jpan", "ko": "kor_Hang", "id": "ind_Latn", "hr": "hrv_Latn",
    "sr": "srp_Cyrl", "sl": "slv_Latn",
}
# NLLB writes Serbian in Cyrillic; local Serbian news is mostly Latin, so convert for a consistent page
SR_LATIN = dict(zip(
    "АБВГДЂЕЖЗИЈКЛЉМНЊОПРСТЋУФХЦЧЏШабвгдђежзијклљмнњопрстћуфхцчџш",
    ["A", "B", "V", "G", "D", "Đ", "E", "Ž", "Z", "I", "J", "K", "L", "Lj", "M", "N", "Nj", "O", "P", "R", "S", "T",
     "Ć", "U", "F", "H", "C", "Č", "Dž", "Š",
     "a", "b", "v", "g", "d", "đ", "e", "ž", "z", "i", "j", "k", "l", "lj", "m", "n", "nj", "o", "p", "r", "s", "t",
     "ć", "u", "f", "h", "c", "č", "dž", "š"],
))


def sr_latin(text: str) -> str:
    return "".join(SR_LATIN.get(ch, ch) for ch in text)
UA = "Mozilla/5.0 (compatible; TrachNewsBot/1.0; +https://trach.info)"
BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
API_DIR = ROOT / "public" / "api"
TAG = re.compile(r"<[^>]+>")
AD_LABEL = re.compile(
    r"(?:^|\b)(?:sponsored(?:\s+content)?|paid\s+(?:content|partnership|post)|"
    r"advertorial|advertisement|promoted\s+(?:post|content)|branded\s+content|partner\s+content)(?:\b|:)",
    re.I,
)


def clean(text: str) -> str:
    text = html.unescape(TAG.sub(" ", text or ""))
    return re.sub(r"\s+", " ", text).strip()


def clean_body(text: str) -> str:
    text = re.sub(r"(?i)</?(?:p|div|br|li|h[1-6]|blockquote)[^>]*>", "\n", text or "")
    text = html.unescape(TAG.sub(" ", text))
    return re.sub(r"[ \t]*\n[ \t]*", "\n", re.sub(r"\n{3,}", "\n\n", text)).strip()


def feed_body(e) -> str:
    candidates = [x.get("value", "") for x in e.get("content", []) or []]
    candidates.extend([e.get("summary", "") or ""])
    return max((clean_body(x) for x in candidates), key=len, default="")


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


def is_advertisement(title: str, summary: str) -> bool:
    """Reject feed items explicitly labeled as paid or sponsored material."""
    title = title.strip()
    opening = summary.strip()[:240]
    ad_prefix = re.match(r"^\s*(?:\[\s*ad\s*\]|ad)\s*[:|—-]", title, re.I)
    return bool(ad_prefix or AD_LABEL.search(title) or AD_LABEL.search(opening))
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
        href = l.get("href", "")
        if href and (l.get("rel") == "enclosure" or str(l.get("type", "")).startswith("image")):
            return href
    html_text = " ".join([e.get("summary", "") or "", *[x.get("value", "") for x in e.get("content", [])]])
    for pattern in (r'<img[^>]+(?:src|data-src)=["\']([^"\']+)', r'<media:content[^>]+url=["\']([^"\']+)'):
        m = re.search(pattern, html_text, re.I)
        if m:
            return html.unescape(m.group(1))
    return ""


def page_image(url: str) -> str:
    """Use a publisher's social preview image when its RSS item omits an image."""
    try:
        req = urllib.request.Request(url, headers={"User-Agent": BROWSER_UA})
        with urllib.request.urlopen(req, timeout=5) as response:
            page = response.read(300_000).decode("utf-8", "ignore")
        for pattern in (
            r'<meta[^>]+(?:property|name)=["\'](?:og:image|twitter:image)["\'][^>]+content=["\']([^"\']+)',
            r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:property|name)=["\'](?:og:image|twitter:image)["\']',
        ):
            match = re.search(pattern, page, re.I)
            if match:
                from urllib.parse import urljoin
                return urljoin(url, html.unescape(match.group(1)))
    except Exception:
        pass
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
            jobs.append((src, feed["url"], feed["category"], src["edition"], src["lang"], per_feed, match))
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
            if is_advertisement(title, clean(e.get("summary", ""))):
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
                "source": src["id"],
                "sourceName": name,
                "edition": ed_id,
                "lang": lang,
                "category": category,
                "url": link,
                "image": image_of(e),
                "published": pub.isoformat(),
                "title": title,
                "summary": "" if google else short(tidy_summary(clean(e.get("summary", ""))), SUMMARY_CHARS),
                "body": feed_body(e),
                "only": [ed_id] if src.get("google_local") else src.get("only"),
                "tr": {},
            }
            n += 1
            if n >= limit:
                break
        if not src.get("google_local"):
            print(f"{n:3d} {url}")
    # Google News often strips the image from its RSS payload. Recover the publisher's
    # social preview for image-less stories, with bounded parallel requests.
    missing_urls = list(dict.fromkeys(a["url"] for a in items.values() if not a["image"]))[:500]
    with ThreadPoolExecutor(12) as pool:
        recovered = dict(zip(missing_urls, pool.map(page_image, missing_urls)))
    for a in items.values():
        if not a["image"]:
            a["image"] = recovered.get(a["url"], "")
    gn = sum(1 for a in items.values() if a["source"] == "gnews")
    print(f"{gn} Google News stories, {skipped_paywall} skipped as paywalled")
    return items


class Translator:
    def __init__(self, model_dir: Path):
        import ctranslate2
        import sentencepiece as spm

        self.tr = ctranslate2.Translator(str(model_dir), device="cpu", compute_type="int8")
        self.sp = spm.SentencePieceProcessor(str(model_dir / "sentencepiece.bpe.model"))

    def run(self, texts, src, tgt, batch=16):
        parts, owners = [], []
        for owner, text in enumerate(texts):
            tokens = self.sp.encode(text or "", out_type=str)
            if not tokens:
                parts.append("")
                owners.append(owner)
            while tokens:
                end = min(180, len(tokens))
                if end < len(tokens):
                    end = max((i for i in range(140, end) if tokens[i].startswith("▁")), default=end)
                parts.append(self.sp.decode(tokens[:end]))
                owners.append(owner)
                tokens = tokens[end:]
        out = []
        for i in range(0, len(parts), batch):
            chunk = parts[i : i + batch]
            toks = [[NLLB[src]] + self.sp.encode(t, out_type=str) + ["</s>"] for t in chunk]
            res = self.tr.translate_batch(
                toks,
                target_prefix=[[NLLB[tgt]]] * len(chunk),
                beam_size=2,
                max_decoding_length=200,
                repetition_penalty=1.2,
                no_repeat_ngram_size=4,
            )
            for r in res:
                pieces = r.hypotheses[0]
                if pieces and pieces[0] == NLLB[tgt]:
                    pieces = pieces[1:]
                out.append(self.sp.decode(pieces).strip())
        rebuilt = [[] for _ in texts]
        for owner, part in zip(owners, out):
            if part:
                rebuilt[owner].append(part)
        return [" ".join(chunks) for chunks in rebuilt]


def wanted(a, lang, cfg):
    """Articles limited to some editions are only translated into those editions' languages."""
    only = a.get("only")
    return not only or any(cfg["editions"][e]["lang"] == lang for e in only)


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
            if a.get("only") and ed_id not in a["only"]:
                continue
            if lang in a["tr"]:
                t = a["tr"][lang]
                translated = a["lang"] != lang
            elif a["lang"] == lang:
                t = {"title": a["title"], "summary": a["summary"]}
                translated = False
            else:
                continue
            row = {
                    "id": a["id"],
                    "title": t["title"],
                    "summary": t["summary"],
                    "url": a["url"],
                    "page": f"https://trach.info/{ed_id}/a/{a['id']}/",
                    "image": a["image"],
                    "source": a["sourceName"],
                    "category": a["category"],
                    "published": a["published"],
                    "local": a["edition"] == ed_id,
                    "translated": translated,
                    "originalLang": a["lang"],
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
    ap.add_argument("--model", default=str(ROOT / "models" / "nllb"))
    ap.add_argument("--no-translate", action="store_true")
    ap.add_argument("--per-feed", type=int, default=12)
    ap.add_argument("--limit", type=int, default=0, help="translate at most N articles (testing)")
    ap.add_argument("--title-minutes", type=float, default=35,
                    help="time budget for title/summary translation; the rest waits for the next run")
    ap.add_argument("--body-minutes", type=float, default=25,
                    help="time budget for full-text translation; the rest waits for the next run")
    args = ap.parse_args()

    cfg = json.loads(CONFIG.read_text(encoding="utf-8"))
    items = fetch(cfg, args.per_feed)

    # reuse cached translations, and keep recent articles that left the feeds as an archive
    live_sources = {s["id"] for s in cfg["sources"] if not s.get("paywalled")}
    now = datetime.now(timezone.utc)
    if OUT.exists():
        for old in json.loads(OUT.read_text(encoding="utf-8")).get("articles", []):
            new = items.get(old["id"])
            if not new:
                if is_advertisement(old.get("title", ""), old.get("summary", "")):
                    continue
                old.pop("bodyTries", None)
                old["tr"] = {k: {"title": v["title"], "summary": v["summary"], "body": v.get("body", "")} for k, v in old.get("tr", {}).items()}
                if now - datetime.fromisoformat(old["published"]) >= ARCHIVE_AGE:
                    # stays in articles.json until archive_release.py confirms the upload, then it is removed
                    old["expired"] = True
                    items[old["id"]] = old
                elif old["source"] in live_sources:
                    items[old["id"]] = old
                continue
            if (old.get("title"), old.get("summary")) != (new["title"], new["summary"]):
                continue  # text changed: translate again
            same_body = old.get("body") == new["body"]
            new["tr"] = {
                k: {"title": v["title"], "summary": v["summary"], "body": v.get("body", "") if same_body else ""}
                for k, v in old.get("tr", {}).items()
            }

    # Migrate retained records from older pipeline outputs that did not store RSS bodies.
    for article in items.values():
        article.setdefault("body", article.get("summary", ""))
        article.setdefault("tr", {})

    if not args.no_translate:
        translator = Translator(Path(args.model))
        langs = cfg["languages"]
        started = time.time()
        pending = sorted((a for a in items.values() if not a.get("expired")), key=lambda a: a["published"], reverse=True)
        if args.limit:
            pending = pending[: args.limit]

        def recent(a):
            return now - datetime.fromisoformat(a["published"]) <= MAX_AGE

        # Titles and summaries first: a story needs them to appear in an edition at all.
        # Newest first, in slices taken round-robin across language pairs, within a time budget.
        # Without a budget a large backlog ran past the job timeout; articles.json is only written at
        # the end, so every cancelled run lost all of its work and the next run started over.
        title_deadline = started + args.title_minutes * 60
        title_queues = {}
        for tgt in langs:
            for a in pending:
                if wanted(a, tgt, cfg) and tgt not in a["tr"]:
                    title_queues.setdefault((tgt, a["lang"]), []).append(a)
        titled = 0
        while title_queues and time.time() < title_deadline:
            for key in list(title_queues):
                if time.time() >= title_deadline:
                    break
                tgt, src = key
                group, rest = title_queues[key][:TITLE_SLICE], title_queues[key][TITLE_SLICE:]
                if rest:
                    title_queues[key] = rest
                else:
                    del title_queues[key]
                titles = translator.run([a["title"] for a in group], src, tgt)
                sums = translator.run([a["summary"] or "" for a in group], src, tgt)
                if tgt == "sr":
                    titles, sums = [sr_latin(x) for x in titles], [sr_latin(x) for x in sums]
                for a, t, s in zip(group, titles, sums):
                    a["tr"][tgt] = {"title": t, "summary": s if a["summary"] else "", "body": ""}
                titled += len(group)
        title_left = sum(len(q) for q in title_queues.values())
        print(f"translated {titled} titles, {title_left} left for the next run ({time.time() - started:.0f}s)")

        # Full texts are long. Translate them newest first, in small slices taken round-robin across
        # language pairs so every edition makes progress, and stop at the time budget. Stories left
        # without a translated full text are picked up by the next run.
        deadline = time.time() + args.body_minutes * 60
        queues = {}
        for tgt in langs:
            for a in pending:
                if a["body"] and recent(a) and wanted(a, tgt, cfg) and not a["tr"].get(tgt, {}).get("body"):
                    queues.setdefault((tgt, a["lang"]), []).append(a)
        done = 0
        while queues and time.time() < deadline:
            for key in list(queues):
                if time.time() >= deadline:
                    break
                tgt, src = key
                chunk, rest = queues[key][:BODY_SLICE], queues[key][BODY_SLICE:]
                if rest:
                    queues[key] = rest
                else:
                    del queues[key]
                bodies = translator.run([a["body"] for a in chunk], src, tgt)
                if tgt == "sr":
                    bodies = [sr_latin(x) for x in bodies]
                for a, body in zip(chunk, bodies):
                    a["tr"].setdefault(tgt, {"title": a["title"], "summary": a["summary"], "body": ""})["body"] = body
                done += len(chunk)
        left = sum(len(q) for q in queues.values())
        print(f"translated {done} full texts, {left} left for the next run ({time.time() - started:.0f}s)")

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

