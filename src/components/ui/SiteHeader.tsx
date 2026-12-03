import React from "react";
import Link from "next/link";
import { Box } from "lucide-react";
import { HeaderProfileButton } from "@/components/ui/HeaderProfileButton";
import { CurrencySwitcher } from "@/components/ui/CurrencySwitcher";
import { HeaderToolsMenu } from "@/components/ui/HeaderToolsMenu";

export const SiteHeader: React.FC = () => {
  return (
    <header className="border-b border-slate-200 bg-white sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
        <div className="flex items-center gap-2 sm:gap-6 min-w-0">
          <Link href="/" prefetch={false} title="MyPrefabRoom 3D Configurator Home" className="flex items-center space-x-2 shrink-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-emerald-600 to-cyan-600 flex items-center justify-center text-white font-black text-sm shrink-0">
              M
            </div>
            <span className="font-extrabold text-sm sm:text-base text-slate-900 whitespace-nowrap">
              MyPrefab<span className="text-emerald-700">Room</span>
            </span>
          </Link>
          <HeaderToolsMenu />
        </div>

        <div className="flex items-center space-x-1.5 sm:space-x-2.5 text-xs shrink-0">
          <CurrencySwitcher compact />
          <HeaderProfileButton />
          <Link
            href="/"
            prefetch={false}
            title="Launch 3D Prefab Configurator Studio"
            className="px-2.5 sm:px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-700 to-cyan-700 hover:from-emerald-800 hover:to-cyan-800 text-white font-bold inline-flex items-center space-x-1 shadow-sm whitespace-nowrap shrink-0"
          >
            <Box className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Open 3D Designer</span>
            <span className="sm:hidden">3D</span>
          </Link>
        </div>
      </div>
    </header>
  );
};
