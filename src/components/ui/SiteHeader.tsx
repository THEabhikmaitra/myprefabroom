import React from "react";
import Link from "next/link";
import { Box } from "lucide-react";
import { HeaderProfileButton } from "@/components/ui/HeaderProfileButton";
import { CurrencySwitcher } from "@/components/ui/CurrencySwitcher";

export const SiteHeader: React.FC = () => {
  return (
    <header className="border-b border-slate-200 bg-white/95 backdrop-blur-md sticky top-0 z-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center space-x-6">
          <Link href="/" prefetch={false} title="MyPrefabRoom 3D Configurator Home" className="flex items-center space-x-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-emerald-600 to-cyan-600 flex items-center justify-center text-white font-black text-sm">
              M
            </div>
            <span className="font-extrabold text-sm sm:text-base text-slate-900">
              MyPrefab<span className="text-emerald-700">Room</span>
            </span>
          </Link>
          <nav aria-label="Main navigation" className="hidden md:flex items-center space-x-5 text-xs font-semibold text-slate-700">
            <Link href="/designs" prefetch={false} title="Browse Community 3D Prefab Designs" className="hover:text-emerald-700 transition">
              3D Gallery
            </Link>
            <Link href="/prefab-rooms" prefetch={false} title="Explore Global Prefab Room Locations & Pricing" className="hover:text-emerald-700 transition">
              Locations
            </Link>
            <Link href="/guides" prefetch={false} title="Read Prefab Engineering & Cost Guides" className="hover:text-emerald-700 transition">
              Guides
            </Link>
            <Link href="/about" prefetch={false} title="About MyPrefabRoom Engineering" className="hover:text-emerald-700 transition">
              About
            </Link>
            <Link href="/contact" prefetch={false} title="Contact MyPrefabRoom Support & Vendors" className="hover:text-emerald-700 transition">
              Contact
            </Link>
          </nav>
        </div>

        <div className="flex items-center space-x-2.5 text-xs">
          <CurrencySwitcher compact />
          <HeaderProfileButton />
          <Link
            href="/"
            prefetch={false}
            title="Launch 3D Prefab Configurator Studio"
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-700 to-cyan-700 hover:from-emerald-800 hover:to-cyan-800 text-white font-bold inline-flex items-center space-x-1.5 shadow-sm"
          >
            <Box className="w-3.5 h-3.5" />
            <span>Open 3D Designer</span>
          </Link>
        </div>
      </div>
    </header>
  );
};
