import type { Metadata } from "next";
import { OfflineBadge, OfflineRetryActions } from "@/components/pwa/OfflineActions";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Offline",
  description: "Reconnect to continue syncing 3D prefab designs and quotes.",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center px-4 py-12">
      <section className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm text-center space-y-5">
        <OfflineBadge />
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            MyPrefabRoom PWA
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            You&apos;re currently offline
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            This page isn&apos;t cached yet. Any 3D prefab room edits in progress stay autosaved
            locally in your browser until your connection returns.
          </p>
        </div>
        <OfflineRetryActions />
      </section>
    </main>
  );
}
