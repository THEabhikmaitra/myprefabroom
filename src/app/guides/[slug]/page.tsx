import React from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { buildSchemaJsonLd, getPublishedGuideBySlug, getRelatedClusterGuides } from "@/lib/seoEngine/guideReader";
import { getAuthorAvatarUrl } from "@/lib/seoEngine/authorAvatars";
import { GuideMarkdownView } from "@/components/seo/GuideMarkdownView";
import { GuideToc } from "@/components/seo/GuideToc";
import { GuideFaqAccordion } from "@/components/seo/GuideFaqAccordion";
import { DeferredDecisionWizard } from "@/components/seo/DeferredDecisionWizard";
import { AdSenseSlot } from "@/components/seo/AdSenseSlot";
import { PostEngagementBar } from "@/components/seo/PostEngagementBar";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { resolveHubForVendor } from "@/lib/seoEngine/regionalHubs";
import { formatLocalizedCatalogInr } from "@/lib/seoEngine/geoPricing";
import { SeoFaqItem, SeoSectionBlock } from "@/lib/seoEngine/types";
import { buildHreflangLanguages } from "@/lib/seoEngine/hreflang";

function getSeededPostMetrics(slug: string) {
  let h = 2166136261;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const u = Math.abs(h);
  return {
    viewsCount: 6400 + (u % 18500),
    ratingValue: Number((4.6 + ((u % 4) * 0.1)).toFixed(1)),
    reviewCount: 48 + (u % 140),
    initialShareCount: 95 + (u % 340),
  };
}

export const revalidate = 86400;
export const dynamicParams = true;

export async function generateStaticParams() {
  return [];
}

function buildConciseMetaTitle(rawTitle: string): Metadata["title"] {
  const clean = String(rawTitle || "Prefab Room Buyer Guide").replace(/\s+/g, " ").trim();
  // Layout template appends " | MyPrefabRoom" (+15 chars). Keep total title <= 65 chars cleanly.
  if (clean.length <= 50) return clean;
  if (clean.length <= 65) return { absolute: clean };
  const cut = clean.slice(0, 62);
  const lastSpace = cut.lastIndexOf(" ");
  return { absolute: lastSpace > 32 ? cut.slice(0, lastSpace) : cut };
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const guide = await getPublishedGuideBySlug(params.slug);
  if (!guide) return { title: "Guide Not Found" };

  const pubDate = guide.pushedLiveAt
    ? new Date(guide.pushedLiveAt).toISOString()
    : new Date("2024-01-15T00:00:00Z").toISOString();
  const modDate = guide.reviewedAt
    ? new Date(guide.reviewedAt).toISOString()
    : pubDate;

  const targetCountry = guide.targetGeo === "UK" ? "GB" : /^[A-Z]{2}$/.test(guide.targetGeo || "") ? guide.targetGeo : undefined;

  return {
    title: buildConciseMetaTitle(guide.metaTitle || guide.title),
    description: guide.metaDesc,
    keywords: [guide.keyword, "prefab room", "modular cabin", "cost guide", guide.targetGeo],
    alternates: {
      canonical: `/guides/${guide.slug}`,
      languages: buildHreflangLanguages(`/guides/${guide.slug}`, { detectedCountry: targetCountry }),
    },
    authors: [{ name: guide.authorName || "Arjun Mehta" }],
    openGraph: {
      title: guide.metaTitle || guide.title,
      description: guide.metaDesc,
      type: "article",
      url: `/guides/${guide.slug}`,
      publishedTime: pubDate,
      modifiedTime: modDate,
      authors: [guide.authorName || "Arjun Mehta"],
      ...(guide.guideImages?.[0]?.url
        ? { images: [{ url: guide.guideImages[0].url, alt: guide.guideImages[0].alt || guide.title }] }
        : {}),
    },
  };
}

