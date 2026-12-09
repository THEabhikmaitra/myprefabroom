import fs from "fs";
import path from "path";
import v8 from "node:v8";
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
  formatLocalizedCatalogInr,
  getGeoMarketProfile,
} from "./geoPricing";
import { resolveHubForVendor, toPostalAddress } from "./regionalHubs";
import { getAuthorUrl, getReviewerUrl } from "./authorsCatalog";
import { findCountry } from "@/lib/geo/worldGeo";
import { normalizeGeoToCountryCode } from "./countryDeskGenerator";
import { isConsolidatedGuideSlug } from "./guideConsolidation";
import { upgradeLegacyContentYear } from "./humanizerPass";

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
  authorSlug?: string | null;
  reviewerName: string | null;
  reviewerCreds: string | null;
  reviewerSlug?: string | null;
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
  const dateIso = bundle.updatedAt || bundle.reviewedAt || "2026-12-02T00:00:00.000Z";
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

  const geoCountryCode = normalizeGeoToCountryCode(bundle.targetGeo);
  const geoCountry = geoCountryCode !== "GLOBAL" ? findCountry(geoCountryCode) : null;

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
    ...(geoCountry
      ? { areaServed: { "@type": "Country", name: geoCountry.name } }
      : {}),
    image: imageObjects,
    author: {
      "@type": "Person",
      "@id": `${siteUrl}#author-${(bundle.authorSlug || bundle.authorName).toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      name: bundle.authorName,
      jobTitle: bundle.authorRole,
      url: getAuthorUrl(bundle.authorSlug || bundle.authorName, siteUrl, bundle.targetGeo),
    },
    publisher: { "@id": `${siteUrl}#organization` },
  };

  if (bundle.reviewerName) {
    articleNode.reviewedBy = {
      "@type": "Person",
      "@id": `${siteUrl}#reviewer-${(bundle.reviewerSlug || bundle.reviewerName).toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
      name: bundle.reviewerName,
      description: bundle.reviewerCreds || "Structural & Modular Building Reviewer",
      url: getReviewerUrl(bundle.reviewerSlug || bundle.reviewerName, siteUrl, bundle.targetGeo),
    };
  }

  if (bundle.citations && bundle.citations.length > 0) {
    articleNode.citation = Array.from(
      new Set(
        bundle.citations
          .map((c) => c.reference)
          .filter((r) => typeof r === "string" && r.startsWith("http"))
      )
    );
  }

  // Only emit LocalBusiness entities for genuine approved database workshops (never benchmark placeholders)
  const verifiedRealVendors = (bundle.vendors || []).filter(
    (v) => v.vendorId && !String(v.vendorId).startsWith("benchmark-")
  );
  if (verifiedRealVendors.length > 0) {
    articleNode.mentions = verifiedRealVendors.map((v, idx) => {
      const hub = resolveHubForVendor(v.city, idx, bundle.targetGeo);
      const entryRateLabel = formatLocalizedCatalogInr(v.cabin20PriceInr || 245000, bundle.targetGeo);
      return {
        "@type": "LocalBusiness",
        "@id": `${pageUrl}#provider-${idx + 1}`,
        name: v.companyName,
        url: `${siteUrl}/makers`,
        image: `${siteUrl}/og-prefab-studio.png`,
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
          ? `${siteUrl}/embed/floorplan/${encodeURIComponent(bundle.linkedPresetCode)}`
          : `${siteUrl}/guides/${bundle.slug}#video`),
    });
  }

  return {
    "@context": "https://schema.org",
    "@graph": graph,
  };
}

function sanitizeBundleAuxFields(input: {
  keyStats: SeoKeyStat[];
  citations: SeoCitation[];
  guideImages: SeoGuideImage[];
  video?: SeoGuideVideo | null;
  priceVerifiedDate?: string | null;
}): {
  keyStats: SeoKeyStat[];
  citations: SeoCitation[];
  guideImages: SeoGuideImage[];
  video: SeoGuideVideo | null;
  priceVerifiedDate: string | null;
} {
  return {
    keyStats: (input.keyStats || []).map((k) => ({
      ...k,
      label: upgradeLegacyContentYear(k.label),
      value: upgradeLegacyContentYear(k.value),
      context: upgradeLegacyContentYear(k.context),
    })),
    citations: (input.citations || []).map((c) => ({
      ...c,
      title: upgradeLegacyContentYear(c.title),
      publisher: upgradeLegacyContentYear(c.publisher),
      year: upgradeLegacyContentYear(c.year),
    })),
    guideImages: (input.guideImages || []).map((img) => ({
      ...img,
      alt: upgradeLegacyContentYear(img.alt),
      ...(img.caption ? { caption: upgradeLegacyContentYear(img.caption) } : {}),
    })),
    video: input.video
      ? {
          ...input.video,
          title: upgradeLegacyContentYear(input.video.title),
          description: upgradeLegacyContentYear(input.video.description),
        }
      : null,
    priceVerifiedDate: input.priceVerifiedDate ? upgradeLegacyContentYear(input.priceVerifiedDate) : null,
  };
}

