"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const InteractiveDecisionWizard = dynamic(
  () => import("@/components/seo/InteractiveDecisionWizard").then((m) => m.InteractiveDecisionWizard),
  {
    ssr: false,
    loading: () => (
      <div className="p-5 rounded-3xl bg-white border border-slate-300 min-h-[220px] text-xs text-slate-600">
        Loading Interactive Prefab Decision Tool…
      </div>
    ),
  }
);

/** Defers heavy interactive wizard hydration until user scroll/input or post-TTI idle. */
export const DeferredDecisionWizard: React.FC<{ targetGeo?: string }> = ({ targetGeo = "GLOBAL" }) => {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) return;
    const activate = () => setReady(true);
    const opts: AddEventListenerOptions = { once: true, passive: true };
    window.addEventListener("scroll", activate, opts);
    window.addEventListener("pointerdown", activate, opts);
    window.addEventListener("touchstart", activate, opts);
    window.addEventListener("keydown", activate, opts);

    const idleTimer = window.setTimeout(activate, 6000);
    return () => {
      window.removeEventListener("scroll", activate);
      window.removeEventListener("pointerdown", activate);
      window.removeEventListener("touchstart", activate);
      window.removeEventListener("keydown", activate);
      window.clearTimeout(idleTimer);
    };
  }, [ready]);

  if (ready) {
    return <InteractiveDecisionWizard targetGeo={targetGeo} />;
  }

  return (
    <div className="p-5 rounded-3xl bg-white border border-slate-300 min-h-[220px] flex flex-col items-start justify-between gap-3 text-xs text-slate-700">
      <div className="space-y-1">
        <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
          Interactive Sizing &amp; Delivery Calculator
        </div>
        <p className="text-sm font-bold text-slate-900">
          Estimate Prefab Unit Size, Insulation &amp; Turnkey Cost ({targetGeo})
        </p>
        <p className="text-xs text-slate-600">
          Compares ground vs rooftop load limits, flat-pack vs crane delivery, and PUF thermal protection.
        </p>
      </div>
      <button
        type="button"
        onClick={() => setReady(true)}
        className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold transition"
      >
        Load Calculator
      </button>
    </div>
  );
};
