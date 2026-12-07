"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Calculator, ChevronDown, Layers, Menu, X } from "lucide-react";
import { useHoverPinMenu } from "@/lib/useHoverPinMenu";

const TOOL_LINKS = [
  {
    href: "/floorplans",
    title: "18+ Prefab Floorplans",
    sub: "Site offices, studios, classrooms & villas",
    icon: Layers,
  },
  {
    href: "/calculators",
    title: "Cost, Crane & Solar Calculators",
    sub: "BOM estimate, truck access & PUF sizing",
    icon: Calculator,
  },
  {
    href: "/makers",
    title: "Verified Makers Directory",
    sub: "Compare fabricators, rate cards & warranties",
    icon: Building2,
  },
];

export const HeaderToolsMenu: React.FC = () => {
  const pathname = usePathname() || "/";
  const [toolsKey, setToolsKey] = useState<"tools" | null>(null);
  const toolsOpen = toolsKey === "tools";
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const mobileRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const mobileDrawerId = useId();

  const {
    onPointerEnter,
    onPointerLeave,
    onTriggerClick,
    clearMenu: clearToolsMenu,
  } = useHoverPinMenu(toolsKey, setToolsKey);

  useEffect(() => {
    clearToolsMenu();
    setMobileOpen(false);
  }, [pathname, clearToolsMenu]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        clearToolsMenu();
        setMobileOpen(false);
      }
    };
    const onClickOutside = (e: PointerEvent) => {
      const target = e.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        clearToolsMenu();
      }
      if (mobileRef.current && !mobileRef.current.contains(target)) {
        setMobileOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onClickOutside);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onClickOutside);
    };
  }, [clearToolsMenu]);

  const isToolsActive =
    pathname.startsWith("/floorplans") ||
    pathname.startsWith("/calculators") ||
    pathname.startsWith("/makers");

  return (
    <>
      <nav aria-label="Main navigation" className="hidden md:flex items-center space-x-5 text-xs font-semibold text-slate-700">
        <Link
          href="/marketplace"
          prefetch={false}
          aria-current={pathname.startsWith("/marketplace") ? "page" : undefined}
          title="Browse Readymade, Used & Pre-Designed Porta Cabins"
          className={`transition whitespace-nowrap ${
            pathname.startsWith("/marketplace")
              ? "text-emerald-800 underline underline-offset-4"
              : "hover:text-emerald-700"
          }`}
        >
          Marketplace
        </Link>
        <Link
          href="/designs"
          prefetch={false}
          aria-current={pathname === "/designs" ? "page" : undefined}
          title="Browse Community 3D Prefab Designs"
          className={`transition whitespace-nowrap ${
            pathname === "/designs" ? "text-emerald-800 underline underline-offset-4" : "hover:text-emerald-700"
          }`}
        >
          3D Gallery
        </Link>

        {/* Accessible Expandable Tools & Directory Menu */}
        <div
          ref={dropdownRef}
          className="relative"
          onPointerEnter={(e) => onPointerEnter("tools", e)}
          onPointerLeave={(e) => onPointerLeave("tools", e)}
          onBlur={(e) => {
            if (toolsOpen && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) {
              clearToolsMenu();
            }
          }}
        >
          <button
            type="button"
            aria-expanded={toolsOpen}
            aria-controls={menuId}
            onClick={() => onTriggerClick("tools")}
            className={`inline-flex items-center gap-1 transition whitespace-nowrap py-1 ${
              isToolsActive ? "text-emerald-800 underline underline-offset-4" : "hover:text-emerald-700"
            }`}
          >
            <span>Tools &amp; Specs</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${toolsOpen ? "rotate-180" : ""}`} />
          </button>

          <ul
            id={menuId}
            hidden={!toolsOpen}
            className="absolute left-0 top-full mt-1.5 before:content-[''] before:absolute before:inset-x-0 before:bottom-full before:h-2 z-40 w-72 rounded-2xl bg-white border border-slate-200 shadow-xl p-2 space-y-1"
          >
            {TOOL_LINKS.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={false}
                    aria-current={active ? "page" : undefined}
                    onClick={clearToolsMenu}
                    className={`flex items-start gap-2.5 p-2.5 rounded-xl transition ${
                      active ? "bg-emerald-50 text-emerald-950" : "hover:bg-slate-50 text-slate-800"
                    }`}
                  >
                    <Icon className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-xs">{item.title}</div>
                      <div className="text-[11px] font-normal text-slate-600">{item.sub}</div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <Link
          href="/prefab-rooms"
          prefetch={false}
          aria-current={pathname.startsWith("/prefab-rooms") ? "page" : undefined}
          title="Explore Global Prefab Room Locations & Pricing"
          className={`transition whitespace-nowrap ${
            pathname.startsWith("/prefab-rooms") ? "text-emerald-800 underline underline-offset-4" : "hover:text-emerald-700"
          }`}
        >
          Locations
        </Link>
        <Link
          href="/guides"
          prefetch={false}
          aria-current={pathname.startsWith("/guides") ? "page" : undefined}
          title="Read Prefab Engineering & Cost Guides"
          className={`transition whitespace-nowrap ${
            pathname.startsWith("/guides") ? "text-emerald-800 underline underline-offset-4" : "hover:text-emerald-700"
          }`}
        >
          Guides
        </Link>
        <Link
          href="/partners"
          prefetch={false}
          aria-current={pathname.startsWith("/partners") ? "page" : undefined}
          title="Prefab & Porta Partners — Marketing, Hiring & 3D Tech Plans"
          className={`px-2.5 py-1 rounded-lg border transition whitespace-nowrap ${
            pathname.startsWith("/partners")
              ? "bg-emerald-600 border-emerald-600 text-white"
              : "bg-emerald-50 border-emerald-200 text-emerald-900 hover:border-emerald-400"
          }`}
        >
          Partners
        </Link>
      </nav>

      {/* Mobile Menu Toggle & Drawer */}
      <div ref={mobileRef} className="md:hidden relative">
        <button
          type="button"
          aria-expanded={mobileOpen}
          aria-controls={mobileDrawerId}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setMobileOpen((p) => !p)}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
        >
          {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
        </button>

        {mobileOpen && (
          <>
            <div
              className="fixed inset-0 z-40 bg-slate-950/20"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <div
              id={mobileDrawerId}
              className="fixed inset-x-3 top-[68px] z-50 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-2xl p-4 space-y-1.5 text-sm font-semibold text-slate-800"
            >
              <Link
                href="/marketplace"
                prefetch={false}
                onClick={() => setMobileOpen(false)}
                className="flex items-center min-h-[44px] px-3 py-2 rounded-xl text-emerald-800 hover:bg-emerald-50"
              >
                Marketplace (Readymade, Used &amp; Pre-Design)
              </Link>
              <Link
                href="/designs"
                prefetch={false}
                onClick={() => setMobileOpen(false)}
                className="flex items-center min-h-[44px] px-3 py-2 rounded-xl hover:bg-slate-50"
              >
                3D Gallery
              </Link>
              {TOOL_LINKS.map((t) => (
                <Link
                  key={t.href}
                  href={t.href}
                  prefetch={false}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center min-h-[44px] px-3 py-2 rounded-xl hover:bg-slate-50"
                >
                  {t.title}
                </Link>
              ))}
              <Link
                href="/prefab-rooms"
                prefetch={false}
                onClick={() => setMobileOpen(false)}
                className="flex items-center min-h-[44px] px-3 py-2 rounded-xl hover:bg-slate-50"
              >
                Locations &amp; City Hubs
              </Link>
              <Link
                href="/guides"
                prefetch={false}
                onClick={() => setMobileOpen(false)}
                className="flex items-center min-h-[44px] px-3 py-2 rounded-xl hover:bg-slate-50"
              >
                Engineering Guides
              </Link>
              <Link
                href="/partners"
                prefetch={false}
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center min-h-[44px] px-3 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-center"
              >
                Prefab &amp; Porta Partners →
              </Link>
            </div>
          </>
        )}
      </div>
    </>
  );
};
