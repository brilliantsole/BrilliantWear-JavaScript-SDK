/*
 * LZ4 frames (https://github.com/lz4/lz4/blob/dev/doc/lz4_Frame_format.md), as the firmware decompresses them:
 * independent blocks, the content size in the header (so the device can allocate before decompressing), and no
 * checksums (a file transfer has its own CRC32).
 *
 * The compressor finds matches through hash chains (like LZ4's high-compression mode), with a one-step lazy match:
 * slower than plain LZ4 to compress, which is done once here, while decompressing is just as fast on the device.
 */

const MAGIC = 0x184d2204;
const MIN_MATCH = 4;
/** the last 5 bytes are always literals */
const LAST_LITERALS = 5;
/** a match can't start in the last 12 bytes */
const MF_LIMIT = 12;
const MAX_DISTANCE = 0xffff;
/** how many earlier positions with the same hash to try, per position */
const MAX_ATTEMPTS = 64;
const HASH_BITS = 16;
/** blocks of up to 4 MB: a sprite sheet (or most files) is one block */
const BLOCK_MAX_SIZE = 4 * 1024 * 1024;
const BLOCK_MAX_SIZE_CODE = 7;
const UNCOMPRESSED_BLOCK_FLAG = 0x80000000;

// XXH32, for the frame descriptor's checksum byte
const PRIME32_1 = 0x9e3779b1;
const PRIME32_2 = 0x85ebca77;
const PRIME32_3 = 0xc2b2ae3d;
const PRIME32_4 = 0x27d4eb2f;
const PRIME32_5 = 0x165667b1;
const rotl = (x: number, r: number) => ((x << r) | (x >>> (32 - r))) >>> 0;
const read32 = (bytes: Uint8Array, i: number) =>
  (bytes[i] | (bytes[i + 1] << 8) | (bytes[i + 2] << 16) | (bytes[i + 3] << 24)) >>> 0;

export function xxh32(bytes: Uint8Array, seed = 0) {
  const length = bytes.length;
  let i = 0;
  let h: number;
  if (length >= 16) {
    let v1 = (seed + PRIME32_1 + PRIME32_2) >>> 0;
    let v2 = (seed + PRIME32_2) >>> 0;
    let v3 = seed >>> 0;
    let v4 = (seed - PRIME32_1) >>> 0;
    const round = (v: number, input: number) =>
      Math.imul(rotl((v + Math.imul(input, PRIME32_2)) >>> 0, 13), PRIME32_1) >>> 0;
    for (; i + 16 <= length; i += 16) {
      v1 = round(v1, read32(bytes, i));
      v2 = round(v2, read32(bytes, i + 4));
      v3 = round(v3, read32(bytes, i + 8));
      v4 = round(v4, read32(bytes, i + 12));
    }
    h = (rotl(v1, 1) + rotl(v2, 7) + rotl(v3, 12) + rotl(v4, 18)) >>> 0;
  } else {
    h = (seed + PRIME32_5) >>> 0;
  }
  h = (h + length) >>> 0;
  for (; i + 4 <= length; i += 4) {
    h = Math.imul(rotl((h + Math.imul(read32(bytes, i), PRIME32_3)) >>> 0, 17), PRIME32_4) >>> 0;
  }
  for (; i < length; i++) {
    h = Math.imul(rotl((h + Math.imul(bytes[i], PRIME32_5)) >>> 0, 11), PRIME32_1) >>> 0;
  }
  h ^= h >>> 15;
  h = Math.imul(h, PRIME32_2) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, PRIME32_3) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/** a growable byte buffer */
