import { prisma } from "@/lib/db";
import { fmtRelative } from "@/lib/time";
import { addCommentAction, deleteCommentAction } from "@/app/actions/board";
import { ActionForm } from "./ActionForm";
import { SubmitButton } from "./SubmitButton";
import { Avatar } from "./ui";
import { Icon } from "./icons";

export async function Comments({
  type,
  id,
  meId,
  isAdmin,
}: {
  type: "meeting" | "poll" | "post";
  id: string;
  meId: string;
  isAdmin: boolean;
}) {
  const comments = await prisma.comment.findMany({
    where: { targetType: type, targetId: id },
    orderBy: { createdAt: "asc" },
    include: { author: { select: { name: true, color: true } } },
  });
  return (
    <section className="space-y-3">
      <h2 className="h2 flex items-center gap-2">
        <Icon name="comment" /> Kommentare {comments.length > 0 && <span className="text-muted">({comments.length})</span>}
      </h2>
      {comments.map((c) => (
        <div key={c.id} className="flex gap-2.5">
          <Avatar name={c.author.name} color={c.author.color} size="sm" />
          <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm bg-card px-3 py-2 ring-1 ring-line">
            <div className="flex items-baseline gap-2 text-xs text-muted">
              <span className="font-semibold text-fg">{c.author.name}</span>
              <span>{fmtRelative(c.createdAt)}</span>
              {(c.authorId === meId || isAdmin) && (
                <form action={deleteCommentAction.bind(null, c.id)} className="ml-auto">
                  <SubmitButton className="text-muted hover:text-danger" confirm="Kommentar löschen?">
                    <Icon name="trash" className="h-3.5 w-3.5" />
                  </SubmitButton>
                </form>
              )}
            </div>
            <div className="whitespace-pre-wrap break-words text-sm">{c.body}</div>
          </div>
        </div>
      ))}
      <ActionForm action={addCommentAction.bind(null, type, id)} className="flex items-end gap-2" resetOnSuccess>
        <textarea name="body" className="input min-h-11 flex-1 resize-none" rows={1} placeholder="Kommentar schreiben …" required />
        <SubmitButton className="btn btn-primary px-3" pendingText="…">Senden</SubmitButton>
      </ActionForm>
    </section>
  );
}
