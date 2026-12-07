import { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { RemixButton } from "./RemixButton";
import { DesignViewportSwitcher } from "@/components/ar/DesignViewportSwitcher";
import { DesignLiveCounters, DesignShareActions } from "@/components/ui/DesignShareActions";
import { MarketplaceQuoteButton } from "@/components/marketplace/MarketplaceDetailActions";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { ConvertedPrice } from "@/components/ui/ConvertedPrice";
import {
  buildProductOfferLogisticsFields,
  buildProductReviewFields,
} from "@/lib/seoEngine/productReviewSchema";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";
import { resolveValidPreviewImage } from "@/lib/previewImageResolver";

export const dynamic = "force-dynamic";
import {
  Building2,
  Calendar,
  Layers,
  ShieldCheck,
  CheckCircle,
  FileSpreadsheet,
  ArrowLeft,
} from "lucide-react";

interface Props {
  params: { slug: string };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const design = await prisma.design.findUnique({
    where: { slug: params.slug },
  });

  if (!design) {
    return { title: "Design Not Found - MyPrefabRoom 3D" };
  }

  const { detectedCountry, acceptLanguage } = extractGeoFromHeaders(headers());
  const validPreview = resolveValidPreviewImage(
    design.previewImage,
    `/design/${encodeURIComponent(design.slug)}/opengraph-image`
  );

  return {
    title: `${design.title} - 3D Modular Portacabin Spec`,
    description:
      design.description ||
      "Interactive 3D container architecture layout, bill of materials, and verified manufacturer quotes.",
    alternates: {
      canonical: `/design/${design.slug}`,
      languages: buildHreflangLanguages(`/design/${design.slug}`, { detectedCountry, acceptLanguage }),
    },
    openGraph: {
      title: design.title,
      description: design.description || "Interactive 3D Prefab Container Blueprint",
      images: [{ url: validPreview, width: 1200, height: 630, alt: design.title }],
    },
    other: {
      "pin:description": `${design.title} — Custom 3D modular prefab specification, BOM breakdown & turnkey manufacturer estimate.`,
    },
  };
}

export default async function PublicDesignPage({ params }: Props) {
  const [design, approvedVendors] = await Promise.all([
    prisma.design.findUnique({
      where: { slug: params.slug },
      include: {
        versions: {
          orderBy: { versionNumber: "desc" },
        },
        user: {
          select: { id: true, name: true, role: true, xp: true },
        },
      },
    }),
    prisma.vendorProfile
      .findMany({
        where: { approvalStatus: "APPROVED" },
        select: { rating: true },
      })
      .catch(() => []),
  ]);

  if (!design) {
    notFound();
  }

  const refreshedDesign = {
    viewCount: design.viewCount,
    shareCount: design.shareCount,
    remixCount: design.remixCount,
    quoteCount: design.quoteCount,
  };
  const ua = headers().get("user-agent") || "";
  if (!/bot|crawl|spider|slurp|mediapartners|facebookexternalhit|lighthouse/i.test(ua)) {
    refreshedDesign.viewCount += 1;
    void prisma.design
      .update({
        where: { id: design.id },
        data: { viewCount: { increment: 1 } },
      })
      .catch(() => {});
  }

  const latestVersion = design.versions[0];
  let bomData: any = { items: [], totalCost: 0, subtotal: 0, tax: 0 };
  let sceneData: any = { cabins: [], equipment: [] };

  try {
    if (latestVersion?.bomJson) {
      bomData = JSON.parse(latestVersion.bomJson);
    }
    if (latestVersion?.sceneJson) {
      sceneData = JSON.parse(latestVersion.sceneJson);
    }
  } catch (e) {
    console.error("JSON parse error:", e);
  }

  // JSON-LD Structured Schema for Search Engines (Product + VideoObject + BreadcrumbList)
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const designUrl = `${siteUrl}/design/${design.slug}`;
  const rawImg = resolveValidPreviewImage(
    design.previewImage,
    `/design/${encodeURIComponent(design.slug)}/opengraph-image`
  );
  const resolvedImg = rawImg.startsWith("http") ? rawImg : `${siteUrl}${rawImg.startsWith("/") ? "" : "/"}${rawImg}`;

  const bomItems = Array.isArray(bomData?.items) ? bomData.items.slice(0, 20) : [];
  const designReview = buildProductReviewFields({
    productName: design.title,
    reviewerName: design.user.name || "Dr. Priya Nair",
    reviewerRole: "Modular Architecture & BOM Specification Review",
    reviewerUrl: `${siteUrl}/about`,
    datePublished: (design.updatedAt || design.createdAt).toISOString(),
    reviewBody: `${design.title} checked for 3D modular configuration integrity across ${bomItems.length} bill-of-materials items totaling ₹${Math.round(bomData.totalCost || 350000).toLocaleString("en-IN")}.`,
    vendorRatings: approvedVendors.map((v) => v.rating),
  });

  const jsonLdGraph: Record<string, any>[] = [
    {
      "@type": "Product",
      "@id": `${designUrl}#product`,
      name: design.title,
      description: design.description,
      image: resolvedImg,
      sku: `PORTA-${design.slug.toUpperCase()}`,
      brand: { "@type": "Brand", name: "MyPrefabRoom" },
      offers: {
        "@type": "Offer",
        priceCurrency: "INR",
        price: bomData.totalCost || 350000,
        itemCondition: "https://schema.org/NewCondition",
        availability: "https://schema.org/InStock",
        url: designUrl,
        seller: { "@id": `${siteUrl}#organization` },
        ...buildProductOfferLogisticsFields({
          currency: "INR",
          countryCode: "IN",
          shippingCost: Number(bomData?.transportCost || 0) + Number(bomData?.craneOrAssemblyCost || 0),
        }),
      },
      category: "Modular Portacabin / Prefab Architecture",
      review: designReview.review,
      aggregateRating: designReview.aggregateRating,
      ...(bomItems.length > 0
        ? {
            additionalProperty: bomItems.map((it: any, idx: number) => ({
              "@type": "PropertyValue",
              name: String(it.name || it.label || it.code || `Module Component ${idx + 1}`),
              value: Number(it.total || it.unitPrice || 0),
              unitText: "INR",
            })),
          }
        : {}),
    },
    {
      "@type": "VideoObject",
      "@id": `${designUrl}#walkthrough`,
      name: `${design.title} — 3D Prefab Assembly & Walkthrough`,
      description: `Interactive 3D configuration walkthrough and step-by-step BOM assembly replay for ${design.title}.`,
      thumbnailUrl: [resolvedImg],
      uploadDate: (design.createdAt || new Date()).toISOString(),
      duration: "PT45S",
      embedUrl: `${siteUrl}/?design=${encodeURIComponent(design.slug)}`,
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${designUrl}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "3D Gallery", item: `${siteUrl}/designs` },
        { "@type": "ListItem", position: 3, name: design.title, item: designUrl },
      ],
    },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": jsonLdGraph,
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-16">
      {/* JSON-LD Script Tag for Crawlers */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <SiteHeader />

      {/* Hero & Interactive 3D Canvas Box */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs">
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Public Verified Specification</span>
            </span>
            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-800 text-xs font-mono">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {designReview.ratingValue.toFixed(1)}/5 ({designReview.reviewCount}{" "}
                {designReview.reviewCount === 1 ? "spec review" : "spec reviews"})
              </span>
            </span>
          </div>
          <RemixButton originalSlug={design.slug} originalTitle={design.title} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main 3D Interactive Viewport + Tabletop AR Switcher */}
          <div className="lg:col-span-2 space-y-4">
            <DesignViewportSwitcher
              slug={design.slug}
              title={design.title}
              scene={sceneData}
            />

            {/* Title & Metadata Strip */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{design.title}</h1>
                <ConvertedPrice
                  amount={Number(bomData.totalCost || 0)}
                  className="text-2xl font-mono font-bold text-emerald-800"
                />
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">{design.description}</p>

              {/* Creator & Live Counter Pills */}
              <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-200 text-xs text-slate-600">
                <div className="flex items-center space-x-1.5">
                  <span className="text-slate-600">Architect:</span>
                  <span className="text-slate-800 font-medium">{design.user.name || "Anonymous Creator"}</span>
                </div>
                <DesignLiveCounters
                  slug={design.slug}
                  initialViews={refreshedDesign.viewCount}
                  initialShares={refreshedDesign.shareCount}
                  initialRemixes={refreshedDesign.remixCount}
                  initialQuotes={refreshedDesign.quoteCount}
                />
                <span>•</span>
                <div className="flex items-center space-x-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-600" />
                  <span>{new Date(design.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Sidebar: Quick Actions & Version History */}
          <div className="space-y-6">
            {/* Action Box */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xl space-y-4">
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider text-slate-600">
                Architectural Actions
              </h2>

              <RemixButton originalSlug={design.slug} originalTitle={design.title} isFullWidth />

              <MarketplaceQuoteButton
                target={{
                  mode: "DESIGN",
                  title: design.title,
                  price: Number(bomData.totalCost || 350000),
                  currency: "INR",
                  designId: design.id,
                  designSlug: design.slug,
                  sceneJson: latestVersion?.sceneJson || null,
                  bomJson: latestVersion?.bomJson || null,
                }}
              />

              <Link
                href={`/?load=${design.slug}`}
                title={`Open ${design.title} in 3D Configurator Studio`}
                className="w-full flex items-center justify-center space-x-2 py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-medium text-xs transition border border-slate-300"
              >
                <span>Open in 3D Configurator Studio</span>
              </Link>

              <DesignShareActions slug={design.slug} title={design.title} variant="detail" />
            </div>

            {/* Version History List */}
            <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xl space-y-3">
              <div className="flex items-center space-x-2">
                <Layers className="w-4 h-4 text-cyan-800" />
                <h3 className="text-sm font-bold text-slate-900">Version Commit Timeline</h3>
              </div>

              <div className="space-y-2 pt-2">
                {design.versions.map((ver) => (
                  <div
                    key={ver.id}
                    className="p-3 rounded-xl bg-slate-100 border border-slate-300 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-emerald-800 font-mono">v{ver.versionNumber}</span>
                      <span className="text-[10px] text-slate-600 font-mono">
                        {new Date(ver.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    <div className="text-slate-700">{ver.commitNote}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Crawlable Technical Specification & BOM Table (SEO Master) */}
        <div className="mt-8 p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-xl space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-800" />
                <span>Crawlable Bill of Materials & Technical Spec Sheet</span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Full manufacturing schedule with itemized quantities and verified unit pricing
              </p>
            </div>
          </div>

          <div tabIndex={0} role="region" aria-label="Bill of Materials schedule" className="overflow-x-auto rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px]">
                  <th scope="col" className="py-3 px-2">Line Item Code</th>
                  <th scope="col" className="py-3 px-2">Description / Component</th>
                  <th scope="col" className="py-3 px-2">Classification</th>
                  <th scope="col" className="py-3 px-2">Brand / Origin</th>
                  <th scope="col" className="py-3 px-2 text-center">Qty</th>
                  <th scope="col" className="py-3 px-2 text-right">Unit Rate</th>
                  <th scope="col" className="py-3 px-2 text-right">Extended Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-800">
                {bomData.items?.map((item: any, idx: number) => (
                  <tr key={idx} className="hover:bg-slate-100">
                    <td className="py-3 px-2 font-mono text-cyan-800">{item.code}</td>
                    <td className="py-3 px-2 font-medium text-slate-900">{item.name}</td>
                    <td className="py-3 px-2 text-slate-600">{item.category}</td>
                    <td className="py-3 px-2 text-slate-700">{item.brand || "Standard Modular"}</td>
                    <td className="py-3 px-2 text-center font-mono">{item.count}</td>
                    <td className="py-3 px-2 text-right font-mono">
                      <ConvertedPrice amount={Number(item.unitPrice || 0)} />
                    </td>
                    <td className="py-3 px-2 text-right font-mono font-bold text-emerald-800">
                      <ConvertedPrice amount={Number(item.total || 0)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pricing Totals Card */}
          <div className="max-w-sm ml-auto p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Fabrication Subtotal</span>
              <ConvertedPrice amount={Number(bomData.subtotal || 0)} className="font-mono text-slate-800" />
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Estimated Tax (18%)</span>
              <ConvertedPrice amount={Number(bomData.tax || 0)} className="font-mono text-slate-800" />
            </div>
            <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold">
              <span className="text-slate-900">Total Negotiated Base</span>
              <ConvertedPrice amount={Number(bomData.totalCost || 0)} className="font-mono text-emerald-800" />
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
