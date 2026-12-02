"""Fetch RSS feeds, translate headlines/summaries with NLLB (CTranslate2), write data/articles.json.

Usage: python scripts/pipeline.py [--model models/nllb] [--no-translate] [--per-feed 12]
"""
import argparse
import hashlib
import html
import json
import re
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import feedparser

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "config" / "sources.json"
OUT = ROOT / "data" / "articles.json"
MAX_AGE = timedelta(days=3)
SUMMARY_CHARS = 280
NLLB = {"en": "eng_Latn", "hr": "hrv_Latn", "fr": "fra_Latn", "de": "deu_Latn"}
UA = "Mozilla/5.0 (compatible; TrachNewsBot/1.0; +https://trach.info)"
BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
API_DIR = ROOT / "public" / "api"
TAG = re.compile(r"<[^>]+>")


def clean(text: str) -> str:
    text = html.unescape(TAG.sub(" ", text or ""))
    return re.sub(r"\s+", " ", text).strip()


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
    m = re.search(r'<img[^>]+src="([^"]+)"', e.get("summary", "") or "")
    return m.group(1) if m else ""


def published_of(e) -> datetime:
    t = e.get("published_parsed") or e.get("updated_parsed")
    if t:
        return datetime(*t[:6], tzinfo=timezone.utc)
    return datetime.now(timezone.utc)


def fetch(cfg, per_feed):
    now = datetime.now(timezone.utc)
    items = {}
    for src in cfg["sources"]:
        if src.get("paywalled"):
            continue  # do not list or link to paid content
        for feed in src["feeds"]:
            try:
                d = feedparser.parse(feed["url"], agent=BROWSER_UA if src.get("browser_ua") else UA)
            except Exception as ex:  # one bad feed must not stop the run
                print(f"! {feed['url']}: {ex}")
                continue
            n = 0
            for e in d.entries:
                link = e.get("link")
                title = clean(e.get("title", ""))
                if src.get("google"):
                    # Google News appends " - Publisher" to titles and has no real summary
                    title = re.sub(r"\s+-\s+" + re.escape(src["name"]) + r"$", "", title)
                    if title.strip().upper() == src["name"].upper():
                        continue
                if not link or not title:
                    continue
                pub = min(published_of(e), now)
                if now - pub > MAX_AGE:
                    continue
                aid = hashlib.sha1(link.encode()).hexdigest()[:16]
                if aid in items:
                    continue
                items[aid] = {
                    "id": aid,
                    "source": src["id"],
                    "sourceName": src["name"],
                    "edition": src["edition"],
                    "lang": src["lang"],
                    "category": feed["category"],
                    "url": link,
                    "image": image_of(e),
                    "published": pub.isoformat(),
                    "title": title,
                    "summary": "" if src.get("google") else short(clean(e.get("summary", "")), SUMMARY_CHARS),
                    "only": src.get("only"),
                    "tr": {},
                }
                n += 1
                if n >= per_feed:
                    break
            print(f"{n:3d} {feed['url']}")
    return items


class Translator:
    def __init__(self, model_dir: Path):
        import ctranslate2
        import sentencepiece as spm

        self.tr = ctranslate2.Translator(str(model_dir), device="cpu", compute_type="int8")
        self.sp = spm.SentencePieceProcessor(str(model_dir / "sentencepiece.bpe.model"))

    def run(self, texts, src, tgt, batch=16):
        out = []
        for i in range(0, len(texts), batch):
            chunk = texts[i : i + batch]
            toks = [[NLLB[src]] + self.sp.encode(t, out_type=str)[:200] + ["</s>"] for t in chunk]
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
        return out


GT_URL = "https://translate.googleapis.com/translate_a/single"


def google_sr_to_hr(text: str) -> str:
    """Rewrite text into standard Croatian via Google Translate's free endpoint (Serbian source)."""
    import urllib.parse
    import urllib.request

    q = urllib.parse.urlencode({"client": "gtx", "sl": "sr", "tl": "hr", "dt": "t", "q": text})
    req = urllib.request.Request(f"{GT_URL}?{q}", headers={"User-Agent": BROWSER_UA})
    with urllib.request.urlopen(req, timeout=20) as r:
        data = json.loads(r.read().decode("utf-8"))
    return "".join(seg[0] for seg in data[0] if seg and seg[0])


