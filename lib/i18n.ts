export type Lang = "en" | "hr";

export type Strings = {
  tagline: string;
  local: string;
  world: string;
  latest: string;
  readAt: string;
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
    tagline: "News from your country and the world",
    local: "In your country",
    world: "Around the world",
    latest: "Latest",
    readAt: "Read at",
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
      "Headlines and short summaries are linked to and credited to their original publishers. No ads, no tracking, non-commercial.",
    live: { nav: "Live", title: "Live scores", liveNow: "Live now", upcoming: "Upcoming", finished: "Finished", none: "No matches on this day.", today: "Today", lineups: "Lineups", formation: "Formation", stats: "Match stats", events: "Key events", commentary: "Commentary", bench: "Substitutes", box: "Box score", back: "All matches", updating: "Updates automatically", error: "Live data is temporarily unavailable.", source: "Data: ESPN. Commentary is in English.", sports: { soccer: "Football", basketball: "Basketball", hockey: "Ice hockey", football: "American football", baseball: "Baseball" } },
  },
  hr: {
    tagline: "Vijesti iz vaše zemlje i svijeta, na vašem jeziku",
    local: "U vašoj zemlji",
    world: "Iz svijeta",
    latest: "Najnovije",
    readAt: "Pročitaj na",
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
      "Naslovi i kratki sažeci povezani su s izvornim izdavačima i njima pripisani. Bez oglasa i praćenja, neprofitno.",
    live: { nav: "Uživo", title: "Rezultati uživo", liveNow: "Uživo", upcoming: "Najavljeno", finished: "Završeno", none: "Nema utakmica na ovaj dan.", today: "Danas", lineups: "Sastavi", formation: "Formacija", stats: "Statistika utakmice", events: "Ključni događaji", commentary: "Komentar", bench: "Zamjene", box: "Statistika igrača", back: "Sve utakmice", updating: "Automatsko osvježavanje", error: "Podaci uživo trenutno nisu dostupni.", source: "Podaci: ESPN. Komentar je na engleskom.", sports: { soccer: "Nogomet", basketball: "Košarka", hockey: "Hokej", football: "Američki nogomet", baseball: "Bejzbol" } },
  },
};

export const UI: Record<Lang, Strings> = BASE;

