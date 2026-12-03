import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { FEATURES, FEATURE_KEYS } from "@/lib/features";
import { saveFeaturesAction } from "@/app/actions/admin";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";

export default async function AdminFeaturesPage() {
  await requireAdmin();
  const s = await getSettings();
  return (
    <ActionForm action={saveFeaturesAction} className="space-y-3">
      <p className="text-sm text-muted">Schalte Funktionen für alle an oder aus. Ausgeschaltete Funktionen verschwinden aus der App – die Daten bleiben erhalten.</p>
      <div className="card divide-y divide-line p-0">
        {FEATURE_KEYS.map((k) => (
          <label key={k} className="flex cursor-pointer items-start gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="font-medium">{FEATURES[k].label}</div>
              <div className="text-xs text-muted">{FEATURES[k].description}</div>
            </div>
            <input type="checkbox" name={k} defaultChecked={s.features[k]} className="peer sr-only" />
            <span className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-st-off transition peer-checked:bg-primary after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
          </label>
        ))}
      </div>
      <div className="sticky bottom-24">
        <SubmitButton className="btn btn-primary w-full shadow-lg" pendingText="Speichern …">Speichern</SubmitButton>
      </div>
    </ActionForm>
  );
}
