"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Check, Copy, Glasses, QrCode, Smartphone, Sparkles, X } from "lucide-react";
import { useStudioStore } from "@/store/useStudioStore";
import { buildArShareTarget } from "@/lib/arSceneCodec";
import { copyTextToClipboard, trackDesignTelemetry } from "@/lib/browserShare";
import { detectXrCapabilities, type XrCapabilities } from "@/lib/xrSession";

const ModelViewerArStage = dynamic(
  () => import("@/components/ar/ModelViewerArStage").then((m) => m.ModelViewerArStage),
  { ssr: false }
);

interface QrArModalProps {
  isOpen: boolean;
  onClose: () => void;
  savedSlug?: string | null;
}

export const QrArModal: React.FC<QrArModalProps> = ({ isOpen, onClose, savedSlug = null }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();

  const cabins = useStudioStore((s) => s.cabins);
  const equipment = useStudioStore((s) => s.equipment);
  const environment = useStudioStore((s) => s.environment);
  const dayNight = useStudioStore((s) => s.dayNight);

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [arUrl, setArUrl] = useState<string>("");
  const [arModeLabel, setArModeLabel] = useState<"slug" | "inline" | "fallback">("inline");
  const [xrCaps, setXrCaps] = useState<XrCapabilities>({ vr: false, ar: false });
  const [xrStatus, setXrStatus] = useState<string | null>(null);
  const [copiedAr, setCopiedAr] = useState(false);
  const [tab, setTab] = useState<"qr" | "preview">("qr");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    else if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    detectXrCapabilities().then(setXrCaps);

    const onStatus = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (detail?.error) setXrStatus(detail.error);
      else if (detail?.mode && detail.mode !== "none") {
        setXrStatus(`${String(detail.mode).toUpperCase()} session active`);
        onClose();
      }
    };
    window.addEventListener("myprefabroom:xr-status", onStatus);
    return () => window.removeEventListener("myprefabroom:xr-status", onStatus);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return;
    const target = buildArShareTarget({
      origin: window.location.origin,
      savedSlug,
      scene: { environment, dayNight, cabins, equipment },
    });
    setArUrl(target.url);
    setArModeLabel(target.mode);

    let cancelled = false;
    import("qrcode")
      .then((QRCode) =>
        QRCode.toDataURL(target.url, {
          width: 240,
          margin: 1,
          errorCorrectionLevel: "M",
          color: { dark: "#0f172a", light: "#ffffff" },
        })
      )
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, savedSlug, environment, dayNight, cabins, equipment]);

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>, d: HTMLDialogElement) => {
    const r = d.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
      onClose={onClose}
      onPointerDown={(e) => {
        const d = dialogRef.current;
        pressedOutsideRef.current = Boolean(d && isOutside(e, d));
      }}
      onPointerUp={(e) => {
        const d = dialogRef.current;
        if (!("closedBy" in HTMLDialogElement.prototype) && d && pressedOutsideRef.current && isOutside(e, d)) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
      className="w-[calc(100%-2rem)] max-w-2xl p-0 rounded-3xl bg-white border border-slate-300 shadow-2xl text-slate-900 backdrop:bg-slate-950/75 backdrop:backdrop-blur-sm m-auto overflow-hidden"
    >
      <div className="p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
              <QrCode className="w-4 h-4" />
            </div>
            <div>
              <h1 id={titleId} className="text-sm font-bold text-slate-900">
                Tabletop AR, Real 3D QR &amp; VR Headset Mode
              </h1>
              <p className="text-[11px] text-slate-600">
                Scan QR on mobile to place on any table/floor, export GLB/USDZ, or enter WebXR VR.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AR and VR modal"
            className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-600 hover:text-slate-900"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("qr")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 ${
              tab === "qr"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-300"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>QR Phone AR + VR</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("preview")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 ${
              tab === "preview"
                ? "bg-cyan-50 text-cyan-800 border border-cyan-300"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>3D Tabletop AR &amp; Export</span>
          </button>
        </div>

        {tab === "qr" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Scan QR to open prefab room in AR on your phone"
                  className="w-48 h-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm"
                />
              ) : (
                <div className="w-48 h-48 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-xs text-slate-500">
                  Generating QR...
                </div>
              )}
              <span className="text-[11px] font-semibold text-emerald-800 text-center">
                {arModeLabel === "slug"
                  ? "Direct saved 3D AR link"
                  : arModeLabel === "inline"
                  ? "Instant offline QR (no login needed)"
                  : "Save room first for compact AR QR"}
              </span>
              {arUrl && (
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <a
                    href={arUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-semibold text-cyan-700 hover:underline inline-flex items-center gap-1"
                  >
                    <Smartphone className="w-3 h-3" />
                    <span>Open AR View in Browser</span>
                  </a>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyTextToClipboard(arUrl);
                      if (!ok) return;
                      setCopiedAr(true);
                      setTimeout(() => setCopiedAr(false), 2000);
                      if (savedSlug) trackDesignTelemetry(savedSlug, "increment_share");
                    }}
                    className="text-[11px] font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
                  >
                    {copiedAr ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedAr ? "Copied AR Link" : "Copy AR Link"}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-bold text-slate-900">1. Phone Tabletop / Site AR</div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Point any Android or iPhone camera at this QR code, then tap <strong>View in Your Space (AR)</strong> to place a compact ~28 cm tabletop model on any desk or switch to 1:1 full size on your plot.
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Glasses className="w-4 h-4 text-emerald-700" />
                  <span>2. Live WebXR VR &amp; Passthrough</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={!xrCaps.vr}
                    onClick={() =>
                      window.dispatchEvent(
                        new CustomEvent("myprefabroom:xr-command", { detail: { action: "enter-vr" } })
                      )
                    }
                    className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs transition ${
                      xrCaps.vr
                        ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
                        : "bg-slate-200 text-slate-500 cursor-not-allowed"
                    }`}
                  >
                    {xrCaps.vr ? "Enter VR (1:1)" : "VR Headset Unavailable"}
                  </button>
                  <button
                    type="button"
                    disabled={!xrCaps.ar}
                    onClick={() =>
                      window.dispatchEvent(
                        new CustomEvent("myprefabroom:xr-command", { detail: { action: "enter-ar" } })
                      )
                    }
                    className={`flex-1 py-2 px-3 rounded-xl font-bold text-xs transition ${
                      xrCaps.ar
                        ? "bg-cyan-500 hover:bg-cyan-400 text-slate-950"
                        : "bg-slate-200 text-slate-500 cursor-not-allowed"
                    }`}
                  >
                    {xrCaps.ar ? "Enter AR Passthrough" : "WebXR AR Unavailable"}
                  </button>
                </div>
                {!xrCaps.vr && !xrCaps.ar && (
                  <p className="text-[10px] text-slate-500">
                    Connect a WebXR headset (Meta Quest / Pico / Vision Pro) or scan the QR on iPhone/Android for mobile AR.
                  </p>
                )}
                {xrStatus && <p className="text-[11px] font-semibold text-amber-700">{xrStatus}</p>}
              </div>
            </div>
          </div>
        ) : (
          <ModelViewerArStage useLiveBridgeGroup title="MyPrefabRoom Custom 3D Design" />
        )}
      </div>
    </dialog>
  );
};
