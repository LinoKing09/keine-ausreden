"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { notify } from "@/lib/push";
import { localToDate } from "@/lib/time";
import type { FormState } from "@/components/ActionForm";

type Target = "meeting" | "poll" | "post";

async function targetInfo(type: Target, id: string, userId: string) {
  if (type === "meeting") {
    const m = await prisma.meeting.findFirst({
      where: { id, OR: [{ organizerId: userId }, { invites: { some: { userId } } }] },
      select: { title: true, organizerId: true },
    });
    return m && { title: m.title, ownerId: m.organizerId, url: `/treffen/${id}` };
  }
  if (type === "poll") {
    const p = await prisma.poll.findUnique({ where: { id }, select: { question: true, authorId: true } });
    return p && { title: p.question, ownerId: p.authorId, url: `/board/umfrage/${id}` };
  }
  const p = await prisma.post.findUnique({ where: { id }, select: { title: true, authorId: true } });
  return p && { title: p.title, ownerId: p.authorId, url: `/board/info/${id}` };
}

export async function addCommentAction(type: Target, id: string, _: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const s = await getSettings();
  if (!s.features.comments) return { error: "Kommentare sind deaktiviert." };
  const body = String(fd.get("body") ?? "").trim();
  if (!body) return { error: "Kommentar ist leer." };
  const info = await targetInfo(type, id, me.id);
  if (!info) return { error: "Nicht gefunden." };
  await prisma.comment.create({ data: { targetType: type, targetId: id, body: body.slice(0, 2000), authorId: me.id } });
  const previous = await prisma.comment.findMany({
    where: { targetType: type, targetId: id },
    select: { authorId: true },
    distinct: ["authorId"],
  });
  let recipients = [info.ownerId, ...previous.map((c) => c.authorId)];
  if (type === "meeting") {
    const invites = await prisma.meetingInvite.findMany({ where: { meetingId: id }, select: { userId: true } });
    const allowed = new Set(invites.map((i) => i.userId));
    recipients = recipients.filter((r) => allowed.has(r) || r === info.ownerId);
  }
  await notify(
    [...new Set(recipients)].filter((r) => r !== me.id),
    "comments",
    { title: `💬 ${me.name} zu „${info.title}“`, body: body.slice(0, 120), url: info.url },
  );
  revalidatePath(info.url);
  return { success: "", reset: Date.now() };
}

export async function deleteCommentAction(commentId: string): Promise<void> {
  const me = await requireUser();
  const c = await prisma.comment.findUnique({ where: { id: commentId } });
  if (!c || (c.authorId !== me.id && !me.isAdmin)) return;
  await prisma.comment.delete({ where: { id: commentId } });
  revalidatePath("/", "layout");
}

/* ---------- Infos / Pinnwand ---------- */

export async function createPostAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const s = await getSettings();
  if (!s.features.posts) return { error: "Infos sind deaktiviert." };
  const title = String(fd.get("title") ?? "").trim();
  const body = String(fd.get("body") ?? "").trim();
  if (!title) return { error: "Bitte gib einen Titel ein." };
  const post = await prisma.post.create({
    data: {
      title: title.slice(0, 150),
      body: body.slice(0, 5000),
      authorId: me.id,
      pinned: me.isAdmin && fd.get("pinned") === "on",
    },
  });
  const others = await prisma.user.findMany({ where: { id: { not: me.id }, blocked: false }, select: { id: true } });
  await notify(others.map((u) => u.id), "posts", {
    title: `📌 ${me.name}: ${post.title}`,
    body: post.body.slice(0, 120),
    url: `/board/info/${post.id}`,
  });
  revalidatePath("/", "layout");
  redirect(`/board/info/${post.id}`);
}

export async function togglePinAction(postId: string): Promise<void> {
  const me = await requireUser();
  if (!me.isAdmin) return;
  const p = await prisma.post.findUnique({ where: { id: postId } });
  if (p) await prisma.post.update({ where: { id: postId }, data: { pinned: !p.pinned } });
  revalidatePath("/", "layout");
}

