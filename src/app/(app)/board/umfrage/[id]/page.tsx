import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { dt, fmtRelative } from "@/lib/time";
import { voteAction, closePollAction, deletePollAction } from "@/app/actions/board";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { Comments } from "@/components/Comments";
import { Avatar, Notice, PageHeader } from "@/components/ui";

export default async function PollPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireUser();
  const s = await getSettings();
  const poll = await prisma.poll.findUnique({
    where: { id },
    include: {
      author: { select: { name: true, color: true } },
      options: {
        orderBy: { order: "asc" },
        include: { votes: { include: { user: { select: { id: true, name: true, color: true } } } } },
      },
    },
  });
  if (!poll) notFound();
  const closed = !!poll.expiresAt && poll.expiresAt <= new Date();
  const voters = new Set(poll.options.flatMap((o) => o.votes.map((v) => v.userId)));
  const myVotes = new Set(poll.options.filter((o) => o.votes.some((v) => v.userId === me.id)).map((o) => o.id));
  const max = Math.max(1, ...poll.options.map((o) => o.votes.length));
  const canManage = poll.authorId === me.id || me.isAdmin;
  const memberCount = await prisma.user.count({ where: { blocked: false } });

  return (
    <div className="space-y-5">
      <PageHeader title={poll.question} back="/board?tab=umfragen" />
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <Avatar name={poll.author.name} color={poll.author.color} size="sm" />
        <span className="font-medium text-fg">{poll.author.name}</span> · {fmtRelative(poll.createdAt)}
      </div>
      {poll.description && <p className="whitespace-pre-wrap">{poll.description}</p>}
      {poll.expiresAt && (
        <Notice kind={closed ? "error" : "info"}>
          {closed
            ? `Beendet am ${dt(poll.expiresAt).toFormat("d.M.yyyy 'um' HH:mm")} Uhr.`
            : `Läuft bis ${dt(poll.expiresAt).toFormat("cccc, d.M. 'um' HH:mm")} Uhr (${fmtRelative(poll.expiresAt)}).`}
        </Notice>
      )}

      <ActionForm action={voteAction.bind(null, poll.id)} className="space-y-3">
        <div className="space-y-2">
          {poll.options.map((o) => {
            const pct = Math.round((o.votes.length / max) * 100);
            const leading = o.votes.length === max && o.votes.length > 0;
            return (
              <label key={o.id} className={`card relative block overflow-hidden p-0 ${closed ? "" : "cursor-pointer"} has-[:checked]:border-primary`}>
                <div className={`absolute inset-y-0 left-0 ${leading ? "bg-primary/20" : "bg-soft"}`} style={{ width: `${pct}%` }} />
                <div className="relative flex items-center gap-3 px-4 py-3">
                  {!closed && (
                    <input
                      type={poll.multiple ? "checkbox" : "radio"}
                      name="option"
                      value={o.id}
                      defaultChecked={myVotes.has(o.id)}
                      className="h-4 w-4 accent-[var(--primary)]"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{o.label}</div>
                    {o.votes.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {o.votes.map((v) => <Avatar key={v.id} name={v.user.name} color={v.user.color} size="sm" />)}
                      </div>
                    )}
                  </div>
                  <div className="text-sm font-semibold tabular-nums">{o.votes.length}</div>
                </div>
              </label>
            );
          })}
        </div>
        <div className="text-sm text-muted">
          {voters.size} von {memberCount} haben abgestimmt{poll.multiple ? " · Mehrfachauswahl" : ""}
        </div>
        {!closed && <SubmitButton pendingText="Speichern …">{myVotes.size ? "Stimme ändern" : "Abstimmen"}</SubmitButton>}
      </ActionForm>

      {canManage && (
        <div className="flex gap-2">
          {!closed && (
            <form action={closePollAction.bind(null, poll.id)} className="flex-1">
              <SubmitButton className="btn btn-secondary w-full" confirm="Umfrage jetzt beenden?">Jetzt beenden</SubmitButton>
            </form>
          )}
          <form action={deletePollAction.bind(null, poll.id)} className="flex-1">
            <SubmitButton className="btn btn-secondary w-full text-danger" confirm="Umfrage löschen?">Löschen</SubmitButton>
          </form>
        </div>
      )}
      {s.features.comments && <Comments type="poll" id={poll.id} meId={me.id} isAdmin={me.isAdmin} />}
    </div>
  );
}
