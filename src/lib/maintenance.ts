import { env } from '../config/env';
import { prisma } from './prisma';

const DAY_MS = 86_400_000;

/** Keeps stored data to the minimum the product needs: expired credentials and old progress events are removed. */
export async function purgeExpiredData() {
  const now = new Date();
  const [refresh, reset, events] = await Promise.all([
    prisma.refreshToken.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: now } },
          { revokedAt: { lt: new Date(now.getTime() - 7 * DAY_MS) } },
        ],
      },
    }),
    prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.progressEvent.deleteMany({
      where: {
        occurredAt: { lt: new Date(now.getTime() - env.PROGRESS_RETENTION_DAYS * DAY_MS) },
      },
    }),
  ]);

  return { refreshTokens: refresh.count, resetTokens: reset.count, progressEvents: events.count };
}