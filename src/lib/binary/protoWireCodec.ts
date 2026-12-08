/**
 * Zero-dependency Protobuf v3 wire-format encoder/decoder matching contracts.proto
 * for typed cross-service binary RPC (GuideSyncEnvelope, QuoteCompareBatch).
 */

import { decodeCbor, encodeCbor } from "./cborCodec";

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

const WIRE_VARINT = 0;
const WIRE_FIXED64 = 1;
const WIRE_LEN = 2;

class ProtoWriter {
  private buf: Uint8Array;
  private view: DataView;
  private pos = 0;

  constructor(initial = 512) {
    this.buf = new Uint8Array(initial);
    this.view = new DataView(this.buf.buffer);
  }

  private ensure(extra: number): void {
    if (this.pos + extra <= this.buf.length) return;
    let nextLen = this.buf.length * 2;
    while (nextLen < this.pos + extra) nextLen *= 2;
    const next = new Uint8Array(nextLen);
    next.set(this.buf.subarray(0, this.pos));
    this.buf = next;
    this.view = new DataView(this.buf.buffer);
  }

  writeVarint(value: number): void {
    let v = value >>> 0;
    if (value < 0) {
      // Standard unsigned 32-bit representation for int32 fields
      v = value >>> 0;
    }
    this.ensure(5);
    while (v >= 0x80) {
      this.buf[this.pos++] = (v & 0x7f) | 0x80;
      v >>>= 7;
    }
    this.buf[this.pos++] = v & 0x7f;
  }

  writeTag(fieldNum: number, wireType: number): void {
    this.writeVarint((fieldNum << 3) | (wireType & 0x07));
  }

  writeBool(fieldNum: number, val: boolean | undefined): void {
    if (!val) return;
    this.writeTag(fieldNum, WIRE_VARINT);
    this.writeVarint(1);
  }

  writeInt32(fieldNum: number, val: number | undefined): void {
    if (!val) return;
    this.writeTag(fieldNum, WIRE_VARINT);
    this.writeVarint(Math.trunc(val));
  }

  writeDouble(fieldNum: number, val: number | undefined): void {
    if (val === undefined || val === null || val === 0) return;
    this.writeTag(fieldNum, WIRE_FIXED64);
    this.ensure(8);
    this.view.setFloat64(this.pos, val, true);
    this.pos += 8;
  }

  writeString(fieldNum: number, val: string | null | undefined): void {
    if (!val) return;
    const bytes = textEncoder.encode(val);
    this.writeTag(fieldNum, WIRE_LEN);
    this.writeVarint(bytes.length);
    this.ensure(bytes.length);
    this.buf.set(bytes, this.pos);
    this.pos += bytes.length;
  }

  writeBytes(fieldNum: number, val: Uint8Array | null | undefined): void {
    if (!val || val.length === 0) return;
    this.writeTag(fieldNum, WIRE_LEN);
    this.writeVarint(val.length);
    this.ensure(val.length);
    this.buf.set(val, this.pos);
    this.pos += val.length;
  }

  finish(): Uint8Array {
    return this.buf.slice(0, this.pos);
  }
}

class ProtoReader {
  readonly view: DataView;
  pos = 0;

  constructor(readonly bytes: Uint8Array) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  hasMore(): boolean {
    return this.pos < this.bytes.length;
  }

  readVarint(): number {
    let shift = 0;
    let res = 0;
    while (this.pos < this.bytes.length) {
      const b = this.bytes[this.pos++];
      res |= (b & 0x7f) << shift;
      if ((b & 0x80) === 0) return res >>> 0;
      shift += 7;
    }
    throw new Error("Protobuf unexpected EOF varint");
  }

  readInt32(): number {
    return this.readVarint() | 0;
  }

  readDouble(): number {
    if (this.pos + 8 > this.bytes.length) throw new Error("Protobuf unexpected EOF double");
    const v = this.view.getFloat64(this.pos, true);
    this.pos += 8;
    return v;
  }

  readBytes(): Uint8Array {
    const len = this.readVarint();
    if (this.pos + len > this.bytes.length) throw new Error("Protobuf unexpected EOF bytes");
    const sub = this.bytes.subarray(this.pos, this.pos + len);
    this.pos += len;
    return sub;
  }

  readString(): string {
    return textDecoder.decode(this.readBytes());
  }

  skipField(wireType: number): void {
    if (wireType === WIRE_VARINT) {
      this.readVarint();
    } else if (wireType === WIRE_FIXED64) {
      this.pos += 8;
    } else if (wireType === WIRE_LEN) {
      const len = this.readVarint();
      this.pos += len;
    } else if (wireType === 5) {
      this.pos += 4;
    } else {
      throw new Error(`Unsupported protobuf wireType ${wireType}`);
    }
  }
}

