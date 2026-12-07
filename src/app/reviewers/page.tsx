import React from "react";
import type { Metadata } from "next";
import { getArchiveProfilesWithCounts } from "@/lib/seoEngine/authorProfileStore";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";
import { AuthorReviewerArchivePageView } from "@/components/seo/AuthorReviewerArchivePageView";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Technical & Building-Code Reviewers Archive (250+ Markets)",
  description:
    "Explore MyPrefabRoom country-level structural & building-code reviewers checking IRC, UK Class E, ABCB NCC, IS 800, Eurocode wind, thermal & seismic safety across 250+ markets.",
  alternates: { canonical: "/reviewers" },
  robots: { index: true, follow: true },
};

export default async function ReviewersIndexPage() {
  const [items, cfg] = await Promise.all([
    getArchiveProfilesWithCounts("REVIEWER"),
    getPublicSiteSeoConfig(),
  ]);

  return (
    <AuthorReviewerArchivePageView
      mode="REVIEWER"
      items={items}
      siteUrl={cfg.siteUrl}
    />
  );
}
