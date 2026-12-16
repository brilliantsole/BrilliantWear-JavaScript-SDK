import { createConsole } from "../../utils/Console.ts";
import { dfuBluetoothUUIDs } from "../../connection/bluetooth/bluetoothUUIDs.ts";
import type {
  DfuTransport,
  DfuType,
} from "./DfuTypes.ts";
import { wait } from "./DfuUtils.ts";
import { isInBrowser } from "../../utils/environment.ts";

const _console = createConsole("WebBluetoothDfuTransport", { log: false });

type WebBluetoothLike = {
  requestDevice(options: RequestDeviceOptions): Promise<BluetoothDevice>;
};

export interface WebBluetoothDfuTransportOptions {
  type: DfuType;
  /** navigator.bluetooth (or the "webbluetooth" package's bluetooth in Node.js) */
  bluetooth: WebBluetoothLike;
  /**
   * the bootloader's BluetoothDevice, if already known.
   * Legacy DFU bootloaders keep the app's address, so this can be the app's device.
   * Secure DFU bootloaders use a different address, so it's chosen with requestDevice()
   */
  device?: BluetoothDevice;
  /** extra requestDevice filters */
  filters?: BluetoothLEScanFilter[];
  packetSize?: number;
}

class WebBluetoothDfuTransport implements DfuTransport {
  readonly type: DfuType;
  packetSize: number;
  onControl?: (dataView: DataView) => void;
  onDisconnect?: () => void;

  #bluetooth: WebBluetoothLike;
  #device?: BluetoothDevice;
  #filters?: BluetoothLEScanFilter[];
  #control?: BluetoothRemoteGATTCharacteristic;
  #packet?: BluetoothRemoteGATTCharacteristic;

  constructor(options: WebBluetoothDfuTransportOptions) {
    this.type = options.type;
    this.#bluetooth = options.bluetooth;
    this.#device = options.device;
    this.#filters = options.filters;
    this.packetSize = options.packetSize ?? (this.type == "dfu" ? 244 : 20);
  }

  get #uuids() {
    return dfuBluetoothUUIDs[this.type];
  }

  get device() {
    return this.#device;
  }
  get hasDevice() {
    return Boolean(this.#device);
  }
  get requestDeviceNeedsUserGesture() {
    return isInBrowser;
  }
  get isConnected() {
    return Boolean(this.#device?.gatt?.connected);
  }

  /** Shows the chooser. Needs a user gesture in the browser. The bootloader can show up in the chooser after it opens. */
  async requestDevice() {
    const filters: BluetoothLEScanFilter[] = [
      { services: [this.#uuids.service] },
      ...(this.type == "dfu" ? [{ name: "DfuTarg" }] : [{ name: "AdaDFU" }]),
      ...(this.#filters ?? []),
    ];
    _console.log("requesting bootloader device", filters);
    this.#device = await this.#bluetooth.requestDevice({
      filters,
      optionalServices: [this.#uuids.service],
    });
    _console.log("got bootloader device", this.#device);
  }

  #onCharacteristicValueChanged = (event: Event) => {
    const characteristic = event.target as BluetoothRemoteGATTCharacteristic;
    if (characteristic.value) {
      this.onControl?.(characteristic.value);
    }
  };
  #onGattServerDisconnected = () => {
    _console.log("bootloader disconnected");
    this.#cleanup();
    this.onDisconnect?.();
  };
  #cleanup() {
    this.#control?.removeEventListener(
      "characteristicvaluechanged",
      this.#onCharacteristicValueChanged,
    );
    this.#device?.removeEventListener(
      "gattserverdisconnected",
      this.#onGattServerDisconnected,
    );
    this.#control = undefined;
    this.#packet = undefined;
  }

  async connect(attempts = 5) {
    if (!this.#device) {
      await this.requestDevice();
    }
    const device = this.#device!;

    let lastError: any;
    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        _console.log(`connecting to bootloader (attempt ${attempt + 1})...`);
        const server = await device.gatt!.connect();
        const service = await server.getPrimaryService(this.#uuids.service);
        this.#control = await service.getCharacteristic(this.#uuids.control);
        this.#packet = await service.getCharacteristic(this.#uuids.packet);
        device.addEventListener(
          "gattserverdisconnected",
          this.#onGattServerDisconnected,
        );
        this.#control.addEventListener(
          "characteristicvaluechanged",
          this.#onCharacteristicValueChanged,
        );
        await this.#control.startNotifications();
        _console.log("connected to bootloader");
        return;
      } catch (error) {
        lastError = error;
        _console.warn("failed to connect to bootloader", error);
        this.#cleanup();
        try {
          device.gatt?.disconnect();
        } catch {}
        // the bootloader may still be starting up
        await wait(1000);
      }
    }
    throw lastError;
  }

  async disconnect() {
    const device = this.#device;
    this.#cleanup();
    if (device?.gatt?.connected) {
      device.gatt.disconnect();
    }
  }

  async writeControl(data: Uint8Array) {
    if (!this.#control) {
      throw Error("not connected to bootloader");
    }
    await this.#control.writeValueWithResponse(data as BufferSource);
  }
  async writePacket(data: Uint8Array) {
    if (!this.#packet) {
      throw Error("not connected to bootloader");
    }
    await this.#packet.writeValueWithoutResponse(data as BufferSource);
  }
}

export default WebBluetoothDfuTransport;
