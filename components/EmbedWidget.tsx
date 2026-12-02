"use client";

import { useEffect, useRef, useState } from "react";
import { detectEdition } from "./Redirect";
import { UI, type Lang } from "@/lib/i18n";

type Row = {
  id: string;
  title: string;
  summary: string;
  url: string;
  /** The story's page on trach.info. */
  page?: string;
  image: string;
  source: string;
  category: string;
  published: string;
  local: boolean;
  translated: boolean;
};
type Doc = { edition: string; lang: Lang; articles: Row[] };

export default function EmbedWidget() {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [error, setError] = useState(false);
  const [opts, setOpts] = useState({ category: "", limit: 8, theme: "", scope: "" });
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const edition = (q.get("edition") || "").toLowerCase();
    const id = /^[a-z]{2}$/.test(edition) ? edition : detectEdition();
    const limit = Math.min(Math.max(parseInt(q.get("limit") || "8", 10) || 8, 1), 30);
    setOpts({ category: q.get("category") || "", limit, theme: q.get("theme") || "", scope: q.get("scope") || "" });
    fetch(`/api/${id}.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setDoc)
      .catch(() => setError(true));
  }, []);

  // tell the parent page how tall the widget is
  useEffect(() => {
    const send = () => {
      if (root.current && window.parent !== window) {
        window.parent.postMessage({ trachHeight: root.current.getBoundingClientRect().height + 2 }, "*");
      }
    };
    send();
    const ro = new ResizeObserver(send);
    if (root.current) ro.observe(root.current);
    return () => ro.disconnect();
  }, [doc]);

  useEffect(() => {
    if (opts.theme === "dark" || opts.theme === "light") document.documentElement.dataset.theme = opts.theme;
  }, [opts.theme]);

  const lang: Lang = doc?.lang ?? "en";
  let rows = doc?.articles ?? [];
  if (opts.category) rows = rows.filter((r) => r.category === opts.category);
  if (opts.scope === "local") rows = rows.filter((r) => r.local);
  if (opts.scope === "world") rows = rows.filter((r) => !r.local);
  rows = rows.slice(0, opts.limit);
  // open the story on trach.info first; the publisher link is on that page
  const pageOf = (r: Row) => r.page || `https://trach.info/${doc?.edition ?? ""}/a/${r.id}/`;

  return (
    <div className="embed" ref={root}>
      {error && <p className="muted">trach.info</p>}
      {doc && rows.length === 0 && <p className="muted">{UI[lang].noStories}</p>}
      <ul>
        {rows.map((r) => (
          <li key={r.id}>
            {r.image && (
              <a href={pageOf(r)} target="_blank" rel="noopener" className="et">
                <img src={r.image} alt="" loading="lazy" referrerPolicy="no-referrer" />
              </a>
            )}
            <div>
              <a href={pageOf(r)} target="_blank" rel="noopener" className="ttl">
                {r.title}
              </a>
              <div className="meta">{r.source}</div>
            </div>
          </li>
        ))}
      </ul>
      <div className="credit">
        <a href={`https://trach.info/${doc?.edition ?? ""}/`} target="_blank" rel="noopener">
          trach.info
        </a>
      </div>
    </div>
  );
}
