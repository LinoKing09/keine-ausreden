import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { now } from "@/lib/time";
import { createEventAction } from "@/app/actions/me";
import { EventForm } from "@/components/EventForm";
import { PageHeader } from "@/components/ui";

export default async function NewEventPage() {
  await requireUser();
  const s = await getSettings();
  return (
    <div>
      <PageHeader title="Termin eintragen" back="/ich/termine" />
      <div className="card">
        <EventForm
          action={createEventAction}
          defaults={{ date: now().toISODate()! }}
          showPriority={s.features.priorities}
          showRepeat={s.features.recurringEvents}
          submitLabel="Termin speichern"
        />
      </div>
    </div>
  );
}
