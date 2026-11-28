import fs from "fs";
import path from "path";
import { execSync } from "child_process";

function readDbUrlFromEnv() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return "";
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    if (trimmed.startsWith("DATABASE_URL=")) {
      return trimmed.slice("DATABASE_URL=".length).trim().replace(/^["']|["']$/g, "");
    }
  }
  return "";
}

const args = process.argv.slice(2);
const cmd = args.join(" ") || "generate";
const dbUrl = readDbUrlFromEnv();
const rootDir = process.cwd();
const pgSchemaPath = path.join(rootDir, "prisma", "schema.prisma");

if (dbUrl.startsWith("file:")) {
  // Local Windows SQLite compatibility while keeping prisma/schema.prisma on PostgreSQL for OCI ARM64
  const localSchemaPath = path.join(rootDir, "prisma", ".schema.local.prisma");
  const raw = fs.readFileSync(pgSchemaPath, "utf8");
  const sqliteSchema = raw.replace(/provider\s*=\s*"postgresql"/, 'provider = "sqlite"');
  fs.writeFileSync(localSchemaPath, sqliteSchema, "utf8");
  console.log(`[prisma-smart] SQLite URL detected -> running: prisma ${cmd} --schema=prisma/.schema.local.prisma`);
  execSync(`npx prisma ${cmd} --schema="${localSchemaPath}"`, { stdio: "inherit" });
} else {
  const effectiveEnv = dbUrl
    ? process.env
    : { ...process.env, DATABASE_URL: "postgresql://portadesign:build@127.0.0.1:5432/portadesign" };
  console.log(`[prisma-smart] PostgreSQL mode -> running: prisma ${cmd}`);
  execSync(`npx prisma ${cmd}`, { stdio: "inherit", env: effectiveEnv });
}
