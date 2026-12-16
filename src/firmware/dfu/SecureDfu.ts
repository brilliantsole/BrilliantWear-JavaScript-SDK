import { createConsole } from "../../utils/Console.ts";
import type {
  DfuImage,
  DfuProgressCallback,
  DfuTransport,
} from "./DfuTypes.ts";
import {
  concatBytes,
  crc32,
  DfuNotificationQueue,
  uint32ToBytes,
  wait,
} from "./DfuUtils.ts";

const _console = createConsole("SecureDfu", { log: false });

// https://docs.nordicsemi.com/bundle/sdk_nrf5_v17.1.0/page/lib_dfu_transport.html
const OpCode = {
  create: 0x01,
  setPrn: 0x02,
  calculateChecksum: 0x03,
  execute: 0x04,
  select: 0x06,
  response: 0x60,
} as const;

const ObjectType = {
  command: 0x01,
  data: 0x02,
} as const;

const ResultCodes: { [code: number]: string } = {
  0x00: "invalid opcode",
  0x01: "success",
  0x02: "opcode not supported",
  0x03: "invalid parameter",
  0x04: "insufficient resources",
  0x05: "invalid object",
  0x07: "unsupported type",
  0x08: "operation not permitted",
  0x0a: "operation failed",
  0x0b: "extended error",
};
const ExtendedErrors: { [code: number]: string } = {
  0x00: "no error",
  0x01: "invalid error code",
  0x02: "wrong command format",
  0x03: "unknown command",
  0x04: "init command invalid",
  0x05: "firmware version failure (the device may already have a newer version)",
  0x06: "hardware version failure (package is for different hardware)",
  0x07: "softdevice version failure (package needs a different SoftDevice)",
  0x08: "signature missing (package isn't signed)",
  0x09: "wrong hash type",
  0x0a: "hash failed",
  0x0b: "wrong signature type",
  0x0c: "verification failed (package wasn't signed with this device's key)",
  0x0d: "insufficient space",
};

export class SecureDfuError extends Error {
  constructor(
    message: string,
    public resultCode?: number,
    public extendedError?: number,
  ) {
    super(message);
    this.name = "SecureDfuError";
  }
}

/** packet sizes to fall back to if writes fail (e.g. the MTU is smaller than we hoped) */
const PacketSizes = [244, 182, 128, 64, 20];

export interface SecureDfuOptions {
  onProgress?: DfuProgressCallback;
  /** how many times to retry an object that doesn't arrive intact */
  maxRetries?: number;
  /**
   * Flow control: wait for a "packet receipt notification" from the bootloader every this many packets.
   * Without it, the bootloader drops packets when they arrive faster than it can store them
   * (packet writes don't wait for it). Lowered automatically if packets still get dropped. 0 disables it.
   * Defaults to 12, like nRF Connect.
   */
  packetReceiptNotificationInterval?: number;
  /**
   * Milliseconds to wait after creating each data object, before sending its data, so the bootloader can
   * prepare its flash - otherwise it can drop the first packets. Defaults to 300, like nRF Connect.
   * Raised automatically if packets still get dropped.
   */
  dataObjectPreparationDelay?: number;
  signal?: AbortSignal;
}

/** packet receipt notification intervals to fall back to if packets get dropped */
const PacketReceiptNotificationIntervals = [12, 4, 1];
export const DefaultPacketReceiptNotificationInterval =
  PacketReceiptNotificationIntervals[0];
export const DefaultDataObjectPreparationDelay = 300;

