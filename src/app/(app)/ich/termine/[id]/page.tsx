import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { dt } from "@/lib/time";
import { updateEventAction, deleteEventAction } from "@/app/actions/me";
import { EventForm } from "@/components/EventForm";
import { SubmitButton } from "@/components/SubmitButton";
import { PageHeader } from "@/components/ui";

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const s = await getSettings();
  const e = await prisma.event.findFirst({ where: { id, userId: user.id, source: "MANUAL" } });
  if (!e) notFound();
  const start = dt(e.start);
  const end = dt(e.end);
  const endDate = e.allDay ? end.minus({ days: 1 }) : end;
  return (
    <div className="space-y-4">
      <PageHeader title="Termin bearbeiten" back="/ich/termine" />
      <div className="card">
        <EventForm
          action={updateEventAction.bind(null, e.id)}
          defaults={{
            title: e.title,
            date: start.toISODate()!,
            endDate: endDate.toISODate()!,
            allDay: e.allDay,
            startTime: start.toFormat("HH:mm"),
            endTime: end.toFormat("HH:mm"),
            priority: e.priority,
            repeatWeeks: e.repeatWeeks,
            repeatUntil: e.repeatUntil ? dt(e.repeatUntil).minus({ days: 1 }).toISODate()! : undefined,
          }}
          showPriority={s.features.priorities}
          showRepeat={s.features.recurringEvents}
          submitLabel="Änderungen speichern"
        />
      </div>
      <form action={deleteEventAction.bind(null, e.id)}>
        <SubmitButton className="btn btn-secondary w-full text-danger" confirm="Termin wirklich löschen?">
          Termin löschen
        </SubmitButton>
      </form>
    </div>
  );
}
