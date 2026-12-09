import React from "react";
import Link from "next/link";
import { GLOBAL_CITY_HUBS, groupHubsByCountry } from "@/lib/seoEngine/regionalHubs";
import { getContentYear } from "@/lib/seoEngine/humanizerPass";

export const SiteFooter: React.FC = () => {
  const countries = groupHubsByCountry(GLOBAL_CITY_HUBS);
  const featuredHubs = GLOBAL_CITY_HUBS.slice(0, 12);

  return (
    <footer className="border-t border-slate-200 bg-white py-8 mt-10 text-xs text-slate-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="font-medium text-slate-700">© {getContentYear()} MyPrefabRoom.</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-semibold">
            <Link href="/" prefetch={false} title="Open Interactive 3D Prefab Configurator" className="inline-flex items-center min-h-[24px] py-0.5 hover:text-emerald-700 transition">
              3D Configurator
            </Link>
            <Link href="/marketplace" prefetch={false} title="Porta Cabin & Prefab Marketplace" className="inline-flex items-center min-h-[24px] py-0.5 hover:text-emerald-700 transition">
              Marketplace
            </Link>
            <Link href="/designs" prefetch={false} title="Browse Community 3D Prefab Gallery" className="inline-flex items-center min-h-[24px] py-0.5 hover:text-emerald-700 transition">
              3D Gallery
            </Link>
            <Link href="/floorplans" prefetch={false} title="18+ Prefab & Portacabin Floorplan Blueprints" className="inline-flex items-center min-h-[24px] py-0.5 hover:text-emerald-700 transition">
              Floorplans
            </Link>
            <Link href="/calculators" prefetch={false} title="Cost, Crane & Solar Prefab Calculators" className="inline-flex items-center min-h-[24px] py-0.5 hover:text-emerald-700 transition">
              Calculators
            </Link>
            <Link href="/makers" prefetch={false} title="Verified Prefab & Portacabin Makers Directory" className="inline-flex items-center min-h-[24px] py-0.5 hover:text-emerald-700 transition">
              Makers
            </Link>
            <Link href="/partners" prefetch={false} title="Prefab & Porta Partners — Marketing, Hiring & 3D Tech Plans" className="inline-flex items-center min-h-[24px] py-0.5 text-emerald-800 hover:text-emerald-900 font-bold transition">
              Partners
            </Link>
            <Link href="/prefab-rooms" prefetch={false} title="Explore Global Prefab Locations" className="inline-flex items-center min-h-[24px] py-0.5 hover:text-emerald-700 transition">
              Global Locations
            </Link>
            <Link href="/guides" prefetch={false} title="Read Prefab Cost & Permit Guides" className="inline-flex items-center min-h-[24px] py-0.5 hover:text-emerald-700 transition">
              Guides
            </Link>
            <Link href="/authors" prefetch={false} title="Country Prefab Authors & Cost Research Desk" className="inline-flex items-center min-h-[24px] py-0.5 hover:text-emerald-700 transition">
              Authors
            </Link>
            <Link href="/reviewers" prefetch={false} title="Country Structural & Code Reviewers" className="inline-flex items-center min-h-[24px] py-0.5 hover:text-emerald-700 transition">
              Reviewers
            </Link>
            <Link href="/about" prefetch={false} title="About MyPrefabRoom" className="inline-flex items-center min-h-[24px] py-0.5 hover:text-emerald-700 transition">
              About
            </Link>
            <Link href="/contact" prefetch={false} title="Contact MyPrefabRoom" className="inline-flex items-center min-h-[24px] py-0.5 hover:text-emerald-700 transition">
              Contact
            </Link>
            <Link href="/privacy" prefetch={false} title="MyPrefabRoom Privacy Policy" className="inline-flex items-center min-h-[24px] py-0.5 hover:text-emerald-700 transition">
              Privacy
            </Link>
            <Link href="/terms" prefetch={false} title="MyPrefabRoom Terms & Conditions" className="inline-flex items-center min-h-[24px] py-0.5 hover:text-emerald-700 transition">
              Terms
            </Link>
            <a href="/sitemap.xml" title="MyPrefabRoom XML Sitemap" className="inline-flex items-center min-h-[24px] py-0.5 hover:text-emerald-700 transition">
              Sitemap
            </a>
          </div>
        </div>
        <div className="text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="font-bold text-slate-800">Countries:</span>
            {countries.map((c) => (
              <Link
                key={c.country}
                href={`/prefab-rooms/${c.country.toLowerCase()}`}
                prefetch={false}
                title={`Prefab rooms & pricing in ${c.countryName}`}
                className="inline-flex items-center min-h-[24px] px-1 py-0.5 hover:text-cyan-800 font-medium transition"
              >
                {c.countryName}
              </Link>
            ))}
            <span className="text-slate-300">|</span>
            <span className="font-bold text-slate-800">Hubs:</span>
            {featuredHubs.map((h) => (
              <Link
                key={h.slug}
                href={`/prefab-rooms/${h.slug}`}
                prefetch={false}
                title={`Prefab room builders & pricing in ${h.city}`}
                className="inline-flex items-center min-h-[24px] px-1 py-0.5 hover:text-emerald-800 font-medium transition"
              >
                {h.city}
              </Link>
            ))}
            <Link href="/prefab-rooms" prefetch={false} title={`Explore all ${GLOBAL_CITY_HUBS.length}+ prefab hubs & world cities`} className="inline-flex items-center min-h-[24px] px-1 py-0.5 text-emerald-800 hover:text-emerald-900 font-bold">
              All {GLOBAL_CITY_HUBS.length}+ Hubs &amp; World Cities →
            </Link>
          </div>
          <span className="font-mono font-semibold text-slate-800">{GLOBAL_CITY_HUBS[0].telephone}</span>
        </div>
      </div>
    </footer>
  );
};