class ByteWriter {
  bytes: Uint8Array;
  length = 0;
  constructor(capacity: number) {
    this.bytes = new Uint8Array(Math.max(16, capacity));
  }
  #ensure(extra: number) {
    if (this.length + extra <= this.bytes.length) return;
    const bytes = new Uint8Array(Math.max(this.bytes.length * 2, this.length + extra));
    bytes.set(this.bytes.subarray(0, this.length));
    this.bytes = bytes;
  }
  byte(value: number) {
    this.#ensure(1);
    this.bytes[this.length++] = value;
  }
  uint32(value: number) {
    this.#ensure(4);
    for (let i = 0; i < 4; i++) this.bytes[this.length++] = (value >>> (8 * i)) & 0xff;
  }
  append(bytes: Uint8Array) {
    this.#ensure(bytes.length);
    this.bytes.set(bytes, this.length);
    this.length += bytes.length;
  }
  /** a length's extra bytes past a token's 15 */
  lengthExtension(value: number) {
    while (value >= 255) {
      this.byte(255);
      value -= 255;
    }
    this.byte(value);
  }
  result() {
    return this.bytes.slice(0, this.length);
  }
}

/** one LZ4 block (the LZ4 block format) */
function compressBlock(source: Uint8Array): Uint8Array {
  const end = source.length;
  const out = new ByteWriter(end + Math.ceil(end / 255) + 16);
  const emitSequence = (anchor: number, literalEnd: number, offset: number, matchLength: number) => {
    const literalLength = literalEnd - anchor;
    const matchCode = matchLength - MIN_MATCH;
    out.byte((Math.min(literalLength, 15) << 4) | (matchLength ? Math.min(matchCode, 15) : 0));
    if (literalLength >= 15) out.lengthExtension(literalLength - 15);
    out.append(source.subarray(anchor, literalEnd));
    if (matchLength) {
      out.byte(offset & 0xff);
      out.byte(offset >>> 8);
      if (matchCode >= 15) out.lengthExtension(matchCode - 15);
    }
  };

  if (end < MF_LIMIT + 1) {
    emitSequence(0, end, 0, 0);
    return out.result();
  }

  const hashOf = (i: number) => (Math.imul(read32(source, i), 2654435761) >>> (32 - HASH_BITS));
  const head = new Int32Array(1 << HASH_BITS).fill(-1);
  const chain = new Int32Array(end).fill(-1);
  const insert = (i: number) => {
    const hash = hashOf(i);
    chain[i] = head[hash];
    head[hash] = i;
  };
  const matchLimit = end - LAST_LITERALS; // a match ends by here
  const startLimit = end - MF_LIMIT; // and starts before here
  /** the longest earlier match at i: [length, offset] */
  const findMatch = (i: number): [number, number] => {
    let bestLength = 0;
    let bestOffset = 0;
    let candidate = head[hashOf(i)];
    for (let attempts = 0; candidate >= 0 && attempts < MAX_ATTEMPTS; attempts++) {
      const distance = i - candidate;
      if (distance > MAX_DISTANCE) break;
      if (source[candidate + bestLength] == source[i + bestLength]) {
        let length = 0;
        while (i + length < matchLimit && source[candidate + length] == source[i + length]) length++;
        if (length > bestLength) {
          bestLength = length;
          bestOffset = distance;
          if (i + length >= matchLimit) break;
        }
      }
      candidate = chain[candidate];
    }
    return bestLength >= MIN_MATCH ? [bestLength, bestOffset] : [0, 0];
  };

  let anchor = 0;
  let i = 0;
  let inserted = 0; // positions before this are in the chains
  const insertUpTo = (position: number) => {
    for (; inserted < position && inserted < startLimit; inserted++) insert(inserted);
  };
  while (i < startLimit) {
    insertUpTo(i);
    let [length, offset] = findMatch(i);
    if (!length) {
      i++;
      continue;
    }
    // lazy: a longer match one byte later is worth a literal
    if (i + 1 < startLimit) {
      insertUpTo(i + 1);
      const [nextLength, nextOffset] = findMatch(i + 1);
      if (nextLength > length + 1) {
        i++;
        [length, offset] = [nextLength, nextOffset];
      }
    }
    emitSequence(anchor, i, offset, length);
    i += length;
    anchor = i;
  }
  emitSequence(anchor, end, 0, 0);
  return out.result();
}

