export type Lang = "en" | "hr" | "fr" | "de";

type Strings = {
  tagline: string;
  local: string;
  world: string;
  latest: string;
  readAt: string;
  translatedFrom: string;
  noStories: string;
  edition: string;
  categories: Record<string, string>;
  footer: string;
  langNames: Record<Lang, string>;
};

const langNames = (l: Record<Lang, string>) => l;

export const UI: Record<Lang, Strings> = {
  en: {
    tagline: "News from your country and the world, in your language",
    local: "In your country",
    world: "Around the world",
    latest: "Latest",
    readAt: "Read at",
    translatedFrom: "Machine-translated from",
    noStories: "No stories yet.",
    edition: "Edition",
    categories: { top: "Top", business: "Business", tech: "Technology", science: "Science", sport: "Sport" },
    footer:
      "Headlines and short summaries are linked to and credited to their original publishers. Translations are automatic and may contain errors. No ads, no tracking, non-commercial.",
    langNames: langNames({ en: "English", hr: "Croatian", fr: "French", de: "German" }),
  },
  hr: {
    tagline: "Vijesti iz vaše zemlje i svijeta, na vašem jeziku",
    local: "U vašoj zemlji",
    world: "Iz svijeta",
    latest: "Najnovije",
    readAt: "Pročitaj na",
    translatedFrom: "Strojni prijevod s jezika:",
    noStories: "Još nema vijesti.",
    edition: "Izdanje",
    categories: { top: "Naslovnica", business: "Gospodarstvo", tech: "Tehnologija", science: "Znanost", sport: "Sport" },
    footer:
      "Naslovi i kratki sažeci povezani su s izvornim izdavačima i njima pripisani. Prijevodi su automatski i mogu sadržavati pogreške. Bez oglasa i praćenja, neprofitno.",
    langNames: langNames({ en: "engleskog", hr: "hrvatskog", fr: "francuskog", de: "njemačkog" }),
  },
  fr: {
    tagline: "L'actualité de votre pays et du monde, dans votre langue",
    local: "Dans votre pays",
    world: "Dans le monde",
    latest: "Dernières nouvelles",
    readAt: "Lire sur",
    translatedFrom: "Traduit automatiquement depuis :",
    noStories: "Aucun article pour l'instant.",
    edition: "Édition",
    categories: { top: "À la une", business: "Économie", tech: "Technologie", science: "Science", sport: "Sport" },
    footer:
      "Les titres et courts résumés renvoient aux éditeurs d'origine et leur sont attribués. Les traductions sont automatiques et peuvent contenir des erreurs. Sans publicité ni suivi, à but non lucratif.",
    langNames: langNames({ en: "l'anglais", hr: "le croate", fr: "le français", de: "l'allemand" }),
  },
  de: {
    tagline: "Nachrichten aus Ihrem Land und der Welt, in Ihrer Sprache",
    local: "In Ihrem Land",
    world: "Aus aller Welt",
    latest: "Neueste",
    readAt: "Lesen auf",
    translatedFrom: "Maschinell übersetzt aus:",
    noStories: "Noch keine Meldungen.",
    edition: "Ausgabe",
    categories: { top: "Top", business: "Wirtschaft", tech: "Technologie", science: "Wissenschaft", sport: "Sport" },
    footer:
      "Überschriften und Kurzfassungen verlinken auf die ursprünglichen Verlage und sind ihnen zugeordnet. Übersetzungen sind automatisch und können Fehler enthalten. Keine Werbung, kein Tracking, nicht kommerziell.",
    langNames: langNames({ en: "Englisch", hr: "Kroatisch", fr: "Französisch", de: "Deutsch" }),
  },
};
