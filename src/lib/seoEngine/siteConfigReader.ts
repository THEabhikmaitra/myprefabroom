import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";

const SITE_CFG_MEM_TTL_MS = 60_000;
let _cachedSiteConfig: { value: PublicSiteSeoConfig; expiresAt: number } | null = null;
let _siteConfigInFlight: Promise<PublicSiteSeoConfig> | null = null;

export function clearSiteConfigCache(): void {
  _cachedSiteConfig = null;
  _siteConfigInFlight = null;
}

export interface PublicSiteSeoConfig {
  siteUrl: string;
  headerHtml: string;
  bodyTopHtml: string;
  footerHtml: string;
  customGlobalSchemaJson: string;
  indexNowKey: string;
  googleExtendedPolicy: "allow" | "disallow";
  googleOtherPolicy: "allow" | "disallow";
  llmsSummaryNote: string;
}

const DEFAULT_CONFIG: PublicSiteSeoConfig = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com",
  headerHtml: "",
  bodyTopHtml: "",
  footerHtml: "",
  customGlobalSchemaJson: "",
  indexNowKey: process.env.INDEXNOW_KEY || "8c4f1d9b3a724e6c9a15d0b4f82e7a31",
  googleExtendedPolicy: "allow",
  googleOtherPolicy: "disallow",
  llmsSummaryNote:
    "Interactive 3D modular prefab room configurator, real turnkey pricing engine, crane & flat-pack logistics calculator, and E-E-A-T buyer guides.",
};

const PUBLIC_CONFIG_PATH = path.join(process.cwd(), "src", "content", "site-seo-config.json");

export async function getPublicSiteSeoConfig(): Promise<PublicSiteSeoConfig> {
  const now = Date.now();
  if (_cachedSiteConfig && _cachedSiteConfig.expiresAt > now) {
    return _cachedSiteConfig.value;
  }
  if (_siteConfigInFlight) {
    return _siteConfigInFlight;
  }

  _siteConfigInFlight = (async () => {
    // 1. Prefer live DB SiteSeoConfig if present
    try {
      const row = await prisma.siteSeoConfig.findUnique({ where: { id: "singleton" } });
      if (row) {
        const val: PublicSiteSeoConfig = {
          siteUrl: (row.siteUrl || DEFAULT_CONFIG.siteUrl).replace(/\/$/, ""),
          headerHtml: row.headerHtml || "",
          bodyTopHtml: row.bodyTopHtml || "",
          footerHtml: row.footerHtml || "",
          customGlobalSchemaJson: row.customGlobalSchemaJson || "",
          indexNowKey: row.indexNowKey || DEFAULT_CONFIG.indexNowKey,
          googleExtendedPolicy: row.googleExtendedPolicy === "disallow" ? "disallow" : "allow",
          googleOtherPolicy: row.googleOtherPolicy === "allow" ? "allow" : "disallow",
          llmsSummaryNote: row.llmsSummaryNote || DEFAULT_CONFIG.llmsSummaryNote,
        };
        _cachedSiteConfig = { value: val, expiresAt: Date.now() + SITE_CFG_MEM_TTL_MS };
        return val;
      }
    } catch {
      // Graceful skip if static build or DB read fails
    }

    // 2. Fallback to static synced JSON bundle (never stores private keys)
    try {
      if (fs.existsSync(PUBLIC_CONFIG_PATH)) {
        const parsed = JSON.parse(await fs.promises.readFile(PUBLIC_CONFIG_PATH, "utf8"));
        const val: PublicSiteSeoConfig = {
          ...DEFAULT_CONFIG,
          ...parsed,
          siteUrl: String(parsed.siteUrl || DEFAULT_CONFIG.siteUrl).replace(/\/$/, ""),
        };
        _cachedSiteConfig = { value: val, expiresAt: Date.now() + SITE_CFG_MEM_TTL_MS };
        return val;
      }
    } catch {
      // fallback default
    }

    const fallback: PublicSiteSeoConfig = {
      ...DEFAULT_CONFIG,
      siteUrl: DEFAULT_CONFIG.siteUrl.replace(/\/$/, ""),
    };
    _cachedSiteConfig = { value: fallback, expiresAt: Date.now() + SITE_CFG_MEM_TTL_MS };
    return fallback;
  })();

  try {
    return await _siteConfigInFlight;
  } finally {
    _siteConfigInFlight = null;
  }
}

export function writePublicSiteSeoBundle(cfg: PublicSiteSeoConfig): string {
  const dir = path.dirname(PUBLIC_CONFIG_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const safeBundle: PublicSiteSeoConfig = {
    siteUrl: cfg.siteUrl.replace(/\/$/, ""),
    headerHtml: cfg.headerHtml,
    bodyTopHtml: cfg.bodyTopHtml,
    footerHtml: cfg.footerHtml,
    customGlobalSchemaJson: cfg.customGlobalSchemaJson,
    indexNowKey: cfg.indexNowKey,
    googleExtendedPolicy: cfg.googleExtendedPolicy === "disallow" ? "disallow" : "allow",
    googleOtherPolicy: cfg.googleOtherPolicy === "allow" ? "allow" : "disallow",
    llmsSummaryNote: cfg.llmsSummaryNote,
  };
  fs.writeFileSync(PUBLIC_CONFIG_PATH, JSON.stringify(safeBundle, null, 2), "utf8");
  clearSiteConfigCache();
  return "src/content/site-seo-config.json";
}
