import { PageHeader } from "@/components/ui";

export default function HelpPage() {
  return (
    <div className="space-y-4">
      <PageHeader title="App installieren" back="/ich" />
      <div className="card space-y-2">
        <h2 className="h2">📱 iPhone (Safari)</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>Diese Seite in <b>Safari</b> öffnen.</li>
          <li>Unten auf <b>Teilen</b> (Quadrat mit Pfeil) tippen.</li>
          <li><b>Zum Home-Bildschirm</b> wählen → <b>Hinzufügen</b>.</li>
          <li>Ab jetzt die App über das Icon starten – dann klappen auch Push-Benachrichtigungen.</li>
        </ol>
      </div>
      <div className="card space-y-2">
        <h2 className="h2">🤖 Android (Chrome)</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>Diese Seite in <b>Chrome</b> öffnen.</li>
          <li>Oben rechts auf <b>⋮</b> tippen.</li>
          <li><b>App installieren</b> bzw. <b>Zum Startbildschirm hinzufügen</b> wählen.</li>
        </ol>
      </div>
      <div className="card space-y-2">
        <h2 className="h2">🔒 Datenschutz</h2>
        <p className="text-sm text-muted">
          Die anderen sehen von deinen Terminen nur, <i>wann</i> du belegt bist und (falls aktiviert) wie flexibel – niemals
          den Titel. Importierte Kalender-Titel werden nur gespeichert, damit du selbst deine Termine erkennst und
          einordnen kannst.
        </p>
      </div>
    </div>
  );
}
