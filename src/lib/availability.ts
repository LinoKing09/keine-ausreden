import "server-only";
import { DateTime } from "luxon";
import type { Priority } from "@prisma/client";
import { prisma } from "./db";
import { TZ, hmToMin } from "./time";
import type { AppSettings } from "./settings";

/** 0 = frei, 1 = flexibel belegt, 2 = semi-flexibel belegt, 3 = fest belegt, 4 = außerhalb der Grundzeiten */
export type Level = 0 | 1 | 2 | 3 | 4;
export type Block = { start: number; end: number; level: 1 | 2 | 3 };
export type Status = "free" | "flexible" | "semi" | "busy";

/** Grundzeiten: Schlüssel "1" (Montag) bis "7" (Sonntag), Werte sind Zeitfenster ["HH:MM","HH:MM"] */
export type WeeklyHours = Record<string, [string, string][]>;

export function levelToStatus(l: number): Status {
  return l === 0 ? "free" : l === 1 ? "flexible" : l === 2 ? "semi" : "busy";
}

export function priorityLevel(p: Priority, prioritiesOn: boolean): 1 | 2 | 3 {
  if (!prioritiesOn) return 3;
  if (p === "FLEXIBLE") return 1;
  if (p === "SEMI") return 2;
  return 3;
}

export function parseWeeklyHours(v: unknown): WeeklyHours | null {
  if (!v || typeof v !== "object") return null;
  const out: WeeklyHours = {};
  for (let d = 1; d <= 7; d++) {
    const arr = (v as Record<string, unknown>)[String(d)];
    out[String(d)] = Array.isArray(arr)
      ? (arr.filter((x) => Array.isArray(x) && x.length === 2 && typeof x[0] === "string" && typeof x[1] === "string") as [string, string][])
      : [];
  }
  return out;
}

/** Lädt alle belegten Zeiten (anonym: nur Start, Ende, Stufe) der angegebenen Personen. */
export async function loadBlocks(
  userIds: string[],
  from: Date,
  to: Date,
  settings: AppSettings,
  opts: { excludeMeetingId?: string } = {},
): Promise<Map<string, Block[]>> {
  const map = new Map<string, Block[]>(userIds.map((id) => [id, []]));
  if (!userIds.length) return map;
  const prioritiesOn = settings.features.priorities;
  const recurringOn = settings.features.recurringEvents;
  const calendarOn = settings.features.calendarSync;

  const events = await prisma.event.findMany({
    where: {
      userId: { in: userIds },
      ...(calendarOn ? {} : { source: "MANUAL" }),
      OR: [
        { start: { lt: to }, end: { gt: from } },
        ...(recurringOn
          ? [{ repeatWeeks: { not: null }, start: { lt: to }, OR: [{ repeatUntil: null }, { repeatUntil: { gte: from } }] }]
          : []),
      ],
    },
    select: { userId: true, start: true, end: true, priority: true, repeatWeeks: true, repeatUntil: true },
  });

  const fromMs = from.getTime();
  const toMs = to.getTime();
  for (const e of events) {
    const level = priorityLevel(e.priority, prioritiesOn);
    const list = map.get(e.userId)!;
    if (e.repeatWeeks && recurringOn) {
      const s0 = DateTime.fromJSDate(e.start).setZone(TZ);
      const e0 = DateTime.fromJSDate(e.end).setZone(TZ);
      const stepMs = e.repeatWeeks * 7 * 86400_000;
      let n = Math.max(0, Math.floor((fromMs - e.end.getTime()) / stepMs) - 1);
      const until = e.repeatUntil ? e.repeatUntil.getTime() : Infinity;
      for (let guard = 0; guard < 1000; guard++, n++) {
        const s = s0.plus({ weeks: n * e.repeatWeeks }).toMillis();
        if (s >= toMs || s > until) break;
        const en = e0.plus({ weeks: n * e.repeatWeeks }).toMillis();
        if (en > fromMs) list.push({ start: s, end: en, level });
      }
    } else {
      list.push({ start: e.start.getTime(), end: e.end.getTime(), level });
    }
  }

  if (settings.features.meetings) {
    const meetings = await prisma.meeting.findMany({
      where: {
        status: "PLANNED",
        start: { lt: to },
        end: { gt: from },
        ...(opts.excludeMeetingId ? { id: { not: opts.excludeMeetingId } } : {}),
        OR: [
          { organizerId: { in: userIds } },
          { invites: { some: { userId: { in: userIds }, response: { in: ["YES", "MAYBE"] } } } },
        ],
      },
      select: { start: true, end: true, organizerId: true, invites: { select: { userId: true, response: true } } },
    });
    for (const m of meetings) {
      const s = m.start.getTime();
      const en = m.end.getTime();
      map.get(m.organizerId)?.push({ start: s, end: en, level: 3 });
      for (const inv of m.invites) {
        if (inv.userId === m.organizerId) continue;
        if (inv.response === "YES") map.get(inv.userId)?.push({ start: s, end: en, level: 3 });
        if (inv.response === "MAYBE") map.get(inv.userId)?.push({ start: s, end: en, level: 2 });
      }
    }
  }
  return map;
}

