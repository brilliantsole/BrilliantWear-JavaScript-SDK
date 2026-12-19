import { textDecoder } from "../../utils/Text.ts";
/**
 * ESP32 app images (.pio/build/<env>/firmware.bin), as sent with the "fileTransfer" firmware update type.
 * Layout: esp_image_header_t (24 bytes), first segment header (8), then esp_app_desc_t (256).
 *
 * Merged images (bootloader + partition table + app, e.g. from esptool merge_bin / the "Merge binary" task) are also
 * accepted: the app is found through the partition table and extracted (see extractEspAppImage).
 */

const EspImageHeaderMagic = 0xe9;
const EspAppDescMagicWord = 0xabcd5432;
const AppDescOffset = 24 + 8;

/** esp_chip_id_t */
export const EspChipIds: { [chipId: number]: string } = {
  0x0000: "ESP32",
  0x0002: "ESP32-S2",
  0x0005: "ESP32-C3",
  0x0009: "ESP32-S3",
  0x000c: "ESP32-C2",
  0x000d: "ESP32-C6",
  0x0010: "ESP32-H2",
  0x0012: "ESP32-P4",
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

function readString(bytes: Uint8Array, offset: number, length: number) {
  const slice = bytes.subarray(offset, offset + length);
  const end = slice.indexOf(0);
  return textDecoder.decode(end >= 0 ? slice.subarray(0, end) : slice);
}

/** returns undefined if it isn't an ESP32 app image (e.g. a merged or bootloader image, or a .zip) */
export function parseEspAppImage(
  data: ArrayBuffer | Uint8Array,
): EspAppImageInfo | undefined {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes.length < AppDescOffset + 256 || bytes[0] != EspImageHeaderMagic) {
    return undefined;
  }
  const dataView = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (dataView.getUint32(AppDescOffset, true) != EspAppDescMagicWord) {
    return undefined;
  }
  const chipId = dataView.getUint16(12, true);
  // esp_app_desc_t: magic(4) secure_version(4) reserved(8) version[32] project_name[32] time[16] date[16] idf_ver[32]
  const appDesc = AppDescOffset;
  return {
    chipId,
    chip: EspChipIds[chipId] ?? `unknown chip ${chipId}`,
    version: readString(bytes, appDesc + 16, 32),
    projectName: readString(bytes, appDesc + 48, 32),
    buildTime: `${readString(bytes, appDesc + 80, 16)} ${readString(bytes, appDesc + 96, 16)}`,
    idfVersion: readString(bytes, appDesc + 112, 32),
  };
}

export function isEspAppImage(data: ArrayBuffer | Uint8Array) {
  return Boolean(parseEspAppImage(data));
}

/** a merged image (bootloader + partitions + app) starts with the bootloader, which is also an ESP image but not an app */
export function isEspImage(data: ArrayBuffer | Uint8Array) {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  return bytes[0] == EspImageHeaderMagic;
}

function toBytes(data: ArrayBuffer | Uint8Array) {
  return data instanceof Uint8Array ? data : new Uint8Array(data);
}

/**
 * The length of the ESP image at `offset`, from its segment headers (+ checksum padding and the appended SHA-256),
 * or undefined if it isn't a complete image
 */
export function getEspImageLength(
  data: ArrayBuffer | Uint8Array,
  offset = 0,
): number | undefined {
  const bytes = toBytes(data);
  if (offset + 24 > bytes.length || bytes[offset] != EspImageHeaderMagic) {
    return undefined;
  }
  const dataView = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const segmentCount = bytes[offset + 1];
  let position = offset + 24;
  for (let i = 0; i < segmentCount; i++) {
    if (position + 8 > bytes.length) {
      return undefined;
    }
    position += 8 + dataView.getUint32(position + 4, true);
  }
  // the checksum byte is the last byte of the image padded to 16 bytes
  let length = ((position - offset + 16) & ~15) >>> 0;
  // hash_appended
  if (bytes[offset + 23] == 1) {
    length += 32;
  }
  return offset + length <= bytes.length ? length : undefined;
}

/** offsets of the app partitions in a merged image's partition table (at 0x8000) */
function getAppPartitionOffsets(bytes: Uint8Array, tableOffset = 0x8000) {
  const offsets: number[] = [];
  if (tableOffset + 32 > bytes.length) {
    return offsets;
  }
  const dataView = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let entry = tableOffset; entry + 32 <= bytes.length; entry += 32) {
    // esp_partition_info_t: magic 0x50AA, type, subtype, offset, size, label[16], flags
    if (dataView.getUint16(entry, true) != 0x50aa) {
      break;
    }
    const type = bytes[entry + 2];
    if (type == 0x00) {
      offsets.push(dataView.getUint32(entry + 4, true));
    }
  }
  return offsets.sort((a, b) => a - b);
}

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
export function extractEspAppImage(
  data: ArrayBuffer | Uint8Array,
): ExtractedEspAppImage | undefined {
  const bytes = toBytes(data);

  const info = parseEspAppImage(bytes);
  if (info) {
    return { image: bytes, info, offset: 0, isMerged: false };
  }

  // merged image: the app is in the first app partition (usually 0x10000)
  const offsets = [...getAppPartitionOffsets(bytes), 0x10000];
  for (const offset of offsets) {
    if (offset >= bytes.length) {
      continue;
    }
    const appInfo = parseEspAppImage(bytes.subarray(offset));
    const length = appInfo && getEspImageLength(bytes, offset);
    if (appInfo && length) {
      return {
        image: bytes.slice(offset, offset + length),
        info: appInfo,
        offset,
        isMerged: true,
      };
    }
  }
  return undefined;
}
