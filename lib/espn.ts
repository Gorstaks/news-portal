// Client-side access to ESPN's public (unofficial) scoreboard and match summary endpoints.
// Browsers call ESPN directly, so there is no server, key or quota on our side.

const BASE = "https://site.api.espn.com/apis/site/v2/sports";

export type LeagueDef = { sport: string; league: string; name: string; group: "soccer" | "basketball" | "hockey" | "football" | "baseball" };

export const LEAGUES: LeagueDef[] = [
  { sport: "soccer", league: "uefa.champions", name: "UEFA Champions League", group: "soccer" },
  { sport: "soccer", league: "uefa.europa", name: "UEFA Europa League", group: "soccer" },
  { sport: "soccer", league: "uefa.nations", name: "UEFA Nations League", group: "soccer" },
  { sport: "soccer", league: "fifa.world", name: "FIFA World Cup", group: "soccer" },
  { sport: "soccer", league: "eng.1", name: "Premier League", group: "soccer" },
  { sport: "soccer", league: "eng.2", name: "EFL Championship", group: "soccer" },
  { sport: "soccer", league: "esp.1", name: "LaLiga", group: "soccer" },
  { sport: "soccer", league: "ger.1", name: "Bundesliga", group: "soccer" },
  { sport: "soccer", league: "ita.1", name: "Serie A", group: "soccer" },
  { sport: "soccer", league: "fra.1", name: "Ligue 1", group: "soccer" },
  { sport: "soccer", league: "por.1", name: "Primeira Liga", group: "soccer" },
  { sport: "soccer", league: "ned.1", name: "Eredivisie", group: "soccer" },
  { sport: "soccer", league: "usa.1", name: "MLS", group: "soccer" },
  { sport: "basketball", league: "nba", name: "NBA", group: "basketball" },
  { sport: "basketball", league: "fiba", name: "FIBA World Cup", group: "basketball" },
  { sport: "basketball", league: "wnba", name: "WNBA", group: "basketball" },
  { sport: "hockey", league: "nhl", name: "NHL", group: "hockey" },
  { sport: "football", league: "nfl", name: "NFL", group: "football" },
  { sport: "baseball", league: "mlb", name: "MLB", group: "baseball" },
];

export const GROUPS = ["soccer", "basketball", "hockey", "football", "baseball"] as const;

