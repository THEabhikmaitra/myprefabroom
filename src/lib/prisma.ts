import { PrismaClient } from "@prisma/client";

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
  // eslint-disable-next-line no-var
  var __sqlitePragmaInit: Promise<void> | undefined;
}

function buildEffectiveDatabaseUrl(rawUrl?: string): string | undefined {
  const url = String(rawUrl || "").trim();
  if (!url) return undefined;
  if (!url.startsWith("file:")) return url;

  const [base, query = ""] = url.split("?");
  const params = new URLSearchParams(query);
  // Single serialized writer connection + 30s lock timeout prevents SQLite pool exhaustion & busy timeouts
  if (!params.has("connection_limit")) params.set("connection_limit", "1");
  if (!params.has("socket_timeout")) params.set("socket_timeout", "30");
  if (!params.has("pool_timeout")) params.set("pool_timeout", "30");
  return `${base}?${params.toString()}`;
}

async function applySqliteResiliencePragmas(client: PrismaClient): Promise<void> {
  try {
    await client.$queryRawUnsafe("PRAGMA journal_mode = WAL;");
    await client.$queryRawUnsafe("PRAGMA synchronous = NORMAL;");
    await client.$queryRawUnsafe("PRAGMA busy_timeout = 30000;");
    await client.$queryRawUnsafe("PRAGMA temp_store = MEMORY;");
  } catch {
    // Non-blocking fallback when running against mock clients or read-only storage
  }
}

const effectiveDbUrl = buildEffectiveDatabaseUrl(process.env.DATABASE_URL);
const isSqlite = Boolean(effectiveDbUrl && effectiveDbUrl.startsWith("file:"));

export const prisma =
  global.prisma ||
  new PrismaClient({
    ...(effectiveDbUrl ? { datasources: { db: { url: effectiveDbUrl } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (isSqlite && !global.__sqlitePragmaInit) {
  global.__sqlitePragmaInit = applySqliteResiliencePragmas(prisma);
}

if (process.env.NODE_ENV !== "production") {
  global.prisma = prisma;
}
