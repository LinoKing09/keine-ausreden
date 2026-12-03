import Link from "next/link";
import { notFound } from "next/navigation";
import type { Rsvp } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { fmtDateLong, fmtTime, dt } from "@/lib/time";
import { respondAction, cancelMeetingAction, deleteMeetingAction, inviteMoreAction } from "@/app/actions/meetings";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { Comments } from "@/components/Comments";
import { RSVP_META } from "@/components/RsvpBadge";
import { Avatar, Notice, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";

export default async function MeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireUser();
  const s = await getSettings();
  const f = s.features;
  const m = await prisma.meeting.findFirst({
    where: { id, OR: [{ organizerId: me.id }, { invites: { some: { userId: me.id } } }] },
    include: {
      organizer: { select: { name: true, color: true } },
      invites: { include: { user: { select: { id: true, name: true, color: true } } }, orderBy: { respondedAt: "asc" } },
    },
  });
  if (!m) notFound();
  const isOrganizer = m.organizerId === me.id;
  const mine = m.invites.find((i) => i.userId === me.id);
  const past = m.end < new Date();
  const cancelled = m.status === "CANCELLED";
  const canSeeReason = (uid: string) => f.reasonsVisibleToAll || isOrganizer || uid === me.id;
  const groups: Rsvp[] = ["YES", "MAYBE", "NO", "PENDING"];
  const notInvited = isOrganizer
    ? await prisma.user.findMany({
        where: { blocked: false, id: { notIn: m.invites.map((i) => i.userId) } },
        select: { id: true, name: true, color: true },
      })
    : [];
  const options: Rsvp[] = f.rsvpMaybe ? ["YES", "MAYBE", "NO"] : ["YES", "NO"];
  const startDt = dt(m.start);
  const sameDay = startDt.hasSame(dt(m.end), "day");

  return (
    <div className="space-y-5">
      <PageHeader title={m.title} back="/treffen" />
      {cancelled && <Notice kind="error">Dieses Treffen wurde abgesagt.</Notice>}

      <div className="card space-y-2.5">
        <div className="flex items-start gap-3">
          <span className="flex w-12 shrink-0 flex-col items-center rounded-xl bg-soft py-1 text-primary">
            <span className="text-[11px] font-semibold uppercase">{startDt.toFormat("LLL")}</span>
            <span className="text-xl font-bold leading-6">{startDt.day}</span>
          </span>
          <div>
            <div className="font-semibold">{fmtDateLong(m.start)}</div>
            <div className="text-muted">
              {sameDay ? `${fmtTime(m.start)} – ${fmtTime(m.end)} Uhr` : `bis ${dt(m.end).toFormat("ccc d. LLL, HH:mm")} Uhr`}
            </div>
          </div>
        </div>
        {m.location && (
          <div className="flex items-center gap-2 text-sm">
            <Icon name="location" className="h-4 w-4 text-muted" />
            <a className="underline decoration-line underline-offset-2" href={`https://maps.google.com/?q=${encodeURIComponent(m.location)}`} target="_blank" rel="noreferrer">{m.location}</a>
          </div>
        )}
        <div className="flex items-center gap-2 text-sm text-muted">
          <Avatar name={m.organizer.name} color={m.organizer.color} size="sm" /> organisiert von {isOrganizer ? "dir" : m.organizer.name}
        </div>
        {m.description && <p className="whitespace-pre-wrap border-t border-line pt-2.5 text-sm">{m.description}</p>}
        <a href={`/api/treffen/${m.id}/ics`} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary">
          <Icon name="calendar" className="h-4 w-4" /> In meinen Kalender
        </a>
      </div>

      {mine && !past && !cancelled && (
        <section className="card space-y-3">
          <h2 className="h2">Bist du dabei?</h2>
          <ActionForm action={respondAction.bind(null, m.id)} className="space-y-3">
            <div className={`grid gap-2 ${options.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
              {options.map((o) => (
                <label key={o} className="cursor-pointer">
                  <input type="radio" name="response" value={o} defaultChecked={mine.response === o} className="peer sr-only" />
                  <span className="flex flex-col items-center rounded-xl border border-line py-2.5 text-sm font-medium peer-checked:border-primary peer-checked:bg-soft peer-checked:ring-2 peer-checked:ring-primary/30">
                    <span className="text-xl">{RSVP_META[o].emoji}</span>
                    {o === "YES" ? "Bin dabei" : o === "NO" ? "Kann nicht" : "Vielleicht"}
                  </span>
                </label>
              ))}
            </div>
            {f.rsvpReasons && (
              <input
                name="reason"
                className="input"
                defaultValue={mine.reason ?? ""}
                placeholder={f.reasonsVisibleToAll ? "Grund / Kommentar (optional, sehen alle Eingeladenen)" : "Grund (optional, sieht nur die Organisation)"}
                maxLength={300}
              />
            )}
            <SubmitButton pendingText="Speichern …">Antwort senden</SubmitButton>
          </ActionForm>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="h2">Antworten</h2>
        <div className="card divide-y divide-line p-0">
          {groups.map((g) => {
            const list = m.invites.filter((i) => i.response === g);
            if (!list.length) return null;
            return (
              <div key={g} className="space-y-2 px-4 py-3">
                <div className="text-sm font-semibold">
                  {RSVP_META[g].emoji} {RSVP_META[g].label} <span className="text-muted">({list.length})</span>
                </div>
                {list.map((i) => (
                  <div key={i.id} className="flex items-start gap-2">
                    <Avatar name={i.user.name} color={i.user.color} size="sm" />
                    <div className="min-w-0 text-sm">
                      <span className="font-medium">{i.user.id === me.id ? "Du" : i.user.name}</span>
                      {i.reason && canSeeReason(i.userId) && <span className="text-muted"> – „{i.reason}“</span>}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </section>

      {isOrganizer && !cancelled && (
        <section className="card space-y-3">
          <h2 className="h2">Organisieren</h2>
          {!past && (
            <div className="grid grid-cols-2 gap-2">
              <Link href={`/treffen/${m.id}/verschieben`} className="btn btn-secondary">Zeit ändern</Link>
              <Link href={`/treffen/${m.id}/bearbeiten`} className="btn btn-secondary">Bearbeiten</Link>
            </div>
          )}
          {!past && notInvited.length > 0 && (
            <details>
              <summary className="cursor-pointer text-sm font-medium text-primary">Weitere Personen einladen</summary>
              <ActionForm action={inviteMoreAction.bind(null, m.id)} className="mt-2 space-y-2">
                <div className="flex flex-wrap gap-2">
                  {notInvited.map((u) => (
                    <label key={u.id} className="chip cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-soft">
                      <input type="checkbox" name="userIds" value={u.id} className="sr-only" />
                      <Avatar name={u.name} color={u.color} size="sm" /> {u.name}
                    </label>
                  ))}
                </div>
                <SubmitButton className="btn btn-secondary" pendingText="…">Einladen</SubmitButton>
              </ActionForm>
            </details>
          )}
          {!past && (
            <form action={cancelMeetingAction.bind(null, m.id)}>
              <SubmitButton className="btn btn-ghost w-full text-danger" confirm="Treffen absagen? Alle Eingeladenen werden benachrichtigt.">
                Treffen absagen
              </SubmitButton>
            </form>
          )}
        </section>
      )}
      {(isOrganizer || me.isAdmin) && (cancelled || past) && (
        <form action={deleteMeetingAction.bind(null, m.id)}>
          <SubmitButton className="btn btn-ghost w-full text-danger" confirm="Treffen endgültig löschen?">Treffen löschen</SubmitButton>
        </form>
      )}

      {f.comments && <Comments type="meeting" id={m.id} meId={me.id} isAdmin={me.isAdmin} />}
    </div>
  );
}
