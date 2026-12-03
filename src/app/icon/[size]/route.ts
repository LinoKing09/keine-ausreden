import sharp from "sharp";
import { prisma } from "@/lib/db";
import { LOGO_PRESETS, DEFAULT_PRESET } from "@/lib/logos";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size: raw } = await params;
  const size = Math.min(1024, Math.max(16, parseInt(raw, 10) || 192));
  const url = new URL(req.url);
  const maskable = url.searchParams.get("maskable") === "1";
  const presetOverride = url.searchParams.get("preset");

  const s = await prisma.setting.findUnique({
    where: { id: "app" },
    select: { logoData: true, logoMime: true, logoPreset: true },
  });

  let png: Buffer;
  if (!presetOverride && s?.logoData && s.logoMime) {
    const inner = maskable ? Math.round(size * 0.8) : size;
    const img = await sharp(Buffer.from(s.logoData)).resize(inner, inner, { fit: "cover" }).png().toBuffer();
    png = maskable
      ? await sharp({ create: { width: size, height: size, channels: 4, background: "#ffffff" } })
          .composite([{ input: img, gravity: "center" }])
          .png()
          .toBuffer()
      : img;
  } else {
    const key = presetOverride ?? s?.logoPreset ?? DEFAULT_PRESET;
    const svg = (LOGO_PRESETS[key] ?? LOGO_PRESETS[DEFAULT_PRESET]).svg;
    png = await sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();
  }
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" },
  });
}
