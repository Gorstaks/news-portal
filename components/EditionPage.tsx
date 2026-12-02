import Link from "next/link";
import { HNL_PATTERN, forEdition, getConfig } from "@/lib/data";
import { UI } from "@/lib/i18n";
import Card from "./Card";
import EditionSwitcher from "./EditionSwitcher";

export default function EditionPage({ edition, category }: { edition: string; category: string | null }) {
  const cfg = getConfig();
  const { lang, local, world } = forEdition(edition, category);
  const ui = UI[lang];
  const editions = Object.entries(cfg.editions).map(([id, e]) => ({ id, name: e.name }));

  const hnl = edition === "hr" && category === "sport" ? local.filter((a) => HNL_PATTERN.test(a.title)).slice(0, 8) : [];
  const lead = local[0] ?? world[0];
  const localRest = local.filter((a) => a !== lead).slice(0, 12);
  const worldList = world.filter((a) => a !== lead).slice(0, 18);

  return (
    <>
      <header className="site">
        <div className="wrap bar">
          <Link href={`/${edition}/`} className="brand">
            trach.info
          </Link>
          <EditionSwitcher current={edition} label={ui.edition} editions={editions} category={category} />
        </div>
        <nav className="wrap cats">
          {cfg.categories.map((c) => (
            <Link
              key={c}
              href={c === "top" ? `/${edition}/` : `/${edition}/${c}/`}
              className={(c === "top" ? !category : c === category) ? "active" : ""}
            >
              {ui.categories[c]}
            </Link>
          ))}
          <Link href="/live/" className="livelink">
            ● {ui.live.nav}
          </Link>
        </nav>
      </header>

      <main className="wrap">
        {!lead && <p>{ui.noStories}</p>}
        {lead && <Card a={lead} lang={lang} edition={edition} lead />}

        {hnl.length > 0 && (
          <section>
            <h2>HNL</h2>
            <div className="grid">
              {hnl.map((a) => (
                <Card key={a.id} a={a} lang={lang} edition={edition} />
              ))}
            </div>
          </section>
        )}

        {localRest.length > 0 && (
          <section>
            <h2>{ui.local}</h2>
            <div className="grid">
              {localRest.map((a) => (
                <Card key={a.id} a={a} lang={lang} edition={edition} />
              ))}
            </div>
          </section>
        )}

        {worldList.length > 0 && (
          <section>
            <h2>{ui.world}</h2>
            <div className="grid">
              {worldList.map((a) => (
                <Card key={a.id} a={a} lang={lang} edition={edition} />
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="site wrap">
        {ui.footer} <Link href="/widget/">Embed</Link> · <a href={`/api/${edition}.json`}>JSON</a>
      </footer>
    </>
  );
}