export async function deletePostAction(postId: string): Promise<void> {
  const me = await requireUser();
  await prisma.post.deleteMany({ where: { id: postId, ...(me.isAdmin ? {} : { authorId: me.id }) } });
  await prisma.comment.deleteMany({ where: { targetType: "post", targetId: postId } });
  revalidatePath("/", "layout");
  redirect("/board?tab=infos");
}

/* ---------- Umfragen ---------- */

export async function createPollAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const s = await getSettings();
  if (!s.features.polls) return { error: "Umfragen sind deaktiviert." };
  const question = String(fd.get("question") ?? "").trim();
  const description = String(fd.get("description") ?? "").trim();
  const options = fd.getAll("option").map((o) => String(o).trim()).filter(Boolean);
  const multiple = fd.get("multiple") === "on";
  const expDate = String(fd.get("expDate") ?? "");
  const expTime = String(fd.get("expTime") ?? "") || "23:59";
  if (!question) return { error: "Bitte gib eine Frage ein." };
  if (options.length < 2) return { error: "Bitte mindestens zwei Antwortmöglichkeiten angeben." };
  let expiresAt: Date | null = null;
  if (expDate) {
    expiresAt = localToDate(expDate, expTime);
    if (isNaN(expiresAt.getTime()) || expiresAt <= new Date()) return { error: "Das Ablaufdatum muss in der Zukunft liegen." };
  }
  const poll = await prisma.poll.create({
    data: {
      question: question.slice(0, 200),
      description: description.slice(0, 2000) || null,
      multiple,
      expiresAt,
      authorId: me.id,
      options: { create: [...new Set(options)].slice(0, 20).map((label, i) => ({ label: label.slice(0, 120), order: i })) },
    },
  });
  const others = await prisma.user.findMany({ where: { id: { not: me.id }, blocked: false }, select: { id: true } });
  await notify(others.map((u) => u.id), "polls", {
    title: `📊 Neue Umfrage von ${me.name}`,
    body: poll.question,
    url: `/board/umfrage/${poll.id}`,
  });
  revalidatePath("/", "layout");
  redirect(`/board/umfrage/${poll.id}`);
}

export async function voteAction(pollId: string, _: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser();
  const poll = await prisma.poll.findUnique({ where: { id: pollId }, include: { options: true } });
  if (!poll) return { error: "Umfrage nicht gefunden." };
  if (poll.expiresAt && poll.expiresAt < new Date()) return { error: "Die Umfrage ist bereits abgelaufen." };
  const chosen = fd.getAll("option").map(String).filter((id) => poll.options.some((o) => o.id === id));
  if (!poll.multiple && chosen.length > 1) return { error: "Nur eine Antwort möglich." };
  await prisma.$transaction([
    prisma.pollVote.deleteMany({ where: { userId: me.id, option: { pollId } } }),
    prisma.pollVote.createMany({ data: chosen.map((optionId) => ({ optionId, userId: me.id })) }),
  ]);
  revalidatePath("/", "layout");
  return { success: chosen.length ? "Stimme gespeichert ✔" : "Stimme zurückgezogen." };
}

export async function closePollAction(pollId: string): Promise<void> {
  const me = await requireUser();
  await prisma.poll.updateMany({
    where: { id: pollId, ...(me.isAdmin ? {} : { authorId: me.id }) },
    data: { expiresAt: new Date() },
  });
  revalidatePath("/", "layout");
}

export async function deletePollAction(pollId: string): Promise<void> {
  const me = await requireUser();
  await prisma.poll.deleteMany({ where: { id: pollId, ...(me.isAdmin ? {} : { authorId: me.id }) } });
  await prisma.comment.deleteMany({ where: { targetType: "poll", targetId: pollId } });
  revalidatePath("/", "layout");
  redirect("/board?tab=umfragen");
}
