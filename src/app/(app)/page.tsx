import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { fmtRange, fmtRelative, now } from "@/lib/time";
import { RsvpBadge } from "@/components/RsvpBadge";
import { Icon } from "@/components/icons";

export default async function HomePage() {
  const me = await requireUser();
  const s = await getSettings();
  const f = s.features;
  const nowD = new Date();
  const hour = now().hour;
  const greet = hour < 11 ? "Guten Morgen" : hour < 18 ? "Hi" : "Guten Abend";

  const [invites, polls, posts, setup] = await Promise.all([
    f.meetings
      ? prisma.meetingInvite.findMany({
          where: { userId: me.id, meeting: { status: "PLANNED", end: { gt: nowD } } },
          include: { meeting: { include: { organizer: { select: { name: true } }, invites: { select: { response: true } } } } },
          orderBy: { meeting: { start: "asc" } },
          take: 8,
        })
      : Promise.resolve([]),
    f.polls
      ? prisma.poll.findMany({
          where: { OR: [{ expiresAt: null }, { expiresAt: { gt: nowD } }], options: { none: { votes: { some: { userId: me.id } } } } },
          orderBy: { createdAt: "desc" },
          take: 5,
        })
      : Promise.resolve([]),
    f.posts
      ? prisma.post.findMany({ orderBy: [{ pinned: "desc" }, { createdAt: "desc" }], take: 3, include: { author: { select: { name: true } } } })
      : Promise.resolve([]),
    prisma.user.findUniqueOrThrow({
      where: { id: me.id },
      select: { availability: true, _count: { select: { events: true, feeds: true } } },
    }),
  ]);
  const pending = invites.filter((i) => i.response === "PENDING");
  const upcoming = invites.filter((i) => i.response !== "PENDING" && i.response !== "NO").slice(0, 4);
  const needsSetup = setup._count.events === 0 && setup._count.feeds === 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">{greet}, {me.name.split(" ")[0]}! 👋</h1>
        <p className="text-muted">Keine Ausreden – wann sehen wir uns?</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {f.meetings && (
          <Link href="/treffen/neu" className="card flex flex-col gap-2 bg-primary text-primary-fg">
            <Icon name="plus" className="h-6 w-6" />
            <span className="font-semibold leading-tight">Treffen organisieren</span>
          </Link>
        )}
        {f.groupOverview && (
          <Link href="/zeit" className="card flex flex-col gap-2">
            <Icon name="clock" className="h-6 w-6 text-primary" />
            <span className="font-semibold leading-tight">Wer kann heute?</span>
          </Link>
        )}
        {f.polls && (
          <Link href="/board/umfrage/neu" className="card flex flex-col gap-2">
            <Icon name="poll" className="h-6 w-6 text-primary" />
            <span className="font-semibold leading-tight">Umfrage starten</span>
          </Link>
        )}
        <Link href="/ich/termine/neu" className="card flex flex-col gap-2">
          <Icon name="calendar" className="h-6 w-6 text-primary" />
          <span className="font-semibold leading-tight">Termin eintragen</span>
        </Link>
      </div>

      {needsSetup && (
        <div className="card space-y-2 border-primary/40 bg-soft">
          <div className="font-semibold">Fast fertig! ✨</div>
          <p className="text-sm text-muted">
            Damit die anderen sehen, wann du Zeit hast: trag deine Termine ein{f.calendarSync ? " oder verbinde deinen Kalender" : ""}.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/ich/termine/neu" className="btn btn-primary">Termin eintragen</Link>
            {f.calendarSync && <Link href="/ich/kalender" className="btn btn-secondary">Kalender verbinden</Link>}
          </div>
        </div>
      )}

      {pending.length > 0 && (
        <section className="space-y-2">
          <h2 className="h2">Warten auf deine Antwort</h2>
          <div className="card divide-y divide-line overflow-hidden p-0">
            {pending.map((i) => (
              <Link key={i.id} href={`/treffen/${i.meetingId}`} className="flex items-center gap-3 px-4 py-3 hover:bg-soft">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{i.meeting.title}</div>
                  <div className="text-sm text-muted">{fmtRange(i.meeting.start, i.meeting.end)}</div>
                  <div className="text-xs text-muted">von {i.meeting.organizer.name}</div>
                </div>
                <RsvpBadge r="PENDING" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {upcoming.length > 0 && (
        <section className="space-y-2">
          <h2 className="h2">Deine nächsten Treffen</h2>
          <div className="card divide-y divide-line overflow-hidden p-0">
            {upcoming.map((i) => (
              <Link key={i.id} href={`/treffen/${i.meetingId}`} className="flex items-center gap-3 px-4 py-3 hover:bg-soft">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{i.meeting.title}</div>
                  <div className="text-sm text-muted">{fmtRange(i.meeting.start, i.meeting.end)}</div>
                  <div className="text-xs text-muted">
                    {i.meeting.invites.filter((x) => x.response === "YES").length} von {i.meeting.invites.length} dabei
                  </div>
                </div>
                <RsvpBadge r={i.response} />
              </Link>
            ))}
          </div>
        </section>
      )}

      {polls.length > 0 && (
        <section className="space-y-2">
          <h2 className="h2">Offene Umfragen</h2>
          <div className="card divide-y divide-line overflow-hidden p-0">
            {polls.map((p) => (
              <Link key={p.id} href={`/board/umfrage/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-soft">
                <Icon name="poll" className="h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{p.question}</div>
                  {p.expiresAt && <div className="text-xs text-muted">endet {fmtRelative(p.expiresAt)}</div>}
                </div>
                <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-fg">Abstimmen</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {posts.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-baseline justify-between">
            <h2 className="h2">Neueste Infos</h2>
            <Link href="/board?tab=infos" className="text-sm font-medium text-primary">Alle</Link>
          </div>
          {posts.map((p) => (
            <Link key={p.id} href={`/board/info/${p.id}`} className="card block space-y-1 hover:border-primary/40">
              <div className="text-xs text-muted">{p.pinned && "📌 "}{p.author.name} · {fmtRelative(p.createdAt)}</div>
              <div className="font-semibold">{p.title}</div>
              {p.body && <p className="line-clamp-2 text-sm text-muted">{p.body}</p>}
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
