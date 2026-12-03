"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Mitglieder" },
  { href: "/admin/einladungen", label: "Einladungen" },
  { href: "/admin/funktionen", label: "Funktionen" },
  { href: "/admin/einstellungen", label: "Einstellungen" },
];

export function AdminTabs() {
  const path = usePathname();
  return (
    <div className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4">
      {TABS.map((t) => {
        const active = t.href === "/admin" ? path === "/admin" : path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium ${
              active ? "border-primary bg-primary text-primary-fg" : "border-line bg-card text-muted"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
