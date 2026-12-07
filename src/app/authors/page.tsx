import React from "react";
import type { Metadata } from "next";
import { getArchiveProfilesWithCounts } from "@/lib/seoEngine/authorProfileStore";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";
import { AuthorReviewerArchivePageView } from "@/components/seo/AuthorReviewerArchivePageView";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Country Authors Archive (250+ Markets)",
  description:
    "Browse MyPrefabRoom country-specific modular architects, porta cabin cost researchers, and regional container construction writers across 250+ markets.",
  alternates: { canonical: "/authors" },
  robots: { index: true, follow: true },
};

export default async function AuthorsIndexPage() {
  const [items, cfg] = await Promise.all([
    getArchiveProfilesWithCounts("AUTHOR"),
    getPublicSiteSeoConfig(),
  ]);

  return (
    <AuthorReviewerArchivePageView
      mode="AUTHOR"
      items={items}
      siteUrl={cfg.siteUrl}
    />
  );
}
