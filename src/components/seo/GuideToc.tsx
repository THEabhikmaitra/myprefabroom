"use client";

import React, { useState } from "react";

interface GuideTocProps {
  items: Array<{ id: string; heading: string }>;
  faqCount: number;
}

/** Unified responsive TOC shared across desktop sticky column and mobile drawer without duplicate DOM links. */
export const GuideToc: React.FC<GuideTocProps> = ({ items, faqCount }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  if (items.length === 0) return null;

  return (
    <aside className="lg:sticky lg:top-24 self-start lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1">
      <nav aria-label="Table of Contents" className="p-4 rounded-2xl bg-white border border-slate-300 space-y-2.5">
        <button
          type="button"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((o) => !o)}
          className="lg:hidden w-full min-h-[28px] py-1 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-800 cursor-pointer"
        >
          <span>On This Page ({items.length})</span>
          <span aria-hidden="true" className="font-mono text-emerald-800">
            {mobileOpen ? "−" : "+"}
          </span>
        </button>

        <div className="hidden lg:block text-[11px] font-bold uppercase tracking-wider text-slate-700">
          On This Page ({items.length})
        </div>

        <div className={`${mobileOpen ? "flex" : "hidden"} lg:flex flex-col space-y-1 text-xs text-slate-800`}>
          {items.map((sec, idx) => (
            <a
              key={sec.id}
              title={`Jump to section: ${sec.heading}`}
              href={`#${sec.id}`}
              onClick={() => setMobileOpen(false)}
              className="block min-h-[28px] py-1.5 px-2 rounded-lg hover:bg-slate-100 hover:text-emerald-800 transition leading-snug truncate"
            >
              {String(idx + 1).padStart(2, "0")}. {sec.heading}
            </a>
          ))}
          {faqCount > 0 && (
            <a
              title="Jump to Frequently Asked Questions"
              href="#faq"
              onClick={() => setMobileOpen(false)}
              className="mt-1 pt-2 border-t border-slate-200 flex items-center justify-between py-1 px-2 rounded-lg hover:bg-slate-100 text-emerald-800 transition font-semibold"
            >
              FAQs ({faqCount}) →
            </a>
          )}
        </div>
      </nav>
    </aside>
  );
};
