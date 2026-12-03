import Link from "next/link";
import { requireUser, USER_COLORS } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { NOTIFY_CATEGORIES, pushConfigured, resolvePrefs } from "@/lib/push";
import { logoutAction } from "@/app/actions/auth";
import { saveProfileAction, changePasswordAction, saveNotifyPrefsAction } from "@/app/actions/me";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { PushToggle } from "@/components/PushToggle";
import { Avatar, ListLink, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";

export default async function MePage() {
  const user = await requireUser();
  const s = await getSettings();
  const f = s.features;
  const u = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { notifyPrefs: true, availability: true, _count: { select: { events: true, feeds: true } } },
  });
  const prefs = resolvePrefs(u.notifyPrefs);

  return (
    <div className="space-y-5">
      <PageHeader title="Ich" />
      <div className="card flex items-center gap-3">
        <Avatar name={user.name} color={user.color} size="lg" />
        <div className="min-w-0">
          <div className="truncate text-lg font-semibold">{user.name}</div>
          <div className="truncate text-sm text-muted">{user.email}</div>
        </div>
        {user.isAdmin && <span className="chip ml-auto shrink-0 text-xs">Admin</span>}
      </div>

      <div className="card divide-y divide-line overflow-hidden p-0">
        <ListLink href="/ich/termine" right={<span className="text-sm text-muted">{u._count.events}</span>}>
          <div className="flex items-center gap-3"><Icon name="calendar" className="h-5 w-5 text-primary" /> Meine Termine</div>
        </ListLink>
        {f.calendarSync && (
          <ListLink href="/ich/kalender" right={<span className="text-sm text-muted">{u._count.feeds} verbunden</span>}>
            <div className="flex items-center gap-3"><Icon name="link" className="h-5 w-5 text-primary" /> Kalender verbinden</div>
          </ListLink>
        )}
        {f.availabilityHours && (
          <ListLink href="/ich/grundzeiten" right={<span className="text-sm text-muted">{u.availability ? "eingestellt" : "nicht gesetzt"}</span>}>
            <div className="flex items-center gap-3"><Icon name="clock" className="h-5 w-5 text-primary" /> Grundzeiten</div>
          </ListLink>
        )}
        {user.isAdmin && (
          <ListLink href="/admin">
            <div className="flex items-center gap-3"><Icon name="shield" className="h-5 w-5 text-primary" /> Admin-Panel</div>
          </ListLink>
        )}
      </div>

      {f.push && (
        <section className="card space-y-3">
          <h2 className="h2 flex items-center gap-2"><Icon name="bell" /> Benachrichtigungen</h2>
          {pushConfigured() ? (
            <PushToggle vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!} />
          ) : (
            <p className="text-sm text-muted">Push ist auf dem Server noch nicht eingerichtet (VAPID-Schlüssel fehlen).</p>
          )}
          <ActionForm action={saveNotifyPrefsAction} className="space-y-2">
            <div className="text-sm font-medium text-muted">Benachrichtige mich bei:</div>
            {NOTIFY_CATEGORIES.filter((c) => (c.key === "polls" ? f.polls : c.key === "posts" ? f.posts : c.key === "comments" ? f.comments : c.key === "reminders" ? f.reminders : f.meetings)).map((c) => (
              <label key={c.key} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={c.key} defaultChecked={prefs[c.key]} /> {c.label}
              </label>
            ))}
            <SubmitButton className="btn btn-secondary" pendingText="…">Speichern</SubmitButton>
          </ActionForm>
        </section>
      )}

      <section className="card">
        <h2 className="h2 mb-3">Profil</h2>
        <ActionForm action={saveProfileAction}>
          <div>
            <label className="label" htmlFor="name">Name</label>
            <input className="input" id="name" name="name" defaultValue={user.name} required />
          </div>
          <fieldset>
            <legend className="label">Farbe</legend>
            <div className="flex flex-wrap gap-2">
              {USER_COLORS.map((c) => (
                <label key={c} className="cursor-pointer">
                  <input type="radio" name="color" value={c} defaultChecked={user.color === c} className="peer sr-only" />
                  <span className="block h-8 w-8 rounded-full ring-offset-2 ring-offset-card peer-checked:ring-2 peer-checked:ring-fg" style={{ background: c }} />
                </label>
              ))}
            </div>
          </fieldset>
          <SubmitButton className="btn btn-secondary" pendingText="…">Speichern</SubmitButton>
        </ActionForm>
      </section>

      <section className="card">
        <h2 className="h2 mb-3">Passwort ändern</h2>
        <ActionForm action={changePasswordAction} resetOnSuccess>
          <input className="input" name="current" type="password" placeholder="Aktuelles Passwort" autoComplete="current-password" required />
          <input className="input" name="next" type="password" placeholder="Neues Passwort (min. 8 Zeichen)" minLength={8} autoComplete="new-password" required />
          <SubmitButton className="btn btn-secondary" pendingText="…">Ändern</SubmitButton>
        </ActionForm>
      </section>

      <form action={logoutAction}>
        <button className="btn btn-secondary w-full text-danger">
          <Icon name="logout" /> Abmelden
        </button>
      </form>
      <p className="text-center text-xs text-muted">
        <Link href="/hilfe" className="underline">So installierst du die App auf dem Handy</Link>
      </p>
    </div>
  );
}
