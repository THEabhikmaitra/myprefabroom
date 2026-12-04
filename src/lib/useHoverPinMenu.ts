"use client";

import type React from "react";
import { useCallback, useRef } from "react";

export interface HoverPinState<K extends string> {
  activeId: K | null;
  hoveredId: K | null;
}

/** True only on fine-pointer hover devices (desktop mouse), never touch phones/tablets. */
export function canHoverDevice(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches
  );
}

/** Opens hover preview only for fine non-touch pointers unless already active. */
export function resolvePointerEnterMenu<K extends string>(
  state: HoverPinState<K>,
  id: K,
  canHover: boolean
): HoverPinState<K> {
  if (!canHover || state.activeId === id) return state;
  return { activeId: id, hoveredId: id };
}

/** Closes on pointer leave only when opened via hover preview (not click-pinned). */
export function resolvePointerLeaveMenu<K extends string>(
  state: HoverPinState<K>,
  id: K,
  canHover: boolean
): HoverPinState<K> {
  if (!canHover || state.hoveredId !== id) return state;
  return {
    activeId: state.activeId === id ? null : state.activeId,
    hoveredId: null,
  };
}

/** Converts an active hover preview into a click-pinned open state, otherwise toggles. */
export function resolveTriggerClickMenu<K extends string>(
  state: HoverPinState<K>,
  id: K
): HoverPinState<K> {
  if (state.hoveredId === id && state.activeId === id) {
    return { activeId: id, hoveredId: null };
  }
  return {
    activeId: state.activeId === id ? null : id,
    hoveredId: null,
  };
}

/** Coordinates hover-preview vs click-to-pin menus across touch phones and desktop pointers. */
export function useHoverPinMenu<K extends string>(
  activeId: K | null,
  setActiveId: React.Dispatch<React.SetStateAction<K | null>>
) {
  const hoveredIdRef = useRef<K | null>(null);

  const onPointerEnter = useCallback(
    (id: K, e: React.PointerEvent) => {
      const hoverable = e.pointerType !== "touch" && canHoverDevice();
      const next = resolvePointerEnterMenu(
        { activeId, hoveredId: hoveredIdRef.current },
        id,
        hoverable
      );
      hoveredIdRef.current = next.hoveredId;
      if (next.activeId !== activeId) setActiveId(next.activeId);
    },
    [activeId, setActiveId]
  );

  const onPointerLeave = useCallback(
    (id: K, e: React.PointerEvent) => {
      const hoverable = e.pointerType !== "touch" && canHoverDevice();
      const next = resolvePointerLeaveMenu(
        { activeId, hoveredId: hoveredIdRef.current },
        id,
        hoverable
      );
      hoveredIdRef.current = next.hoveredId;
      if (next.activeId !== activeId) setActiveId(next.activeId);
    },
    [activeId, setActiveId]
  );

  const onTriggerClick = useCallback(
    (id: K) => {
      const next = resolveTriggerClickMenu(
        { activeId, hoveredId: hoveredIdRef.current },
        id
      );
      hoveredIdRef.current = next.hoveredId;
      setActiveId(next.activeId);
    },
    [activeId, setActiveId]
  );

  const clearMenu = useCallback(() => {
    hoveredIdRef.current = null;
    setActiveId(null);
  }, [setActiveId]);

  return { onPointerEnter, onPointerLeave, onTriggerClick, clearMenu };
}
