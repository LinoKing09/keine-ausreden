"use server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import {
  createSession,
  destroySession,
  hashPassword,
  nextUserColor,
  verifyPassword,
} from "@/lib/auth";
import type { FormState } from "@/components/ActionForm";
import { findValidInvite } from "@/lib/invites";

function str(fd: FormData, key: string): string {
  return String(fd.get(key) ?? "").trim();
}

function validateAccount(name: string, email: string, password: string): string | null {
  if (name.length < 2) return "Bitte gib einen Namen ein.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Bitte gib eine gültige E-Mail-Adresse ein.";
  if (password.length < 8) return "Das Passwort muss mindestens 8 Zeichen lang sein.";
  return null;
}

export async function setupAction(_: FormState, fd: FormData): Promise<FormState> {
  if ((await prisma.user.count()) > 0) return { error: "Die App ist bereits eingerichtet." };
  const code = process.env.SETUP_CODE;
  if (code && str(fd, "code") !== code) return { error: "Der Einrichtungs-Code ist falsch." };
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const err = validateAccount(name, email, password);
  if (err) return { error: err };
  const user = await prisma.user.create({
    data: { name, email, passwordHash: await hashPassword(password), role: "ADMIN", color: await nextUserColor() },
  });
  await createSession(user.id);
  redirect("/ich/grundzeiten?willkommen=1");
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "E-Mail oder Passwort stimmt nicht." };
  }
  if (user.blocked) return { error: "Dein Zugang wurde gesperrt. Melde dich bei einem Admin." };
  await createSession(user.id);
  redirect("/");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}

export async function registerAction(token: string, _: FormState, fd: FormData): Promise<FormState> {
  const invite = await findValidInvite(token);
  if (!invite) return { error: "Dieser Einladungslink ist nicht mehr gültig." };
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const err = validateAccount(name, email, password);
  if (err) return { error: err };
  if (await prisma.user.findUnique({ where: { email } })) {
    return { error: "Mit dieser E-Mail gibt es schon einen Zugang. Melde dich einfach an." };
  }
  const color = await nextUserColor();
  const user = await prisma.$transaction(async (tx) => {
    const fresh = await tx.invite.update({ where: { id: invite.id }, data: { uses: { increment: 1 } } });
    if (fresh.uses > fresh.maxUses) throw new Error("Einladung aufgebraucht");
    return tx.user.create({
      data: { name, email, passwordHash: await hashPassword(password), role: invite.role, color },
    });
  });
  await createSession(user.id);
  redirect("/ich/grundzeiten?willkommen=1");
}

export async function resetPasswordAction(token: string, _: FormState, fd: FormData): Promise<FormState> {
  const reset = await prisma.passwordReset.findUnique({ where: { token } });
  if (!reset || reset.used || reset.expiresAt < new Date()) return { error: "Dieser Link ist nicht mehr gültig." };
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { error: "Das Passwort muss mindestens 8 Zeichen lang sein." };
  await prisma.$transaction([
    prisma.user.update({ where: { id: reset.userId }, data: { passwordHash: await hashPassword(password) } }),
    prisma.passwordReset.update({ where: { id: reset.id }, data: { used: true } }),
    prisma.session.deleteMany({ where: { userId: reset.userId } }),
  ]);
  await createSession(reset.userId);
  redirect("/");
}