def normalize_croatian(items, max_new=400, delay=0.3):
    """Replace Serbian words and ekavica in Croatian-source articles with standard Croatian.

    Results are cached in a["norm"]. On any failure the article keeps its original text,
    and after repeated failures the step stops for this run (the endpoint may be rate-limiting).
    """
    todo = [a for a in items.values() if a["lang"] == "hr" and "norm" not in a][:max_new]
    done = failures = 0
    for a in todo:
        try:
            if a["summary"]:
                out = google_sr_to_hr(a["title"] + "\n" + a["summary"])
                title, _, summary = out.partition("\n")
                if not summary.strip():  # newline lost, translate separately
                    title = google_sr_to_hr(a["title"])
                    summary = google_sr_to_hr(a["summary"])
            else:
                title, summary = google_sr_to_hr(a["title"]), ""
            if title.strip():
                a["norm"] = {"title": title.strip(), "summary": summary.strip()}
                done += 1
            failures = 0
        except Exception as ex:
            failures += 1
            print(f"! normalize failed ({ex})")
            if failures >= 5:
                print("! too many failures, keeping original Croatian text for the rest")
                break
        time.sleep(delay)
    print(f"normalized {done} Croatian articles ({len(todo) - done} kept original)")


BODY_MAX_CHARS = 6000
BODY_MAX_PARAS = 20
CHUNK_CHARS = 350  # keeps each NLLB input well under its 200-token limit
SENT = re.compile(r"(?<=[.!?])\s+")
def fetch_body(url: str, summary: str):
    """Download an article page and return its main text as a list of paragraphs ([] on failure)."""
    import urllib.request
    import trafilatura
    import urllib.parse
    url = urllib.parse.quote(url, safe=":/?&=%#~+@,;-._!*()")
    req = urllib.request.Request(url, headers={"User-Agent": BROWSER_UA, "Accept-Language": "en,hr,fr,de;q=0.8"})
    with urllib.request.urlopen(req, timeout=20) as r:
        raw = r.read(3_000_000)
        charset = r.headers.get_content_charset() or "utf-8"
    page = raw.decode(charset, errors="replace")
    text = trafilatura.extract(page, include_comments=False, include_tables=False, favor_precision=True) or ""
    paras, total = [], 0
    for p in (clean(x) for x in text.split("\n")):
        if len(p) < 2:
            continue
        if total + len(p) > BODY_MAX_CHARS or len(paras) >= BODY_MAX_PARAS:
            break
        paras.append(p)
        total += len(p)
    # reject results that are not clearly more than the feed summary (paywall, cookie wall, bad extraction)
    return paras if total >= max(300, len(summary) + 100) else []
def extract_bodies(items, cfg, max_new=250, delay=0.4):
    """Fetch full text for new articles. Sources can opt out with "fulltext": false in sources.json."""
    skip = {s["id"] for s in cfg["sources"] if s.get("fulltext") is False or s.get("google")}
    todo = [a for a in items.values() if not a.get("body") and a.get("bodyTries", 0) < 2 and a["source"] not in skip][:max_new]
    ok = 0
    for a in todo:
        a["bodyTries"] = a.get("bodyTries", 0) + 1
        try:
            a["body"] = fetch_body(a["url"], a["summary"])
        except Exception as ex:
            a["body"] = []
            print(f"! body {a['url']}: {ex}")
        ok += bool(a["body"])
        time.sleep(delay)
    print(f"extracted full text for {ok} of {len(todo)} articles")
def split_chunks(paragraph: str):
    chunks, cur = [], ""
    for s in SENT.split(paragraph):
        if cur and len(cur) + len(s) + 1 > CHUNK_CHARS:
            chunks.append(cur)
            cur = s
        else:
            cur = f"{cur} {s}".strip()
    if cur:
        chunks.append(cur)
    out = []
    for c in chunks:  # a single very long sentence: hard split on spaces
        while len(c) > CHUNK_CHARS * 1.5:
            cut = c.rfind(" ", 0, CHUNK_CHARS) or CHUNK_CHARS
            out.append(c[:cut])
            c = c[cut:].strip()
        out.append(c)
    return out
def translate_body(translator, paras, src, tgt):
    flat, owner = [], []
    for i, p in enumerate(paras):
        for c in split_chunks(p):
            flat.append(c)
            owner.append(i)
    done = translator.run(flat, src, tgt)
    out = [""] * len(paras)
    for i, t in zip(owner, done):
        out[i] = f"{out[i]} {t}".strip()
    return [p for p in out if p]
