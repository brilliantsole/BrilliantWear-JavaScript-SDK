/**
 * UTF-8 text encoding that works everywhere the SDK runs.
 *
 * Uses the built-in TextEncoder/TextDecoder when the runtime has them (browsers, Node.js 11+, recent React Native),
 * and otherwise a UTF-8 fallback that follows the WHATWG Encoding spec like the built-ins do: surrogate pairs are
 * combined, lone surrogates encode as U+FFFD, invalid byte sequences decode as U+FFFD, and a leading BOM is skipped.
 */

/** what decode() accepts: every built-in TextDecoder (DOM and Node.js typings) takes these too */
export type SdkTextInput = ArrayBuffer | Uint8Array | DataView;

export interface SdkTextEncoder {
  /** backed by a plain ArrayBuffer, so `.buffer` can be sent as-is */
  encode(input?: string): Uint8Array<ArrayBuffer>;
}
export interface SdkTextDecoder {
  decode(input?: SdkTextInput): string;
}

const REPLACEMENT_CHARACTER = 0xfffd;

class Utf8TextEncoder implements SdkTextEncoder {
  encode(input: string = ""): Uint8Array<ArrayBuffer> {
    const bytes: number[] = [];
    for (let index = 0; index < input.length; index++) {
      let codePoint = input.charCodeAt(index);
      if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
        const next = input.charCodeAt(index + 1);
        if (codePoint <= 0xdbff && next >= 0xdc00 && next <= 0xdfff) {
          codePoint = 0x10000 + ((codePoint - 0xd800) << 10) + (next - 0xdc00);
          index++;
        } else {
          codePoint = REPLACEMENT_CHARACTER; // lone surrogate
        }
      }
      if (codePoint < 0x80) {
        bytes.push(codePoint);
      } else if (codePoint < 0x800) {
        bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
      } else if (codePoint < 0x10000) {
        bytes.push(
          0xe0 | (codePoint >> 12),
          0x80 | ((codePoint >> 6) & 0x3f),
          0x80 | (codePoint & 0x3f),
        );
      } else {
        bytes.push(
          0xf0 | (codePoint >> 18),
          0x80 | ((codePoint >> 12) & 0x3f),
          0x80 | ((codePoint >> 6) & 0x3f),
          0x80 | (codePoint & 0x3f),
        );
      }
    }
    return Uint8Array.from(bytes);
  }
}

class Utf8TextDecoder implements SdkTextDecoder {
  decode(input?: SdkTextInput): string {
    if (input == undefined) {
      return "";
    }
    const bytes = ArrayBuffer.isView(input)
      ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
      : new Uint8Array(input);

    // WHATWG UTF-8 decoder: an invalid or truncated sequence becomes one U+FFFD and decoding resumes at the
    // offending byte, which gives the same output as the built-in TextDecoder
    const codeUnits: number[] = [];
    let codePoint = 0;
    let bytesNeeded = 0;
    let bytesSeen = 0;
    let lowerBoundary = 0x80;
    let upperBoundary = 0xbf;
    const pushCodePoint = (value: number) => {
      if (value > 0xffff) {
        value -= 0x10000;
        codeUnits.push(0xd800 + (value >> 10), 0xdc00 + (value & 0x3ff));
      } else {
        codeUnits.push(value);
      }
    };

    let index =
      bytes[0] == 0xef && bytes[1] == 0xbb && bytes[2] == 0xbf ? 3 : 0; // skip a BOM
    while (index < bytes.length) {
      const byte = bytes[index];
      if (bytesNeeded == 0) {
        index++;
        if (byte <= 0x7f) {
          codeUnits.push(byte);
        } else if (byte >= 0xc2 && byte <= 0xdf) {
          bytesNeeded = 1;
          codePoint = byte & 0x1f;
        } else if (byte >= 0xe0 && byte <= 0xef) {
          if (byte == 0xe0) lowerBoundary = 0xa0;
          if (byte == 0xed) upperBoundary = 0x9f;
          bytesNeeded = 2;
          codePoint = byte & 0xf;
        } else if (byte >= 0xf0 && byte <= 0xf4) {
          if (byte == 0xf0) lowerBoundary = 0x90;
          if (byte == 0xf4) upperBoundary = 0x8f;
          bytesNeeded = 3;
          codePoint = byte & 0x7;
        } else {
          codeUnits.push(REPLACEMENT_CHARACTER);
        }
        continue;
      }
      if (byte < lowerBoundary || byte > upperBoundary) {
        // don't consume the byte: it starts the next character
        codePoint = bytesNeeded = bytesSeen = 0;
        lowerBoundary = 0x80;
        upperBoundary = 0xbf;
        codeUnits.push(REPLACEMENT_CHARACTER);
        continue;
      }
      index++;
      lowerBoundary = 0x80;
      upperBoundary = 0xbf;
      codePoint = (codePoint << 6) | (byte & 0x3f);
      if (++bytesSeen == bytesNeeded) {
        pushCodePoint(codePoint);
        codePoint = bytesNeeded = bytesSeen = 0;
      }
    }
    if (bytesNeeded != 0) {
      codeUnits.push(REPLACEMENT_CHARACTER); // truncated sequence at the end
    }

    let string = "";
    for (let start = 0; start < codeUnits.length; start += 0x2000) {
      string += String.fromCharCode(...codeUnits.slice(start, start + 0x2000));
    }
    return string;
  }
}

export const textEncoder: SdkTextEncoder =
  typeof TextEncoder == "undefined" ? new Utf8TextEncoder() : new TextEncoder();
export const textDecoder: SdkTextDecoder =
  typeof TextDecoder == "undefined" ? new Utf8TextDecoder() : new TextDecoder();

/** exported for tests */
export { Utf8TextDecoder, Utf8TextEncoder };
