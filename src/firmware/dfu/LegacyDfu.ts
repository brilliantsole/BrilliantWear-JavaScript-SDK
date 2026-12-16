import { createConsole } from "../../utils/Console.ts";
import type {
  DfuImage,
  DfuImageType,
  DfuProgressCallback,
  DfuTransport,
} from "./DfuTypes.ts";
import { concatBytes, DfuNotificationQueue, uint32ToBytes } from "./DfuUtils.ts";

const _console = createConsole("LegacyDfu", { log: false });

// nRF5 SDK 11 "DFU over BLE" (also used by the Adafruit nRF52 bootloader)
const OpCode = {
  startDfu: 0x01,
  initDfuParameters: 0x02,
  receiveFirmwareImage: 0x03,
  validateFirmware: 0x04,
  activateAndReset: 0x05,
  reset: 0x06,
  packetReceiptNotificationRequest: 0x08,
  response: 0x10,
  packetReceiptNotification: 0x11,
} as const;

const ImageTypeCodes: { [imageType in DfuImageType]: number } = {
  softdevice: 0x01,
  bootloader: 0x02,
  softdevice_bootloader: 0x03,
  application: 0x04,
};

const StatusCodes: { [code: number]: string } = {
  0x01: "success",
  0x02: "invalid state",
  0x03: "not supported",
  0x04: "data size exceeds limit",
  0x05: "CRC error (init packet doesn't match the firmware)",
  0x06: "operation failed",
};

export class LegacyDfuError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
    this.name = "LegacyDfuError";
  }
}

/** written to the app's control point to reboot into the bootloader ("start dfu" + "application") */
export const LegacyDfuEnterBootloaderCommand = Uint8Array.from([
  OpCode.startDfu,
  ImageTypeCodes.application,
]);

/** the "DFU Version" characteristic: 1 means it's the app (Bluefruit's BLEDfu), >= 5 means it's the bootloader */
export const LegacyDfuAppVersion = 0x0001;

export interface LegacyDfuOptions {
  onProgress?: DfuProgressCallback;
  /** wait for a "packet receipt notification" every this many packets (flow control) */
  packetReceiptNotificationInterval?: number;
  signal?: AbortSignal;
}

