"use server";
import { revalidatePath } from "next/cache";
import { origin } from "@/lib/origin";
import sharp from "sharp";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdmin, randomToken } from "@/lib/auth";
import { FEATURE_KEYS } from "@/lib/features";
import { LOGO_PRESETS } from "@/lib/logos";
import type { FormState } from "@/components/ActionForm";


/* ---------- Einladungen ---------- */

export async function createInviteAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireAdmin();
  const role: Role = fd.get("role") === "ADMIN" ? "ADMIN" : "MEMBER";
  const maxUses = Math.min(Math.max(parseInt(String(fd.get("maxUses") ?? "1"), 10) || 1, 1), 100);
  const days = parseInt(String(fd.get("days") ?? "7"), 10);
  const note = String(fd.get("note") ?? "").trim().slice(0, 80) || null;
  await prisma.invite.create({
    data: {
      token: randomToken(18),
      role,
      maxUses,
      note,
      expiresAt: days > 0 ? new Date(Date.now() + days * 86400_000) : null,
      createdById: me.id,
    },
  });
  revalidatePath("/admin/einladungen");
  return { success: "Einladungslink erstellt – unten kopieren oder teilen." };
}

export async function revokeInviteAction(id: string): Promise<void> {
  await requireAdmin();
  await prisma.invite.update({ where: { id }, data: { revoked: true } });
  revalidatePath("/admin/einladungen");
}

/* ---------- Mitglieder ---------- */

async function adminCount() {
  return prisma.user.count({ where: { role: "ADMIN", blocked: false } });
}

export async function setRoleAction(userId: string, role: Role): Promise<void> {
  await requireAdmin();
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!u) return;
  if (u.role === "ADMIN" && role !== "ADMIN" && (await adminCount()) <= 1) return;
  await prisma.user.update({ where: { id: userId }, data: { role } });
  revalidatePath("/", "layout");
}

export async function toggleBlockAction(userId: string): Promise<void> {
  const me = await requireAdmin();
  if (userId === me.id) return;
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!u) return;
  if (!u.blocked && u.role === "ADMIN" && (await adminCount()) <= 1) return;
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { blocked: !u.blocked } }),
    ...(u.blocked ? [] : [prisma.session.deleteMany({ where: { userId } })]),
  ]);
  revalidatePath("/", "layout");
}

export async function deleteUserAction(userId: string): Promise<void> {
  const me = await requireAdmin();
  if (userId === me.id) return;
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!u) return;
  if (u.role === "ADMIN" && (await adminCount()) <= 1) return;
  await prisma.comment.deleteMany({ where: { authorId: userId } });
  await prisma.user.delete({ where: { id: userId } });
  revalidatePath("/", "layout");
}

export async function createResetLinkAction(userId: string, _: FormState): Promise<FormState> {
  await requireAdmin();
  const token = randomToken(18);
  await prisma.passwordReset.create({
    data: { token, userId, expiresAt: new Date(Date.now() + 48 * 3600_000) },
  });
  return { success: `${await origin()}/passwort/${token}` };
}

/* ---------- Funktionen ---------- */

export async function saveFeaturesAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const features = Object.fromEntries(FEATURE_KEYS.map((k) => [k, fd.get(k) === "on"]));
  await prisma.setting.upsert({ where: { id: "app" }, create: { id: "app", features }, update: { features } });
  revalidatePath("/", "layout");
  return { success: "Funktionen gespeichert ✔" };
}

/* ---------- Einstellungen ---------- */

const TIME_RE = /^([01]\d|2[0-4]):[0-5]\d$/;

export async function saveSettingsAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const appName = String(fd.get("appName") ?? "").trim().slice(0, 40) || "Keine Ausreden";
  const minSlotMinutes = parseInt(String(fd.get("minSlotMinutes") ?? "60"), 10);
  const gridMinutes = parseInt(String(fd.get("gridMinutes") ?? "30"), 10);
  const dayStart = String(fd.get("dayStart") ?? "08:00");
  let dayEnd = String(fd.get("dayEnd") ?? "24:00");
  if (dayEnd === "00:00") dayEnd = "24:00";
  if (!(minSlotMinutes >= 15 && minSlotMinutes <= 720)) return { error: "Mindestzeit muss zwischen 15 und 720 Minuten liegen." };
  if (![15, 30, 60].includes(gridMinutes)) return { error: "Ungültiges Raster." };
  if (!TIME_RE.test(dayStart) || !TIME_RE.test(dayEnd) || dayEnd <= dayStart) return { error: "Ungültiges Tageszeitfenster." };
  await prisma.setting.upsert({
    where: { id: "app" },
    create: { id: "app", appName, minSlotMinutes, gridMinutes, dayStart, dayEnd },
    update: { appName, minSlotMinutes, gridMinutes, dayStart, dayEnd },
  });
  revalidatePath("/", "layout");
  return { success: "Einstellungen gespeichert ✔" };
}

export async function uploadLogoAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const file = fd.get("logo");
  if (!(file instanceof File) || file.size === 0) return { error: "Bitte wähle ein Bild aus." };
  if (file.size > 4 * 1024 * 1024) return { error: "Das Bild ist zu groß (max. 4 MB)." };
  if (!/^image\/(png|jpe?g|webp|gif|svg\+xml)$/.test(file.type)) return { error: "Bitte PNG, JPG, WebP oder SVG hochladen." };
  let png: Buffer;
  try {
    png = await sharp(Buffer.from(await file.arrayBuffer()), { density: 300 })
      .resize(512, 512, { fit: "cover" })
      .png()
      .toBuffer();
  } catch {
    return { error: "Das Bild konnte nicht gelesen werden." };
  }
  await prisma.setting.upsert({
    where: { id: "app" },
    create: { id: "app", logoData: new Uint8Array(png), logoMime: "image/png" },
    update: { logoData: new Uint8Array(png), logoMime: "image/png" },
  });
  revalidatePath("/", "layout");
  return { success: "Logo hochgeladen ✔ (Auf installierten Handys erscheint das neue Icon evtl. erst nach Neuinstallation.)" };
}

export async function setLogoPresetAction(preset: string): Promise<void> {
  await requireAdmin();
  if (!LOGO_PRESETS[preset]) return;
  await prisma.setting.upsert({
    where: { id: "app" },
    create: { id: "app", logoPreset: preset },
    update: { logoPreset: preset, logoData: null, logoMime: null },
  });
  revalidatePath("/", "layout");
}
