export type Lang =
  | "en" | "es" | "pt" | "fr" | "de" | "it" | "nl" | "pl" | "ru" | "uk"
  | "tr" | "ar" | "hi" | "zh" | "ja" | "ko" | "id" | "hr" | "sr" | "sl";
import { MORE } from "./i18n-more";

export type Strings = {
  tagline: string;
  local: string;
  world: string;
  latest: string;
  readAt: string;
  translatedFrom: string;
  noStories: string;
  share: string;
  copyLink: string;
  copied: string;
  sourceNote: string;
  leaveTitle: string;
  leaveText: string;
  leaveGo: string;
  leaveStay: string;
  gone: string;
  home: string;
  edition: string;
  categories: Record<string, string>;
  footer: string;
  live: {
    nav: string; title: string; liveNow: string; upcoming: string; finished: string; none: string; today: string;
    lineups: string; formation: string; stats: string; events: string; commentary: string; bench: string;
    box: string; back: string; updating: string; error: string; source: string; sports: Record<string, string>;
  };
};


const BASE = {
  en: {
    tagline: "News from your country and the world, in your language",
    local: "In your country",
    world: "Around the world",
    latest: "Latest",
    readAt: "Read at",
    translatedFrom: "Machine-translated from",
    noStories: "No stories yet.",
    share: "Share",
    copyLink: "Copy link",
    copied: "Link copied",
    sourceNote: "This is the summary the publisher shares in its feed.",
    leaveTitle: "You are leaving trach.info",
    leaveText: "The full article is on {site}, a site we do not control. It may have ads, tracking or a paywall.",
    leaveGo: "Continue to {site}",
    leaveStay: "Stay on trach.info",
    gone: "This story is no longer available.",
    home: "Go to the front page",
    edition: "Edition",
    categories: { top: "Top", business: "Business", tech: "Technology", science: "Science", sport: "Sport", politics: "Politics", showbiz: "Showbiz" },
    footer:
      "Headlines and short summaries are linked to and credited to their original publishers. Translations are automatic and may contain errors. No ads, no tracking, non-commercial.",
    live: { nav: "Live", title: "Live scores", liveNow: "Live now", upcoming: "Upcoming", finished: "Finished", none: "No matches on this day.", today: "Today", lineups: "Lineups", formation: "Formation", stats: "Match stats", events: "Key events", commentary: "Commentary", bench: "Substitutes", box: "Box score", back: "All matches", updating: "Updates automatically", error: "Live data is temporarily unavailable.", source: "Data: ESPN. Commentary is in English.", sports: { soccer: "Football", basketball: "Basketball", hockey: "Ice hockey", football: "American football", baseball: "Baseball" } },
  },
  hr: {
    tagline: "Vijesti iz vaše zemlje i svijeta, na vašem jeziku",
    local: "U vašoj zemlji",
    world: "Iz svijeta",
    latest: "Najnovije",
    readAt: "Pročitaj na",
    translatedFrom: "Strojni prijevod s jezika:",
    noStories: "Još nema vijesti.",
    share: "Podijeli",
    copyLink: "Kopiraj poveznicu",
    copied: "Poveznica kopirana",
    sourceNote: "Ovo je sažetak koji izdavač objavljuje u svom RSS kanalu.",
    leaveTitle: "Napuštate trach.info",
    leaveText: "Cijeli članak nalazi se na stranici {site}, za koju ne odgovaramo. Može sadržavati oglase, praćenje ili naplatu.",
    leaveGo: "Nastavi na {site}",
    leaveStay: "Ostani na trach.info",
    gone: "Ova vijest više nije dostupna.",
    home: "Na naslovnicu",
    edition: "Izdanje",
    categories: { top: "Naslovnica", business: "Gospodarstvo", tech: "Tehnologija", science: "Znanost", sport: "Sport", politics: "Politika", showbiz: "Showbiz" },
    footer:
      "Naslovi i kratki sažeci povezani su s izvornim izdavačima i njima pripisani. Prijevodi su automatski i mogu sadržavati pogreške. Bez oglasa i praćenja, neprofitno.",
    live: { nav: "Uživo", title: "Rezultati uživo", liveNow: "Uživo", upcoming: "Najavljeno", finished: "Završeno", none: "Nema utakmica na ovaj dan.", today: "Danas", lineups: "Sastavi", formation: "Formacija", stats: "Statistika utakmice", events: "Ključni događaji", commentary: "Komentar", bench: "Zamjene", box: "Statistika igrača", back: "Sve utakmice", updating: "Automatsko osvježavanje", error: "Podaci uživo trenutno nisu dostupni.", source: "Podaci: ESPN. Komentar je na engleskom.", sports: { soccer: "Nogomet", basketball: "Košarka", hockey: "Hokej", football: "Američki nogomet", baseball: "Bejzbol" } },
  },
  fr: {
    tagline: "L'actualité de votre pays et du monde, dans votre langue",
    local: "Dans votre pays",
    world: "Dans le monde",
    latest: "Dernières nouvelles",
    readAt: "Lire sur",
    translatedFrom: "Traduit automatiquement depuis :",
    noStories: "Aucun article pour l'instant.",
    share: "Partager",
    copyLink: "Copier le lien",
    copied: "Lien copié",
    sourceNote: "Ceci est le résumé que l'éditeur publie dans son flux.",
    leaveTitle: "Vous quittez trach.info",
    leaveText: "L'article complet se trouve sur {site}, un site que nous ne contrôlons pas. Il peut contenir des publicités, du suivi ou un accès payant.",
    leaveGo: "Continuer vers {site}",
    leaveStay: "Rester sur trach.info",
    gone: "Cet article n'est plus disponible.",
    home: "Aller à la une",
    edition: "Édition",
    categories: { top: "À la une", business: "Économie", tech: "Technologie", science: "Science", sport: "Sport", politics: "Politique", showbiz: "People" },
    footer:
      "Les titres et courts résumés renvoient aux éditeurs d'origine et leur sont attribués. Les traductions sont automatiques et peuvent contenir des erreurs. Sans publicité ni suivi, à but non lucratif.",
    live: { nav: "En direct", title: "Scores en direct", liveNow: "En direct", upcoming: "À venir", finished: "Terminés", none: "Aucun match ce jour.", today: "Aujourd'hui", lineups: "Compositions", formation: "Formation", stats: "Statistiques du match", events: "Faits de match", commentary: "Commentaires", bench: "Remplaçants", box: "Statistiques des joueurs", back: "Tous les matchs", updating: "Mise à jour automatique", error: "Les données en direct sont momentanément indisponibles.", source: "Données : ESPN. Les commentaires sont en anglais.", sports: { soccer: "Football", basketball: "Basket-ball", hockey: "Hockey sur glace", football: "Football américain", baseball: "Baseball" } },
  },
  de: {
    tagline: "Nachrichten aus Ihrem Land und der Welt, in Ihrer Sprache",
    local: "In Ihrem Land",
    world: "Aus aller Welt",
    latest: "Neueste",
    readAt: "Lesen auf",
    translatedFrom: "Maschinell übersetzt aus:",
    noStories: "Noch keine Meldungen.",
    share: "Teilen",
    copyLink: "Link kopieren",
    copied: "Link kopiert",
    sourceNote: "Dies ist die Zusammenfassung, die der Verlag in seinem Feed veröffentlicht.",
    leaveTitle: "Sie verlassen trach.info",
    leaveText: "Der vollständige Artikel steht auf {site}, einer Seite, die wir nicht kontrollieren. Sie kann Werbung, Tracking oder eine Bezahlschranke enthalten.",
    leaveGo: "Weiter zu {site}",
    leaveStay: "Auf trach.info bleiben",
    gone: "Diese Meldung ist nicht mehr verfügbar.",
    home: "Zur Startseite",
    edition: "Ausgabe",
    categories: { top: "Top", business: "Wirtschaft", tech: "Technologie", science: "Wissenschaft", sport: "Sport", politics: "Politik", showbiz: "Unterhaltung" },
    footer:
      "Überschriften und Kurzfassungen verlinken auf die ursprünglichen Verlage und sind ihnen zugeordnet. Übersetzungen sind automatisch und können Fehler enthalten. Keine Werbung, kein Tracking, nicht kommerziell.",
    live: { nav: "Live", title: "Live-Ergebnisse", liveNow: "Läuft", upcoming: "Demnächst", finished: "Beendet", none: "Keine Spiele an diesem Tag.", today: "Heute", lineups: "Aufstellungen", formation: "Formation", stats: "Spielstatistik", events: "Wichtige Ereignisse", commentary: "Kommentar", bench: "Ersatzbank", box: "Spielerstatistik", back: "Alle Spiele", updating: "Aktualisiert automatisch", error: "Live-Daten sind vorübergehend nicht verfügbar.", source: "Daten: ESPN. Kommentare sind auf Englisch.", sports: { soccer: "Fußball", basketball: "Basketball", hockey: "Eishockey", football: "American Football", baseball: "Baseball" } },
  },
};

export const UI: Record<Lang, Strings> = { ...BASE, ...MORE };

/** Name of a language in the reader's language, e.g. langName("hr", "en") === "engleski". */
export function langName(uiLang: Lang, code: Lang): string {
  try {
    return new Intl.DisplayNames([uiLang], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}
