"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const CONSENT_KEY = "mpr_cookie_consent_v1";

export function CookieConsentBanner() {
  const pathname = usePathname();
  const isEmbedRoute = Boolean(pathname?.startsWith("/embed"));
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (isEmbedRoute) return;
    try {
      const saved = window.localStorage.getItem(CONSENT_KEY);
      if (!saved) setVisible(true);
    } catch {
      setVisible(false);
    }
  }, [isEmbedRoute]);

  const choose = (choice: "accepted" | "essential") => {
    try {
      window.localStorage.setItem(CONSENT_KEY, JSON.stringify({ choice, ts: Date.now() }));
      if (choice === "accepted") {
        window.dispatchEvent(new CustomEvent("mpr:consent-accepted"));
      }
    } catch {}
    setVisible(false);
  };

  if (isEmbedRoute || !visible) return null;

  return (
    <aside
      aria-label="Cookie consent"
      className="fixed bottom-3 right-3 sm:right-4 max-w-[290px] z-50 rounded-xl bg-white/95 backdrop-blur-md border border-slate-300 p-3 shadow-lg text-[11px] text-slate-700 space-y-2"
    >
      <p className="leading-snug">
        Essential cookies active.{" "}
        <Link title="Read Privacy Policy" href="/privacy" prefetch={false} className="text-emerald-800 underline underline-offset-2 hover:text-emerald-950 font-semibold">
          Privacy
        </Link>{" "}
        &amp;{" "}
        <Link title="Read Terms & Conditions" href="/terms" prefetch={false} className="text-emerald-800 underline underline-offset-2 hover:text-emerald-950 font-semibold">
          Terms
        </Link>
        .
      </p>
      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => choose("essential")}
          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium transition"
        >
          Essential
        </button>
        <button
          type="button"
          onClick={() => choose("accepted")}
          className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition"
        >
          Accept All
        </button>
      </div>
    </aside>
  );
}
