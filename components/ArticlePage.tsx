import Link from "next/link";
import { forEdition, getConfig, type View } from "@/lib/data";
import { UI, langName } from "@/lib/i18n";
import { dirOf } from "@/lib/editions";
import EditionSwitcher from "./EditionSwitcher";
import LeaveLink from "./LeaveLink";
import ShareBar from "./ShareBar";
import Time from "./Time";

export const SITE = "https://trach.info";

function host(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export default function ArticlePage({ edition, a }: { edition: string; a: View }) {
  const cfg = getConfig();
  const lang = cfg.editions[edition].lang;
  const ui = UI[lang];
  const editions = Object.entries(cfg.editions).map(([id, e]) => ({ id, name: e.name }));
  const { local, world } = forEdition(edition, a.category === "top" ? null : a.category);
  const more = [...local, ...world].filter((x) => x.id !== a.id).slice(0, 8);
  // Google News links point at news.google.com; name the publisher instead
  const site = host(a.url) === "news.google.com" ? a.sourceName : host(a.url);
  const fill = (s: string) => s.replace("{site}", site);
  return (
    <div lang={lang} dir={dirOf(lang)}>
      <header className="site">
        <div className="wrap bar">
          <Link href={`/${edition}/`} className="brand">
            trach.info
          </Link>
          <EditionSwitcher current={edition} label={ui.edition} editions={editions} category={null} />
        </div>
        <nav className="wrap cats">
          {cfg.categories.filter((c) => c !== "top").map((c) => (
            <Link key={c} href={`/${edition}/${c}/`} className={(a.category === "top" ? c === "politics" : c === a.category) ? "active" : ""}>
              {ui.categories[c]}
            </Link>
          ))}
          <Link href="/live/" className="livelink">
            ● {ui.live.nav}
          </Link>
        </nav>
      </header>
      <main className="wrap">
        <article className="story">
          <div className="meta">
            <strong>{a.sourceName}</strong> · <Time iso={a.published} lang={lang} />
          </div>
          <h1>{a.shownTitle}</h1>
          {a.image && <img className="hero" src={a.image} alt="" referrerPolicy="no-referrer" />}
          {a.shownSummary && <p className="lede">{a.shownSummary}</p>}
          {a.shownBody && a.shownBody !== a.shownSummary && (
            <div className="article-body">
              {a.shownBody.split(/\n{2,}/).map((paragraph, i) => paragraph.trim() && <p key={i}>{paragraph.trim()}</p>)}
            </div>
          )}
          {a.translated && (
            <div className="tag">
              {ui.translatedFrom} {langName(lang, a.lang)}
            </div>
          )}
          <ShareBar
            url={`${SITE}/${edition}/a/${a.id}/`}
            title={a.shownTitle}
            label={ui.share}
            copyLabel={ui.copyLink}
            copiedLabel={ui.copied}
          />
          <div className="leave-row">
            {a.shownSummary && <p className="tag">{ui.sourceNote}</p>}
            <LeaveLink
              url={a.url}
              label={`${ui.readAt} ${a.sourceName} →`}
              title={ui.leaveTitle}
              text={fill(ui.leaveText)}
              go={fill(ui.leaveGo)}
              stay={ui.leaveStay}
            />
          </div>
        </article>
        {more.length > 0 && (
          <section>
            <h2>{ui.categories[a.category]}</h2>
            <ul className="more">
              {more.map((x) => (
                <li key={x.id}>
                  <Link href={`/${edition}/a/${x.id}/`}>{x.shownTitle}</Link>
                  <span className="meta"> {x.sourceName}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <footer className="site wrap">{ui.footer}</footer>
    </div>
  );
}
