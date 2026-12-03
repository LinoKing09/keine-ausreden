import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { now, fmtRange } from "@/lib/time";
import { MeetingWizard } from "@/components/MeetingWizard";
import { Notice, PageHeader } from "@/components/ui";

export default async function ReschedulePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireUser();
  await getSettings();
  const m = await prisma.meeting.findFirst({ where: { id, organizerId: me.id }, include: { invites: true } });
  if (!m) notFound();
  const people = await prisma.user.findMany({
    where: { id: { in: m.invites.map((i) => i.userId) } },
    select: { id: true, name: true, color: true },
    orderBy: { name: "asc" },
  });
  return (
    <div className="space-y-4">
      <PageHeader title="Zeit ändern" subtitle={m.title} back={`/treffen/${m.id}`} />
      <Notice>
        Aktuell: <b>{fmtRange(m.start, m.end)}</b>. Wenn du die Zeit änderst, werden alle Antworten zurückgesetzt und alle
        Eingeladenen benachrichtigt.
      </Notice>
      <MeetingWizard
        people={people}
        meId={me.id}
        fromDate={now().toISODate()!}
        mode="reschedule"
        meetingId={m.id}
        preselected={m.invites.map((i) => i.userId).filter((u) => u !== me.id)}
        defaultDuration={Math.round((m.end.getTime() - m.start.getTime()) / 60000)}
      />
    </div>
  );
}
