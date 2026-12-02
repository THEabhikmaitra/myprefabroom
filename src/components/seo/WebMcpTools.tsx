"use client";

import { useEffect } from "react";

/** Registers MyPrefabRoom WebMCP browser tools lazily only when document.modelContext is available. */
export function WebMcpTools() {
  useEffect(() => {
    const modelContext =
      typeof document !== "undefined"
        ? document.modelContext ?? (typeof navigator !== "undefined" ? navigator.modelContext : undefined)
        : undefined;
    if (!modelContext || typeof modelContext.registerTool !== "function") return;

    let cancelled = false;
    let registeredTools: Array<{ name: string }> = [];

    import("@/lib/seoEngine/webmcpTools")
      .then(({ buildWebMcpTools }) => {
        if (cancelled) return;
        const tools = buildWebMcpTools();
        registeredTools = tools;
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
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      for (const tool of registeredTools) {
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
