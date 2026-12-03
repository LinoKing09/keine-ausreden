import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { fmtRelative } from "@/lib/time";
import { deletePostAction, togglePinAction } from "@/app/actions/board";
import { Comments } from "@/components/Comments";
import { SubmitButton } from "@/components/SubmitButton";
import { Avatar, PageHeader } from "@/components/ui";

function Linkify({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noreferrer" className="break-all text-primary underline">{p}</a>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireUser();
  const s = await getSettings();
  const p = await prisma.post.findUnique({ where: { id }, include: { author: { select: { name: true, color: true } } } });
  if (!p) notFound();
  const canEdit = p.authorId === me.id || me.isAdmin;
  return (
    <div className="space-y-5">
      <PageHeader title={p.title} back="/board?tab=infos" />
      <div className="card space-y-3">
        <div className="flex items-center gap-2 text-sm text-muted">
          <Avatar name={p.author.name} color={p.author.color} size="sm" />
          <span className="font-medium text-fg">{p.author.name}</span> · {fmtRelative(p.createdAt)}
          {p.pinned && <span>· 📌</span>}
        </div>
        {p.body && <p className="whitespace-pre-wrap break-words"><Linkify text={p.body} /></p>}
      </div>
      {canEdit && (
        <div className="flex gap-2">
          {me.isAdmin && (
            <form action={togglePinAction.bind(null, p.id)} className="flex-1">
              <SubmitButton className="btn btn-secondary w-full">{p.pinned ? "Lösen" : "Anpinnen"}</SubmitButton>
            </form>
          )}
          <form action={deletePostAction.bind(null, p.id)} className="flex-1">
            <SubmitButton className="btn btn-secondary w-full text-danger" confirm="Info löschen?">Löschen</SubmitButton>
          </form>
        </div>
      )}
      {s.features.comments && <Comments type="post" id={p.id} meId={me.id} isAdmin={me.isAdmin} />}
    </div>
  );
}
