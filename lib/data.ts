import fs from "node:fs";
import path from "node:path";
import type { Lang } from "./i18n";

export type Article = {
  id: string;
  source: string;
  sourceName: string;
  edition: string;
  lang: Lang;
  category: string;
  url: string;
  image: string;
  published: string;
  title: string;
  summary: string;
  /** Older than 28 days, waiting to be moved into the GitHub release archive. Never shown. */
  expired?: boolean;
};

export type Config = {
  languages: Lang[];
  editions: Record<string, { name: string; lang: Lang }>;
  categories: string[];
};

const root = process.cwd();

// Read once per build process: the static export renders thousands of pages from the same files.
let configCache: Config | null = null;
let articlesCache: { generated: string; articles: Article[] } | null = null;

export function getConfig(): Config {
  return (configCache ??= JSON.parse(fs.readFileSync(path.join(root, "config", "sources.json"), "utf8")));
}

export function getArticles(): { generated: string; articles: Article[] } {
  if (articlesCache) return articlesCache;
  const file = path.join(root, "data", "articles.json");
  articlesCache = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, "utf8"))
    : { generated: new Date().toISOString(), articles: [] };
  articlesCache!.articles = articlesCache!.articles.filter((a) => !a.expired);
  return articlesCache!;
}

export type View = Article & { shownTitle: string; shownSummary: string };

/** Each edition shows stories in its own language only, as the publisher wrote them. */
export function localize(a: Article): View {
  return { ...a, shownTitle: a.title, shownSummary: a.summary };
}

/** Interleave publishers so one outlet cannot fill the whole page. Input must be sorted newest first. */
export function diversify<T extends { sourceName: string }>(items: T[]): T[] {
  const buckets = new Map<string, T[]>();
  for (const i of items) {
    if (!buckets.has(i.sourceName)) buckets.set(i.sourceName, []);
    buckets.get(i.sourceName)!.push(i);
  }
  const lists = [...buckets.values()];
  const out: T[] = [];
  for (let n = 0; out.length < items.length; n++) {
    for (const l of lists) if (l[n]) out.push(l[n]);
  }
  return out;
}

/** Front pages list only recent stories; older ones keep their own page so shared links still work. */
const LIST_DAYS = 3;

const forEditionCache = new Map<string, ReturnType<typeof computeForEdition>>();

export function forEdition(editionId: string, category: string | null, includeArchive = false) {
  const key = `${editionId}|${category}|${includeArchive}`;
  let v = forEditionCache.get(key);
  if (!v) forEditionCache.set(key, (v = computeForEdition(editionId, category, includeArchive)));
  return v;
}

function computeForEdition(editionId: string, category: string | null, includeArchive: boolean) {
  const cfg = getConfig();
  const lang = cfg.editions[editionId].lang;
  const { generated, articles } = getArticles();
  const cutoff = new Date(generated).getTime() - LIST_DAYS * 86_400_000;
  const all = articles
    .filter((a) => includeArchive || new Date(a.published).getTime() >= cutoff)
    .filter((a) => !category || a.category === category)
    .filter((a) => a.lang === lang)
    .map(localize)
  // every listed story should have a picture; fall back to all stories only while too few have one
  const pics = all.filter((a) => a.image);
  const shown = pics.length >= 6 ? pics : all;
  const local = diversify(shown.filter((a) => a.edition === editionId));
  const world = diversify(shown.filter((a) => a.edition !== editionId));
  return { lang, local, world };
}

/** What one front or category page shows. Shared by the page itself and by the list of story pages to build. */
export function pageSelection(editionId: string, category: string | null) {
  const { lang, local, world } = forEdition(editionId, category);
  const hnl = editionId === "hr" && category === "sport" ? local.filter((a) => HNL_PATTERN.test(a.title)).slice(0, 8) : [];
  // Google News items have no picture; prefer a local story with one for the big lead card
  const lead = local.find((a) => a.image) ?? local[0] ?? world.find((a) => a.image) ?? world[0];
  const localRest = local.filter((a) => a !== lead).slice(0, 12);
  const worldList = world.filter((a) => a !== lead).slice(0, 18);
  return { lang, lead, hnl, localRest, worldList };
}

/**
 * Stories that get a static page (with link previews for sharing): everything currently shown on the edition's
 * front and category pages. Older or unlisted stories are served from api/archive/ by the 404 page instead,
 * which keeps the site well under GitHub Pages' 1 GB limit with 40 editions.
 */
export function allForEdition(editionId: string) {
  const seen = new Map<string, View>();
  for (const c of getConfig().categories) {
    const { lead, hnl, localRest, worldList } = pageSelection(editionId, c);
    for (const a of [lead, ...hnl, ...localRest, ...worldList]) if (a) seen.set(a.id, a);
  }
  return [...seen.values()];
}

/** Croatian first league: stories from the Croatian sport feeds that mention the league or its clubs. */
export const HNL_PATTERN = /\b(HNL|Hajduk\w*|Dinam\w*\s+Zagreb|Dinamo|Rijek\w*|Osijek|Osijeku|Lokomotiv\w*|Gorica|Istra 1961|Varaždin|Slaven Belupo|Šibenik)\b/i;