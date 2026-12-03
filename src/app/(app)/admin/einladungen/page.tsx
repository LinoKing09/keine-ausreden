import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { origin } from "@/lib/origin";
import { dt } from "@/lib/time";
import { createInviteAction, revokeInviteAction } from "@/app/actions/admin";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { CopyLink } from "@/components/CopyLink";
import { getSettings } from "@/lib/settings";

export default async function AdminInvitesPage() {
  await requireAdmin();
  const s = await getSettings();
  const base = await origin();
  const invites = await prisma.invite.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { createdBy: { select: { name: true } } },
  });
  const nowD = new Date();
  const valid = (i: (typeof invites)[number]) => !i.revoked && i.uses < i.maxUses && (!i.expiresAt || i.expiresAt > nowD);

  return (
    <div className="space-y-5">
      <section className="card space-y-3">
        <h2 className="h2">Neuer Einladungslink</h2>
        <ActionForm action={createInviteAction}>
          <div>
            <label className="label" htmlFor="note">Notiz (optional, z. B. für wen)</label>
            <input className="input" id="note" name="note" placeholder="z. B. Max" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="label" htmlFor="maxUses">Nutzungen</label>
              <select className="input px-2" id="maxUses" name="maxUses" defaultValue="1">
                {[1, 2, 5, 10, 20, 50].map((n) => <option key={n} value={n}>{n}×</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="days">Gültig</label>
              <select className="input px-2" id="days" name="days" defaultValue="7">
                <option value="1">1 Tag</option>
                <option value="7">7 Tage</option>
                <option value="30">30 Tage</option>
                <option value="0">unbegrenzt</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="role">Rolle</label>
              <select className="input px-2" id="role" name="role" defaultValue="MEMBER">
                <option value="MEMBER">Mitglied</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>
          </div>
          <SubmitButton pendingText="Erstelle …">Link erstellen</SubmitButton>
        </ActionForm>
      </section>

      <section className="space-y-2">
        <h2 className="h2">Links</h2>
        {invites.length === 0 && <p className="text-sm text-muted">Noch keine Einladungen erstellt.</p>}
        {invites.map((i) => {
          const ok = valid(i);
          return (
            <div key={i.id} className={`card space-y-2 ${ok ? "" : "opacity-55"}`}>
              <div className="flex flex-wrap items-center gap-x-2 text-sm">
                <span className="font-semibold">{i.note || "Einladung"}</span>
                {i.role === "ADMIN" && <span className="chip px-2 py-0 text-xs">Admin</span>}
                <span className="text-muted">
                  · {i.uses}/{i.maxUses} genutzt
                  {i.expiresAt && ` · ${i.expiresAt > nowD ? "bis" : "abgelaufen"} ${dt(i.expiresAt).toFormat("d.M. HH:mm")}`}
                  {i.revoked && " · widerrufen"}
                </span>
              </div>
              {ok && (
                <>
                  <CopyLink url={`${base}/einladung/${i.token}`} shareText={`Komm in unsere Gruppe bei „${s.appName}“! 🎉`} />
                  <form action={revokeInviteAction.bind(null, i.id)}>
                    <SubmitButton className="text-sm font-medium text-danger" confirm="Link widerrufen?">Widerrufen</SubmitButton>
                  </form>
                </>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
