import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { dt, fmtTime, now } from "@/lib/time";
import { refreshStaleFeeds } from "@/lib/ics";
import { PrioritySelect } from "@/components/PrioritySelect";
import { EmptyState, PageHeader, PRIORITY_META } from "@/components/ui";
import { Icon } from "@/components/icons";

export default async function MyEventsPage() {
  const user = await requireUser();
  const s = await getSettings();
  const f = s.features;
  if (f.calendarSync) await refreshStaleFeeds([user.id]);

  const from = now().startOf("day").toJSDate();
  const to = now().plus({ days: 60 }).toJSDate();
  const [recurring, events] = await Promise.all([
    f.recurringEvents
      ? prisma.event.findMany({
          where: { userId: user.id, repeatWeeks: { not: null }, OR: [{ repeatUntil: null }, { repeatUntil: { gte: from } }] },
          orderBy: { start: "asc" },
        })
      : Promise.resolve([]),
    prisma.event.findMany({
      where: {
        userId: user.id,
        ...(f.recurringEvents ? { repeatWeeks: null } : {}),
        ...(f.calendarSync ? {} : { source: "MANUAL" }),
        end: { gt: from },
        start: { lt: to },
      },
      orderBy: { start: "asc" },
      take: 300,
      include: { feed: { select: { name: true } } },
    }),
  ]);

  // Importierte Serien nur einmal (nächster Termin) anzeigen
  const seriesCount = new Map<string, number>();
  for (const e of events) {
    if (e.source === "ICS" && e.externalKey) {
      const uid = `${e.feedId}|${e.externalKey.split("|")[0]}`;
      seriesCount.set(uid, (seriesCount.get(uid) ?? 0) + 1);
    }
  }
  const shownSeries = new Set<string>();
  const visible = events.filter((e) => {
    if (e.source !== "ICS" || !e.externalKey) return true;
    const uid = `${e.feedId}|${e.externalKey.split("|")[0]}`;
    if ((seriesCount.get(uid) ?? 0) < 2) return true;
    if (shownSeries.has(uid)) return false;
    shownSeries.add(uid);
    return true;
  });
  const seriesOf = (e: (typeof events)[number]) =>
    e.source === "ICS" && e.externalKey ? (seriesCount.get(`${e.feedId}|${e.externalKey.split("|")[0]}`) ?? 1) : 1;

  const byDay = new Map<string, typeof events>();
  for (const e of visible) {
    const key = dt(e.start).toISODate()!;
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key)!.push(e);
  }
  const uncategorized = visible.filter((e) => e.priority === "NONE").length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Meine Termine"
        back="/ich"
        action={
          <Link href="/ich/termine/neu" className="btn btn-primary px-3" aria-label="Termin hinzufügen">
            <Icon name="plus" /> Neu
          </Link>
        }
      />
      <p className="text-sm text-muted">
        🔒 Titel siehst nur du. Die anderen sehen nur, <i>dass</i> du belegt bist
        {f.priorities ? " – und wie flexibel." : "."}
      </p>
      {f.priorities && uncategorized > 0 && (
        <div className="rounded-xl border border-st-semi/40 bg-st-semi/10 px-3 py-2 text-sm">
          {uncategorized} Termin{uncategorized === 1 ? " ist" : "e sind"} noch unkategorisiert und zählen deshalb als
          <b> fest</b>. Tipp unten auf die passende Priorität.
        </div>
      )}

      {recurring.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Wiederkehrend</h2>
          <div className="card divide-y divide-line p-0">
            {recurring.map((e) => (
              <div key={e.id} className="space-y-2 px-4 py-3">
                <Link href={`/ich/termine/${e.id}`} className="block">
                  <div className="font-medium">{e.title}</div>
                  <div className="text-sm text-muted">
                    {e.repeatWeeks === 1 ? "Jeden" : `Alle ${e.repeatWeeks} Wochen`} {dt(e.start).toFormat("cccc")}
                    {e.allDay ? " · ganztägig" : ` · ${fmtTime(e.start)}–${fmtTime(e.end)}`}
                    {e.repeatUntil && ` · bis ${dt(e.repeatUntil).minus({ days: 1 }).toFormat("d.M.yyyy")}`}
                  </div>
                </Link>
                {f.priorities && <PrioritySelect id={e.id} value={e.priority} />}
              </div>
            ))}
          </div>
        </section>
      )}

      {events.length === 0 && recurring.length === 0 ? (
        <EmptyState icon="calendar" title="Noch keine Termine">
          Trag Termine ein{f.calendarSync ? " oder verbinde deinen Kalender" : ""}, damit die anderen sehen, wann du Zeit hast.
          <div className="mt-3 flex justify-center gap-2">
            <Link href="/ich/termine/neu" className="btn btn-primary">Termin eintragen</Link>
            {f.calendarSync && <Link href="/ich/kalender" className="btn btn-secondary">Kalender verbinden</Link>}
          </div>
        </EmptyState>
      ) : (
        [...byDay.entries()].map(([day, list]) => (
          <section key={day} className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{dt(day).toFormat("cccc, d. LLLL")}</h2>
            <div className="card divide-y divide-line p-0">
              {list.map((e) => {
                const content = (
                  <div className="flex items-baseline gap-3">
                    <div className="w-24 shrink-0 text-sm tabular-nums text-muted">
                      {e.allDay ? "ganztägig" : `${fmtTime(e.start)}–${fmtTime(e.end)}`}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{e.title}</div>
                      {e.feed && (
                        <div className="truncate text-xs text-muted">
                          📅 {e.feed.name}
                          {seriesOf(e) > 1 && ` · Serie (+${seriesOf(e) - 1})`}
                        </div>
                      )}
                    </div>
                    {!f.priorities ? null : (
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${PRIORITY_META[e.priority].cls}`} />
                    )}
                  </div>
                );
                return (
                  <div key={e.id} className="space-y-2 px-4 py-3">
                    {e.source === "MANUAL" ? <Link href={`/ich/termine/${e.id}`} className="block">{content}</Link> : content}
                    {f.priorities && <PrioritySelect id={e.id} value={e.priority} series={seriesOf(e) > 1} defaultSeries={seriesOf(e) > 1} />}
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
