/**
 * Zero-dependency RFC 8949 CBOR encoder/decoder for browser, Edge, and Node.
 * Handles schemas with nested arrays, optional keys, UTF-8 strings, binary blobs,
 * integers, and IEEE-754 float64 cleanly without eval or runtime reflection bundles.
 */

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

class ByteBuilder {
  private buf: Uint8Array;
  private view: DataView;
  private pos = 0;

  constructor(initialCapacity = 512) {
    this.buf = new Uint8Array(initialCapacity);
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

  writeU8(v: number): void {
    this.ensure(1);
    this.buf[this.pos++] = v & 0xff;
  }

  writeU16(v: number): void {
    this.ensure(2);
    this.view.setUint16(this.pos, v, false);
    this.pos += 2;
  }

  writeU32(v: number): void {
    this.ensure(4);
    this.view.setUint32(this.pos, v >>> 0, false);
    this.pos += 4;
  }

  writeF64(v: number): void {
    this.ensure(8);
    this.view.setFloat64(this.pos, v, false);
    this.pos += 8;
  }

  writeBytes(bytes: Uint8Array): void {
    this.ensure(bytes.length);
    this.buf.set(bytes, this.pos);
    this.pos += bytes.length;
  }

  finish(): Uint8Array {
    return this.buf.slice(0, this.pos);
  }
}

function writeTypeAndArg(out: ByteBuilder, major: number, arg: number): void {
  const prefix = (major & 0x07) << 5;
  if (arg < 24) {
    out.writeU8(prefix | arg);
  } else if (arg <= 0xff) {
    out.writeU8(prefix | 24);
    out.writeU8(arg);
  } else if (arg <= 0xffff) {
    out.writeU8(prefix | 25);
    out.writeU16(arg);
  } else if (arg <= 0xffffffff) {
    out.writeU8(prefix | 26);
    out.writeU32(arg);
  } else {
    const hi = Math.floor(arg / 0x100000000);
    const lo = arg >>> 0;
    out.writeU8(prefix | 27);
    out.writeU32(hi);
    out.writeU32(lo);
  }
}

function encodeValue(out: ByteBuilder, val: unknown): void {
  if (val === null || val === undefined) {
    out.writeU8(0xf6);
    return;
  }
  if (typeof val === "boolean") {
    out.writeU8(val ? 0xf5 : 0xf4);
    return;
  }
  if (typeof val === "number") {
    if (Number.isInteger(val) && Math.abs(val) <= 0x1fffffffffffff) {
      if (val >= 0) {
        writeTypeAndArg(out, 0, val);
      } else {
        writeTypeAndArg(out, 1, -1 - val);
      }
    } else {
      out.writeU8(0xfb);
      out.writeF64(val);
    }
    return;
  }
  if (typeof val === "string") {
    const bytes = textEncoder.encode(val);
    writeTypeAndArg(out, 3, bytes.length);
    out.writeBytes(bytes);
    return;
  }
  if (val instanceof Uint8Array) {
    writeTypeAndArg(out, 2, val.length);
    out.writeBytes(val);
    return;
  }
  if (Array.isArray(val)) {
    writeTypeAndArg(out, 4, val.length);
    for (let i = 0; i < val.length; i++) {
      encodeValue(out, val[i]);
    }
    return;
  }
  if (val instanceof Date) {
    const bytes = textEncoder.encode(val.toISOString());
    writeTypeAndArg(out, 3, bytes.length);
    out.writeBytes(bytes);
    return;
  }
  if (typeof val === "object") {
    const entries = Object.entries(val as Record<string, unknown>).filter(([, v]) => v !== undefined);
    writeTypeAndArg(out, 5, entries.length);
    for (let i = 0; i < entries.length; i++) {
      const kBytes = textEncoder.encode(entries[i][0]);
      writeTypeAndArg(out, 3, kBytes.length);
      out.writeBytes(kBytes);
      encodeValue(out, entries[i][1]);
    }
    return;
  }
  out.writeU8(0xf6);
}

export function encodeCbor(value: unknown): Uint8Array {
  const out = new ByteBuilder(512);
  encodeValue(out, value);
  return out.finish();
}

class ByteCursor {
  readonly view: DataView;
  pos = 0;

  constructor(readonly bytes: Uint8Array) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  readU8(): number {
    if (this.pos >= this.bytes.length) throw new Error("CBOR unexpected EOF");
    return this.bytes[this.pos++];
  }

  readU16(): number {
    if (this.pos + 2 > this.bytes.length) throw new Error("CBOR unexpected EOF");
    const v = this.view.getUint16(this.pos, false);
    this.pos += 2;
    return v;
  }

  readU32(): number {
    if (this.pos + 4 > this.bytes.length) throw new Error("CBOR unexpected EOF");
    const v = this.view.getUint32(this.pos, false);
    this.pos += 4;
    return v;
  }

  readU64(): number {
    const hi = this.readU32();
    const lo = this.readU32();
    return hi * 0x100000000 + lo;
  }

  readF64(): number {
    if (this.pos + 8 > this.bytes.length) throw new Error("CBOR unexpected EOF");
    const v = this.view.getFloat64(this.pos, false);
    this.pos += 8;
    return v;
  }

  readF32(): number {
    if (this.pos + 4 > this.bytes.length) throw new Error("CBOR unexpected EOF");
    const v = this.view.getFloat32(this.pos, false);
    this.pos += 4;
    return v;
  }

  readSlice(len: number): Uint8Array {
    if (this.pos + len > this.bytes.length) throw new Error("CBOR unexpected EOF");
    const sub = this.bytes.subarray(this.pos, this.pos + len);
    this.pos += len;
    return sub;
  }
}

function readArg(cur: ByteCursor, ai: number): number {
  if (ai < 24) return ai;
  if (ai === 24) return cur.readU8();
  if (ai === 25) return cur.readU16();
  if (ai === 26) return cur.readU32();
  if (ai === 27) return cur.readU64();
  throw new Error(`Unsupported CBOR additional info ${ai}`);
}

function decodeValue(cur: ByteCursor): unknown {
  const initial = cur.readU8();
  const major = initial >> 5;
  const ai = initial & 0x1f;

  if (major === 0) return readArg(cur, ai);
  if (major === 1) return -1 - readArg(cur, ai);
  if (major === 2) {
    const len = readArg(cur, ai);
    return new Uint8Array(cur.readSlice(len));
  }
  if (major === 3) {
    const len = readArg(cur, ai);
    return textDecoder.decode(cur.readSlice(len));
  }
  if (major === 4) {
    const len = readArg(cur, ai);
    const arr = new Array(len);
    for (let i = 0; i < len; i++) {
      arr[i] = decodeValue(cur);
    }
    return arr;
  }
  if (major === 5) {
    const len = readArg(cur, ai);
    const obj: Record<string, unknown> = {};
    for (let i = 0; i < len; i++) {
      const k = String(decodeValue(cur));
      obj[k] = decodeValue(cur);
    }
    return obj;
  }
  if (major === 6) {
    readArg(cur, ai);
    return decodeValue(cur);
  }
  if (major === 7) {
    if (ai === 20) return false;
    if (ai === 21) return true;
    if (ai === 22 || ai === 23) return null;
    if (ai === 26) return cur.readF32();
    if (ai === 27) return cur.readF64();
    throw new Error(`Unsupported CBOR simple/float ${ai}`);
  }
  throw new Error(`Unsupported CBOR major type ${major}`);
}

export function decodeCbor<T = unknown>(bytes: Uint8Array): T {
  const cur = new ByteCursor(bytes);
  return decodeValue(cur) as T;
}
