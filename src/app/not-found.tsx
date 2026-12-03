import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Box, BookOpen, Compass, Layers, MapPin, Search } from "lucide-react";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { GLOBAL_CITY_HUBS } from "@/lib/seoEngine/regionalHubs";

export const metadata: Metadata = {
  title: "404 — Page Not Found",
  description:
    "The page or prefab layout you requested could not be found. Launch the 3D prefab configurator, search buyer guides, or browse global locations.",
  robots: {
    index: false,
    follow: true,
    googleBot: { index: false, follow: true },
  },
};

const QUICK_DESTINATIONS = [
  {
    href: "/",
    title: "3D Prefab Configurator",
    description: "Build & price custom cabins, terraces, doors, windows, and solar kits in 3D.",
    icon: Box,
    accent: "bg-emerald-50 border-emerald-200 text-emerald-800",
    primary: true,
  },
  {
    href: "/guides",
    title: "Cost & Permit Guides",
    description: "Read engineer-reviewed pricing breakdowns, setbacks, and crane delivery rules.",
    icon: BookOpen,
    accent: "bg-cyan-50 border-cyan-200 text-cyan-800",
    primary: false,
  },
  {
    href: "/prefab-rooms",
    title: "Global Locations",
    description: "Explore localized modular room pricing, weather advice, and local makers.",
    icon: MapPin,
    accent: "bg-amber-50 border-amber-200 text-amber-800",
    primary: false,
  },
  {
    href: "/designs",
    title: "3D Design Gallery",
    description: "Inspect saved community floor plans and remix ready-to-customize layouts.",
    icon: Layers,
    accent: "bg-slate-100 border-slate-200 text-slate-800",
    primary: false,
  },
] as const;

export default function NotFoundPage() {
  const featuredHubs = GLOBAL_CITY_HUBS.slice(0, 8);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col">
      <SiteHeader />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
        {/* Hero Card */}
        <section className="rounded-3xl bg-white border border-slate-200 shadow-sm p-6 sm:p-10 text-center space-y-6">
          <div className="mx-auto w-24 h-24 rounded-2xl bg-gradient-to-br from-emerald-50 via-white to-cyan-50 border border-slate-200 flex items-center justify-center shadow-inner">
            <svg
              aria-hidden="true"
              viewBox="0 0 96 96"
              className="w-16 h-16 text-emerald-700"
              fill="none"
            >
              <path
                d="M16 36L48 20L80 36V66L48 82L16 66V36Z"
                className="stroke-emerald-600/35"
                strokeWidth="2.5"
                strokeDasharray="4 4"
              />
              <path
                d="M16 36L48 52L80 36M48 52V82"
                className="stroke-cyan-700/45"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <rect
                x="28"
                y="34"
                width="40"
                height="24"
                rx="6"
                className="fill-white stroke-emerald-700"
                strokeWidth="2"
              />
              <text
                x="48"
                y="50.5"
                textAnchor="middle"
                className="fill-slate-900 font-mono text-[13px] font-black"
              >
                404
              </text>
            </svg>
          </div>

          <div className="space-y-2.5 max-w-xl mx-auto">
            <p className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold tracking-wide uppercase">
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Error 404 • Module Not Found</span>
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
              This prefab layout or page isn&apos;t here
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              The URL may have moved, been typed incorrectly, or belong to an archived draft.
              Search our buyer guides or launch back into the 3D configurator below.
            </p>
          </div>

          {/* Semantic Guide Search */}
          <search className="max-w-lg mx-auto text-left">
            <form action="/guides" method="get" className="space-y-2">
              <label
                htmlFor="not-found-guide-search"
                className="block text-xs font-bold text-slate-700"
              >
                Search buyer guides, pricing &amp; permit rules
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search
                    className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="not-found-guide-search"
                    name="q"
                    type="search"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="search"
                    placeholder="e.g. rooftop room cost, ADU setback, 20x8 studio..."
                    className="w-full min-h-[48px] pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-base sm:text-sm text-slate-900 placeholder:text-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[48px] px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm sm:text-xs inline-flex items-center justify-center gap-1.5 shadow-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 shrink-0"
                >
                  <span>Search Guides</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </form>
          </search>
        </section>

        {/* Primary Destinations */}
        <section className="space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">
            Jump Back Into MyPrefabRoom
          </h2>
          <nav aria-label="Helpful destinations">
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {QUICK_DESTINATIONS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={false}
                      className={`group flex items-start gap-3.5 p-4 rounded-2xl border transition min-h-[72px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
                        item.primary
                          ? "bg-gradient-to-br from-emerald-50 to-cyan-50 border-emerald-300 hover:border-emerald-500 shadow-sm"
                          : "bg-white border-slate-200 hover:border-emerald-500 shadow-sm"
                      }`}
                    >
                      <span
                        className={`p-2.5 rounded-xl border shrink-0 ${item.accent}`}
                        aria-hidden="true"
                      >
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="flex-1 min-w-0 space-y-1">
                        <span className="flex items-center justify-between gap-2 font-extrabold text-sm text-slate-900 group-hover:text-emerald-800">
                          <span>{item.title}</span>
                          <ArrowRight
                            className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 shrink-0 transition-transform group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </span>
                        <span className="block text-xs text-slate-600 leading-relaxed">
                          {item.description}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </section>

        {/* Popular City Hubs */}
        <section className="p-5 rounded-2xl bg-white border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900">
              Popular Prefab City Hubs
            </h2>
            <Link
              href="/prefab-rooms"
              prefetch={false}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-900 inline-flex items-center gap-1 min-h-[32px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600 rounded"
            >
              <span>Browse All Locations</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
          <nav aria-label="Popular prefab city hubs">
            <ul className="flex flex-wrap gap-2">
              {featuredHubs.map((hub) => (
                <li key={hub.slug}>
                  <Link
                    href={`/prefab-rooms/${hub.slug}`}
                    prefetch={false}
                    className="inline-flex items-center min-h-[36px] px-3 py-1.5 rounded-full bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-400 text-xs font-semibold text-slate-800 hover:text-emerald-900 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600"
                  >
                    {hub.city} ({hub.country})
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
