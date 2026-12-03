"use client";
import { useOptimistic, useState, useTransition } from "react";
import type { Priority } from "@prisma/client";
import { setPriorityAction } from "@/app/actions/me";
import { PRIORITY_META } from "./ui";

const ORDER: Priority[] = ["FLEXIBLE", "SEMI", "FIXED", "NONE"];

export function PrioritySelect({ id, value, series, defaultSeries }: { id: string; value: Priority; series?: boolean; defaultSeries?: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(value);
  const [wholeSeries, setWholeSeries] = useState(!!defaultSeries);
  const [, start] = useTransition();
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1">
        {ORDER.map((p) => {
          const active = optimistic === p;
          return (
            <button
              key={p}
              type="button"
              onClick={() =>
                start(async () => {
                  setOptimistic(p);
                  await setPriorityAction(id, p, wholeSeries);
                })
              }
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                active ? `${PRIORITY_META[p].cls} border-transparent` : "border-line text-muted"
              }`}
            >
              {PRIORITY_META[p].label}
            </button>
          );
        })}
      </div>
      {series && (
        <label className="flex items-center gap-1.5 text-xs text-muted">
          <input type="checkbox" checked={wholeSeries} onChange={(e) => setWholeSeries(e.target.checked)} />
          Für alle Termine dieser Serie übernehmen
        </label>
      )}
    </div>
  );
}
