"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useStudioStore } from "@/store/useStudioStore";
import {
  X,
  Trash2,
  Layers,
  Sliders,
  RotateCw,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  GripHorizontal,
} from "lucide-react";

interface PanelPosition {
  x: number;
  y: number;
}

const clampPanelToViewport = (x: number, y: number, panel: HTMLElement): PanelPosition => {
  const pad = 8;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = panel.offsetWidth;
  const h = panel.offsetHeight;
  const minX = vw > w + pad * 2 ? pad : 0;
  const maxX = Math.max(minX, vw - w - (vw > w + pad * 2 ? pad : 0));
  const minY = vh > h + pad * 2 ? pad : 0;
  const maxY = Math.max(minY, vh - h - (vh > h + pad * 2 ? pad : 0));
  return {
    x: Math.round(Math.max(minX, Math.min(x, maxX))),
    y: Math.round(Math.max(minY, Math.min(y, maxY))),
  };
};

interface DraggableCustomizerBoxProps {
  title: React.ReactNode;
  panelName: string;
  icon?: React.ReactNode;
  closeLabel: string;
  maxWidthClass?: string;
  position: PanelPosition | null;
  onPositionChange: React.Dispatch<React.SetStateAction<PanelPosition | null>>;
  onAnnounce: (message: string) => void;
  onClose: () => void;
  children: React.ReactNode;
}

