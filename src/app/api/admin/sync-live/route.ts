import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  ALLOWED_SYNC_ASSET_BUCKETS,
  AdminSyncEvent,
  SyncAssetFile,
  verifyHmacSignature,
} from "@/lib/adminSync";
import { writePublicSiteSeoBundle } from "@/lib/seoEngine/siteConfigReader";

function persistSyncedAssets(assets?: SyncAssetFile[]): number {
  if (!Array.isArray(assets) || assets.length === 0) return 0;
  const catalogRoot = path.resolve(process.cwd(), "public", "uploads", "catalog");
  let written = 0;

  for (const asset of assets) {
    if (!asset?.relPath || !asset?.base64) continue;
    const match = String(asset.relPath)
      .trim()
      .match(/^([a-z0-9_-]+)\/([a-zA-Z0-9._-]+)$/i);
    if (!match) continue;
    const bucket = match[1].toLowerCase();
    const filename = match[2];
    if (!ALLOWED_SYNC_ASSET_BUCKETS.has(bucket)) continue;

    const buf = Buffer.from(String(asset.base64), "base64");
    if (buf.length === 0 || buf.length > 2 * 1024 * 1024) continue;

    const bucketDir = path.resolve(catalogRoot, bucket);
    const fullPath = path.resolve(bucketDir, filename);
    if (!fullPath.startsWith(catalogRoot + path.sep)) continue;

    if (!fs.existsSync(bucketDir)) {
      fs.mkdirSync(bucketDir, { recursive: true });
    }
    fs.writeFileSync(fullPath, buf);
    written++;
  }
  return written;
}

async function applySiteSeoConfig(cfg: any): Promise<void> {
  if (!cfg) return;
  const siteUrl = String(cfg.siteUrl || "https://myprefabroom.com").trim().replace(/\/$/, "");
  const headerHtml = String(cfg.headerHtml || "");
  const bodyTopHtml = String(cfg.bodyTopHtml || "");
  const footerHtml = String(cfg.footerHtml || "");
  const customGlobalSchemaJson = String(cfg.customGlobalSchemaJson || "");
  const indexNowKey = String(cfg.indexNowKey || "8c4f1d9b3a724e6c9a15d0b4f82e7a31");
  const llmsSummaryNote = String(cfg.llmsSummaryNote || "");

  const updateData: Record<string, any> = {
    siteUrl,
    headerHtml,
    bodyTopHtml,
    footerHtml,
    customGlobalSchemaJson,
    indexNowKey,
    llmsSummaryNote,
  };
  if (typeof cfg.googleServiceAcctJson === "string") {
    updateData.googleServiceAcctJson = cfg.googleServiceAcctJson;
  }

  await prisma.siteSeoConfig.upsert({
    where: { id: "singleton" },
    create: {
      id: "singleton",
      siteUrl,
      headerHtml,
      bodyTopHtml,
      footerHtml,
      customGlobalSchemaJson,
      indexNowKey,
      llmsSummaryNote,
      googleServiceAcctJson:
        typeof cfg.googleServiceAcctJson === "string" ? cfg.googleServiceAcctJson : "",
    },
    update: updateData,
  });

  writePublicSiteSeoBundle({
    siteUrl,
    headerHtml,
    bodyTopHtml,
    footerHtml,
    customGlobalSchemaJson,
    indexNowKey,
    llmsSummaryNote,
  });

  revalidatePath("/", "layout");
  revalidatePath("/llms.txt");
  revalidatePath("/ai.txt");
  revalidatePath("/feed.xml");
  revalidatePath("/indexnow-key.txt");
  revalidatePath("/robots.txt");
  revalidatePath("/sitemap.xml");
}

const LOGISTICS_NUMERIC_FIELDS = [
  "gstRatePct",
  "transportPerKm20ft",
  "transportPerKm40ft",
  "craneGroundFee",
  "craneTerraceFee",
  "knockDownPerKm",
  "knockDownAssemblyFee",
  "foundationGroundFee",
  "foundationUpperFee",
  "puf50mmCost",
  "flyRoofCanopyPrice",
  "defaultRefurbDiscount",
  "defaultUsedWwtDiscount",
  "minBidAmount",
  "maxBidAmount",
];

