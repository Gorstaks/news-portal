import Link from "next/link";
import type { View } from "@/lib/data";
import { UI, type Lang } from "@/lib/i18n";
import Time from "./Time";

export default function Card({ a, lang, edition, lead = false }: { a: View; lang: Lang; edition: string; lead?: boolean }) {
  const ui = UI[lang];
  const href = `/${edition}/a/${a.id}/`;
  return (
    <article className={lead ? "card lead" : "card"}>
      {a.image && (
        <Link href={href} className="thumb">
          <img src={a.image} alt="" loading={lead ? "eager" : "lazy"} referrerPolicy="no-referrer" />
        </Link>
      )}
      <div className="body">
        <div className="meta">
          <strong>{a.sourceName}</strong> · <Time iso={a.published} lang={lang} />
        </div>
        <h3>
          <Link href={href}>{a.shownTitle}</Link>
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
