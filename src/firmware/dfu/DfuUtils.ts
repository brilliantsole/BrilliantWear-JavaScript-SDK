import { createConsole } from "../../utils/Console.ts";

const _console = createConsole("DfuUtils", { log: false });

// CRC32 (zlib/IEEE), used by Nordic Secure DFU
const crc32Table = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

/** pass a previous crc to continue it */
export function crc32(data: Uint8Array, crc = 0) {
  crc = ~crc >>> 0;
  for (let i = 0; i < data.length; i++) {
    crc = crc32Table[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return ~crc >>> 0;
}

export function wait(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export function uint32ToBytes(value: number) {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value, true);
  return bytes;
}

export function concatBytes(...arrays: Uint8Array[]) {
  const length = arrays.reduce((sum, array) => sum + array.length, 0);
  const bytes = new Uint8Array(length);
  let offset = 0;
  arrays.forEach((array) => {
    bytes.set(array, offset);
    offset += array.length;
  });
  return bytes;
}

/** "aa:bb:cc:dd:ee:ff" + 1 => "aa:bb:cc:dd:ef:00" (the secure bootloader advertises at the app's address + 1) */
export function incrementBluetoothAddress(address: string, amount = 1) {
  const hex = address.replaceAll(":", "").replaceAll("-", "");
  if (!/^[0-9a-fA-F]{12}$/.test(hex)) {
    return undefined;
  }
  const value = (BigInt("0x" + hex) + BigInt(amount)) & 0xffffffffffffn;
  return value
    .toString(16)
    .padStart(12, "0")
    .match(/.{2}/g)!
    .join(":");
}

export function normalizeBluetoothAddress(address?: string) {
  if (!address) {
    return undefined;
  }
  const hex = address.replaceAll(":", "").replaceAll("-", "").toLowerCase();
  return /^[0-9a-f]{12}$/.test(hex) && hex != "000000000000" ? hex : undefined;
}

/**
 * Holds control point notifications until something waits for them.
 * Waiting rejects if the transport disconnects or the timeout passes.
 */
export class DfuNotificationQueue {
  #buffer: DataView[] = [];
  #waiters: {
    predicate: (dataView: DataView) => boolean;
    resolve: (dataView: DataView) => void;
    reject: (error: Error) => void;
    timeoutId: ReturnType<typeof setTimeout>;
  }[] = [];

  push(dataView: DataView) {
    // copy, since some platforms reuse the buffer
    dataView = new DataView(
      dataView.buffer.slice(
        dataView.byteOffset,
        dataView.byteOffset + dataView.byteLength,
      ),
    );
    _console.log("notification", Array.from(new Uint8Array(dataView.buffer)));
    const index = this.#waiters.findIndex((waiter) =>
      waiter.predicate(dataView),
    );
    if (index >= 0) {
      const [waiter] = this.#waiters.splice(index, 1);
      clearTimeout(waiter.timeoutId);
      waiter.resolve(dataView);
      return;
    }
    this.#buffer.push(dataView);
    if (this.#buffer.length > 64) {
      this.#buffer.shift();
    }
  }

  next(
    predicate: (dataView: DataView) => boolean,
    timeout = 10_000,
    description = "response",
  ) {
    const index = this.#buffer.findIndex(predicate);
    if (index >= 0) {
      const [dataView] = this.#buffer.splice(index, 1);
      return Promise.resolve(dataView);
    }
    return new Promise<DataView>((resolve, reject) => {
      const waiter = {
        predicate,
        resolve,
        reject,
        timeoutId: setTimeout(() => {
          this.#waiters.splice(this.#waiters.indexOf(waiter), 1);
          reject(new Error(`timed out waiting for DFU ${description}`));
        }, timeout),
      };
      this.#waiters.push(waiter);
    });
  }

  /** drop buffered notifications */
  clear() {
    this.#buffer.length = 0;
  }

  rejectAll(error: Error) {
    this.#buffer.length = 0;
    this.#waiters.splice(0).forEach((waiter) => {
      clearTimeout(waiter.timeoutId);
      waiter.reject(error);
    });
  }
}

/** for the browser, where requestDevice needs a user gesture */
export function isMissingUserGestureError(error: any) {
  const name = error?.name ?? "";
  const message = String(error?.message ?? "");
  return (
    name == "SecurityError" ||
    /user gesture|user activation|transient activation/i.test(message)
  );
}
