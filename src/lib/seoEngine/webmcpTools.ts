import type { WebMcpToolDefinition } from "@/types/webmcp";

export interface WebMcpToolSpec {
  name: string;
  title: string;
  description: string;
  annotations?: { readOnlyHint?: boolean };
  inputSchema: {
    type: "object";
    properties: Record<string, Record<string, unknown>>;
    required: string[];
    additionalProperties: false;
  };
}

export const WEBMCP_TOOL_SPECS: WebMcpToolSpec[] = [
  {
    name: "query_prefab_guides",
    title: "Search Prefab Buyer Guides",
    description:
      "Search MyPrefabRoom buyer guides covering prefab pricing, crane logistics, PUF insulation, terrace rooms, and zoning permits.",
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Topic, keyword, or city (e.g., terrace crane, ADU permit, PUF 75mm)",
        },
        geo: {
          type: "string",
          enum: ["ALL", "US", "UK", "IN", "AU"],
          description: "Optional regional buyer guide filter",
        },
        navigate: {
          type: "boolean",
          description: "Set true to navigate the active tab to /guides with the search applied",
        },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "lookup_prefab_locations",
    title: "Lookup Supported Prefab Cities & Hubs",
    description:
      "Search supported global prefab cities, states, and countries or retrieve hierarchical regional delivery hubs.",
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "City, state, or region name to autocomplete (min 2 characters)",
        },
        countryCode: {
          type: "string",
          description: "Optional ISO country code (e.g., IN, US, GB, AU) to list supported states",
        },
      },
      required: [],
      additionalProperties: false,
    },
  },
  {
    name: "get_prefab_catalog_specs",
    title: "Get Prefab Modules & Presets Catalog",
    description:
      "Retrieve active modular room structures, thermal/solar components, and room presets with base pricing.",
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: "object",
      properties: {
        category: {
          type: "string",
          description: "Optional element category filter (or ALL for presets + elements summary)",
        },
      },
      required: [],
      additionalProperties: false,
    },
  },
  {
    name: "convert_prefab_currency",
    title: "Convert Prefab Cost Across Currencies",
    description:
      "Convert a prefab budget or factory quote amount between supported global currencies using live FX rates.",
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: "object",
      properties: {
        amount: {
          type: "number",
          minimum: 0,
          description: "Monetary amount to convert",
        },
        fromCurrency: {
          type: "string",
          description: "3-letter source currency code (e.g., INR, USD, GBP, AUD)",
        },
        toCurrency: {
          type: "string",
          description: "3-letter target currency code (e.g., USD, INR, EUR, GBP)",
        },
      },
      required: ["amount", "fromCurrency", "toCurrency"],
      additionalProperties: false,
    },
  },
];

function wrapTextResult(payload: unknown): { content: Array<{ type: "text"; text: string }> } {
  return {
    content: [{ type: "text", text: JSON.stringify(payload) }],
  };
}

/** Builds imperative browser WebMCP tool handlers bound to live origin routes and APIs. */
export function buildWebMcpTools(): WebMcpToolDefinition[] {
  return [
    {
      ...WEBMCP_TOOL_SPECS[0],
      execute: async (args, ctx) => {
        const q = String(args.query || "").trim();
        const geo = String(args.geo || "ALL").toUpperCase();
        const target = new URL("/guides", window.location.origin);
        if (q) target.searchParams.set("q", q);
        if (geo && geo !== "ALL") target.searchParams.set("geo", geo);

        const res = await fetch("/llms.txt", { signal: ctx?.signal });
        const txt = res.ok ? await res.text() : "";
        const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
        const matches = txt
          .split("\n")
          .filter((line) => line.startsWith("- [") && line.includes("/guides/"))
          .filter((line) => {
            const lower = line.toLowerCase();
            const geoMatch = geo === "ALL" || lower.includes(`(${geo.toLowerCase()}`);
            return geoMatch && terms.every((t) => lower.includes(t));
          })
          .slice(0, 10);

        if (args.navigate === true) {
          window.location.assign(target.toString());
        }

        return wrapTextResult({
          searchUrl: target.toString(),
          geo,
          matchCount: matches.length,
          matches,
        });
      },
    },
    {
      ...WEBMCP_TOOL_SPECS[1],
      execute: async (args, ctx) => {
        const q = String(args.query || "").trim();
        const cc = String(args.countryCode || "").trim().toUpperCase();

        if (q.length >= 2) {
          const url = `/api/locations/autocomplete?q=${encodeURIComponent(q)}`;
          const res = await fetch(url, { signal: ctx?.signal });
          if (!res.ok) throw new Error(`Location lookup failed (${res.status})`);
          return wrapTextResult(await res.json());
        }

        const url = cc
          ? `/api/locations/hierarchy?country=${encodeURIComponent(cc)}`
          : "/api/locations/hierarchy";
        const res = await fetch(url, { signal: ctx?.signal });
        if (!res.ok) throw new Error(`Hierarchy lookup failed (${res.status})`);
        return wrapTextResult(await res.json());
      },
    },
    {
      ...WEBMCP_TOOL_SPECS[2],
      execute: async (args, ctx) => {
        const category = String(args.category || "ALL").trim().toUpperCase();
        const res = await fetch("/api/catalog", { signal: ctx?.signal });
        if (!res.ok) throw new Error(`Catalog lookup failed (${res.status})`);
        const data = await res.json();
        const elements: any[] = Array.isArray(data?.elements) ? data.elements : [];
        const filtered =
          category === "ALL"
            ? elements
            : elements.filter((el) => String(el.category || "").toUpperCase() === category);

        return wrapTextResult({
          category,
          presets: (data?.presets || []).map((p: any) => ({
            code: p.code,
            title: p.title,
            targetBudgetInr: p.targetBudget,
            environment: p.environment,
          })),
          elements: filtered.slice(0, 25).map((el: any) => ({
            code: el.code,
            name: el.friendlyName || el.name,
            category: el.category,
            baseCostInr: el.baseCost,
            mountZone: el.mountZone,
          })),
        });
      },
    },
    {
      ...WEBMCP_TOOL_SPECS[3],
      execute: async (args, ctx) => {
        const amount = Number(args.amount || 0);
        const from = String(args.fromCurrency || "INR").trim().toUpperCase();
        const to = String(args.toCurrency || "USD").trim().toUpperCase();
        const res = await fetch("/api/geo/fx?compact=1", { signal: ctx?.signal });
        if (!res.ok) throw new Error(`FX lookup failed (${res.status})`);
        const fx = await res.json();
        const rates = (fx?.ratesPerInr || {}) as Record<string, number>;
        const fromRate = from === "INR" ? 1 : rates[from];
        const toRate = to === "INR" ? 1 : rates[to];
        if (!fromRate || !toRate) {
          throw new Error(`Unsupported currency pair: ${from} -> ${to}`);
        }
        const amountInr = amount / fromRate;
        const converted = Math.round(amountInr * toRate * 100) / 100;
        return wrapTextResult({
          amount,
          fromCurrency: from,
          toCurrency: to,
          convertedAmount: converted,
          source: fx?.source,
          updatedAt: fx?.updatedAt,
        });
      },
    },
  ];
}