export type GridUser = { id: string; availability: unknown };

export type Grid = {
  /** Startzeitpunkte der Zellen (ms) – eine Zelle mehr als `cells`, damit das Ende der letzten Zelle bekannt ist */
  starts: number[];
  /** Tag (0-basiert ab Starttag) jeder Zelle */
  day: number[];
  /** Minute des Tages (lokal) jeder Zelle */
  minute: number[];
  levels: Map<string, Uint8Array>;
};

/** Zeitfenster eines Tages, in denen jemand grundsätzlich kann (Minuten seit Mitternacht). */
function dayWindows(weekday: number, hours: WeeklyHours | null, settings: AppSettings): [number, number][] {
  const gStart = hmToMin(settings.dayStart);
  const gEnd = hmToMin(settings.dayEnd);
  const base: [number, number][] =
    hours && settings.features.availabilityHours
      ? (hours[String(weekday)] ?? []).map(([a, b]) => [hmToMin(a), hmToMin(b)] as [number, number])
      : [[0, 1440]];
  return base
    .map(([a, b]) => [Math.max(a, gStart), Math.min(b, gEnd)] as [number, number])
    .filter(([a, b]) => b > a);
}

export async function buildGrid(
  users: GridUser[],
  fromDate: string,
  days: number,
  settings: AppSettings,
  gridMinutes: number,
  opts: { excludeMeetingId?: string } = {},
): Promise<Grid> {
  const startDay = DateTime.fromISO(fromDate, { zone: TZ }).startOf("day");
  const starts: number[] = [];
  const dayIdx: number[] = [];
  const minute: number[] = [];
  const weekday: number[] = [];
  for (let d = 0; d < days; d++) {
    const day = startDay.plus({ days: d });
    const next = day.plus({ days: 1 }).toMillis();
    for (let m = 0; ; m += gridMinutes) {
      const t = day.plus({ minutes: m });
      if (t.toMillis() >= next) break;
      starts.push(t.toMillis());
      dayIdx.push(d);
      minute.push(t.hour * 60 + t.minute);
      weekday.push(day.weekday);
    }
  }
  const endMs = startDay.plus({ days }).toMillis();
  starts.push(endMs);
  const cells = starts.length - 1;

  const blocks = await loadBlocks(
    users.map((u) => u.id),
    new Date(starts[0]),
    new Date(endMs),
    settings,
    opts,
  );

  const levels = new Map<string, Uint8Array>();
  for (const u of users) {
    const arr = new Uint8Array(cells);
    const hours = parseWeeklyHours(u.availability);
    const windowCache = new Map<number, [number, number][]>();
    for (let i = 0; i < cells; i++) {
      let w = windowCache.get(weekday[i]);
      if (!w) {
        w = dayWindows(weekday[i], hours, settings);
        windowCache.set(weekday[i], w);
      }
      const m0 = minute[i];
      const m1 = m0 + gridMinutes;
      const inside = w.some(([a, b]) => m0 >= a && m1 <= b);
      if (!inside) arr[i] = 4;
    }
    for (const b of blocks.get(u.id) ?? []) {
      let lo = 0;
      let hi = cells;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (starts[mid + 1] <= b.start) lo = mid + 1;
        else hi = mid;
      }
      for (let i = lo; i < cells && starts[i] < b.end; i++) {
        if (b.level > arr[i]) arr[i] = b.level;
      }
    }
    levels.set(u.id, arr);
  }
  return { starts, day: dayIdx, minute, levels };
}