async function applyLogisticsDefaults(defaults: Record<string, any> | null | undefined): Promise<void> {
  if (!defaults) return;
  const data: Record<string, number> = {};
  for (const field of LOGISTICS_NUMERIC_FIELDS) {
    if (defaults[field] !== undefined && Number.isFinite(Number(defaults[field]))) {
      data[field] = Math.max(0, Number(defaults[field]));
    }
  }
  await prisma.logisticsDefaults.upsert({
    where: { id: "singleton" },
    update: data,
    create: { id: "singleton", ...data },
  });
  revalidatePath("/");
  revalidatePath("/api/catalog");
}

async function upsertElements(items: any[]): Promise<void> {
  for (const item of items) {
    const code = String(item?.code || "").trim().toUpperCase();
    if (!code || !item?.name) continue;
    const data = {
      category: String(item.category || "EQUIPMENT").toUpperCase(),
      subCategory: item.subCategory ? String(item.subCategory).toUpperCase() : "INTERIOR",
      name: String(item.name).trim(),
      friendlyName: String(item.friendlyName || item.name).trim(),
      description: item.description ?? null,
      mountZone: String(item.mountZone || "FLOOR_INTERIOR").toUpperCase(),
      dimensionsJson: String(item.dimensionsJson || JSON.stringify({ width: 1, height: 1, depth: 1 })),
      baseCost: Math.max(0, Number(item.baseCost) || 0),
      optionsJson: String(item.optionsJson || "{}"),
      threeConfigJson: String(item.threeConfigJson || JSON.stringify({ primitives: [] })),
      iconUrl: item.iconUrl ?? null,
      imageUrl: item.imageUrl ?? null,
      isActive: item.isActive !== undefined ? Boolean(item.isActive) : true,
      sortOrder: Number(item.sortOrder) || 100,
    };
    await prisma.masterElement.upsert({
      where: { code },
      update: data,
      create: { code, ...data },
    });
  }
  revalidatePath("/");
  revalidatePath("/api/catalog");
}

async function upsertAttributes(items: any[]): Promise<void> {
  for (const item of items) {
    const code = String(item?.code || "").trim().toUpperCase();
    if (!code || !item?.name) continue;
    const data = {
      category: String(item.category || "WALL_FINISH").toUpperCase(),
      name: String(item.name).trim(),
      friendlyName: String(item.friendlyName || item.name).trim(),
      brand: item.brand ?? null,
      specsJson: String(item.specsJson || "{}"),
      shaderJson: String(
        item.shaderJson || JSON.stringify({ color: "#475569", roughness: 0.45, metalness: 0.2 })
      ),
      costModifier: Number(item.costModifier) || 0,
      iconUrl: item.iconUrl ?? null,
      textureUrl: item.textureUrl ?? null,
      isActive: item.isActive !== undefined ? Boolean(item.isActive) : true,
      sortOrder: Number(item.sortOrder) || 100,
    };
    await prisma.masterAttribute.upsert({
      where: { code },
      update: data,
      create: { code, ...data },
    });
  }
  revalidatePath("/");
  revalidatePath("/api/catalog");
}

async function upsertPresets(items: any[]): Promise<void> {
  for (const item of items) {
    const code = String(item?.code || "").trim().toLowerCase();
    if (!code || !item?.title) continue;
    const data = {
      title: String(item.title).trim(),
      subtitle: String(item.subtitle || "Custom modular room configuration").trim(),
      sizeLabel: String(item.sizeLabel || "160 sq.ft (20x8 ft)").trim(),
      approxPriceLabel: String(item.approxPriceLabel || "~₹3.5L").trim(),
      badge: item.badge ?? null,
      iconName: item.iconName ?? "Home",
      thumbUrl: item.thumbUrl ?? null,
      environment: String(item.environment || "forest"),
      targetBudget: Number(item.targetBudget) || 380000,
      sceneJson: String(item.sceneJson || JSON.stringify({ cabins: [], equipment: [] })),
      isActive: item.isActive !== undefined ? Boolean(item.isActive) : true,
      sortOrder: Number(item.sortOrder) || 10,
    };
    await prisma.roomPreset.upsert({
      where: { code },
      update: data,
      create: { code, ...data },
    });
  }
  revalidatePath("/");
  revalidatePath("/api/catalog");
}

