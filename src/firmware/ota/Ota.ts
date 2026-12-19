import { createConsole } from "../../utils/Console.ts";
import { crc32 } from "../../utils/checksum.ts";
import { textDecoder } from "../../utils/Text.ts";

const _console = createConsole("Ota", { log: false });

/**
 * The OTA channel: firmware updates over a channel of their own (a Bluetooth service, and an "ota" WebSocket/UDP
 * message type), separate from the tx/rx messages, so any app can update a device's firmware whatever protocol
 * version either uses. The format is in firmware-update-protocol.md
 */

/** the connection message carrying the channel's messages (both ways) */
export const OtaMessageTypes = ["ota"] as const;
export type OtaMessageType = (typeof OtaMessageTypes)[number];

/** the channel versions this SDK can use (the device reports its own in "info") */
export const OtaChannelVersion = 1;

// (only added to at the end)
export const OtaRequestTypes = ["getInfo", "start", "data", "cancel"] as const;
export type OtaRequestType = (typeof OtaRequestTypes)[number];
export const OtaResponseTypes = ["info", "status", "progress"] as const;
export type OtaResponseType = (typeof OtaResponseTypes)[number];

export const OtaStatuses = ["idle", "receiving", "restarting"] as const;
export type OtaStatus = (typeof OtaStatuses)[number];

/** why an update failed (the device says) */
export const OtaErrors = [
  "none",
  "notSupported",
  "tooBig",
  "notAnAppImage",
  "wrongChip",
  "writeFailed",
  "invalidImage",
  "checksumMismatch",
  "wrongOffset",
  "notUpdating",
  "cancelled",
  "invalidMessage",
] as const;
export type OtaError = (typeof OtaErrors)[number];

export const OtaErrorDescriptions: Record<OtaError, string> = {
  none: "",
  notSupported: "the device can't be updated (no OTA partition)",
  tooBig: "the firmware is too big for the device's OTA partition",
  notAnAppImage:
    "not an app image (for an ESP32: upload .pio/build/<env>/firmware.bin, or a merged image)",
  wrongChip: "the firmware is for a different chip",
  writeFailed: "writing to the device's flash failed",
  invalidImage: "the firmware didn't validate on the device",
  checksumMismatch: "the firmware got corrupted on the way (checksum mismatch)",
  wrongOffset: "a block arrived out of order",
  notUpdating: "the device isn't receiving an update",
  cancelled: "the update was cancelled",
  invalidMessage: "the device couldn't read a message",
};

export interface OtaInfo {
  /** the channel's version on the device */
  version: number;
  /** the most bytes a block can carry over this connection */
  maxBlockLength: number;
  /** the biggest firmware the device can take (0: it can't be updated) */
  maxLength: number;
  status: OtaStatus;
  /** the device's type, as an index of BW.DeviceTypes */
  deviceType: number;
  name: string;
  firmwareRevision: string;
  softwareRevision: string;
}

export type OtaResponse =
  | { type: "info"; info: OtaInfo }
  | { type: "status"; status: OtaStatus; error: OtaError }
  | { type: "progress"; bytesReceived: number };

function frame(type: OtaRequestType, data?: Uint8Array): ArrayBuffer {
  const length = data?.byteLength ?? 0;
  const bytes = new Uint8Array(3 + length);
  bytes[0] = OtaRequestTypes.indexOf(type);
  bytes[1] = length & 0xff;
  bytes[2] = length >> 8;
  if (data) {
    bytes.set(data, 3);
  }
  return bytes.buffer;
}
export function createOtaGetInfoMessage() {
  return frame("getInfo");
}
export function createOtaStartMessage(length: number, checksum: number) {
  const dataView = new DataView(new ArrayBuffer(8));
  dataView.setUint32(0, length, true);
  dataView.setUint32(4, checksum, true);
  return frame("start", new Uint8Array(dataView.buffer));
}
export function createOtaDataMessage(offset: number, block: Uint8Array) {
  const data = new Uint8Array(4 + block.byteLength);
  new DataView(data.buffer).setUint32(0, offset, true);
  data.set(block, 4);
  return frame("data", data);
}
export function createOtaCancelMessage() {
  return frame("cancel");
}

function parseInfo(dataView: DataView): OtaInfo {
  let offset = 0;
  const version = dataView.getUint8(offset++);
  const maxBlockLength = dataView.getUint16(offset, true);
  offset += 2;
  const maxLength = dataView.getUint32(offset, true);
  offset += 4;
  const status = OtaStatuses[dataView.getUint8(offset++)] ?? "idle";
  const deviceType = dataView.getUint8(offset++);
  const strings: string[] = [];
  for (let i = 0; i < 3; i++) {
    if (offset >= dataView.byteLength) {
      strings.push("");
      continue;
    }
    const length = dataView.getUint8(offset++);
    strings.push(
      textDecoder.decode(
        new Uint8Array(dataView.buffer, dataView.byteOffset + offset, length),
      ),
    );
    offset += length;
  }
  const [name, firmwareRevision, softwareRevision] = strings;
  return {
    version,
    maxBlockLength,
    maxLength,
    status,
    deviceType,
    name,
    firmwareRevision,
    softwareRevision,
  };
}

