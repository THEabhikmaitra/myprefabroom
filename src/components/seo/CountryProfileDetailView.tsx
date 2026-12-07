import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ShieldCheck, Users, Globe, ArrowRight, CheckCircle2 } from "lucide-react";
import type { CountryAuthorReviewerRecord } from "@/lib/seoEngine/countryDeskGenerator";
import type { PublishedGuideSummary } from "@/lib/seoEngine/guideReader";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { findCountry } from "@/lib/geo/worldGeo";

export const CountryProfileDetailView: React.FC<{
  profile: CountryAuthorReviewerRecord;
  pairedCounterpart: CountryAuthorReviewerRecord | null;
  matchedGuides: PublishedGuideSummary[];
  siteUrl: string;
}> = ({ profile, pairedCounterpart, matchedGuides, siteUrl }) => {
  const isReviewer = profile.profileType === "REVIEWER";
  const indexPath = isReviewer ? "/reviewers" : "/authors";
  const indexLabel = isReviewer ? "Technical Reviewers" : "Authors";
  const pageUrl = `${siteUrl}${indexPath}/${profile.slug}`;
  const countryMeta = profile.countryCode !== "GLOBAL" ? findCountry(profile.countryCode) : null;

  const personJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        "@id": `${pageUrl}#profile`,
        url: pageUrl,
        name: `${profile.name} — ${profile.countryName}`,
        mainEntity: {
          "@type": "Person",
          "@id": `${pageUrl}#person`,
          name: profile.name,
          jobTitle: profile.role,
          description: profile.bio.replace(/\n+/g, " "),
          url: pageUrl,
          image: profile.avatarUrl.startsWith("http")
            ? profile.avatarUrl
            : `${siteUrl}${profile.avatarUrl}`,
          worksFor: {
            "@type": "Organization",
            name: "MyPrefabRoom",
            url: siteUrl,
          },
          ...(profile.sameAs.length > 0 ? { sameAs: profile.sameAs } : {}),
          ...(countryMeta
            ? {
                nationality: { "@type": "Country", name: countryMeta.name },
                workLocation: { "@type": "Country", name: countryMeta.name },
              }
            : {}),
          knowsAbout: [...profile.specialties, ...profile.localCodes].slice(0, 8),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          { "@type": "ListItem", position: 2, name: indexLabel, item: `${siteUrl}${indexPath}` },
          { "@type": "ListItem", position: 3, name: profile.name, item: pageUrl },
        ],
      },
    ],
  };

  const bioParagraphs = profile.bio
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }}
      />
      <SiteHeader />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
        <nav aria-label="Breadcrumb" className="text-xs text-slate-600 flex flex-wrap items-center gap-2">
          <Link href="/" className="hover:underline">Home</Link>
          <span>/</span>
          <Link href={indexPath} className="hover:underline">{indexLabel}</Link>
          <span>/</span>
          <span className="font-semibold text-emerald-800">{profile.name} ({profile.countryCode})</span>
        </nav>

        <section className="p-6 sm:p-7 rounded-3xl bg-white border border-slate-200 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <Image
                src={profile.avatarUrl}
                alt={profile.name}
                width={80}
                height={80}
                unoptimized
                className={`w-20 h-20 rounded-full border-2 object-cover shrink-0 ${
                  isReviewer ? "border-cyan-400" : "border-emerald-400"
                }`}
              />
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-0.5 rounded-full font-bold border ${
                      isReviewer
                        ? "bg-cyan-50 border-cyan-200 text-cyan-900"
                        : "bg-emerald-50 border-emerald-200 text-emerald-900"
                    }`}
                  >
                    {isReviewer ? <ShieldCheck className="w-3 h-3" /> : <Users className="w-3 h-3" />}
                    {isReviewer ? "Technical Reviewer" : "Regional Author"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-800 font-semibold">
                    <Globe className="w-3 h-3" />
                    {profile.countryName} ({profile.countryCode})
                  </span>
                  {profile.licenseNumber && (
                    <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                      Ref: {profile.licenseNumber}
                    </span>
                  )}
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{profile.name}</h1>
                <div className="text-sm font-semibold text-cyan-800">{profile.role}</div>
                <div className="text-xs font-mono text-slate-600">{profile.credentials}</div>
              </div>
            </div>

            {countryMeta && (
              <Link
                href={`/prefab-rooms/${countryMeta.slug}`}
                className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-900 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <span>{countryMeta.name} Prefab Hub ({countryMeta.currency})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          <div className="space-y-3 text-sm text-slate-700 leading-relaxed">
            {bioParagraphs.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>

          {/* Regional Climate + Statutory Standards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Porta Cabin &amp; Container Focus Areas
              </h2>
              <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700">
                {profile.specialties.map((sp) => (
                  <li key={sp} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <span>{sp}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Jurisdiction Codes &amp; Climate Scope
              </h2>
              {profile.climateCodeFocus && (
                <div className="text-xs font-bold text-cyan-900 bg-cyan-50 border border-cyan-200 rounded-xl px-3 py-1.5">
                  {profile.climateCodeFocus}
                </div>
              )}
              <ul className="space-y-1.5 text-xs text-slate-700 pt-1">
                {profile.localCodes.map((code) => (
                  <li key={code} className="font-mono text-[11px] text-slate-800 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                    {code}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5">
            <div className="font-bold text-slate-900">
              {isReviewer ? "Technical Review & Structural Audit Scope" : "Editorial & Rate-Card Verification Scope"}
            </div>
            <p className="leading-relaxed">{profile.verificationScope}</p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Link href="/about#editorial-methodology" className="font-semibold text-emerald-800 hover:underline">
                Read full AI &amp; Human Review Standards →
              </Link>
              <Link href="/authors" className="font-semibold text-slate-700 hover:underline">
                Browse All Country Authors →
              </Link>
              <Link href="/reviewers" className="font-semibold text-cyan-800 hover:underline">
                Browse All Country Reviewers →
              </Link>
            </div>
          </div>
        </section>

        {/* Paired Country Counterpart (Author <-> Reviewer) */}
        {pairedCounterpart && (
          <section className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
              Paired {profile.countryName} E-E-A-T {isReviewer ? "Author" : "Technical Reviewer"}
            </div>
            <Link
              href={`/${isReviewer ? "authors" : "reviewers"}/${pairedCounterpart.slug}`}
              className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200 hover:border-emerald-400 transition"
            >
              <div className="flex items-center gap-3">
                <Image
                  src={pairedCounterpart.avatarUrl}
                  alt={pairedCounterpart.name}
                  width={48}
                  height={48}
                  unoptimized
                  className="w-12 h-12 rounded-full border border-slate-300 shrink-0"
                />
                <div>
                  <div className="font-extrabold text-sm text-slate-900">{pairedCounterpart.name}</div>
                  <div className="text-xs font-semibold text-cyan-800">{pairedCounterpart.role}</div>
                  <div className="text-[11px] font-mono text-slate-600">{pairedCounterpart.credentials}</div>
                </div>
              </div>
              <span className="text-xs font-bold text-emerald-800 inline-flex items-center gap-1">
                <span>View Profile</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          </section>
        )}

        {/* Guides Attributed */}
        {matchedGuides.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-lg font-extrabold text-slate-900">
              {isReviewer ? "Guides Technically Reviewed" : "Guides Authored"} ({matchedGuides.length})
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
};