export type Suggestion = {
  start: number;
  end: number;
  statuses: Record<string, Status>;
  free: number;
  flexible: number;
  semi: number;
  busy: number;
  score: number;
};

/**
 * Findet zusammenhängende Zeitfenster, in denen sich die Verfügbarkeit der Personen nicht ändert.
 * Fenster kürzer als max(Dauer, Mindestzeit) werden verworfen.
 */
export function findSuggestions(
  grid: Grid,
  userIds: string[],
  durationMin: number,
  minSlotMin: number,
  opts: { limit?: number; notBefore?: number } = {},
): Suggestion[] {
  const need = Math.max(durationMin, minSlotMin) * 60_000;
  const notBefore = opts.notBefore ?? Date.now();
  const cells = grid.starts.length - 1;
  const arrays = userIds.map((id) => grid.levels.get(id)!).filter(Boolean);
  const runs: Suggestion[] = [];

  let runStart = -1;
  let runKey = "";
  const flush = (endIdx: number) => {
    if (runStart < 0) return;
    const start = grid.starts[runStart];
    const end = grid.starts[endIdx];
    if (end - start >= need) {
      const statuses: Record<string, Status> = {};
      let free = 0, flexible = 0, semi = 0, busy = 0;
      userIds.forEach((id, k) => {
        const st = levelToStatus(arrays[k][runStart]);
        statuses[id] = st;
        if (st === "free") free++;
        else if (st === "flexible") flexible++;
        else if (st === "semi") semi++;
        else busy++;
      });
      if (free + flexible + semi > 0) {
        runs.push({ start, end, statuses, free, flexible, semi, busy, score: free * 100 + flexible * 60 + semi * 25 });
      }
    }
    runStart = -1;
  };

  for (let i = 0; i < cells; i++) {
    if (grid.starts[i] < notBefore) {
      flush(i);
      continue;
    }
    const key = arrays.map((a) => Math.min(a[i], 3)).join("");
    const newDay = i > 0 && grid.day[i] !== grid.day[i - 1];
    if (runStart >= 0 && (key !== runKey || newDay)) flush(i);
    if (runStart < 0) {
      runStart = i;
      runKey = key;
    }
  }
  flush(cells);

  runs.sort((a, b) => b.score - a.score || a.start - b.start);
  return runs.slice(0, opts.limit ?? 20);
}

export type Segment = { from: number; to: number; level: Level };

/** Komprimiert die Zellen eines Tages zu Segmenten (für die Tagesansicht). */
export function daySegments(grid: Grid, userId: string, dayIndex: number, gridMinutes: number): Segment[] {
  const arr = grid.levels.get(userId);
  if (!arr) return [];
  const segs: Segment[] = [];
  for (let i = 0; i < arr.length; i++) {
    if (grid.day[i] !== dayIndex) continue;
    const l = arr[i] as Level;
    const m = grid.minute[i];
    const last = segs[segs.length - 1];
    if (last && last.level === l && last.to === m) last.to = m + gridMinutes;
    else segs.push({ from: m, to: m + gridMinutes, level: l });
  }
  return segs;
}
