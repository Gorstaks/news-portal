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
  tr: Partial<Record<Lang, { title: string; summary: string }>>;
  /** Same-language rewrite into standard Croatian, for Croatian sources. */
  norm?: { title: string; summary: string };
  /** When set, the article appears only in these editions. */
  only?: string[] | null;
};

export type Config = {
  languages: Lang[];
  editions: Record<string, { name: string; lang: Lang }>;
  categories: string[];
};

const root = process.cwd();

export function getConfig(): Config {
  return JSON.parse(fs.readFileSync(path.join(root, "config", "sources.json"), "utf8"));
}

export function getArticles(): { generated: string; articles: Article[] } {
  const file = path.join(root, "data", "articles.json");
  if (!fs.existsSync(file)) return { generated: new Date().toISOString(), articles: [] };
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export type View = Article & { shownTitle: string; shownSummary: string; translated: boolean };

/** Localize an article for the given language. Falls back to the original text if no translation exists. */
export function localize(a: Article, lang: Lang): View {
  if (a.lang === lang) {
    const n = a.norm;
    return { ...a, shownTitle: n?.title || a.title, shownSummary: n ? n.summary : a.summary, translated: false };
  }
  const t = a.tr[lang];
  if (t) return { ...a, shownTitle: t.title, shownSummary: t.summary, translated: true };
  return { ...a, shownTitle: a.title, shownSummary: a.summary, translated: false };
}

/** Interleave sources so one outlet cannot fill the whole page. Input must be sorted newest first. */
export function diversify<T extends { source: string }>(items: T[]): T[] {
  const buckets = new Map<string, T[]>();
  for (const i of items) {
    if (!buckets.has(i.source)) buckets.set(i.source, []);
    buckets.get(i.source)!.push(i);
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

export function forEdition(editionId: string, category: string | null, includeArchive = false) {
  const cfg = getConfig();
  const lang = cfg.editions[editionId].lang;
  const { generated, articles } = getArticles();
  const cutoff = new Date(generated).getTime() - LIST_DAYS * 86_400_000;
  const all = articles
    .filter((a) => includeArchive || new Date(a.published).getTime() >= cutoff)
    .filter((a) => !category || a.category === category)
    .filter((a) => !a.only || a.only.includes(editionId))
    .map((a) => localize(a, lang))
    // hide foreign stories that have no translation yet
    .filter((a) => a.edition === editionId || a.lang === lang || a.translated);
  const local = all.filter((a) => a.edition === editionId);
  const world = diversify(all.filter((a) => a.edition !== editionId));
  return { lang, local, world };
}

/** Every article that has a page in an edition, including archived ones. */
export function allForEdition(editionId: string) {
  const { local, world } = forEdition(editionId, null, true);
  return [...local, ...world];
}

/** Croatian first league: stories from the Croatian sport feeds that mention the league or its clubs. */
export const HNL_PATTERN = /\b(HNL|Hajduk\w*|Dinam\w*\s+Zagreb|Dinamo|Rijek\w*|Osijek|Osijeku|Lokomotiv\w*|Gorica|Istra 1961|Varaždin|Slaven Belupo|Šibenik)\b/i;