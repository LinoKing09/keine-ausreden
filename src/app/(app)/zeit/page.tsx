import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { buildGrid, daySegments, findSuggestions } from "@/lib/availability";
import { refreshStaleFeeds } from "@/lib/ics";
import { dt, hmToMin, now } from "@/lib/time";
import { Timeline, Legend } from "@/components/Timeline";
import { SuggestionRow } from "@/components/SuggestionCard";
import { PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";

export default async function WhoHasTimePage({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  const me = await requireUser();
  const s = await getSettings();
  if (!s.features.groupOverview) redirect("/");
  const { tag } = await searchParams;
  const today = now().startOf("day");
  let day = tag ? dt(tag).startOf("day") : today;
  if (!day.isValid) day = today;

  const users = await prisma.user.findMany({
    where: { blocked: false },
    select: { id: true, name: true, color: true, availability: true },
    orderBy: { name: "asc" },
  });
  users.sort((a, b) => (a.id === me.id ? -1 : b.id === me.id ? 1 : 0));
  if (s.features.calendarSync) await refreshStaleFeeds(users.map((u) => u.id));

  const grid = await buildGrid(users, day.toISODate()!, 1, s, 15);
  const rows = users.map((u) => ({
    id: u.id,
    name: u.name,
    color: u.color,
    isMe: u.id === me.id,
    segments: daySegments(grid, u.id, 0, 15),
  }));
  const gaps = findSuggestions(grid, users.map((u) => u.id), s.minSlotMinutes, s.minSlotMinutes, { limit: 5 });

  const fromMin = Math.min(hmToMin(s.dayStart), 8 * 60);
  const toMin = Math.max(hmToMin(s.dayEnd), 20 * 60);
  const isToday = day.hasSame(today, "day");
  const nowT = now();
  const strip = Array.from({ length: 14 }, (_, i) => today.plus({ days: i }));

  return (
    <div className="space-y-4">
      <PageHeader title="Wer kann wann?" subtitle={day.toFormat("cccc, d. LLLL")} />
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
        {strip.map((d) => {
          const active = d.hasSame(day, "day");
          return (
            <Link
              key={d.toISODate()}
              href={`/zeit?tag=${d.toISODate()}`}
              className={`flex w-12 shrink-0 flex-col items-center rounded-xl border py-1.5 text-xs ${
                active ? "border-primary bg-primary text-primary-fg" : "border-line bg-card"
              }`}
            >
              <span className="opacity-80">{d.toFormat("ccc")}</span>
              <span className="text-base font-bold">{d.day}</span>
            </Link>
          );
        })}
      </div>
      <Timeline rows={rows} fromMin={fromMin} toMin={toMin} nowMin={isToday ? nowT.hour * 60 + nowT.minute : undefined} />
      <Legend priorities={s.features.priorities} />

      <section className="space-y-2">
        <h2 className="h2">Beste Lücken an diesem Tag</h2>
        {gaps.length === 0 ? (
          <p className="text-sm text-muted">Keine gemeinsame Lücke von mindestens {s.minSlotMinutes} Minuten gefunden.</p>
        ) : (
          <div className="card divide-y divide-line p-0">
            {gaps.map((g) => (
              <div key={g.start} className="px-4 py-3">
                <SuggestionRow s={g} people={users} />
              </div>
            ))}
          </div>
        )}
      </section>
      {s.features.meetings && (
        <Link href={`/treffen/neu?von=${day.toISODate()}`} className="btn btn-primary w-full">
          <Icon name="plus" /> Treffen organisieren
        </Link>
      )}
    </div>
  );
}
