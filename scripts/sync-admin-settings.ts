import fs from "fs";
import path from "path";

function loadDotEnvIfPresent(): void {
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

async function main(): Promise<void> {
  loadDotEnvIfPresent();

  const [{ prisma }, { collectLocalCatalogAssets, pushAdminSyncEvent, resolveAdminSyncUrl }] =
    await Promise.all([import("../src/lib/prisma"), import("../src/lib/adminSync")]);

  try {
    const targetUrl = resolveAdminSyncUrl();
    if (!targetUrl) {
      throw new Error("LIVE_SYNC_URL or LIVE_ADMIN_SYNC_URL is not configured in .env");
    }

    const [siteSeoConfig, logisticsDefaults, elements, attributes, presets, challenges] =
      await Promise.all([
        prisma.siteSeoConfig.findUnique({ where: { id: "singleton" } }),
        prisma.logisticsDefaults.findUnique({ where: { id: "singleton" } }),
        prisma.masterElement.findMany(),
        prisma.masterAttribute.findMany(),
        prisma.roomPreset.findMany(),
        prisma.designChallenge.findMany(),
      ]);

    const assets = collectLocalCatalogAssets([
      ...elements.flatMap((e) => [e.iconUrl, e.imageUrl]),
      ...attributes.flatMap((a) => [a.iconUrl, a.textureUrl]),
      ...presets.map((p) => p.thumbUrl),
      ...challenges.map((c) => c.badgeIconUrl),
    ]);

    const res = await pushAdminSyncEvent(
      {
        type: "FULL_ADMIN_SNAPSHOT",
        siteSeoConfig,
        logisticsDefaults,
        elements,
        attributes,
        presets,
        challenges,
        assets,
      },
      { force: true }
    );

    if (!res.liveSynced) {
      throw new Error(res.liveSyncError || "Admin snapshot sync failed");
    }

    console.log(
      `Synced live admin snapshot to ${targetUrl}: siteSeo=${Boolean(siteSeoConfig)}, logistics=${Boolean(logisticsDefaults)}, elements=${elements.length}, attrs=${attributes.length}, presets=${presets.length}, challenges=${challenges.length}, assets=${assets.length}`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("admin:sync-live failed:", err?.message || err);
  process.exit(1);
});
