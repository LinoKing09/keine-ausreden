import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { fmtRelative } from "@/lib/time";
import { setRoleAction, toggleBlockAction, deleteUserAction, createResetLinkAction } from "@/app/actions/admin";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { Avatar } from "@/components/ui";

export default async function AdminMembersPage() {
  const me = await requireAdmin();
  const users = await prisma.user.findMany({
    orderBy: [{ blocked: "asc" }, { name: "asc" }],
    include: { _count: { select: { events: true, feeds: true, pushSubs: true } } },
  });
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{users.filter((u) => !u.blocked).length} aktive Mitglieder</p>
      {users.map((u) => (
        <details key={u.id} className={`card ${u.blocked ? "opacity-60" : ""}`}>
          <summary className="flex cursor-pointer list-none items-center gap-3">
            <Avatar name={u.name} color={u.color} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">
                {u.name} {u.id === me.id && <span className="text-muted">(du)</span>}
              </div>
              <div className="truncate text-xs text-muted">{u.email}</div>
            </div>
            {u.role === "ADMIN" && <span className="chip text-xs">Admin</span>}
            {u.blocked && <span className="chip text-xs text-danger">gesperrt</span>}
          </summary>
          <div className="mt-3 space-y-3 border-t border-line pt-3">
            <div className="text-xs text-muted">
              Dabei seit {fmtRelative(u.createdAt)} · {u._count.events} Termine · {u._count.feeds} Kalender ·{" "}
              {u._count.pushSubs ? "Push aktiv" : "kein Push"}
            </div>
            <div className="flex flex-wrap gap-2">
              <form action={setRoleAction.bind(null, u.id, u.role === "ADMIN" ? "MEMBER" : "ADMIN")}>
                <SubmitButton className="btn btn-secondary px-3 py-2" confirm={u.role === "ADMIN" ? `${u.name} die Admin-Rechte entziehen?` : `${u.name} zum Admin machen?`}>
                  {u.role === "ADMIN" ? "Admin entziehen" : "Zum Admin machen"}
                </SubmitButton>
              </form>
              {u.id !== me.id && (
                <>
                  <form action={toggleBlockAction.bind(null, u.id)}>
                    <SubmitButton className="btn btn-secondary px-3 py-2" confirm={u.blocked ? `${u.name} entsperren?` : `${u.name} sperren? Er/sie wird sofort abgemeldet.`}>
                      {u.blocked ? "Entsperren" : "Sperren"}
                    </SubmitButton>
                  </form>
                  <form action={deleteUserAction.bind(null, u.id)}>
                    <SubmitButton className="btn btn-ghost px-3 py-2 text-danger" confirm={`${u.name} endgültig löschen? Alle Termine, Umfragen und Treffen dieser Person werden gelöscht.`}>
                      Löschen
                    </SubmitButton>
                  </form>
                </>
              )}
            </div>
            <ActionForm action={createResetLinkAction.bind(null, u.id)} className="space-y-2">
              <SubmitButton className="btn btn-ghost px-0 py-1" pendingText="…">Passwort-Reset-Link erstellen (48 h gültig)</SubmitButton>
            </ActionForm>
          </div>
        </details>
      ))}
    </div>
  );
}
