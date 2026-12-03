import { requireUser } from "@/lib/auth";
import { now } from "@/lib/time";
import { PollForm } from "@/components/PollForm";
import { PageHeader } from "@/components/ui";

export default async function NewPollPage() {
  await requireUser();
  return (
    <div>
      <PageHeader title="Neue Umfrage" back="/board?tab=umfragen" />
      <div className="card">
        <PollForm today={now().toISODate()!} />
      </div>
    </div>
  );
}
