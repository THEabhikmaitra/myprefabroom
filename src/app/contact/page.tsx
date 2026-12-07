import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { TOP_CITY_HUBS } from "@/lib/seoEngine/regionalHubs";
import { buildHreflangLanguages } from "@/lib/seoEngine/hreflang";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com";
const PAGE_URL = `${SITE_URL}/contact`;
const DATE_CREATED = "2024-01-15";
const DATE_MODIFIED = new Date().toISOString().split("T")[0];

export const metadata: Metadata = {
  title: "Contact & Support",
  description:
    "Contact MyPrefabRoom for 3D configurator support, editorial corrections, verified manufacturer onboarding, or privacy and data deletion requests.",
  alternates: { canonical: "/contact", languages: buildHreflangLanguages("/contact") },
  authors: [{ name: "Arjun Mehta", url: `${SITE_URL}/about` }],
  openGraph: {
    title: "Contact & Support | MyPrefabRoom",
    description:
      "Contact MyPrefabRoom for 3D configurator support, editorial corrections, verified manufacturer onboarding, or privacy and data deletion requests.",
    type: "website",
    url: "/contact",
    siteName: "MyPrefabRoom",
  },
};

const contactSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "ContactPage",
      "@id": `${SITE_URL}/contact#page`,
      url: PAGE_URL,
      name: "Contact & Support — MyPrefabRoom",
      description:
        "Contact MyPrefabRoom for 3D configurator support, editorial corrections, verified manufacturer onboarding, or privacy and data deletion requests.",
      dateCreated: DATE_CREATED,
      dateModified: DATE_MODIFIED,
      datePublished: DATE_CREATED,
      author: {
        "@type": "Person",
        "@id": `${SITE_URL}#author-arjun-mehta`,
        name: "Arjun Mehta",
      },
      publisher: { "@id": `${SITE_URL}#organization` },
      inLanguage: "en",
      breadcrumb: {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Contact", item: PAGE_URL },
        ],
      },
    },
  ],
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(contactSchema) }}
      />
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <h1 className="text-3xl font-extrabold text-slate-900">Contact &amp; Support</h1>
        <p className="text-sm leading-7 text-slate-700">
          Reach the MyPrefabRoom team for technical support, pricing or code corrections in our guides, verified fabricator onboarding, or privacy requests.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <section className="p-5 rounded-2xl bg-white border border-slate-200 space-y-1.5">
            <h2 className="text-sm font-bold text-slate-900">General &amp; 3D Studio Support</h2>
            <p className="text-xs text-slate-600">Account help, saved 3D layouts, and quote tracking.</p>
            <a title="Email support@myprefabroom.com" href="mailto:support@myprefabroom.com" className="text-xs font-mono text-emerald-800 hover:underline block pt-1">
              support@myprefabroom.com
            </a>
          </section>

          <section className="p-5 rounded-2xl bg-white border border-slate-200 space-y-1.5">
            <h2 className="text-sm font-bold text-slate-900">Editorial &amp; Fact-Check Desk</h2>
            <p className="text-xs text-slate-600">Report municipal bylaw updates or BIS/code corrections.</p>
            <a title="Email editorial@myprefabroom.com" href="mailto:editorial@myprefabroom.com" className="text-xs font-mono text-emerald-800 hover:underline block pt-1">
              editorial@myprefabroom.com
            </a>
          </section>

          <section className="p-5 rounded-2xl bg-white border border-slate-200 space-y-1.5">
            <h2 className="text-sm font-bold text-slate-900">Privacy &amp; Data Deletion (GDPR/CCPA)</h2>
            <p className="text-xs text-slate-600">Export or delete your account and Google OAuth profile data.</p>
            <a title="Email privacy@myprefabroom.com" href="mailto:privacy@myprefabroom.com" className="text-xs font-mono text-emerald-800 hover:underline block pt-1">
              privacy@myprefabroom.com
            </a>
          </section>

          <section className="p-5 rounded-2xl bg-white border border-slate-200 space-y-1.5">
            <h2 className="text-sm font-bold text-slate-900">Verified Maker Onboarding</h2>
            <p className="text-xs text-slate-600">Apply as a prefab manufacturer or update factory rate cards.</p>
            <Link title="Open Maker Registration" href="/auth/signin?tab=vendor" rel="nofollow" prefetch={false} className="text-xs font-mono text-cyan-800 hover:underline block pt-1">
              Open Maker Registration →
            </Link>
          </section>
        </div>

        <section className="p-5 rounded-2xl bg-white border border-slate-200 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Top Metro Engineering &amp; Dispatch Hubs</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {TOP_CITY_HUBS.map((hub) => (
              <div key={hub.slug} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-0.5">
                <div className="font-bold text-slate-900">
                  {hub.city}, {hub.region} ({hub.postalCode}, {hub.country})
                </div>
                <div className="text-slate-600">{hub.streetAddress}</div>
                <div className="font-mono text-emerald-800">{hub.telephone}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="p-5 rounded-2xl bg-white border border-slate-200 text-xs text-slate-600 space-y-1.5">
          <div className="font-semibold text-slate-800">Response SLA &amp; Editorial Independence</div>
          <p>
            Support and privacy inquiries are answered within 2 business days. Editorial corrections verified against primary municipal or BIS sources are updated with a revised timestamp.
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