function sanitizeLegacyBundleContent(
  sections: SeoSectionBlock[],
  citations: SeoCitation[],
  contentMarkdown: string
): {
  sections: SeoSectionBlock[];
  citations: SeoCitation[];
  contentMarkdown: string;
} {
  const cleanHeaderLinePeriods = (md: string): string => {
    const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
    return lines
      .map((line, idx) => {
        const next = idx + 1 < lines.length ? lines[idx + 1].trim() : "";
        if (line.includes("|") && /^\|\s*:?-{2,}:?/.test(next)) {
          return line.replace(/([A-Za-z0-9)%\]])\.(\s*\|)/g, "$1$2");
        }
        return line;
      })
      .join("\n");
  };

  const cleanedSections = sections
    .filter((s) => !/^Deep Engineering Appendix \d+:/i.test(String(s?.heading || "")))
    .map((s) => ({
      ...s,
      heading: upgradeLegacyContentYear(String(s.heading || "")),
      markdown: upgradeLegacyContentYear(cleanHeaderLinePeriods(s.markdown || "")),
    }));
  const effectiveSections =
    cleanedSections.length >= 6
      ? cleanedSections
      : sections.map((s) => ({
          ...s,
          heading: upgradeLegacyContentYear(String(s.heading || "")),
          markdown: upgradeLegacyContentYear(cleanHeaderLinePeriods(s.markdown || "")),
        }));

  const seenRefs = new Set<string>();
  const dedupedCitations = citations.filter((c) => {
    const ref = String(c?.reference || "").trim().toLowerCase().replace(/\/+$/, "");
    if (!ref || seenRefs.has(ref)) return false;
    seenRefs.add(ref);
    return true;
  });

  // Preserve Direct Answer intro & Methodology footer (with internal links) when stripping appendices
  const strippedMarkdown = upgradeLegacyContentYear(
    cleanHeaderLinePeriods(
      effectiveSections.length !== sections.length
        ? String(contentMarkdown || "").replace(
            /\n+## Deep Engineering Appendix \d+:[\s\S]*?(?=\n+## (?!Deep Engineering Appendix \d+:)|$)/gi,
            ""
          )
        : contentMarkdown
    )
  );

  return {
    sections: effectiveSections,
    citations: dedupedCitations,
    contentMarkdown: strippedMarkdown,
  };
}

export function mapDbPostToBundle(row: any): GeneratedSeoBundle {
  const rawSections = safeParse<SeoSectionBlock[]>(row.sectionsJson, []);
  const faqs = safeParse<SeoFaqItem[]>(row.faqJson, []);
  const keyStats = safeParse<SeoKeyStat[]>(row.keyStatsJson, []);
  const rawCitations = safeParse<SeoCitation[]>(row.citationsJson, []);
  const { sections, citations, contentMarkdown } = sanitizeLegacyBundleContent(
    rawSections,
    rawCitations,
    row.contentMarkdown
  );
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
  const cleanTitle = upgradeLegacyContentYear(row.title);
  const cleanMetaTitle = upgradeLegacyContentYear(row.metaTitle);
  const cleanMetaDesc = upgradeLegacyContentYear(row.metaDesc);
  const cleanKeyword = upgradeLegacyContentYear(row.keyword);
  const cleanTldr = upgradeLegacyContentYear(row.tldrAnswer);
  const cleanFaqs = faqs.map((f) => ({
    ...f,
    question: upgradeLegacyContentYear(f.question),
    answer: upgradeLegacyContentYear(f.answer),
  }));
  const cleanAux = sanitizeBundleAuxFields({
    keyStats,
    citations,
    guideImages,
    priceVerifiedDate: row.priceVerifiedDate || null,
  });

  return {
    slug: row.slug,
    title: cleanTitle,
    metaTitle: cleanMetaTitle,
    metaDesc: cleanMetaDesc,
    targetGeo: row.targetGeo,
    keyword: cleanKeyword,
    intent: row.intent,
    clusterRole: row.clusterRole || "PILLAR",
    parentPillarSlug: row.parentPillarSlug || null,
    status: row.status,
    tldrAnswer: cleanTldr,
    sections,
    contentMarkdown,
    wordCount: row.wordCount,
    readingMinutes: row.readingMinutes,
    faqs: cleanFaqs,
    keyStats: cleanAux.keyStats,
    citations: cleanAux.citations,
    vendors,
    guideImages: cleanAux.guideImages,
    ymylDisclaimer: upgradeLegacyContentYear(row.ymylDisclaimer),
    sponsorshipDisclosure: upgradeLegacyContentYear(
      row.sponsorshipDisclosure ||
        "Evaluation methodology scores verified fabricators on specs, delivery options, and warranty. Sponsored listings are labeled separately."
    ),
    priceVerifiedDate: cleanAux.priceVerifiedDate,
    authorName: row.authorName,
    authorRole: row.authorRole,
    authorSlug: row.authorSlug || null,
    reviewerName: row.reviewerName || null,
    reviewerCreds: row.reviewerCreds || null,
    reviewerSlug: row.reviewerSlug || null,
    reviewedAt: reviewedIso,
    linkedPresetCode: row.linkedPresetCode || null,
    score,
    pushedLiveAt: pushedIso,
    schemaJsonLd: buildSchemaJsonLd({
      slug: row.slug,
      title: cleanTitle,
      metaDesc: cleanMetaDesc,
      keyword: cleanKeyword,
      targetGeo: row.targetGeo,
      authorName: row.authorName,
      authorRole: row.authorRole,
      authorSlug: row.authorSlug || null,
      reviewerName: row.reviewerName || null,
      reviewerCreds: row.reviewerCreds || null,
      reviewerSlug: row.reviewerSlug || null,
      reviewedAt: reviewedIso,
      faqs: cleanFaqs,
      sections,
      vendors,
      guideImages: cleanAux.guideImages,
      citations: cleanAux.citations,
      linkedPresetCode: row.linkedPresetCode || null,
      wordCount: row.wordCount,
      updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : undefined,
    }),
  };
}

