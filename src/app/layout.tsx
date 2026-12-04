import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthSessionProvider } from "@/components/providers/AuthSessionProvider";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";
import { CustomBodyHtmlSlot } from "@/components/seo/CustomHtmlInjector";
import { CookieConsentBanner } from "@/components/seo/CookieConsentBanner";
import { PwaRegister } from "@/components/pwa/PwaRegister";
import { WebMcpTools } from "@/components/seo/WebMcpTools";
import {
  DeferredThirdPartyScripts,
  type DeferredScriptSpec,
} from "@/components/seo/DeferredThirdPartyScripts";
import { parseSafeHeadTags } from "@/lib/seoEngine/headTagParser";
import { TopProgressBar } from "@/components/ui/TopProgressBar";
import { WebVitalsReporter } from "@/components/seo/WebVitalsReporter";
import { GLOBAL_CITY_HUBS, groupHubsByCountry, toPostalAddress } from "@/lib/seoEngine/regionalHubs";
import { buildHreflangLanguages } from "@/lib/seoEngine/hreflang";

export const revalidate = 3600;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com"),
  title: {
    default: "MyPrefabRoom — 3D Prefab Room Designer & Cost Estimator",
    template: "%s | MyPrefabRoom",
  },
  description:
    "Design prefab rooms, backyard offices & ADUs in 3D. Compare local factory quotes, crane costs, zoning permits & E-E-A-T buyer guides.",
  publisher: "MyPrefabRoom",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  appleWebApp: {
    capable: true,
    title: "MyPrefabRoom",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48", type: "image/x-icon" },
      { url: "/icons/icon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-96.png", sizes: "96x96", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    shortcut: [{ url: "/favicon.ico", type: "image/x-icon" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  alternates: {
    canonical: "/",
    languages: buildHreflangLanguages("/"),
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
  viewportFit: "cover",
  themeColor: "#10b981",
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
  const deferredScripts: DeferredScriptSpec[] = [
    ...(adsenseClient
      ? [
          {
            id: "adsense-loader",
            src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adsenseClient)}`,
            attrs: { crossOrigin: "anonymous" },
          },
        ]
      : []),
    ...scriptHeadTags.map((tag, idx) => {
      const { src, id: attrId, async: _a, defer: _d, ...restAttrs } = tag.attrs;
      return {
        id: attrId || (src ? `hdr-script-src-${idx}` : `hdr-script-inline-${idx}`),
        ...(src ? { src } : { inner: tag.inner }),
        attrs: restAttrs,
      };
    }),
  ];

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
        address: toPostalAddress(GLOBAL_CITY_HUBS[0]),
        areaServed: countryGroups.map((g) => ({
          "@type": "Country",
          name: g.countryName,
        })),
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
        <link rel="apple-touch-icon-precomposed" href="/icons/apple-touch-icon.png" />
        <link rel="publisher" href={siteUrl} />
        <link rel="ard" href="/.well-known/ard.json" />
        <link rel="alternate" type="text/markdown" href="/llms.txt" title="LLMs Text Index" />
        <link rel="alternate" type="application/rss+xml" title="MyPrefabRoom Prefab Room Guides" href="/feed.xml" />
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
      <body className="bg-slate-50 text-slate-900 antialiased min-h-[100dvh] w-full">
        <WebVitalsReporter />
        <TopProgressBar />
        <CustomBodyHtmlSlot html={siteCfg.bodyTopHtml} slotName="body-top" />
        <AuthSessionProvider>{children}</AuthSessionProvider>
        <CookieConsentBanner />
        <PwaRegister />
        <WebMcpTools />
        <CustomBodyHtmlSlot html={siteCfg.footerHtml} slotName="footer" />
        <DeferredThirdPartyScripts scripts={deferredScripts} />
      </body>
    </html>
  );
}
