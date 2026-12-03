"use client";
import { useState } from "react";
import type { Priority } from "@prisma/client";
import { ActionForm, type FormState } from "./ActionForm";
import { SubmitButton } from "./SubmitButton";
import { PRIORITY_META } from "./ui";

export type EventDefaults = {
  title?: string;
  date: string;
  endDate?: string;
  allDay?: boolean;
  startTime?: string;
  endTime?: string;
  priority?: Priority;
  repeatWeeks?: number | null;
  repeatUntil?: string;
};

export function EventForm({
  action,
  defaults,
  showPriority,
  showRepeat,
  submitLabel,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  defaults: EventDefaults;
  showPriority: boolean;
  showRepeat: boolean;
  submitLabel: string;
}) {
  const [allDay, setAllDay] = useState(!!defaults.allDay);
  const [multiDay, setMultiDay] = useState(!!defaults.endDate && defaults.endDate !== defaults.date);
  const [repeat, setRepeat] = useState(String(defaults.repeatWeeks ?? 0));
  return (
    <ActionForm action={action}>
      <div>
        <label className="label" htmlFor="title">Was? (sieht nur du)</label>
        <input className="input" id="title" name="title" defaultValue={defaults.title} placeholder="z. B. Training, Arbeit, Oma" required />
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="allDay" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} />
          Ganztägig
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={multiDay} onChange={(e) => setMultiDay(e.target.checked)} />
          Mehrere Tage
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className={multiDay ? "" : "col-span-2"}>
          <label className="label" htmlFor="date">{multiDay ? "Von (Datum)" : "Datum"}</label>
          <input className="input" id="date" name="date" type="date" defaultValue={defaults.date} required />
        </div>
        {multiDay && (
          <div>
            <label className="label" htmlFor="endDate">Bis (Datum)</label>
            <input className="input" id="endDate" name="endDate" type="date" defaultValue={defaults.endDate ?? defaults.date} required />
          </div>
        )}
        {!allDay && (
          <>
            <div>
              <label className="label" htmlFor="startTime">Beginn</label>
              <input className="input" id="startTime" name="startTime" type="time" defaultValue={defaults.startTime ?? "18:00"} required />
            </div>
            <div>
              <label className="label" htmlFor="endTime">Ende</label>
              <input className="input" id="endTime" name="endTime" type="time" defaultValue={defaults.endTime ?? "20:00"} required />
            </div>
          </>
        )}
      </div>
      {showPriority && (
        <fieldset>
          <legend className="label">Wie fest ist der Termin?</legend>
          <div className="grid grid-cols-2 gap-2">
            {(["FLEXIBLE", "SEMI", "FIXED", "NONE"] as Priority[]).map((p) => (
              <label key={p} className="flex cursor-pointer items-start gap-2 rounded-xl border border-line p-2.5 has-[:checked]:border-primary has-[:checked]:bg-soft">
                <input type="radio" name="priority" value={p} defaultChecked={(defaults.priority ?? "NONE") === p} className="mt-1" />
                <span>
                  <span className="flex items-center gap-1.5 text-sm font-medium">
                    <span className={`h-2.5 w-2.5 rounded-full ${PRIORITY_META[p].cls}`} />
                    {PRIORITY_META[p].label}
                  </span>
                  <span className="block text-xs text-muted">{PRIORITY_META[p].hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {showRepeat && (
        <div className="grid grid-cols-2 gap-3">
          <div className={repeat === "0" ? "col-span-2" : ""}>
            <label className="label" htmlFor="repeatWeeks">Wiederholen</label>
            <select className="input" id="repeatWeeks" name="repeatWeeks" value={repeat} onChange={(e) => setRepeat(e.target.value)}>
              <option value="0">Nicht wiederholen</option>
              <option value="1">Jede Woche</option>
              <option value="2">Alle 2 Wochen</option>
              <option value="3">Alle 3 Wochen</option>
              <option value="4">Alle 4 Wochen</option>
            </select>
          </div>
          {repeat !== "0" && (
            <div>
              <label className="label" htmlFor="repeatUntil">Bis (optional)</label>
              <input className="input" id="repeatUntil" name="repeatUntil" type="date" defaultValue={defaults.repeatUntil} />
            </div>
          )}
        </div>
      )}
      <SubmitButton pendingText="Speichern …">{submitLabel}</SubmitButton>
    </ActionForm>
  );
}