const DraggableCustomizerBox: React.FC<DraggableCustomizerBoxProps> = ({
  title,
  panelName,
  icon,
  closeLabel,
  maxWidthClass = "max-w-md",
  position,
  onPositionChange,
  onAnnounce,
  onClose,
  children,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const suppressClickRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);
  const [showMoveMenu, setShowMoveMenu] = useState(false);

  const isPositioned = Boolean(position);

  // Re-clamp moved box when viewport or panel dimensions change (e.g. switching room/door/window)
  useEffect(() => {
    if (!isPositioned) return;
    const panel = panelRef.current;
    if (!panel) return;

    const reclamp = () => {
      onPositionChange((prev) => {
        if (!prev || !panelRef.current) return prev;
        const clamped = clampPanelToViewport(prev.x, prev.y, panelRef.current);
        return clamped.x === prev.x && clamped.y === prev.y ? prev : clamped;
      });
    };

    reclamp();
    window.addEventListener("resize", reclamp);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(reclamp) : null;
    observer?.observe(panel);
    return () => {
      window.removeEventListener("resize", reclamp);
      observer?.disconnect();
    };
  }, [isPositioned, onPositionChange]);

  useEffect(() => () => dragCleanupRef.current?.(), []);

  const resetPosition = useCallback(() => {
    onPositionChange(null);
    setShowMoveMenu(false);
    onAnnounce(`${panelName} panel reset to bottom center`);
  }, [onPositionChange, onAnnounce, panelName]);

  const dockAt = useCallback(
    (spot: "top-left" | "top-right" | "bottom-right" | "center") => {
      if (spot === "center") {
        resetPosition();
        return;
      }
      const panel = panelRef.current;
      if (!panel) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const w = panel.offsetWidth;
      const h = panel.offsetHeight;
      const targets: Record<Exclude<typeof spot, "center">, PanelPosition> = {
        "top-left": { x: 76, y: 12 },
        "top-right": { x: vw - w - 12, y: 12 },
        "bottom-right": { x: vw - w - 12, y: vh - h - 16 },
      };
      onPositionChange(clampPanelToViewport(targets[spot].x, targets[spot].y, panel));
      setShowMoveMenu(false);
      onAnnounce(`${panelName} panel moved ${spot.replace("-", " ")}`);
    },
    [onPositionChange, onAnnounce, panelName, resetPosition]
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    const control = target?.closest("button, input, select, textarea, a");
    if (control && control.getAttribute("data-drag-handle") !== "true") return;

    const panel = panelRef.current;
    if (!panel) return;

    dragCleanupRef.current?.();

    const rect = panel.getBoundingClientRect();
    const pointerId = event.pointerId;
    const startX = event.clientX;
    const startY = event.clientY;
    const offsetX = event.clientX - rect.left;
    const offsetY = event.clientY - rect.top;
    let activated = false;

    const handleMove = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId || !panelRef.current) return;
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      if (!activated) {
        if (Math.hypot(dx, dy) < 4) return;
        activated = true;
        suppressClickRef.current = true;
        setIsDragging(true);
        setShowMoveMenu(false);
        document.body.style.cursor = "grabbing";
      }
      onPositionChange(
        clampPanelToViewport(moveEvent.clientX - offsetX, moveEvent.clientY - offsetY, panelRef.current)
      );
    };

    const cleanup = (endEvent?: PointerEvent) => {
      if (endEvent && endEvent.pointerId !== pointerId) return;
      document.removeEventListener("pointermove", handleMove);
      document.removeEventListener("pointerup", cleanup);
      document.removeEventListener("pointercancel", cleanup);
      document.body.style.cursor = "";
      dragCleanupRef.current = null;
      if (activated) {
        setIsDragging(false);
        onAnnounce(`${panelName} panel repositioned`);
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
    };

    dragCleanupRef.current = () => cleanup();
    document.addEventListener("pointermove", handleMove);
    document.addEventListener("pointerup", cleanup);
    document.addEventListener("pointercancel", cleanup);
  };

  const handleKeyMove = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 48 : 16;
    const deltas: Record<string, [number, number, string]> = {
      ArrowLeft: [-step, 0, "left"],
      ArrowRight: [step, 0, "right"],
      ArrowUp: [0, -step, "up"],
      ArrowDown: [0, step, "down"],
    };
    const delta = deltas[event.key];
    if (!delta) return;

    event.preventDefault();
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    const base = position ?? { x: rect.left, y: rect.top };
    onPositionChange(clampPanelToViewport(base.x + delta[0], base.y + delta[1], panel));
    onAnnounce(`${panelName} panel moved ${delta[2]}`);
  };

  return (
    <div
      ref={panelRef}
      style={position ? { left: `${position.x}px`, top: `${position.y}px` } : undefined}
      className={`fixed z-30 w-[calc(100%-5.25rem)] md:w-[95%] ${maxWidthClass} bg-slate-50/95 backdrop-blur-xl border ${
        isDragging ? "border-emerald-400 ring-2 ring-emerald-400/35" : "border-slate-200"
      } rounded-2xl shadow-2xl p-3.5 text-slate-900 ${
        position
          ? ""
          : "bottom-4 left-[4.5rem] right-3 mx-auto md:bottom-8 md:left-1/2 md:right-auto md:mx-0 md:-translate-x-1/2 animate-in fade-in slide-in-from-bottom-3 duration-200"
      }`}
    >
      <div
        onPointerDown={handlePointerDown}
        onDoubleClick={(e) => {
          const control = (e.target as HTMLElement | null)?.closest("button, input, select, textarea, a");
          if (control && control.getAttribute("data-drag-handle") !== "true") return;
          resetPosition();
        }}
        style={{ WebkitUserSelect: "none" }}
        className={`flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2.5 touch-none select-none ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            data-drag-handle="true"
            onKeyDown={handleKeyMove}
            onClick={() => {
              if (suppressClickRef.current) return;
              setShowMoveMenu((v) => !v);
            }}
            aria-expanded={showMoveMenu}
            aria-label={`Move ${panelName} box. Drag with pointer, use arrow keys, or press for quick positions.`}
            title="Drag header to move • Arrow keys to nudge • Click for quick spots • Double-click to reset"
            className="p-1 -ml-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 touch-none select-none cursor-grab active:cursor-grabbing shrink-0"
          >
            <GripHorizontal className="w-3.5 h-3.5" />
          </button>
          {icon}
          <h3 className="font-bold text-xs tracking-wide truncate">{title}</h3>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {position && (
            <button
              type="button"
              onClick={resetPosition}
              aria-label="Reset control box to bottom center"
              title="Reset to bottom center"
              className="text-slate-500 hover:text-emerald-700 p-1 rounded-lg hover:bg-slate-100 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="text-slate-600 hover:text-slate-900 p-1 rounded-lg hover:bg-slate-100 transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showMoveMenu && (
        <div className="flex flex-wrap items-center gap-1 mb-2.5 pb-2 border-b border-slate-200 text-[10px] font-semibold">
          <span className="text-slate-500 mr-1">Move box:</span>
          <button
            type="button"
            onClick={() => dockAt("top-left")}
            className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700"
          >
            Top Left
          </button>
          <button
            type="button"
            onClick={() => dockAt("top-right")}
            className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700"
          >
            Top Right
          </button>
          <button
            type="button"
            onClick={() => dockAt("bottom-right")}
            className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700"
          >
            Bottom Right
          </button>
          <button
            type="button"
            onClick={() => dockAt("center")}
            className="px-2 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800"
          >
            Bottom Center
          </button>
        </div>
      )}

      {children}
    </div>
  );
};

export const FloatingPillCustomizer: React.FC = () => {
  const selectedEntity = useStudioStore((state) => state.selectedEntity);
  const setSelectedEntity = useStudioStore((state) => state.setSelectedEntity);
  const cabins = useStudioStore((state) => state.cabins);
  const equipment = useStudioStore((state) => state.equipment);
  const catalogElements = useStudioStore((state) => state.catalogElements);
  const catalogAttributes = useStudioStore((state) => state.catalogAttributes);

  const updateCabinFinish = useStudioStore((state) => state.updateCabinFinish);
  const removeCabin = useStudioStore((state) => state.removeCabin);
  const addCabin = useStudioStore((state) => state.addCabin);
  const addDoorToCabin = useStudioStore((state) => state.addDoorToCabin);
  const addWindowToCabin = useStudioStore((state) => state.addWindowToCabin);

  const updateDoor = useStudioStore((state) => state.updateDoor);
  const removeDoor = useStudioStore((state) => state.removeDoor);

  const updateWindow = useStudioStore((state) => state.updateWindow);
  const removeWindow = useStudioStore((state) => state.removeWindow);
  const moveOpeningWall = useStudioStore((state) => state.moveOpeningWall);

  const updateEquipment = useStudioStore((state) => state.updateEquipment);
  const removeEquipment = useStudioStore((state) => state.removeEquipment);
  const nudgeSelectedEntity = useStudioStore((state) => state.nudgeSelectedEntity);
  const rotateSelectedEntity = useStudioStore((state) => state.rotateSelectedEntity);

  const [panelPosition, setPanelPosition] = useState<PanelPosition | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const announceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const announce = useCallback((msg: string) => {
    setAnnouncement(msg);
    if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
    announceTimerRef.current = setTimeout(() => setAnnouncement(""), 1000);
  }, []);

  useEffect(() => () => {
    if (announceTimerRef.current) clearTimeout(announceTimerRef.current);
  }, []);

  const finishes = catalogAttributes.filter((a) => a.category === "WALL_FINISH");
  const glasses = catalogAttributes.filter((a) => a.category === "GLASS_TYPE");
  const frames = catalogAttributes.filter((a) => a.category === "FRAME_MATERIAL");
  const doorsCatalog = catalogElements.filter((e) => e.category === "DOOR");
  const windowsCatalog = catalogElements.filter((e) => e.category === "WINDOW");

  const renderPanel = () => {
    if (!selectedEntity) return null;

    if (selectedEntity.type === "cabin") {
      const cabin = cabins.find((c) => c.id === selectedEntity.id);
      if (!cabin) return null;
      const cabinMeta = catalogElements.find((e) => e.code === cabin.type);
      const defaultDoorCode = doorsCatalog[0]?.code || "DOOR_SLIDING_GLASS";
      const defaultWinCode = windowsCatalog[0]?.code || "WINDOW_PANORAMIC";

      return (
        <DraggableCustomizerBox
          title={cabinMeta?.friendlyName || cabinMeta?.name || cabin.type}
          panelName="Room editor"
          icon={<Layers className="w-4 h-4 text-emerald-800 shrink-0" />}
          closeLabel="Close room editor"
          maxWidthClass="max-w-md"
          position={panelPosition}
          onPositionChange={setPanelPosition}
          onAnnounce={announce}
          onClose={() => setSelectedEntity(null)}
        >
          <div className="text-[11px] text-slate-600 mb-1.5">Wall Paint / Finish</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-2.5 max-h-24 overflow-y-auto">
            {finishes.map((f) => (
              <button
                key={f.code}
                onClick={() => updateCabinFinish(cabin.id, f.code)}
                className={`flex items-center justify-center space-x-1.5 py-1.5 px-2 rounded-xl border text-xs font-medium transition active:scale-95 ${
                  cabin.wallFinish === f.code
                    ? "border-emerald-400 bg-emerald-50 text-slate-900"
                    : "border-slate-200 bg-slate-100 text-slate-700 hover:border-slate-200"
                }`}
              >
                {f.iconUrl ? (
                  <img src={f.iconUrl} alt={f.name} title={f.friendlyName || f.name} loading="lazy" className="w-3.5 h-3.5 rounded-full object-cover shrink-0" />
                ) : (
                  <span
                    className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                    style={{ backgroundColor: f.shader?.color || "#475569" }}
                  />
                )}
                <span className="text-[11px] truncate">{f.friendlyName || f.name}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 pt-2 border-t border-slate-200 text-xs">
            <button
              onClick={() => addDoorToCabin(cabin.id, defaultDoorCode)}
              className="flex-1 py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200/70 text-slate-800 border border-slate-200 transition truncate text-center font-medium"
            >
              + Door
            </button>
            <button
              onClick={() => addWindowToCabin(cabin.id, defaultWinCode)}
              className="flex-1 py-1.5 px-2 rounded-lg bg-slate-100 hover:bg-slate-200/70 text-cyan-800 border border-slate-200 transition truncate text-center font-medium"
            >
              + Window
            </button>
            <button
              onClick={() => addCabin(cabin.type, 0, "right")}
              className="flex-1 py-1.5 px-2 rounded-lg bg-emerald-50 hover:bg-emerald-500/20 text-emerald-800 border border-emerald-300 transition truncate text-center font-medium"
              title="Join side-by-side container bay with open-plan passage"
            >
              + Side Bay
            </button>
            <button
              onClick={() => addCabin(cabin.type, cabin.tier + 1, "top")}
              className="flex-1 py-1.5 px-2 rounded-lg bg-indigo-50 hover:bg-indigo-500/30 text-indigo-800 border border-indigo-300 transition truncate text-center font-medium"
            >
              + Floor #{cabin.tier + 2}
            </button>
            <button
              onClick={() => removeCabin(cabin.id)}
              aria-label="Delete room"
              className="p-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-700 border border-red-500/30 transition"
              title="Remove Room"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </DraggableCustomizerBox>
      );
    }

    if (selectedEntity.type === "door") {
      const cabin = cabins.find((c) => c.id === selectedEntity.parentCabinId);
      const door = cabin?.doors.find((d) => d.id === selectedEntity.id);
      if (!cabin || !door) return null;
      const doorMeta = doorsCatalog.find((d) => d.code === door.type);

      return (
        <DraggableCustomizerBox
          title={doorMeta?.friendlyName || doorMeta?.name || door.type}
          panelName="Door editor"
          closeLabel="Close door editor"
          maxWidthClass="max-w-sm"
          position={panelPosition}
          onPositionChange={setPanelPosition}
          onAnnounce={announce}
          onClose={() => setSelectedEntity(null)}
        >
          {doorsCatalog.length > 1 && (
            <div className="flex flex-wrap gap-1 mb-2">
              {doorsCatalog.map((dc) => (
                <button
                  key={dc.code}
                  onClick={() => updateDoor(cabin.id, door.id, { type: dc.code })}
                  className={`py-1 px-2 rounded-lg border text-[10px] font-semibold transition ${
                    door.type === dc.code
                      ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-slate-100 text-slate-700"
                  }`}
                >
                  {dc.friendlyName || dc.name}
                </button>
              ))}
            </div>
          )}

          {door.type.includes("GLASS") && glasses.length > 0 && (
            <div className="grid grid-cols-4 gap-1 mb-2">
              {glasses.map((g) => (
                <button
                  key={g.code}
                  onClick={() => updateDoor(cabin.id, door.id, { glassType: g.code })}
                  className={`py-1.5 px-1 rounded-lg border text-[11px] font-medium transition truncate text-center ${
                    door.glassType === g.code
                      ? "border-cyan-400 bg-cyan-50 text-cyan-800"
                      : "border-slate-200 bg-slate-100 text-slate-700 hover:border-slate-200"
                  }`}
                >
                  {g.friendlyName || g.name}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-3 gap-1 mb-2.5">
            {frames.map((f) => (
              <button
                key={f.code}
                onClick={() => updateDoor(cabin.id, door.id, { frameMaterial: f.code })}
                className={`py-1.5 px-1 rounded-lg border text-[11px] font-medium transition truncate text-center ${
                  door.frameMaterial === f.code
                    ? "border-cyan-400 bg-cyan-50 text-cyan-800"
                    : "border-slate-200 bg-slate-100 text-slate-700 hover:border-slate-200"
                }`}
              >
                {f.friendlyName || f.name}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200">
            <div className="flex items-center space-x-1">
              <span className="text-[11px] text-slate-600 mr-1">Slide:</span>
              <button
                onClick={() => nudgeSelectedEntity(-0.4, 0)}
                aria-label="Move door left"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/70 border border-slate-200 text-slate-800 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => nudgeSelectedEntity(0.4, 0)}
                aria-label="Move door right"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/70 border border-slate-200 text-slate-800 transition"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => moveOpeningWall("door", cabin.id, door.id)}
                aria-label="Move door to next wall"
                title="Switch wall (Front/Right/Back/Left)"
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-cyan-800 text-[11px] font-semibold transition"
              >
                <RotateCw className="w-3 h-3" />
                <span>Wall</span>
              </button>
            </div>
            <button
              onClick={() => removeDoor(cabin.id, door.id)}
              className="flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-[11px] text-red-700 border border-red-500/30 transition"
            >
              <Trash2 className="w-3 h-3" />
              <span>Remove</span>
            </button>
          </div>
        </DraggableCustomizerBox>
      );
    }

    if (selectedEntity.type === "window") {
      const cabin = cabins.find((c) => c.id === selectedEntity.parentCabinId);
      const win = cabin?.windows.find((w) => w.id === selectedEntity.id);
      if (!cabin || !win) return null;
      const winMeta = windowsCatalog.find((w) => w.code === win.type);

      return (
        <DraggableCustomizerBox
          title={winMeta?.friendlyName || winMeta?.name || win.type}
          panelName="Window editor"
          closeLabel="Close window editor"
          maxWidthClass="max-w-sm"
          position={panelPosition}
          onPositionChange={setPanelPosition}
          onAnnounce={announce}
          onClose={() => setSelectedEntity(null)}
        >
          {windowsCatalog.length > 1 && (
            <div className="flex flex-wrap gap-1 mb-2">
              {windowsCatalog.map((wc) => (
                <button
                  key={wc.code}
                  onClick={() => updateWindow(cabin.id, win.id, { type: wc.code })}
                  className={`py-1 px-2 rounded-lg border text-[10px] font-semibold transition ${
                    win.type === wc.code
                      ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-slate-100 text-slate-700"
                  }`}
                >
                  {wc.friendlyName || wc.name}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-4 gap-1 mb-2">
            {glasses.map((g) => (
              <button
                key={g.code}
                onClick={() => updateWindow(cabin.id, win.id, { glassType: g.code })}
                className={`py-1.5 px-1 rounded-lg border text-[11px] font-medium transition truncate text-center ${
                  win.glassType === g.code
                    ? "border-cyan-400 bg-cyan-50 text-cyan-800"
                    : "border-slate-200 bg-slate-100 text-slate-700 hover:border-slate-200"
                }`}
              >
                {g.friendlyName || g.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1 mb-2.5">
            {frames.map((f) => (
              <button
                key={f.code}
                onClick={() => updateWindow(cabin.id, win.id, { frameMaterial: f.code })}
                className={`py-1.5 px-1 rounded-lg border text-[11px] font-medium transition truncate text-center ${
                  win.frameMaterial === f.code
                    ? "border-cyan-400 bg-cyan-50 text-cyan-800"
                    : "border-slate-200 bg-slate-100 text-slate-700 hover:border-slate-200"
                }`}
              >
                {f.friendlyName || f.name}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200">
            <div className="flex items-center space-x-1">
              <span className="text-[11px] text-slate-600 mr-1">Slide:</span>
              <button
                onClick={() => nudgeSelectedEntity(-0.4, 0)}
                aria-label="Move window left"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/70 border border-slate-200 text-slate-800 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => nudgeSelectedEntity(0.4, 0)}
                aria-label="Move window right"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/70 border border-slate-200 text-slate-800 transition"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => moveOpeningWall("window", cabin.id, win.id)}
                aria-label="Move window to next wall"
                title="Switch wall (Front/Right/Back/Left)"
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-cyan-800 text-[11px] font-semibold transition"
              >
                <RotateCw className="w-3 h-3" />
                <span>Wall</span>
              </button>
            </div>
            <button
              onClick={() => removeWindow(cabin.id, win.id)}
              className="flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-[11px] text-red-700 border border-red-500/30 transition"
            >
              <Trash2 className="w-3 h-3" />
              <span>Remove</span>
            </button>
          </div>
        </DraggableCustomizerBox>
      );
    }

    if (selectedEntity.type === "equipment") {
      const eq = equipment.find((e) => e.id === selectedEntity.id);
      if (!eq) return null;
      const def = catalogElements.find((e) => e.code === eq.type);
      const brands = def?.options?.brands || [];
      const capacities = def?.options?.capacities || [];
      const finishesEq = def?.options?.finishes || [];

      return (
        <DraggableCustomizerBox
          title={def?.friendlyName || def?.name || eq.type}
          panelName="Item editor"
          icon={
            def?.imageUrl || def?.iconUrl ? (
              <img
                title={def.friendlyName || def.name}
                loading="eager"
                src={(def.imageUrl || def.iconUrl)!}
                alt={def.friendlyName || def.name}
                className="w-5 h-5 rounded object-cover shrink-0"
              />
            ) : (
              <Sliders className="w-3.5 h-3.5 text-amber-800 shrink-0" />
            )
          }
          closeLabel="Close item editor"
          maxWidthClass="max-w-md"
          position={panelPosition}
          onPositionChange={setPanelPosition}
          onAnnounce={announce}
          onClose={() => setSelectedEntity(null)}
        >
          {brands.length > 0 && (
            <>
              <div className="text-[11px] text-slate-600 mb-1">Brand</div>
              <div className="flex flex-wrap gap-1 mb-2">
                {brands.map((b) => (
                  <button
                    key={b.name}
                    onClick={() => updateEquipment(eq.id, { brand: b.name })}
                    className={`py-1 px-2.5 rounded-lg border text-[11px] font-medium transition ${
                      eq.brand === b.name
                        ? "border-amber-400 bg-amber-50 text-amber-800"
                        : "border-slate-200 bg-slate-100 text-slate-700 hover:border-slate-200"
                    }`}
                  >
                    {b.name}
                  </button>
                ))}
              </div>
            </>
          )}

          {capacities.length > 0 && (
            <>
              <div className="text-[11px] text-slate-600 mb-1">Size / Power</div>
              <div className="flex flex-wrap gap-1 mb-2">
                {capacities.map((c) => (
                  <button
                    key={c.label}
                    onClick={() => updateEquipment(eq.id, { capacity: c.label })}
                    className={`py-1 px-2.5 rounded-lg border text-[11px] font-medium transition ${
                      eq.capacity === c.label
                        ? "border-amber-400 bg-amber-50 text-amber-800"
                        : "border-slate-200 bg-slate-100 text-slate-700 hover:border-slate-200"
                    }`}
                  >
                    {c.label.split("(")[0]}
                  </button>
                ))}
              </div>
            </>
          )}

          {finishesEq.length > 0 && (
            <>
              <div className="text-[11px] text-slate-600 mb-1">Finish / Color</div>
              <div className="flex flex-wrap gap-1 mb-2.5">
                {finishesEq.map((f) => (
                  <button
                    key={f.label}
                    onClick={() => updateEquipment(eq.id, { finish: f.label })}
                    className={`flex items-center space-x-1.5 py-1 px-2.5 rounded-lg border text-[11px] font-medium transition ${
                      eq.finish === f.label
                        ? "border-amber-400 bg-amber-50 text-amber-800"
                        : "border-slate-200 bg-slate-100 text-slate-700 hover:border-slate-200"
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-white/30"
                      style={{ backgroundColor: f.color }}
                    />
                    <span>{f.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-slate-200">
            <div className="flex items-center space-x-1">
              <button
                onClick={() => nudgeSelectedEntity(-0.35, 0)}
                aria-label="Move left"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/70 border border-slate-200 text-slate-800 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => nudgeSelectedEntity(0.35, 0)}
                aria-label="Move right"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/70 border border-slate-200 text-slate-800 transition"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => nudgeSelectedEntity(0, -0.35)}
                aria-label="Move back"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/70 border border-slate-200 text-slate-800 transition"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => nudgeSelectedEntity(0, 0.35)}
                aria-label="Move forward"
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200/70 border border-slate-200 text-slate-800 transition"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={rotateSelectedEntity}
                className="flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-cyan-50 hover:bg-cyan-500/25 border border-cyan-300 text-[11px] font-semibold text-cyan-800 transition ml-1"
              >
                <RotateCw className="w-3 h-3" />
                <span>Rotate</span>
              </button>
            </div>

            <button
              onClick={() => removeEquipment(eq.id)}
              className="flex items-center space-x-1 px-2.5 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-[11px] text-red-700 border border-red-500/30 transition"
            >
              <Trash2 className="w-3 h-3" />
              <span>Remove</span>
            </button>
          </div>
        </DraggableCustomizerBox>
      );
    }

    return null;
  };

  return (
    <>
      <div className="sr-only" aria-live="polite">
        {announcement}
      </div>
      {renderPanel()}
    </>
  );
};
