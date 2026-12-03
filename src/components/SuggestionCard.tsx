import type { Status, Suggestion } from "@/lib/availability";
import { fmtRange, durationLabel } from "@/lib/time";
import { Avatar } from "./ui";

const RING: Record<Status, string> = {
  free: "ring-st-free",
  flexible: "ring-st-flexible",
  semi: "ring-st-semi",
  busy: "ring-st-busy opacity-40 grayscale",
};

export function SuggestionSummary({ s, total }: { s: Suggestion; total: number }) {
  if (s.free === total) return <span className="font-semibold text-st-free">Alle {total} können</span>;
  const parts = [`${s.free} von ${total} frei`];
  if (s.flexible) parts.push(`${s.flexible} flexibel`);
  if (s.semi) parts.push(`${s.semi} semi`);
  if (s.busy) parts.push(`${s.busy} können nicht`);
  return <span>{parts.join(" · ")}</span>;
}

export function SuggestionPeople({
  s,
  people,
}: {
  s: Suggestion;
  people: { id: string; name: string; color: string }[];
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {people.map((p) => (
        <span key={p.id} className={`rounded-full ring-2 ring-offset-1 ring-offset-card ${RING[s.statuses[p.id] ?? "busy"]}`}>
          <Avatar name={p.name} color={p.color} size="sm" />
        </span>
      ))}
    </div>
  );
}

export function SuggestionRow({ s, people }: { s: Suggestion; people: { id: string; name: string; color: string }[] }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <div className="font-semibold">{fmtRange(new Date(s.start), new Date(s.end))}</div>
        <div className="shrink-0 text-xs text-muted">{durationLabel(Math.round((s.end - s.start) / 60000))}</div>
      </div>
      <div className="text-sm text-muted"><SuggestionSummary s={s} total={people.length} /></div>
      <SuggestionPeople s={s} people={people} />
    </div>
  );
}
