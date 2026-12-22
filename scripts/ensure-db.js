// Runs during `npm run build`. On Vercel (where the Neon integration
// provides STORAGE_DATABASE_URL), sync the Prisma schema to the database
// and seed idempotent demo data. Locally / without a real Postgres URL
// this is a no-op so plain builds keep working.
//
// `prisma db push` without --accept-data-loss refuses destructive
// changes, so this cannot silently drop data.
const { execSync } = require("child_process");

const url =
  process.env.STORAGE_DATABASE_URL ||
  process.env.STORAGE_POSTGRES_URL_NON_POOLING ||
  process.env.STORAGE_DATABASE_URL_UNPOOLED ||
  (/^postgres(ql)?:\/\//.test(process.env.DATABASE_URL || "")
    ? process.env.DATABASE_URL
    : null);

if (!process.env.VERCEL || !url) {
  console.log("[ensure-db] Skipping (not on Vercel or no Postgres URL).");
  process.exit(0);
}

const env = { ...process.env, DATABASE_URL: url };
console.log("[ensure-db] Syncing Prisma schema to database...");
execSync("npx prisma db push --skip-generate", { stdio: "inherit", env });
console.log("[ensure-db] Seeding demo data (idempotent)...");
execSync("node prisma/seed.js", { stdio: "inherit", env });
console.log("[ensure-db] Database ready.");
