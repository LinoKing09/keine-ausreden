# Keine Ausreden

Die App für Freundesgruppen, in denen alle immer sagen, dass sie keine Zeit haben.

Eine Web-App (PWA), die auf **Android und iPhone** wie eine normale App installiert werden kann – ohne App Store.

## Funktionen

- **Termine eintragen** oder **Kalender verbinden** (Google, iCloud, Outlook per ICS-Abo-Link)
- **Anonym:** Andere sehen nur *belegt/frei*, nie Terminnamen
- **Prioritäten** pro Termin: flexibel, semi-flexibel, fest, unkategorisiert (zählt wie fest)
- **Grundzeiten:** wann man grundsätzlich kann (z. B. werktags ab 17 Uhr)
- **„Wer kann wann?“** – Tagesansicht aller Mitglieder + beste gemeinsame Lücken
- **Treffen organisieren** mit automatischen Terminvorschlägen für die eingeladenen Personen,
  Zusage / Vielleicht / Absage mit (freiwilligem) Grund, Zeit ändern, absagen, „In meinen Kalender“
- **Board:** Infos/Pinnwand und Umfragen (Einfach-/Mehrfachauswahl, Ablaufdatum), Kommentare überall
- **Push-Benachrichtigungen** + Erinnerungen (3 h vor Treffen, 24 h vor Umfrage-Ende)
- **Admin-Panel** (mehrere Admins möglich):
  - Einladungslinks (Anzahl Nutzungen, Gültigkeit, Rolle), Mitglieder sperren/löschen/zu Admin machen, Passwort-Reset-Links
  - Alle Funktionen einzeln an/aus (`src/lib/features.ts` – neue Funktionen dort eintragen, dann erscheinen sie automatisch als Schalter)
  - Mindestzeit für Vorschläge (Standard 60 Min.), Raster, Tageszeitfenster, App-Name
  - Logo: 4 Vorlagen oder eigenes Bild hochladen (wird auch App-Icon)

## Technik

Next.js 15 (App Router, Server Actions) · TypeScript · Tailwind CSS 4 · Prisma · PostgreSQL · Web Push

## Online stellen (kostenlos: Supabase + Vercel)

1. **Datenbank:** Auf [supabase.com](https://supabase.com) ein Projekt anlegen (Region Frankfurt).
   Unter *Connect* zwei Verbindungs-URLs kopieren:
   - *Transaction pooler* (Port 6543) → `DATABASE_URL`, am Ende `?pgbouncer=true` anhängen
   - *Session pooler* (Port 5432) → `DIRECT_URL`
2. **Push-Schlüssel erzeugen:** lokal `npx web-push generate-vapid-keys` ausführen.
3. **Vercel:** Auf [vercel.com](https://vercel.com) mit GitHub anmelden → *Add New Project* → dieses Repo wählen.
   Unter *Environment Variables* eintragen:

   | Variable | Wert |
   |---|---|
   | `DATABASE_URL` | Transaction-Pooler-URL (`…:6543/postgres?pgbouncer=true`) |
   | `DIRECT_URL` | Session-Pooler-URL (`…:5432/postgres`) |
   | `SETUP_CODE` | beliebiger Code für die Ersteinrichtung |
   | `CRON_SECRET` | langer Zufallstext |
   | `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Public Key aus Schritt 2 |
   | `VAPID_PRIVATE_KEY` | Private Key aus Schritt 2 |
   | `VAPID_SUBJECT` | `mailto:deine@mail.de` |

   → *Deploy*. Die Datenbank-Tabellen werden beim Build automatisch angelegt.
4. Die App-URL öffnen → `/setup` → Einrichtungs-Code eingeben und den ersten Admin anlegen.
5. Im Admin-Panel unter *Einladungen* Links erstellen und an die Freunde schicken.
6. **Optional – regelmäßige Aktualisierung:** Vercel ruft `/api/cron` kostenlos 1× täglich auf.
   Für Erinnerungen und häufigere Kalender-Updates im GitHub-Repo unter
   *Settings → Secrets and variables → Actions* die Secrets `APP_URL` und `CRON_SECRET` anlegen –
   dann läuft `.github/workflows/cron.yml` alle 30 Minuten.
   (Kalender werden zusätzlich automatisch aktualisiert, sobald jemand die App öffnet.)

## Lokal entwickeln

```bash
cp .env.example .env          # Werte anpassen (lokale Postgres-DB)
npm install
npx prisma migrate deploy
npm run dev                   # http://localhost:3000
```
