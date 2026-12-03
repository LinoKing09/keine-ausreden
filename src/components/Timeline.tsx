import type { Segment } from "@/lib/availability";
import { minToHm } from "@/lib/time";
import { Avatar } from "./ui";

const LEVEL_CLS = ["bg-st-free", "bg-st-flexible", "bg-st-semi", "bg-st-busy", "off-stripes bg-transparent"];
const LEVEL_LABEL = ["frei", "flexibel belegt", "semi-flexibel belegt", "fest belegt", "nicht verfügbar"];

export type TimelineRow = { id: string; name: string; color: string; segments: Segment[]; isMe?: boolean };

export function Timeline({ rows, fromMin, toMin, nowMin }: { rows: TimelineRow[]; fromMin: number; toMin: number; nowMin?: number }) {
  const span = toMin - fromMin;
  const ticks: number[] = [];
  for (let m = Math.ceil(fromMin / 180) * 180; m <= toMin; m += 180) ticks.push(m);
  const pct = (m: number) => ((Math.min(Math.max(m, fromMin), toMin) - fromMin) / span) * 100;
  return (
    <div className="card space-y-2.5 px-3">
      <div className="relative ml-[4.5rem] h-4 text-[10px] text-muted">
        {ticks.map((t) => (
          <span key={t} className="absolute -translate-x-1/2 tabular-nums" style={{ left: `${pct(t)}%` }}>
            {minToHm(t).replace(":00", "")}
          </span>
        ))}
      </div>
      {rows.map((r) => (
        <div key={r.id} className="flex items-center gap-2">
          <div className="flex w-16 shrink-0 items-center gap-1.5">
            <Avatar name={r.name} color={r.color} size="sm" />
            <span className={`truncate text-xs ${r.isMe ? "font-bold" : ""}`}>{r.isMe ? "Ich" : r.name.split(" ")[0]}</span>
          </div>
          <div className="relative h-7 flex-1 overflow-hidden rounded-lg bg-st-off/40">
            {r.segments
              .filter((s) => s.to > fromMin && s.from < toMin)
              .map((s, i) => (
                <div
                  key={i}
                  className={`absolute inset-y-0 ${LEVEL_CLS[s.level]}`}
                  style={{ left: `${pct(s.from)}%`, width: `${pct(s.to) - pct(s.from)}%` }}
                  title={`${minToHm(s.from)}–${minToHm(s.to)}: ${LEVEL_LABEL[s.level]}`}
                />
              ))}
            {ticks.map((t) => (
              <div key={t} className="absolute inset-y-0 w-px bg-bg/60" style={{ left: `${pct(t)}%` }} />
            ))}
            {nowMin !== undefined && nowMin > fromMin && nowMin < toMin && (
              <div className="absolute inset-y-0 w-0.5 bg-fg" style={{ left: `${pct(nowMin)}%` }} />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Legend({ priorities }: { priorities: boolean }) {
  const items = priorities ? [0, 1, 2, 3, 4] : [0, 3, 4];
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
      {items.map((l) => (
        <span key={l} className="flex items-center gap-1">
          <span className={`inline-block h-3 w-3 rounded ${LEVEL_CLS[l]} ${l === 4 ? "border border-line" : ""}`} />
          {priorities || l !== 3 ? LEVEL_LABEL[l] : "belegt"}
        </span>
      ))}
    </div>
  );
}
