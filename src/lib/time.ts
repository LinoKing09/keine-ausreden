import { DateTime } from "luxon";

export const TZ = "Europe/Berlin";

export const WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
export const WEEKDAYS_LONG = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

export function dt(d: Date | string | number): DateTime {
  const base =
    d instanceof Date ? DateTime.fromJSDate(d) : typeof d === "number" ? DateTime.fromMillis(d) : DateTime.fromISO(d);
  return base.setZone(TZ).setLocale("de");
}

export function now(): DateTime {
  return DateTime.now().setZone(TZ).setLocale("de");
}

/** "HH:MM" -> Minuten seit Mitternacht ("24:00" = 1440) */
export function hmToMin(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return Math.max(0, Math.min(1440, (h || 0) * 60 + (m || 0)));
}

export function minToHm(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Lokales Datum (yyyy-MM-dd) + Uhrzeit (HH:mm) in Europe/Berlin -> Date */
export function localToDate(date: string, time = "00:00"): Date {
  const d = DateTime.fromISO(`${date}T${time === "24:00" ? "00:00" : time}`, { zone: TZ });
  return (time === "24:00" ? d.plus({ days: 1 }) : d).toJSDate();
}

export function fmtDate(d: Date | string): string {
  return dt(d).toFormat("ccc, d. LLL");
}

export function fmtDateLong(d: Date | string): string {
  return dt(d).toFormat("cccc, d. LLLL yyyy");
}

export function fmtTime(d: Date | string): string {
  return dt(d).toFormat("HH:mm");
}

export function fmtRange(start: Date | string, end: Date | string): string {
  const s = dt(start);
  const e = dt(end);
  if (s.hasSame(e, "day") || (e.hour === 0 && e.minute === 0 && e.minus({ days: 1 }).hasSame(s, "day"))) {
    return `${s.toFormat("ccc, d. LLL")} · ${s.toFormat("HH:mm")}–${e.hour === 0 && e.minute === 0 && !s.hasSame(e, "day") ? "24:00" : e.toFormat("HH:mm")}`;
  }
  return `${s.toFormat("ccc, d. LLL HH:mm")} – ${e.toFormat("ccc, d. LLL HH:mm")}`;
}

export function fmtRelative(d: Date | string): string {
  const x = dt(d);
  if (Math.abs(x.diffNow().as("seconds")) < 60) return "gerade eben";
  return x.toRelative({ locale: "de" }) ?? "";
}

export function durationLabel(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h && m) return `${h} Std. ${m} Min.`;
  if (h) return `${h} Std.`;
  return `${m} Min.`;
}
