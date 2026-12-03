import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { now } from "@/lib/time";
import { MeetingWizard } from "@/components/MeetingWizard";
import { PageHeader } from "@/components/ui";

export default async function NewMeetingPage({ searchParams }: { searchParams: Promise<{ von?: string }> }) {
  const me = await requireUser();
  const s = await getSettings();
  if (!s.features.meetings) redirect("/");
  const { von } = await searchParams;
  const people = await prisma.user.findMany({
    where: { blocked: false },
    select: { id: true, name: true, color: true },
    orderBy: { name: "asc" },
  });
  const today = now().toISODate()!;
  return (
    <div>
      <PageHeader title="Treffen organisieren" back="/treffen" />
      <MeetingWizard
        people={people}
        meId={me.id}
        fromDate={von && von >= today ? von : today}
        mode="create"
        defaultDuration={Math.max(120, s.minSlotMinutes)}
      />
    </div>
  );
}
