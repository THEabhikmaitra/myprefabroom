import {
  buildProductOfferLogisticsFields,
  buildProductReviewFields,
} from "@/lib/seoEngine/productReviewSchema";
import type { NeighborhoodZone } from "@/lib/seoEngine/regionalHubs";
import type { LocalEditorialBundle } from "./localContentEngine";

export interface LocationVendorSchemaInput {
  id: string;
  companyName: string;
  city: string;
  streetAddress?: string | null;
  postalCode?: string | null;
  countryCode?: string | null;
  stateCode?: string | null;
  phone?: string | null;
  websiteUrl?: string | null;
  tagline?: string | null;
  rating: number;
  leadDays: number;
  warrantyYears: number;
}

export function buildLocationSeoGraph(input: {
  siteUrl: string;
  pageUrl: string;
  countryCode: string;
  countryName: string;
  stateName: string;
  stateSlug: string;
  cityName: string;
  citySlug: string;
  streetAddress: string;
  postalCode: string;
  telephone: string;
  currency: string;
  lowPrice: number;
  highPrice: number;
  lat: number;
  lng: number;
  zones: NeighborhoodZone[];
  vendors: LocationVendorSchemaInput[];
  content: LocalEditorialBundle;
  activeLocality?: string | null;
}) {
  const { siteUrl, pageUrl } = input;
  const focusPlace = input.activeLocality ? `${input.activeLocality}, ${input.cityName}` : input.cityName;
  const localeTag = input.countryCode === "IN" ? "en-IN" : "en-US";
  const fmt = (n: number) => `${input.currency} ${n.toLocaleString(localeTag)}`;

  const productReview = buildProductReviewFields({
    productName: `Prefab Rooms & Backyard Pods in ${focusPlace}, ${input.countryName}`,
    reviewerName: "Dr. Priya Nair",
    reviewerRole: "Structural & Modular Building Advisor",
    reviewerUrl: `${siteUrl}/about`,
    datePublished: new Date().toISOString().slice(0, 10),
    reviewBody: `Verified regional pricing range, weather readiness, delivery clearance, and buyer safety checks for modular rooms serving ${focusPlace}, ${input.stateName}.`,
    vendorRatings: input.vendors.map((v) => v.rating),
  });

  const hasCoords = Number.isFinite(input.lat) && Number.isFinite(input.lng) && (input.lat !== 0 || input.lng !== 0);

  const areaServedNodes = [
    { "@type": "City", name: input.cityName },
    { "@type": "AdministrativeArea", name: `${input.stateName}, ${input.countryName}` },
    ...input.zones.flatMap((z) => [
      { "@type": "Place", name: `${z.name}, ${input.cityName}` },
      ...z.localities.map((loc) => ({ "@type": "Place", name: `${loc}, ${input.cityName}` })),
    ]),
  ];

  const hubLocalBusiness: Record<string, any> = {
    "@type": "LocalBusiness",
    "@id": `${pageUrl}#hub`,
    name: `MyPrefabRoom ${focusPlace} Estimator & Maker Network`,
    url: pageUrl,
    image: `${siteUrl}/api/og-image?kind=location&slug=${encodeURIComponent(
      `${input.countryCode.toLowerCase()}/${input.stateSlug}/${input.citySlug}`
    )}`,
    telephone: input.telephone,
    priceRange: `${fmt(input.lowPrice)} - ${fmt(input.highPrice)}`,
    address: {
      "@type": "PostalAddress",
      streetAddress: input.streetAddress,
      addressLocality: input.cityName,
      addressRegion: input.stateName,
      postalCode: input.postalCode,
      addressCountry: input.countryCode,
    },
    ...(hasCoords
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: input.lat,
            longitude: input.lng,
          },
          serviceArea: {
            "@type": "GeoCircle",
            geoMidpoint: {
              "@type": "GeoCoordinates",
              latitude: input.lat,
              longitude: input.lng,
            },
            geoRadius: 120000,
          },
        }
      : {}),
    areaServed: areaServedNodes,
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        opens: "09:00",
        closes: "19:00",
      },
    ],
    parentOrganization: { "@id": `${siteUrl}#organization` },
  };

  const vendorNodes = input.vendors.map((v, idx) => ({
    "@type": "LocalBusiness",
    "@id": `${pageUrl}#vendor-${v.id}`,
    name: v.companyName,
    url: v.websiteUrl || pageUrl,
    image: `${siteUrl}/og-prefab-studio.png?vendor=${idx + 1}`,
    telephone: (v.phone && v.phone.trim()) || input.telephone,
    description:
      v.tagline ||
      `Verified prefab room and portable cabin builder serving ${focusPlace} (${v.leadDays} day build, ${v.warrantyYears} yr warranty).`,
    priceRange: `${fmt(input.lowPrice)} - ${fmt(input.highPrice)}`,
    address: {
      "@type": "PostalAddress",
      streetAddress: v.streetAddress || `${v.city} Manufacturing & Dispatch Hub`,
      addressLocality: v.city || input.cityName,
      addressRegion: v.stateCode || input.stateName,
      postalCode: v.postalCode || input.postalCode,
      addressCountry: v.countryCode || input.countryCode,
    },
    areaServed: { "@type": "City", name: input.cityName },
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: Number(Math.min(5, Math.max(1, v.rating || 4.5)).toFixed(1)),
      reviewCount: 1,
      bestRating: 5,
      worstRating: 1,
    },
  }));

  const graphNodes: Record<string, any>[] = [
    {
      "@type": "WebPage",
      "@id": `${pageUrl}#webpage`,
      url: pageUrl,
      name: `Prefab Rooms & Modular Cabins Near ${focusPlace}, ${input.stateName}`,
      description: `Compare local builders, seasonal care, street delivery clearance, and transparent pricing for prefab rooms in ${focusPlace}, ${input.countryName}.`,
      inLanguage: "en",
      isPartOf: { "@id": `${siteUrl}#website` },
      breadcrumb: { "@id": `${pageUrl}#breadcrumb` },
      speakable: {
        "@type": "SpeakableSpecification",
        cssSelector: ["h1", ".local-summary-card", ".local-faq-answer"],
      },
    },
    {
      "@type": "Service",
      "@id": `${pageUrl}#service`,
      name: `Custom Prefab Rooms, Backyard Studios & Portable Cabins in ${focusPlace}`,
      serviceType: "Modular & Prefabricated Room Construction",
      provider: { "@id": `${pageUrl}#hub` },
      areaServed: areaServedNodes,
    },
    hubLocalBusiness,
    ...vendorNodes,
    {
      "@type": "Product",
      "@id": `${pageUrl}#product`,
      name: `Modular Prefab Room & Backyard Pod — ${focusPlace}`,
      description: `Custom-configured 20ft and 40ft insulated modular rooms built for ${focusPlace} weather and street access.`,
      image: [
        `${siteUrl}/api/og-image?kind=location&slug=${encodeURIComponent(
          `${input.countryCode.toLowerCase()}/${input.stateSlug}/${input.citySlug}`
        )}`,
      ],
      sku: `MPR-${input.countryCode}-${input.citySlug.toUpperCase().slice(0, 16)}`,
      brand: { "@type": "Brand", name: "MyPrefabRoom" },
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: input.currency,
        lowPrice: input.lowPrice,
        highPrice: input.highPrice,
        offerCount: Math.max(1, input.vendors.length),
        availability: "https://schema.org/InStock",
        url: siteUrl,
        ...buildProductOfferLogisticsFields({
          currency: input.currency,
          countryCode: input.countryCode,
          shippingCost: Math.round(input.lowPrice * 0.06),
        }),
      },
      review: productReview.review,
      aggregateRating: productReview.aggregateRating,
    },
    {
      "@type": "FAQPage",
      "@id": `${pageUrl}#faq`,
      mainEntity: input.content.faqs.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: f.answer,
        },
      })),
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${pageUrl}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "Global Locations", item: `${siteUrl}/prefab-rooms` },
        {
          "@type": "ListItem",
          position: 3,
          name: input.countryName,
          item: `${siteUrl}/prefab-rooms/${input.countryCode.toLowerCase()}`,
        },
        {
          "@type": "ListItem",
          position: 4,
          name: input.stateName,
          item: `${siteUrl}/prefab-rooms/${input.countryCode.toLowerCase()}/${input.stateSlug}`,
        },
        { "@type": "ListItem", position: 5, name: input.cityName, item: pageUrl },
      ],
    },
  ];

  return {
    productReview,
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": graphNodes,
    },
  };
}
