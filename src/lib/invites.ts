import "server-only";
import { prisma } from "./db";

export async function findValidInvite(token: string) {
  const inv = await prisma.invite.findUnique({ where: { token } });
  if (!inv || inv.revoked || inv.uses >= inv.maxUses || (inv.expiresAt && inv.expiresAt < new Date())) return null;
  return inv;
}
