import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { DesignViewportSwitcher } from "@/components/ar/DesignViewportSwitcher";
import { DesignLiveCounters, DesignShareActions } from "@/components/ui/DesignShareActions";
import { RemixButton } from "@/app/design/[slug]/RemixButton";
import { MarketplaceQuoteButton } from "@/components/marketplace/MarketplaceDetailActions";
import { formatMoney, normalizeCurrencyCode } from "@/lib/currency/fxEngine";
import {
  CABIN_FORMAT_LABELS,
  CONDITION_LABELS,
  LISTING_TYPE_META,
  type MarketplaceCabinFormat,
  type MarketplaceCondition,
  type MarketplaceListingType,
  parsePhotosJson,
  parseSpecsJson,
} from "@/lib/marketplace";
import {
  ArrowLeft,
  Building2,
  Eye,
  MapPin,
  MessageSquareQuote,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const listing = await prisma.marketplaceListing.findFirst({
    where: { OR: [{ slug: params.slug }, { id: params.slug }] },
    select: { title: true, description: true, dimensionsFt: true, slug: true },
  });
  if (!listing) return { title: "Listing Not Found | MyPrefabRoom Marketplace" };

  return {
    title: `${listing.title} (${listing.dimensionsFt}) | Porta Cabin Marketplace`,
    description:
      listing.description ||
      `${listing.title} (${listing.dimensionsFt}) porta cabin / prefab container available on MyPrefabRoom Marketplace.`,
    alternates: { canonical: `/marketplace/${listing.slug}` },
  };
}

