import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { prisma } from "@/lib/db";
import { BottomNav, type NavItem } from "@/components/BottomNav";
import { Icon } from "@/components/icons";
import { Avatar } from "@/components/ui";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const s = await getSettings();
  const f = s.features;

  const pending = f.meetings
    ? await prisma.meetingInvite.count({
        where: { userId: user.id, response: "PENDING", meeting: { status: "PLANNED", end: { gt: new Date() } } },
      })
    : 0;

  const items: NavItem[] = [{ href: "/", label: "Start", icon: "home" }];
  if (f.groupOverview) items.push({ href: "/zeit", label: "Wer kann?", icon: "clock" });
  if (f.meetings) items.push({ href: "/treffen", label: "Treffen", icon: "calendar", badge: pending });
  if (f.polls || f.posts) items.push({ href: "/board", label: "Board", icon: "board" });
  items.push({ href: "/ich", label: "Ich", icon: "user" });

  return (
    <div className="min-h-dvh">
      <header className="pt-safe sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-2.5">
          <Link href="/" className="flex min-w-0 flex-1 items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/icon/96?v=${s.logoVersion}`} alt="" className="h-8 w-8 rounded-[22%]" />
            <span className="truncate font-bold tracking-tight">{s.appName}</span>
          </Link>
          {user.isAdmin && (
            <Link href="/admin" className="rounded-full p-2 text-muted hover:bg-soft" aria-label="Admin-Panel">
              <Icon name="shield" />
            </Link>
          )}
          <Link href="/ich" aria-label="Profil">
            <Avatar name={user.name} color={user.color} />
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 pb-28 pt-4">{children}</main>
      <BottomNav items={items} />
    </div>
  );
}
