import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { loginAction } from "@/app/actions/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  if ((await prisma.user.count()) === 0) redirect("/setup");
  return (
    <>
      <h1 className="h2 mb-4">Anmelden</h1>
      <ActionForm action={loginAction}>
        <div>
          <label className="label" htmlFor="email">E-Mail</label>
          <input className="input" id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div>
          <label className="label" htmlFor="password">Passwort</label>
          <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <SubmitButton pendingText="Anmelden …">Anmelden</SubmitButton>
      </ActionForm>
      <p className="mt-4 text-center text-sm text-muted">
        Noch kein Zugang? Lass dir von einem Admin einen Einladungslink schicken. Passwort vergessen? Ein Admin kann dir
        einen Link zum Zurücksetzen erstellen.
      </p>
    </>
  );
}
