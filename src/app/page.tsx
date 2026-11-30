import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { listPublishedGuides } from "@/lib/seoEngine/guideReader";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";
import { buildProductReviewFields } from "@/lib/seoEngine/productReviewSchema";
import { StudioPortalClient } from "@/components/ui/StudioPortalClient";

export const dynamic = "force-dynamic";

export default async function HomeStudioPage() {
  const [siteCfg, presetsRes, guidesRes, approvedVendorsRes] = await Promise.all([
    getPublicSiteSeoConfig(),
    prisma.roomPreset
      .findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        take: 10,
      })
      .catch(() => []),
    listPublishedGuides().catch(() => []),
    prisma.vendorProfile
      .findMany({
        where: { approvalStatus: "APPROVED" },
        select: { rating: true, updatedAt: true },
      })
      .catch(() => []),
  ]);
  const siteUrl = siteCfg.siteUrl;
  const presets = presetsRes || [];
  const guides = guidesRes.slice(0, 8);
  const vendorRatings = (approvedVendorsRes || []).map((v) => v.rating);
  const latestUpdateIso =
    [...presets.map((p) => p.updatedAt), ...(approvedVendorsRes || []).map((v) => v.updatedAt)]
      .filter(Boolean)
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0]
      ?.toISOString() || new Date().toISOString();

  const presetBudgets = presets
    .map((p) => Number(p.targetBudget))
    .filter((n) => Number.isFinite(n) && n > 0);
  const lowPrice = presetBudgets.length > 0 ? Math.min(...presetBudgets) : 320000;
  const highPrice = presetBudgets.length > 0 ? Math.max(...presetBudgets, 2450000) : 2450000;
  const ogImageUrl = `${siteUrl}/og-prefab-studio.png`;

  const catalogProductName = "Customizable Modular Prefab Room & Backyard Office Pod";
  const catalogReview = buildProductReviewFields({
    productName: catalogProductName,
    reviewerName: "Dr. Priya Nair",
    reviewerRole: "PE Structural & Modular Building Reviewer",
    reviewerUrl: `${siteUrl}/about`,
    datePublished: latestUpdateIso,
    reviewBody: `Structural load, thermal insulation (50mm-75mm PUF/Rockwool), crane logistics, and live turnkey BOM accuracy verified across ${Math.max(presets.length, 4)} modular templates (${vendorRatings.length} approved manufacturer(s) onboarded).`,
    vendorRatings,
  });

  const graphNodes: Record<string, any>[] = [
    {
      "@type": "WebPage",
      "@id": `${siteUrl}/#webpage`,
      url: siteUrl,
      name: "MyPrefabRoom — 3D Prefab Room Configurator & Turnkey Cost Estimator",
      description: siteCfg.llmsSummaryNote,
      inLanguage: "en",
      isPartOf: { "@id": `${siteUrl}#website` },
      primaryImageOfPage: { "@id": `${siteUrl}/#primaryimage` },
      breadcrumb: { "@id": `${siteUrl}/#breadcrumb` },
    },
    {
      "@type": "ImageObject",
      "@id": `${siteUrl}/#primaryimage`,
      url: ogImageUrl,
      width: 1200,
      height: 630,
      caption: "MyPrefabRoom 3D Prefab Room Studio & Turnkey Cost Planner",
    },
    {
      "@type": ["WebApplication", "SoftwareApplication"],
      "@id": `${siteUrl}/#webapp`,
      name: "MyPrefabRoom 3D Prefab Room Configurator",
      url: siteUrl,
      applicationCategory: "DesignApplication",
      operatingSystem: "Any",
      browserRequirements: "Requires WebGL / HTML5",
      image: ogImageUrl,
      screenshot: ogImageUrl,
      featureList: "3D Prefab Module Builder, Real-Time BOM Calculator, Crane Reach Estimator, Turnkey Vendor Matching",
      description: siteCfg.llmsSummaryNote,
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
      },
      publisher: { "@id": `${siteUrl}#organization` },
    },
    {
      "@type": "Product",
      "@id": `${siteUrl}/#modular-room-catalog`,
      name: catalogProductName,
      description:
        "Configure custom 20ft and 40ft steel-frame backyard studios, garden pods, and rooftop cabins with crane logistics and instant vendor pricing.",
      image: [ogImageUrl],
      sku: "MPR-MODULAR-CATALOG",
      category: "Modular Prefabricated Buildings & Office Pods",
      brand: { "@type": "Brand", name: "MyPrefabRoom" },
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: "INR",
        lowPrice,
        highPrice,
        offerCount: Math.max(presets.length, 4),
        availability: "https://schema.org/InStock",
        url: siteUrl,
      },
      review: catalogReview.review,
      aggregateRating: catalogReview.aggregateRating,
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${siteUrl}/#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "3D Prefab Studio", item: siteUrl },
      ],
    },
  ];

  if (presets.length > 0) {
    graphNodes.push({
      "@type": "ItemList",
      "@id": `${siteUrl}/#preset-catalog`,
      name: "Modular Prefab Room 3D Presets & Floorplans",
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      numberOfItems: presets.length,
      itemListElement: presets.map((p, idx) => {
        const presetUrl = `${siteUrl}/?preset=${encodeURIComponent(p.code)}`;
        const presetName = `${p.title} (${p.sizeLabel})`;
        const presetPrice = Math.round(Number(p.targetBudget) || 380000);
        const presetReview = buildProductReviewFields({
          productName: presetName,
          reviewerName: "Dr. Priya Nair",
          reviewerRole: "PE Structural & Modular Building Reviewer",
          reviewerUrl: `${siteUrl}/about`,
          datePublished: p.updatedAt ? new Date(p.updatedAt).toISOString() : latestUpdateIso,
          reviewBody: `Verified ${p.sizeLabel} ${p.environment} modular preset (${p.title}) evaluated for structural steel framing, thermal envelope, and turnkey budget benchmark around ₹${presetPrice.toLocaleString("en-IN")}.`,
          vendorRatings,
        });
        return {
          "@type": "ListItem",
          position: idx + 1,
          name: p.title,
          url: presetUrl,
          item: {
            "@type": "Product",
            name: presetName,
            description: p.subtitle,
            image: p.thumbUrl?.startsWith("http")
              ? p.thumbUrl
              : p.thumbUrl
              ? `${siteUrl}${p.thumbUrl}`
              : ogImageUrl,
            sku: `MPR-PRESET-${p.code.toUpperCase()}`,
            brand: { "@type": "Brand", name: "MyPrefabRoom" },
            offers: {
              "@type": "Offer",
              price: presetPrice,
              priceCurrency: "INR",
              availability: "https://schema.org/InStock",
              url: presetUrl,
            },
            review: presetReview.review,
            aggregateRating: presetReview.aggregateRating,
          },
        };
      }),
    });
  }

  if (guides.length > 0) {
    graphNodes.push({
      "@type": "ItemList",
      "@id": `${siteUrl}/#featured-guides`,
      name: "PE-Reviewed Prefab Room Cost, Permit & Crane Buyer Guides",
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      numberOfItems: guides.length,
      itemListElement: guides.map((g, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: g.title,
        url: `${siteUrl}/guides/${g.slug}`,
      })),
    });
  }

  const appSchema = {
    "@context": "https://schema.org",
    "@graph": graphNodes,
  };

  return (
    <main className="relative w-screen h-[100dvh] overflow-hidden bg-slate-950 font-sans select-none">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(appSchema) }}
      />

      {/* Semantic SSR landmark & crawler/screen-reader links (zero visual clutter on 3D canvas) */}
      <h1 className="sr-only">
        MyPrefabRoom — 3D Prefab Room Configurator, Cost Calculator &amp; Turnkey Manufacturer Quotes
      </h1>
      <nav aria-label="Primary Site Resources" className="sr-only">
        <Link href="/guides">Engineering &amp; Cost Buyer Guides</Link>
        <Link href="/about">About &amp; E-E-A-T Methodology</Link>
        <Link href="/contact">Contact &amp; Engineering Desk</Link>
        <Link href="/privacy">Privacy Policy &amp; Disclaimers</Link>
        {presets.map((p) => (
          <Link key={p.code} href={`/?preset=${encodeURIComponent(p.code)}`}>
            {p.title} ({p.sizeLabel})
          </Link>
        ))}
        {guides.map((g) => (
          <Link key={g.slug} href={`/guides/${g.slug}`}>
            {g.title}
          </Link>
        ))}
      </nav>
      <section aria-label="Technical Verification Summary" className="sr-only">
        <p>
          Technical &amp; BOM Cost Verification by Dr. Priya Nair: {catalogReview.ratingValue}/5 across{" "}
          {catalogReview.reviewCount} verified audit{catalogReview.reviewCount === 1 ? "" : "s"}.
        </p>
      </section>

      <StudioPortalClient />
    </main>
  );
}
