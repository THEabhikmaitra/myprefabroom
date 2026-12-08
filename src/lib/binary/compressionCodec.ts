/**
 * Browser-safe & Node 20+ native deflate-raw compression helpers
 * via Web Streams CompressionStream / DecompressionStream (0 external dependencies).
 */

export function hasNativeDeflateRaw(): boolean {
  return (
    typeof globalThis.CompressionStream === "function" &&
    typeof globalThis.DecompressionStream === "function"
  );
}

async function readAllStreamChunks(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.length;
    }
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    out.set(chunks[i], offset);
    offset += chunks[i].length;
  }
  return out;
}

export async function deflateRawBytes(input: Uint8Array): Promise<Uint8Array> {
  if (!hasNativeDeflateRaw()) {
    throw new Error("CompressionStream('deflate-raw') unavailable in this runtime.");
  }
  const cs = new CompressionStream("deflate-raw");
  const writer = cs.writable.getWriter();
  const writePromise = writer.write(new Uint8Array(input) as unknown as BufferSource).then(() => writer.close());
  const readPromise = readAllStreamChunks(cs.readable as unknown as ReadableStream<Uint8Array>);
  const [, compressed] = await Promise.all([writePromise, readPromise]);
  return compressed;
}

export async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (!hasNativeDeflateRaw()) {
    throw new Error("DecompressionStream('deflate-raw') unavailable in this runtime.");
  }
  const ds = new DecompressionStream("deflate-raw");
  const writer = ds.writable.getWriter();
  const writePromise = writer.write(new Uint8Array(compressed) as unknown as BufferSource).then(() => writer.close());
  const readPromise = readAllStreamChunks(ds.readable as unknown as ReadableStream<Uint8Array>);
  const [, plain] = await Promise.all([writePromise, readPromise]);
  return plain;
}
