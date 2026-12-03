import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getSettings } from "@/lib/settings";
import { ServiceWorker } from "@/components/ServiceWorker";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  const v = s.logoVersion;
  return {
    title: s.appName,
    description: "Wer hat wann Zeit? Treffen planen ohne Ausreden.",
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, title: s.appName, statusBarStyle: "default" },
    icons: {
      icon: [{ url: `/icon/192?v=${v}`, sizes: "192x192", type: "image/png" }],
      apple: [{ url: `/icon/180?v=${v}`, sizes: "180x180" }],
    },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f5fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0d17" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body className="font-sans antialiased">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
