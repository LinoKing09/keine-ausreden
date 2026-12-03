import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

function fmt(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}
function esc(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, (m) => `\\${m}`);
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getCurrentUser();
  if (!me) return new Response("Nicht angemeldet", { status: 401 });
  const m = await prisma.meeting.findFirst({
    where: { id, OR: [{ organizerId: me.id }, { invites: { some: { userId: me.id } } }] },
  });
  if (!m) return new Response("Nicht gefunden", { status: 404 });
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Keine Ausreden//DE",
    "BEGIN:VEVENT",
    `UID:${m.id}@keine-ausreden`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(m.start)}`,
    `DTEND:${fmt(m.end)}`,
    `SUMMARY:${esc(m.title)}`,
    ...(m.location ? [`LOCATION:${esc(m.location)}`] : []),
    ...(m.description ? [`DESCRIPTION:${esc(m.description)}`] : []),
    ...(m.status === "CANCELLED" ? ["STATUS:CANCELLED"] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return new Response(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="treffen.ics"`,
    },
  });
}