export default async function MarketplaceDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const listing = await prisma.marketplaceListing.findFirst({
    where: { OR: [{ slug: params.slug }, { id: params.slug }] },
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
          versions: { orderBy: { versionNumber: "desc" }, take: 1 },
        },
      },
    },
  });

  if (!listing) notFound();

  const ua = headers().get("user-agent") || "";
  if (!/bot|crawl|spider|slurp|mediapartners|lighthouse/i.test(ua)) {
    void prisma.marketplaceListing
      .update({ where: { id: listing.id }, data: { viewCount: { increment: 1 } } })
      .catch(() => {});
  }

  const photos = parsePhotosJson(listing.photosJson);
  const specs = parseSpecsJson(listing.specsJson);
  const meta =
    LISTING_TYPE_META[listing.listingType as MarketplaceListingType] || LISTING_TYPE_META.USED;
  const listCur = normalizeCurrencyCode(listing.currency, "INR");

  let sceneData: any = null;
  if (listing.design?.versions?.[0]?.sceneJson) {
    try {
      sceneData = JSON.parse(listing.design.versions[0].sceneJson);
    } catch {}
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <SiteHeader />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-emerald-700"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Porta Cabin Marketplace</span>
          </Link>
          <span className={`px-3 py-1 rounded-full text-xs font-bold border ${meta.badgeClass}`}>
            {meta.label}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 cols: 3D Viewer (Pre-Design) or Photo Gallery */}
          <div className="lg:col-span-2 space-y-4">
            {listing.listingType === "PRE_DESIGN" && sceneData && listing.design ? (
              <DesignViewportSwitcher
                slug={listing.design.slug}
                title={listing.title}
                scene={sceneData}
              />
            ) : (
              <div className="rounded-3xl bg-white border border-slate-200 overflow-hidden p-4 space-y-3">
                <div className="h-72 sm:h-96 rounded-2xl bg-slate-900 flex items-center justify-center overflow-hidden">
                  {photos[0] || listing.design?.previewImage ? (
                    <img
                      src={photos[0] || listing.design?.previewImage || ""}
                      alt={listing.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-slate-400 text-xs">No photos uploaded</div>
                  )}
                </div>
                {photos.length > 1 && (
                  <div className="grid grid-cols-4 gap-2">
                    {photos.slice(1).map((u, i) => (
                      <img
                        key={u}
                        src={u}
                        alt={`${listing.title} photo ${i + 2}`}
                        className="h-20 w-full object-cover rounded-xl border border-slate-200"
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="p-6 rounded-3xl bg-white border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-extrabold text-slate-900">{listing.title}</h1>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-600">
                    <span className="font-semibold">
                      {CABIN_FORMAT_LABELS[listing.cabinFormat as MarketplaceCabinFormat] ||
                        listing.cabinFormat}
                    </span>
                    <span>•</span>
                    <span>{listing.dimensionsFt}</span>
                    <span>•</span>
                    <span>
                      {CONDITION_LABELS[listing.condition as MarketplaceCondition] ||
                        listing.condition}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-black font-mono text-emerald-800">
                    {formatMoney(listing.price, listCur)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {listing.isNegotiable ? "Negotiable / Open for Quotes" : "Fixed Price"}
                  </div>
                </div>
              </div>

              {listing.description && (
                <p className="text-sm text-slate-700 leading-relaxed">{listing.description}</p>
              )}

              {/* Design Telemetry Counters (View, Share, Remix, Quoted) */}
              <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-200 text-xs text-slate-600">
                {listing.design ? (
                  <DesignLiveCounters
                    slug={listing.design.slug}
                    initialViews={listing.design.viewCount}
                    initialShares={listing.design.shareCount}
                    initialRemixes={listing.design.remixCount}
                    initialQuotes={listing.design.quoteCount}
                  />
                ) : (
                  <>
                    <div className="flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5 text-cyan-800" />
                      <span>{listing.viewCount} views</span>
                    </div>
                    <span>•</span>
                    <div className="flex items-center gap-1">
                      <MessageSquareQuote className="w-3.5 h-3.5 text-violet-700" />
                      <span>{listing.quoteCount} quoted</span>
                    </div>
                  </>
                )}
              </div>

              {/* Technical Specs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500 text-[10px] font-bold uppercase">Insulation</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {specs.wallInsulation || "50mm PUF"}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500 text-[10px] font-bold uppercase">Chassis</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {specs.frameMaterial || "MS Hollow Section"}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500 text-[10px] font-bold uppercase">Location</div>
                  <div className="font-bold text-slate-900 mt-0.5 inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-emerald-700" />
                    {listing.city || listing.countryCode}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500 text-[10px] font-bold uppercase">
                    {specs.ageYears !== undefined ? "Unit Age" : "Dimensions"}
                  </div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {specs.ageYears !== undefined ? `${specs.ageYears} yr(s)` : listing.dimensionsFt}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Sidebar: Seller Info + Quote CTA */}
          <div className="space-y-4">
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-lg space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-200">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                  {listing.vendor ? (
                    <Building2 className="w-5 h-5 text-amber-700" />
                  ) : (
                    <UserIcon className="w-5 h-5 text-cyan-700" />
                  )}
                </div>
                <div>
                  <div className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                    <span>
                      {listing.vendor ? listing.vendor.companyName : listing.seller?.name || "Seller"}
                    </span>
                    {listing.vendor?.kycVerified && (
                      <ShieldCheck className="w-4 h-4 text-emerald-700" />
                    )}
                  </div>
                  <div className="text-xs text-slate-600">
                    {listing.vendor
                      ? `Verified Maker • ${listing.vendor.leadDays}d lead · ${listing.vendor.warrantyYears}y warranty`
                      : "Community Marketplace Seller"}
                  </div>
                </div>
              </div>

              <MarketplaceQuoteButton
                target={{
                  mode: "MARKETPLACE_LISTING",
                  listingSlug: listing.slug,
                  listingId: listing.id,
                  listingType: listing.listingType as MarketplaceListingType,
                  title: listing.title,
                  price: listing.price,
                  currency: listing.currency,
                  dimensionsFt: listing.dimensionsFt,
                  city: listing.city,
                  countryCode: listing.countryCode,
                  sellerName: listing.seller?.name || "Seller",
                  vendor: listing.vendor || null,
                  designId: listing.design?.id || null,
                  designSlug: listing.design?.slug || null,
                  sceneJson: listing.design?.versions?.[0]?.sceneJson || null,
                  bomJson: listing.design?.versions?.[0]?.bomJson || null,
                }}
              />

              {listing.design && (
                <>
                  <RemixButton originalSlug={listing.design.slug} originalTitle={listing.title} isFullWidth />
                  <Link
                    href={`/?design=${encodeURIComponent(listing.design.slug)}`}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-900 font-bold text-xs flex items-center justify-center"
                  >
                    Open Blueprint in 3D Studio
                  </Link>
                  <DesignShareActions slug={listing.design.slug} title={listing.title} variant="detail" />
                </>
              )}

              {listing.vendor?.slug && (
                <Link
                  href={`/makers/${encodeURIComponent(listing.vendor.slug)}`}
                  className="block text-center text-xs font-bold text-cyan-800 hover:underline pt-1"
                >
                  View Maker Profile &amp; Rate Card →
                </Link>
              )}
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
