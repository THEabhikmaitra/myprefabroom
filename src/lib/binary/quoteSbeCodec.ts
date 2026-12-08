/**
 * Simple Binary Encoding (SBE) fixed-header + fixed-stride repeating-group codec
 * for high-throughput VendorQuote matrix serialization & Edge/Worker numeric sweeps.
 */

import type { QuoteComparePayload } from "./protoWireCodec";

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const SBE_QUOTE_MAGIC = 0x5342; // "SB"
const SBE_QUOTE_TEMPLATE_ID = 101;
const SBE_QUOTE_SCHEMA_ID = 1;
const SBE_QUOTE_VERSION = 1;
// Fixed root header = 16 bytes; each FxEntry = 24 bytes; each Quote fixed block = 80 bytes
const SBE_HEADER_BYTES = 16;
const SBE_FX_BLOCK_BYTES = 16;
const SBE_QUOTE_BLOCK_BYTES = 80;

const FLAG_SPONSORED = 1 << 0;
const FLAG_PARTNER_FEATURED = 1 << 1;
const FLAG_IN_SERVICE_AREA = 1 << 2;
const FLAG_LOCAL_COUNTRY = 1 << 3;
const FLAG_KYC_VERIFIED = 1 << 4;
const FLAG_SUPPORTS_MILESTONES = 1 << 5;
const FLAG_SHIPS_INTL = 1 << 6;
const FLAG_KNOCK_DOWN = 1 << 7;
const FLAG_SELLS_REFURB = 1 << 8;

function writeFixedAscii8(view: Uint8Array, offset: number, str: string): void {
  const bytes = textEncoder.encode(str.slice(0, 8));
  view.fill(0, offset, offset + 8);
  view.set(bytes, offset);
}

function readFixedAscii8(view: Uint8Array, offset: number): string {
  let end = offset;
  while (end < offset + 8 && view[end] !== 0) end++;
  return textDecoder.decode(view.subarray(offset, end));
}

export function encodeQuotesSbe(payload: QuoteComparePayload): Uint8Array {
  const quotes = payload.quotes || [];
  const fxEntries = Object.entries(payload.ratesPerInr || {});

  const varStrings: Uint8Array[] = [];
  const pushStr = (s: string | null | undefined): Uint8Array => {
    const b = textEncoder.encode(String(s || ""));
    varStrings.push(b);
    return b;
  };

  let varDataTotal = 0;
  for (const q of quotes) {
    const items = [
      q.vendorId,
      q.companyName,
      q.logoUrl,
      q.city,
      q.countryCode,
      q.currency,
      q.phone,
      q.adHeadline,
      q.distanceUnit,
      q.fulfillmentType,
      q.incotermHint,
    ];
    for (const item of items) {
      varDataTotal += 2 + pushStr(item).length;
    }
    const features = Array.isArray(q.features) ? q.features : [];
    varDataTotal += 1; // feature count u8
    for (const f of features) {
      varDataTotal += 2 + pushStr(f).length;
    }
  }

  const fixedSize =
    SBE_HEADER_BYTES + fxEntries.length * SBE_FX_BLOCK_BYTES + quotes.length * SBE_QUOTE_BLOCK_BYTES;
  const out = new Uint8Array(fixedSize + varDataTotal);
  const dv = new DataView(out.buffer);

  // SBE Header (16 bytes)
  dv.setUint16(0, SBE_QUOTE_MAGIC, true);
  dv.setUint16(2, SBE_QUOTE_TEMPLATE_ID, true);
  dv.setUint16(4, SBE_QUOTE_SCHEMA_ID, true);
  dv.setUint16(6, SBE_QUOTE_VERSION, true);
  dv.setUint16(8, SBE_QUOTE_BLOCK_BYTES, true);
  dv.setUint16(10, fxEntries.length, true);
  dv.setUint16(12, quotes.length, true);
  dv.setUint16(14, 0, true);

  // FX Repeating Group (16 bytes each: 8B ASCII code + 8B float64 rate)
  let pos = SBE_HEADER_BYTES;
  for (const [code, rate] of fxEntries) {
    writeFixedAscii8(out, pos, code);
    dv.setFloat64(pos + 8, Number(rate || 0), true);
    pos += SBE_FX_BLOCK_BYTES;
  }

  // Quote Fixed-Stride Repeating Group (80 bytes each)
  for (const q of quotes) {
    dv.setFloat64(pos + 0, Number(q.subtotal || 0), true);
    dv.setFloat64(pos + 8, Number(q.tax || 0), true);
    dv.setFloat64(pos + 16, Number(q.transportCost || 0), true);
    dv.setFloat64(pos + 24, Number(q.craneOrAssemblyCost || 0), true);
    dv.setFloat64(pos + 32, Number(q.totalCost || 0), true);
    dv.setFloat64(pos + 40, Number(q.normalizedPriceInr || 0), true);
    dv.setFloat64(pos + 48, Number(q.sponsoredBidAmt || 0), true);
    dv.setFloat32(pos + 56, Number(q.taxRatePct || 0), true);
    dv.setFloat32(pos + 60, Number(q.distanceKm || 0), true);
    dv.setFloat32(pos + 64, Number(q.rating || 0), true);
    dv.setUint16(pos + 68, Number(q.leadDays || 0), true);
    dv.setUint16(pos + 70, Number(q.transitDays || 0), true);
    dv.setUint16(pos + 72, Number(q.totalEtaDays || 0), true);
    dv.setUint16(pos + 74, Number(q.warrantyYears || 0), true);
    dv.setUint16(pos + 76, Number(q.refurbStockCount || 0), true);

    let flags = 0;
    if (q.isSponsored) flags |= FLAG_SPONSORED;
    if (q.isPartnerFeatured) flags |= FLAG_PARTNER_FEATURED;
    if (q.inServiceArea) flags |= FLAG_IN_SERVICE_AREA;
    if (q.isLocalCountry) flags |= FLAG_LOCAL_COUNTRY;
    if (q.kycVerified) flags |= FLAG_KYC_VERIFIED;
    if (q.supportsMilestones) flags |= FLAG_SUPPORTS_MILESTONES;
    if (q.shipsInternationally) flags |= FLAG_SHIPS_INTL;
    if (q.knockDownSupported) flags |= FLAG_KNOCK_DOWN;
    if (q.sellsRefurbished) flags |= FLAG_SELLS_REFURB;
    dv.setUint16(pos + 78, flags, true);
    pos += SBE_QUOTE_BLOCK_BYTES;
  }

  // VarData Tail
  let strIdx = 0;
  for (const q of quotes) {
    for (let k = 0; k < 11; k++) {
      const b = varStrings[strIdx++];
      dv.setUint16(pos, b.length, true);
      pos += 2;
      out.set(b, pos);
      pos += b.length;
    }
    const features = Array.isArray(q.features) ? q.features : [];
    out[pos++] = Math.min(255, features.length);
    for (let k = 0; k < features.length; k++) {
      const b = varStrings[strIdx++];
      dv.setUint16(pos, b.length, true);
      pos += 2;
      out.set(b, pos);
      pos += b.length;
    }
  }

  return out.subarray(0, pos);
}

