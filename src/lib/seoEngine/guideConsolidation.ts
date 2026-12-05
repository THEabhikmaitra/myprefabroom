import { CONSOLIDATED_GUIDE_REDIRECTS } from "./guideRedirectsData.mjs";

export { CONSOLIDATED_GUIDE_REDIRECTS };

/** Returns the canonical target slug if `slug` was consolidated into another guide via 301. */
export function resolveConsolidatedGuideTarget(slug: string): string | null {
  const normalized = String(slug || "").trim().toLowerCase();
  return CONSOLIDATED_GUIDE_REDIRECTS[normalized] || null;
}

/** True when `slug` is a retired synonym doorway slug that redirects to a canonical guide. */
export function isConsolidatedGuideSlug(slug: string): boolean {
  return resolveConsolidatedGuideTarget(slug) !== null;
}

/**
 * Normalizes a topic slug into a stopword-free semantic key to detect near-duplicate
 * synonym/abbreviation doorway clusters before queueing or publishing new guides.
 */
export function normalizeGuideTopicKey(slugOrKeyword: string): string {
  return String(slugOrKeyword || "")
    .trim()
    .toLowerCase()
    .replace(/under-(\d+)-k\b/g, "under-$1k")
    .replace(/[^a-z0-9]+/g, "-")
    .split("-")
    .map((tok) => {
      if (tok === "sf" || tok === "sqft" || tok === "foot" || tok === "feet") return "sqft";
      if (tok === "bed" || tok === "beds" || tok === "bedroom" || tok === "bedrooms") return "bed";
      if (tok === "bath" || tok === "baths" || tok === "bathroom" || tok === "bathrooms") return "bath";
      if (tok === "sq" || tok === "square" || tok === "for" || tok === "to" || tok === "and" || tok === "in" || tok === "of" || tok === "the" || tok === "with") return "";
      if (tok === "storey" || tok === "story") return "story";
      if (tok === "houses" || tok === "house" || tok === "homes" || tok === "home") return "home";
      return tok.replace(/s$/, "");
    })
    .filter(Boolean)
    .sort()
    .join("-");
}
