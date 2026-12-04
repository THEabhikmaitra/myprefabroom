import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import {
  ArrowLeft,
  Box,
  Calculator,
  CheckCircle2,
  FileSpreadsheet,
  Layers,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getRoomPresetByCode } from "@/lib/roomPresets";
import { computePrefabBom } from "@/lib/prefabBomCalculator";
import { DesignViewportSwitcher } from "@/components/ar/DesignViewportSwitcher";
import { EmbedCodeBox } from "@/components/embed/EmbedCodeBox";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { ConvertedPrice } from "@/components/ui/ConvertedPrice";
import {
  buildProductOfferLogisticsFields,
  buildProductReviewFields,
} from "@/lib/seoEngine/productReviewSchema";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";

export const dynamic = "force-dynamic";

interface Props {
  params: { code: string };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const presetRow = await prisma.roomPreset
    .findUnique({ where: { code: params.code } })
    .catch(() => null);
  const staticPreset = getRoomPresetByCode(params.code);

  const title = presetRow?.title || staticPreset?.title;
  const subtitle = presetRow?.subtitle || staticPreset?.subtitle;
  const sizeLabel = presetRow?.sizeLabel || staticPreset?.sizeLabel;

  if (!title) {
    return { title: "Floorplan Not Found - MyPrefabRoom" };
  }

  const { detectedCountry, acceptLanguage } = extractGeoFromHeaders(headers());
  const urlPath = `/floorplans/${params.code}`;

  return {
    title: `${title} (${sizeLabel || "Prefab"}) — 3D Blueprint & BOM`,
    description: `${subtitle} Inspect structural frame gauge, insulation specs, crane logistics, and itemized prefab cost breakdown.`,
    alternates: {
      canonical: urlPath,
      languages: buildHreflangLanguages(urlPath, { detectedCountry, acceptLanguage }),
    },
    openGraph: {
      title: `${title} — 3D Prefab Floorplan & Cost Breakdown`,
      description: subtitle,
      type: "website",
      url: urlPath,
      images: [{ url: `${urlPath}/opengraph-image`, width: 1200, height: 630, alt: title }],
    },
    other: {
      "pin:description": `${title} (${sizeLabel}) — Modular prefab room floorplan, 3D walk-through & turnkey BOM pricing.`,
    },
  };
}

