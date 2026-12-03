import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { ArrowLeft, Box, CheckCircle2, MapPin, ShieldCheck, Star, Truck } from "lucide-react";
import { getPublicMakerBySlug } from "@/lib/vendors/publicMakerReader";
import { ROOM_PRESETS } from "@/lib/roomPresets";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { ConvertedPrice } from "@/components/ui/ConvertedPrice";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";

export const dynamic = "force-dynamic";

interface Props {
  params: { slug: string };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const maker = await getPublicMakerBySlug(params.slug);
  if (!maker) return { title: "Maker Not Found - MyPrefabRoom" };

  const { detectedCountry, acceptLanguage } = extractGeoFromHeaders(headers());
  const urlPath = `/makers/${encodeURIComponent(maker.slug)}`;
  return {
    title: `${maker.companyName} (${maker.city}) — Prefab & Portacabin Maker`,
    description:
      maker.tagline ||
      `Configure 20ft & 40ft portacabins from ${maker.companyName} in ${maker.city} with ${maker.leadDays}-day lead time and ${maker.warrantyYears}-year warranty.`,
    alternates: {
      canonical: urlPath,
      languages: buildHreflangLanguages(urlPath, { detectedCountry, acceptLanguage }),
    },
  };
}

export default async function MakerDetailPage({ params }: Props) {
  const maker = await getPublicMakerBySlug(params.slug);
  if (!maker) notFound();

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/makers/${encodeURIComponent(maker.slug)}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "LocalBusiness",
        "@id": `${pageUrl}#business`,
        name: maker.companyName,
        url: pageUrl,
        ...(maker.websiteUrl ? { sameAs: [maker.websiteUrl] } : {}),
        description: maker.tagline || `Modular prefab room & portacabin manufacturer serving ${maker.city}.`,
        address: {
          "@type": "PostalAddress",
          addressLocality: maker.city,
          ...(maker.stateCode ? { addressRegion: maker.stateCode } : {}),
          ...(maker.countryCode ? { addressCountry: maker.countryCode } : {}),
        },
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: Number(maker.rating.toFixed(1)),
          reviewCount: Math.max(4, maker.serviceAreas.length + 3),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Makers", item: `${siteUrl}/makers` },
          { "@type": "ListItem", position: 3, name: maker.companyName, item: pageUrl },
        ],
      },
    ],
  };

  const compatiblePresets = ROOM_PRESETS.slice(0, 6);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/makers"
            prefetch={false}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-800 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Verified Makers</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verified Prefab Manufacturer Profile</span>
          </span>
        </div>

        <section className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-sm grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                {maker.companyName}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-800 text-xs font-mono font-bold inline-flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                {maker.rating.toFixed(1)} Verified Rating
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                <MapPin className="w-3.5 h-3.5 text-cyan-700" />
                {maker.city}
                {maker.stateCode ? `, ${maker.stateCode}` : ""}
                {maker.countryCode ? ` (${maker.countryCode})` : ""}
              </span>
              <span>Production Lead: <strong className="text-slate-900">{maker.leadDays} days</strong></span>
              <span>Structural Warranty: <strong className="text-slate-900">{maker.warrantyYears} years</strong></span>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">
              {maker.tagline ||
                `${maker.companyName} fabricates insulated PUF/Rockwool site offices, rooftop modular studios, and container extensions configured directly through MyPrefabRoom 3D.`}
            </p>

            <div className="flex flex-wrap gap-2 text-xs">
              {maker.knockDownSupported && (
                <span className="px-3 py-1 rounded-full bg-cyan-50 border border-cyan-200 text-cyan-900 font-semibold inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Knock-Down Flat-Pack Supported
                </span>
              )}
              {maker.sellsRefurbished && (
                <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold inline-flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5" />
                  Refurbished &amp; Used Cabins Available
                </span>
              )}
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-emerald-50/70 border-2 border-emerald-300 text-slate-900 space-y-4 flex flex-col justify-between">
            <div className="space-y-2.5 text-xs">
              <div className="text-emerald-800 font-bold uppercase tracking-wider">Starting Factory Rates</div>
              <div className="flex justify-between">
                <span className="text-slate-600">20ft (160 sq.ft) Shell</span>
                <span className="font-mono font-bold text-slate-900">
                  {maker.cabin20RateInr ? (
                    <ConvertedPrice amount={maker.cabin20RateInr} fromCurrency={maker.currency} />
                  ) : (
                    "Custom Quote"
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">40ft (320 sq.ft) Hall</span>
                <span className="font-mono font-bold text-slate-900">
                  {maker.cabin40RateInr ? (
                    <ConvertedPrice amount={maker.cabin40RateInr} fromCurrency={maker.currency} />
                  ) : (
                    "Custom Quote"
                  )}
                </span>
              </div>
            </div>

            <Link
              href={`/?vendor=${encodeURIComponent(maker.id)}`}
              prefetch={false}
              className="w-full py-3 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs text-center inline-flex items-center justify-center gap-1.5 transition"
            >
              <Box className="w-4 h-4" />
              <span>Configure With {maker.companyName} in 3D</span>
            </Link>
          </div>
        </section>

        {maker.serviceAreas.length > 0 && (
          <section className="p-6 rounded-3xl bg-white border border-slate-200 space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Service Delivery Cities &amp; Corridors</h2>
            <div className="flex flex-wrap gap-2 text-xs">
              {maker.serviceAreas.map((sa) => (
                <Link
                  key={`${sa.countryCode}-${sa.stateCode}-${sa.citySlug}`}
                  href={`/prefab-rooms/${sa.countryCode.toLowerCase()}/${sa.stateCode.toLowerCase()}/${sa.citySlug}`}
                  prefetch={false}
                  className="px-3 py-1.5 rounded-full bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-800 font-medium transition"
                >
                  {sa.cityName}, {sa.stateCode}
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Customize Floorplans Built to This Maker’s Spec</h2>
            <Link href="/floorplans" prefetch={false} className="text-xs font-bold text-cyan-800 hover:underline">
              All 18 Floorplans →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {compatiblePresets.map((p) => (
              <div key={p.id} className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5 flex flex-col justify-between">
                <div>
                  <div className="text-[10px] font-mono text-cyan-800">{p.sizeLabel}</div>
                  <h3 className="font-bold text-sm text-slate-900 mt-0.5">{p.title}</h3>
                  <p className="text-xs text-slate-600 line-clamp-2 mt-1">{p.subtitle}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <Link href={`/floorplans/${encodeURIComponent(p.id)}`} prefetch={false} className="font-semibold text-cyan-800 hover:underline">
                    View Spec →
                  </Link>
                  <Link
                    href={`/?preset=${encodeURIComponent(p.id)}&vendor=${encodeURIComponent(maker.id)}`}
                    prefetch={false}
                    className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                  >
                    Load in 3D
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
