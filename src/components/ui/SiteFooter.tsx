import React from "react";
import Link from "next/link";
import { GLOBAL_CITY_HUBS, groupHubsByCountry } from "@/lib/seoEngine/regionalHubs";

export const SiteFooter: React.FC = () => {
  const countries = groupHubsByCountry(GLOBAL_CITY_HUBS);
  const featuredHubs = GLOBAL_CITY_HUBS.slice(0, 12);

  return (
    <footer className="border-t border-slate-800 bg-slate-900/50 py-8 mt-10 text-xs text-slate-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span>© {new Date().getFullYear()} MyPrefabRoom.</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/" className="hover:text-white transition">
              3D Configurator
            </Link>
            <Link href="/designs" className="hover:text-white transition">
              3D Gallery
            </Link>
            <Link href="/prefab-rooms" className="hover:text-white transition">
              Global Locations
            </Link>
            <Link href="/guides" className="hover:text-white transition">
              Guides
            </Link>
            <Link href="/about" className="hover:text-white transition">
              About
            </Link>
            <Link href="/contact" className="hover:text-white transition">
              Contact
            </Link>
            <Link href="/privacy" className="hover:text-white transition">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-white transition">
              Terms
            </Link>
          </div>
        </div>
        <div className="text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/70">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Countries:</span>
            {countries.map((c) => (
              <Link
                key={c.country}
                href={`/prefab-rooms?country=${c.country}`}
                className="hover:text-cyan-400 transition"
              >
                {c.countryName}
              </Link>
            ))}
            <span className="text-slate-700">|</span>
            <span>Hubs:</span>
            {featuredHubs.map((h) => (
              <Link key={h.slug} href={`/prefab-rooms/${h.slug}`} className="hover:text-emerald-400 transition">
                {h.city}
              </Link>
            ))}
            <Link href="/prefab-rooms" className="text-emerald-400 hover:text-emerald-300 font-semibold">
              All {GLOBAL_CITY_HUBS.length} Hubs &amp; Localities →
            </Link>
          </div>
          <span className="font-mono">{GLOBAL_CITY_HUBS[0].telephone}</span>
        </div>
      </div>
    </footer>
  );
};
