import config from "@/config/sources.json";
import type { Lang } from "./i18n";

/** Client-safe edition list (id -> name, language). Source of truth: config/sources.json. */
export const EDITIONS = config.editions as Record<string, { name: string; lang: Lang; gn?: string }>;

export function editionLang(id: string): Lang {
  return EDITIONS[id]?.lang ?? "en";
}

/** Text direction for a language. */
export function dirOf(lang: Lang): "rtl" | "ltr" {
  return lang === "ar" ? "rtl" : "ltr";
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
  in: ["Asia/Kolkata", "Asia/Calcutta"],
  es: ["Europe/Madrid", "Atlantic/Canary", "Africa/Ceuta"],
  mx: ["America/Mexico_City", "America/Cancun", "America/Merida", "America/Monterrey", "America/Matamoros", "America/Chihuahua",
    "America/Ciudad_Juarez", "America/Ojinaga", "America/Mazatlan", "America/Bahia_Banderas", "America/Hermosillo", "America/Tijuana"],
  ar: ["America/Buenos_Aires", "America/Cordoba", "America/Mendoza"],
  co: ["America/Bogota"],
  cl: ["America/Santiago", "America/Punta_Arenas", "Pacific/Easter"],
  pe: ["America/Lima"],
  ve: ["America/Caracas"],
  br: ["America/Sao_Paulo", "America/Bahia", "America/Fortaleza", "America/Recife", "America/Belem", "America/Manaus",
    "America/Cuiaba", "America/Campo_Grande", "America/Porto_Velho", "America/Boa_Vista", "America/Rio_Branco",
    "America/Araguaina", "America/Maceio", "America/Santarem", "America/Noronha", "America/Eirunepe"],
  pt: ["Europe/Lisbon", "Atlantic/Azores", "Atlantic/Madeira"],
  fr: ["Europe/Paris"],
  be: ["Europe/Brussels"],
  de: ["Europe/Berlin", "Europe/Busingen"],
  at: ["Europe/Vienna"],
  ch: ["Europe/Zurich"],
  it: ["Europe/Rome"],
  nl: ["Europe/Amsterdam"],
  pl: ["Europe/Warsaw"],
  ru: ["Europe/Moscow", "Europe/Kaliningrad", "Europe/Samara", "Europe/Volgograd", "Europe/Saratov", "Europe/Ulyanovsk",
    "Europe/Astrakhan", "Europe/Kirov", "Asia/Yekaterinburg", "Asia/Omsk", "Asia/Novosibirsk", "Asia/Barnaul", "Asia/Tomsk",
    "Asia/Novokuznetsk", "Asia/Krasnoyarsk", "Asia/Irkutsk", "Asia/Chita", "Asia/Yakutsk", "Asia/Khandyga", "Asia/Vladivostok",
    "Asia/Ust-Nera", "Asia/Magadan", "Asia/Sakhalin", "Asia/Srednekolymsk", "Asia/Kamchatka", "Asia/Anadyr"],
  ua: ["Europe/Kyiv", "Europe/Kiev", "Europe/Uzhgorod", "Europe/Zaporozhye"],
  tr: ["Europe/Istanbul", "Asia/Istanbul"],
  sa: ["Asia/Riyadh"],
  eg: ["Africa/Cairo"],
  ae: ["Asia/Dubai"],
  cn: ["Asia/Shanghai", "Asia/Urumqi", "Asia/Chongqing", "Asia/Harbin"],
  jp: ["Asia/Tokyo"],
  kr: ["Asia/Seoul"],
  id: ["Asia/Jakarta", "Asia/Pontianak", "Asia/Makassar", "Asia/Jayapura"],
  hr: ["Europe/Zagreb"],
  rs: ["Europe/Belgrade"],
  si: ["Europe/Ljubljana"],
};
for (const [ed, list] of Object.entries(zones)) for (const z of list) TZ[z] = ed;
const TZ_PREFIX: [string, string][] = [
  ["America/Indiana/", "us"], ["America/Kentucky/", "us"], ["America/North_Dakota/", "us"],
  ["America/Argentina/", "ar"], ["Australia/", "au"],
];

/** Language -> default edition, for visitors whose country has no edition of its own. */
const LANG_DEFAULT: Record<string, string> = {
  en: "us", es: "es", pt: "br", fr: "fr", de: "de", it: "it", nl: "nl", pl: "pl", ru: "ru", uk: "ua", tr: "tr",
  ar: "sa", hi: "in", zh: "cn", ja: "jp", ko: "kr", id: "id", ms: "id", hr: "hr", bs: "hr", sr: "rs", sh: "rs",
  sl: "si", ca: "es", gl: "es", be: "ru",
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
