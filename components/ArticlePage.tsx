import Link from "next/link";
import { allForEdition, getConfig, type View } from "@/lib/data";
import { UI } from "@/lib/i18n";
import EditionSwitcher from "./EditionSwitcher";
import Time from "./Time";

export default function ArticlePage({ edition, a }: { edition: string; a: View }) {
  const cfg = getConfig();
  const lang = cfg.editions[edition].lang;
  const ui = UI[lang];
  const editions = Object.entries(cfg.editions).map(([id, e]) => ({ id, name: e.name }));
  const more = allForEdition(edition)
    .filter((x) => x.id !== a.id && x.category === a.category)
    .slice(0, 6);
  return (
    <>
      <header className="site">
        <div className="wrap bar">
          <Link href={`/${edition}/`} className="brand">
            trach.info
          </Link>
          <EditionSwitcher current={edition} label={ui.edition} editions={editions} category={null} />
        </div>
        <nav className="wrap cats">
          {cfg.categories.map((c) => (
            <Link key={c} href={c === "top" ? `/${edition}/` : `/${edition}/${c}/`} className={c === a.category ? "active" : ""}>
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
          {a.shownSummary && a.shownBody.length === 0 && <p className="lede">{a.shownSummary}</p>}
          {a.shownBody.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {a.translated && (
            <div className="tag">
              {ui.translatedFrom} {ui.langNames[a.lang]}
            </div>
          )}
          <p>
            <a className="source" href={a.url} target="_blank" rel="noopener noreferrer">
              {ui.readAt} {a.sourceName} →
            </a>
          </p>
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
    </>
  );
}