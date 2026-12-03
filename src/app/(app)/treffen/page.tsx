import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { fmtRange } from "@/lib/time";
import { EmptyState, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";
import { RsvpBadge } from "@/components/RsvpBadge";

export default async function MeetingsPage() {
  const me = await requireUser();
  const s = await getSettings();
  if (!s.features.meetings) redirect("/");
  const nowD = new Date();
  const where = { OR: [{ organizerId: me.id }, { invites: { some: { userId: me.id } } }] };
  const include = {
    organizer: { select: { name: true } },
    invites: { select: { userId: true, response: true } },
  } as const;
  const [upcoming, past] = await Promise.all([
    prisma.meeting.findMany({ where: { ...where, end: { gte: nowD } }, orderBy: { start: "asc" }, include }),
    prisma.meeting.findMany({ where: { ...where, end: { lt: nowD } }, orderBy: { start: "desc" }, take: 10, include }),
  ]);

  const Item = ({ m }: { m: (typeof upcoming)[number] }) => {
    const mine = m.invites.find((i) => i.userId === me.id);
    const yes = m.invites.filter((i) => i.response === "YES").length;
    return (
      <Link href={`/treffen/${m.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-soft">
        <div className="min-w-0 flex-1">
          <div className={`truncate font-semibold ${m.status === "CANCELLED" ? "line-through opacity-60" : ""}`}>{m.title}</div>
          <div className="text-sm text-muted">{fmtRange(m.start, m.end)}</div>
          <div className="text-xs text-muted">
            von {m.organizerId === me.id ? "dir" : m.organizer.name} · {yes}/{m.invites.length} zugesagt
          </div>
        </div>
        {m.status === "CANCELLED" ? <span className="chip text-xs text-danger">abgesagt</span> : mine && <RsvpBadge r={mine.response} />}
      </Link>
    );
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Treffen"
        action={
          <Link href="/treffen/neu" className="btn btn-primary px-3">
            <Icon name="plus" /> Neu
          </Link>
        }
      />
      {upcoming.length === 0 ? (
        <EmptyState icon="calendar" title="Keine anstehenden Treffen">
          Keine Ausreden – organisier doch eins!
          <div className="mt-3"><Link href="/treffen/neu" className="btn btn-primary">Treffen organisieren</Link></div>
        </EmptyState>
      ) : (
        <div className="card divide-y divide-line overflow-hidden p-0">
          {upcoming.map((m) => <Item key={m.id} m={m} />)}
        </div>
      )}
      {past.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-semibold uppercase tracking-wide text-muted">Vergangene Treffen</summary>
          <div className="card mt-2 divide-y divide-line overflow-hidden p-0 opacity-80">
            {past.map((m) => <Item key={m.id} m={m} />)}
          </div>
        </details>
      )}
    </div>
  );
}
