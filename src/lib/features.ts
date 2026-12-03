/**
 * Zentrale Liste aller Funktionen ("Plugins").
 * Jede neue Funktion wird hier eingetragen – sie taucht dann automatisch
 * im Admin-Panel unter „Funktionen“ als Schalter auf.
 */
export const FEATURES = {
  priorities: {
    label: "Kategorisierung (Prioritäten)",
    description:
      "Termine als flexibel, semi-flexibel, fest oder unkategorisiert markieren. Aus = alle Termine zählen als fest.",
    default: true,
  },
  calendarSync: {
    label: "Kalender verbinden",
    description: "Google-, iCloud- oder Outlook-Kalender per Abo-Link (ICS) importieren.",
    default: true,
  },
  recurringEvents: {
    label: "Wiederkehrende Termine",
    description: "Eigene Termine wöchentlich oder alle X Wochen wiederholen.",
    default: true,
  },
  availabilityHours: {
    label: "Grundzeiten",
    description: "Jede:r legt fest, zu welchen Uhrzeiten er/sie grundsätzlich kann (z. B. werktags ab 17 Uhr).",
    default: true,
  },
  groupOverview: {
    label: "„Wer hat Zeit?“-Übersicht",
    description: "Tagesansicht mit den (anonymen) belegten Zeiten aller Mitglieder.",
    default: true,
  },
  meetings: {
    label: "Treffen organisieren",
    description: "Treffen mit Terminvorschlägen planen und Zu-/Absagen sammeln.",
    default: true,
  },
  rsvpMaybe: {
    label: "Antwort „Vielleicht“",
    description: "Neben Zusage und Absage auch „Vielleicht“ erlauben.",
    default: true,
  },
  rsvpReasons: {
    label: "Begründung bei Antworten",
    description: "Bei Zu-/Absagen kann (freiwillig) ein Grund angegeben werden.",
    default: true,
  },
  reasonsVisibleToAll: {
    label: "Begründungen für alle sichtbar",
    description: "Aus = nur die Person, die das Treffen organisiert, sieht die Begründungen.",
    default: true,
  },
  polls: {
    label: "Umfragen",
    description: "Abfragen mit Antwortoptionen und Ablaufdatum.",
    default: true,
  },
  posts: {
    label: "Infos / Pinnwand",
    description: "Infos und Ankündigungen für die ganze Gruppe posten.",
    default: true,
  },
  comments: {
    label: "Kommentare",
    description: "Kommentare unter Treffen, Umfragen und Infos.",
    default: true,
  },
  push: {
    label: "Push-Benachrichtigungen",
    description: "Benachrichtigungen aufs Handy (neue Einladungen, Umfragen, Infos, Antworten).",
    default: true,
  },
  reminders: {
    label: "Erinnerungen",
    description: "Push-Erinnerung 3 Stunden vor Treffen und 24 Stunden vor Ablauf einer Umfrage.",
    default: true,
  },
} as const satisfies Record<string, { label: string; description: string; default: boolean }>;

export type FeatureKey = keyof typeof FEATURES;
export type FeatureFlags = Record<FeatureKey, boolean>;

export const FEATURE_KEYS = Object.keys(FEATURES) as FeatureKey[];

export function resolveFeatures(stored: unknown): FeatureFlags {
  const obj = (stored && typeof stored === "object" ? stored : {}) as Record<string, unknown>;
  const out = {} as FeatureFlags;
  for (const key of FEATURE_KEYS) {
    out[key] = typeof obj[key] === "boolean" ? (obj[key] as boolean) : FEATURES[key].default;
  }
  return out;
}
