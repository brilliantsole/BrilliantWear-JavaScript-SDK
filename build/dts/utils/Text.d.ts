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
declare class Utf8TextEncoder implements SdkTextEncoder {
    encode(input?: string): Uint8Array<ArrayBuffer>;
}
declare class Utf8TextDecoder implements SdkTextDecoder {
    decode(input?: SdkTextInput): string;
}
export declare const textEncoder: SdkTextEncoder;
export declare const textDecoder: SdkTextDecoder;
/** exported for tests */
export { Utf8TextDecoder, Utf8TextEncoder };