export interface QuoteComparePayload {
  quotes: Array<Record<string, any>>;
  ratesPerInr: Record<string, number>;
}

function encodeQuoteItem(q: Record<string, any>): Uint8Array {
  const w = new ProtoWriter(512);
  w.writeString(1, q.vendorId);
  w.writeString(2, q.companyName);
  w.writeString(3, q.logoUrl);
  w.writeString(4, q.city);
  w.writeString(5, q.countryCode);
  w.writeString(6, q.currency);
  w.writeString(7, q.phone);
  w.writeDouble(8, Number(q.rating || 0));
  w.writeInt32(9, Number(q.leadDays || 0));
  w.writeInt32(10, Number(q.transitDays || 0));
  w.writeInt32(11, Number(q.totalEtaDays || 0));
  w.writeInt32(12, Number(q.warrantyYears || 0));
  w.writeBool(13, Boolean(q.isSponsored));
  w.writeBool(14, Boolean(q.isPartnerFeatured));
  w.writeDouble(15, Number(q.sponsoredBidAmt || 0));
  w.writeString(16, q.adHeadline);
  w.writeDouble(17, Number(q.subtotal || 0));
  w.writeDouble(18, Number(q.tax || 0));
  w.writeDouble(19, Number(q.taxRatePct || 0));
  w.writeDouble(20, Number(q.transportCost || 0));
  w.writeDouble(21, Number(q.craneOrAssemblyCost || 0));
  w.writeDouble(22, Number(q.totalCost || 0));
  w.writeDouble(23, Number(q.normalizedPriceInr || 0));
  w.writeDouble(24, Number(q.distanceKm || 0));
  w.writeString(25, q.distanceUnit);
  w.writeBool(26, Boolean(q.inServiceArea));
  w.writeBool(27, Boolean(q.isLocalCountry));
  w.writeString(28, q.fulfillmentType);
  w.writeString(29, q.incotermHint);
  w.writeBool(30, Boolean(q.kycVerified));
  w.writeBool(31, Boolean(q.supportsMilestones));
  w.writeBool(32, Boolean(q.shipsInternationally));
  w.writeBool(33, Boolean(q.knockDownSupported));
  w.writeBool(34, Boolean(q.sellsRefurbished));
  w.writeInt32(35, Number(q.refurbStockCount || 0));
  if (Array.isArray(q.features)) {
    for (const f of q.features) {
      w.writeString(36, String(f));
    }
  }
  return w.finish();
}

function decodeQuoteItem(bytes: Uint8Array): Record<string, any> {
  const r = new ProtoReader(bytes);
  const out: Record<string, any> = {
    vendorId: "",
    companyName: "",
    logoUrl: null,
    city: "",
    countryCode: "",
    currency: "",
    phone: "",
    rating: 0,
    leadDays: 0,
    transitDays: 0,
    totalEtaDays: 0,
    warrantyYears: 0,
    isSponsored: false,
    isPartnerFeatured: false,
    sponsoredBidAmt: 0,
    adHeadline: null,
    subtotal: 0,
    tax: 0,
    taxRatePct: 0,
    transportCost: 0,
    craneOrAssemblyCost: 0,
    totalCost: 0,
    normalizedPriceInr: 0,
    distanceKm: 0,
    distanceUnit: "km",
    inServiceArea: false,
    isLocalCountry: false,
    fulfillmentType: "LOCAL",
    incotermHint: "",
    kycVerified: false,
    supportsMilestones: false,
    shipsInternationally: false,
    knockDownSupported: false,
    sellsRefurbished: false,
    refurbStockCount: 0,
    features: [] as string[],
  };
  while (r.hasMore()) {
    const tag = r.readVarint();
    const field = tag >>> 3;
    const wire = tag & 0x07;
    switch (field) {
      case 1: out.vendorId = r.readString(); break;
      case 2: out.companyName = r.readString(); break;
      case 3: out.logoUrl = r.readString() || null; break;
      case 4: out.city = r.readString(); break;
      case 5: out.countryCode = r.readString(); break;
      case 6: out.currency = r.readString(); break;
      case 7: out.phone = r.readString(); break;
      case 8: out.rating = r.readDouble(); break;
      case 9: out.leadDays = r.readInt32(); break;
      case 10: out.transitDays = r.readInt32(); break;
      case 11: out.totalEtaDays = r.readInt32(); break;
      case 12: out.warrantyYears = r.readInt32(); break;
      case 13: out.isSponsored = Boolean(r.readVarint()); break;
      case 14: out.isPartnerFeatured = Boolean(r.readVarint()); break;
      case 15: out.sponsoredBidAmt = r.readDouble(); break;
      case 16: out.adHeadline = r.readString() || null; break;
      case 17: out.subtotal = r.readDouble(); break;
      case 18: out.tax = r.readDouble(); break;
      case 19: out.taxRatePct = r.readDouble(); break;
      case 20: out.transportCost = r.readDouble(); break;
      case 21: out.craneOrAssemblyCost = r.readDouble(); break;
      case 22: out.totalCost = r.readDouble(); break;
      case 23: out.normalizedPriceInr = r.readDouble(); break;
      case 24: out.distanceKm = r.readDouble(); break;
      case 25: out.distanceUnit = r.readString(); break;
      case 26: out.inServiceArea = Boolean(r.readVarint()); break;
      case 27: out.isLocalCountry = Boolean(r.readVarint()); break;
      case 28: out.fulfillmentType = r.readString(); break;
      case 29: out.incotermHint = r.readString(); break;
      case 30: out.kycVerified = Boolean(r.readVarint()); break;
      case 31: out.supportsMilestones = Boolean(r.readVarint()); break;
      case 32: out.shipsInternationally = Boolean(r.readVarint()); break;
      case 33: out.knockDownSupported = Boolean(r.readVarint()); break;
      case 34: out.sellsRefurbished = Boolean(r.readVarint()); break;
      case 35: out.refurbStockCount = r.readInt32(); break;
      case 36: out.features.push(r.readString()); break;
      default: r.skipField(wire); break;
    }
  }
  return out;
}

