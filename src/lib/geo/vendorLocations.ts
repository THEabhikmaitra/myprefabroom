import { toGeoSlug } from "@/lib/geo/worldGeo";

export interface RawVendorLocationFields {
  countryCode?: unknown;
  stateCode?: unknown;
  streetAddress?: unknown;
  postalCode?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  serviceRadiusKm?: unknown;
  tagline?: unknown;
  websiteUrl?: unknown;
}

export function sanitizeVendorLocationFields(raw: RawVendorLocationFields) {
  const countryCode = raw.countryCode ? String(raw.countryCode).trim().toUpperCase().slice(0, 4) : null;
  const stateCode = raw.stateCode ? String(raw.stateCode).trim().slice(0, 24) : null;
  const streetAddress = raw.streetAddress ? String(raw.streetAddress).trim().slice(0, 200) : null;
  const postalCode = raw.postalCode ? String(raw.postalCode).trim().slice(0, 24) : null;
  const tagline = raw.tagline ? String(raw.tagline).trim().slice(0, 180) : null;
  let websiteUrl: string | null = null;
  if (raw.websiteUrl) {
    const cleanUrl = String(raw.websiteUrl).trim().slice(0, 240);
    if (/^https?:\/\//i.test(cleanUrl)) websiteUrl = cleanUrl;
    else if (cleanUrl.length > 3) websiteUrl = `https://${cleanUrl}`;
  }
  const latNum = raw.latitude !== undefined && raw.latitude !== null && raw.latitude !== "" ? Number(raw.latitude) : NaN;
  const lngNum = raw.longitude !== undefined && raw.longitude !== null && raw.longitude !== "" ? Number(raw.longitude) : NaN;
  const radiusNum = Number(raw.serviceRadiusKm);

  return {
    countryCode,
    stateCode,
    streetAddress,
    postalCode,
    latitude: Number.isFinite(latNum) && latNum >= -90 && latNum <= 90 ? latNum : null,
    longitude: Number.isFinite(lngNum) && lngNum >= -180 && lngNum <= 180 ? lngNum : null,
    serviceRadiusKm: Number.isFinite(radiusNum) ? Math.min(2000, Math.max(10, Math.round(radiusNum))) : undefined,
    tagline,
    websiteUrl,
  };
}

export function normalizeServiceAreaInput(raw: {
  countryCode?: unknown;
  stateCode?: unknown;
  cityName?: unknown;
  citySlug?: unknown;
  neighborhood?: unknown;
  locality?: unknown;
}) {
  const countryCode = String(raw.countryCode || "").trim().toUpperCase().slice(0, 4);
  const stateCode = String(raw.stateCode || "").trim().slice(0, 24);
  const cityName = String(raw.cityName || "").trim().slice(0, 120);
  const citySlug = toGeoSlug(String(raw.citySlug || cityName));
  if (!countryCode || !stateCode || !cityName) return null;
  return {
    countryCode,
    stateCode,
    citySlug,
    cityName,
    neighborhood: raw.neighborhood ? String(raw.neighborhood).trim().slice(0, 120) : null,
    locality: raw.locality ? String(raw.locality).trim().slice(0, 120) : null,
  };
}
