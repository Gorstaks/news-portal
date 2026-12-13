import config from "@/config/sources.json";
import type { Lang } from "./i18n";

/** Client-safe edition list (id -> name, language). Source of truth: config/sources.json. */
export const EDITIONS = config.editions as Record<string, { name: string; lang: Lang; gn?: string }>;

export function editionLang(id: string): Lang {
  return EDITIONS[id]?.lang ?? "en";
}

/** Text direction for a language. */
export function dirOf(_lang: Lang): "rtl" | "ltr" {
  return "ltr";
}

/** Timezone -> country edition. Covers the main zones of every edition; other zones fall back to language. */
const TZ: Record<string, string> = {};
const zones: Record<string, string[]> = {
  us: ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Phoenix", "America/Anchorage",
    "Pacific/Honolulu", "America/Detroit", "America/Boise", "America/Juneau", "America/Adak", "America/Sitka", "America/Nome",
    "America/Menominee", "America/Metlakatla", "America/Yakutat", "America/Indianapolis", "America/Louisville"],
  ca: ["America/Toronto", "America/Vancouver", "America/Edmonton", "America/Winnipeg", "America/Halifax", "America/St_Johns",
    "America/Regina", "America/Moncton", "America/Whitehorse", "America/Yellowknife", "America/Iqaluit", "America/Glace_Bay",
    "America/Goose_Bay", "America/Swift_Current", "America/Dawson_Creek", "America/Fort_Nelson", "America/Creston",
    "America/Cambridge_Bay", "America/Rankin_Inlet", "America/Resolute", "America/Inuvik", "America/Dawson",
    "America/Atikokan", "America/Blanc-Sablon", "America/Montreal"],
  nz: ["Pacific/Auckland", "Pacific/Chatham"],
  gb: ["Europe/London", "Europe/Belfast"],
  ie: ["Europe/Dublin"],
  za: ["Africa/Johannesburg"],
  sg: ["Asia/Singapore"],
  ph: ["Asia/Manila"],
  hr: ["Europe/Zagreb"],
};
for (const [ed, list] of Object.entries(zones)) for (const z of list) TZ[z] = ed;
const TZ_PREFIX: [string, string][] = [
  ["America/Indiana/", "us"], ["America/Kentucky/", "us"], ["America/North_Dakota/", "us"],
  ["Australia/", "au"],
];

/** Language -> default edition, for visitors whose country has no edition of its own. */
const LANG_DEFAULT: Record<string, string> = { en: "us", hr: "hr", bs: "hr", sr: "hr", sh: "hr", sl: "hr" 
};

/**
 * Pick the edition for this visitor, like MSN does by location: a saved choice first, then the country of the
 * device's timezone, then the region in the browser language (es-MX -> mx), then a default for the language.
 */
export function detectEdition(): string {
  try {
    const saved = localStorage.getItem("edition");
    if (saved && EDITIONS[saved]) return saved;
  } catch {}
  let tz = "";
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {}
  const byTz = TZ[tz] ?? TZ_PREFIX.find(([p]) => tz.startsWith(p))?.[1];
  if (byTz && EDITIONS[byTz]) return byTz;
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language || "en"];
  for (const tag of langs) {
    const region = tag.split("-").find((p, i) => i > 0 && p.length === 2)?.toLowerCase();
    if (region && EDITIONS[region === "uk" ? "gb" : region]) return region === "uk" ? "gb" : region;
  }
  for (const tag of langs) {
    const ed = LANG_DEFAULT[tag.split("-")[0].toLowerCase()];
    if (ed) return ed;
  }
  return "us";
}
