import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { setupAction } from "@/app/actions/auth";
import { ActionForm } from "@/components/ActionForm";
import { SubmitButton } from "@/components/SubmitButton";

export default async function SetupPage() {
  if ((await prisma.user.count()) > 0) redirect("/login");
  const needsCode = !!process.env.SETUP_CODE;
  return (
    <>
      <h1 className="h2">Willkommen! 👋</h1>
      <p className="mb-4 mt-1 text-sm text-muted">Lege den ersten Admin-Zugang an. Danach kannst du Freunde einladen.</p>
      <ActionForm action={setupAction}>
        {needsCode && (
          <div>
            <label className="label" htmlFor="code">Einrichtungs-Code (SETUP_CODE)</label>
            <input className="input" id="code" name="code" required />
          </div>
        )}
        <div>
          <label className="label" htmlFor="name">Dein Name</label>
          <input className="input" id="name" name="name" autoComplete="name" required />
        </div>
        <div>
          <label className="label" htmlFor="email">E-Mail</label>
          <input className="input" id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div>
          <label className="label" htmlFor="password">Passwort (min. 8 Zeichen)</label>
          <input className="input" id="password" name="password" type="password" minLength={8} autoComplete="new-password" required />
        </div>
        <SubmitButton pendingText="Wird angelegt …">Admin-Zugang anlegen</SubmitButton>
      </ActionForm>
    </>
  );
}
