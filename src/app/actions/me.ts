"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Priority } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser, hashPassword, verifyPassword, USER_COLORS } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { localToDate } from "@/lib/time";
import { normalizeFeedUrl, syncFeed } from "@/lib/ics";
import { NOTIFY_CATEGORIES } from "@/lib/push";
import type { FormState } from "@/components/ActionForm";

const PRIORITIES: Priority[] = ["FLEXIBLE", "SEMI", "FIXED", "NONE"];
const TIME_RE = /^([01]\d|2[0-4]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function str(fd: FormData, key: string): string {
  return String(fd.get(key) ?? "").trim();
}

/* ---------- Grundzeiten ---------- */

export async function saveAvailabilityAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const out: Record<string, [string, string][]> = {};
  for (let d = 1; d <= 7; d++) {
    if (fd.get(`on_${d}`) !== "on") {
      out[String(d)] = [];
      continue;
    }
    const from = str(fd, `from_${d}`) || "00:00";
    const to = str(fd, `to_${d}`) || "24:00";
    if (!TIME_RE.test(from) || !TIME_RE.test(to)) return { error: "Bitte gültige Uhrzeiten angeben." };
    const toNorm = to === "00:00" ? "24:00" : to;
    if (toNorm <= from) return { error: "Die Endzeit muss nach der Startzeit liegen (bis 24:00 möglich)." };
    out[String(d)] = [[from, toNorm]];
  }
  await prisma.user.update({ where: { id: user.id }, data: { availability: out } });
  revalidatePath("/", "layout");
  return { success: "Grundzeiten gespeichert ✔" };
}

export async function clearAvailabilityAction(): Promise<void> {
  const user = await requireUser();
  await prisma.$executeRaw`UPDATE "User" SET availability = NULL WHERE id = ${user.id}`;
  revalidatePath("/", "layout");
}

/* ---------- Eigene Termine ---------- */

function parseEventForm(fd: FormData, allowRepeat: boolean) {
  const title = str(fd, "title");
  const date = str(fd, "date");
  const endDate = str(fd, "endDate") || date;
  const allDay = fd.get("allDay") === "on";
  const startTime = str(fd, "startTime");
  const endTime = str(fd, "endTime");
  const priority = (str(fd, "priority") || "NONE") as Priority;
  const repeatWeeks = allowRepeat ? parseInt(str(fd, "repeatWeeks") || "0", 10) : 0;
  const repeatUntilStr = str(fd, "repeatUntil");

  if (!title) return { error: "Bitte gib einen Titel ein (sieht nur du)." } as const;
  if (!DATE_RE.test(date) || !DATE_RE.test(endDate)) return { error: "Bitte ein gültiges Datum wählen." } as const;
  if (!PRIORITIES.includes(priority)) return { error: "Ungültige Priorität." } as const;
  let start: Date;
  let end: Date;
  if (allDay) {
    start = localToDate(date, "00:00");
    end = localToDate(endDate, "24:00");
  } else {
    if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime)) return { error: "Bitte Start- und Endzeit angeben." } as const;
    start = localToDate(date, startTime);
    end = localToDate(endDate, endTime);
  }
  if (end <= start) return { error: "Das Ende muss nach dem Beginn liegen." } as const;
  const repeatUntil = repeatWeeks > 0 && DATE_RE.test(repeatUntilStr) ? localToDate(repeatUntilStr, "24:00") : null;
  return {
    data: {
      title: title.slice(0, 200),
      start,
      end,
      allDay,
      priority,
      repeatWeeks: repeatWeeks > 0 ? Math.min(repeatWeeks, 52) : null,
      repeatUntil,
    },
  } as const;
}

export async function createEventAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const s = await getSettings();
  const parsed = parseEventForm(fd, s.features.recurringEvents);
  if ("error" in parsed) return { error: parsed.error };
  await prisma.event.create({ data: { ...parsed.data, userId: user.id, source: "MANUAL" } });
  revalidatePath("/", "layout");
  redirect("/ich/termine");
}

export async function updateEventAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const s = await getSettings();
  const ev = await prisma.event.findFirst({ where: { id, userId: user.id, source: "MANUAL" } });
  if (!ev) return { error: "Termin nicht gefunden." };
  const parsed = parseEventForm(fd, s.features.recurringEvents);
  if ("error" in parsed) return { error: parsed.error };
  await prisma.event.update({ where: { id }, data: parsed.data });
  revalidatePath("/", "layout");
  redirect("/ich/termine");
}

export async function deleteEventAction(id: string): Promise<void> {
  const user = await requireUser();
  await prisma.event.deleteMany({ where: { id, userId: user.id, source: "MANUAL" } });
  revalidatePath("/", "layout");
  redirect("/ich/termine");
}