def wanted(a, lang, cfg):
    """Articles limited to some editions are only translated into those editions' languages."""
    only = a.get("only")
    return not only or any(cfg["editions"][e]["lang"] == lang for e in only)


def write_api(cfg, articles):
    """Write one public JSON file per edition, already localized, for the embed widget and third parties."""
    API_DIR.mkdir(parents=True, exist_ok=True)
    generated = datetime.now(timezone.utc).isoformat()
    for ed_id, ed in cfg["editions"].items():
        lang = ed["lang"]
        rows = []
        for a in articles:
            if a.get("only") and ed_id not in a["only"]:
                continue
            if a["lang"] == lang:
                t = a.get("norm") or {"title": a["title"], "summary": a["summary"]}
                translated = False
            elif lang in a["tr"]:
                t = a["tr"][lang]
                translated = True
            else:
                continue
            rows.append(
                {
                    "id": a["id"],
                    "title": t["title"],
                    "summary": t["summary"],
                    "url": a["url"],
                    "image": a["image"],
                    "source": a["sourceName"],
                    "category": a["category"],
                    "published": a["published"],
                    "local": a["edition"] == ed_id,
                    "translated": translated,
                    "originalLang": a["lang"],
                }
            )
        doc = {"edition": ed_id, "name": ed["name"], "lang": lang, "generated": generated, "articles": rows[:200]}
        (API_DIR / f"{ed_id}.json").write_text(json.dumps(doc, ensure_ascii=False), encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=str(ROOT / "models" / "nllb"))
    ap.add_argument("--no-translate", action="store_true")
    ap.add_argument("--per-feed", type=int, default=12)
    ap.add_argument("--limit", type=int, default=0, help="translate at most N articles (testing)")
    ap.add_argument("--no-normalize", action="store_true", help="skip Croatian standardization")
    ap.add_argument("--no-fulltext", action="store_true", help="skip downloading full article text")
    ap.add_argument("--body-minutes", type=float, default=45, help="time budget for translating article bodies")
    args = ap.parse_args()

    cfg = json.loads(CONFIG.read_text(encoding="utf-8"))
    items = fetch(cfg, args.per_feed)

    # reuse cached translations
    if OUT.exists():
        for old in json.loads(OUT.read_text(encoding="utf-8")).get("articles", []):
            if old["id"] in items:
                items[old["id"]]["tr"] = old.get("tr", {})
                for k in ("body", "bodyTries"):
                    if k in old:
                        items[old["id"]][k] = old[k]
                if "norm" in old:
                    items[old["id"]]["norm"] = old["norm"]

    if not args.no_fulltext:
        extract_bodies(items, cfg)
    if not args.no_normalize:
        normalize_croatian(items)

    if not args.no_translate:
        translator = Translator(Path(args.model))
        langs = cfg["languages"]
        started = time.time()
        pending = sorted(items.values(), key=lambda a: a["published"], reverse=True)
        if args.limit:
            pending = pending[: args.limit]
        for tgt in langs:
            todo = [a for a in pending if a["lang"] != tgt and tgt not in a["tr"] and wanted(a, tgt, cfg)]
            for src in {a["lang"] for a in todo}:
                group = [a for a in todo if a["lang"] == src]
                titles = translator.run([a["title"] for a in group], src, tgt)
                sums = translator.run([a["summary"] or "" for a in group], src, tgt)
                for a, t, s in zip(group, titles, sums):
                    a["tr"][tgt] = {"title": t, "summary": s if a["summary"] else ""}
                print(f"translated {len(group):3d} {src}->{tgt} ({time.time() - started:.0f}s)")
        deadline = time.time() + args.body_minutes * 60
        for a in pending:  # newest first; what does not fit in the budget is done on the next run
            for tgt in langs:
                if a["lang"] == tgt or not a.get("body") or tgt not in a["tr"] or "body" in a["tr"][tgt]:
                    continue
                if time.time() > deadline:
                    break
                try:
                    a["tr"][tgt]["body"] = translate_body(translator, a["body"], a["lang"], tgt)
                except Exception as ex:
                    print(f"! body translate {a['id']} {tgt}: {ex}")
        print(f"body translation finished ({time.time() - started:.0f}s total)")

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
    print(f"wrote {len(articles)} articles")


if __name__ == "__main__":
    main()

