import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";
import {
  GeneratedSeoBundle,
  SeoCitation,
  SeoFaqItem,
  SeoGuideImage,
  SeoKeyStat,
  SeoScoreBreakdown,
  SeoSectionBlock,
  SeoVendorSnapshot,
} from "./types";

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
  authorName: string;
  authorRole: string;
  reviewerName: string | null;
  reviewerCreds: string | null;
  reviewedAt: string | null;
  faqs: SeoFaqItem[];
  sections?: SeoSectionBlock[];
  vendors?: SeoVendorSnapshot[];
  guideImages?: SeoGuideImage[];
  wordCount: number;
  updatedAt?: string;
}): Record<string, any> {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/guides/${bundle.slug}`;
  const dateIso = bundle.updatedAt || new Date().toISOString();

  const articleNode: Record<string, any> = {
    "@type": ["Article", "TechArticle"],
    "@id": `${pageUrl}#article`,
    mainEntityOfPage: pageUrl,
    headline: bundle.title,
    description: bundle.metaDesc,
    keywords: bundle.keyword,
    wordCount: bundle.wordCount,
    datePublished: dateIso,
    dateModified: dateIso,
    author: {
      "@type": "Person",
      name: bundle.authorName,
      jobTitle: bundle.authorRole,
    },
    publisher: {
      "@type": "Organization",
      "@id": `${siteUrl}#organization`,
      name: "MyPrefabRoom",
      url: siteUrl,
    },
  };

  if (bundle.reviewerName) {
    articleNode.reviewedBy = {
      "@type": "Person",
      name: bundle.reviewerName,
      description: bundle.reviewerCreds || "Structural & Modular Building Reviewer",
    };
  }

  if (bundle.guideImages && bundle.guideImages.length > 0) {
    articleNode.image = bundle.guideImages.map((img) => ({
      "@type": "ImageObject",
      url: img.url.startsWith("http") ? img.url : `${siteUrl}${img.url}`,
      caption: img.caption || img.alt,
    }));
  }

  // Grounded Product + AggregateOffer using verified SQLite vendor catalog pricing (never fabricated ratings)
  const vendorPrices = (bundle.vendors || []).flatMap((v) =>
    [v.cabin20PriceInr, v.cabin40PriceInr].filter((n) => typeof n === "number" && n > 0)
  );
  const lowPrice = vendorPrices.length > 0 ? Math.min(...vendorPrices) : 320000;
  const highPrice = vendorPrices.length > 0 ? Math.max(...vendorPrices) : 1250000;

  const productNode: Record<string, any> = {
    "@type": "Product",
    "@id": `${pageUrl}#product`,
    name: `Configurable Modular Prefab Room (${bundle.keyword})`,
    description: bundle.metaDesc,
    brand: {
      "@type": "Brand",
      name: "MyPrefabRoom",
    },
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "INR",
      lowPrice,
      highPrice,
      offerCount: Math.max(1, bundle.vendors?.length || 1),
      availability: "https://schema.org/InStock",
      url: siteUrl,
    },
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
    articleNode,
    productNode,
    howToNode,
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "Guides", item: `${siteUrl}/guides` },
        { "@type": "ListItem", position: 3, name: bundle.title, item: pageUrl },
      ],
    },
  ];

  // Emit ItemList -> LocalBusiness ONLY from verified SQLite vendor fields (zero fabricated ratings/awards)
  if (bundle.vendors && bundle.vendors.length > 0) {
    graph.push({
      "@type": "ItemList",
      "@id": `${pageUrl}#providers`,
      name: `Verified Prefabricated Room Manufacturers Referenced in ${bundle.title}`,
      itemListElement: bundle.vendors.map((v, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        item: {
          "@type": "LocalBusiness",
          name: v.companyName,
          address: {
            "@type": "PostalAddress",
            addressLocality: v.city,
          },
          ...(v.phone ? { telephone: v.phone } : {}),
          knowsAbout: v.bestSuitedFor,
        },
      })),
    });
  }

  if (bundle.faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${pageUrl}#faq`,
      mainEntity: bundle.faqs.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: f.answer,
        },
      })),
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
      authorName: row.authorName,
      authorRole: row.authorRole,
      reviewerName: row.reviewerName || null,
      reviewerCreds: row.reviewerCreds || null,
      reviewedAt: reviewedIso,
      faqs,
      sections,
      vendors,
      guideImages,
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
      authorName: bundle.authorName,
      authorRole: bundle.authorRole,
      reviewerName: bundle.reviewerName || null,
      reviewerCreds: bundle.reviewerCreds || null,
      reviewedAt: bundle.reviewedAt || null,
      faqs: bundle.faqs || [],
      sections: bundle.sections || [],
      vendors: bundle.vendors || [],
      guideImages: bundle.guideImages || [],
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

export async function listPublishedGuides(geoFilter?: string): Promise<GeneratedSeoBundle[]> {
  const map = new Map<string, GeneratedSeoBundle>();

  try {
    const dir = getGuidesStorageDir();
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
    for (const file of files) {
      const raw = fs.readFileSync(path.join(dir, file), "utf8");
      const parsed = safeParse<GeneratedSeoBundle | null>(raw, null);
      if (parsed && parsed.slug && parsed.status === "PUBLISHED") {
        map.set(parsed.slug, withFreshSchema(parsed));
      }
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

  return items;
}

export async function getPublishedGuideBySlug(slug: string): Promise<GeneratedSeoBundle | null> {
  const cleanSlug = slug.replace(/[^a-z0-9-]/gi, "").toLowerCase();
  if (!cleanSlug) return null;

  let fsBundle: GeneratedSeoBundle | null = null;
  try {
    const filePath = path.join(getGuidesStorageDir(), `${cleanSlug}.json`);
    if (fs.existsSync(filePath)) {
      const parsed = safeParse<GeneratedSeoBundle | null>(fs.readFileSync(filePath, "utf8"), null);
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

  if (dbBundle && fsBundle) {
    return pickNewerGuide(dbBundle, fsBundle);
  }
  return dbBundle || fsBundle;
}

export async function getRelatedClusterGuides(
  current: GeneratedSeoBundle,
  limit = 4
): Promise<GeneratedSeoBundle[]> {
  const all = await listPublishedGuides();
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
  return prioritized.slice(0, limit);
}
