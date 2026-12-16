import { createConsole } from "../../utils/Console.ts";
import { getFileBuffer } from "../../utils/ArrayBufferUtils.ts";
import type { FileLike } from "../../utils/ArrayBufferUtils.ts";
import { isInBrowser, isInNode } from "../../utils/environment.ts";
import type {
  DfuImage,
  DfuPackage,
  DfuProgressCallback,
  DfuTransport,
  DfuType,
} from "./DfuTypes.ts";
import { parseDfuPackage } from "./DfuPackage.ts";
import { performSecureDfu } from "./SecureDfu.ts";
import { performLegacyDfu } from "./LegacyDfu.ts";
import WebBluetoothDfuTransport from "./WebBluetoothDfuTransport.ts";
/** NODE_START */
import NobleDfuTransport from "./NobleDfuTransport.ts";
/** NODE_END */

const _console = createConsole("uploadDfuFirmware", { log: false });

export async function loadDfuPackage(file: FileLike | DfuPackage) {
  if ("images" in (file as DfuPackage)) {
    return file as DfuPackage;
  }
  return parseDfuPackage(await getFileBuffer(file as FileLike));
}

export function getDfuImage(dfuPackage: DfuPackage): DfuImage {
  if (dfuPackage.images.length != 1) {
    throw Error(
      `DFU packages with more than 1 image aren't supported yet (got ${dfuPackage.images
        .map((image) => image.type)
        .join(", ")}) - generate a separate package for each`,
    );
  }
  return dfuPackage.images[0];
}

export interface DfuTransferOptions {
  onProgress?: DfuProgressCallback;
  signal?: AbortSignal;
  /**
   * flow control: the bootloader confirms every this many packets (default 12 for dfu, 10 for legacyDfu).
   * Lowered automatically if packets get dropped
   */
  packetReceiptNotificationInterval?: number;
  /** dfu only: milliseconds to wait after creating each data object before sending it (default 300) */
  dataObjectPreparationDelay?: number;
}

/** run the DFU protocol over a transport that's already connected to the bootloader, then disconnect */
export async function transferDfuImage(
  transport: DfuTransport,
  image: DfuImage,
  options: DfuTransferOptions = {},
) {
  try {
    if (transport.type == "dfu") {
      await performSecureDfu(transport, image, options);
    } else {
      await performLegacyDfu(transport, image, options);
    }
  } finally {
    try {
      await transport.disconnect();
    } catch (error) {
      _console.log("error disconnecting from bootloader", error);
    }
  }
}

export interface UploadDfuFirmwareOptions extends DfuTransferOptions {
  /** defaults to Web Bluetooth in the browser, noble in Node.js */
  transport?: DfuTransport;
}

/**
 * Upload a DFU package (.zip) to a device that's already in its bootloader (e.g. "DfuTarg"),
 * like after an interrupted update.
 * In the browser, call this from a user gesture (it shows the Bluetooth chooser).
 * In Node.js, it scans for the first bootloader it finds.
 */
export async function uploadDfuFirmware(
  file: FileLike | DfuPackage,
  options: UploadDfuFirmwareOptions = {},
) {
  const dfuPackage = await loadDfuPackage(file);
  const image = getDfuImage(dfuPackage);
  const type: DfuType = dfuPackage.type;

  let transport = options.transport;
  if (!transport) {
    /** NODE_START */
    if (isInNode) {
      transport = new NobleDfuTransport({ type });
    }
    /** NODE_END */
    /** BROWSER_START */
    if (isInBrowser) {
      if (type == "legacyDfu") {
        throw Error(
          "Legacy DFU isn't available in the browser (Web Bluetooth blocklists it) - use Node.js",
        );
      }
      transport = new WebBluetoothDfuTransport({
        type,
        bluetooth: navigator.bluetooth,
      });
    }
    /** BROWSER_END */
  }
  if (!transport) {
    throw Error("no DFU transport available");
  }
  if (transport.type != type) {
    throw Error(
      `package is for "${type}", but the transport is for "${transport.type}"`,
    );
  }

  if (!transport.hasDevice && transport.requestDevice) {
    await transport.requestDevice();
  }
  await transport.connect();
  await transferDfuImage(transport, image, options);
}
