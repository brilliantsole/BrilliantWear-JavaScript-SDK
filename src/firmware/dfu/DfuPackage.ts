import { unzipSync } from "fflate";
import { createConsole } from "../../utils/Console.ts";
import { textDecoder } from "../../utils/Text.ts";
import {
  DfuImageTypes,
} from "./DfuTypes.ts";
import type {
  DfuImage,
  DfuImageType,
  DfuPackage,
  DfuType,
} from "./DfuTypes.ts";

const _console = createConsole("DfuPackage", { log: false });

/** zip files start with "PK\x03\x04" */
export function isZip(data: ArrayBuffer | Uint8Array) {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  return (
    bytes.length > 4 &&
    bytes[0] == 0x50 &&
    bytes[1] == 0x4b &&
    bytes[2] == 0x03 &&
    bytes[3] == 0x04
  );
}

/**
 * Parse a Nordic DFU package (.zip with a manifest.json, .bin and .dat files), as made by
 * - nrfutil pkg generate (Secure DFU), e.g. tools/bcl603/izefia_dfu.py
 * - adafruit-nrfutil dfu genpkg (Legacy DFU), e.g. PlatformIO's firmware.zip for Adafruit nRF52 boards
 */
export function parseDfuPackage(data: ArrayBuffer | Uint8Array): DfuPackage {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (!isZip(bytes)) {
    throw Error("DFU firmware must be a .zip package (with a manifest.json)");
  }

  const files = unzipSync(bytes);
  const getFile = (name: string) => {
    const file =
      files[name] ??
      Object.entries(files).find(
        ([path]) => path.split("/").pop() == name.split("/").pop(),
      )?.[1];
    if (!file) {
      throw Error(`"${name}" not found in DFU package`);
    }
    return file;
  };

  const manifestJson = JSON.parse(
    textDecoder.decode(getFile("manifest.json")),
  );
  const manifest = manifestJson.manifest ?? manifestJson;
  _console.log("manifest", manifest);

  const images: DfuImage[] = [];
  let hasLegacyFields = manifest.dfu_version != undefined;

  DfuImageTypes.forEach((imageType: DfuImageType) => {
    const imageManifest = manifest[imageType];
    if (!imageManifest) {
      return;
    }
    if (imageManifest.init_packet_data) {
      hasLegacyFields = true;
    }
    const metadata = imageManifest.info_read_only_metadata ?? imageManifest;
    const image: DfuImage = {
      type: imageType,
      bin: getFile(imageManifest.bin_file),
      dat: getFile(imageManifest.dat_file),
    };
    if (imageType == "softdevice_bootloader") {
      image.softdeviceSize = metadata.sd_size;
      image.bootloaderSize = metadata.bl_size;
    }
    images.push(image);
  });

  if (images.length == 0) {
    throw Error("no images found in DFU package manifest");
  }

  // legacy init packets are ~14-32 bytes, secure (signed protobuf) ones are ~60-150
  const type: DfuType =
    hasLegacyFields || images.every((image) => image.dat.length < 32)
      ? "legacyDfu"
      : "dfu";

  _console.log("parsed DFU package", {
    type,
    images: images.map((image) => ({
      type: image.type,
      binLength: image.bin.length,
      datLength: image.dat.length,
    })),
  });

  return { type, images };
}
