import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { fmtRelative } from "@/lib/time";
import { addFeedAction, deleteFeedAction, syncFeedAction, toggleFeedAllDayAction } from "@/app/actions/me";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";

export default async function CalendarPage() {
  const user = await requireUser();
  const s = await getSettings();
  if (!s.features.calendarSync) redirect("/ich");
  const feeds = await prisma.calendarFeed.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { events: true } } },
  });

  return (
    <div className="space-y-5">
      <PageHeader title="Kalender verbinden" back="/ich" />
      <p className="text-sm text-muted">
        Verbinde deinen Kalender über einen geheimen Abo-Link (ICS). Die App aktualisiert ihn automatisch etwa alle 30
        Minuten. 🔒 Die Terminnamen siehst nur du – die anderen sehen nur „belegt“.
      </p>

      {feeds.map((f) => (
        <div key={f.id} className="card space-y-3">
          <div className="flex items-start gap-3">
            <span className="rounded-xl bg-soft p-2 text-primary"><Icon name="calendar" /></span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{f.name}</div>
              <div className="text-sm text-muted">
                {f._count.events} Termine · {f.lastSyncedAt ? `aktualisiert ${fmtRelative(f.lastSyncedAt)}` : "noch nie aktualisiert"}
              </div>
              {f.lastError && <div className="mt-1 text-sm text-danger">⚠ {f.lastError}</div>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <form action={syncFeedAction.bind(null, f.id)}>
              <SubmitButton className="btn btn-secondary px-3 py-2" pendingText="Lädt …"><Icon name="refresh" className="h-4 w-4" /> Jetzt aktualisieren</SubmitButton>
            </form>
            <form action={toggleFeedAllDayAction.bind(null, f.id)}>
              <SubmitButton className="btn btn-secondary px-3 py-2" pendingText="…">
                {f.ignoreAllDay ? "Ganztägige: ignoriert" : "Ganztägige: zählen"}
              </SubmitButton>
            </form>
            <form action={deleteFeedAction.bind(null, f.id)}>
              <SubmitButton className="btn btn-ghost px-3 py-2 text-danger" confirm="Kalender trennen? Die importierten Termine werden gelöscht.">
                Trennen
              </SubmitButton>
            </form>
          </div>
        </div>
      ))}

      <section className="card space-y-3">
        <h2 className="h2">Kalender hinzufügen</h2>
        <ActionForm action={addFeedAction} resetOnSuccess>
          <div>
            <label className="label" htmlFor="name">Name</label>
            <input className="input" id="name" name="name" placeholder="z. B. Google privat" />
          </div>
          <div>
            <label className="label" htmlFor="url">Abo-Link (ICS / webcal)</label>
            <input className="input" id="url" name="url" placeholder="https://… oder webcal://…" required inputMode="url" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="ignoreAllDay" /> Ganztägige Termine ignorieren (z. B. Geburtstage, Feiertage)
          </label>
          <SubmitButton pendingText="Verbinde …">Verbinden</SubmitButton>
        </ActionForm>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Wo finde ich den Link?</h2>
        <details className="card">
          <summary className="cursor-pointer font-medium">Google Kalender</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>Am Computer <b>calendar.google.com</b> öffnen (geht nicht in der Handy-App).</li>
            <li>Links beim Kalender auf ⋮ → <b>Einstellungen und Freigabe</b>.</li>
            <li>Ganz unten <b>„Privatadresse im iCal-Format“</b> kopieren und hier einfügen.</li>
          </ol>
        </details>
        <details className="card">
          <summary className="cursor-pointer font-medium">iPhone / iCloud</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>Kalender-App öffnen → unten <b>Kalender</b> → beim Kalender auf das ⓘ tippen.</li>
            <li><b>Öffentlicher Kalender</b> einschalten → <b>Link teilen</b> → kopieren.</li>
            <li>Den Link (beginnt mit webcal://) hier einfügen.</li>
          </ol>
          <p className="mt-2 text-xs text-muted">Hinweis: Wer den Link kennt, kann den Kalender lesen. Gib ihn nur hier ein.</p>
        </details>
        <details className="card">
          <summary className="cursor-pointer font-medium">Outlook / Microsoft 365</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>outlook.com → Einstellungen ⚙ → <b>Kalender</b> → <b>Freigegebene Kalender</b>.</li>
            <li>Unter „Kalender veröffentlichen“ den Kalender und <b>„Kann alle Details anzeigen“</b> wählen → Veröffentlichen.</li>
            <li>Den <b>ICS-Link</b> kopieren und hier einfügen.</li>
          </ol>
        </details>
      </section>
    </div>
  );
}
