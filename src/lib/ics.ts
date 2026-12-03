import "server-only";
import IcalExpander from "ical-expander";
import { DateTime } from "luxon";
import type { CalendarFeed, Priority } from "@prisma/client";
import { prisma } from "./db";
import { TZ } from "./time";

const PAST_DAYS = 2;
const FUTURE_DAYS = 120;
const STALE_MINUTES = 30;

type ICALTime = { isDate: boolean; year: number; month: number; day: number; toJSDate(): Date };

function toDate(t: ICALTime): Date {
  if (t.isDate) return DateTime.fromObject({ year: t.year, month: t.month, day: t.day }, { zone: TZ }).toJSDate();
  return t.toJSDate();
}

export function normalizeFeedUrl(url: string): string {
  const u = url.trim().replace(/^webcals?:\/\//i, "https://");
  const parsed = new URL(u);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error("Ungültiger Link");
  return parsed.toString();
}

type Parsed = { key: string; uid: string; title: string; start: Date; end: Date; allDay: boolean };

export function parseIcs(text: string, from: Date, to: Date): Parsed[] {
  const expander = new IcalExpander({ ics: text, maxIterations: 2000, skipInvalidDates: true });
  const { events, occurrences } = expander.between(from, to);
  const out: Parsed[] = [];
  const push = (
    uid: string,
    recurrenceId: ICALTime | null,
    summary: string,
    start: ICALTime,
    end: ICALTime,
    transparent: boolean,
  ) => {
    if (transparent) return;
    const s = toDate(start);
    let e = toDate(end);
    if (e <= s) e = new Date(s.getTime() + (start.isDate ? 86400_000 : 30 * 60_000));
    out.push({
      key: `${uid}|${recurrenceId ? toDate(recurrenceId).toISOString() : ""}`,
      uid,
      title: summary || "(ohne Titel)",
      start: s,
      end: e,
      allDay: start.isDate,
    });
  };
  const isTransparent = (comp: { getFirstPropertyValue(name: string): unknown }) =>
    String(comp.getFirstPropertyValue("transp") ?? "").toUpperCase() === "TRANSPARENT" ||
    String(comp.getFirstPropertyValue("status") ?? "").toUpperCase() === "CANCELLED";

  for (const ev of events) {
    push(
      ev.uid,
      (ev.recurrenceId as unknown as ICALTime) ?? null,
      ev.summary,
      ev.startDate as unknown as ICALTime,
      ev.endDate as unknown as ICALTime,
      isTransparent(ev.component),
    );
  }
  for (const oc of occurrences) {
    push(
      oc.item.uid,
      oc.recurrenceId as unknown as ICALTime,
      oc.item.summary,
      oc.startDate as unknown as ICALTime,
      oc.endDate as unknown as ICALTime,
      isTransparent(oc.item.component),
    );
  }
  return out;
}

export async function fetchIcs(url: string): Promise<string> {
  const res = await fetch(normalizeFeedUrl(url), {
    signal: AbortSignal.timeout(12_000),
    headers: { "User-Agent": "KeineAusreden-Kalender/1.0", Accept: "text/calendar,*/*" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Kalender nicht erreichbar (HTTP ${res.status})`);
  const text = await res.text();
  if (!text.includes("BEGIN:VCALENDAR")) throw new Error("Der Link liefert keinen Kalender (ICS).");
  return text;
}

export async function syncFeed(feed: CalendarFeed): Promise<{ count: number }> {
  try {
    const text = await fetchIcs(feed.url);
    const from = new Date(Date.now() - PAST_DAYS * 86400_000);
    const to = new Date(Date.now() + FUTURE_DAYS * 86400_000);
    let parsed = parseIcs(text, from, to);
    if (feed.ignoreAllDay) parsed = parsed.filter((p) => !p.allDay);
    // doppelte Schlüssel vermeiden
    const seen = new Set<string>();
    parsed = parsed.filter((p) => (seen.has(p.key) ? false : (seen.add(p.key), true)));

    const existing = await prisma.event.findMany({
      where: { feedId: feed.id },
      select: { externalKey: true, priority: true },
    });
    const prio = new Map(existing.map((e) => [e.externalKey, e.priority]));
    const series = (feed.seriesPriorities ?? {}) as Record<string, Priority>;

    await prisma.$transaction([
      prisma.event.deleteMany({ where: { feedId: feed.id } }),
      prisma.event.createMany({
        data: parsed.map((p) => ({
          userId: feed.userId,
          feedId: feed.id,
          source: "ICS" as const,
          externalKey: p.key,
          title: p.title.slice(0, 200),
          start: p.start,
          end: p.end,
          allDay: p.allDay,
          priority: prio.get(p.key) ?? series[p.uid] ?? "NONE",
        })),
      }),
      prisma.calendarFeed.update({ where: { id: feed.id }, data: { lastSyncedAt: new Date(), lastError: null } }),
    ]);
    return { count: parsed.length };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await prisma.calendarFeed.update({
      where: { id: feed.id },
      data: { lastSyncedAt: new Date(), lastError: msg.slice(0, 300) },
    });
    throw err;
  }
}

/** Synchronisiert veraltete Kalender der angegebenen Personen (best effort, bricht nach ~10 s ab). */
export async function refreshStaleFeeds(userIds?: string[]): Promise<void> {
  const staleBefore = new Date(Date.now() - STALE_MINUTES * 60_000);
  const feeds = await prisma.calendarFeed.findMany({
    where: {
      ...(userIds ? { userId: { in: userIds } } : {}),
      OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: staleBefore } }],
    },
  });
  if (!feeds.length) return;
  await Promise.race([
    Promise.allSettled(feeds.map((f) => syncFeed(f))),
    new Promise((r) => setTimeout(r, 10_000)),
  ]);
}
