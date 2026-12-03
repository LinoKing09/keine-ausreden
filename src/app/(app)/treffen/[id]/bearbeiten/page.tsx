import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { updateMeetingDetailsAction } from "@/app/actions/meetings";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { PageHeader } from "@/components/ui";

export default async function EditMeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireUser();
  const m = await prisma.meeting.findFirst({ where: { id, organizerId: me.id } });
  if (!m) notFound();
  return (
    <div>
      <PageHeader title="Treffen bearbeiten" back={`/treffen/${m.id}`} />
      <div className="card">
        <ActionForm action={updateMeetingDetailsAction.bind(null, m.id)}>
          <div>
            <label className="label" htmlFor="title">Titel</label>
            <input className="input" id="title" name="title" defaultValue={m.title} required maxLength={120} />
          </div>
          <div>
            <label className="label" htmlFor="location">Ort</label>
            <input className="input" id="location" name="location" defaultValue={m.location ?? ""} />
          </div>
          <div>
            <label className="label" htmlFor="description">Beschreibung</label>
            <textarea className="input min-h-28" id="description" name="description" defaultValue={m.description ?? ""} />
          </div>
          <SubmitButton pendingText="Speichern …">Speichern</SubmitButton>
        </ActionForm>
      </div>
    </div>
  );
}
