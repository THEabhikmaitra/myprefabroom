import "react";

declare module "react" {
  interface HTMLAttributes<T> {
    toolname?: string;
    tooldescription?: string;
    toolparamdescription?: string;
    toolautosubmit?: boolean | "";
  }
}

export interface WebMcpToolDefinition {
  name: string;
  title?: string;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  annotations?: {
    readOnlyHint?: boolean;
  };
  execute: (
    args: Record<string, unknown>,
    context?: { signal?: AbortSignal }
  ) => Promise<{ content: Array<{ type: "text"; text: string }> }>;
}

export interface WebMcpModelContext {
  registerTool(tool: WebMcpToolDefinition): Promise<void> | void;
  unregisterTool?(name: string): void;
}

declare global {
  interface Document {
    modelContext?: WebMcpModelContext;
  }

  interface Navigator {
    modelContext?: WebMcpModelContext;
  }
}
