"use client";

import { useEffect } from "react";
import { buildWebMcpTools } from "@/lib/seoEngine/webmcpTools";

/** Registers MyPrefabRoom WebMCP browser tools when document.modelContext is available. */
export function WebMcpTools() {
  useEffect(() => {
    const modelContext =
      typeof document !== "undefined"
        ? document.modelContext ?? (typeof navigator !== "undefined" ? navigator.modelContext : undefined)
        : undefined;
    if (!modelContext || typeof modelContext.registerTool !== "function") return;

    const tools = buildWebMcpTools();
    let cancelled = false;

    for (const tool of tools) {
      if (cancelled) break;
      try {
        Promise.resolve(modelContext.registerTool(tool)).catch(() => {
          // Ignore duplicate registration or browser policy denials
        });
      } catch {
        // Ignore experimental API errors in partial browser implementations
      }
    }

    return () => {
      cancelled = true;
      for (const tool of tools) {
        try {
          modelContext.unregisterTool?.(tool.name);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, []);

  return null;
}
