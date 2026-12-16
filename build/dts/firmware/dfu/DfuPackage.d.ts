import type { DfuPackage } from "./DfuTypes.ts";
/** zip files start with "PK\x03\x04" */
export declare function isZip(data: ArrayBuffer | Uint8Array): boolean;
/**
 * Parse a Nordic DFU package (.zip with a manifest.json, .bin and .dat files), as made by
 * - nrfutil pkg generate (Secure DFU), e.g. tools/bcl603/izefia_dfu.py
 * - adafruit-nrfutil dfu genpkg (Legacy DFU), e.g. PlatformIO's firmware.zip for Adafruit nRF52 boards
 */
export declare function parseDfuPackage(data: ArrayBuffer | Uint8Array): DfuPackage;