export async function setPriorityAction(id: string, priority: Priority, wholeSeries = false): Promise<void> {
  const user = await requireUser();
  if (!PRIORITIES.includes(priority)) return;
  const ev = await prisma.event.findFirst({ where: { id, userId: user.id } });
  if (!ev) return;
  if (wholeSeries && ev.feedId && ev.externalKey) {
    const uid = ev.externalKey.split("|")[0];
    const feed = await prisma.calendarFeed.findUnique({ where: { id: ev.feedId } });
    const map = { ...((feed?.seriesPriorities as Record<string, Priority>) ?? {}), [uid]: priority };
    await prisma.$transaction([
      prisma.calendarFeed.update({ where: { id: ev.feedId }, data: { seriesPriorities: map } }),
      prisma.event.updateMany({ where: { feedId: ev.feedId, externalKey: { startsWith: `${uid}|` } }, data: { priority } }),
    ]);
  } else {
    await prisma.event.update({ where: { id }, data: { priority } });
  }
  revalidatePath("/", "layout");
}

/* ---------- Kalender-Abos ---------- */

export async function addFeedAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const s = await getSettings();
  if (!s.features.calendarSync) return { error: "Diese Funktion ist deaktiviert." };
  const name = str(fd, "name") || "Mein Kalender";
  let url: string;
  try {
    url = normalizeFeedUrl(str(fd, "url"));
  } catch {
    return { error: "Das sieht nicht nach einem gültigen Link aus." };
  }
  const feed = await prisma.calendarFeed.create({
    data: { userId: user.id, name: name.slice(0, 80), url, ignoreAllDay: fd.get("ignoreAllDay") === "on" },
  });
  try {
    const { count } = await syncFeed(feed);
    revalidatePath("/", "layout");
    return { success: `Kalender verbunden – ${count} Termine importiert. Lege jetzt Prioritäten unter „Meine Termine“ fest.` };
  } catch (e) {
    revalidatePath("/", "layout");
    return { error: `Kalender gespeichert, aber der Abruf hat nicht geklappt: ${e instanceof Error ? e.message : e}` };
  }
}

export async function syncFeedAction(id: string): Promise<void> {
  const user = await requireUser();
  const feed = await prisma.calendarFeed.findFirst({ where: { id, userId: user.id } });
  if (feed) await syncFeed(feed).catch(() => {});
  revalidatePath("/", "layout");
}

export async function toggleFeedAllDayAction(id: string): Promise<void> {
  const user = await requireUser();
  const feed = await prisma.calendarFeed.findFirst({ where: { id, userId: user.id } });
  if (!feed) return;
  const updated = await prisma.calendarFeed.update({ where: { id }, data: { ignoreAllDay: !feed.ignoreAllDay } });
  await syncFeed(updated).catch(() => {});
  revalidatePath("/", "layout");
}

export async function deleteFeedAction(id: string): Promise<void> {
  const user = await requireUser();
  await prisma.calendarFeed.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/", "layout");
}

/* ---------- Profil ---------- */

export async function saveProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const name = str(fd, "name");
  const color = str(fd, "color");
  if (name.length < 2) return { error: "Bitte gib einen Namen ein." };
  await prisma.user.update({
    where: { id: user.id },
    data: { name: name.slice(0, 40), ...(USER_COLORS.includes(color) ? { color } : {}) },
  });
  revalidatePath("/", "layout");
  return { success: "Profil gespeichert ✔" };
}

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const u = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await verifyPassword(current, u.passwordHash))) return { error: "Das aktuelle Passwort stimmt nicht." };
  if (next.length < 8) return { error: "Das neue Passwort muss mindestens 8 Zeichen lang sein." };
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next) } });
  return { success: "Passwort geändert ✔" };
}

/* ---------- Benachrichtigungen ---------- */

export async function saveNotifyPrefsAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const prefs = Object.fromEntries(NOTIFY_CATEGORIES.map((c) => [c.key, fd.get(c.key) === "on"]));
  await prisma.user.update({ where: { id: user.id }, data: { notifyPrefs: prefs } });
  return { success: "Gespeichert ✔" };
}

export async function savePushSubscription(sub: { endpoint: string; keys: { p256dh: string; auth: string } }): Promise<void> {
  const user = await requireUser();
  if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) return;
  await prisma.pushSubscription.upsert({
    where: { endpoint: sub.endpoint },
    create: { userId: user.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
    update: { userId: user.id, p256dh: sub.keys.p256dh, auth: sub.keys.auth },
  });
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  const user = await requireUser();
  await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: user.id } });
}

export async function sendTestPush(): Promise<void> {
  const user = await requireUser();
  const { notify } = await import("@/lib/push");
  await notify([user.id], "meetings", { title: "Test 🎉", body: "Push-Benachrichtigungen funktionieren!", url: "/ich" });
}