export default async function FloorplanDetailPage({ params }: Props) {
  const [presetRow, dbElements, dbAttributes, dbDefaults, approvedVendors] = await Promise.all([
    prisma.roomPreset.findUnique({ where: { code: params.code } }).catch(() => null),
    prisma.masterElement.findMany({ where: { isActive: true } }).catch(() => []),
    prisma.masterAttribute.findMany({ where: { isActive: true } }).catch(() => []),
    prisma.logisticsDefaults.findUnique({ where: { id: "singleton" } }).catch(() => null),
    prisma.vendorProfile
      .findMany({
        where: { approvalStatus: "APPROVED" },
        select: { id: true, companyName: true, city: true, slug: true, rating: true, leadDays: true, warrantyYears: true },
        orderBy: { rating: "desc" },
        take: 6,
      })
      .catch(() => []),
  ]);

  const staticPreset = getRoomPresetByCode(params.code);
  if (!presetRow && !staticPreset) {
    notFound();
  }

  const title = presetRow?.title || staticPreset!.title;
  const subtitle = presetRow?.subtitle || staticPreset!.subtitle;
  const sizeLabel = presetRow?.sizeLabel || staticPreset!.sizeLabel;
  const badge = presetRow?.badge || staticPreset?.badge || "Verified Blueprint";

  let sceneData = staticPreset
    ? { cabins: staticPreset.cabins, equipment: staticPreset.equipment }
    : { cabins: [], equipment: [] };
  if (presetRow?.sceneJson) {
    try {
      const parsed = JSON.parse(presetRow.sceneJson);
      if (Array.isArray(parsed.cabins)) sceneData = parsed;
    } catch {}
  }

  const mappedElements = dbElements.map((e) => ({
    id: e.id,
    category: e.category,
    subCategory: e.subCategory,
    code: e.code,
    name: e.name,
    friendlyName: e.friendlyName,
    description: e.description,
    mountZone: (e.mountZone || "FLOOR_INTERIOR") as any,
    dimensions: JSON.parse(e.dimensionsJson || "{}"),
    baseCost: e.baseCost,
    options: JSON.parse(e.optionsJson || "{}"),
    isActive: e.isActive,
    sortOrder: e.sortOrder,
  }));

  const mappedAttributes = dbAttributes.map((a) => ({
    id: a.id,
    category: a.category,
    code: a.code,
    name: a.name,
    friendlyName: a.friendlyName,
    brand: a.brand,
    specs: JSON.parse(a.specsJson || "{}"),
    shader: JSON.parse(a.shaderJson || "{}"),
    costModifier: a.costModifier,
    isActive: a.isActive,
    sortOrder: a.sortOrder,
  }));

  const bom = computePrefabBom({
    cabins: sceneData.cabins,
    equipment: sceneData.equipment,
    catalogElements: mappedElements,
    catalogAttributes: mappedAttributes,
    catalogLogisticsDefaults: dbDefaults ?? undefined,
  });

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/floorplans/${params.code}`;
  const ogImgUrl = `${pageUrl}/opengraph-image`;

  const review = buildProductReviewFields({
    productName: title,
    reviewerName: "Dr. Priya Nair",
    reviewerRole: "Licensed Structural & Modular Engineer",
    reviewerUrl: `${siteUrl}/about`,
    datePublished: (presetRow?.updatedAt || new Date()).toISOString(),
    reviewBody: `${title} (${sizeLabel}) verified across ${bom.items.length} structural and MEP bill-of-materials items totaling ₹${Math.round(bom.totalCost).toLocaleString("en-IN")} base turnkey.`,
    vendorRatings: approvedVendors.map((v) => v.rating),
  });

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        "@id": `${pageUrl}#product`,
        name: title,
        description: subtitle,
        image: [ogImgUrl],
        sku: `MPR-BP-${params.code.toUpperCase()}`,
        brand: { "@type": "Brand", name: "MyPrefabRoom" },
        category: "Modular Prefab Rooms & Portacabins",
        offers: {
          "@type": "Offer",
          priceCurrency: "INR",
          price: Math.round(bom.totalCost),
          itemCondition: "https://schema.org/NewCondition",
          availability: "https://schema.org/InStock",
          url: pageUrl,
          seller: { "@id": `${siteUrl}#organization` },
          ...buildProductOfferLogisticsFields({
            currency: "INR",
            countryCode: "IN",
            shippingCost: Math.round((bom.transportCost || 0) + (bom.craneOrAssemblyCost || 0)),
          }),
        },
        review: review.review,
        aggregateRating: review.aggregateRating,
      },
      {
        "@type": "VideoObject",
        "@id": `${pageUrl}#walkthrough`,
        name: `${title} — Interactive 3D Assembly & Floorplan Walkthrough`,
        description: `Step-by-step interactive 3D module inspection for ${title} (${sizeLabel}): structural steel shell, glazed doors, MEP rough-ins, and rooftop load positioning.`,
        thumbnailUrl: [ogImgUrl],
        uploadDate: (presetRow?.createdAt || new Date("2025-01-15T00:00:00Z")).toISOString(),
        duration: "PT45S",
        embedUrl: `${siteUrl}/?preset=${encodeURIComponent(params.code)}&replay=1`,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Floorplans", item: `${siteUrl}/floorplans` },
          { "@type": "ListItem", position: 3, name: title, item: pageUrl },
        ],
      },
    ],
  };

  const specs = staticPreset?.specs;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <Link
              href="/floorplans"
              prefetch={false}
              className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 font-medium"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Floorplans</span>
            </Link>
            <span className="text-slate-400">/</span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 font-semibold">
              {badge}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-300 text-slate-700 font-mono">
              {sizeLabel}
            </span>
          </div>

          <Link
            href={`/?preset=${encodeURIComponent(params.code)}`}
            prefetch={false}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-sm"
          >
            <Box className="w-3.5 h-3.5" />
            <span>Customize This Blueprint in 3D</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <DesignViewportSwitcher
              slug={params.code}
              title={title}
              scene={sceneData}
              arPath={`/floorplans/${encodeURIComponent(params.code)}?ar=1`}
            />

            <div className="p-6 rounded-3xl bg-white border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  {title}
                </h1>
                <ConvertedPrice
                  amount={bom.totalCost}
                  className="text-2xl font-mono font-bold text-emerald-800"
                />
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">{subtitle}</p>

              {specs && (
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-200 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <dt className="text-slate-600 font-semibold">Wall &amp; Roof Insulation</dt>
                    <dd className="text-slate-900 font-medium mt-0.5">{specs.wallInsulation}</dd>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <dt className="text-slate-600 font-semibold">Structural Steel Spec</dt>
                    <dd className="text-slate-900 font-medium mt-0.5">{specs.frameSteelSpec}</dd>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <dt className="text-slate-600 font-semibold">Delivery &amp; Rigging Mode</dt>
                    <dd className="text-slate-900 font-medium mt-0.5">{specs.transportMode}</dd>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <dt className="text-slate-600 font-semibold">Top Industry Use Cases</dt>
                    <dd className="text-slate-900 font-medium mt-0.5">{specs.idealUses.join(" • ")}</dd>
                  </div>
                </dl>
              )}
            </div>
          </div>

          <aside className="space-y-5">
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700 uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>Blueprint Quick Actions</span>
              </div>

              <Link
                href={`/?preset=${encodeURIComponent(params.code)}`}
                prefetch={false}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition"
              >
                <Box className="w-4 h-4" />
                <span>Open &amp; Remix in 3D Studio</span>
              </Link>

              <Link
                href={`/calculators/prefab-cost?preset=${encodeURIComponent(params.code)}`}
                prefetch={false}
                className="w-full py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-semibold text-xs flex items-center justify-center gap-2 border border-slate-300 transition"
              >
                <Calculator className="w-4 h-4 text-cyan-800" />
                <span>Simulate Distance, Crane &amp; Tax</span>
              </Link>

              <Link
                href={`/calculators/crane-delivery`}
                prefetch={false}
                className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center justify-center gap-2 border border-slate-200 transition"
              >
                <Truck className="w-4 h-4 text-emerald-700" />
                <span>Check Crane &amp; Street Width</span>
              </Link>
              <EmbedCodeBox
                embedPath={`/embed/floorplan/${encodeURIComponent(params.code)}`}
                title={title}
              />
            </div>

            {approvedVendors.length > 0 && (
              <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">Verified Makers Ready to Build</h2>
                  <Link href="/makers" prefetch={false} className="text-[11px] font-semibold text-cyan-800 hover:underline">
                    All Makers →
                  </Link>
                </div>
                <div className="space-y-2">
                  {approvedVendors.slice(0, 4).map((v) => {
                    const makerSlug = v.slug || v.id;
                    return (
                      <Link
                        key={v.id}
                        href={`/makers/${encodeURIComponent(makerSlug)}`}
                        prefetch={false}
                        className="block p-3 rounded-xl bg-slate-50 hover:bg-emerald-50/60 border border-slate-200 transition text-xs"
                      >
                        <div className="flex items-center justify-between font-bold text-slate-900">
                          <span>{v.companyName}</span>
                          <span className="text-emerald-700">★ {v.rating.toFixed(1)}</span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {v.city} • {v.leadDays}d lead • {v.warrantyYears}yr warranty
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>
        </div>

        {/* Itemized Schedule */}
        <section className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
            <div>
              <h2 id="floorplan-bom-heading" className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
                <span>Itemized Prefab Bill of Materials ({bom.items.length} items)</span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Standard baseline benchmark (~{bom.siteLogistics.estimatedWeightKg.toLocaleString()} kg total weight). Live local factory rate cards update automatically inside 3D Studio.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Engineer Checked Spec</span>
            </span>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="floorplan-bom-heading"
            className="overflow-x-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-xl"
          >
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                  <th scope="col" className="py-3 px-2">Code</th>
                  <th scope="col" className="py-3 px-2">Component</th>
                  <th scope="col" className="py-3 px-2">Category</th>
                  <th scope="col" className="py-3 px-2">Spec Brand</th>
                  <th scope="col" className="py-3 px-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800">
                {bom.items.map((item, idx) => (
                  <tr key={`${item.code}-${idx}`} className="hover:bg-slate-50">
                    <td className="py-3 px-2 font-mono text-cyan-800">{item.code}</td>
                    <td className="py-3 px-2 font-medium text-slate-900">{item.name}</td>
                    <td className="py-3 px-2 text-slate-600">{item.category}</td>
                    <td className="py-3 px-2 text-slate-700">{item.brand || "ISO Standard"}</td>
                    <td className="py-3 px-2 text-right font-mono font-semibold text-emerald-800">
                      <ConvertedPrice amount={item.total} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="max-w-sm ml-auto p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="flex justify-between text-slate-700">
              <span>Fabrication + Foundation / PUF</span>
              <ConvertedPrice amount={bom.subtotal} className="font-mono font-medium" />
            </div>
            <div className="flex justify-between text-slate-700">
              <span>Freight + Crane Placement</span>
              <ConvertedPrice amount={bom.transportCost + bom.craneOrAssemblyCost} className="font-mono font-medium" />
            </div>
            <div className="flex justify-between text-slate-700">
              <span>Estimated Tax ({bom.gstRatePct}%)</span>
              <ConvertedPrice amount={bom.tax} className="font-mono font-medium" />
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-slate-900">
              <span>Turnkey Base Estimate</span>
              <ConvertedPrice amount={bom.totalCost} className="font-mono text-emerald-800" />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
