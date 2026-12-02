"use client";

import React, { useEffect } from "react";

interface AdSenseSlotProps {
  slotId?: string;
  label?: string;
}

export const AdSenseSlot: React.FC<AdSenseSlotProps> = ({ slotId = "auto", label = "Sponsored" }) => {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

  useEffect(() => {
    if (!client) return;
    try {
      ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
    } catch {
      // AdSense script not yet initialized or blocked by browser extension
    }
  }, [client]);

  if (!client) {
    return null;
  }

  return (
    <div className="my-6 overflow-hidden rounded-xl border border-slate-300 bg-white p-2">
      <div className="text-[9px] uppercase tracking-wider text-slate-600 text-center mb-1">{label}</div>
      <ins
        className="adsbygoogle block"
        style={{ display: "block", textAlign: "center" }}
        data-ad-client={client}
        data-ad-slot={slotId}
        data-ad-format="fluid"
        data-ad-layout="in-article"
        data-full-width-responsive="true"
      />
    </div>
  );
};
