import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { buildHreflangLanguages } from "@/lib/seoEngine/hreflang";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com";
const PAGE_URL = `${SITE_URL}/terms`;
const DATE_CREATED = "2024-01-15";
const DATE_MODIFIED = new Date().toISOString().split("T")[0];

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description:
    "MyPrefabRoom Terms of Service covering the 3D configurator, vendor quotes, Google Sign-In, YMYL cost benchmarks, and intellectual property.",
  alternates: { canonical: "/terms", languages: buildHreflangLanguages("/terms") },
  authors: [{ name: "Arjun Mehta", url: `${SITE_URL}/about` }],
  openGraph: {
    title: "Terms & Conditions | MyPrefabRoom",
    description:
      "MyPrefabRoom Terms of Service covering the 3D configurator, vendor quotes, Google Sign-In, YMYL cost benchmarks, and intellectual property.",
    type: "website",
    url: "/terms",
    siteName: "MyPrefabRoom",
  },
};

const termsSchema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/terms#page`,
      url: PAGE_URL,
      name: "Terms & Conditions — MyPrefabRoom",
      description:
        "MyPrefabRoom Terms of Service covering the 3D configurator, vendor quotes, Google Sign-In, YMYL cost benchmarks, and intellectual property.",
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
          { "@type": "ListItem", position: 2, name: "Terms & Conditions", item: PAGE_URL },
        ],
      },
    },
  ],
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(termsSchema) }}
      />
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <h1 className="text-3xl font-extrabold text-slate-900">Terms &amp; Conditions</h1>
        <div className="flex flex-wrap gap-3 text-[11px] font-mono text-slate-600">
          <span>
            Effective: <time dateTime={DATE_CREATED}>{DATE_CREATED}</time>
          </span>
          <span>·</span>
          <span>
            Updated: <time dateTime={DATE_MODIFIED}>{DATE_MODIFIED}</time>
          </span>
          <span>·</span>
          <span>
            Author: <strong className="text-slate-800">Arjun Mehta</strong>
          </span>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">1. Acceptance of Terms</h2>
          <p className="text-xs sm:text-sm leading-7 text-slate-700">
            By accessing MyPrefabRoom ({SITE_URL}), using the interactive 3D prefab configurator, signing in with Google or email credentials, or reading our buyer guides, you agree to these Terms &amp; Conditions and our{" "}
            <Link title="Read MyPrefabRoom Privacy Policy" href="/privacy" className="text-emerald-800 underline underline-offset-2 hover:text-emerald-950 font-semibold">
              Privacy Policy
            </Link>
            .
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold text-slate-900">2. Platform Role &amp; Responsibility Matrix (All Countries)</h2>
          <p className="text-xs sm:text-sm leading-7 text-slate-700">
            MyPrefabRoom operates strictly as a <strong>Guided Coordinator</strong>, 3D planning studio, and quote-comparison platform — not a factory, builder, escrow custodian, or regulated lender. Unless covered by a separate written contract, each party owns clear responsibilities:
          </p>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-900">
                  <th className="p-3">Role</th>
                  <th className="p-3">What They Own</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                <tr>
                  <td className="p-3 font-bold text-slate-900">Buyer</td>
                  <td className="p-3">Property / landlord / society NOC, local zoning or building permits, site foundation plinth, crane access &amp; power/water hookups, written PO &amp; direct milestone payments.</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-slate-900">Maker / Seller</td>
                  <td className="p-3">Active business &amp; Tax/VAT/GST registration, tax invoice &amp; waybill / E-Way / HS 9406 export docs, adhering to quoted BOM gauge/core specs, transport safety, and written defect/leak warranty.</td>
                </tr>
                <tr>
                  <td className="p-3 font-bold text-slate-900">MyPrefabRoom</td>
                  <td className="p-3">3D specs, itemized BOM &amp; Scope sheets, milestone tracking, KYC badge review, dispute mediation, and routing optional financing leads to regulated partner lenders.</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            <strong>Maker SLA &amp; Onboarding Terms:</strong> Participating fabricators attest active tax/business compliance, accurate BOM spec adherence, dispatch/lead-time updates, and transparent warranty exclusions before listing.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">3. Planning, Zoning, Tax &amp; Financing Disclaimer</h2>
          <p className="text-xs sm:text-sm leading-7 text-slate-700">
            All prices, HS/HSN/SAC codes (such as WCO HS 9406 or India HSN 9406 / SAC 9973 / SAC 9954), indicative EMIs, crane access checks, and zoning notes are informational planning benchmarks — <strong>not legal, tax, structural engineering, or financial advice</strong>. Regulated third-party lenders/NBFCs/banks handle KYC, credit underwriting (typically based on borrower income/cash flow rather than relocatable unit collateral), sanction, and collections directly. Confirm municipal permits, bylaws, and tax/contract wording with licensed professionals before committing funds.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">4. User Accounts &amp; Google Sign-In</h2>
          <p className="text-xs sm:text-sm leading-7 text-slate-700">
            You are responsible for maintaining the security of your account. When signing in via Google OAuth, we request only basic profile identity (name and email) to authenticate your saved 3D layouts and quote history. We reserve the right to suspend accounts that submit spam quotes, falsified vendor credentials, or automated abuse.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">5. Intellectual Property &amp; Public Designs</h2>
          <p className="text-xs sm:text-sm leading-7 text-slate-700">
            Platform software, 3D rendering tools, and buyer guides remain the intellectual property of MyPrefabRoom. Designs you explicitly mark as public may be viewed and remixed by other users under a non-exclusive platform license.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">6. Advertising &amp; Third-Party Links</h2>
          <p className="text-xs sm:text-sm leading-7 text-slate-700">
            Editorial guide pages may display third-party advertisements (such as Google AdSense) and external reference links to building standards or manufacturer sites. Sponsored vendor listings are clearly labeled and do not alter safety disclosures or editorial ratings.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">7. Limitation of Liability &amp; Contact</h2>
          <p className="text-xs sm:text-sm leading-7 text-slate-700">
            To the fullest extent permitted by law, MyPrefabRoom is provided &ldquo;as is&rdquo; without warranties of merchantability or fitness for a particular site. Questions regarding these Terms can be sent via our{" "}
            <Link title="Open MyPrefabRoom Contact Page" href="/contact" className="text-emerald-800 underline underline-offset-2 hover:text-emerald-950 font-semibold">
              Contact page
            </Link>
            .
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