export function leagueOf(sport: string, league: string) {
  return LEAGUES.find((l) => l.sport === sport && l.league === league);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Competitor = {
  id: string;
  home: boolean;
  name: string;
  abbr: string;
  logo: string;
  score: string;
  winner: boolean;
};

export type MatchRow = {
  id: string;
  sport: string;
  league: string;
  leagueName: string;
  date: string;
  state: "pre" | "in" | "post";
  detail: string;
  clock: string;
  home: Competitor;
  away: Competitor;
};

function competitor(c: any): Competitor {
  return {
    id: String(c?.team?.id ?? c?.id ?? ""),
    home: c?.homeAway === "home",
    name: c?.team?.displayName ?? c?.team?.name ?? "",
    abbr: c?.team?.abbreviation ?? "",
    logo: c?.team?.logo ?? c?.team?.logos?.[0]?.href ?? "",
    score: c?.score != null ? String(c.score?.displayValue ?? c.score) : "",
    winner: !!c?.winner,
  };
}

export function toRow(ev: any, def: LeagueDef): MatchRow | null {
  const comp = ev?.competitions?.[0];
  const cs: any[] = comp?.competitors ?? [];
  const h = cs.find((c) => c.homeAway === "home");
  const a = cs.find((c) => c.homeAway === "away");
  if (!h || !a) return null;
  const st = ev.status ?? comp.status;
  return {
    id: String(ev.id),
    sport: def.sport,
    league: def.league,
    leagueName: def.name,
    date: ev.date,
    state: st?.type?.state ?? "pre",
    detail: st?.type?.shortDetail ?? st?.type?.detail ?? "",
    clock: st?.displayClock ?? "",
    home: competitor(h),
    away: competitor(a),
  };
}

async function getJson(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

const ymd = (d: Date) =>
  `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

export async function fetchDay(defs: LeagueDef[], day: Date): Promise<MatchRow[]> {
  const results = await Promise.allSettled(
    defs.map(async (def) => {
      const d = await getJson(`${BASE}/${def.sport}/${def.league}/scoreboard?dates=${ymd(day)}`);
      return (d.events ?? []).map((e: any) => toRow(e, def)).filter(Boolean) as MatchRow[];
    }),
  );
  return results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
}

export type Player = {
  name: string;
  jersey: string;
  pos: string;
  starter: boolean;
  place: number;
  subbedIn: boolean;
  subbedOut: boolean;
  stats: { label: string; value: string }[];
};
export type Lineup = { teamId: string; team: string; formation: string; players: Player[] };
export type TeamStat = { name: string; label: string; home: string; away: string };
export type KeyEvent = { clock: string; type: string; text: string; scoring: boolean; teamId: string };
export type BoxTable = { teamId: string; team: string; title: string; labels: string[]; rows: { name: string; stats: string[] }[] };

export type MatchDetail = {
  row: MatchRow;
  venue: string;
  lineups: Lineup[];
  stats: TeamStat[];
  events: KeyEvent[];
  commentary: { time: string; text: string }[];
  tables: BoxTable[];
};

export async function fetchMatch(sport: string, league: string, id: string): Promise<MatchDetail | null> {
  const def = leagueOf(sport, league);
  if (!def) return null;
  const s = await getJson(`${BASE}/${sport}/${league}/summary?event=${encodeURIComponent(id)}`);
  const hcomp = s.header?.competitions?.[0];
  const row = toRow({ id, date: hcomp?.date, status: hcomp?.status, competitions: [hcomp] }, def);
  if (!row) return null;

  const lineups: Lineup[] = (s.rosters ?? []).map((r: any) => ({
    teamId: String(r.team?.id ?? ""),
    team: r.team?.displayName ?? "",
    formation: r.formation ?? "",
    players: (r.roster ?? []).map((p: any) => ({
      name: p.athlete?.displayName ?? "",
      jersey: p.jersey ?? "",
      pos: p.position?.abbreviation ?? "",
      starter: !!p.starter,
      place: Number(p.formationPlace ?? 0),
      subbedIn: !!p.subbedIn,
      subbedOut: !!p.subbedOut,
      stats: (p.stats ?? [])
        .filter((x: any) => Number(x.value) > 0 && ["totalGoals", "goalAssists", "yellowCards", "redCards", "totalShots", "shotsOnTarget", "saves"].includes(x.name))
        .map((x: any) => ({ label: x.shortDisplayName ?? x.name, value: x.displayValue ?? String(x.value) })),
    })),
  }));

  const teams: any[] = s.boxscore?.teams ?? [];
  const stats: TeamStat[] = [];
  if (teams.length === 2) {
    const [t0, t1] = teams;
    const homeFirst = String(t0.team?.id) === row.home.id;
    const [h, a] = homeFirst ? [t0, t1] : [t1, t0];
    for (const st of h.statistics ?? []) {
      const other = (a.statistics ?? []).find((x: any) => x.name === st.name);
      if (!other) continue;
      stats.push({ name: st.name, label: st.label ?? st.name, home: String(st.displayValue ?? ""), away: String(other.displayValue ?? "") });
    }
  }

  const events: KeyEvent[] = (s.keyEvents ?? [])
    .map((k: any) => ({
      clock: k.clock?.displayValue ?? "",
      type: k.type?.text ?? "",
      text: k.text ?? k.shortText ?? "",
      scoring: !!k.scoringPlay,
      teamId: String(k.team?.id ?? ""),
    }));

  const commentary = (s.commentary ?? []).map((c: any) => ({ time: c.time?.displayValue ?? "", text: c.text ?? "" }));

  const tables: BoxTable[] = [];
  for (const t of s.boxscore?.players ?? []) {
    for (const grp of t.statistics ?? []) {
      tables.push({
        teamId: String(t.team?.id ?? ""),
        team: t.team?.displayName ?? "",
        title: grp.name ?? grp.type ?? "",
        labels: grp.labels ?? [],
        rows: (grp.athletes ?? []).map((a: any) => ({ name: a.athlete?.displayName ?? "", stats: a.stats ?? [] })),
      });
    }
  }

  return {
    row,
    venue: s.gameInfo?.venue?.fullName ?? "",
    lineups,
    stats,
    events,
    commentary,
    tables,
  };
}

/** Split a formation like "4-2-3-1" into rows of player slots from defence to attack, GK excluded. */
export function formationRows(formation: string): number[] {
  const rows = formation.split("-").map((n) => parseInt(n, 10));
  return rows.every((n) => n > 0) && rows.reduce((a, b) => a + b, 0) === 10 ? rows : [];
}
