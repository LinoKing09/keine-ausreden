import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icons";
import type { Status } from "@/lib/availability";

export function PageHeader({
  title,
  back,
  action,
  subtitle,
}: {
  title: string;
  back?: string;
  action?: ReactNode;
  subtitle?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-start gap-2">
      {back && (
        <Link href={back} className="-ml-2 mt-0.5 rounded-full p-2 text-muted hover:bg-soft" aria-label="Zurück">
          <Icon name="back" />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="h1 break-words">{title}</h1>
        {subtitle && <div className="mt-0.5 text-sm text-muted">{subtitle}</div>}
      </div>
      {action}
    </div>
  );
}

export function Avatar({ name, color, size = "md" }: { name: string; color: string; size?: "sm" | "md" | "lg" }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  const cls = size === "sm" ? "h-6 w-6 text-[10px]" : size === "lg" ? "h-12 w-12 text-base" : "h-9 w-9 text-xs";
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white ${cls}`}
      style={{ background: color }}
      title={name}
    >
      {initials || "?"}
    </span>
  );
}

export const STATUS_META: Record<Status, { label: string; cls: string }> = {
  free: { label: "frei", cls: "bg-st-free" },
  flexible: { label: "flexibel belegt", cls: "bg-st-flexible" },
  semi: { label: "semi-flexibel belegt", cls: "bg-st-semi" },
  busy: { label: "keine Zeit", cls: "bg-st-busy" },
};

export const PRIORITY_META = {
  FLEXIBLE: { label: "Flexibel", short: "flexibel", cls: "bg-st-flexible text-black", hint: "Kann ich gut verschieben" },
  SEMI: { label: "Semi-flexibel", short: "semi", cls: "bg-st-semi text-black", hint: "Nur wenn es wichtig ist" },
  FIXED: { label: "Fest", short: "fest", cls: "bg-st-busy text-white", hint: "Lässt sich nicht verschieben" },
  NONE: { label: "Unkategorisiert", short: "–", cls: "bg-st-off text-fg", hint: "Zählt wie fest" },
} as const;

export function EmptyState({ icon, title, children }: { icon: Parameters<typeof Icon>[0]["name"]; title: string; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 py-8 text-center">
      <span className="rounded-full bg-soft p-3 text-primary">
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <div className="font-semibold">{title}</div>
      {children && <div className="text-sm text-muted">{children}</div>}
    </div>
  );
}

export function ListLink({ href, children, right }: { href: string; children: ReactNode; right?: ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-3 px-4 py-3 hover:bg-soft">
      <div className="min-w-0 flex-1">{children}</div>
      {right}
      <Icon name="chevron" className="h-4 w-4 shrink-0 text-muted" />
    </Link>
  );
}

export function Notice({ kind = "info", children }: { kind?: "info" | "error" | "success"; children: ReactNode }) {
  const cls =
    kind === "error"
      ? "border-danger/30 bg-danger/10 text-danger"
      : kind === "success"
        ? "border-st-free/40 bg-st-free/10 text-fg"
        : "border-primary/25 bg-soft text-fg";
  return <div className={`rounded-xl border px-3 py-2 text-sm ${cls}`}>{children}</div>;
}
