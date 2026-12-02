import type { View } from "@/lib/data";
import { UI, type Lang } from "@/lib/i18n";
import Time from "./Time";

export default function Card({ a, lang, lead = false }: { a: View; lang: Lang; lead?: boolean }) {
  const ui = UI[lang];
  return (
    <article className={lead ? "card lead" : "card"}>
      {a.image && (
        <a href={a.url} target="_blank" rel="noopener noreferrer" className="thumb">
          <img src={a.image} alt="" loading={lead ? "eager" : "lazy"} referrerPolicy="no-referrer" />
        </a>
      )}
      <div className="body">
        <div className="meta">
          <strong>{a.sourceName}</strong> · <Time iso={a.published} lang={lang} />
        </div>
        <h3>
          <a href={a.url} target="_blank" rel="noopener noreferrer">
            {a.shownTitle}
          </a>
        </h3>
        {a.shownSummary && <p>{a.shownSummary}</p>}
        {a.translated && (
          <div className="tag">
            {ui.translatedFrom} {ui.langNames[a.lang]}
          </div>
        )}
      </div>
    </article>
  );
}
