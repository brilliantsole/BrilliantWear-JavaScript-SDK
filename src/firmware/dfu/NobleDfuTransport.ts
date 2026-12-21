import { createLogger } from "../../utils/Logger.ts";
import { dfuBluetoothUUIDs } from "../../connection/bluetooth/bluetoothUUIDs.ts";
import type {
  DfuTransport,
  DfuType,
} from "./DfuTypes.ts";
import { normalizeBluetoothAddress, wait } from "./DfuUtils.ts";
import type * as Noble from "@stoprocent/noble";
import type NobleInstance from "@stoprocent/noble";
import { loadOptionalPackage } from "../../utils/optionalPackages.ts";
import os from "os";

// noble's uuid filtering is unreliable on linux, but on macOS it's needed (and addresses aren't exposed)
const isLinux = os.platform() == "linux";

const logger = createLogger("NobleDfuTransport", { log: false });

/** noble uses lowercase uuids without dashes, and 16-bit uuids as 4 characters */
function toNobleUUID(uuid: string) {
  uuid = uuid.toLowerCase().replaceAll("-", "");
  if (/^0000[0-9a-f]{4}00001000800000805f9b34fb$/.test(uuid)) {
    return uuid.slice(4, 8);
  }
  return uuid;
}

/**
 * The SDK's Bluetooth scanner, so it can be paused while scanning for the bootloader. Passed in (by nobleAdapter)
 * rather than imported, so this doesn't import the scanners
 */
export interface NobleDfuScanner {
  readonly isScanning: boolean;
  startScan(): unknown;
  stopScan(): unknown;
}

export interface NobleDfuTransportOptions {
  type: DfuType;
  /** connect to this peripheral directly (legacy DFU bootloaders keep the app's address) */
  peripheral?: Noble.Peripheral;
  /** otherwise scan for a bootloader, preferring this address (the secure bootloader uses the app's address + 1) */
  expectedAddress?: string;
  /** or match a discovered peripheral yourself */
  match?: (peripheral: Noble.Peripheral) => boolean;
  scanTimeout?: number;
  /** the noble instance to scan with (the app's, if it isn't noble's default: see nobleAdapter) */
  noble?: typeof NobleInstance;
  /** paused while scanning for the bootloader, then resumed */
  scanner?: NobleDfuScanner;
  packetSize?: number;
  /** called before connecting/after disconnecting, e.g. so a connection manager can ignore the peripheral meanwhile */
  onWillConnect?: () => void;
  onDidDisconnect?: () => void;
}

class NobleDfuTransport implements DfuTransport {
  readonly type: DfuType;
  packetSize: number;
  onControl?: (dataView: DataView) => void;
  onDisconnect?: () => void;

  #options: NobleDfuTransportOptions;
  #peripheral?: Noble.Peripheral;
  #control?: Noble.Characteristic;
  #packet?: Noble.Characteristic;

  constructor(options: NobleDfuTransportOptions) {
    this.#options = options;
    this.type = options.type;
    this.#peripheral = options.peripheral;
    this.packetSize = options.packetSize ?? 20;
  }

