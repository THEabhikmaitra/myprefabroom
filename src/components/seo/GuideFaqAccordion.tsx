"use client";

import React, { useState } from "react";
import { SeoFaqItem } from "@/lib/seoEngine/types";

interface GuideFaqAccordionProps {
  clusters: Array<[string, SeoFaqItem[]]>;
  totalCount: number;
}

/** Lazy-mounts collapsed FAQ clusters so SSR DOM stays compact while preserving interactive access. */
export const GuideFaqAccordion: React.FC<GuideFaqAccordionProps> = ({ clusters, totalCount }) => {
  const [openIndices, setOpenIndices] = useState<number[]>([]);

  const toggleCluster = (idx: number) => {
    setOpenIndices((prev) => (prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]));
  };

  return (
    <section id="faq" className="guide-lazy-section p-6 rounded-3xl bg-white border border-slate-200 space-y-3">
      <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
        Frequently Asked Questions ({totalCount})
      </h2>
      <p className="text-xs text-slate-700">
        Answers organized by buying cost, structural safety, permits, insulation, delivery, and financing.
      </p>

      {clusters.map(([clusterName, items], cIdx) => {
        const isOpen = openIndices.includes(cIdx);
        return (
          <div key={clusterName} className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggleCluster(cIdx)}
              className="w-full min-h-[32px] py-1.5 cursor-pointer flex items-center justify-between gap-2 text-left text-sm font-bold text-cyan-900"
            >
              <span>
                {clusterName} ({items.length})
              </span>
              <span aria-hidden="true" className="font-mono text-xs text-slate-700">
                {isOpen ? "−" : "+"}
              </span>
            </button>
            {isOpen && (
              <dl className="mt-3 space-y-2.5">
                {items.map((faq, idx) => (
                  <React.Fragment key={idx}>
                    <dt className="pt-2 border-t border-slate-200 first:border-t-0 first:pt-0 text-xs sm:text-sm font-bold text-emerald-900">
                      {faq.question}
                    </dt>
                    <dd className="text-xs text-slate-800 leading-relaxed">{faq.answer}</dd>
                  </React.Fragment>
                ))}
              </dl>
            )}
          </div>
        );
      })}
    </section>
  );
};
