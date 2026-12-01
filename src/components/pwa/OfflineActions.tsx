"use client";

import React from "react";
import Link from "next/link";
import { RefreshCw, Home, WifiOff } from "lucide-react";

export function OfflineRetryActions() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3">
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition"
      >
        <RefreshCw className="w-4 h-4" aria-hidden="true" />
        <span>Try Again</span>
      </button>
      <Link
        title="Back to 3D Prefab Studio"
        href="/"
        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-800 transition"
      >
        <Home className="w-4 h-4" aria-hidden="true" />
        <span>Back to 3D Studio</span>
      </Link>
    </div>
  );
}

export function OfflineBadge() {
  return (
    <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
      <WifiOff className="w-7 h-7" aria-hidden="true" />
    </div>
  );
}
