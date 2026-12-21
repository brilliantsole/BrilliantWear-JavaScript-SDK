import BaseScanner from "./BaseScanner.ts";
import { createLogger } from "../utils/Logger.ts";
import Device from "../Device.ts";
import type { ConnectionManager } from "../connection/ConnectionManager.ts";
import { Singleton } from "../utils/TypeScriptUtils.ts";

const logger = createLogger("NullScanner", { log: false });

@Singleton
class NullScanner extends BaseScanner {
  static readonly shared: NullScanner;

  constructor() {
    // (not one of the ScannerManager's scanners)
    super(false);
  }

  readonly connectionType = "none";

  // SCANNING
  get isScanning() {
    return false;
  }

  // AVAILABILITY
  get isScanningAvailable() {
    return false;
  }

  // RESET
  get canReset() {
    return false;
  }

  // DEVICES
  #devices: { [bluetoothId: string]: Device } = {};
  get devices() {
    return this.#devices;
  }

  // CONNECTION
  /** (never called: this scanner finds no devices to connect to) */
  _createConnectionManager(bluetoothId: string): ConnectionManager {
    throw new Error(`no scanner is available to connect to ${bluetoothId}`);
  }
}

export default NullScanner.shared;
