/**
 * ESP32 app images (.pio/build/<env>/firmware.bin), as sent with the "fileTransfer" firmware update type.
 * Layout: esp_image_header_t (24 bytes), first segment header (8), then esp_app_desc_t (256).
 *
 * Merged images (bootloader + partition table + app, e.g. from esptool merge_bin / the "Merge binary" task) are also
 * accepted: the app is found through the partition table and extracted (see extractEspAppImage).
 */
/** esp_chip_id_t */
export declare const EspChipIds: {
    [chipId: number]: string;
};
export interface EspAppImageInfo {
    chipId: number;
    /** e.g. "ESP32-S3" */
    chip: string;
    version: string;
    projectName: string;
    /**
     * time and date from the app description, e.g. "14:02:03 Dec 14 2026".
     * Arduino builds embed when the Arduino core was built, not the sketch
     */
    buildTime: string;
    idfVersion: string;
}
/** returns undefined if it isn't an ESP32 app image (e.g. a merged or bootloader image, or a .zip) */
export declare function parseEspAppImage(data: ArrayBuffer | Uint8Array): EspAppImageInfo | undefined;
export declare function isEspAppImage(data: ArrayBuffer | Uint8Array): boolean;
/** a merged image (bootloader + partitions + app) starts with the bootloader, which is also an ESP image but not an app */
export declare function isEspImage(data: ArrayBuffer | Uint8Array): boolean;
/**
 * The length of the ESP image at `offset`, from its segment headers (+ checksum padding and the appended SHA-256),
 * or undefined if it isn't a complete image
 */
export declare function getEspImageLength(data: ArrayBuffer | Uint8Array, offset?: number): number | undefined;
export interface ExtractedEspAppImage {
    /** the app image to send */
    image: Uint8Array;
    info: EspAppImageInfo;
    /** where the app was in the file (0 unless it's a merged image) */
    offset: number;
    isMerged: boolean;
}
/**
 * Get the app image from an app .bin (returned as is) or a merged image (bootloader + partition table + app).
 * Returns undefined if there's no app image in it.
 */
export declare function extractEspAppImage(data: ArrayBuffer | Uint8Array): ExtractedEspAppImage | undefined;
