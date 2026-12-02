"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { GROUPS, LEAGUES, fetchDay, type MatchRow } from "@/lib/espn";
import { UI } from "@/lib/i18n";
import { useEdition } from "./useLang";

const POLL_MS = 30_000;

function Score({ m }: { m: MatchRow }) {
  return m.state === "pre" ? (
    <span className="vs">{new Date(m.date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
  ) : (
    <span className="sc">
      {m.home.score} : {m.away.score}
    </span>
  );
}

function Row({ m }: { m: MatchRow }) {
  const q = new URLSearchParams({ sport: m.sport, league: m.league, id: m.id });
  return (
    <Link href={`/live/match/?${q}`} className={`mrow ${m.state}`}>
      <span className="team home">
        {m.home.name}
        {m.home.logo && <img src={m.home.logo} alt="" loading="lazy" />}
      </span>
      <Score m={m} />
      <span className="team away">
        {m.away.logo && <img src={m.away.logo} alt="" loading="lazy" />}
        {m.away.name}
      </span>
      <span className="st">{m.state === "in" ? `● ${m.detail}` : m.detail}</span>
    </Link>
  );
}

export default function LiveBoard() {
  const { edition, lang } = useEdition();
  const ui = UI[lang];
  const [offset, setOffset] = useState(0);
  const [group, setGroup] = useState<string>("soccer");
  const [rows, setRows] = useState<MatchRow[] | null>(null);
  const [error, setError] = useState(false);

  const day = new Date();
  day.setDate(day.getDate() + offset);

  const load = useCallback(async () => {
    try {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      const defs = LEAGUES.filter((l) => l.group === group);
      setRows(await fetchDay(defs, d));
      setError(false);
    } catch {
      setError(true);
    }
  }, [offset, group]);

  useEffect(() => {
    setRows(null);
    load();
    const t = setInterval(() => {
      if (!document.hidden) load();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [load]);

  const leagues = LEAGUES.filter((l) => l.group === group);
  const order = { in: 0, pre: 1, post: 2 } as const;

  return (
    <>
      <header className="site">
        <div className="wrap bar">
          <Link href={`/${edition}/`} className="brand">
            trach.info
          </Link>
          <span className="muted-s">{ui.live.updating}</span>
        </div>
        <nav className="wrap cats">
          {GROUPS.map((g) => (
            <button key={g} className={`pill ${g === group ? "active" : ""}`} onClick={() => setGroup(g)}>
              {ui.live.sports[g]}
            </button>
          ))}
        </nav>
      </header>

      <main className="wrap">
        <h1 className="h1">{ui.live.title}</h1>
        <div className="daynav">
          <button onClick={() => setOffset(offset - 1)}>‹</button>
          <button onClick={() => setOffset(0)} disabled={offset === 0}>
            {ui.live.today}
          </button>
          <strong>{day.toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" })}</strong>
          <button onClick={() => setOffset(offset + 1)}>›</button>
        </div>

        {error && <p className="muted-s">{ui.live.error}</p>}
        {rows && rows.length === 0 && !error && <p>{ui.live.none}</p>}
        {rows === null && !error && <p className="muted-s">…</p>}

        {rows &&
          leagues.map((l) => {
            const list = rows
              .filter((r) => r.league === l.league)
              .sort((a, b) => order[a.state] - order[b.state] || a.date.localeCompare(b.date));
            if (list.length === 0) return null;
            return (
              <section key={l.league}>
                <h2>{l.name}</h2>
                <div className="mlist">
                  {list.map((m) => (
                    <Row key={m.id} m={m} />
                  ))}
                </div>
              </section>
            );
          })}
      </main>
      <footer className="site wrap">{ui.live.source}</footer>
    </>
  );
}
