"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Wifi, BookOpen, X } from "lucide-react";
import { PurposePickerOverlay } from "@/components/ui/PurposePickerOverlay";
import { PortalLoadingState } from "@/components/ui/PortalLoadingState";
import { useStudioStore } from "@/store/useStudioStore";
import { CatalogPresetItem } from "@/types";
import {
  consumePendingDesignDraft,
  decodeSceneFromShareParam,
  readAutosaveDraft,
  saveAutosaveDraft,
  trackDesignTelemetry,
} from "@/lib/browserShare";

const StudioCanvas = dynamic(
  () => import("@/components/canvas/StudioCanvas").then((m) => m.StudioCanvas),
  { ssr: false, loading: () => <PortalLoadingState /> }
);

const StudioToolbar = dynamic(
  () => import("@/components/ui/StudioToolbar").then((m) => m.StudioToolbar),
  { ssr: false }
);
const FloatingPillCustomizer = dynamic(
  () => import("@/components/ui/FloatingPillCustomizer").then((m) => m.FloatingPillCustomizer),
  { ssr: false }
);

const ChallengesDrawer = dynamic(
  () => import("@/components/ui/ChallengesDrawer").then((m) => m.ChallengesDrawer),
  { ssr: false }
);
const LiveBrandQuoteDrawer = dynamic(
  () => import("@/components/ui/LiveBrandQuoteDrawer").then((m) => m.LiveBrandQuoteDrawer),
  { ssr: false }
);
const BomDrawer = dynamic(
  () => import("@/components/ui/BomDrawer").then((m) => m.BomDrawer),
  { ssr: false }
);
const SiteLogisticsDrawer = dynamic(
  () => import("@/components/ui/SiteLogisticsDrawer").then((m) => m.SiteLogisticsDrawer),
  { ssr: false }
);
const BuildReplayBar = dynamic(
  () => import("@/components/ui/BuildReplayBar").then((m) => m.BuildReplayBar),
  { ssr: false }
);
const EquipmentPickerModal = dynamic(
  () => import("@/components/ui/EquipmentPickerModal").then((m) => m.EquipmentPickerModal),
  { ssr: false }
);
const SaveDesignModal = dynamic(
  () => import("@/components/ui/SaveDesignModal").then((m) => m.SaveDesignModal),
  { ssr: false }
);
const QrArModal = dynamic(
  () => import("@/components/ui/QrArModal").then((m) => m.QrArModal),
  { ssr: false }
);

