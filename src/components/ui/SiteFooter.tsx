import React from "react";
import Link from "next/link";
import { TOP_CITY_HUBS } from "@/lib/seoEngine/regionalHubs";

export const SiteFooter: React.FC = () => {
  return (
    <footer className="border-t border-slate-800 bg-slate-900/50 py-8 mt-10 text-xs text-slate-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span>© {new Date().getFullYear()} MyPrefabRoom.</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/" className="hover:text-white transition">
              3D Configurator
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
          <span>
            Top Service Hubs: {TOP_CITY_HUBS.map((h) => `${h.city} (${h.postalCode})`).join(" • ")}
          </span>
          <span className="font-mono">{TOP_CITY_HUBS[0].telephone}</span>
        </div>
      </div>
    </footer>
  );
};
