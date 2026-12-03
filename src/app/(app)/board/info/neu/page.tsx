import { requireUser } from "@/lib/auth";
import { createPostAction } from "@/app/actions/board";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { PageHeader } from "@/components/ui";

export default async function NewPostPage() {
  const me = await requireUser();
  return (
    <div>
      <PageHeader title="Info posten" back="/board?tab=infos" />
      <div className="card">
        <ActionForm action={createPostAction}>
          <div>
            <label className="label" htmlFor="title">Titel</label>
            <input className="input" id="title" name="title" required maxLength={150} />
          </div>
          <div>
            <label className="label" htmlFor="body">Text</label>
            <textarea className="input min-h-40" id="body" name="body" placeholder="Was gibt's Neues?" />
          </div>
          {me.isAdmin && (
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="pinned" /> Oben anpinnen</label>
          )}
          <SubmitButton pendingText="Posten …">Posten</SubmitButton>
        </ActionForm>
      </div>
    </div>
  );
}
