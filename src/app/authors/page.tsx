import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { AUTHOR_PROFILES } from "@/lib/seoEngine/authorsCatalog";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";

export const metadata: Metadata = {
  title: "Authors & Engineering Review Desk",
  description:
    "Meet the modular architects, structural engineering advisors, and technical editorial workflow behind MyPrefabRoom.",
  alternates: { canonical: "/authors" },
};

export default function AuthorsIndexPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <SiteHeader />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="space-y-2">
          <Link href="/about" className="text-xs font-semibold text-emerald-800 hover:underline">
            ← Editorial Methodology &amp; Verification Policy
          </Link>
          <h1 className="text-3xl font-extrabold text-slate-900">
            Authors &amp; Engineering Review Desk
          </h1>
          <p className="text-sm text-slate-700 leading-relaxed">
            Every engineering calculator, 3D blueprint, and buyer guide on MyPrefabRoom attributes authorship and verification scope transparently, distinguishing AI-assisted structured research from licensed structural sign-off.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {AUTHOR_PROFILES.map((author) => (
            <Link
              key={author.slug}
              href={`/authors/${author.slug}`}
              className="p-5 rounded-3xl bg-white border border-slate-200 hover:border-emerald-400 transition flex items-start gap-4 shadow-sm"
            >
              <img
                src={author.avatarUrl}
                alt={author.name}
                width={56}
                height={56}
                className="w-14 h-14 rounded-full border-2 border-emerald-300 object-cover shrink-0"
              />
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-extrabold text-slate-900">{author.name}</h2>
                  <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800">
                    {author.credentials}
                  </span>
                </div>
                <p className="text-xs font-semibold text-cyan-800">{author.role}</p>
                <p className="text-xs text-slate-700 leading-relaxed">{author.bio}</p>
              </div>
            </Link>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
