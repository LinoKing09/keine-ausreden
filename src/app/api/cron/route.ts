import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { refreshStaleFeeds } from "@/lib/ics";
import { notify } from "@/lib/push";
import { fmtRange, fmtTime } from "@/lib/time";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Regelmäßig aufrufen (z. B. alle 15–30 Minuten):
 *   GET /api/cron   mit Header  Authorization: Bearer <CRON_SECRET>
 * Aktualisiert Kalender-Abos und verschickt Erinnerungen.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  const q = new URL(req.url).searchParams.get("key");
  if (!secret || (auth !== `Bearer ${secret}` && q !== secret)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const s = await getSettings();
  const result = { feeds: false, meetingReminders: 0, pollReminders: 0 };

  if (s.features.calendarSync) {
    await refreshStaleFeeds();
    result.feeds = true;
  }

  if (s.features.reminders && s.features.push) {
    const nowD = new Date();
    const in3h = new Date(Date.now() + 3 * 3600_000);
    const meetings = await prisma.meeting.findMany({
      where: { status: "PLANNED", reminderSentAt: null, start: { gt: nowD, lte: in3h } },
      include: { invites: true },
    });
    for (const m of meetings) {
      await prisma.meeting.update({ where: { id: m.id }, data: { reminderSentAt: nowD } });
      const going = m.invites.filter((i) => i.response === "YES" || i.response === "MAYBE").map((i) => i.userId);
      const pending = m.invites.filter((i) => i.response === "PENDING").map((i) => i.userId);
      await notify(going, "reminders", {
        title: `⏰ Gleich: ${m.title}`,
        body: `Um ${fmtTime(m.start)} Uhr${m.location ? ` · ${m.location}` : ""}`,
        url: `/treffen/${m.id}`,
      });
      await notify(pending, "reminders", {
        title: `⏰ ${m.title} – du hast noch nicht geantwortet`,
        body: fmtRange(m.start, m.end),
        url: `/treffen/${m.id}`,
      });
      result.meetingReminders++;
    }

    const in24h = new Date(Date.now() + 24 * 3600_000);
    const polls = await prisma.poll.findMany({
      where: { reminderSentAt: null, expiresAt: { gt: nowD, lte: in24h } },
      include: { options: { include: { votes: { select: { userId: true } } } } },
    });
    if (polls.length) {
      const users = await prisma.user.findMany({ where: { blocked: false }, select: { id: true } });
      for (const p of polls) {
        await prisma.poll.update({ where: { id: p.id }, data: { reminderSentAt: nowD } });
        const voted = new Set(p.options.flatMap((o) => o.votes.map((v) => v.userId)));
        await notify(users.map((u) => u.id).filter((id) => !voted.has(id)), "reminders", {
          title: "📊 Umfrage endet bald",
          body: `${p.question} – stimm noch ab!`,
          url: `/board/umfrage/${p.id}`,
        });
        result.pollReminders++;
      }
    }
  }
  return Response.json({ ok: true, ...result });
}
