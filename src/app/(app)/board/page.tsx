import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { fmtRelative, dt } from "@/lib/time";
import { EmptyState, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";

export default async function BoardPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const me = await requireUser();
  const s = await getSettings();
  const f = s.features;
  if (!f.polls && !f.posts) redirect("/");
  const { tab: rawTab } = await searchParams;
  const tab = !f.posts ? "umfragen" : !f.polls ? "infos" : rawTab === "umfragen" ? "umfragen" : "infos";

  const [posts, polls, commentCounts] = await Promise.all([
    tab === "infos"
      ? prisma.post.findMany({ orderBy: [{ pinned: "desc" }, { createdAt: "desc" }], take: 50, include: { author: { select: { name: true, color: true } } } })
      : Promise.resolve([]),
    tab === "umfragen"
      ? prisma.poll.findMany({
          orderBy: { createdAt: "desc" },
          take: 50,
          include: { author: { select: { name: true } }, options: { include: { votes: { select: { userId: true } } } } },
        })
      : Promise.resolve([]),
    prisma.comment.groupBy({ by: ["targetId"], where: { targetType: tab === "infos" ? "post" : "poll" }, _count: true }),
  ]);
  const cc = new Map(commentCounts.map((c) => [c.targetId, c._count]));
  const nowD = new Date();
  const openPolls = polls.filter((p) => !p.expiresAt || p.expiresAt > nowD);
  const closedPolls = polls.filter((p) => p.expiresAt && p.expiresAt <= nowD);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Board"
        action={
          <Link href={tab === "infos" ? "/board/info/neu" : "/board/umfrage/neu"} className="btn btn-primary px-3">
            <Icon name="plus" /> {tab === "infos" ? "Info" : "Umfrage"}
          </Link>
        }
      />
      {f.posts && f.polls && (
        <div className="grid grid-cols-2 rounded-xl bg-soft p-1 text-sm font-semibold">
          <Link href="/board?tab=infos" className={`rounded-lg py-2 text-center ${tab === "infos" ? "bg-card shadow-sm" : "text-muted"}`}>Infos</Link>
          <Link href="/board?tab=umfragen" className={`rounded-lg py-2 text-center ${tab === "umfragen" ? "bg-card shadow-sm" : "text-muted"}`}>Umfragen</Link>
        </div>
      )}

      {tab === "infos" &&
        (posts.length === 0 ? (
          <EmptyState icon="info" title="Noch keine Infos">Teile Neuigkeiten, Links oder Ankündigungen mit allen.</EmptyState>
        ) : (
          <div className="space-y-3">
            {posts.map((p) => (
              <Link key={p.id} href={`/board/info/${p.id}`} className="card block space-y-1.5 hover:border-primary/40">
                <div className="flex items-center gap-2 text-xs text-muted">
                  {p.pinned && <span className="chip px-2 py-0 text-[11px]">📌 angepinnt</span>}
                  <span className="font-medium text-fg">{p.author.name}</span> · {fmtRelative(p.createdAt)}
                </div>
                <div className="font-semibold">{p.title}</div>
                {p.body && <p className="line-clamp-3 whitespace-pre-wrap text-sm text-muted">{p.body}</p>}
                {f.comments && !!cc.get(p.id) && (
                  <div className="flex items-center gap-1 text-xs text-muted"><Icon name="comment" className="h-3.5 w-3.5" /> {cc.get(p.id)}</div>
                )}
              </Link>
            ))}
          </div>
        ))}

      {tab === "umfragen" &&
        (polls.length === 0 ? (
          <EmptyState icon="poll" title="Noch keine Umfragen">Frag die Gruppe: Wohin? Was essen? Welches Spiel?</EmptyState>
        ) : (
          <div className="space-y-3">
            {[...openPolls, ...closedPolls].map((p) => {
              const voters = new Set(p.options.flatMap((o) => o.votes.map((v) => v.userId)));
              const voted = voters.has(me.id);
              const closed = !!p.expiresAt && p.expiresAt <= nowD;
              return (
                <Link key={p.id} href={`/board/umfrage/${p.id}`} className={`card block space-y-1.5 hover:border-primary/40 ${closed ? "opacity-70" : ""}`}>
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <span className="font-medium text-fg">{p.author.name}</span> · {fmtRelative(p.createdAt)}
                    <span className="ml-auto">
                      {closed ? (
                        <span className="chip px-2 py-0 text-[11px]">beendet</span>
                      ) : voted ? (
                        <span className="chip px-2 py-0 text-[11px]">✓ abgestimmt</span>
                      ) : (
                        <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-fg">Abstimmen</span>
                      )}
                    </span>
                  </div>
                  <div className="font-semibold">{p.question}</div>
                  <div className="text-xs text-muted">
                    {voters.size} Stimme{voters.size === 1 ? "" : "n"}
                    {p.expiresAt && !closed && ` · endet ${fmtRelative(p.expiresAt)} (${dt(p.expiresAt).toFormat("d.M. HH:mm")})`}
                    {f.comments && !!cc.get(p.id) && ` · ${cc.get(p.id)} Kommentar${cc.get(p.id) === 1 ? "" : "e"}`}
                  </div>
                </Link>
              );
            })}
          </div>
        ))}
    </div>
  );
}