  get #uuids() {
    const uuids = dfuBluetoothUUIDs[this.type];
    return {
      service: toNobleUUID(uuids.service),
      control: toNobleUUID(uuids.control),
      packet: toNobleUUID(uuids.packet),
    };
  }

  get hasDevice() {
    return Boolean(this.#peripheral);
  }
  get isConnected() {
    return this.#peripheral?.state == "connected" && Boolean(this.#control);
  }

  #isBootloader(peripheral: Noble.Peripheral) {
    if (this.#options.match) {
      return this.#options.match(peripheral);
    }
    const expectedAddress = normalizeBluetoothAddress(
      this.#options.expectedAddress,
    );
    const address = normalizeBluetoothAddress(peripheral.address);
    if (expectedAddress && address) {
      return address == expectedAddress;
    }
    // macOS doesn't expose addresses
    const { advertisement } = peripheral;
    const serviceUuids = (advertisement?.serviceUuids ?? []).map(toNobleUUID);
    const localName = advertisement?.localName ?? "";
    return (
      serviceUuids.includes(this.#uuids.service) ||
      (this.type == "dfu" ? localName == "DfuTarg" : localName == "AdaDFU")
    );
  }

  /** scan for the bootloader */
  async requestDevice() {
    const { scanTimeout = 20_000 } = this.#options;
    const { scanner } = this.#options;
    const wasScanning = scanner?.isScanning;
    if (wasScanning) {
      scanner?.stopScan();
    }
    logger.log("scanning for bootloader...");
    const noble =
      this.#options.noble ?? loadOptionalPackage<typeof NobleInstance>("@stoprocent/noble", "Bluetooth");
    try {
      this.#peripheral = await new Promise<Noble.Peripheral>(
        (resolve, reject) => {
          const timeoutId = setTimeout(() => {
            noble.removeListener("discover", onDiscover);
            reject(Error("bootloader not found"));
          }, scanTimeout);
          const onDiscover = (peripheral: Noble.Peripheral) => {
            if (!this.#isBootloader(peripheral)) {
              return;
            }
            logger.log("found bootloader", peripheral.id, peripheral.address);
            clearTimeout(timeoutId);
            noble.removeListener("discover", onDiscover);
            resolve(peripheral);
          };
          noble.on("discover", onDiscover);
          noble
            .startScanningAsync(isLinux ? [] : [this.#uuids.service], true)
            .catch(reject);
        },
      );
    } finally {
      await noble.stopScanningAsync().catch(() => {});
      if (wasScanning) {
        scanner?.startScan();
      }
    }
  }

  #onData = (data: Buffer, isNotification: boolean) => {
    this.onControl?.(
      new DataView(data.buffer.slice(data.byteOffset, data.byteOffset + data.length)),
    );
  };
  #onPeripheralDisconnect = () => {
    logger.log("bootloader disconnected");
    this.#cleanup();
    this.#options.onDidDisconnect?.();
    this.onDisconnect?.();
  };
  #cleanup() {
    this.#control?.removeListener("data", this.#onData);
    this.#peripheral?.removeListener("disconnect", this.#onPeripheralDisconnect);
    this.#control = undefined;
    this.#packet = undefined;
  }

  async connect(attempts = 5) {
    if (!this.#peripheral) {
      await this.requestDevice();
    }
    const peripheral = this.#peripheral!;
    this.#options.onWillConnect?.();

    let lastError: any;
    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        logger.log(`connecting to bootloader (attempt ${attempt + 1})...`);
        if (peripheral.state != "connected") {
          await peripheral.connectAsync();
        }
        // discovering everything is the most reliable across platforms
        const { characteristics } =
          await peripheral.discoverAllServicesAndCharacteristicsAsync();
        const find = (uuid: string) =>
          characteristics.find(
            (characteristic: Noble.Characteristic) =>
            toNobleUUID(characteristic.uuid) == uuid,
          );
        const control = find(this.#uuids.control);
        const packet = find(this.#uuids.packet);
        if (!control || !packet) {
          throw Error(
            "bootloader DFU characteristics not found (it may still be running the app)",
          );
        }
        this.#control = control;
        this.#packet = packet;
        peripheral.once("disconnect", this.#onPeripheralDisconnect);
        control.on("data", this.#onData);
        await control.subscribeAsync();
        if (this.type == "dfu" && peripheral.mtu) {
          this.packetSize = Math.max(20, peripheral.mtu - 3);
        }
        logger.log("connected to bootloader", { packetSize: this.packetSize });
        return;
      } catch (error) {
        lastError = error;
        logger.warn("failed to connect to bootloader", error);
        this.#cleanup();
        await peripheral.disconnectAsync().catch(() => {});
        await wait(1000);
      }
    }
    this.#options.onDidDisconnect?.();
    throw lastError;
  }

  async disconnect() {
    const peripheral = this.#peripheral;
    if (peripheral?.state == "connected") {
      // the disconnect listener cleans up
      await peripheral.disconnectAsync();
    } else {
      this.#cleanup();
    }
  }

  async writeControl(data: Uint8Array) {
    if (!this.#control) {
      throw Error("not connected to bootloader");
    }
    await this.#control.writeAsync(Buffer.from(data), false);
  }
  async writePacket(data: Uint8Array) {
    if (!this.#packet) {
      throw Error("not connected to bootloader");
    }
    await this.#packet.writeAsync(Buffer.from(data), true);
  }
}

export default NobleDfuTransport;
