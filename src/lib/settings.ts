import { cache } from "react";
import { prisma } from "./db";
import { resolveFeatures, type FeatureFlags } from "./features";

export type AppSettings = {
  appName: string;
  minSlotMinutes: number;
  gridMinutes: number;
  dayStart: string;
  dayEnd: string;
  features: FeatureFlags;
  hasCustomLogo: boolean;
  logoPreset: string;
  logoVersion: number;
};

export const getSettings = cache(async (): Promise<AppSettings> => {
  const s = await prisma.setting.upsert({
    where: { id: "app" },
    create: { id: "app" },
    update: {},
    select: {
      appName: true,
      minSlotMinutes: true,
      gridMinutes: true,
      dayStart: true,
      dayEnd: true,
      features: true,
      logoMime: true,
      logoPreset: true,
      updatedAt: true,
    },
  });
  return {
    appName: s.appName,
    minSlotMinutes: s.minSlotMinutes,
    gridMinutes: s.gridMinutes,
    dayStart: s.dayStart,
    dayEnd: s.dayEnd,
    features: resolveFeatures(s.features),
    hasCustomLogo: !!s.logoMime,
    logoPreset: s.logoPreset ?? "bubble",
    logoVersion: s.updatedAt.getTime(),
  };
});
