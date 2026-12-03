import { DateTime } from "luxon";
export { dt, fmtRange, durationLabel, fmtTime } from "./time";
import { TZ } from "./time";

export function localToDateClient(date: string, time: string): number {
  return DateTime.fromISO(`${date}T${time}`, { zone: TZ }).toMillis();
}
