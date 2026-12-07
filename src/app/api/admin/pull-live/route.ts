import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, logAdminAction } from "@/lib/authGuard";
import { pullLiveAdminSnapshot } from "@/lib/adminSync";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireRole(["ADMIN"]);
    if (auth.error) return auth.error;

    const body = await req.json().catch(() => ({}));
    const pullRes = await pullLiveAdminSnapshot();

    if (!pullRes.ok || !pullRes.data) {
      return NextResponse.json({
        success: false,
        synced: false,
        skipped: Boolean(pullRes.skipped),
        error: pullRes.error || "Unable to pull live OCI data.",
      });
    }

    const snapshot = pullRes.data;
    const counts = await prisma.$transaction(async (tx) => {
      const userIdMap = new Map<string, string>();
      const vendorIdMap = new Map<string, string>();
      const designIdMap = new Map<string, string>();

      let usersSynced = 0;
      for (const u of snapshot.users || []) {
        const cleanEmail = String(u.email || "").toLowerCase().trim();
        if (!cleanEmail) continue;

        const existingByEmail = await tx.user.findUnique({ where: { email: cleanEmail } });
        const existingById = !existingByEmail
          ? await tx.user.findUnique({ where: { id: u.id } })
          : null;
        const existing = existingByEmail || existingById;

        if (existing) {
          const nextRole = existing.role === "ADMIN" ? "ADMIN" : u.role;
          const updatedUser = await tx.user.update({
            where: { id: existing.id },
            data: {
              name: u.name ?? existing.name,
              phone: u.phone ?? existing.phone,
              role: nextRole,
              status: existing.id === auth.actor.id ? existing.status : u.status,
              banReason: u.banReason ?? null,
              xp: Math.max(existing.xp, Number(u.xp) || 0),
              badgesJson: u.badgesJson || existing.badgesJson,
            },
          });
          userIdMap.set(u.id, updatedUser.id);
        } else {
          const createdUser = await tx.user.create({
            data: {
              id: u.id,
              email: cleanEmail,
              name: u.name ?? cleanEmail.split("@")[0],
              phone: u.phone ?? null,
              password: "$synced-oauth-user$",
              role: u.role || "BUYER",
              status: u.status || "ACTIVE",
              banReason: u.banReason ?? null,
              xp: Number(u.xp) || 0,
              badgesJson: u.badgesJson || "[]",
            },
          });
          userIdMap.set(u.id, createdUser.id);
        }
        usersSynced++;
      }

      let vendorsSynced = 0;
      for (const v of snapshot.vendors || []) {
        const ownerEmail = String(v.userEmail || v.contactEmail || "").toLowerCase().trim();
        let localUserId = userIdMap.get(v.userId);
        if (!localUserId && ownerEmail) {
          const owner = await tx.user.findUnique({ where: { email: ownerEmail }, select: { id: true } });
          localUserId = owner?.id;
        }
        if (!localUserId) continue;

        const existingByUser = await tx.vendorProfile.findUnique({ where: { userId: localUserId } });
        const existingById = !existingByUser
          ? await tx.vendorProfile.findUnique({ where: { id: v.id } })
          : null;
        const existing = existingByUser || existingById;

        const vendorFields = {
          companyName: v.companyName,
          contactEmail: v.contactEmail,
          phone: v.phone ?? null,
          city: v.city,
          gstin: v.gstin ?? null,
          kycDocUrl: v.kycDocUrl ?? null,
          leadDays: Number(v.leadDays) || 14,
          warrantyYears: Number(v.warrantyYears) || 5,
          rating: Number(v.rating) || 4.5,
          approvalStatus: v.approvalStatus || "PENDING",
          approvalNotes: v.approvalNotes ?? null,
          isSponsored: Boolean(v.isSponsored),
          sponsoredBidAmt: Number(v.sponsoredBidAmt) || 0,
          adStatus: v.adStatus || "PAUSED",
          adHeadline: v.adHeadline ?? null,
          adDailyCap: Number(v.adDailyCap) || 500,
          adSpentMonth: Number(v.adSpentMonth) || 0,
          adImpressions: Number(v.adImpressions) || 0,
          adClicks: Number(v.adClicks) || 0,
        };

        const savedVendor = existing
          ? await tx.vendorProfile.update({
              where: { id: existing.id },
              data: vendorFields,
            })
          : await tx.vendorProfile.create({
              data: {
                id: v.id,
                userId: localUserId,
                ...vendorFields,
              },
            });

        vendorIdMap.set(v.id, savedVendor.id);

        for (const rc of v.rateCards || []) {
          await tx.vendorRateCard.upsert({
            where: {
              vendorId_elementCode: {
                vendorId: savedVendor.id,
                elementCode: rc.elementCode,
              },
            },
            update: {
              baseUnitPrice: Number(rc.baseUnitPrice) || 0,
              attributeModifiersJson: rc.attributeModifiersJson || "{}",
              leadTimeDays: Number(rc.leadTimeDays) || 14,
              warrantyNotes: rc.warrantyNotes ?? null,
            },
            create: {
              vendorId: savedVendor.id,
              elementCode: rc.elementCode,
              baseUnitPrice: Number(rc.baseUnitPrice) || 0,
              attributeModifiersJson: rc.attributeModifiersJson || "{}",
              leadTimeDays: Number(rc.leadTimeDays) || 14,
              warrantyNotes: rc.warrantyNotes ?? null,
            },
          });
        }
        vendorsSynced++;
      }

      let designsSynced = 0;
      for (const d of snapshot.designs || []) {
        let localUserId = userIdMap.get(d.userId);
        if (!localUserId && d.userEmail) {
          const owner = await tx.user.findUnique({
            where: { email: String(d.userEmail).toLowerCase().trim() },
            select: { id: true },
          });
          localUserId = owner?.id;
        }
        if (!localUserId) continue;

        const existingBySlug = await tx.design.findUnique({ where: { slug: d.slug } });
        const existingById = !existingBySlug
          ? await tx.design.findUnique({ where: { id: d.id } })
          : null;
        const existing = existingBySlug || existingById;

        const savedDesign = existing
          ? await tx.design.update({
              where: { id: existing.id },
              data: {
                title: d.title,
                description: d.description ?? existing.description,
                isPublic: Boolean(d.isPublic),
                previewImage: d.previewImage ?? existing.previewImage,
                viewCount: Math.max(existing.viewCount, Number(d.viewCount) || 0),
                shareCount: Math.max(existing.shareCount, Number(d.shareCount) || 0),
                remixCount: Math.max(existing.remixCount, Number(d.remixCount) || 0),
                quoteCount: Math.max(existing.quoteCount, Number(d.quoteCount) || 0),
              },
            })
          : await tx.design.create({
              data: {
                id: d.id,
                userId: localUserId,
                title: d.title,
                slug: d.slug,
                description: d.description ?? null,
                isPublic: Boolean(d.isPublic),
                previewImage: d.previewImage ?? null,
                viewCount: Number(d.viewCount) || 0,
                shareCount: Number(d.shareCount) || 0,
                remixCount: Number(d.remixCount) || 0,
                quoteCount: Number(d.quoteCount) || 0,
                parentDesignId: d.parentDesignId ?? null,
              },
            });

        designIdMap.set(d.id, savedDesign.id);

        if (d.latestVersion) {
          const versionCount = await tx.designVersion.count({ where: { designId: savedDesign.id } });
          if (versionCount === 0) {
            await tx.designVersion.create({
              data: {
                designId: savedDesign.id,
                versionNumber: Number(d.latestVersion.versionNumber) || 1,
                commitNote: d.latestVersion.commitNote || "Synced from live",
                sceneJson: d.latestVersion.sceneJson,
                bomJson: d.latestVersion.bomJson,
                snapshotUrl: d.latestVersion.snapshotUrl ?? null,
              },
            });
          }
        }
        designsSynced++;
      }

      let quotesSynced = 0;
      for (const q of snapshot.quotes || []) {
        let localBuyerId = userIdMap.get(q.buyerId);
        if (!localBuyerId && q.buyerEmail) {
          const buyer = await tx.user.findUnique({
            where: { email: String(q.buyerEmail).toLowerCase().trim() },
            select: { id: true },
          });
          localBuyerId = buyer?.id;
        }

        let localVendorId = vendorIdMap.get(q.vendorId);
        if (!localVendorId && q.vendorUserEmail) {
          const vendorOwner = await tx.user.findUnique({
            where: { email: String(q.vendorUserEmail).toLowerCase().trim() },
            include: { vendorProfile: { select: { id: true } } },
          });
          localVendorId = vendorOwner?.vendorProfile?.id;
        }

        let localDesignId = designIdMap.get(q.designId);
        if (!localDesignId && q.designSlug) {
          const design = await tx.design.findUnique({
            where: { slug: q.designSlug },
            select: { id: true },
          });
          localDesignId = design?.id;
        }

        if (!localBuyerId || !localVendorId || !localDesignId) continue;

        const existingQuote = await tx.quoteRequest.findUnique({ where: { id: q.id } });
        if (existingQuote) {
          await tx.quoteRequest.update({
            where: { id: existingQuote.id },
            data: {
              status: q.status,
              negotiatedTotal: Number(q.negotiatedTotal) || 0,
              messagesJson: q.messagesJson || "[]",
            },
          });
        } else {
          await tx.quoteRequest.create({
            data: {
              id: q.id,
              designId: localDesignId,
              buyerId: localBuyerId,
              vendorId: localVendorId,
              status: q.status || "PENDING",
              negotiatedTotal: Number(q.negotiatedTotal) || 0,
              messagesJson: q.messagesJson || "[]",
            },
          });
        }
        quotesSynced++;
      }

      return {
        users: usersSynced,
        vendors: vendorsSynced,
        designs: designsSynced,
        quotes: quotesSynced,
      };
    });

    if (body?.manual) {
      await logAdminAction(auth.actor.id, "LIVE_OCI_PULL", "Sync", undefined, counts);
    }

    return NextResponse.json({
      success: true,
      synced: true,
      pulledAt: snapshot.pulledAt,
      counts,
    });
  } catch (error: any) {
    console.error("POST /api/admin/pull-live error:", error);
    return NextResponse.json(
      { success: false, synced: false, error: error.message || "Pull live failed" },
      { status: 500 }
    );
  }
}
