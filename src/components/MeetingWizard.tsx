"use client";
import { useMemo, useState, useTransition } from "react";
import type { Suggestion } from "@/lib/availability";
import { getSuggestionsAction, createMeetingAction, rescheduleMeetingAction } from "@/app/actions/meetings";
import { dt, fmtRange, localToDateClient, durationLabel } from "@/lib/time-client";
import { SuggestionRow } from "./SuggestionCard";
import { Avatar, Notice } from "./ui";
import { Icon } from "./icons";

type Person = { id: string; name: string; color: string };

const DURATIONS = [30, 60, 90, 120, 180, 240, 300, 480];

export function MeetingWizard({
  people,
  meId,
  fromDate,
  mode,
  meetingId,
  preselected,
  defaultDuration,
}: {
  people: Person[];
  meId: string;
  fromDate: string;
  mode: "create" | "reschedule";
  meetingId?: string;
  preselected?: string[];
  defaultDuration?: number;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set(preselected ?? []));
  const [duration, setDuration] = useState(defaultDuration ?? 120);
  const [from, setFrom] = useState(fromDate);
  const [days, setDays] = useState(14);
  const [result, setResult] = useState<Suggestion[] | null>(null);
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const [chosen, setChosen] = useState<{ start: number; end: number } | null>(null);
  const [manual, setManual] = useState(false);
  const [manualDate, setManualDate] = useState(fromDate);
  const [manualTime, setManualTime] = useState("19:00");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const others = people.filter((p) => p.id !== meId);
  const me = people.find((p) => p.id === meId)!;
  const involved = useMemo(() => [me, ...others.filter((p) => selected.has(p.id))], [me, others, selected]);

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
    setResult(null);
    setChosen(null);
  };

  const search = () =>
    start(async () => {
      setError("");
      setChosen(null);
      setOpenIdx(null);
      if (selected.size === 0) return setError("Wähle mindestens eine Person aus.");
      const res = await getSuggestionsAction({
        userIds: [...selected],
        fromDate: from,
        days,
        durationMin: duration,
        excludeMeetingId: meetingId,
      });
      if ("error" in res) return setError(res.error);
      setResult(res.suggestions);
    });

  const submit = () =>
    start(async () => {
      setError("");
      if (!chosen) return setError("Wähle zuerst eine Zeit aus.");
      if (mode === "create") {
        if (!title.trim()) return setError("Bitte gib dem Treffen einen Titel.");
        const res = await createMeetingAction({
          title,
          description,
          location,
          start: chosen.start,
          end: chosen.end,
          userIds: [...selected],
        });
        if (res?.error) setError(res.error);
      } else {
        const res = await rescheduleMeetingAction({ meetingId: meetingId!, start: chosen.start, end: chosen.end });
        if (res?.error) setError(res.error);
      }
    });

  const startOptions = (s: Suggestion) => {
    const opts: number[] = [];
    const step = 30 * 60_000;
    for (let t = s.start; t + duration * 60_000 <= s.end; t += step) opts.push(t);
    return opts;
  };

  return (
    <div className="space-y-4">
      {mode === "create" && (
        <section className="card space-y-3">
          <h2 className="h2">1. Worum geht&apos;s?</h2>
          <input className="input" placeholder="Titel, z. B. Spieleabend 🎲" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
          <input className="input" placeholder="Ort (optional)" value={location} onChange={(e) => setLocation(e.target.value)} />
          <textarea className="input min-h-20" placeholder="Beschreibung (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
        </section>
      )}

      <section className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="h2">{mode === "create" ? "2. Wer soll kommen?" : "Wer ist dabei?"}</h2>
          {mode === "create" && (
            <button
              type="button"
              className="text-sm font-medium text-primary"
              onClick={() => {
                setSelected(selected.size === others.length ? new Set() : new Set(others.map((p) => p.id)));
                setResult(null);
              }}
            >
              {selected.size === others.length ? "Keine" : "Alle"}
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="chip border-primary bg-soft">
            <Avatar name={me.name} color={me.color} size="sm" /> Ich
          </span>
          {others.map((p) => {
            const on = selected.has(p.id);
            return (
              <button
                key={p.id}
                type="button"
                disabled={mode === "reschedule"}
                onClick={() => toggle(p.id)}
                className={`chip transition ${on ? "border-primary bg-soft" : "opacity-60"} ${mode === "reschedule" && !on ? "hidden" : ""}`}
              >
                <Avatar name={p.name} color={p.color} size="sm" /> {p.name}
                {on && <Icon name="check" className="h-3.5 w-3.5 text-primary" />}
              </button>
            );
          })}
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="h2">{mode === "create" ? "3. Wann ungefähr?" : "Neue Zeit finden"}</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Dauer</label>
            <select className="input" value={duration} onChange={(e) => { setDuration(+e.target.value); setResult(null); }}>
              {DURATIONS.map((d) => (
                <option key={d} value={d}>{durationLabel(d)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Zeitraum</label>
            <select className="input" value={days} onChange={(e) => { setDays(+e.target.value); setResult(null); }}>
              <option value={3}>3 Tage</option>
              <option value={7}>1 Woche</option>
              <option value={14}>2 Wochen</option>
              <option value={30}>1 Monat</option>
              <option value={60}>2 Monate</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="label">Ab</label>
            <input className="input" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setResult(null); }} />
          </div>
        </div>
        <button type="button" className="btn btn-primary w-full" onClick={search} disabled={pending}>
          <Icon name="sparkle" /> {pending && !result ? "Suche …" : "Passende Zeiten finden"}
        </button>
      </section>

      {error && <Notice kind="error">{error}</Notice>}

      {result && (
        <section className="space-y-2">
          <h2 className="h2">Vorschläge</h2>
          {result.length === 0 ? (
            <Notice>Keine passende Lücke gefunden. Versuch einen längeren Zeitraum, eine kürzere Dauer oder wähle unten selbst eine Zeit.</Notice>
          ) : (
            <div className="card divide-y divide-line p-0">
              {result.map((s, i) => {
                const open = openIdx === i;
                const opts = startOptions(s);
                return (
                  <div key={s.start} className={open ? "bg-soft" : ""}>
                    <button type="button" className="w-full px-4 py-3 text-left" onClick={() => {
                      setOpenIdx(open ? null : i);
                      setManual(false);
                      setChosen(open ? null : { start: opts[0], end: opts[0] + duration * 60_000 });
                    }}>
                      <SuggestionRow s={s} people={involved} />
                    </button>
                    {open && (
                      <div className="space-y-2 px-4 pb-3">
                        <label className="label">Beginn wählen</label>
                        <select
                          className="input"
                          value={chosen?.start ?? opts[0]}
                          onChange={(e) => setChosen({ start: +e.target.value, end: +e.target.value + duration * 60_000 })}
                        >
                          {opts.map((t) => (
                            <option key={t} value={t}>
                              {dt(t).toFormat("HH:mm")} – {dt(t + duration * 60_000).toFormat("HH:mm")}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          <button type="button" className="btn btn-ghost w-full" onClick={() => { setManual(!manual); setOpenIdx(null); setChosen(null); }}>
            {manual ? "Doch aus den Vorschlägen wählen" : "Andere Zeit selbst wählen"}
          </button>
          {manual && (
            <div className="card grid grid-cols-2 gap-3">
              <div>
                <label className="label">Datum</label>
                <input className="input" type="date" value={manualDate} onChange={(e) => setManualDate(e.target.value)} />
              </div>
              <div>
                <label className="label">Beginn</label>
                <input className="input" type="time" value={manualTime} onChange={(e) => setManualTime(e.target.value)} />
              </div>
              <button
                type="button"
                className="btn btn-secondary col-span-2"
                onClick={() => {
                  const st = localToDateClient(manualDate, manualTime);
                  setChosen({ start: st, end: st + duration * 60_000 });
                }}
              >
                Diese Zeit übernehmen
              </button>
            </div>
          )}
        </section>
      )}

      {chosen && (
        <section className="card sticky bottom-24 z-10 space-y-3 border-primary shadow-lg">
          <div className="text-sm text-muted">Gewählte Zeit</div>
          <div className="font-semibold">{fmtRange(new Date(chosen.start), new Date(chosen.end))}</div>
          <button type="button" className="btn btn-primary w-full" onClick={submit} disabled={pending}>
            {pending ? "Speichern …" : mode === "create" ? `Treffen erstellen & ${selected.size} einladen` : "Neue Zeit speichern & alle benachrichtigen"}
          </button>
        </section>
      )}
    </div>
  );
}
