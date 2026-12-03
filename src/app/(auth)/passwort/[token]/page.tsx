import { resetPasswordAction } from "@/app/actions/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <>
      <h1 className="h2 mb-4">Neues Passwort festlegen</h1>
      <ActionForm action={resetPasswordAction.bind(null, token)}>
        <div>
          <label className="label" htmlFor="password">Neues Passwort (min. 8 Zeichen)</label>
          <input className="input" id="password" name="password" type="password" minLength={8} autoComplete="new-password" required />
        </div>
        <SubmitButton pendingText="Speichern …">Passwort speichern</SubmitButton>
      </ActionForm>
    </>
  );
}
