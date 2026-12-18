import { app } from "./app";
import { env } from "./config/env";
import { logger } from "./lib/logger";
import { purgeExpiredData } from "./lib/maintenance";
import { prisma } from "./lib/prisma";

const DAY_MS = 24 * 60 * 60 * 1000;

const purge = () =>
  purgeExpiredData().catch((err) =>
    logger.error({ err }, "Scheduled cleanup failed"),
  );

async function main() {
  // Wakes a suspended Neon compute and fails fast on a bad DATABASE_URL, before any traffic arrives.
  await prisma.$queryRaw`SELECT 1`;
  logger.info("Connected to db");

  const server = app.listen(env.PORT, () =>
    logger.info(`API listening on port ${env.PORT}`),
  );

  const firstPurge = setTimeout(() => {
    void purge();
    cleanup = setInterval(purge, DAY_MS);
    cleanup.unref();
  }, 30_000);
  firstPurge.unref();
  let cleanup: NodeJS.Timeout | undefined;

  function shutdown(signal: string) {
    logger.info(`${signal} received, shutting down`);
    clearTimeout(firstPurge);
    clearInterval(cleanup);
    setTimeout(() => process.exit(1), 10_000).unref();
    server.close(() => {
      prisma.$disconnect().finally(() => process.exit(0));
    });
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main().catch((err) => {
  logger.error({ err }, "Failed to start");
  process.exit(1);
});