export async function performLegacyDfu(
  transport: DfuTransport,
  image: DfuImage,
  options: LegacyDfuOptions = {},
) {
  const { onProgress, packetReceiptNotificationInterval = 10, signal } =
    options;
  const queue = new DfuNotificationQueue();

  transport.onControl = (dataView) => queue.push(dataView);
  transport.onDisconnect = () =>
    queue.rejectAll(new LegacyDfuError("bootloader disconnected"));

  // the legacy bootloader doesn't negotiate a bigger MTU
  transport.packetSize = 20;

  const assertNotAborted = () => {
    if (signal?.aborted) {
      throw new LegacyDfuError("DFU aborted");
    }
  };

  const waitForResponse = async (opCode: number, timeout = 10_000) => {
    const response = await queue.next(
      (dataView) =>
        dataView.byteLength >= 3 &&
        dataView.getUint8(0) == OpCode.response &&
        dataView.getUint8(1) == opCode,
      timeout,
      `response to opcode 0x${opCode.toString(16)}`,
    );
    const status = response.getUint8(2);
    if (status != 0x01) {
      throw new LegacyDfuError(
        `DFU opcode 0x${opCode.toString(16)} failed: ${StatusCodes[status] ?? `status 0x${status.toString(16)}`}`,
        status,
      );
    }
  };
  /** start waiting before writing, so a fast response isn't missed */
  const writeControlAndWait = async (
    command: Uint8Array,
    afterWrite?: () => Promise<void>,
    timeout?: number,
  ) => {
    assertNotAborted();
    const responsePromise = waitForResponse(command[0], timeout);
    responsePromise.catch(() => {});
    _console.log("command", Array.from(command));
    await transport.writeControl(command);
    await afterWrite?.();
    await responsePromise;
  };
  const writePacketChunks = async (data: Uint8Array) => {
    for (let offset = 0; offset < data.length; offset += transport.packetSize) {
      await transport.writePacket(
        data.subarray(offset, offset + transport.packetSize),
      );
    }
  };

  const firmware = image.bin;
  const totalBytes = firmware.length;

  _console.log("starting legacy dfu", {
    imageType: image.type,
    binLength: firmware.length,
    datLength: image.dat.length,
  });

  // START DFU + image sizes [softdevice, bootloader, application]
  let sizes: number[];
  switch (image.type) {
    case "softdevice":
      sizes = [totalBytes, 0, 0];
      break;
    case "bootloader":
      sizes = [0, totalBytes, 0];
      break;
    case "softdevice_bootloader":
      if (image.softdeviceSize == undefined || image.bootloaderSize == undefined) {
        throw new LegacyDfuError(
          "softdevice_bootloader image is missing sd_size/bl_size in its manifest",
        );
      }
      sizes = [image.softdeviceSize, image.bootloaderSize, 0];
      break;
    case "application":
      sizes = [0, 0, totalBytes];
      break;
  }
  await writeControlAndWait(
    Uint8Array.from([OpCode.startDfu, ImageTypeCodes[image.type]]),
    () => transport.writePacket(concatBytes(...sizes.map(uint32ToBytes))),
    // the bootloader erases flash before responding
    60_000,
  );
  _console.log("started dfu");

  // INIT PACKET
  assertNotAborted();
  await transport.writeControl(
    Uint8Array.from([OpCode.initDfuParameters, 0x00]),
  );
  await writePacketChunks(image.dat);
  await writeControlAndWait(Uint8Array.from([OpCode.initDfuParameters, 0x01]));
  _console.log("sent init packet");

  // PACKET RECEIPT NOTIFICATIONS
  const prn = Math.max(0, Math.min(packetReceiptNotificationInterval, 0xffff));
  await transport.writeControl(
    Uint8Array.from([
      OpCode.packetReceiptNotificationRequest,
      prn & 0xff,
      (prn >> 8) & 0xff,
    ]),
  );

  // FIRMWARE
  const receivedPromise = waitForResponse(
    OpCode.receiveFirmwareImage,
    // generous - covers the whole transfer
    Math.max(60_000, totalBytes * 10),
  );
  receivedPromise.catch(() => {});
  await transport.writeControl(Uint8Array.from([OpCode.receiveFirmwareImage]));

  let packetCount = 0;
  let lastProgressBytes = -1;
  for (let offset = 0; offset < totalBytes; ) {
    assertNotAborted();
    const end = Math.min(offset + transport.packetSize, totalBytes);
    await transport.writePacket(firmware.subarray(offset, end));
    offset = end;
    packetCount++;

    if (prn > 0 && packetCount % prn == 0 && offset < totalBytes) {
      const notification = await queue.next(
        (dataView) =>
          dataView.byteLength >= 5 &&
          dataView.getUint8(0) == OpCode.packetReceiptNotification,
        10_000,
        "packet receipt notification",
      );
      const bytesReceived = notification.getUint32(1, true);
      if (bytesReceived != offset) {
        throw new LegacyDfuError(
          `bootloader received ${bytesReceived} bytes, expected ${offset}`,
        );
      }
    }

    if (offset == totalBytes || offset - lastProgressBytes >= 1024) {
      lastProgressBytes = offset;
      onProgress?.({
        progress: offset / totalBytes,
        bytesSent: offset,
        totalBytes,
      });
    }
  }
  await receivedPromise;
  _console.log("firmware received");

  // VALIDATE
  await writeControlAndWait(
    Uint8Array.from([OpCode.validateFirmware]),
    undefined,
    30_000,
  );
  _console.log("firmware validated");

  // ACTIVATE (the bootloader resets, so the write may fail)
  try {
    await transport.writeControl(Uint8Array.from([OpCode.activateAndReset]));
  } catch (error) {
    _console.log("activate write error (expected if it reset quickly)", error);
  }
  _console.log("legacy dfu complete");
}
