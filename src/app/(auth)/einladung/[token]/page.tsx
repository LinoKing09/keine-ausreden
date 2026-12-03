import Link from "next/link";
import { findValidInvite } from "@/lib/invites";
import { registerAction } from "@/app/actions/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await findValidInvite(token);
  if (!invite) {
    return (
      <div className="space-y-3 text-center">
        <h1 className="h2">Link ungültig</h1>
        <p className="text-sm text-muted">Diese Einladung ist abgelaufen oder wurde schon benutzt. Frag nach einem neuen Link.</p>
        <Link href="/login" className="btn btn-secondary">Zur Anmeldung</Link>
      </div>
    );
  }
  return (
    <>
      <h1 className="h2">Du bist eingeladen! 🎉</h1>
      <p className="mb-4 mt-1 text-sm text-muted">Leg dir deinen Zugang an – dauert 20 Sekunden.</p>
      <ActionForm action={registerAction.bind(null, token)}>
        <div>
          <label className="label" htmlFor="name">Name (so sehen dich die anderen)</label>
          <input className="input" id="name" name="name" autoComplete="given-name" required />
        </div>
        <div>
          <label className="label" htmlFor="email">E-Mail</label>
          <input className="input" id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div>
          <label className="label" htmlFor="password">Passwort (min. 8 Zeichen)</label>
          <input className="input" id="password" name="password" type="password" minLength={8} autoComplete="new-password" required />
        </div>
        <SubmitButton pendingText="Wird angelegt …">Zugang anlegen</SubmitButton>
      </ActionForm>
      <p className="mt-4 text-center text-sm text-muted">
        Schon einen Zugang? <Link href="/login" className="text-primary">Anmelden</Link>
      </p>
    </>
  );
}
