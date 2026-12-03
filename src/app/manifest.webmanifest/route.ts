import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = await getSettings();
  const v = s.logoVersion;
  const manifest = {
    name: s.appName,
    short_name: s.appName.length > 14 ? s.appName.slice(0, 14) : s.appName,
    description: "Wer hat wann Zeit? Treffen planen ohne Ausreden.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f5fb",
    theme_color: "#7c3aed",
    lang: "de",
    icons: [
      { src: `/icon/192?v=${v}`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `/icon/512?v=${v}`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `/icon/512?v=${v}&maskable=1`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-cache" },
  });
}
