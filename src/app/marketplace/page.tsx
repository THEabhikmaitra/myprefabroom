import React from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { MarketplaceClient } from "@/components/marketplace/MarketplaceClient";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { detectedCountry, acceptLanguage } = extractGeoFromHeaders(headers());
  return {
    title: "Porta Cabin & Prefab Container Marketplace | Readymade, Used & Pre-Design",
    description:
      "Buy ready-made new porta cabins, 2nd hand refurbished containers, or compare quotes from verified manufacturers on interactive 3D pre-designed cabins.",
    alternates: {
      canonical: "/marketplace",
      languages: buildHreflangLanguages("/marketplace", { detectedCountry, acceptLanguage }),
    },
    openGraph: {
      title: "Porta Cabin & Prefab Marketplace | MyPrefabRoom",
      description:
        "Browse ready-made porta cabins, used shipping containers, and pre-designed 3D modular layouts with live vendor quote requests.",
      type: "website",
      url: "/marketplace",
      siteName: "MyPrefabRoom",
    },
  };
}

export default async function MarketplacePage({
  searchParams,
}: {
  searchParams?: { type?: string; post?: string };
}) {
  const rawListings = await prisma.marketplaceListing
    .findMany({
      where: { status: "ACTIVE" },
      include: {
        seller: { select: { id: true, name: true, role: true } },
        vendor: {
          select: {
            id: true,
            companyName: true,
            slug: true,
            city: true,
            countryCode: true,
            currency: true,
            rating: true,
            leadDays: true,
            warrantyYears: true,
            kycVerified: true,
            approvalStatus: true,
          },
        },
        design: {
          select: {
            id: true,
            slug: true,
            title: true,
            previewImage: true,
            viewCount: true,
            shareCount: true,
            remixCount: true,
            quoteCount: true,
            versions: {
              orderBy: { versionNumber: "desc" },
              take: 1,
              select: { bomJson: true, sceneJson: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    })
    .catch(() => []);

  const visibleListings = rawListings
    .filter(
      (it) =>
        it.listingType !== "READYMADE" || !it.vendor || it.vendor.approvalStatus === "APPROVED"
    )
    .map((it) => ({
      ...it,
      createdAt: it.createdAt.toISOString(),
    }));

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "MyPrefabRoom Porta Cabin & Prefab Container Marketplace",
    url: `${siteUrl}/marketplace`,
    description:
      "Readymade new porta cabins, 2nd hand used prefab containers, and 3D pre-designed units open for vendor quotes.",
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <MarketplaceClient
          initialListings={visibleListings}
          initialType={String(searchParams?.type || "ALL").toUpperCase()}
          initialOpenPost={searchParams?.post === "1"}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