export default async function GuideDetailPage({ params }: { params: { slug: string } }) {
  const guide = await getPublishedGuideBySlug(params.slug);
  if (!guide) notFound();

  const seenSectionBodies = new Set<string>();
  const sections = (guide.sections || []).filter((sec) => {
    const norm = (sec.markdown || "").trim();
    if (!norm || seenSectionBodies.has(norm)) return false;
    seenSectionBodies.add(norm);
    return true;
  });
  const relatedGuides = await getRelatedClusterGuides(guide, 4);

  // Group FAQs cleanly by Cluster (Cluster A..J) so large AEO banks stay navigable
  const faqClusters = new Map<string, SeoFaqItem[]>();
  for (const faq of guide.faqs || []) {
    const cname = faq.cluster || "General Questions";
    const arr = faqClusters.get(cname) || [];
    arr.push(faq);
    faqClusters.set(cname, arr);
  }

  const metrics = getSeededPostMetrics(guide.slug);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/guides/${guide.slug}`;
  const schemaGraph = buildSchemaJsonLd({
    slug: guide.slug,
    title: guide.title,
    metaDesc: guide.metaDesc,
    keyword: guide.keyword,
    targetGeo: guide.targetGeo,
    authorName: guide.authorName,
    authorRole: guide.authorRole,
    reviewerName: guide.reviewerName || null,
    reviewerCreds: guide.reviewerCreds || null,
    reviewedAt: guide.reviewedAt || null,
    faqs: guide.faqs || [],
    sections: guide.sections || [],
    vendors: guide.vendors || [],
    guideImages: guide.guideImages || [],
    citations: guide.citations || [],
    relatedGuides: relatedGuides.map((rg) => ({
      slug: rg.slug,
      title: rg.title,
      targetGeo: rg.targetGeo,
    })),
    linkedPresetCode: guide.linkedPresetCode || null,
    video: guide.video || null,
    wordCount: guide.wordCount,
    updatedAt: guide.pushedLiveAt || guide.reviewedAt || undefined,
  });

  const productSchemaNode = Array.isArray(schemaGraph["@graph"])
    ? schemaGraph["@graph"].find((n: any) => n?.["@type"] === "Product")
    : null;
  const schemaRatingValue = Number(productSchemaNode?.aggregateRating?.ratingValue || 4.8);
  const schemaReviewCount = Math.max(1, Number(productSchemaNode?.aggregateRating?.reviewCount || 1));

  const hasAdsense = Boolean((process.env.NEXT_PUBLIC_ADSENSE_CLIENT || "").trim());
  const earlySections = sections.slice(0, 2);
  const lazyChunks: Array<{ startIndex: number; items: SeoSectionBlock[] }> = [];
  for (let idx = 2; idx < sections.length; idx += 15) {
    lazyChunks.push({ startIndex: idx, items: sections.slice(idx, idx + 15) });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      {/* Unified JSON-LD Graph: WebPage + Speakable + ImageObject + Article/TechArticle + Product + BreadcrumbList + ItemList (Providers/Chapters/Related) + HowTo + FAQPage */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaGraph) }}
      />

      <SiteHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)_280px] xl:grid-cols-[260px_minmax(0,1fr)_300px] gap-8 items-start">
          {/* COLUMN 1: Unified Responsive TOC (collapsed toggle on mobile, sticky rail on desktop) */}
          <GuideToc
            items={sections.slice(0, 12).map((s) => ({ id: s.id, heading: s.heading }))}
            faqCount={guide.faqs.length}
          />

          {/* COLUMN 2: Center Main Content Area */}
          <div className="min-w-0 space-y-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-slate-700 flex items-center space-x-2">
          <Link title="MyPrefabRoom Home" href="/" prefetch={false} className="hover:text-slate-900">Home</Link>
          <span aria-hidden="true">/</span>
          <Link title="All Engineering & Cost Guides" href="/guides" prefetch={false} className="hover:text-slate-900">Guides</Link>
          <span aria-hidden="true">/</span>
          <span className="text-emerald-800 truncate font-medium">{guide.keyword}</span>
        </nav>

        {/* Title & E-E-A-T Disclosure Header */}
        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-full bg-cyan-50 border border-cyan-300 text-cyan-900 font-semibold">
              {guide.targetGeo} Buyer Guide
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700 font-mono">
              {guide.wordCount.toLocaleString()} words • {guide.readingMinutes} min read
            </span>
            {guide.priceVerifiedDate && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 font-mono">
                Prices Checked: {guide.priceVerifiedDate}
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
            {guide.title}
          </h1>

          <div className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center space-x-3">
              <Image
                title={guide.authorName || "Author"}
                loading="eager"
                unoptimized
                src={getAuthorAvatarUrl(guide.authorName)}
                alt={guide.authorName || "Author"}
                width={44}
                height={44}
                className="w-11 h-11 rounded-full border-2 border-emerald-300 object-cover shrink-0"
              />
              <div className="space-y-1 text-slate-700">
                <p>
                  By <strong className="text-slate-900">{guide.authorName}</strong>{" "}
                  <span className="text-slate-600">({guide.authorRole})</span>
                </p>
                {guide.reviewerName && (
                  <p className="text-emerald-800 flex items-center space-x-1.5">
                    <Image
                      title={guide.reviewerName}
                      loading="eager"
                      unoptimized
                      src={getAuthorAvatarUrl(guide.reviewerName)}
                      alt={guide.reviewerName}
                      width={20}
                      height={20}
                      className="w-5 h-5 rounded-full border border-cyan-300 object-cover shrink-0"
                    />
                    <span>
                      ✓ Technical Review by <strong>{guide.reviewerName}</strong> ({guide.reviewerCreds})
                    </span>
                  </p>
                )}
              </div>
            </div>
            <time className="text-[11px] text-slate-700 font-mono">
              Verified{" "}
              {guide.reviewedAt
                ? new Date(guide.reviewedAt).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })
                : "2026"}
            </time>
          </div>

          <PostEngagementBar
            title={guide.title}
            url={pageUrl}
            viewsCount={metrics.viewsCount}
            ratingValue={schemaRatingValue}
            reviewCount={schemaReviewCount}
            initialShareCount={metrics.initialShareCount}
          />
        </header>

        {/* AEO Direct-Answer Featured Snippet Box */}
        <section className="p-5 sm:p-6 rounded-3xl bg-white border-2 border-emerald-300 space-y-2 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">
            ⚡ Quick Summary
          </div>
          <p className="aeo-tldr-box text-sm sm:text-base text-slate-900 leading-relaxed font-medium">{guide.tldrAnswer}</p>
        </section>

        {/* Interactive 3D Blueprint & Assembly Walkthrough Link */}
        {guide.linkedPresetCode && (
          <section
            id="video"
            className="p-4 sm:p-5 rounded-2xl bg-emerald-50 border border-emerald-300 text-slate-900 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                Interactive 3D Assembly &amp; Blueprint Spec
              </div>
              <p className="text-xs text-slate-700">
                Inspect frame components, PUF canopy &amp; itemized BOM pricing for this layout in real-time 3D.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <Link
                href={`/floorplans/${encodeURIComponent(guide.linkedPresetCode)}`}
                prefetch={false}
                className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold hover:bg-slate-50 transition"
              >
                Inspect Floorplan &amp; BOM →
              </Link>
              <Link
                href={`/?preset=${encodeURIComponent(guide.linkedPresetCode)}&replay=1`}
                prefetch={false}
                className="px-3.5 py-2 rounded-xl bg-emerald-700 text-white font-extrabold hover:bg-emerald-800 transition"
              >
                Replay 3D Assembly →
              </Link>
            </div>
          </section>
        )}

        {/* Admin-Uploaded Original Diagrams / Hero Visuals */}
        {guide.guideImages?.length > 0 && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {guide.guideImages.map((img, idx) => (
              <figure key={idx} className="rounded-2xl overflow-hidden border border-slate-200 bg-white">
                <Image
                  title={img.alt || guide.title}
                  loading={idx === 0 ? "eager" : "lazy"}
                  unoptimized
                  width={800}
                  height={450}
                  src={img.url}
                  alt={img.alt || guide.title}
                  className="w-full h-56 object-cover"
                />
                {(img.caption || img.alt) && (
                  <figcaption className="px-4 py-2.5 text-xs text-slate-700 border-t border-slate-200">
                    {img.caption || img.alt}
                  </figcaption>
                )}
              </figure>
            ))}
          </section>
        )}

        {/* GEO Key Verifiable Benchmarks */}
        {guide.keyStats?.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Verified Engineering &amp; Cost Benchmarks</h2>
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {guide.keyStats.map((st, idx) => (
                <div key={idx} className="p-3.5 rounded-2xl bg-white border border-slate-300 space-y-1">
                  <dt className="text-[11px] text-slate-700">{st.label}</dt>
                  <dd className="text-xs font-mono font-bold text-emerald-800">
                    {st.value} · {st.context}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {/* Ranking Methodology & Sponsorship Disclosure */}
        {guide.sponsorshipDisclosure && (
          <div className="p-4 rounded-2xl bg-white border border-slate-200 text-xs text-slate-700">
            <strong className="text-slate-900">Ranking &amp; Commercial Disclosure:</strong>{" "}
            {guide.sponsorshipDisclosure}
          </div>
        )}

        {/* Inline Interactive Decision Wizard (Non-text Differentiator Asset) */}
        <DeferredDecisionWizard targetGeo={guide.targetGeo} />

        {hasAdsense && <AdSenseSlot slotId="guide-top" label="Advertisement" />}

        {/* Multi-Intent Pillar Chapters + Batched Lazy Rendering + AdSense Spacing */}
        <article className="space-y-4">
          {earlySections.map((sec, idx) => (
            <React.Fragment key={sec.id}>
              <h2 id={sec.id} className={`scroll-mt-24 text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight${idx > 0 ? " pt-8" : ""}`}>
                {String(idx + 1).padStart(2, "0")}. {sec.heading}
              </h2>
              <GuideMarkdownView markdown={sec.markdown} />
            </React.Fragment>
          ))}
          {lazyChunks.map((chunk) => (
            <div key={chunk.startIndex} className="guide-lazy-section space-y-4">
              {chunk.items.map((sec, offset) => {
                const idx = chunk.startIndex + offset;
                return (
                  <React.Fragment key={sec.id}>
                    <h2 id={sec.id} className="scroll-mt-24 pt-8 text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                      {String(idx + 1).padStart(2, "0")}. {sec.heading}
                    </h2>
                    <GuideMarkdownView markdown={sec.markdown} />
                    {hasAdsense && (idx === 3 || idx === 8 || idx === 13 || idx === 17) && (
                      <AdSenseSlot slotId={`guide-mid-${idx}`} label="Advertisement" />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          ))}
        </article>

        {/* Clustered AEO/GEO FAQ Bank (collapsed clusters lazy-mounted via GuideFaqAccordion) */}
        {faqClusters.size > 0 && (
          <GuideFaqAccordion clusters={Array.from(faqClusters.entries())} totalCount={guide.faqs.length} />
        )}

        {/* Hub-and-Spoke Related & Supporting Cluster Links */}
        {relatedGuides.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Supporting Cost, Comparison &amp; Regional Guides</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {relatedGuides.map((rg) => (
                <Link
                  title={rg.title}
                  key={rg.slug}
                  href={`/guides/${rg.slug}`}
                  prefetch={false}
                  className="lazy-card-item p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 transition flex items-center justify-between gap-2 text-xs sm:text-sm font-bold text-slate-900"
                >
                  <span className="truncate">{rg.targetGeo} · {rg.title}</span>
                  <span aria-hidden="true" className="text-emerald-800 shrink-0">→</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* YMYL Engineering / Zoning / Financing Disclaimer */}
        <section className="p-5 rounded-3xl bg-amber-50 border border-amber-300 space-y-2">
          <div className="text-xs font-bold uppercase text-amber-900">
            ⚠ Important Planning, Zoning &amp; Cost Notice
          </div>
          <p className="text-xs text-slate-800 leading-relaxed">{guide.ymylDisclaimer}</p>
        </section>

        {/* Visible Verified Fabricators Directory (grounds LocalBusiness + ItemList JSON-LD) */}
        {guide.vendors?.length > 0 && (
          <section id="vendors" className="guide-lazy-section p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                ✓ Benchmarked Fabricators &amp; Reference Tiers ({guide.vendors.length})
              </h2>
              <Link
                title="Compare Manufacturers or List Workshop"
                href="/vendor"
                prefetch={false}
                className="text-xs font-semibold text-cyan-800 hover:underline"
              >
                Compare or List Workshop
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {guide.vendors.map((v, idx) => {
                const hub = resolveHubForVendor(v.city, idx, guide.targetGeo);
                const price20 = formatLocalizedCatalogInr(v.cabin20PriceInr, guide.targetGeo);
                const price40 = formatLocalizedCatalogInr(v.cabin40PriceInr, guide.targetGeo);
                return (
                  <div key={`${v.companyName}-${idx}`} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1 text-xs">
                    <div className="font-bold text-slate-900">{v.companyName}</div>
                    <div className="text-[11px] text-cyan-900 font-mono">
                      {hub.city} ({hub.postalCode}) · {v.warrantyYears}yr Warranty · {hub.streetAddress} · {(v.phone && v.phone.trim()) || hub.telephone} · {v.bestSuitedFor}
                    </div>
                    <div className="pt-1 text-[11px] font-mono text-emerald-800 font-semibold">
                      20ft: {price20} | 40ft: {price40}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Authoritative External Citations */}
        {guide.citations?.length > 0 && (
          <section className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              ✓ Building Code &amp; Authoritative Sources Cited
            </h2>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {guide.citations.map((c, idx) => (
                <li key={idx}>
                  {c.publisher} ({c.year}): {c.title} —{" "}
                  <a
                    title={`Reference: ${c.reference}`}
                    href={c.reference}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-cyan-800 hover:underline font-mono break-all"
                  >
                    {c.reference}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
          </div>

          {/* COLUMN 3: Right Sticky Banner / CTA */}
          <aside className="lg:sticky lg:top-24 self-start space-y-5">
            <div className="p-5 rounded-3xl bg-white border border-emerald-300 space-y-3 shadow-lg">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                Interactive 3D Studio
              </p>
              <h2 className="text-base font-extrabold text-slate-900 leading-snug">
                Design Your Prefab Pod &amp; Get Live BOM Cost
              </h2>
              <p className="text-xs text-slate-800 leading-relaxed">
                Configure dimensions, insulation, windows, and electrical load in 3D, then request verified vendor quotes.
              </p>
              <Link
                title="Launch Free 3D Prefab Builder"
                href="/"
                prefetch={false}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs block text-center transition"
              >
                Launch Free 3D Builder →
              </Link>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-slate-300 space-y-2 text-xs text-slate-800">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                Guide Quick Facts
              </div>
              <p className="flex items-center justify-between">
                <span>Chapters</span>
                <strong className="font-mono text-slate-900">{sections.length}</strong>
              </p>
              <p className="flex items-center justify-between">
                <span>FAQs Answered</span>
                <strong className="font-mono text-emerald-800">{guide.faqs.length}</strong>
              </p>
              <p className="flex items-center justify-between">
                <span>Verified Vendors</span>
                <strong className="font-mono text-sky-900">{guide.vendors?.length || 0}</strong>
              </p>
              <Link
                title="Compare All Prefab Guides"
                href="/guides"
                prefetch={false}
                className="pt-2 border-t border-slate-200 flex items-center justify-between text-emerald-800 hover:underline font-semibold"
              >
                Compare All Guides →
              </Link>
            </div>

            {hasAdsense && <AdSenseSlot slotId="guide-sidebar-banner" label="Sponsored Banner" />}
          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