export function encodeQuoteCompareProto(payload: QuoteComparePayload): Uint8Array {
  const w = new ProtoWriter(1024);
  for (const q of payload.quotes || []) {
    w.writeBytes(1, encodeQuoteItem(q));
  }
  for (const [currency, rate] of Object.entries(payload.ratesPerInr || {})) {
    const fw = new ProtoWriter(32);
    fw.writeString(1, currency);
    fw.writeDouble(2, Number(rate || 0));
    w.writeBytes(2, fw.finish());
  }
  return w.finish();
}

export function decodeQuoteCompareProto(bytes: Uint8Array): QuoteComparePayload {
  const r = new ProtoReader(bytes);
  const quotes: Array<Record<string, any>> = [];
  const ratesPerInr: Record<string, number> = {};

  while (r.hasMore()) {
    const tag = r.readVarint();
    const field = tag >>> 3;
    const wire = tag & 0x07;
    if (field === 1) {
      quotes.push(decodeQuoteItem(r.readBytes()));
    } else if (field === 2) {
      const fr = new ProtoReader(r.readBytes());
      let cur = "";
      let val = 0;
      while (fr.hasMore()) {
        const ft = fr.readVarint();
        const ff = ft >>> 3;
        const fw = ft & 0x07;
        if (ff === 1) cur = fr.readString();
        else if (ff === 2) val = fr.readDouble();
        else fr.skipField(fw);
      }
      if (cur) ratesPerInr[cur] = val;
    } else {
      r.skipField(wire);
    }
  }

  return { quotes, ratesPerInr };
}

export function encodeGuideSyncProto(bundle: Record<string, any>): Uint8Array {
  const w = new ProtoWriter(4096);
  w.writeString(1, String(bundle.slug || ""));
  w.writeString(2, String(bundle.status || ""));
  w.writeString(3, String(bundle.targetGeo || "GLOBAL"));
  w.writeInt32(4, Number(bundle.wordCount || 0));
  w.writeString(5, String(bundle.reviewerName || ""));
  w.writeBytes(6, encodeCbor(bundle));
  return w.finish();
}

export function decodeGuideSyncProto(bytes: Uint8Array): Record<string, any> {
  const r = new ProtoReader(bytes);
  let bundleCbor: Uint8Array | null = null;
  let slug = "";
  let status = "";
  let targetGeo = "GLOBAL";
  let wordCount = 0;
  let reviewerName = "";

  while (r.hasMore()) {
    const tag = r.readVarint();
    const field = tag >>> 3;
    const wire = tag & 0x07;
    if (field === 1) slug = r.readString();
    else if (field === 2) status = r.readString();
    else if (field === 3) targetGeo = r.readString();
    else if (field === 4) wordCount = r.readInt32();
    else if (field === 5) reviewerName = r.readString();
    else if (field === 6) bundleCbor = new Uint8Array(r.readBytes());
    else r.skipField(wire);
  }

  if (bundleCbor) {
    const decoded = decodeCbor<Record<string, any>>(bundleCbor);
    if (slug && !decoded.slug) decoded.slug = slug;
    if (status && !decoded.status) decoded.status = status;
    return decoded;
  }
  return { slug, status, targetGeo, wordCount, reviewerName };
}