export function decodeQuotesSbe(bytes: Uint8Array): QuoteComparePayload {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < SBE_HEADER_BYTES || dv.getUint16(0, true) !== SBE_QUOTE_MAGIC) {
    throw new Error("Invalid SBE quote packet header");
  }
  const blockLen = dv.getUint16(8, true);
  const fxCount = dv.getUint16(10, true);
  const quoteCount = dv.getUint16(12, true);

  let pos = SBE_HEADER_BYTES;
  const ratesPerInr: Record<string, number> = {};
  for (let i = 0; i < fxCount; i++) {
    const code = readFixedAscii8(bytes, pos);
    const rate = dv.getFloat64(pos + 8, true);
    if (code) ratesPerInr[code] = rate;
    pos += SBE_FX_BLOCK_BYTES;
  }

  const fixedRows: Array<Record<string, any>> = [];
  for (let i = 0; i < quoteCount; i++) {
    const flags = dv.getUint16(pos + 78, true);
    fixedRows.push({
      subtotal: dv.getFloat64(pos + 0, true),
      tax: dv.getFloat64(pos + 8, true),
      transportCost: dv.getFloat64(pos + 16, true),
      craneOrAssemblyCost: dv.getFloat64(pos + 24, true),
      totalCost: dv.getFloat64(pos + 32, true),
      normalizedPriceInr: dv.getFloat64(pos + 40, true),
      sponsoredBidAmt: dv.getFloat64(pos + 48, true),
      taxRatePct: Math.round(dv.getFloat32(pos + 56, true) * 100) / 100,
      distanceKm: Math.round(dv.getFloat32(pos + 60, true) * 10) / 10,
      rating: Math.round(dv.getFloat32(pos + 64, true) * 100) / 100,
      leadDays: dv.getUint16(pos + 68, true),
      transitDays: dv.getUint16(pos + 70, true),
      totalEtaDays: dv.getUint16(pos + 72, true),
      warrantyYears: dv.getUint16(pos + 74, true),
      refurbStockCount: dv.getUint16(pos + 76, true),
      isSponsored: Boolean(flags & FLAG_SPONSORED),
      isPartnerFeatured: Boolean(flags & FLAG_PARTNER_FEATURED),
      inServiceArea: Boolean(flags & FLAG_IN_SERVICE_AREA),
      isLocalCountry: Boolean(flags & FLAG_LOCAL_COUNTRY),
      kycVerified: Boolean(flags & FLAG_KYC_VERIFIED),
      supportsMilestones: Boolean(flags & FLAG_SUPPORTS_MILESTONES),
      shipsInternationally: Boolean(flags & FLAG_SHIPS_INTL),
      knockDownSupported: Boolean(flags & FLAG_KNOCK_DOWN),
      sellsRefurbished: Boolean(flags & FLAG_SELLS_REFURB),
    });
    pos += blockLen;
  }

  const readStr = (): string => {
    const len = dv.getUint16(pos, true);
    pos += 2;
    const s = textDecoder.decode(bytes.subarray(pos, pos + len));
    pos += len;
    return s;
  };

  const quotes = fixedRows.map((row) => {
    const vendorId = readStr();
    const companyName = readStr();
    const logoUrl = readStr() || null;
    const city = readStr();
    const countryCode = readStr();
    const currency = readStr();
    const phone = readStr();
    const adHeadline = readStr() || null;
    const distanceUnit = readStr() || "km";
    const fulfillmentType = readStr() || "LOCAL";
    const incotermHint = readStr();
    const fCount = bytes[pos++];
    const features: string[] = [];
    for (let f = 0; f < fCount; f++) {
      features.push(readStr());
    }
    return {
      vendorId,
      companyName,
      logoUrl,
      city,
      countryCode,
      currency,
      phone,
      adHeadline,
      distanceUnit,
      fulfillmentType,
      incotermHint,
      features,
      ...row,
    };
  });

  return { quotes, ratesPerInr };
}