function withFreshSchema(bundle: GeneratedSeoBundle): GeneratedSeoBundle {
  const normalized = sanitizeLegacyBundleContent(
    bundle.sections || [],
    bundle.citations || [],
    bundle.contentMarkdown || ""
  );
  const cleanTitle = upgradeLegacyContentYear(bundle.title);
  const cleanMetaTitle = upgradeLegacyContentYear(bundle.metaTitle);
  const cleanMetaDesc = upgradeLegacyContentYear(bundle.metaDesc);
  const cleanKeyword = upgradeLegacyContentYear(bundle.keyword);
  const cleanTldr = upgradeLegacyContentYear(bundle.tldrAnswer);
  const cleanFaqs = (bundle.faqs || []).map((f) => ({
    ...f,
    question: upgradeLegacyContentYear(f.question),
    answer: upgradeLegacyContentYear(f.answer),
  }));
  const cleanAux = sanitizeBundleAuxFields({
    keyStats: bundle.keyStats || [],
    citations: normalized.citations,
    guideImages: bundle.guideImages || [],
    video: bundle.video || null,
    priceVerifiedDate: bundle.priceVerifiedDate || null,
  });
  return {
    ...bundle,
    title: cleanTitle,
    metaTitle: cleanMetaTitle,
    metaDesc: cleanMetaDesc,
    keyword: cleanKeyword,
    tldrAnswer: cleanTldr,
    faqs: cleanFaqs,
    keyStats: cleanAux.keyStats,
    guideImages: cleanAux.guideImages,
    video: cleanAux.video,
    priceVerifiedDate: cleanAux.priceVerifiedDate,
    ymylDisclaimer: upgradeLegacyContentYear(bundle.ymylDisclaimer),
    sponsorshipDisclosure: upgradeLegacyContentYear(bundle.sponsorshipDisclosure),
    sections: normalized.sections,
    citations: cleanAux.citations,
    contentMarkdown: normalized.contentMarkdown,
    schemaJsonLd: buildSchemaJsonLd({
      slug: bundle.slug,
      title: cleanTitle,
      metaDesc: cleanMetaDesc,
      keyword: cleanKeyword,
      targetGeo: bundle.targetGeo,
      authorName: bundle.authorName,
      authorRole: bundle.authorRole,
      authorSlug: bundle.authorSlug || null,
      reviewerName: bundle.reviewerName || null,
      reviewerCreds: bundle.reviewerCreds || null,
      reviewerSlug: bundle.reviewerSlug || null,
      reviewedAt: bundle.reviewedAt || null,
      faqs: cleanFaqs,
      sections: normalized.sections,
      vendors: bundle.vendors || [],
      guideImages: cleanAux.guideImages,
      citations: cleanAux.citations,
      linkedPresetCode: bundle.linkedPresetCode || null,
      video: cleanAux.video,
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
  authorSlug?: string | null;
  reviewerName: string | null;
  reviewerSlug?: string | null;
  pushedLiveAt: string | null;
  reviewedAt: string | null;
}

function toSummary(obj: Record<string, any>): PublishedGuideSummary {
  const pushedLiveAt = obj.pushedLiveAt ? new Date(obj.pushedLiveAt).toISOString() : null;
  const reviewedAt = obj.reviewedAt ? new Date(obj.reviewedAt).toISOString() : null;
  return {
    slug: String(obj.slug),
    title: upgradeLegacyContentYear(String(obj.title || "")),
    metaDesc: upgradeLegacyContentYear(String(obj.metaDesc || "")),
    targetGeo: String(obj.targetGeo || "GLOBAL"),
    keyword: upgradeLegacyContentYear(String(obj.keyword || "")),
    intent: String(obj.intent || "COST"),
    clusterRole: String(obj.clusterRole || "PILLAR"),
    parentPillarSlug: obj.parentPillarSlug ? String(obj.parentPillarSlug) : null,
    tldrAnswer: upgradeLegacyContentYear(String(obj.tldrAnswer || "")),
    wordCount: Number(obj.wordCount || 0),
    readingMinutes: Number(obj.readingMinutes || 25),
    authorName: String(obj.authorName || "Arjun Mehta"),
    authorSlug: obj.authorSlug ? String(obj.authorSlug) : null,
    reviewerName: obj.reviewerName ? String(obj.reviewerName) : null,
    reviewerSlug: obj.reviewerSlug ? String(obj.reviewerSlug) : null,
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

const GUIDE_V8_CACHE_FILE = path.join(process.cwd(), "storage", ".cache", "guide-summaries.v8bin");

export function clearGuideReaderCache(): void {
  _summaryMemCache.clear();
  _guideBySlugMemCache.clear();
  _fullMemCache.clear();
  _summaryInFlight.clear();
  _fullInFlight.clear();
  try {
    if (fs.existsSync(GUIDE_V8_CACHE_FILE)) {
      fs.unlinkSync(GUIDE_V8_CACHE_FILE);
    }
  } catch {
    // Ignore cache unlink errors on read-only FS or mocks
  }
}

async function readGuideDirectorySummariesFast(): Promise<PublishedGuideSummary[]> {
  const dir = getGuidesStorageDir();
  const [dirStat, allFiles] = await Promise.all([
    fs.promises.stat(dir).catch(() => null),
    fs.promises.readdir(dir),
  ]);
  const jsonFiles = allFiles.filter((f) => f.endsWith(".json"));
  const dirMtimeMs = dirStat ? Math.round(dirStat.mtimeMs) : 0;

  try {
    if (dirMtimeMs > 0 && fs.existsSync(GUIDE_V8_CACHE_FILE)) {
      const bin = await fs.promises.readFile(GUIDE_V8_CACHE_FILE);
      const cached = v8.deserialize(bin) as {
        cacheVersion?: number;
        dirMtimeMs?: number;
        fileCount?: number;
        items?: PublishedGuideSummary[];
      };
      if (
        cached &&
        cached.cacheVersion === 2 &&
        cached.dirMtimeMs === dirMtimeMs &&
        cached.fileCount === jsonFiles.length &&
        Array.isArray(cached.items)
      ) {
        return cached.items;
      }
    }
  } catch {
    // Corrupted or missing v8bin cache — fall through cleanly to rebuild
  }

  const results: PublishedGuideSummary[] = [];
  const CHUNK_SIZE = 32;
  for (let i = 0; i < jsonFiles.length; i += CHUNK_SIZE) {
    const batch = jsonFiles.slice(i, i + CHUNK_SIZE);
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
        results.push(toSummary(item));
      }
    }
  }

  try {
    await fs.promises.mkdir(path.dirname(GUIDE_V8_CACHE_FILE), { recursive: true });
    await fs.promises.writeFile(
      GUIDE_V8_CACHE_FILE,
      v8.serialize({ cacheVersion: 2, dirMtimeMs, fileCount: jsonFiles.length, items: results })
    );
  } catch {
    // Non-fatal if cache dir is read-only
  }

  return results;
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
      const fsSummaries = await readGuideDirectorySummariesFast();
      for (const summary of fsSummaries) {
        map.set(summary.slug, summary);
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
          authorSlug: true,
          reviewerName: true,
          reviewerSlug: true,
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

    let items = Array.from(map.values()).filter((g) => !isConsolidatedGuideSlug(g.slug));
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

    let items = Array.from(map.values()).filter((g) => !isConsolidatedGuideSlug(g.slug));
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
  if (!cleanSlug || isConsolidatedGuideSlug(cleanSlug)) return null;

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