export const StudioPortalClient: React.FC<{ initialPresets?: CatalogPresetItem[] }> = ({
  initialPresets = [],
}) => {
  const [isEquipmentPickerOpen, setIsEquipmentPickerOpen] = useState(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [isQrArOpen, setIsQrArOpen] = useState(false);
  const [lastSavedSlug, setLastSavedSlug] = useState<string | null>(null);
  const [restoredDraft, setRestoredDraft] = useState<{
    title?: string;
    description?: string;
    isPublic?: boolean;
  } | null>(null);
  const [slowNetBanner, setSlowNetBanner] = useState<string | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const loadScene = useStudioStore((s) => s.loadScene);
  const loadCatalog = useStudioStore((s) => s.loadCatalog);
  const setCameraMode = useStudioStore((s) => s.setCameraMode);
  const cameraMode = useStudioStore((s) => s.cameraMode);
  const activeDrawer = useStudioStore((s) => s.activeDrawer);
  const showPurposePicker = useStudioStore((s) => s.showPurposePicker);
  const cabins = useStudioStore((s) => s.cabins);
  const catalogLoaded = useStudioStore((s) => s.catalogLoaded);

  const shouldMountCanvas = !showPurposePicker || cabins.length > 0;

  useEffect(() => {
    if (initialPresets.length > 0 && useStudioStore.getState().catalogPresets.length === 0) {
      useStudioStore.setState({ catalogPresets: initialPresets });
    }
  }, [initialPresets]);

  useEffect(() => {
    if (!showPurposePicker && !catalogLoaded) {
      loadCatalog();
    }
  }, [showPurposePicker, catalogLoaded, loadCatalog]);

  // Restore saved/shared/preset scene (?design=, ?load=, ?remix=, ?preset=, ?pendingSave=1) and monitor network
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pendingSave = params.get("pendingSave") === "1";
    const layoutToken = params.get("layout");
    const designId = params.get("design") || params.get("load") || params.get("remix");
    const presetCode = params.get("preset");

    let cancelIdleCatalog: (() => void) | undefined;
    const sharedLayout = layoutToken ? decodeSceneFromShareParam(layoutToken) : null;
    if (sharedLayout?.cabins?.length) {
      loadCatalog();
      loadScene({
        environment: sharedLayout.environment || "forest",
        dayNight: sharedLayout.dayNight || "day",
        cabins: sharedLayout.cabins,
        equipment: sharedLayout.equipment || [],
      });
    } else if (pendingSave) {
      loadCatalog();
      const draft = consumePendingDesignDraft();
      if (draft?.sceneData) {
        loadScene(draft.sceneData);
        setRestoredDraft({
          title: draft.title,
          description: draft.description,
          isPublic: draft.isPublic,
        });
        setIsSaveModalOpen(true);
      }
      params.delete("pendingSave");
      const nextSearch = params.toString();
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}`
      );
    } else if (designId) {
      const isRemixParam = Boolean(params.get("remix"));
      loadCatalog();
      fetch(`/api/designs?id=${encodeURIComponent(designId)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const row = data?.design || data?.designs?.[0];
          const rawScene = row?.versions?.[0]?.sceneJson || data?.sceneJson;
          if (rawScene) {
            try {
              const parsed = typeof rawScene === "string" ? JSON.parse(rawScene) : rawScene;
              const targetSlug = row?.slug || designId;
              loadScene({
                ...parsed,
                sourceDesignSlug: isRemixParam ? null : targetSlug,
              });
              if (!isRemixParam && targetSlug) {
                trackDesignTelemetry(targetSlug, "increment_view");
              } else if (targetSlug) {
                setLastSavedSlug(targetSlug);
              }
            } catch {
              // ignore corrupted saved JSON
            }
          }
        })
        .catch(() => {});
    } else if (presetCode) {
      loadCatalog()
        .then(() => {
          useStudioStore.getState().applyPreset(presetCode);
        })
        .catch(() => {});
    } else {
      const restoredLocal = readAutosaveDraft();
      if (restoredLocal?.cabins?.length) {
        loadCatalog();
        loadScene(restoredLocal);
      } else {
        const win = window as Window & {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
          cancelIdleCallback?: (id: number) => void;
        };
        if (typeof win.requestIdleCallback === "function") {
          const idleId = win.requestIdleCallback(() => loadCatalog(), { timeout: 5500 });
          cancelIdleCatalog = () => win.cancelIdleCallback?.(idleId);
        } else {
          const timer = window.setTimeout(() => loadCatalog(), 5500);
          cancelIdleCatalog = () => window.clearTimeout(timer);
        }
      }
    }

    let saveTimer: ReturnType<typeof setTimeout> | null = null;
    const unsubStore = useStudioStore.subscribe((state) => {
      if (!state.cabins.length && !state.equipment.length) return;
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        saveAutosaveDraft({
          environment: state.environment,
          dayNight: state.dayNight,
          cabins: state.cabins,
          equipment: state.equipment,
          targetBudget: state.targetBudget,
          sourceDesignSlug: state.sourceDesignSlug,
        });
      }, 600);
    });

    const updateConn = () => {
      if (!navigator.onLine) {
        setSlowNetBanner("Offline mode — 3D changes stay local until back online");
        return;
      }
      const conn = (navigator as any)?.connection;
      const eff = String(conn?.effectiveType || "").toLowerCase();
      if (eff === "slow-2g" || eff === "2g" || eff === "3g" || conn?.saveData) {
        setSlowNetBanner(`${conn?.saveData ? "Data Saver" : eff.toUpperCase()} connection`);
      } else {
        setSlowNetBanner(null);
      }
    };

    updateConn();
    window.addEventListener("online", updateConn);
    window.addEventListener("offline", updateConn);
    const conn = (navigator as any)?.connection;
    conn?.addEventListener?.("change", updateConn);

    return () => {
      cancelIdleCatalog?.();
      unsubStore();
      if (saveTimer) clearTimeout(saveTimer);
      window.removeEventListener("online", updateConn);
      window.removeEventListener("offline", updateConn);
      conn?.removeEventListener?.("change", updateConn);
    };
  }, [loadCatalog, loadScene]);

  return (
    <>
      {/* 1. Main 3D WebGL Canvas Layer (mounts on plot entry or room selection) */}
      <div className="fixed inset-0 w-full h-full z-0 bg-slate-50 bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:24px_24px]">
        {shouldMountCanvas && <StudioCanvas />}
      </div>

      {/* Subtle Vignette Depth Overlay */}
      <div className="pointer-events-none fixed inset-0 w-full h-full z-10 bg-[radial-gradient(circle_at_center,transparent_55%,rgba(226,232,240,0.45)_100%)]" />

      {/* Slow-Internet / Mobile Lite Helper Pill */}
      {slowNetBanner && !bannerDismissed && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-2 rounded-2xl bg-slate-50 border border-amber-300 shadow-xl text-[11px] text-amber-800 max-w-[92vw]">
          <Wifi className="w-3.5 h-3.5 text-amber-800 shrink-0" />
          <span className="truncate">{slowNetBanner}</span>
          <Link title="Open Fast Lite Guides"
            href="/guides"
            className="px-2 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold whitespace-nowrap inline-flex items-center space-x-1"
          >
            <BookOpen className="w-3 h-3" />
            <span>Lite Guides</span>
          </Link>
          <button
            type="button"
            aria-label="Dismiss network notice"
            onClick={() => setBannerDismissed(true)}
            className="p-1 rounded-lg hover:bg-slate-100 text-slate-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. Unified Left-Side Icon Rail & Flyouts (defer mount while PurposePickerOverlay is open) */}
      {shouldMountCanvas && (
        <>
          <StudioToolbar
            onOpenEquipmentPicker={() => setIsEquipmentPickerOpen(true)}
            onOpenSaveModal={() => setIsSaveModalOpen(true)}
            onOpenQrArModal={() => setIsQrArOpen(true)}
          />
          <FloatingPillCustomizer />
        </>
      )}

      {/* 5. First-Time Empty Plot Purpose Picker */}
      <PurposePickerOverlay initialPresets={initialPresets} />

      {/* 6. Helpful Walk-Inside Exit Pill (only visible in Look Inside mode) */}
      {cameraMode === "firstperson" && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 flex items-center space-x-2 px-3 py-1.5 bg-slate-50 backdrop-blur-xl border border-cyan-300 rounded-full shadow-2xl text-xs text-slate-900 max-w-[95vw]">
          <span className="hidden sm:inline whitespace-nowrap">
            Drag to look 360° • WASD / Arrows walk
          </span>
          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new CustomEvent("myprefabroom:nudge-look", { detail: { dYaw: 0.7 } }))
              }
              className="min-w-[34px] min-h-[34px] px-2 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold transition"
              title="Turn Left (Q)"
              aria-label="Turn Camera Left"
            >
              ↺
            </button>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new CustomEvent("myprefabroom:nudge-look", { detail: { dYaw: -0.7 } }))
              }
              className="min-w-[34px] min-h-[34px] px-2 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold transition"
              title="Turn Right (E)"
              aria-label="Turn Camera Right"
            >
              ↻
            </button>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new CustomEvent("myprefabroom:nudge-look", { detail: { reset: true } }))
              }
              className="min-h-[34px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition"
              title="Reset view center"
            >
              Center
            </button>
          </div>
          <button
            type="button"
            onClick={() => setCameraMode("orbit")}
            className="min-h-[34px] px-3 py-1 rounded-full bg-cyan-500 text-slate-950 font-bold hover:bg-cyan-400 transition whitespace-nowrap"
          >
            Exit Room
          </button>
        </div>
      )}

      {/* 7. Slide-Out Drawers (mount chunks cleanly when opened) */}
      {activeDrawer === "challenges" && <ChallengesDrawer />}
      {activeDrawer === "quotes" && <LiveBrandQuoteDrawer />}
      {activeDrawer === "bom" && <BomDrawer />}
      {activeDrawer === "logistics" && <SiteLogisticsDrawer />}
      {shouldMountCanvas && <BuildReplayBar />}

      {/* 8. On-Demand Modals */}
      {isEquipmentPickerOpen && (
        <EquipmentPickerModal
          isOpen={isEquipmentPickerOpen}
          onClose={() => setIsEquipmentPickerOpen(false)}
        />
      )}

      {isSaveModalOpen && (
        <SaveDesignModal
          isOpen={isSaveModalOpen}
          initialDraft={restoredDraft}
          onSaved={(slug) => setLastSavedSlug(slug)}
          onClose={() => {
            setIsSaveModalOpen(false);
            setRestoredDraft(null);
          }}
        />
      )}

      {isQrArOpen && (
        <QrArModal
          isOpen={isQrArOpen}
          savedSlug={lastSavedSlug}
          onClose={() => setIsQrArOpen(false)}
        />
      )}
    </>
  );
};
