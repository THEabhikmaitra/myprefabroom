import { describe, expect, it } from "vitest";
import {
  resolvePointerEnterMenu,
  resolvePointerLeaveMenu,
  resolveTriggerClickMenu,
  type HoverPinState,
} from "@/lib/useHoverPinMenu";

describe("useHoverPinMenu state machine (phone touch vs desktop hover+click)", () => {
  it("opens on tap without synthetic hover interference on touch devices", () => {
    let s: HoverPinState<"brand" | "build"> = { activeId: null, hoveredId: null };

    // Touch browsers never enter hover preview
    s = resolvePointerEnterMenu(s, "brand", false);
    expect(s).toEqual({ activeId: null, hoveredId: null });

    // First tap opens the submenu itself
    s = resolveTriggerClickMenu(s, "brand");
    expect(s).toEqual({ activeId: "brand", hoveredId: null });

    // Tapping a sibling menu switches directly
    s = resolveTriggerClickMenu(s, "build");
    expect(s).toEqual({ activeId: "build", hoveredId: null });

    // Tapping active trigger closes it
    s = resolveTriggerClickMenu(s, "build");
    expect(s).toEqual({ activeId: null, hoveredId: null });
  });

  it("pins menu open when desktop pointer hovers then clicks trigger", () => {
    let s: HoverPinState<"tools"> = { activeId: null, hoveredId: null };

    // Mouse hover opens preview
    s = resolvePointerEnterMenu(s, "tools", true);
    expect(s).toEqual({ activeId: "tools", hoveredId: "tools" });

    // Clicking while hovered pins menu instead of closing
    s = resolveTriggerClickMenu(s, "tools");
    expect(s).toEqual({ activeId: "tools", hoveredId: null });

    // Moving mouse away leaves click-pinned menu open
    s = resolvePointerLeaveMenu(s, "tools", true);
    expect(s).toEqual({ activeId: "tools", hoveredId: null });

    // Re-entering and leaving still preserves pinned state
    s = resolvePointerEnterMenu(s, "tools", true);
    s = resolvePointerLeaveMenu(s, "tools", true);
    expect(s).toEqual({ activeId: "tools", hoveredId: null });

    // Second explicit click closes the pinned menu
    s = resolveTriggerClickMenu(s, "tools");
    expect(s).toEqual({ activeId: null, hoveredId: null });
  });

  it("closes pure desktop hover previews cleanly on pointer leave", () => {
    let s: HoverPinState<"brand"> = { activeId: null, hoveredId: null };
    s = resolvePointerEnterMenu(s, "brand", true);
    expect(s.activeId).toBe("brand");
    s = resolvePointerLeaveMenu(s, "brand", true);
    expect(s).toEqual({ activeId: null, hoveredId: null });
  });
});
