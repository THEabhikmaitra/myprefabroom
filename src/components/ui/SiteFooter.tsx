import React from "react";
import Link from "next/link";
import { GLOBAL_CITY_HUBS, groupHubsByCountry } from "@/lib/seoEngine/regionalHubs";

export const SiteFooter: React.FC = () => {
  const countries = groupHubsByCountry(GLOBAL_CITY_HUBS);
  const featuredHubs = GLOBAL_CITY_HUBS.slice(0, 12);

  return (
    <footer className="border-t border-slate-200 bg-white py-8 mt-10 text-xs text-slate-700">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="font-medium text-slate-700">© {new Date().getFullYear()} MyPrefabRoom.</span>
          <div className="flex flex-wrap items-center gap-4 font-semibold">
            <Link href="/" className="hover:text-emerald-700 transition">
              3D Configurator
            </Link>
            <Link href="/designs" className="hover:text-emerald-700 transition">
              3D Gallery
            </Link>
            <Link href="/prefab-rooms" className="hover:text-emerald-700 transition">
              Global Locations
            </Link>
            <Link href="/guides" className="hover:text-emerald-700 transition">
              Guides
            </Link>
            <Link href="/about" className="hover:text-emerald-700 transition">
              About
            </Link>
            <Link href="/contact" className="hover:text-emerald-700 transition">
              Contact
            </Link>
            <Link href="/privacy" className="hover:text-emerald-700 transition">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-emerald-700 transition">
              Terms
            </Link>
          </div>
        </div>
        <div className="text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-bold text-slate-800">Countries:</span>
            {countries.map((c) => (
              <Link
                key={c.country}
                href={`/prefab-rooms/${c.country.toLowerCase()}`}
                className="hover:text-cyan-800 font-medium transition"
              >
                {c.countryName}
              </Link>
            ))}
            <span className="text-slate-300">|</span>
            <span className="font-bold text-slate-800">Hubs:</span>
            {featuredHubs.map((h) => (
              <Link key={h.slug} href={`/prefab-rooms/${h.slug}`} className="hover:text-emerald-800 font-medium transition">
                {h.city}
              </Link>
            ))}
            <Link href="/prefab-rooms" className="text-emerald-800 hover:text-emerald-900 font-bold">
              All {GLOBAL_CITY_HUBS.length}+ Hubs &amp; World Cities →
            </Link>
          </div>
          <span className="font-mono font-semibold text-slate-800">{GLOBAL_CITY_HUBS[0].telephone}</span>
        </div>
      </div>
    </footer>
  );
};
