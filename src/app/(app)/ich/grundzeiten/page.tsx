import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { parseWeeklyHours } from "@/lib/availability";
import { WEEKDAYS_LONG } from "@/lib/time";
import { saveAvailabilityAction, clearAvailabilityAction } from "@/app/actions/me";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";
import { Notice, PageHeader } from "@/components/ui";

export default async function HoursPage({ searchParams }: { searchParams: Promise<{ willkommen?: string }> }) {
  const user = await requireUser();
  const s = await getSettings();
  const { willkommen } = await searchParams;
  if (!s.features.availabilityHours) redirect(willkommen ? "/" : "/ich");
  const u = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { availability: true } });
  const hours = parseWeeklyHours(u.availability);
  const defaults = (d: number): [string, string] | null => {
    if (hours) return hours[String(d)]?.[0] ?? null;
    return d <= 5 ? ["17:00", "23:00"] : ["10:00", "23:00"];
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Grundzeiten" back={willkommen ? undefined : "/ich"} />
      {willkommen && (
        <Notice>
          <b>Willkommen, {user.name}!</b> Stell kurz ein, wann du normalerweise Zeit für Treffen hast. Danach kannst du
          deine Termine eintragen oder deinen Kalender verbinden.
        </Notice>
      )}
      <p className="text-sm text-muted">
        Außerhalb dieser Zeiten schlägt die App für dich keine Treffen vor. Die anderen sehen nur, dass du dann „nicht
        verfügbar“ bist.
        {!hours && " (Noch nicht gespeichert – unten ist ein Vorschlag eingetragen.)"}
      </p>
      <ActionForm action={saveAvailabilityAction} className="space-y-3">
        <div className="card divide-y divide-line p-0">
          {WEEKDAYS_LONG.map((name, i) => {
            const d = i + 1;
            const w = defaults(d);
            return (
              <div key={d} className="flex items-center gap-2 px-3 py-2.5">
                <label className="flex w-28 shrink-0 items-center gap-2 text-sm font-medium">
                  <input type="checkbox" name={`on_${d}`} defaultChecked={!!w} className="peer" />
                  {name}
                </label>
                <input className="input px-2 py-1.5" type="time" name={`from_${d}`} defaultValue={w?.[0] ?? "17:00"} aria-label={`${name} von`} />
                <span className="text-muted">–</span>
                <input className="input px-2 py-1.5" type="time" name={`to_${d}`} defaultValue={w?.[1] === "24:00" ? "00:00" : (w?.[1] ?? "23:00")} aria-label={`${name} bis`} />
              </div>
            );
          })}
        </div>
        <p className="text-xs text-muted">Tipp: „00:00“ als Ende bedeutet „bis Mitternacht“. Haken weg = an dem Tag nie.</p>
        <SubmitButton pendingText="Speichern …">Speichern</SubmitButton>
      </ActionForm>
      {hours && (
        <form action={clearAvailabilityAction}>
          <SubmitButton className="btn btn-ghost w-full" confirm="Grundzeiten zurücksetzen? Dann giltst du immer als verfügbar (außer bei Terminen).">
            Grundzeiten zurücksetzen
          </SubmitButton>
        </form>
      )}
      {willkommen && (
        <a href="/ich/termine" className="btn btn-secondary w-full">Weiter zu meinen Terminen →</a>
      )}
    </div>
  );
}
