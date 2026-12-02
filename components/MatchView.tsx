"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { fetchMatch, type MatchDetail, type TeamStat } from "@/lib/espn";
import { UI } from "@/lib/i18n";
import Pitch from "./Pitch";
import { useEdition } from "./useLang";

const POLL_MS = 20_000;
const KEY_STATS = [
  "possessionPct", "totalShots", "shotsOnTarget", "wonCorners", "saves", "foulsCommitted",
  "yellowCards", "redCards", "offsides", "accuratePasses", "passPct",
];

function num(s: string) {
  const n = parseFloat(s.replace("%", ""));
  return Number.isFinite(n) ? n : 0;
}

function StatBar({ s }: { s: TeamStat }) {
  const h = num(s.home);
  const a = num(s.away);
  const total = h + a || 1;
  return (
    <div className="stat">
      <div className="stat-top">
        <b>{s.home}</b>
        <span>{s.label}</span>
        <b>{s.away}</b>
      </div>
      <div className="bar2">
        <i style={{ width: `${(h / total) * 100}%` }} className="h" />
        <i style={{ width: `${(a / total) * 100}%` }} className="a" />
      </div>
    </div>
  );
}

export default function MatchView() {
  const { edition, lang } = useEdition();
  const ui = UI[lang];
  const [m, setM] = useState<MatchDetail | null>(null);
  const [error, setError] = useState(false);
  const [params, setParams] = useState<{ sport: string; league: string; id: string } | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const sport = q.get("sport") ?? "";
    const league = q.get("league") ?? "";
    const id = q.get("id") ?? "";
    if (/^[\w.-]+$/.test(sport) && /^[\w.-]+$/.test(league) && /^\d+$/.test(id)) setParams({ sport, league, id });
    else setError(true);
  }, []);

  const load = useCallback(async () => {
    if (!params) return;
    try {
      setM(await fetchMatch(params.sport, params.league, params.id));
      setError(false);
    } catch {
      setError(true);
    }
  }, [params]);

  useEffect(() => {
    load();
  }, [load]);

  const live = m?.row.state === "in";
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => {
      if (!document.hidden) load();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [live, load]);

  const soccer = params?.sport === "soccer";
  const stats = m ? m.stats.filter((s) => !soccer || KEY_STATS.includes(s.name)) : [];
  const teamName = (id: string) => (m?.row.home.id === id ? m.row.home.abbr : m?.row.away.id === id ? m.row.away.abbr : "");

  return (
    <>
      <header className="site">
        <div className="wrap bar">
          <Link href={`/${edition}/`} className="brand">
            trach.info
          </Link>
          <Link href="/live/">← {ui.live.back}</Link>
        </div>
      </header>

      <main className="wrap">
        {error && !m && <p>{ui.live.error}</p>}
        {!m && !error && <p className="muted-s">…</p>}
        {m && (
          <>
            <div className="scorebox">
              <div className="meta">
                {m.row.leagueName}
                {m.venue && ` · ${m.venue}`}
              </div>
              <div className="sb-main">
                <div className="sb-team">
                  {m.row.home.logo && <img src={m.row.home.logo} alt="" />}
                  <span>{m.row.home.name}</span>
                </div>
                <div className="sb-score">
                  {m.row.state === "pre"
                    ? new Date(m.row.date).toLocaleString(lang, { dateStyle: "medium", timeStyle: "short" })
                    : `${m.row.home.score} : ${m.row.away.score}`}
                  <small className={m.row.state === "in" ? "livetag" : ""}>
                    {m.row.state === "in" ? "● " : ""}
                    {m.row.detail}
                  </small>
                </div>
                <div className="sb-team">
                  {m.row.away.logo && <img src={m.row.away.logo} alt="" />}
                  <span>{m.row.away.name}</span>
                </div>
              </div>
              {live && <div className="meta">{ui.live.updating}</div>}
            </div>

            {m.lineups.some((l) => l.players.length > 0) && (
              <section>
                <h2>{ui.live.lineups}</h2>
                <div className="two">
                  {m.lineups.map((l) => (
                    <div key={l.teamId} className="lineup">
                      <h3>
                        {l.team}
                        {l.formation && (
                          <span className="fm">
                            {" "}
                            {ui.live.formation}: {l.formation}
                          </span>
                        )}
                      </h3>
                      <Pitch lineup={l} />
                      <ol className="plist">
                        {l.players
                          .filter((p) => p.starter)
                          .sort((a, b) => a.place - b.place)
                          .map((p, i) => (
                            <li key={i}>
                              <b>{p.jersey}</b> {p.name} <em>{p.pos}</em>
                              {p.stats.map((s, j) => (
                                <span key={j} className="chip">
                                  {s.label} {s.value}
                                </span>
                              ))}
                              {p.subbedOut && <span className="chip">↓</span>}
                            </li>
                          ))}
                      </ol>
                      {l.players.some((p) => !p.starter) && (
                        <>
                          <h4>{ui.live.bench}</h4>
                          <ul className="plist">
                            {l.players
                              .filter((p) => !p.starter)
                              .map((p, i) => (
                                <li key={i}>
                                  <b>{p.jersey}</b> {p.name} <em>{p.pos}</em>
                                  {p.subbedIn && <span className="chip">↑</span>}
                                  {p.stats.map((s, j) => (
                                    <span key={j} className="chip">
                                      {s.label} {s.value}
                                    </span>
                                  ))}
                                </li>
                              ))}
                          </ul>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {stats.length > 0 && (
              <section>
                <h2>{ui.live.stats}</h2>
                <div className="stats">
                  {stats.map((s) => (
                    <StatBar key={s.name} s={s} />
                  ))}
                </div>
              </section>
            )}

            {m.events.length > 0 && (
              <section>
                <h2>{ui.live.events}</h2>
                <ul className="timeline">
                  {[...m.events].reverse().map((e, i) => (
                    <li key={i} className={e.scoring ? "goal" : ""}>
                      <b>{e.clock}</b> <span>{e.type}</span> {teamName(e.teamId) && <em>{teamName(e.teamId)}</em>}
                      {e.text && <div>{e.text}</div>}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {m.tables.length > 0 && (
              <section>
                <h2>{ui.live.box}</h2>
                {m.tables.map((t, i) => (
                  <div key={i} className="tbl">
                    <h4>
                      {t.team} · {t.title}
                    </h4>
                    <table>
                      <thead>
                        <tr>
                          <th />
                          {t.labels.map((l) => (
                            <th key={l}>{l}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {t.rows.map((r, j) => (
                          <tr key={j}>
                            <td>{r.name}</td>
                            {r.stats.map((v, k) => (
                              <td key={k}>{v}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </section>
            )}

            {m.commentary.length > 0 && (
              <section>
                <h2>{ui.live.commentary}</h2>
                <ul className="timeline">
                  {m.commentary.slice(0, 80).map((c, i) => (
                    <li key={i}>
                      <b>{c.time}</b> {c.text}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
      <footer className="site wrap">{ui.live.source}</footer>
    </>
  );
}