async function upsertChallenges(items: any[]): Promise<void> {
  for (const item of items) {
    const code = String(item?.code || "").trim().toUpperCase();
    if (!code || !item?.title) continue;
    const data = {
      title: String(item.title).trim(),
      description: String(item.description || "").trim(),
      badgeName: String(item.badgeName || item.title).trim(),
      badgeIcon: String(item.badgeIcon || "🏆"),
      badgeIconUrl: item.badgeIconUrl ?? null,
      rewardXp: Math.max(0, Number(item.rewardXp) || 250),
      rulesJson: String(item.rulesJson || "[]"),
      isActive: item.isActive !== undefined ? Boolean(item.isActive) : true,
      sortOrder: Number(item.sortOrder) || 10,
    };
    await prisma.designChallenge.upsert({
      where: { code },
      update: data,
      create: { code, ...data },
    });
  }
  revalidatePath("/");
  revalidatePath("/api/catalog");
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const sig = req.headers.get("x-seo-signature") || "";
    const authCheck = verifyHmacSignature(rawBody, sig);
    if (!authCheck.ok) {
      return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
    }

    const event = JSON.parse(rawBody) as AdminSyncEvent;
    let assetsWritten = 0;

    switch (event.type) {
      case "SITE_SEO_CONFIG":
        await applySiteSeoConfig(event.config);
        break;
      case "LOGISTICS_DEFAULTS":
        await applyLogisticsDefaults(event.defaults);
        break;
      case "ELEMENTS_UPSERT":
        assetsWritten = persistSyncedAssets(event.assets);
        await upsertElements(event.items || []);
        break;
      case "ELEMENT_DELETE":
        await prisma.masterElement.deleteMany({ where: { code: String(event.code).trim().toUpperCase() } });
        revalidatePath("/");
        revalidatePath("/api/catalog");
        break;
      case "ATTRIBUTES_UPSERT":
        assetsWritten = persistSyncedAssets(event.assets);
        await upsertAttributes(event.items || []);
        break;
      case "ATTRIBUTE_DELETE":
        await prisma.masterAttribute.deleteMany({ where: { code: String(event.code).trim().toUpperCase() } });
        revalidatePath("/");
        revalidatePath("/api/catalog");
        break;
      case "PRESETS_UPSERT":
        assetsWritten = persistSyncedAssets(event.assets);
        await upsertPresets(event.items || []);
        break;
      case "PRESET_DELETE":
        await prisma.roomPreset.deleteMany({ where: { code: String(event.code).trim().toLowerCase() } });
        revalidatePath("/");
        revalidatePath("/api/catalog");
        break;
      case "CHALLENGES_UPSERT":
        assetsWritten = persistSyncedAssets(event.assets);
        await upsertChallenges(event.items || []);
        break;
      case "CHALLENGE_DELETE":
        await prisma.designChallenge.deleteMany({ where: { code: String(event.code).trim().toUpperCase() } });
        revalidatePath("/");
        revalidatePath("/api/catalog");
        break;
      case "FULL_ADMIN_SNAPSHOT":
        assetsWritten = persistSyncedAssets(event.assets);
        if (event.siteSeoConfig) await applySiteSeoConfig(event.siteSeoConfig);
        if (event.logisticsDefaults) await applyLogisticsDefaults(event.logisticsDefaults);
        if (Array.isArray(event.elements)) await upsertElements(event.elements);
        if (Array.isArray(event.attributes)) await upsertAttributes(event.attributes);
        if (Array.isArray(event.presets)) await upsertPresets(event.presets);
        if (Array.isArray(event.challenges)) await upsertChallenges(event.challenges);
        break;
      default:
        return NextResponse.json({ error: "Unsupported admin sync event type" }, { status: 400 });
    }

    return NextResponse.json({ success: true, type: event.type, assetsWritten });
  } catch (error: any) {
    console.error("POST /api/admin/sync-live error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
