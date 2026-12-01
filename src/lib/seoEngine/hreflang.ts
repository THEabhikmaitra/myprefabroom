const COUNTRY_PRIMARY_LOCALE: Record<string, string> = {
  US: "en-US",
  IN: "en-IN",
  GB: "en-GB",
  AU: "en-AU",
  CA: "en-CA",
  AE: "en-AE",
  SG: "en-SG",
  NZ: "en-NZ",
  IE: "en-IE",
  ZA: "en-ZA",
  PH: "en-PH",
  MY: "en-MY",
  NG: "en-NG",
  KE: "en-KE",
  DE: "de-DE",
  AT: "de-AT",
  CH: "de-CH",
  FR: "fr-FR",
  BE: "fr-BE",
  ES: "es-ES",
  MX: "es-MX",
  IT: "it-IT",
  NL: "nl-NL",
  PT: "pt-PT",
  BR: "pt-BR",
  JP: "ja-JP",
  KR: "ko-KR",
  SA: "ar-SA",
  QA: "ar-QA",
  KW: "ar-KW",
  OM: "ar-OM",
  BH: "ar-BH",
};

const CORE_HREFLANG_LOCALES = [
  "en",
  "en-US",
  "en-IN",
  "en-GB",
  "en-AU",
  "en-CA",
  "en-AE",
  "en-SG",
  "en-NZ",
];

export function cleanCountryIso(raw?: string | null): string {
  const cc = String(raw || "").trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(cc) && cc !== "XX" && cc !== "T1") return cc;
  return "";
}

export function resolveHreflangCodeForLocation(
  countryCode?: string | null,
  acceptLanguage?: string | null
): string {
  const cc = cleanCountryIso(countryCode);
  if (cc) {
    if (COUNTRY_PRIMARY_LOCALE[cc]) return COUNTRY_PRIMARY_LOCALE[cc];
    return `en-${cc}`;
  }
  const langToken = String(acceptLanguage || "")
    .split(",")[0]
    ?.trim()
    ?.split(";")[0]
    ?.trim();
  if (langToken && /^[a-z]{2}(-[A-Z]{2})?$/i.test(langToken)) {
    const [lang, reg] = langToken.split("-");
    return reg ? `${lang.toLowerCase()}-${reg.toUpperCase()}` : lang.toLowerCase();
  }
  return "en-US";
}

export function buildHreflangLanguages(
  canonicalPath: string,
  opts?: {
    detectedCountry?: string | null;
    acceptLanguage?: string | null;
    siteUrl?: string;
  }
): Record<string, string> {
  const siteUrl = (opts?.siteUrl || process.env.NEXT_PUBLIC_SITE_URL || "https://myprefabroom.com").replace(/\/$/, "");
  const normalizedPath = canonicalPath.startsWith("/") ? canonicalPath : `/${canonicalPath}`;
  const cleanUrl = normalizedPath === "/" ? siteUrl : `${siteUrl}${normalizedPath}`;

  const languages: Record<string, string> = {};

  // Prioritize dynamic user location hreflang first
  const dynamicLoc = resolveHreflangCodeForLocation(opts?.detectedCountry, opts?.acceptLanguage);
  if (dynamicLoc) {
    languages[dynamicLoc] = cleanUrl;
  }

  languages["x-default"] = cleanUrl;
  for (const loc of CORE_HREFLANG_LOCALES) {
    if (!languages[loc]) {
      languages[loc] = cleanUrl;
    }
  }

  return languages;
}

export function extractGeoFromHeaders(h: { get(name: string): string | null }): {
  detectedCountry: string;
  acceptLanguage: string;
} {
  const detectedCountry = cleanCountryIso(
    h.get("cf-ipcountry") || h.get("x-vercel-ip-country") || h.get("x-user-country")
  );
  const acceptLanguage = h.get("accept-language") || "";
  return { detectedCountry, acceptLanguage };
}
