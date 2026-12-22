import { PrismaClient } from "@prisma/client";

// Vercel's Neon integration may create the connection string under a
// prefixed name (e.g. STORAGE_DATABASE_URL when the connection name is
// "STORAGE"). Prisma reads DATABASE_URL, so map the prefixed variable
// across when DATABASE_URL is missing or still a placeholder.
const dbUrl = process.env.DATABASE_URL;
const isPlaceholder =
  !dbUrl ||
  !/^postgres(ql)?:\/\//.test(dbUrl) ||
  /@(localhost|127\.0\.0\.1)[:/]/.test(dbUrl);
if (isPlaceholder) {
  const fallback =
    process.env.STORAGE_DATABASE_URL ||
    process.env.STORAGE_POSTGRES_PRISMA_URL ||
    process.env.STORAGE_POSTGRES_URL;
  if (fallback) process.env.DATABASE_URL = fallback;
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
