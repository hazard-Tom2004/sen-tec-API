import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env';
import { PrismaClient } from '../generated/prisma/client';

// pg-connection-string currently treats these modes as verify-full but warns that
// their meaning will change in a future major release. Keep today's verification
// behavior explicit without changing the DATABASE_URL used by Prisma CLI.
function adapterConnectionString(connectionString: string) {
  const url = new URL(connectionString);
  const sslMode = url.searchParams.get('sslmode');
  if (sslMode && ['prefer', 'require', 'verify-ca'].includes(sslMode)) {
    url.searchParams.set('sslmode', 'verify-full');
  }
  return url.toString();
}

export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: adapterConnectionString(env.DATABASE_URL) }),
  transactionOptions: { maxWait: 10_000, timeout: 15_000 },
});

export { Prisma } from '../generated/prisma/client';
