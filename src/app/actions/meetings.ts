"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Rsvp } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { buildGrid, findSuggestions, type Suggestion } from "@/lib/availability";
import { refreshStaleFeeds } from "@/lib/ics";
import { notify } from "@/lib/push";
import { fmtRange, now } from "@/lib/time";
import type { FormState } from "@/components/ActionForm";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function getSuggestionsAction(input: {
  userIds: string[];
  fromDate: string;
  days: number;
  durationMin: number;
  excludeMeetingId?: string;
}): Promise<{ suggestions: Suggestion[]; minSlot: number; grid: number } | { error: string }> {
  const me = await requireUser();
  const s = await getSettings();
  if (!s.features.meetings) return { error: "Treffen sind deaktiviert." };
  const ids = [...new Set([me.id, ...input.userIds])];
  const users = await prisma.user.findMany({
    where: { id: { in: ids }, blocked: false },
    select: { id: true, availability: true },
  });
  if (!DATE_RE.test(input.fromDate)) return { error: "Ungültiges Datum." };
  const days = Math.min(Math.max(1, Math.round(input.days)), 62);
  const duration = Math.min(Math.max(15, Math.round(input.durationMin)), 24 * 60);
  if (s.features.calendarSync) await refreshStaleFeeds(users.map((u) => u.id));
  const grid = await buildGrid(users, input.fromDate, days, s, s.gridMinutes, { excludeMeetingId: input.excludeMeetingId });
  const suggestions = findSuggestions(grid, users.map((u) => u.id), duration, s.minSlotMinutes, { limit: 25 });
  return { suggestions, minSlot: s.minSlotMinutes, grid: s.gridMinutes };
}

export async function createMeetingAction(input: {
  title: string;
  description?: string;
  location?: string;
  start: number;
  end: number;
  userIds: string[];
}): Promise<{ error: string } | void> {
  const me = await requireUser();
  const s = await getSettings();
  if (!s.features.meetings) return { error: "Treffen sind deaktiviert." };
  const title = input.title.trim();
  if (!title) return { error: "Bitte gib dem Treffen einen Titel." };
  if (!(input.end > input.start)) return { error: "Ungültige Zeit." };
  const valid = await prisma.user.findMany({
    where: { id: { in: input.userIds.filter((id) => id !== me.id) }, blocked: false },
    select: { id: true },
  });
  if (!valid.length) return { error: "Lade mindestens eine Person ein." };
  const meeting = await prisma.meeting.create({
    data: {
      title: title.slice(0, 120),
      description: input.description?.trim().slice(0, 2000) || null,
      location: input.location?.trim().slice(0, 200) || null,
      start: new Date(input.start),
      end: new Date(input.end),
      organizerId: me.id,
      invites: {
        create: [
          { userId: me.id, response: "YES", respondedAt: new Date() },
          ...valid.map((u) => ({ userId: u.id })),
        ],
      },
    },
  });
  await notify(valid.map((u) => u.id), "meetings", {
    title: `📅 ${me.name} lädt dich ein`,
    body: `${meeting.title} · ${fmtRange(meeting.start, meeting.end)}`,
    url: `/treffen/${meeting.id}`,
  });
  revalidatePath("/", "layout");
  redirect(`/treffen/${meeting.id}`);
}

async function loadAccessibleMeeting(id: string, userId: string) {
  return prisma.meeting.findFirst({
    where: { id, OR: [{ organizerId: userId }, { invites: { some: { userId } } }] },
    include: { invites: true },
  });
}

export async function respondAction(meetingId: string, _: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const s = await getSettings();
  const response = String(fd.get("response") ?? "") as Rsvp;
  if (!["YES", "NO", "MAYBE"].includes(response)) return { error: "Bitte wähle eine Antwort." };
  if (response === "MAYBE" && !s.features.rsvpMaybe) return { error: "„Vielleicht“ ist deaktiviert." };
  const reason = s.features.rsvpReasons ? String(fd.get("reason") ?? "").trim().slice(0, 300) || null : null;
  const meeting = await loadAccessibleMeeting(meetingId, me.id);
  if (!meeting) return { error: "Treffen nicht gefunden." };
  const inv = meeting.invites.find((i) => i.userId === me.id);
  if (!inv) return { error: "Du bist zu diesem Treffen nicht eingeladen." };
  await prisma.meetingInvite.update({
    where: { id: inv.id },
    data: { response, reason, respondedAt: new Date() },
  });
  if (meeting.organizerId !== me.id) {
    const word = response === "YES" ? "hat zugesagt ✅" : response === "NO" ? "hat abgesagt ❌" : "kommt vielleicht 🤔";
    await notify([meeting.organizerId], "meetings", {
      title: `${me.name} ${word}`,
      body: `${meeting.title}${reason ? ` – „${reason}“` : ""}`,
      url: `/treffen/${meeting.id}`,
    });
  }
  revalidatePath("/", "layout");
  return { success: "Antwort gespeichert ✔" };
}

