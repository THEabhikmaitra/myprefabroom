/**
 * Canonical 301 consolidation map for exact synonym & plural doorway guide slugs.
 * Shared between `next.config.mjs` (301 redirects) and `guideConsolidation.ts`.
 * @type {Record<string, string>}
 */
export const CONSOLIDATED_GUIDE_REDIRECTS = {
  "1000-sf-prefab-homes": "1000-sq-ft-prefab-home",
  "prefab-1000-square-foot-homes": "1000-sq-ft-prefab-home",
  "prefab-homes-1000-square-feet": "1000-sq-ft-prefab-home",
  "2-bed-2-bath-prefab-homes": "2-bedroom-2-bath-prefab-homes",
  "2-storey-prefab-homes": "2-story-prefab-homes",
  "3-bed-2-bath-prefab-homes": "3-bedroom-2-bath-prefab-homes",
  "3-bedroom-2-bathroom-prefab-homes": "3-bedroom-2-bath-prefab-homes",
  "3-bed-prefab-homes": "3-bedroom-prefab-homes",
  "600-sq-ft-prefab-home": "600-square-foot-prefab-home",
  "prefab-homes-600-square-feet": "600-square-foot-prefab-home",
  "loan-for-prefab-home": "prefab-home-loans",
  "manufactured-vs-prefab-homes": "prefab-vs-manufactured-homes",
  "prefab-additions-to-existing-home": "prefab-addition-to-existing-home",
  "prefab-home-additions": "prefab-home-addition",
  "prefab-home-extensions": "prefab-home-extension",
};
