import React from "react";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { getProfileDetailWithMatches } from "@/lib/seoEngine/authorProfileStore";
import { getPublicSiteSeoConfig } from "@/lib/seoEngine/siteConfigReader";
import { CountryProfileDetailView } from "@/components/seo/CountryProfileDetailView";

export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const { profile } = await getProfileDetailWithMatches(params.slug);
  if (!profile) return { title: "Reviewer Not Found" };
  return {
    title: `${profile.name} (${profile.countryName}) — ${profile.role}`,
    description: profile.bio.replace(/\n+/g, " ").slice(0, 158),
    alternates: { canonical: `/reviewers/${profile.slug}` },
    robots: { index: true, follow: true },
  };
}

export default async function ReviewerProfilePage({
  params,
}: {
  params: { slug: string };
}) {
  const [{ profile, pairedCounterpart, matchedGuides }, cfg] = await Promise.all([
    getProfileDetailWithMatches(params.slug),
    getPublicSiteSeoConfig(),
  ]);

  if (!profile) notFound();
  if (profile.profileType === "AUTHOR") {
    permanentRedirect(`/authors/${profile.slug}`);
  }

  return (
    <CountryProfileDetailView
      profile={profile}
      pairedCounterpart={pairedCounterpart}
      matchedGuides={matchedGuides}
      siteUrl={cfg.siteUrl}
    />
  );
}
