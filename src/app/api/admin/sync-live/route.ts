import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  ALLOWED_SYNC_ASSET_BUCKETS,
  AdminSyncEvent,
  LiveAdminSnapshotPayload,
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
  const googleExtendedPolicy: "allow" | "disallow" =
    cfg.googleExtendedPolicy === "disallow" ? "disallow" : "allow";
  const googleOtherPolicy: "allow" | "disallow" =
    cfg.googleOtherPolicy === "allow" ? "allow" : "disallow";
  const llmsSummaryNote = String(cfg.llmsSummaryNote || "");

  const updateData: Record<string, any> = {
    siteUrl,
    headerHtml,
    bodyTopHtml,
    footerHtml,
    customGlobalSchemaJson,
    indexNowKey,
    googleExtendedPolicy,
    googleOtherPolicy,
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
      googleExtendedPolicy,
      googleOtherPolicy,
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
    googleExtendedPolicy,
    googleOtherPolicy,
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

async function buildLiveSnapshotPayload(): Promise<LiveAdminSnapshotPayload> {
  const [users, vendorRows, quoteRows, designRows] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        status: true,
        banReason: true,
        xp: true,
        badgesJson: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.vendorProfile.findMany({
      include: {
        user: { select: { email: true } },
        rateCards: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.quoteRequest.findMany({
      include: {
        buyer: { select: { email: true } },
        vendor: { include: { user: { select: { email: true } } } },
        design: { select: { slug: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.design.findMany({
      include: {
        user: { select: { email: true } },
        versions: { orderBy: { versionNumber: "desc" }, take: 1 },
      },
      orderBy: { updatedAt: "desc" },
      take: 150,
    }),
  ]);

  return {
    pulledAt: new Date().toISOString(),
    users: users.map((u) => ({
      ...u,
      createdAt: u.createdAt.toISOString(),
      updatedAt: u.updatedAt.toISOString(),
    })),
    vendors: vendorRows.map((v) => ({
      id: v.id,
      userId: v.userId,
      userEmail: v.user.email,
      companyName: v.companyName,
      contactEmail: v.contactEmail,
      phone: v.phone,
      city: v.city,
      gstin: v.gstin,
      kycDocUrl: v.kycDocUrl,
      leadDays: v.leadDays,
      warrantyYears: v.warrantyYears,
      rating: v.rating,
      approvalStatus: v.approvalStatus,
      approvalNotes: v.approvalNotes,
      isSponsored: v.isSponsored,
      sponsoredBidAmt: v.sponsoredBidAmt,
      adStatus: v.adStatus,
      adHeadline: v.adHeadline,
      adDailyCap: v.adDailyCap,
      adSpentMonth: v.adSpentMonth,
      adImpressions: v.adImpressions,
      adClicks: v.adClicks,
      createdAt: v.createdAt.toISOString(),
      updatedAt: v.updatedAt.toISOString(),
      rateCards: v.rateCards.map((rc) => ({
        id: rc.id,
        elementCode: rc.elementCode,
        baseUnitPrice: rc.baseUnitPrice,
        attributeModifiersJson: rc.attributeModifiersJson,
        leadTimeDays: rc.leadTimeDays,
        warrantyNotes: rc.warrantyNotes,
      })),
    })),
    designs: designRows.map((d) => ({
      id: d.id,
      userId: d.userId,
      userEmail: d.user.email,
      title: d.title,
      slug: d.slug,
      description: d.description,
      isPublic: d.isPublic,
      previewImage: d.previewImage,
      viewCount: d.viewCount,
      shareCount: d.shareCount,
      remixCount: d.remixCount,
      parentDesignId: d.parentDesignId,
      createdAt: d.createdAt.toISOString(),
      updatedAt: d.updatedAt.toISOString(),
      latestVersion: d.versions[0]
        ? {
            versionNumber: d.versions[0].versionNumber,
            commitNote: d.versions[0].commitNote,
            sceneJson: d.versions[0].sceneJson,
            bomJson: d.versions[0].bomJson,
            snapshotUrl: d.versions[0].snapshotUrl,
          }
        : null,
    })),
    quotes: quoteRows.map((q) => ({
      id: q.id,
      designId: q.designId,
      designSlug: q.design.slug,
      buyerId: q.buyerId,
      buyerEmail: q.buyer.email,
      vendorId: q.vendorId,
      vendorUserEmail: q.vendor.user.email,
      status: q.status,
      negotiatedTotal: q.negotiatedTotal,
      messagesJson: q.messagesJson,
      createdAt: q.createdAt.toISOString(),
      updatedAt: q.updatedAt.toISOString(),
    })),
  };
}

async function applySyncedUserUpsert(u: Extract<AdminSyncEvent, { type: "USER_UPSERT" }>["user"]) {
  const email = String(u.email || "").toLowerCase().trim();
  if (!email) return;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        name: u.name !== undefined ? u.name : existing.name,
        phone: u.phone !== undefined ? u.phone : existing.phone,
        role: u.role || existing.role,
        status: u.status || existing.status,
        banReason: u.banReason !== undefined ? u.banReason : existing.banReason,
        ...(u.xp !== undefined ? { xp: Number(u.xp) || 0 } : {}),
        ...(u.badgesJson !== undefined ? { badgesJson: String(u.badgesJson) } : {}),
      },
    });
    return;
  }

  await prisma.user.create({
    data: {
      email,
      name: u.name || email.split("@")[0],
      phone: u.phone || null,
      password: u.password || "$synced-admin-user$",
      role: u.role || "BUYER",
      status: u.status || "ACTIVE",
      banReason: u.banReason || null,
      xp: Number(u.xp) || 0,
      badgesJson: u.badgesJson || "[]",
    },
  });
}

async function applySyncedVendorUpsert(event: Extract<AdminSyncEvent, { type: "VENDOR_UPSERT" }>) {
  const email = String(event.user?.email || event.vendor?.contactEmail || "")
    .toLowerCase()
    .trim();
  if (!email) return;

  let owner = await prisma.user.findUnique({ where: { email } });
  if (!owner) {
    owner = await prisma.user.create({
      data: {
        email,
        name: event.user?.name || event.vendor.companyName,
        phone: event.user?.phone ?? event.vendor.phone ?? null,
        password: event.user?.password || "$synced-admin-vendor$",
        role: event.user?.role || "VENDOR",
        status: event.user?.status || "ACTIVE",
      },
    });
  } else if (event.user?.role && owner.role === "BUYER") {
    await prisma.user.update({
      where: { id: owner.id },
      data: { role: event.user.role },
    });
  }

  const v = event.vendor;
  const vendorData = {
    companyName: String(v.companyName),
    contactEmail: String(v.contactEmail || email),
    phone: v.phone ?? null,
    city: String(v.city),
    gstin: v.gstin ?? null,
    kycDocUrl: v.kycDocUrl ?? null,
    leadDays: Number(v.leadDays) || 14,
    warrantyYears: Number(v.warrantyYears) || 5,
    rating: Math.min(5, Math.max(1, Number(v.rating) || 4.5)),
    approvalStatus: String(v.approvalStatus || "PENDING"),
    approvalNotes: v.approvalNotes ?? null,
    isSponsored: Boolean(v.isSponsored),
    sponsoredBidAmt: Math.max(0, Number(v.sponsoredBidAmt) || 0),
    adStatus: String(v.adStatus || "PAUSED"),
    adHeadline: v.adHeadline ?? null,
    adDailyCap: Math.max(0, Number(v.adDailyCap) || 500),
    adSpentMonth: Math.max(0, Number(v.adSpentMonth) || 0),
  };

  await prisma.vendorProfile.upsert({
    where: { userId: owner.id },
    update: vendorData,
    create: {
      userId: owner.id,
      ...vendorData,
    },
  });

  revalidatePath("/");
  revalidatePath("/vendor");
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
      case "EXPORT_LIVE_STATE": {
        const ageMs = Math.abs(Date.now() - Number(event.issuedAt || 0));
        if (!Number.isFinite(ageMs) || ageMs > 5 * 60 * 1000) {
          return NextResponse.json({ error: "Expired sync export timestamp" }, { status: 403 });
        }
        const snapshot = await buildLiveSnapshotPayload();
        return NextResponse.json(snapshot);
      }
      case "USER_UPSERT":
        await applySyncedUserUpsert(event.user);
        break;
      case "USER_DELETE": {
        const email = event.email ? String(event.email).toLowerCase().trim() : null;
        if (email) {
          await prisma.user.deleteMany({ where: { email } });
        } else if (event.id) {
          await prisma.user.deleteMany({ where: { id: String(event.id) } });
        }
        break;
      }
      case "VENDOR_UPSERT":
        await applySyncedVendorUpsert(event);
        break;
      case "VENDOR_DELETE": {
        const email = event.userEmail ? String(event.userEmail).toLowerCase().trim() : null;
        if (email) {
          const owner = await prisma.user.findUnique({ where: { email }, select: { id: true } });
          if (owner) await prisma.vendorProfile.deleteMany({ where: { userId: owner.id } });
        } else if (event.id) {
          await prisma.vendorProfile.deleteMany({ where: { id: String(event.id) } });
        }
        revalidatePath("/");
        revalidatePath("/vendor");
        revalidatePath("/api/catalog");
        break;
      }
      case "QUOTE_UPDATE": {
        const existingQuote = await prisma.quoteRequest.findUnique({
          where: { id: String(event.quoteId) },
          select: { id: true },
        });
        if (existingQuote) {
          await prisma.quoteRequest.update({
            where: { id: existingQuote.id },
            data: {
              status: String(event.status),
              messagesJson: String(event.messagesJson),
            },
          });
        }
        break;
      }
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