export async function updateMeetingDetailsAction(meetingId: string, _: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const meeting = await prisma.meeting.findFirst({ where: { id: meetingId, organizerId: me.id } });
  if (!meeting) return { error: "Nur die Person, die das Treffen organisiert, kann es bearbeiten." };
  const title = String(fd.get("title") ?? "").trim();
  if (!title) return { error: "Titel fehlt." };
  await prisma.meeting.update({
    where: { id: meetingId },
    data: {
      title: title.slice(0, 120),
      description: String(fd.get("description") ?? "").trim().slice(0, 2000) || null,
      location: String(fd.get("location") ?? "").trim().slice(0, 200) || null,
    },
  });
  revalidatePath("/", "layout");
  redirect(`/treffen/${meetingId}`);
}

export async function rescheduleMeetingAction(input: { meetingId: string; start: number; end: number }): Promise<{ error: string } | void> {
  const me = await requireUser();
  const meeting = await prisma.meeting.findFirst({
    where: { id: input.meetingId, organizerId: me.id },
    include: { invites: true },
  });
  if (!meeting) return { error: "Nur die Person, die das Treffen organisiert, kann es verschieben." };
  if (!(input.end > input.start)) return { error: "Ungültige Zeit." };
  await prisma.$transaction([
    prisma.meeting.update({
      where: { id: meeting.id },
      data: { start: new Date(input.start), end: new Date(input.end), reminderSentAt: null, status: "PLANNED" },
    }),
    prisma.meetingInvite.updateMany({
      where: { meetingId: meeting.id, userId: { not: me.id } },
      data: { response: "PENDING", reason: null, respondedAt: null },
    }),
  ]);
  await notify(meeting.invites.map((i) => i.userId).filter((id) => id !== me.id), "meetings", {
    title: `🔁 Neue Zeit: ${meeting.title}`,
    body: `${fmtRange(new Date(input.start), new Date(input.end))} – bitte neu antworten`,
    url: `/treffen/${meeting.id}`,
  });
  revalidatePath("/", "layout");
  redirect(`/treffen/${meeting.id}`);
}

export async function inviteMoreAction(meetingId: string, _: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const meeting = await prisma.meeting.findFirst({ where: { id: meetingId, organizerId: me.id }, include: { invites: true } });
  if (!meeting) return { error: "Nicht erlaubt." };
  const ids = fd.getAll("userIds").map(String).filter((id) => !meeting.invites.some((i) => i.userId === id));
  const valid = await prisma.user.findMany({ where: { id: { in: ids }, blocked: false }, select: { id: true } });
  if (!valid.length) return { error: "Keine neue Person ausgewählt." };
  await prisma.meetingInvite.createMany({ data: valid.map((u) => ({ meetingId, userId: u.id })) });
  await notify(valid.map((u) => u.id), "meetings", {
    title: `📅 ${me.name} lädt dich ein`,
    body: `${meeting.title} · ${fmtRange(meeting.start, meeting.end)}`,
    url: `/treffen/${meeting.id}`,
  });
  revalidatePath("/", "layout");
  return { success: `${valid.length} Person(en) eingeladen ✔` };
}

export async function cancelMeetingAction(meetingId: string): Promise<void> {
  const me = await requireUser();
  const meeting = await prisma.meeting.findFirst({
    where: { id: meetingId, OR: [{ organizerId: me.id }, ...(me.isAdmin ? [{}] : [])] },
    include: { invites: true },
  });
  if (!meeting) return;
  await prisma.meeting.update({ where: { id: meetingId }, data: { status: "CANCELLED" } });
  if (meeting.end > now().toJSDate()) {
    await notify(meeting.invites.map((i) => i.userId).filter((id) => id !== me.id), "meetings", {
      title: `🚫 Abgesagt: ${meeting.title}`,
      body: fmtRange(meeting.start, meeting.end),
      url: `/treffen/${meeting.id}`,
    });
  }
  revalidatePath("/", "layout");
}

export async function deleteMeetingAction(meetingId: string): Promise<void> {
  const me = await requireUser();
  await prisma.meeting.deleteMany({
    where: { id: meetingId, ...(me.isAdmin ? {} : { organizerId: me.id }) },
  });
  await prisma.comment.deleteMany({ where: { targetType: "meeting", targetId: meetingId } });
  revalidatePath("/", "layout");
  redirect("/treffen");
}
