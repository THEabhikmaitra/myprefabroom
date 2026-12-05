import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  AUTHOR_PROFILES,
  getAuthorProfileBySlug,
  resolveAuthorProfile,
} from "@/lib/seoEngine/authorsCatalog";
import { listPublishedGuideSummaries } from "@/lib/seoEngine/guideReader";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";

export const revalidate = 3600;

export async function generateStaticParams() {
  return AUTHOR_PROFILES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const profile = getAuthorProfileBySlug(params.slug);
  if (!profile) return { title: "Author Not Found" };
  return {
    title: `${profile.name} — ${profile.role}`,
    description: profile.bio,
    alternates: { canonical: `/authors/${profile.slug}` },
  };
}

export default async function AuthorProfilePage({
  params,
}: {
  params: { slug: string };
}) {
  const profile = getAuthorProfileBySlug(params.slug);
  if (!profile) notFound();

  const allGuides = await listPublishedGuideSummaries().catch(() => []);
  const matchedGuides = allGuides
    .filter(
      (g) =>
        resolveAuthorProfile(g.authorName).slug === profile.slug ||
        (g.reviewerName && resolveAuthorProfile(g.reviewerName).slug === profile.slug)
    )
    .slice(0, 12);

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/authors/${profile.slug}`;
  const personJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        "@id": `${pageUrl}#profile`,
        url: pageUrl,
        mainEntity: {
          "@type": "Person",
          "@id": `${pageUrl}#person`,
          name: profile.name,
          jobTitle: profile.role,
          description: profile.bio,
          url: pageUrl,
          image: `${siteUrl}${profile.avatarUrl}`,
          worksFor: {
            "@type": "Organization",
            name: "MyPrefabRoom",
            url: siteUrl,
          },
          knowsAbout: profile.specialties,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Authors", item: `${siteUrl}/authors` },
          { "@type": "ListItem", position: 3, name: profile.name, item: pageUrl },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
      />
      <SiteHeader />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <nav aria-label="Breadcrumb" className="text-xs text-slate-600 flex items-center gap-2">
          <Link href="/" className="hover:underline">Home</Link>
          <span>/</span>
          <Link href="/authors" className="hover:underline">Authors</Link>
          <span>/</span>
          <span className="font-semibold text-emerald-800">{profile.name}</span>
        </nav>

        <section className="p-6 rounded-3xl bg-white border border-slate-200 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-4">
            <img
              src={profile.avatarUrl}
              alt={profile.name}
              width={72}
              height={72}
              className="w-18 h-18 rounded-full border-2 border-emerald-400 object-cover shrink-0"
            />
            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{profile.name}</h1>
              <div className="text-sm font-semibold text-cyan-800">{profile.role}</div>
              <div className="text-xs font-mono text-slate-600">{profile.credentials}</div>
            </div>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">{profile.bio}</p>

          <div className="space-y-1.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">Focus Areas</h2>
            <ul className="list-disc pl-5 text-xs sm:text-sm text-slate-700 space-y-1">
              {profile.specialties.map((sp) => (
                <li key={sp}>{sp}</li>
              ))}
            </ul>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
            <div className="font-bold text-slate-900">Editorial &amp; Verification Scope</div>
            <p>{profile.verificationScope}</p>
            <Link href="/about#editorial-methodology" className="inline-block font-semibold text-emerald-800 hover:underline pt-1">
              Read full AI &amp; Human Review Standards →
            </Link>
          </div>
        </section>

        {matchedGuides.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900">
              Recent Attributed Guides ({matchedGuides.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {matchedGuides.map((g) => (
                <Link
                  key={g.slug}
                  href={`/guides/${g.slug}`}
                  prefetch={false}
                  className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 transition space-y-1"
                >
                  <div className="text-[11px] font-mono text-cyan-800">{g.targetGeo} · {g.intent}</div>
                  <div className="text-sm font-bold text-slate-900">{g.title}</div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
