import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { LOGO_PRESETS } from "@/lib/logos";
import { saveSettingsAction, uploadLogoAction, setLogoPresetAction } from "@/app/actions/admin";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";

export default async function AdminSettingsPage() {
  await requireAdmin();
  const s = await getSettings();
  return (
    <div className="space-y-5">
      <section className="card space-y-3">
        <h2 className="h2">Allgemein</h2>
        <ActionForm action={saveSettingsAction}>
          <div>
            <label className="label" htmlFor="appName">Name der App</label>
            <input className="input" id="appName" name="appName" defaultValue={s.appName} maxLength={40} />
          </div>
          <div>
            <label className="label" htmlFor="minSlotMinutes">Mindestzeit für Vorschläge (Minuten)</label>
            <input className="input" id="minSlotMinutes" name="minSlotMinutes" type="number" min={15} max={720} step={15} defaultValue={s.minSlotMinutes} />
            <p className="mt-1 text-xs text-muted">Freie Lücken, die kürzer sind, werden nicht als Treffen vorgeschlagen.</p>
          </div>
          <div>
            <label className="label" htmlFor="gridMinutes">Raster der Vorschläge</label>
            <select className="input" id="gridMinutes" name="gridMinutes" defaultValue={s.gridMinutes}>
              <option value={15}>15 Minuten</option>
              <option value={30}>30 Minuten</option>
              <option value={60}>1 Stunde</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="dayStart">Vorschläge frühestens ab</label>
              <input className="input" id="dayStart" name="dayStart" type="time" defaultValue={s.dayStart} />
            </div>
            <div>
              <label className="label" htmlFor="dayEnd">spätestens bis</label>
              <input className="input" id="dayEnd" name="dayEnd" type="time" defaultValue={s.dayEnd === "24:00" ? "00:00" : s.dayEnd} />
            </div>
          </div>
          <p className="text-xs text-muted">„00:00“ als Ende = bis Mitternacht.</p>
          <SubmitButton pendingText="Speichern …">Speichern</SubmitButton>
        </ActionForm>
      </section>

      <section className="card space-y-4">
        <h2 className="h2">Logo & App-Icon</h2>
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/icon/192?v=${s.logoVersion}`} alt="Aktuelles Logo" className="h-16 w-16 rounded-[22%] shadow" />
          <div className="text-sm text-muted">{s.hasCustomLogo ? "Eigenes Logo" : `Vorlage: ${LOGO_PRESETS[s.logoPreset]?.label ?? s.logoPreset}`}</div>
        </div>
        <div>
          <div className="label">Vorlage wählen</div>
          <div className="grid grid-cols-4 gap-2">
            {Object.entries(LOGO_PRESETS).map(([key, p]) => (
              <form key={key} action={setLogoPresetAction.bind(null, key)}>
                <button
                  className={`block w-full overflow-hidden rounded-[22%] ring-offset-2 ring-offset-card ${!s.hasCustomLogo && s.logoPreset === key ? "ring-2 ring-primary" : ""}`}
                  title={p.label}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/icon/128?preset=${key}`} alt={p.label} className="aspect-square w-full" />
                </button>
              </form>
            ))}
          </div>
        </div>
        <ActionForm action={uploadLogoAction}>
          <div>
            <label className="label" htmlFor="logo">Oder eigenes Bild hochladen</label>
            <input
              className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-soft file:px-3 file:py-2 file:font-medium file:text-primary"
              id="logo"
              name="logo"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              required
            />
            <p className="mt-1 text-xs text-muted">Am besten quadratisch, mind. 512×512 px. Wird automatisch zugeschnitten.</p>
          </div>
          <SubmitButton className="btn btn-secondary" pendingText="Lade hoch …">Hochladen</SubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}
