"use client";

import React, { useState } from "react";
import { HelpCircle, Keyboard, RotateCcw, Smartphone, X } from "lucide-react";
import { useStudioStore } from "@/store/useStudioStore";
import { clearAutosaveDraft } from "@/lib/browserShare";

export const StudioHelpOverlay: React.FC = () => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Controls and shortcuts help"
        title="3D Controls & Shortcuts"
        className="fixed bottom-4 right-4 z-30 flex items-center gap-1.5 px-3 py-2 rounded-full bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs font-semibold shadow-xl backdrop-blur-md transition"
      >
        <HelpCircle className="w-4 h-4 text-emerald-400" />
        <span className="hidden sm:inline">Controls</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl p-6 space-y-4 text-xs text-slate-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="font-bold text-sm text-white flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-emerald-400" />
                <span>3D Studio Controls &amp; Shortcuts</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close controls help"
                className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-emerald-300 uppercase tracking-wider text-[10px]">
                Desktop Keyboard &amp; Mouse
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded-xl bg-slate-950 border border-slate-800">Left Drag: Rotate Orbit</div>
                <div className="p-2 rounded-xl bg-slate-950 border border-slate-800">Scroll: Zoom In / Out</div>
                <div className="p-2 rounded-xl bg-slate-950 border border-slate-800">Right Drag: Pan View</div>
                <div className="p-2 rounded-xl bg-slate-950 border border-slate-800">WASD / Q / E: Walk Inside</div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-cyan-300 uppercase tracking-wider text-[10px] flex items-center gap-1">
                <Smartphone className="w-3.5 h-3.5" /> Touch Gestures
              </div>
              <p className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 leading-relaxed">
                1-finger drag orbits around cabins; 2-finger pinch zooms; tap any module or fixture to resize, recolor, move, or remove it. Local edits auto-save in your browser.
              </p>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  clearAutosaveDraft();
                  useStudioStore.setState({
                    environment: "forest",
                    dayNight: "day",
                    cabins: [],
                    equipment: [],
                    selectedEntity: null,
                    showPurposePicker: true,
                  });
                  setOpen(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear Draft &amp; Reset Plot</span>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
