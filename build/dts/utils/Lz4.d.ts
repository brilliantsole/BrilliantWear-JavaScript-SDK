export declare function xxh32(bytes: Uint8Array, seed?: number): number;
/** data as an LZ4 frame (independent blocks, content size, no checksums) */
export declare function compressLz4Frame(data: Uint8Array): Uint8Array;
/** whether the bytes start like an LZ4 frame */
export declare function isLz4Frame(data: Uint8Array): boolean;
/** an LZ4 frame's data (any block options; checksums are skipped, not checked) */
export declare function decompressLz4Frame(frame: Uint8Array): Uint8Array;
