import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Code2,
  Megaphone,
  ShieldCheck,
  Users,
} from "lucide-react";
import { PARTNER_FAQS, PARTNER_TRACKS } from "@/lib/partners/partnerCatalog";
import { PartnerApplicationForm } from "@/components/partners/PartnerApplicationForm";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { ConvertedPrice } from "@/components/ui/ConvertedPrice";
import { buildHreflangLanguages, extractGeoFromHeaders } from "@/lib/seoEngine/hreflang";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { detectedCountry, acceptLanguage } = extractGeoFromHeaders(headers());
  return {
    title: "Prefab & Porta Partners — Marketing, Hiring & 3D Tech Plans",
    description:
      "Partner exclusively with MyPrefabRoom to grow your portacabin or prefab business: SEO, Local SEO, Google/Meta ads, video reels, estimator hiring, and 3D website tech plans.",
    alternates: {
      canonical: "/partners",
      languages: buildHreflangLanguages("/partners", { detectedCountry, acceptLanguage }),
    },
  };
}

export default function PrefabPartnersPage() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const pageUrl = `${siteUrl}/partners`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        "@id": `${pageUrl}#service`,
        name: "MyPrefabRoom Prefab & Porta Partners Growth Plans",
        serviceType: "Prefabricated & Portacabin Business Marketing, Hiring & 3D Tech Plans",
        provider: { "@id": `${siteUrl}#organization` },
        areaServed: ["IN", "US", "GB", "AU", "CA", "AE"],
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "4 B2B Partner Growth Tracks",
          itemListElement: PARTNER_TRACKS.map((t) => ({
            "@type": "Offer",
            name: t.recommendedPlan,
            description: t.headline,
            price: t.indicativeMonthlyInr,
            priceCurrency: "INR",
          })),
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: PARTNER_FAQS.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
          { "@type": "ListItem", position: 2, name: "Prefab & Porta Partners", item: pageUrl },
        ],
      },
    ],
  };

  const trackIcons = [Code2, Megaphone, Building2, Users];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SiteHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-12 overflow-x-hidden">
        {/* Hero */}
        <section className="p-5 sm:p-10 rounded-3xl bg-gradient-to-br from-emerald-50 via-white to-cyan-50 border border-emerald-200 text-slate-900 space-y-6 shadow-sm">
          <div className="inline-flex flex-wrap items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-900 text-[11px] sm:text-xs font-semibold max-w-full">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>100% Prefab &amp; Portacabin Industry Only • Service Plans (Zero Equity Buyout)</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
            <div className="lg:col-span-8 min-w-0 space-y-4">
              <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight break-words">
                Prefab &amp; Porta <span className="text-emerald-700">Partners</span>
              </h1>
              <p className="text-sm sm:text-base text-slate-700 max-w-2xl leading-relaxed">
                We partner strictly to scale your portacabin &amp; modular business via dedicated <strong className="text-slate-900">Marketing Plans</strong> (SEO, Local SEO, Search/Meta Ads, Video), <strong className="text-slate-900">3D &amp; Website Tech</strong>, and <strong className="text-slate-900">Industry Hiring</strong>. Keep 100% of your factory ownership while plugging into ready-to-buy modular demand.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href="#apply-partner"
                  className="px-5 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 shadow-sm transition"
                >
                  <span>Build Your Growth Plan</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <Link
                  href="/vendor"
                  prefetch={false}
                  className="px-5 py-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 font-semibold text-xs sm:text-sm transition"
                >
                  Already Approved? Go to Factory Portal →
                </Link>
              </div>
            </div>

            <div className="lg:col-span-4 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-3 text-center">
              {[
                { label: "SEO & Map Pack", val: "Local Hubs", sub: "City & PUF keywords" },
                { label: "3D & BOM Tech", val: "Embed 3D", sub: "Interactive website widget" },
                { label: "Paid Demand", val: "Search + Meta", sub: "Commercial & WFH leads" },
                { label: "Staffing Ops", val: "Vetted Hiring", sub: "Estimators & fabricators" },
              ].map((stat) => (
                <div key={stat.label} className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-800 font-bold">{stat.label}</div>
                  <div className="text-sm font-extrabold text-slate-900">{stat.val}</div>
                  <div className="text-[11px] text-slate-600">{stat.sub}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 4 Partnership Service Tracks */}
        <section className="space-y-5">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="text-2xl font-extrabold text-slate-900">
              4 Partnership Tracks Built Exclusively for Cabin Makers &amp; Yards
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Choose the growth plan that fits your workshop or showroom stage — cancelable retainers, zero factory equity dilution.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {PARTNER_TRACKS.map((track, idx) => {
              const Icon = trackIcons[idx % trackIcons.length];
              return (
                <article
                  key={track.id}
                  className="p-6 rounded-3xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between space-y-5 hover:border-emerald-400 transition"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                          {track.badge}
                        </span>
                        <h3 className="text-lg font-extrabold text-slate-900">{track.title}</h3>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                    </div>

                    <p className="text-xs font-medium text-slate-700 leading-relaxed">{track.headline}</p>
                    <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <strong className="text-slate-800">Best for:</strong> {track.whoFor}
                    </p>

                    <ul className="space-y-2 text-xs text-slate-700">
                      {track.deliverables.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="text-[11px] text-slate-600">{track.recommendedPlan}</div>
                      <div className="font-mono font-bold text-emerald-800 text-sm">
                        From <ConvertedPrice amount={track.indicativeMonthlyInr} />/mo
                      </div>
                    </div>
                    <a
                      href="#apply-partner"
                      className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold transition"
                    >
                      Select Plan →
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Clear Role & Onboarding Standards */}
        <section className="p-6 rounded-3xl bg-white border border-slate-200 space-y-3">
          <h2 className="text-xl font-bold text-slate-900">
            Partner SLA &amp; Clear Platform Boundaries
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-700">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-bold text-slate-900">Maker Owns</div>
              <p>Active tax/business registration, GST/VAT invoices &amp; waybills (HS 9406), adhering to quoted steel/PUF specs, transit safety, and warranty.</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-bold text-slate-900">Buyer Owns</div>
              <p>Property/RWA consent, municipal/zoning approvals, base plinth, crane street clearance, and direct milestone payments.</p>
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <div className="font-bold text-slate-900">MyPrefabRoom Coordinator</div>
              <p>Standardized 3D BOM &amp; Scope sheets, milestone tracking, dispute mediation, and opt-in routing to regulated finance partners.</p>
            </div>
          </div>
          <p className="text-[11px] text-slate-600">
            Informational business workflow only — confirm local tax/legal/zoning contracts with a qualified advisor. See{" "}
            <Link href="/terms" className="text-emerald-800 font-bold underline">
              Terms &amp; Matrix
            </Link>.
          </p>
        </section>

        {/* Application Form */}
        <section id="apply-partner" className="scroll-mt-24">
          <PartnerApplicationForm />
        </section>

        {/* FAQs */}
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-slate-900">Partner Program FAQs</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {PARTNER_FAQS.map((f) => (
              <div key={f.q} className="p-5 rounded-2xl bg-white border border-slate-200 space-y-2">
                <h3 className="font-bold text-sm text-slate-900">{f.q}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
