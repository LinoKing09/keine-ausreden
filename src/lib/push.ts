import "server-only";
import webpush from "web-push";
import { prisma } from "./db";
import { getSettings } from "./settings";

export type NotifyCategory = "meetings" | "polls" | "posts" | "comments" | "reminders";

export const NOTIFY_CATEGORIES: { key: NotifyCategory; label: string }[] = [
  { key: "meetings", label: "Einladungen & Antworten zu Treffen" },
  { key: "polls", label: "Neue Umfragen" },
  { key: "posts", label: "Neue Infos" },
  { key: "comments", label: "Kommentare" },
  { key: "reminders", label: "Erinnerungen" },
];

export function resolvePrefs(v: unknown): Record<NotifyCategory, boolean> {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return Object.fromEntries(NOTIFY_CATEGORIES.map((c) => [c.key, o[c.key] !== false])) as Record<NotifyCategory, boolean>;
}

let configured: boolean | null = null;
function configure(): boolean {
  if (configured !== null) return configured;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (configured = false);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", pub, priv);
  return (configured = true);
}

export function pushConfigured(): boolean {
  return !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

export async function notify(
  userIds: string[],
  category: NotifyCategory,
  payload: { title: string; body: string; url: string },
): Promise<void> {
  try {
    const settings = await getSettings();
    if (!settings.features.push || !configure() || !userIds.length) return;
    if (category === "reminders" && !settings.features.reminders) return;
    const users = await prisma.user.findMany({
      where: { id: { in: [...new Set(userIds)] }, blocked: false },
      select: { id: true, notifyPrefs: true, pushSubs: true },
    });
    const body = JSON.stringify(payload);
    const jobs: Promise<unknown>[] = [];
    for (const u of users) {
      if (!resolvePrefs(u.notifyPrefs)[category]) continue;
      for (const s of u.pushSubs) {
        jobs.push(
          webpush
            .sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, { TTL: 86400 })
            .catch(async (err: { statusCode?: number }) => {
              if (err?.statusCode === 404 || err?.statusCode === 410) {
                await prisma.pushSubscription.deleteMany({ where: { endpoint: s.endpoint } });
              }
            }),
        );
      }
    }
    await Promise.allSettled(jobs);
  } catch (e) {
    console.error("Push fehlgeschlagen", e);
  }
}
