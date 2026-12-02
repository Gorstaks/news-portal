"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import LeaveLink from "@/components/LeaveLink";
import ShareBar from "@/components/ShareBar";
import Time from "@/components/Time";
import { useEdition } from "@/components/useLang";
import { EDITIONS, dirOf, editionLang } from "@/lib/editions";
import { UI, langName, type Lang } from "@/lib/i18n";

type Row = {
  id: string;
  title: string;
  summary: string;
  url: string;
  page: string;
  image: string;
  source: string;
  published: string;
  translated: boolean;
  originalLang: Lang;
};

const STORY = /^\/([a-z]{2})\/a\/([0-9a-f]{16})\/?$/;

function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * GitHub Pages serves this as 404.html for any missing path. Story pages only exist while a story is listed,
 * so for /<edition>/a/<id>/ links (e.g. shared a week ago) the story is loaded from api/archive/ instead.
 */
export default function NotFound() {
  const detected = useEdition();
  const [state, setState] = useState<{ edition: string; row: Row | null } | "loading" | null>("loading");

  useEffect(() => {
    const m = STORY.exec(window.location.pathname);
    if (!m || !EDITIONS[m[1]]) return setState(null);
    const [, edition, id] = m;
    fetch(`/api/archive/${edition}/${id.slice(0, 2)}.json`)
      .then((r) => (r.ok ? r.json() : []))
      .then((rows: Row[]) => setState({ edition, row: rows.find((r) => r.id === id) ?? null }))
      .catch(() => setState({ edition, row: null }));
  }, []);

  const edition = state && state !== "loading" ? state.edition : detected.edition;
  const lang = state && state !== "loading" ? editionLang(state.edition) : detected.lang;
  const ui = UI[lang];
  const row = state && state !== "loading" ? state.row : null;

  if (state === "loading") return <main className="wrap doc" />;

  if (!row) {
    return (
      <main className="wrap doc" lang={lang} dir={dirOf(lang)}>
        <p>
          <Link href={`/${edition}/`} className="brand">
            trach.info
          </Link>
        </p>
        <h1>{ui.gone}</h1>
        <p>
          <Link href={`/${edition}/`}>{ui.home} →</Link>
        </p>
      </main>
    );
  }

  const site = host(row.url) === "news.google.com" ? row.source : host(row.url);
  const fill = (s: string) => s.replace("{site}", site);
  return (
    <div lang={lang} dir={dirOf(lang)}>
      <header className="site">
        <div className="wrap bar">
          <Link href={`/${edition}/`} className="brand">
            trach.info
          </Link>
        </div>
      </header>
      <main className="wrap">
        <article className="story">
          <div className="meta">
            <strong>{row.source}</strong> · <Time iso={row.published} lang={lang} />
          </div>
          <h1>{row.title}</h1>
          {row.image && <img className="hero" src={row.image} alt="" referrerPolicy="no-referrer" />}
          {row.summary && <p className="lede">{row.summary}</p>}
          {row.translated && (
            <div className="tag">
              {ui.translatedFrom} {langName(lang, row.originalLang)}
            </div>
          )}
          <ShareBar url={row.page} title={row.title} label={ui.share} copyLabel={ui.copyLink} copiedLabel={ui.copied} />
          <div className="leave-row">
            {row.summary && <p className="tag">{ui.sourceNote}</p>}
            <LeaveLink
              url={row.url}
              label={`${ui.readAt} ${row.source} →`}
              title={ui.leaveTitle}
              text={fill(ui.leaveText)}
              go={fill(ui.leaveGo)}
              stay={ui.leaveStay}
            />
          </div>
        </article>
        <p>
          <Link href={`/${edition}/`}>{ui.home} →</Link>
        </p>
      </main>
    </div>
  );
}