/** the messages in an "ota" message from the device, each with its raw bytes (the framed message) */
export function parseOtaMessages(dataView: DataView<ArrayBuffer>) {
  const messages: { response: OtaResponse; raw: DataView<ArrayBuffer> }[] = [];
  let offset = 0;
  while (offset + 3 <= dataView.byteLength) {
    const typeIndex = dataView.getUint8(offset);
    const length = dataView.getUint16(offset + 1, true);
    const data = new DataView(
      dataView.buffer,
      dataView.byteOffset + offset + 3,
      Math.min(length, dataView.byteLength - offset - 3),
    );
    const raw = new DataView(
      dataView.buffer,
      dataView.byteOffset + offset,
      3 + data.byteLength,
    );
    offset += 3 + length;
    const type = OtaResponseTypes[typeIndex];
    try {
      switch (type) {
        case "info":
          messages.push({ response: { type, info: parseInfo(data) }, raw });
          break;
        case "status":
          messages.push({
            response: {
              type,
              status: OtaStatuses[data.getUint8(0)] ?? "idle",
              error: OtaErrors[data.getUint8(1)] ?? "invalidMessage",
            },
            raw,
          });
          break;
        case "progress":
          messages.push({
            response: { type, bytesReceived: data.getUint32(0, true) },
            raw,
          });
          break;
        default:
          // (a newer channel's message: skipped)
          _console.log(`skipping unknown ota message type ${typeIndex}`);
          break;
      }
    } catch (error) {
      _console.error("couldn't parse ota message", type, error);
    }
  }
  return messages;
}

export interface OtaUploadOptions {
  info: OtaInfo;
  /** sends an "ota" message to the device */
  send: (message: ArrayBuffer) => Promise<void> | void;
  /** resolves with the next response from the device */
  nextResponse: (signal: AbortSignal) => Promise<OtaResponse>;
  onProgress: (progress: number) => void;
  /** a lower block limit (e.g. a relay's) */
  maxBlockLength?: number;
  signal?: AbortSignal;
  /** how long (ms) to wait for each response before giving up */
  timeout?: number;
}

/** sends the firmware one block at a time (the next once the device says it wrote the last), until it restarts */
export async function uploadOtaFirmware(
  firmware: ArrayBuffer,
  options: OtaUploadOptions,
) {
  const { info, send, nextResponse, onProgress, signal, timeout = 10_000 } =
    options;
  _console.assertWithError(
    info.version <= OtaChannelVersion,
    `the device's update channel (version ${info.version}) is newer than this SDK's (${OtaChannelVersion}): update the SDK`,
  );
  _console.assertWithError(firmware.byteLength > 0, "the firmware is empty");
  _console.assertWithError(
    info.maxLength > 0,
    OtaErrorDescriptions.notSupported,
  );
  _console.assertWithError(
    firmware.byteLength <= info.maxLength,
    `the firmware (${firmware.byteLength} bytes) is too big for the device's OTA partition (${info.maxLength} bytes)`,
  );
  const blockLength = Math.min(
    info.maxBlockLength,
    options.maxBlockLength ?? Infinity,
  );
  _console.assertWithError(blockLength > 0, "no room for firmware blocks");

  const bytes = new Uint8Array(firmware);
  const abortController = new AbortController();
  const onAbort = () => abortController.abort(signal?.reason);
  signal?.addEventListener("abort", onAbort);

  const abortError = () => {
    const { reason } = abortController.signal;
    return reason instanceof Error ? reason : Error("firmware upload aborted");
  };
  if (signal?.aborted) {
    onAbort();
  }
  const aborted = new Promise<never>((_, reject) => {
    if (abortController.signal.aborted) {
      reject(abortError());
    }
    abortController.signal.addEventListener(
      "abort",
      () => reject(abortError()),
      { once: true },
    );
  });
  // (only rejects: no unhandled rejection once the upload is done)
  aborted.catch(() => {});

  /** the next status/progress, failing on an error status, an abort or a timeout */
  const next = async (): Promise<OtaResponse> => {
    while (true) {
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      const response = await Promise.race([
        nextResponse(abortController.signal),
        new Promise<never>((_, reject) => {
          timeoutId = setTimeout(
            () => reject(Error("the device stopped responding")),
            timeout,
          );
        }),
        aborted,
      ]).finally(() => clearTimeout(timeoutId));
      if (response.type == "status" && response.error != "none") {
        throw Error(OtaErrorDescriptions[response.error]);
      }
      if (response.type != "info") {
        return response;
      }
    }
  };

  let didFinish = false;
  try {
    await send(createOtaStartMessage(bytes.byteLength, crc32(bytes.buffer)));
    let bytesReceived = -1;
    while (bytesReceived != 0) {
      const response = await next();
      if (response.type == "progress") {
        bytesReceived = response.bytesReceived;
      }
    }
    onProgress(0);

    while (bytesReceived < bytes.byteLength) {
      const offset: number = bytesReceived;
      const block = bytes.subarray(offset, offset + blockLength);
      await send(createOtaDataMessage(offset, block));
      while (bytesReceived == offset) {
        const response = await next();
        if (response.type == "progress") {
          _console.assertWithError(
            response.bytesReceived == offset + block.byteLength,
            `the device received ${response.bytesReceived} bytes, expected ${offset + block.byteLength}`,
          );
          bytesReceived = response.bytesReceived;
        }
      }
      onProgress(bytesReceived / bytes.byteLength);
    }

    // verified: it restarts into the new firmware
    while (true) {
      const response = await next();
      if (response.type == "status" && response.status == "restarting") {
        break;
      }
    }
    didFinish = true;
  } finally {
    signal?.removeEventListener("abort", onAbort);
    if (!didFinish && !abortController.signal.aborted) {
      abortController.abort();
    }
    if (!didFinish) {
      // (it may be gone: don't wait)
      try {
        await send(createOtaCancelMessage());
      } catch {}
    }
  }
}