/** data as an LZ4 frame (independent blocks, content size, no checksums) */
export function compressLz4Frame(data: Uint8Array): Uint8Array {
  const out = new ByteWriter(data.length + 64);
  out.uint32(MAGIC);
  // FLG: version 01, independent blocks, content size. BD: the block max size
  const descriptor = new Uint8Array(10);
  descriptor[0] = (1 << 6) | (1 << 5) | (1 << 3);
  descriptor[1] = BLOCK_MAX_SIZE_CODE << 4;
  let size = data.length;
  for (let i = 0; i < 8; i++) {
    descriptor[2 + i] = size % 256;
    size = Math.floor(size / 256);
  }
  out.append(descriptor);
  out.byte((xxh32(descriptor) >>> 8) & 0xff);

  for (let offset = 0; offset < data.length; offset += BLOCK_MAX_SIZE) {
    const block = data.subarray(offset, Math.min(data.length, offset + BLOCK_MAX_SIZE));
    const compressed = compressBlock(block);
    if (compressed.length < block.length) {
      out.uint32(compressed.length);
      out.append(compressed);
    } else {
      // incompressible: stored as is
      out.uint32((block.length | UNCOMPRESSED_BLOCK_FLAG) >>> 0);
      out.append(block);
    }
  }
  out.uint32(0); // end mark
  return out.result();
}

/** whether the bytes start like an LZ4 frame */
export function isLz4Frame(data: Uint8Array) {
  return data.length >= 4 && read32(data, 0) == MAGIC;
}

/** an LZ4 block, appended to out (earlier output is the history of dependent blocks) */
function decompressBlock(source: Uint8Array, out: ByteWriter) {
  let i = 0;
  while (i < source.length) {
    const token = source[i++];
    let literalLength = token >>> 4;
    if (literalLength == 15) {
      let value: number;
      do {
        value = source[i++];
        literalLength += value;
      } while (value == 255);
    }
    out.append(source.subarray(i, i + literalLength));
    i += literalLength;
    if (i >= source.length) break; // the last sequence is only literals
    const offset = source[i] | (source[i + 1] << 8);
    i += 2;
    let matchLength = token & 15;
    if (matchLength == 15) {
      let value: number;
      do {
        value = source[i++];
        matchLength += value;
      } while (value == 255);
    }
    matchLength += MIN_MATCH;
    if (offset == 0 || offset > out.length) throw new Error("invalid LZ4 match offset");
    for (let j = 0; j < matchLength; j++) out.byte(out.bytes[out.length - offset]);
  }
}

/** an LZ4 frame's data (any block options; checksums are skipped, not checked) */
export function decompressLz4Frame(frame: Uint8Array): Uint8Array {
  if (!isLz4Frame(frame)) throw new Error("not an LZ4 frame");
  const flags = frame[4];
  if (flags >>> 6 != 1) throw new Error("unsupported LZ4 frame version");
  if (flags & 1) throw new Error("LZ4 frames with a dictionary aren't supported");
  const hasBlockChecksums = (flags >>> 4) & 1;
  const hasContentSize = (flags >>> 3) & 1;
  let i = 6;
  let contentSize = -1;
  if (hasContentSize) {
    contentSize = 0;
    for (let j = 7; j >= 0; j--) contentSize = contentSize * 256 + frame[i + j];
    i += 8;
  }
  i++; // descriptor checksum
  const out = new ByteWriter(contentSize >= 0 ? contentSize : frame.length * 3);
  while (true) {
    if (i + 4 > frame.length) throw new Error("truncated LZ4 frame");
    const word = read32(frame, i);
    i += 4;
    if (word == 0) break;
    const size = word & 0x7fffffff;
    if (i + size > frame.length) throw new Error("truncated LZ4 block");
    const block = frame.subarray(i, i + size);
    if (word & UNCOMPRESSED_BLOCK_FLAG) out.append(block);
    else decompressBlock(block, out);
    i += size + (hasBlockChecksums ? 4 : 0);
  }
  const data = out.result();
  if (contentSize >= 0 && data.length != contentSize) throw new Error("LZ4 content size mismatch");
  return data;
}
