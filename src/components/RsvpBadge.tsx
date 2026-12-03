import type { Rsvp } from "@prisma/client";

export const RSVP_META: Record<Rsvp, { label: string; cls: string; emoji: string }> = {
  YES: { label: "Zugesagt", cls: "bg-st-free/15 text-fg border-st-free/50", emoji: "✅" },
  MAYBE: { label: "Vielleicht", cls: "bg-st-flexible/20 text-fg border-st-flexible/60", emoji: "🤔" },
  NO: { label: "Abgesagt", cls: "bg-st-busy/15 text-fg border-st-busy/50", emoji: "❌" },
  PENDING: { label: "Offen", cls: "bg-primary text-primary-fg border-transparent", emoji: "⏳" },
};

export function RsvpBadge({ r }: { r: Rsvp }) {
  const m = RSVP_META[r];
  return <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${m.cls}`}>{m.label}</span>;
}