export async function performSecureDfu(
  transport: DfuTransport,
  image: DfuImage,
  options: SecureDfuOptions = {},
) {
  const {
    onProgress,
    maxRetries = 6,
    packetReceiptNotificationInterval = DefaultPacketReceiptNotificationInterval,
    signal,
  } = options;
  let dataObjectPreparationDelay = Math.max(
    0,
    options.dataObjectPreparationDelay ?? DefaultDataObjectPreparationDelay,
  );
  const queue = new DfuNotificationQueue();

  transport.onControl = (dataView) => queue.push(dataView);
  transport.onDisconnect = () =>
    queue.rejectAll(new SecureDfuError("bootloader disconnected"));

  const assertNotAborted = () => {
    if (signal?.aborted) {
      throw new SecureDfuError("DFU aborted");
    }
  };

  const sendCommand = async (
    command: Uint8Array,
    timeout = 10_000,
  ): Promise<DataView> => {
    assertNotAborted();
    const opCode = command[0];
    const responsePromise = queue.next(
      (dataView) =>
        dataView.byteLength >= 3 &&
        dataView.getUint8(0) == OpCode.response &&
        dataView.getUint8(1) == opCode,
      timeout,
      `response to opcode 0x${opCode.toString(16)}`,
    );
    responsePromise.catch(() => {}); // handled below
    _console.log("command", Array.from(command));
    await transport.writeControl(command);
    const response = await responsePromise;
    const result = response.getUint8(2);
    if (result != 0x01) {
      const extendedError =
        result == 0x0b && response.byteLength > 3
          ? response.getUint8(3)
          : undefined;
      const description =
        extendedError != undefined
          ? (ExtendedErrors[extendedError] ??
            `extended error 0x${extendedError.toString(16)}`)
          : (ResultCodes[result] ?? `error 0x${result.toString(16)}`);
      throw new SecureDfuError(
        `DFU opcode 0x${opCode.toString(16)} failed: ${description}`,
        result,
        extendedError,
      );
    }
    return response;
  };

  const select = async (objectType: number) => {
    const response = await sendCommand(
      Uint8Array.from([OpCode.select, objectType]),
    );
    return {
      maxSize: response.getUint32(3, true),
      offset: response.getUint32(7, true),
      crc: response.getUint32(11, true),
    };
  };
  const create = (objectType: number, size: number) =>
    sendCommand(
      concatBytes(
        Uint8Array.from([OpCode.create, objectType]),
        uint32ToBytes(size),
      ),
    );
  const calculateChecksum = async () => {
    const response = await sendCommand(
      Uint8Array.from([OpCode.calculateChecksum]),
    );
    return {
      offset: response.getUint32(3, true),
      crc: response.getUint32(7, true),
    };
  };
  const execute = (timeout?: number) =>
    sendCommand(Uint8Array.from([OpCode.execute]), timeout);

  let packetSizeIndex = PacketSizes.findIndex(
    (packetSize) => packetSize <= transport.packetSize,
  );
  if (packetSizeIndex < 0) {
    packetSizeIndex = PacketSizes.length - 1;
  }
  const lowerPacketSize = () => {
    if (packetSizeIndex < PacketSizes.length - 1) {
      packetSizeIndex++;
      transport.packetSize = PacketSizes[packetSizeIndex];
      _console.log(`lowered packet size to ${transport.packetSize}`);
      return true;
    }
    return false;
  };
  transport.packetSize = Math.min(
    transport.packetSize,
    PacketSizes[packetSizeIndex],
  );

  // FLOW CONTROL

  let prn = Math.max(0, Math.min(packetReceiptNotificationInterval, 0xffff));
  const setPrn = () =>
    sendCommand(
      Uint8Array.from([OpCode.setPrn, prn & 0xff, (prn >> 8) & 0xff]),
    );
  /** wait for the bootloader to (slow us down and) report what it received - returns undefined if it never comes */
  const waitForPrn = async () => {
    try {
      const notification = await queue.next(
        (dataView) =>
          dataView.byteLength >= 11 &&
          dataView.getUint8(0) == OpCode.response &&
          dataView.getUint8(1) == OpCode.calculateChecksum,
        3000,
        "packet receipt notification",
      );
      return {
        offset: notification.getUint32(3, true),
        crc: notification.getUint32(7, true),
      };
    } catch (error) {
      if (!transport.isConnected) {
        throw error;
      }
      // the bootloader didn't get all the packets, so it never reached the count
      return undefined;
    }
  };
  /** more frequent flow control, for when the bootloader drops packets */
  const lowerPrn = async () => {
    const nextPrn = PacketReceiptNotificationIntervals.find(
      (interval) => interval < prn || prn == 0,
    );
    if (nextPrn == undefined || nextPrn == prn) {
      return false;
    }
    prn = nextPrn;
    _console.log(`packet receipt notification interval lowered to ${prn}`);
    await setPrn();
    return true;
  };

  class TransferError extends SecureDfuError {
    constructor(
      message: string,
      /** how much of the object the bootloader got, if known */
      public receivedOffset?: number,
      public didWriteFail = false,
    ) {
      super(message);
    }
  }

  /** sends the object's bytes (with flow control), then checks the device's offset and crc against what's expected */
  const sendObject = async (
    objectType: number,
    data: Uint8Array,
    start: number,
    end: number,
  ) => {
    const expectedCrc = crc32(data.subarray(0, end));
    let failures = 0;
    for (let attempt = 1; ; attempt++) {
      await create(objectType, end - start);
      if (objectType == ObjectType.data && dataObjectPreparationDelay > 0) {
        await wait(dataObjectPreparationDelay);
      }
      const packetSize = transport.packetSize;
      let error: any;
      try {
        let packetCount = 0;
        for (let offset = start; offset < end; ) {
          assertNotAborted();
          const packetEnd = Math.min(offset + packetSize, end);
          try {
            await transport.writePacket(data.subarray(offset, packetEnd));
          } catch (writeError: any) {
            throw new TransferError(
              `packet write failed: ${writeError?.message ?? writeError}`,
              undefined,
              true,
            );
          }
          offset = packetEnd;
          packetCount++;

          // the bootloader's packet receipt counter restarts with each object
          if (prn > 0 && packetCount % prn == 0) {
            const receipt = await waitForPrn();
            if (!receipt || receipt.offset != offset) {
              throw new TransferError(
                receipt
                  ? `bootloader received up to ${receipt.offset}, expected ${offset}`
                  : `no packet receipt notification at ${offset}`,
                receipt?.offset,
              );
            }
          }
        }
        const checksum = await calculateChecksum();
        if (checksum.offset == end && checksum.crc == expectedCrc) {
          return;
        }
        throw new TransferError(
          `checksum mismatch (offset ${checksum.offset}/${end}, crc ${checksum.crc}/${expectedCrc})`,
          checksum.offset,
        );
      } catch (_error) {
        error = _error;
        if (!transport.isConnected || signal?.aborted) {
          throw error;
        }
        if (!(error instanceof TransferError)) {
          throw error;
        }
      }
      _console.warn(
        `object transfer failed (attempt ${attempt}, packet size ${packetSize}, prn ${prn})`,
        error,
      );

      // let any late notifications arrive, then forget them
      await wait(300);
      queue.clear();

      const { receivedOffset, didWriteFail } = error as TransferError;
      if (didWriteFail) {
        // probably bigger than the MTU - lower it without using up a retry
        if (lowerPacketSize()) {
          continue;
        }
      } else if (
        receivedOffset == undefined ||
        (receivedOffset < end && (receivedOffset - start) % packetSize == 0)
      ) {
        // whole packets went missing: the bootloader couldn't keep up, so slow down
        if (dataObjectPreparationDelay < DefaultDataObjectPreparationDelay) {
          dataObjectPreparationDelay = DefaultDataObjectPreparationDelay;
          _console.log(
            `data object preparation delay raised to ${dataObjectPreparationDelay}ms`,
          );
        }
        if (!(await lowerPrn())) {
          lowerPacketSize();
        }
      } else {
        // partial packets or corrupted data: writes may be truncated to the MTU
        lowerPacketSize();
      }

      failures++;
      if (failures > maxRetries) {
        throw error;
      }
    }
  };

  _console.log("starting secure dfu", {
    imageType: image.type,
    binLength: image.bin.length,
    datLength: image.dat.length,
  });

  // flow control (and early detection of dropped packets)
  await setPrn();

  // INIT PACKET (always resent - this also resets any previous progress if it's a different package)
  const commandObject = await select(ObjectType.command);
  _console.log("command object", commandObject);
  if (image.dat.length > commandObject.maxSize) {
    throw new SecureDfuError(
      `init packet is too big (${image.dat.length} > ${commandObject.maxSize})`,
    );
  }
  await sendObject(ObjectType.command, image.dat, 0, image.dat.length);
  await execute();
  _console.log("sent init packet");

  // FIRMWARE
  const firmware = image.bin;
  const totalBytes = firmware.length;
  const dataObject = await select(ObjectType.data);
  _console.log("data object", dataObject);
  const { maxSize } = dataObject;

  // resume from the last executed object if the device already has some of this firmware
  let start = 0;
  if (
    dataObject.offset > 0 &&
    dataObject.offset <= totalBytes &&
    crc32(firmware.subarray(0, dataObject.offset)) == dataObject.crc
  ) {
    start = dataObject.offset - (dataObject.offset % maxSize);
    if (dataObject.offset % maxSize == 0 || dataObject.offset == totalBytes) {
      // the last object was fully sent - it may still need to be executed
      start = dataObject.offset;
      if (start > 0) {
        try {
          await execute();
        } catch (error) {
          // already executed
          _console.log("resume execute", error);
        }
      }
    }
    _console.log(`resuming from ${start}`);
  }

  onProgress?.({ progress: start / totalBytes, bytesSent: start, totalBytes });

  for (let objectStart = start; objectStart < totalBytes; ) {
    const objectEnd = Math.min(objectStart + maxSize, totalBytes);
    await sendObject(ObjectType.data, firmware, objectStart, objectEnd);
    const isLastObject = objectEnd == totalBytes;
    if (isLastObject) {
      // the bootloader validates the whole image (signature etc.) before responding, then resets
      try {
        await execute(30_000);
      } catch (error: any) {
        if (
          error instanceof SecureDfuError &&
          error.resultCode == undefined &&
          !transport.isConnected
        ) {
          _console.warn(
            "bootloader disconnected while executing the last object - assuming it reset into the new firmware",
          );
        } else {
          throw error;
        }
      }
    } else {
      await execute();
    }
    objectStart = objectEnd;
    onProgress?.({
      progress: objectEnd / totalBytes,
      bytesSent: objectEnd,
      totalBytes,
    });
  }

  _console.log("secure dfu complete");
}
