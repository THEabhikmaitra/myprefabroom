"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { HelpCircle, Keyboard, RotateCcw, Smartphone, X } from "lucide-react";
import { useStudioStore } from "@/store/useStudioStore";
import { clearAutosaveDraft } from "@/lib/browserShare";

interface StudioHelpOverlayProps {
  variant?: "floating" | "rail";
  onBeforeOpen?: () => void;
}

export const StudioHelpOverlay: React.FC<StudioHelpOverlayProps> = ({
  variant = "floating",
  onBeforeOpen,
}) => {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();
  const isRail = variant === "rail";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          onBeforeOpen?.();
          setOpen(true);
        }}
        aria-label="Controls and shortcuts help"
        title="3D Controls & Shortcuts"
        className={
          isRail
            ? `w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl transition ${
                open
                  ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                  : "text-slate-700 hover:bg-slate-100"
              }`
            : "fixed bottom-4 right-4 z-30 flex items-center gap-1.5 px-3 py-2 rounded-full bg-white hover:bg-slate-100 border border-slate-300 text-slate-900 text-xs font-semibold shadow-xl backdrop-blur-md transition"
        }
      >
        <HelpCircle className={`w-4 h-4 ${isRail ? "text-emerald-700" : "text-emerald-800"}`} />
        {!isRail && <span className="hidden sm:inline">Controls</span>}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        {...({ closedby: "any" } as Record<string, string>)}
        onClose={() => setOpen(false)}
        onPointerDown={(e) => {
          const dialog = dialogRef.current;
          pressedOutsideRef.current = Boolean(dialog && isOutsideDialog(e, dialog));
        }}
        onPointerUp={(e) => {
          const dialog = dialogRef.current;
          if (!("closedBy" in HTMLDialogElement.prototype) && dialog && pressedOutsideRef.current && isOutsideDialog(e, dialog)) {
            setOpen(false);
          }
          pressedOutsideRef.current = false;
        }}
        className="w-[calc(100%-2rem)] max-w-md p-0 rounded-3xl bg-white border border-slate-300 shadow-2xl text-xs text-slate-800 backdrop:bg-slate-950/75 backdrop:backdrop-blur-sm m-auto"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h1 id={titleId} className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Keyboard className="w-4 h-4 text-emerald-800" />
              <span>3D Studio Controls &amp; Shortcuts</span>
            </h1>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close controls help"
              className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-600 hover:text-slate-900"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2">
            <div className="font-semibold text-emerald-800 uppercase tracking-wider text-[10px]">
              Desktop Keyboard &amp; Mouse
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">Left Drag: Rotate Orbit</div>
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">Scroll: Zoom In / Out</div>
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">Right Drag: Pan View</div>
              <div className="p-2 rounded-xl bg-slate-50 border border-slate-200">WASD / Q / E: Walk Inside</div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-semibold text-cyan-800 uppercase tracking-wider text-[10px] flex items-center gap-1">
              <Smartphone className="w-3.5 h-3.5" /> Touch Gestures
            </div>
            <p className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 leading-relaxed">
              1-finger drag orbits around cabins; 2-finger pinch zooms; tap any module or fixture to resize, recolor, move, or remove it. Local edits auto-save in your browser.
            </p>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                clearAutosaveDraft();
                useStudioStore.setState({
                  environment: "forest",
                  dayNight: "day",
                  cabins: [],
                  equipment: [],
                  targetBudget: 380000,
                  sourceDesignSlug: null,
                  selectedEntity: null,
                  showPurposePicker: true,
                });
                setOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-500/25 border border-rose-300 text-rose-800 font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Draft &amp; Reset Plot</span>
            </button>
            <button
              type="button"
              autoFocus
              onClick={() => setOpen(false)}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold"
            >
              Got it
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
};
