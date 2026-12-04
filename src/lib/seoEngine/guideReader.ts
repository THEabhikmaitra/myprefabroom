import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";
import {
  GeneratedSeoBundle,
  SeoCitation,
  SeoFaqItem,
  SeoGuideImage,
  SeoGuideVideo,
  SeoKeyStat,
  SeoScoreBreakdown,
  SeoSectionBlock,
  SeoVendorSnapshot,
} from "./types";
import {
  buildProductOfferLogisticsFields,
  buildProductReviewFields,
} from "./productReviewSchema";
import { resolveHubForVendor, toPostalAddress } from "./regionalHubs";
import {
  formatGeoAmount,
  formatLocalizedCatalogInr,
  getGeoMarketProfile,
  localizeCatalogAmount,
} from "./geoPricing";

const GUIDES_DIR = path.join(process.cwd(), "src", "content", "guides");

function safeParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getGuidesStorageDir(): string {
  if (!fs.existsSync(GUIDES_DIR)) {
    fs.mkdirSync(GUIDES_DIR, { recursive: true });
  }
  return GUIDES_DIR;
}

export function buildSchemaJsonLd(bundle: {
  slug: string;
  title: string;
  metaDesc: string;
  keyword: string;
  targetGeo?: string | null;
  authorName: string;
  authorRole: string;
  reviewerName: string | null;
  reviewerCreds: string | null;
  reviewedAt: string | null;
  faqs: SeoFaqItem[];
  sections?: SeoSectionBlock[];
  vendors?: SeoVendorSnapshot[];
  guideImages?: SeoGuideImage[];
  citations?: SeoCitation[];
  relatedGuides?: Array<{ slug: string; title: string; targetGeo?: string }>;
  linkedPresetCode?: string | null;
  video?: SeoGuideVideo | null;
  wordCount: number;
  updatedAt?: string;
}): Record<string, any> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/guides/${bundle.slug}`;
  const dateIso = bundle.updatedAt || new Date().toISOString();
  const fallbackOgUrl = `${siteUrl}/og-prefab-studio.png`;

  const imageObjects: Record<string, any>[] =
    bundle.guideImages && bundle.guideImages.length > 0
      ? bundle.guideImages.map((img, idx) => ({
          "@type": "ImageObject",
          ...(idx === 0 ? { "@id": `${pageUrl}#primaryimage` } : {}),
          url: img.url.startsWith("http") ? img.url : `${siteUrl}${img.url}`,
          caption: img.caption || img.alt || bundle.title,
        }))
      : [
          {
            "@type": "ImageObject",
            "@id": `${pageUrl}#primaryimage`,
            url: fallbackOgUrl,
            width: 1200,
            height: 630,
            caption: bundle.title,
          },
        ];

  const primaryImageUrls = imageObjects.map((im) => String(im.url));

  const webPageNode: Record<string, any> = {
    "@type": "WebPage",
    "@id": `${pageUrl}#webpage`,
    url: pageUrl,
    name: bundle.title,
    description: bundle.metaDesc,
    inLanguage: "en",
    isPartOf: { "@id": `${siteUrl}#website` },
    primaryImageOfPage: { "@id": `${pageUrl}#primaryimage` },
    breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["h1", ".aeo-tldr-box"],
    },
  };

  const articleNode: Record<string, any> = {
    "@type": ["Article", "TechArticle"],
    "@id": `${pageUrl}#article`,
    mainEntityOfPage: { "@id": `${pageUrl}#webpage` },
    isPartOf: { "@id": `${pageUrl}#webpage` },
    headline: bundle.title,
    description: bundle.metaDesc,
    keywords: bundle.keyword,
    wordCount: bundle.wordCount,
    datePublished: dateIso,
    dateModified: dateIso,
    inLanguage: "en",
    image: imageObjects,
    author: {
      "@type": "Person",
      "@id": `${siteUrl}#author-arjun-mehta`,
      name: bundle.authorName,
      jobTitle: bundle.authorRole,
      url: `${siteUrl}/about`,
    },
    publisher: { "@id": `${siteUrl}#organization` },
  };

  if (bundle.reviewerName) {
    articleNode.reviewedBy = {
      "@type": "Person",
      "@id": `${siteUrl}#reviewer-dr-priya-nair`,
      name: bundle.reviewerName,
      description: bundle.reviewerCreds || "Structural & Modular Building Reviewer",
      url: `${siteUrl}/about`,
    };
  }

  if (bundle.citations && bundle.citations.length > 0) {
    articleNode.citation = bundle.citations
      .map((c) => c.reference)
      .filter((r) => typeof r === "string" && r.startsWith("http"));
  }

  const market = getGeoMarketProfile(bundle.targetGeo);

  // Regional LocalBusiness mentions w/ full country-matched PostalAddress & telephone (outside Carousel ItemList)
  if (bundle.vendors && bundle.vendors.length > 0) {
    articleNode.mentions = bundle.vendors.map((v, idx) => {
      const hub = resolveHubForVendor(v.city, idx, bundle.targetGeo);
      const entryRateLabel = formatLocalizedCatalogInr(v.cabin20PriceInr || 245000, bundle.targetGeo);
      return {
        "@type": "LocalBusiness",
        "@id": `${pageUrl}#provider-${idx + 1}`,
        name: v.companyName,
        url: `${siteUrl}/vendor?hub=${encodeURIComponent(hub.slug)}#${idx + 1}`,
        image: `${siteUrl}/og-prefab-studio.png?hub=${encodeURIComponent(hub.slug)}`,
        telephone: (v.phone && v.phone.trim()) || hub.telephone,
        priceRange: `${entryRateLabel}+`,
        address: toPostalAddress(hub),
        knowsAbout: v.bestSuitedFor,
      };
    });
  }

  // Engineering Guide Chapters attached as TechArticle WebPageElement parts (no fragment ItemList)
  if (bundle.sections && bundle.sections.length > 0) {
    articleNode.hasPart = bundle.sections.map((sec) => ({
      "@type": "WebPageElement",
      name: sec.heading,
      url: `${pageUrl}#${sec.id}`,
    }));
  }

  // Grounded Product + AggregateOffer + Review + AggregateRating using localized pricing & engineering audit
  const vendorPrices = (bundle.vendors || [])
    .flatMap((v) => [v.cabin20PriceInr, v.cabin40PriceInr])
    .filter((n) => typeof n === "number" && n > 0)
    .map((n) => localizeCatalogAmount(n, bundle.targetGeo));
  const fallbackLow = localizeCatalogAmount(245000, bundle.targetGeo);
  const fallbackHigh = localizeCatalogAmount(440000, bundle.targetGeo);
  const lowPrice = vendorPrices.length > 0 ? Math.min(...vendorPrices) : fallbackLow;
  const highPrice = vendorPrices.length > 0 ? Math.max(...vendorPrices) : fallbackHigh;
  const realVendorRatings = (bundle.vendors || [])
    .filter((v) => v.vendorId && !v.vendorId.startsWith("benchmark-"))
    .map((v) => (typeof v.rating === "number" ? v.rating : 4.5));

  const productName = `Configurable Modular Prefab Room (${bundle.keyword})`;
  const productReview = buildProductReviewFields({
    productName,
    reviewerName: bundle.reviewerName || "Dr. Priya Nair",
    reviewerRole: bundle.reviewerCreds || "Structural & Modular Building Reviewer",
    reviewerUrl: `${siteUrl}/about`,
    datePublished: bundle.reviewedAt || dateIso,
    reviewBody: `Technical structural, thermal R-value, crane access, and turnkey cost verification for ${bundle.keyword} (${formatGeoAmount(lowPrice, bundle.targetGeo)}–${formatGeoAmount(highPrice, bundle.targetGeo)}${realVendorRatings.length ? `, across ${realVendorRatings.length} approved manufacturer(s)` : ""}).`,
    vendorRatings: realVendorRatings,
  });

  const productNode: Record<string, any> = {
    "@type": "Product",
    "@id": `${pageUrl}#product`,
    name: productName,
    description: bundle.metaDesc,
    image: primaryImageUrls,
    sku: `MPR-${bundle.slug.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 24)}`,
    category: "Modular Prefabricated Rooms & Backyard Pods",
    brand: {
      "@type": "Brand",
      name: "MyPrefabRoom",
    },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: market.currency,
      lowPrice,
      highPrice,
      offerCount: Math.max(1, bundle.vendors?.length || 1),
      availability: "https://schema.org/InStock",
      url: siteUrl,
      ...buildProductOfferLogisticsFields({
        currency: market.currency,
        countryCode: bundle.targetGeo,
        shippingCost: Math.round(lowPrice * 0.06),
      }),
    },
    review: productReview.review,
    aggregateRating: productReview.aggregateRating,
  };

  // HowTo workflow synthesized cleanly from guide sections or 5-step engineering workflow
  const rawSteps = (bundle.sections || []).slice(0, 6);
  const howToSteps =
    rawSteps.length > 0
      ? rawSteps.map((sec, idx) => ({
          "@type": "HowToStep",
          position: idx + 1,
          name: sec.heading,
          text: sec.markdown.replace(/[#>*`|]/g, " ").replace(/\s+/g, " ").trim().slice(0, 260),
          url: `${pageUrl}#${sec.id}`,
        }))
      : [
          {
            "@type": "HowToStep",
            position: 1,
            name: "Measure setback, roof/slab access & crane clearance",
            text: "Confirm ground clearance, boundary setback rules, and crane boom reach or knock-down stair carry access.",
          },
          {
            "@type": "HowToStep",
            position: 2,
            name: "Configure 3D room shell, insulation & utilities",
            text: "Select steel frame thickness, Rockwool/PUF R-value, solar kit, and MEP rough-ins inside the 3D studio.",
          },
          {
            "@type": "HowToStep",
            position: 3,
            name: "Compare verified manufacturer turnkey quotes",
            text: "Review itemized fabrication, freight, crane rigging, and multi-year structural warranty terms.",
          },
        ];

  const howToNode: Record<string, any> = {
    "@type": "HowTo",
    "@id": `${pageUrl}#howto`,
    name: `How to Plan & Budget: ${bundle.title}`,
    description: bundle.metaDesc,
    step: howToSteps,
  };

  const graph: any[] = [
    webPageNode,
    imageObjects[0],
    articleNode,
    productNode,
    howToNode,
    {
      "@type": "BreadcrumbList",
      "@id": `${pageUrl}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "Guides", item: `${siteUrl}/guides` },
        { "@type": "ListItem", position: 3, name: bundle.title, item: pageUrl },
      ],
    },
  ];

  // Single canonical Carousel ItemList for Related Cluster Guides (strict Summary-page ListItem: position + unique url only)
  if (bundle.relatedGuides && bundle.relatedGuides.length >= 2) {
    graph.push({
      "@type": "ItemList",
      "@id": `${pageUrl}#related-guides`,
      name: `Related Prefab Cost, Permit & Regional Buyer Guides`,
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      numberOfItems: bundle.relatedGuides.length,
      itemListElement: bundle.relatedGuides.map((rg, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: `${siteUrl}/guides/${rg.slug}`,
      })),
    });
  }

  if (bundle.faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${pageUrl}#faq`,
      mainEntity: bundle.faqs.slice(0, 15).map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: f.answer,
        },
      })),
    });
  }

  if (bundle.video || bundle.linkedPresetCode) {
    const thumb = bundle.video?.thumbnailUrl
      ? bundle.video.thumbnailUrl.startsWith("http")
        ? bundle.video.thumbnailUrl
        : `${siteUrl}${bundle.video.thumbnailUrl}`
      : primaryImageUrls[0] || fallbackOgUrl;
    graph.push({
      "@type": "VideoObject",
      "@id": `${pageUrl}#video`,
      name: bundle.video?.title || `${bundle.title} — 3D Assembly & Cost Walkthrough`,
      description: bundle.video?.description || bundle.metaDesc,
      thumbnailUrl: [thumb],
      uploadDate: bundle.video?.uploadDate || dateIso,
      duration: bundle.video?.durationIso || "PT1M15S",
      ...(bundle.video?.contentUrl ? { contentUrl: bundle.video.contentUrl } : {}),
      embedUrl:
        bundle.video?.embedUrl ||
        (bundle.linkedPresetCode
          ? `${siteUrl}/?preset=${encodeURIComponent(bundle.linkedPresetCode)}&replay=1`
          : `${siteUrl}/guides/${bundle.slug}#video`),
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}

export function mapDbPostToBundle(row: any): GeneratedSeoBundle {
  const sections = safeParse<SeoSectionBlock[]>(row.sectionsJson, []);
  const faqs = safeParse<SeoFaqItem[]>(row.faqJson, []);
  const keyStats = safeParse<SeoKeyStat[]>(row.keyStatsJson, []);
  const citations = safeParse<SeoCitation[]>(row.citationsJson, []);
  const vendors = safeParse<SeoVendorSnapshot[]>(row.vendorSnapshotJson, []);
  const guideImages = safeParse<SeoGuideImage[]>(row.guideImagesJson, []);
  const score = safeParse<SeoScoreBreakdown>(row.scoreJson, {
    total: 0,
    wordCount: row.wordCount || 0,
    wordFloorOk: (row.wordCount || 0) >= 5000,
    eeat: 0,
    ymyl: 0,
    aeo: 0,
    geo: 0,
    seo: 0,
    reviewerSignedOff: Boolean(row.reviewerName),
    readyToPublish: false,
    flags: [],
  });

  const reviewedIso = row.reviewedAt ? new Date(row.reviewedAt).toISOString() : null;
  const pushedIso = row.pushedLiveAt ? new Date(row.pushedLiveAt).toISOString() : null;

  return {
    slug: row.slug,
    title: row.title,
    metaTitle: row.metaTitle,
    metaDesc: row.metaDesc,
    targetGeo: row.targetGeo,
    keyword: row.keyword,
    intent: row.intent,
    clusterRole: row.clusterRole || "PILLAR",
    parentPillarSlug: row.parentPillarSlug || null,
    status: row.status,
    tldrAnswer: row.tldrAnswer,
    sections,
    contentMarkdown: row.contentMarkdown,
    wordCount: row.wordCount,
    readingMinutes: row.readingMinutes,
    faqs,
    keyStats,
    citations,
    vendors,
    guideImages,
    ymylDisclaimer: row.ymylDisclaimer,
    sponsorshipDisclosure:
      row.sponsorshipDisclosure ||
      "Evaluation methodology scores verified fabricators on specs, delivery options, and warranty. Sponsored listings are labeled separately.",
    priceVerifiedDate: row.priceVerifiedDate || null,
    authorName: row.authorName,
    authorRole: row.authorRole,
    reviewerName: row.reviewerName || null,
    reviewerCreds: row.reviewerCreds || null,
    reviewedAt: reviewedIso,
    linkedPresetCode: row.linkedPresetCode || null,
    score,
    pushedLiveAt: pushedIso,
    schemaJsonLd: buildSchemaJsonLd({
      slug: row.slug,
      title: row.title,
      metaDesc: row.metaDesc,
      keyword: row.keyword,
      targetGeo: row.targetGeo,
      authorName: row.authorName,
      authorRole: row.authorRole,
      reviewerName: row.reviewerName || null,
      reviewerCreds: row.reviewerCreds || null,
      reviewedAt: reviewedIso,
      faqs,
      sections,
      vendors,
      guideImages,
      citations,
      linkedPresetCode: row.linkedPresetCode || null,
      wordCount: row.wordCount,
      updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : undefined,
    }),
  };
}

function withFreshSchema(bundle: GeneratedSeoBundle): GeneratedSeoBundle {
  return {
    ...bundle,
    schemaJsonLd: buildSchemaJsonLd({
      slug: bundle.slug,
      title: bundle.title,
      metaDesc: bundle.metaDesc,
      keyword: bundle.keyword,
      targetGeo: bundle.targetGeo,
      authorName: bundle.authorName,
      authorRole: bundle.authorRole,
      reviewerName: bundle.reviewerName || null,
      reviewerCreds: bundle.reviewerCreds || null,
      reviewedAt: bundle.reviewedAt || null,
      faqs: bundle.faqs || [],
      sections: bundle.sections || [],
      vendors: bundle.vendors || [],
      guideImages: bundle.guideImages || [],
      citations: bundle.citations || [],
      linkedPresetCode: bundle.linkedPresetCode || null,
      video: bundle.video || null,
      wordCount: bundle.wordCount,
      updatedAt: bundle.pushedLiveAt || bundle.reviewedAt || undefined,
    }),
  };
}

function pickNewerGuide(
  dbBundle: GeneratedSeoBundle,
  fsBundle: GeneratedSeoBundle
): GeneratedSeoBundle {
  const dbTs = new Date(dbBundle.pushedLiveAt || dbBundle.reviewedAt || 0).getTime();
  const fsTs = new Date(fsBundle.pushedLiveAt || fsBundle.reviewedAt || 0).getTime();
  // Prefer DB on matching or tied timestamps so stale git JSON never shadows live DB updates
  return fsTs > dbTs ? fsBundle : dbBundle;
}

export interface PublishedGuideSummary {
  slug: string;
  title: string;
  metaDesc: string;
  targetGeo: string;
  keyword: string;
  intent: string;
  clusterRole: string;
  parentPillarSlug: string | null;
  tldrAnswer: string;
  wordCount: number;
  readingMinutes: number;
  authorName: string;
  reviewerName: string | null;
  pushedLiveAt: string | null;
  reviewedAt: string | null;
}

function toSummary(obj: Record<string, any>): PublishedGuideSummary {
  const pushedLiveAt = obj.pushedLiveAt ? new Date(obj.pushedLiveAt).toISOString() : null;
  const reviewedAt = obj.reviewedAt ? new Date(obj.reviewedAt).toISOString() : null;
  return {
    slug: String(obj.slug),
    title: String(obj.title || ""),
    metaDesc: String(obj.metaDesc || ""),
    targetGeo: String(obj.targetGeo || "GLOBAL"),
    keyword: String(obj.keyword || ""),
    intent: String(obj.intent || "COST"),
    clusterRole: String(obj.clusterRole || "PILLAR"),
    parentPillarSlug: obj.parentPillarSlug ? String(obj.parentPillarSlug) : null,
    tldrAnswer: String(obj.tldrAnswer || ""),
    wordCount: Number(obj.wordCount || 0),
    readingMinutes: Number(obj.readingMinutes || 25),
    authorName: String(obj.authorName || "Arjun Mehta"),
    reviewerName: obj.reviewerName ? String(obj.reviewerName) : null,
    pushedLiveAt,
    reviewedAt,
  };
}

/**
 * Lightweight list of all published guides (omits heavy 10k-word sectionsJson/faqJson/contentMarkdown)
 * so /guides, /sitemap.xml, /feed.xml, and /llms.txt scale cleanly past 1,100+ articles.
 */
const GUIDE_MEM_TTL_MS = 300_000;
const _summaryMemCache = new Map<string, { expiresAt: number; items: PublishedGuideSummary[] }>();
const _guideBySlugMemCache = new Map<string, { expiresAt: number; bundle: GeneratedSeoBundle | null }>();
const _summaryInFlight = new Map<string, Promise<PublishedGuideSummary[]>>();
const _fullMemCache = new Map<string, { expiresAt: number; items: GeneratedSeoBundle[] }>();
const _fullInFlight = new Map<string, Promise<GeneratedSeoBundle[]>>();

export function clearGuideReaderCache(): void {
  _summaryMemCache.clear();
  _guideBySlugMemCache.clear();
  _fullMemCache.clear();
  _summaryInFlight.clear();
  _fullInFlight.clear();
}

async function readGuideDirectoryJsonFiles(): Promise<Array<Record<string, any>>> {
  const dir = getGuidesStorageDir();
  const files = (await fs.promises.readdir(dir)).filter((f) => f.endsWith(".json"));
  const results: Array<Record<string, any>> = [];
  const CHUNK_SIZE = 32;
  for (let i = 0; i < files.length; i += CHUNK_SIZE) {
    const batch = files.slice(i, i + CHUNK_SIZE);
    const parsedBatch = await Promise.all(
      batch.map(async (file) => {
        try {
          const raw = await fs.promises.readFile(path.join(dir, file), "utf8");
          return safeParse<Record<string, any> | null>(raw, null);
        } catch {
          return null;
        }
      })
    );
    for (const item of parsedBatch) {
      if (item && item.slug && item.status === "PUBLISHED") {
        results.push(item);
      }
    }
  }
  return results;
}

export async function listPublishedGuideSummaries(geoFilter?: string): Promise<PublishedGuideSummary[]> {
  const cacheKey = (geoFilter || "ALL").toUpperCase();
  const cached = _summaryMemCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.items;
  }
  const existingFlight = _summaryInFlight.get(cacheKey);
  if (existingFlight) return existingFlight;

  const task = (async () => {
    const map = new Map<string, PublishedGuideSummary>();

    try {
      const fsItems = await readGuideDirectoryJsonFiles();
      for (const parsed of fsItems) {
        map.set(String(parsed.slug), toSummary(parsed));
      }
    } catch {
      // Graceful skip if directory unavailable
    }

    try {
      const dbRows = await prisma.seoPost.findMany({
        where: { status: "PUBLISHED" },
        select: {
          slug: true,
          title: true,
          metaDesc: true,
          targetGeo: true,
          keyword: true,
          intent: true,
          clusterRole: true,
          parentPillarSlug: true,
          tldrAnswer: true,
          wordCount: true,
          readingMinutes: true,
          authorName: true,
          reviewerName: true,
          pushedLiveAt: true,
          reviewedAt: true,
        },
        orderBy: [{ pushedLiveAt: "desc" }, { updatedAt: "desc" }],
      });
      for (const row of dbRows) {
        const dbSum = toSummary(row);
        const existingFs = map.get(row.slug);
        if (!existingFs) {
          map.set(row.slug, dbSum);
        } else {
          const dbTs = new Date(dbSum.pushedLiveAt || dbSum.reviewedAt || 0).getTime();
          const fsTs = new Date(existingFs.pushedLiveAt || existingFs.reviewedAt || 0).getTime();
          map.set(row.slug, fsTs > dbTs ? existingFs : dbSum);
        }
      }
    } catch {
      // Graceful skip on static/edge read
    }

    let items = Array.from(map.values());
    if (geoFilter && geoFilter !== "ALL") {
      items = items.filter((g) => g.targetGeo === geoFilter.toUpperCase());
    }

    items.sort((a, b) => {
      const da = new Date(a.pushedLiveAt || a.reviewedAt || 0).getTime();
      const db = new Date(b.pushedLiveAt || b.reviewedAt || 0).getTime();
      return db - da;
    });

    _summaryMemCache.set(cacheKey, { items, expiresAt: Date.now() + GUIDE_MEM_TTL_MS });
    return items;
  })();

  _summaryInFlight.set(cacheKey, task);
  try {
    return await task;
  } finally {
    _summaryInFlight.delete(cacheKey);
  }
}

export async function listPublishedGuides(geoFilter?: string): Promise<GeneratedSeoBundle[]> {
  const fullKey = (geoFilter || "ALL").toUpperCase();
  const cachedFull = _fullMemCache.get(fullKey);
  if (cachedFull && cachedFull.expiresAt > Date.now()) {
    return cachedFull.items;
  }
  const existingFlight = _fullInFlight.get(fullKey);
  if (existingFlight) return existingFlight;

  const task = (async () => {
    const map = new Map<string, GeneratedSeoBundle>();

    try {
      const fsItems = await readGuideDirectoryJsonFiles();
      for (const parsed of fsItems) {
        const bundle = parsed as GeneratedSeoBundle;
        map.set(bundle.slug, withFreshSchema(bundle));
      }
    } catch {
      // Graceful skip if directory unavailable
    }

    try {
      const dbRows = await prisma.seoPost.findMany({
        where: { status: "PUBLISHED" },
        orderBy: [{ pushedLiveAt: "desc" }, { updatedAt: "desc" }],
      });
      for (const row of dbRows) {
        const dbBundle = mapDbPostToBundle(row);
        const existingFs = map.get(row.slug);
        map.set(row.slug, existingFs ? pickNewerGuide(dbBundle, existingFs) : dbBundle);
      }
    } catch {
      // Graceful skip on static/edge read
    }

    let items = Array.from(map.values());
    if (geoFilter && geoFilter !== "ALL") {
      items = items.filter((g) => g.targetGeo === geoFilter.toUpperCase());
    }

    items.sort((a, b) => {
      const da = new Date(a.pushedLiveAt || a.reviewedAt || 0).getTime();
      const db = new Date(b.pushedLiveAt || b.reviewedAt || 0).getTime();
      return db - da;
    });

    _fullMemCache.set(fullKey, { items, expiresAt: Date.now() + GUIDE_MEM_TTL_MS });
    return items;
  })();

  _fullInFlight.set(fullKey, task);
  try {
    return await task;
  } finally {
    _fullInFlight.delete(fullKey);
  }
}

export async function getPublishedGuideBySlug(slug: string): Promise<GeneratedSeoBundle | null> {
  const cleanSlug = slug.replace(/[^a-z0-9-]/gi, "").toLowerCase();
  if (!cleanSlug) return null;

  const cached = _guideBySlugMemCache.get(cleanSlug);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.bundle;
  }

  let fsBundle: GeneratedSeoBundle | null = null;
  try {
    const storageRoot = path.resolve(getGuidesStorageDir());
    const filePath = path.resolve(storageRoot, `${cleanSlug}.json`);
    if (filePath.startsWith(storageRoot + path.sep)) {
      const raw = await fs.promises.readFile(filePath, "utf8");
      const parsed = safeParse<GeneratedSeoBundle | null>(raw, null);
      if (parsed && parsed.status === "PUBLISHED") {
        fsBundle = withFreshSchema(parsed);
      }
    }
  } catch {
    fsBundle = null;
  }

  let dbBundle: GeneratedSeoBundle | null = null;
  try {
    const row = await prisma.seoPost.findUnique({ where: { slug: cleanSlug } });
    if (row && row.status === "PUBLISHED") {
      dbBundle = mapDbPostToBundle(row);
    }
  } catch {
    dbBundle = null;
  }

  const resolved = dbBundle && fsBundle ? pickNewerGuide(dbBundle, fsBundle) : (dbBundle || fsBundle);
  if (_guideBySlugMemCache.size >= 600) {
    const oldestKey = _guideBySlugMemCache.keys().next().value;
    if (oldestKey) _guideBySlugMemCache.delete(oldestKey);
  }
  _guideBySlugMemCache.set(cleanSlug, { bundle: resolved, expiresAt: Date.now() + GUIDE_MEM_TTL_MS });
  return resolved;
}

export async function getRelatedClusterGuides(
  current: GeneratedSeoBundle,
  limit = 4
): Promise<GeneratedSeoBundle[]> {
  const all = await listPublishedGuideSummaries();
  const others = all.filter((g) => g.slug !== current.slug);
  const prioritized = others.sort((a, b) => {
    const scoreA =
      (a.slug === current.parentPillarSlug ? 10 : 0) +
      (a.parentPillarSlug === current.slug ? 8 : 0) +
      (a.parentPillarSlug && a.parentPillarSlug === current.parentPillarSlug ? 5 : 0) +
      (a.targetGeo === current.targetGeo ? 3 : 0);
    const scoreB =
      (b.slug === current.parentPillarSlug ? 10 : 0) +
      (b.parentPillarSlug === current.slug ? 8 : 0) +
      (b.parentPillarSlug && b.parentPillarSlug === current.parentPillarSlug ? 5 : 0) +
      (b.targetGeo === current.targetGeo ? 3 : 0);
    return scoreB - scoreA;
  });
  const picked = prioritized.slice(0, limit);
  const bundles = await Promise.all(picked.map((p) => getPublishedGuideBySlug(p.slug)));
  return bundles.filter((b): b is GeneratedSeoBundle => Boolean(b));
}
