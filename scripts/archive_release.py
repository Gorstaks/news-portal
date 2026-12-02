"""Move stories older than 28 days into monthly GitHub releases, then drop them from data/articles.json.

Runs in GitHub Actions after pipeline.py (needs the `gh` CLI and GH_TOKEN with contents: write).
Each month gets a release tagged archive-YYYY-MM with one or more gzipped JSON Lines files
(articles-YYYY-MM.jsonl.gz, then -part2, -part3 ... if a file would pass 1.9 GB; GitHub's limit is 2 GB).
Stories are only removed from articles.json after their upload succeeded, so a failed run retries next time.
"""
import gzip
import json
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ARTICLES = ROOT / "data" / "articles.json"
EXPIRED = ROOT / "data" / "expired.jsonl"
PART_LIMIT = 1_900_000_000  # bytes, safely under GitHub's 2 GB per release asset


def gh(*args, check=True):
    return subprocess.run(["gh", *args], check=check, capture_output=True, text=True)


def asset_names(tag):
    r = gh("release", "view", tag, "--json", "assets", check=False)
    if r.returncode != 0:
        return None  # release does not exist yet
    return [(a["name"], a["size"]) for a in json.loads(r.stdout)["assets"]]


def part_name(month, n):
    return f"articles-{month}.jsonl.gz" if n == 1 else f"articles-{month}-part{n}.jsonl.gz"


def archive_month(month, rows, tmp):
    tag = f"archive-{month}"
    assets = asset_names(tag)
    if assets is None:
        gh("release", "create", tag, "--title", f"Story archive {month}", "--latest=false",
           "--notes", f"Headlines and feed summaries published in {month}, removed from trach.info after 28 days. "
                      "One JSON object per line, gzip-compressed.")
        assets = []
    sizes = dict(assets)
    n = 1
    while part_name(month, n + 1) in sizes:
        n += 1
    name = part_name(month, n)
    existing = {}
    if name in sizes:
        gh("release", "download", tag, "-p", name, "-D", str(tmp), "--clobber")
        with gzip.open(tmp / name, "rt", encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    a = json.loads(line)
                    existing[a["id"]] = a
        if sizes[name] > PART_LIMIT:
            n, name, existing = n + 1, part_name(month, n + 1), {}
    for a in rows:
        existing[a["id"]] = a
    out = tmp / name
    with gzip.open(out, "wt", encoding="utf-8") as f:
        for a in sorted(existing.values(), key=lambda x: x["published"]):
            f.write(json.dumps(a, ensure_ascii=False) + "\n")
    gh("release", "upload", tag, str(out), "--clobber")
    print(f"{tag}: {name} now holds {len(existing)} stories ({out.stat().st_size / 1e6:.1f} MB)")


def main():
    if not EXPIRED.exists():
        print("nothing to archive")
        return
    rows = [json.loads(l) for l in EXPIRED.read_text(encoding="utf-8").splitlines() if l.strip()]
    for a in rows:
        a.pop("expired", None)
    by_month = {}
    for a in rows:
        by_month.setdefault(a["published"][:7], []).append(a)
    done = set()
    with tempfile.TemporaryDirectory() as t:
        for month, group in sorted(by_month.items()):
            try:
                archive_month(month, group, Path(t))
                done.update(a["id"] for a in group)
            except subprocess.CalledProcessError as ex:
                print(f"! archiving {month} failed, will retry next run: {ex.stderr.strip()[:300]}", file=sys.stderr)
    if done:
        doc = json.loads(ARTICLES.read_text(encoding="utf-8"))
        doc["articles"] = [a for a in doc["articles"] if a["id"] not in done]
        ARTICLES.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    EXPIRED.unlink()
    print(f"archived {len(done)} of {len(rows)} expired stories")


if __name__ == "__main__":
    main()
