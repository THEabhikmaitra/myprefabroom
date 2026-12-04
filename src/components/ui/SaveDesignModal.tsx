"use client";

import React, { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useStudioStore } from "@/store/useStudioStore";
import { useCurrency } from "@/components/providers/CurrencyProvider";
import { GoogleAuthPrompt } from "./GoogleAuthPrompt";
import {
  buildWhatsAppBomUrl,
  captureCompressedCanvasSnapshot,
  clearPendingDesignDraft,
  copyTextToClipboard,
  encodeSceneToShareParam,
  savePendingDesignDraft,
  trackDesignTelemetry,
} from "@/lib/browserShare";
import { X, Save, Globe, Lock, Copy, Check, ExternalLink, Loader2, MessageCircle, Share2, QrCode } from "lucide-react";

interface SaveDesignModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (slug: string) => void;
  initialDraft?: {
    title?: string;
    description?: string;
    isPublic?: boolean;
  } | null;
}

export const SaveDesignModal: React.FC<SaveDesignModalProps> = ({ isOpen, onClose, onSaved, initialDraft }) => {
  const cabins = useStudioStore((state) => state.cabins);
  const equipment = useStudioStore((state) => state.equipment);
  const environment = useStudioStore((state) => state.environment);
  const dayNight = useStudioStore((state) => state.dayNight);
  const targetBudget = useStudioStore((state) => state.targetBudget);
  const sourceDesignSlug = useStudioStore((state) => state.sourceDesignSlug);
  const setSourceDesignSlug = useStudioStore((state) => state.setSourceDesignSlug);
  const getBom = useStudioStore((state) => state.getBom);
  const { formatFromInr } = useCurrency();

  const [title, setTitle] = useState("My Custom Room");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedGuest, setCopiedGuest] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialDraft) {
      if (initialDraft.title) setTitle(initialDraft.title);
      if (typeof initialDraft.description === "string") setDescription(initialDraft.description);
      if (typeof initialDraft.isPublic === "boolean") setIsPublic(initialDraft.isPublic);
    }
    setError(null);
    setNeedsAuth(false);
  }, [isOpen, initialDraft]);

  if (!isOpen) return null;

  const bom = getBom();
  const buildSceneData = () => ({
    environment,
    dayNight,
    cabins,
    equipment,
    targetBudget,
    sourceDesignSlug,
  });

  const guestShareToken = encodeSceneToShareParam({
    environment,
    dayNight,
    cabins,
    equipment,
  });
  const guestShareUrl =
    typeof window !== "undefined" && guestShareToken
      ? `${window.location.origin}/?layout=${guestShareToken}`
      : "";
  const guestWhatsAppHref = buildWhatsAppBomUrl({
    title: title || "My Custom Prefab Room",
    totalFormatted: formatFromInr(bom.totalCost),
    itemCount: bom.items.length,
    shareUrl: guestShareUrl,
  });

  const handleContinueWithGoogle = () => {
    savePendingDesignDraft({
      title,
      description,
      isPublic,
      sceneData: buildSceneData(),
    });
    const cbUrl = new URL(window.location.href);
    cbUrl.searchParams.set("pendingSave", "1");
    signIn("google", { callbackUrl: cbUrl.toString() });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError(null);

    try {
      const snapshotDataUrl = captureCompressedCanvasSnapshot(960, 540, 0.82);
      const sceneData = buildSceneData();

      const bodyPayload = {
        title,
        description: description || `Custom 3D room design (Estimated ${formatFromInr(bom.totalCost)})`,
        isPublic,
        commitNote: sourceDesignSlug ? `Customized from ${sourceDesignSlug}` : "Saved from 3D Room Builder",
        sceneJson: JSON.stringify(sceneData),
        bomJson: JSON.stringify(bom),
        snapshotBase64: snapshotDataUrl,
        ...(sourceDesignSlug ? { parentSlug: sourceDesignSlug } : {}),
      };

      const res = await fetch("/api/designs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });

      if (res.status === 401) {
        savePendingDesignDraft({
          title,
          description,
          isPublic,
          sceneData,
        });
        setNeedsAuth(true);
        return;
      }

      const rawText = await res.text();
      let data: any = null;
      try {
        data = rawText ? JSON.parse(rawText) : null;
      } catch {
        data = null;
      }

      if (!res.ok) {
        throw new Error(data?.error || `Could not save your room (${res.status})`);
      }
      if (!data?.design?.slug) {
        throw new Error("Server returned an incomplete response. Please try again.");
      }

      clearPendingDesignDraft();
      setSourceDesignSlug(null);
      setNeedsAuth(false);
      setSavedSlug(data.design.slug);
      onSaved?.(data.design.slug);
    } catch (err: any) {
      setError(err.message || "Could not save your room");
    } finally {
      setIsSaving(false);
    }
  };

  const shareableUrl =
    typeof window !== "undefined" && savedSlug ? `${window.location.origin}/design/${savedSlug}` : "";

  const trackShareClick = (slug: string) => {
    trackDesignTelemetry(slug, "increment_share");
  };

  const handleCopy = async () => {
    if (!shareableUrl) return;
    const ok = await copyTextToClipboard(shareableUrl);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      if (savedSlug) trackShareClick(savedSlug);
    } else {
      setError("Could not copy automatically. Please copy the link manually.");
    }
  };

  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const handleNativeShare = async () => {
    if (!shareableUrl || !canNativeShare) return;
    try {
      await navigator.share({
        title: `${title} - 3D Room Design`,
        text: `Look at this room I designed in 3D (${title}, approx ${formatFromInr(bom.totalCost)})`,
        url: shareableUrl,
      });
      if (savedSlug) trackShareClick(savedSlug);
    } catch {
      // User dismissed share sheet
    }
  };

  const whatsappHref = shareableUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `Look at this room I designed in 3D (${title}, approx ${formatFromInr(bom.totalCost)}): ${shareableUrl}`
      )}`
    : "#";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white border border-slate-300 rounded-3xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-white">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-500/25 text-emerald-800">
              <Save className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Save & Share Your Room</h2>
              <div className="text-[11px] text-slate-600">Send link to family or makers on WhatsApp</div>
            </div>
          </div>
          <button
            onClick={() => {
              setSavedSlug(null);
              onClose();
            }}
            aria-label="Close save dialog"
            className="text-slate-600 hover:text-slate-900 p-1.5 rounded-xl hover:bg-slate-100 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {savedSlug ? (
          <div className="p-6 space-y-4 text-center animate-in fade-in">
            <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-800 flex items-center justify-center mx-auto">
              <Check className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Your Room is Saved!</h3>
              <p className="text-xs text-slate-600 mt-1">
                Share this link so anyone can view the 3D design and item prices.
              </p>
            </div>

            {/* 1-Click WhatsApp & Native Share */}
            <div className="flex gap-2">
              <a title="Share Saved Design on WhatsApp"
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                onClick={() => savedSlug && trackShareClick(savedSlug)}
                className="flex-1 flex items-center justify-center space-x-2 py-3 px-4 rounded-xl bg-[#25D366] hover:bg-[#22c35e] text-slate-950 font-bold text-xs transition shadow-lg"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Share on WhatsApp</span>
              </a>
              {canNativeShare && (
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-xs inline-flex items-center space-x-1.5 transition"
                >
                  <Share2 className="w-4 h-4 text-emerald-800" />
                  <span>Share</span>
                </button>
              )}
            </div>

            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs font-mono">
              <span className="truncate text-slate-700 pr-2">{shareableUrl}</span>
              <button
                onClick={handleCopy}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold font-sans transition shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-800" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>

            <div className="flex flex-wrap justify-center gap-2 pt-1">
              <a title="View Saved Design Summary & BOM"
                href={`/design/${savedSlug}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-medium transition"
              >
                <span>View Summary</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a title="Open Tabletop AR & Phone QR"
                href={`/design/${savedSlug}?ar=1`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-cyan-800 text-xs font-bold transition"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Tabletop AR</span>
              </a>
              <button
                onClick={() => {
                  setSavedSlug(null);
                  onClose();
                }}
                className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-4">
            {/* Instant Zero-Login Guest Share */}
            {guestShareUrl && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
                <div className="text-xs font-extrabold text-emerald-950">
                  Instant Share (No Sign-In Needed)
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyTextToClipboard(guestShareUrl);
                      if (ok) {
                        setCopiedGuest(true);
                        setTimeout(() => setCopiedGuest(false), 2000);
                      }
                    }}
                    className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-900 font-bold text-xs inline-flex items-center justify-center gap-1.5"
                  >
                    {copiedGuest ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedGuest ? "Link Copied ✓" : "Copy 3D Link"}</span>
                  </button>
                  <a
                    href={guestWhatsAppHref}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 min-h-[40px] px-3 py-2 rounded-xl bg-[#25D366] hover:bg-[#22c35e] text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp BOM</span>
                  </a>
                </div>
              </div>
            )}

            <form
              onSubmit={handleSave}
              toolname="save_prefab_design"
              tooldescription="Save the current 3D prefab room layout to your account with a title, notes, and shareable link preference."
              className="space-y-4"
            >
            {error && (
              <div className="p-3 rounded-xl bg-red-950/40 border border-red-800 text-xs text-red-300">
                {error}
              </div>
            )}

            {needsAuth && (
              <GoogleAuthPrompt
                title="Sign in with Google to save & share"
                description="Sign in once with Google so your 3D room design and shareable link are saved to your account."
                onContinue={handleContinueWithGoogle}
              />
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Name Your Room</label>
              <input
                type="text"
                name="title"
                required
                placeholder="e.g. Terrace Guest Room"
                toolparamdescription="Short descriptive name for the saved 3D prefab room layout."
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Notes (Optional)</label>
              <textarea
                name="description"
                rows={2}
                placeholder="e.g. For 2nd floor roof, need delivery before summer..."
                toolparamdescription="Optional placement notes, delivery window, or site constraints."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-100 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-100 border border-slate-300">
              <div className="flex items-center space-x-2.5">
                {isPublic ? (
                  <Globe className="w-4 h-4 text-emerald-800" />
                ) : (
                  <Lock className="w-4 h-4 text-slate-600" />
                )}
                <div>
                  <div className="text-xs font-semibold text-slate-900">
                    {isPublic ? "Shareable Link Enabled" : "Private Draft Only"}
                  </div>
                  <div className="text-[10px] text-slate-600">
                    {isPublic ? "Family & makers can open this link" : "Saved only for you"}
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label="Toggle shareable link"
                onClick={() => setIsPublic(!isPublic)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  isPublic ? "bg-emerald-500" : "bg-slate-700"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg transition ${
                    isPublic ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold text-xs transition shadow-lg disabled:opacity-50"
              >
                {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isSaving ? "Saving..." : "Save & Get Link"}</span>
              </button>
            </div>
          </form>
          </div>
        )}
      </div>
    </div>
  );
};
