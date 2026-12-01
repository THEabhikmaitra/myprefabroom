import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { AuthSessionProvider } from "@/components/providers/AuthSessionProvider";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";
import { CustomBodyHtmlSlot } from "@/components/seo/CustomHtmlInjector";
import { CookieConsentBanner } from "@/components/seo/CookieConsentBanner";
import { parseSafeHeadTags } from "@/lib/seoEngine/headTagParser";
import { TopProgressBar } from "@/components/ui/TopProgressBar";
import { WebVitalsReporter } from "@/components/seo/WebVitalsReporter";
import { GLOBAL_CITY_HUBS, groupHubsByCountry, toPostalAddress } from "@/lib/seoEngine/regionalHubs";

export const revalidate = 120;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com"),
  title: {
    default: "MyPrefabRoom — 3D Prefab Room Designer & Cost Estimator",
    template: "%s | MyPrefabRoom",
  },
  description:
    "Design prefab rooms, backyard offices & ADUs in 3D. Compare local factory quotes, crane costs, zoning permits & E-E-A-T buyer guides.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    siteName: "MyPrefabRoom",
    type: "website",
    images: [
      {
        url: "/og-prefab-studio.png",
        width: 1200,
        height: 630,
        alt: "MyPrefabRoom 3D Prefab Room Configurator & Cost Estimator",
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f8fafc",
};

function parseValidCustomSchema(raw: string): Record<string, any> | null {
  if (!raw?.trim()) return null;
  try {
    const parsed = JSON.parse(raw.trim());
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const siteCfg = await getPublicSiteSeoConfig();
  const siteUrl = siteCfg.siteUrl;
  const headTags = parseSafeHeadTags(siteCfg.headerHtml);
  const nonScriptHeadTags = headTags.filter((t) => t.tag !== "script");
  const scriptHeadTags = headTags.filter((t) => t.tag === "script");
  const customGlobalSchema = parseValidCustomSchema(siteCfg.customGlobalSchemaJson);
  const adsenseClient = (process.env.NEXT_PUBLIC_ADSENSE_CLIENT || "").trim();

  const siteCreatedIso = "2024-01-15T00:00:00Z";
  const siteModifiedIso = new Date().toISOString().split("T")[0] + "T00:00:00Z";

  const countryGroups = groupHubsByCountry(GLOBAL_CITY_HUBS);
  const rootGraph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}#organization`,
        name: "MyPrefabRoom",
        url: siteUrl,
        description: siteCfg.llmsSummaryNote,
        foundingDate: "2024",
        telephone: GLOBAL_CITY_HUBS[0].telephone,
        email: "support@myprefabroom.com",
        address: GLOBAL_CITY_HUBS.map(toPostalAddress),
        areaServed: [
          ...countryGroups.map((g) => ({
            "@type": "Country",
            name: g.countryName,
          })),
          ...GLOBAL_CITY_HUBS.map((h) => ({
            "@type": "City",
            name: `${h.city}, ${h.region}`,
          })),
        ],
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          telephone: GLOBAL_CITY_HUBS[0].telephone,
          email: "support@myprefabroom.com",
          url: `${siteUrl}/contact`,
          areaServed: countryGroups.map((g) => g.country),
          availableLanguage: ["English", "Hindi", "Arabic", "German"],
        },
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/brand-logo.png`,
          width: 512,
          height: 512,
          caption: "MyPrefabRoom Logo",
        },
        image: `${siteUrl}/og-prefab-studio.png`,
        sameAs: [
          `${siteUrl}`,
        ],
      },
      {
        "@type": "Person",
        "@id": `${siteUrl}#author-arjun-mehta`,
        name: "Arjun Mehta",
        jobTitle: "Modular Construction Specialist & 3D Design Lead",
        image: `${siteUrl}/authors/arjun-mehta.svg`,
        worksFor: { "@id": `${siteUrl}#organization` },
        url: `${siteUrl}/about`,
      },
      {
        "@type": "Person",
        "@id": `${siteUrl}#reviewer-dr-priya-nair`,
        name: "Dr. Priya Nair",
        jobTitle: "Licensed Structural & Modular Building Reviewer (PE)",
        image: `${siteUrl}/authors/priya-nair.svg`,
        worksFor: { "@id": `${siteUrl}#organization` },
        url: `${siteUrl}/about`,
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}#website`,
        url: siteUrl,
        name: "MyPrefabRoom",
        dateCreated: siteCreatedIso,
        dateModified: siteModifiedIso,
        publisher: { "@id": `${siteUrl}#organization` },
        author: { "@id": `${siteUrl}#author-arjun-mehta` },
        potentialAction: {
          "@type": "SearchAction",
          target: `${siteUrl}/guides?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };

  return (
    <html lang="en" className="light">
      <head>
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="alternate" type="application/rss+xml" title="MyPrefabRoom Prefab Room Guides" href="/feed.xml" />
        <link rel="preconnect" href="https://www.googletagmanager.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://scripts.clarity.ms" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(rootGraph) }}
        />
        {customGlobalSchema && (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(customGlobalSchema) }}
          />
        )}
        {nonScriptHeadTags.map((tag, idx) => {
          if (tag.tag === "meta") return <meta key={`ch-m-${idx}`} {...tag.attrs} />;
          if (tag.tag === "link") return <link key={`ch-l-${idx}`} {...tag.attrs} />;
          return <style key={`ch-st-${idx}`} {...tag.attrs} dangerouslySetInnerHTML={{ __html: tag.inner }} />;
        })}
      </head>
      <body className="bg-slate-50 text-slate-900 antialiased min-h-screen">
        <WebVitalsReporter />
        <TopProgressBar />
        <CustomBodyHtmlSlot html={siteCfg.bodyTopHtml} slotName="body-top" />
        <AuthSessionProvider>{children}</AuthSessionProvider>
        <CookieConsentBanner />
        <CustomBodyHtmlSlot html={siteCfg.footerHtml} slotName="footer" />
        {adsenseClient && (
          <Script
            id="adsense-loader"
            strategy="lazyOnload"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adsenseClient)}`}
            crossOrigin="anonymous"
          />
        )}
        {scriptHeadTags.map((tag, idx) => {
          const { src, id: attrId, async: _a, defer: _d, ...restAttrs } = tag.attrs;
          return src ? (
            <Script
              key={`ch-sc-${idx}`}
              id={attrId || `hdr-script-src-${idx}`}
              strategy="lazyOnload"
              src={src}
              {...restAttrs}
            />
          ) : (
            <Script
              key={`ch-sc-${idx}`}
              id={attrId || `hdr-script-inline-${idx}`}
              strategy="lazyOnload"
              {...restAttrs}
              dangerouslySetInnerHTML={{ __html: tag.inner }}
            />
          );
        })}
      </body>
    </html>
  );
}
