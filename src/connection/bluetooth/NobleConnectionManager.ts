import { dataToArrayBuffer } from "../../utils/ArrayBufferUtils.ts";
import { createConsole } from "../../utils/Console.ts";
import {
  addEventListeners,
  removeEventListeners,
  BoundGenericEventListeners,
} from "../../utils/EventUtils.ts";
import {
  allServiceUUIDs,
  getServiceNameFromUUID,
  getCharacteristicNameFromUUID,
  ignoredServiceNames,
  allCharacteristicNames,
  getCharacteristicProperties,
  optionalCharacteristicNames,
} from "./bluetoothUUIDs.ts";
import BluetoothConnectionManager from "./BluetoothConnectionManager.ts";
import NobleDfuTransport from "../../firmware/dfu/NobleDfuTransport.ts";
import { DfuType } from "../../firmware/dfu/DfuTypes.ts";
import { incrementBluetoothAddress } from "../../firmware/dfu/DfuUtils.ts";

const _console = createConsole("NobleConnectionManager", { log: false });

let filterUUIDs = true;

import type * as noble from "@stoprocent/noble";
import os from "os";
import { tryLoadOptionalPackage } from "../../utils/optionalPackages.ts";
const isLinux = os.platform() == "linux";
filterUUIDs = !isLinux;

// (optional: without it, Bluetooth isn't available in Node - the scanner says what to install)
tryLoadOptionalPackage<typeof noble>("@stoprocent/noble")?.withBindings(
  "default",
  {
    extended: true,
    userChannel: true,
  },
);

import {
  BluetoothCharacteristicName,
  BluetoothServiceName,
} from "./bluetoothUUIDs.ts";
import { NobleScanner } from "../../scanner/NobleScanner.ts";
import { ConnectionManagerConnectOptions } from "../BaseConnectionManager.ts";

interface HasConnectionManager {
  connectionManager: NobleConnectionManager | undefined;
}
export interface NoblePeripheral
  extends noble.Peripheral, HasConnectionManager {
  scanner: NobleScanner;
  shouldConnect?: boolean;
}
interface NobleService extends noble.Service, HasConnectionManager {
  name: BluetoothServiceName;
}
interface NobleCharacteristic
  extends noble.Characteristic, HasConnectionManager {
  name: BluetoothCharacteristicName;
}

class NobleConnectionManager extends BluetoothConnectionManager {
  get bluetoothId() {
    return this.#noblePeripheral!.id;
  }

  get advertisedName() {
    return this.#noblePeripheral?.advertisement?.localName ?? undefined;
  }
  protected hasCharacteristic(characteristicName: BluetoothCharacteristicName) {
    return this.#characteristics.has(characteristicName);
  }

  createDfuTransport(type: DfuType) {
    const noblePeripheral = this.#noblePeripheral!;
    if (type == "legacyDfu") {
      // the legacy bootloader keeps the app's address (and uses directed advertising), so connect to the same peripheral.
      // Stop listening to it meanwhile, so we don't treat the bootloader as the app
      return new NobleDfuTransport({
        type,
        peripheral: noblePeripheral,
        onWillConnect: () => {
          removeEventListeners(
            noblePeripheral,
            this.#unboundNoblePeripheralListeners,
          );
        },
        onDidDisconnect: () => {
          if (this.#noblePeripheral == noblePeripheral) {
            addEventListeners(
              noblePeripheral,
              this.#unboundNoblePeripheralListeners,
            );
          }
        },
      });
    }
    // the secure bootloader advertises as "DfuTarg" at the app's address + 1
    return new NobleDfuTransport({
      type,
      expectedAddress: incrementBluetoothAddress(noblePeripheral.address),
      scanner: noblePeripheral.scanner,
    });
  }

  get isConnected() {
    return this.#noblePeripheral?.state == "connected";
  }

  constructor(noblePeripheral?: NoblePeripheral) {
    super();
    this.noblePeripheral = noblePeripheral;
  }

  async connect(options?: ConnectionManagerConnectOptions) {
    const canConnect = await super.connect(options);
    _console.log({ canConnect });
    if (!canConnect) {
      return false;
    }
    if (isLinux) {
      _console.log("setting noblePeripheral.shouldConnect");
      this.#noblePeripheral!.shouldConnect = true;
    } else {
      _console.log("noblePeripheral.connectAsync");
      await this.#noblePeripheral!.connectAsync();
      _console.log("noblePeripheral.connectAsync done");
    }
    return true;
  }
  async disconnect() {
    const canContinue = await super.disconnect();
    if (!canContinue) {
      return false;
    }
    _console.log("noblePeripheral.disconnectAsync");
    await this.#noblePeripheral!.disconnectAsync();
    _console.log("noblePeripheral.disconnectAsync done");
    return true;
  }

  async writeCharacteristic(
    characteristicName: BluetoothCharacteristicName,
    data: ArrayBuffer,
  ) {
    const characteristic = this.#characteristics.get(characteristicName)!;
    _console.assertWithError(
      characteristic,
      `no characteristic found with name "${characteristicName}"`,
    );
    // if (data instanceof DataView) {
    //     data = data.buffer;
    // }
    const properties = getCharacteristicProperties(characteristicName);
    const buffer = Buffer.from(data);
    const writeWithoutResponse = properties.writeWithoutResponse;
    _console.log(
      `writing to ${characteristicName} ${
        writeWithoutResponse ? "without" : "with"
      } response`,
      buffer,
    );
    await characteristic.writeAsync(buffer, writeWithoutResponse);
    if (characteristic.properties.includes("read")) {
      await characteristic.readAsync();
    }
  }

  get canReconnect() {
    return this.#noblePeripheral!.connectable;
  }
  async reconnect() {
    let canContinue = await super.reconnect();
    if (!canContinue) {
      return false;
    }
    await this.#noblePeripheral!.connectAsync();
    return true;
  }

  // NOBLE
  #noblePeripheral?: NoblePeripheral;
  get noblePeripheral() {
    return this.#noblePeripheral;
  }
  set noblePeripheral(newNoblePeripheral) {
    if (newNoblePeripheral) {
      _console.assertTypeWithError(newNoblePeripheral, "object");
    }
    if (this.noblePeripheral == newNoblePeripheral) {
      _console.log("attempted to assign duplicate noblePeripheral");
      return;
    }

    _console.log("newNoblePeripheral", newNoblePeripheral?.id);

    if (this.#noblePeripheral) {
      removeEventListeners(
        this.#noblePeripheral,
        this.#unboundNoblePeripheralListeners,
      );
      delete this.#noblePeripheral!.connectionManager;
    }

    if (newNoblePeripheral) {
      newNoblePeripheral.connectionManager = this;
      addEventListeners(
        newNoblePeripheral,
        this.#unboundNoblePeripheralListeners,
      );
    }

    this.#noblePeripheral = newNoblePeripheral;
  }

  // NOBLE EVENTLISTENERS
  #unboundNoblePeripheralListeners: BoundGenericEventListeners = {
    connect: this.#onNoblePeripheralConnect,
    disconnect: this.#onNoblePeripheralDisconnect,
    rssiUpdate: this.#onNoblePeripheralRssiUpdate,
    servicesDiscover: this.#onNoblePeripheralServicesDiscover,
  };

  async #onNoblePeripheralConnect(this: NoblePeripheral) {
    //_console.log("#onNoblePeripheralConnect",this.id);
    await this.connectionManager!.onNoblePeripheralConnect(this);
  }
  async onNoblePeripheralConnect(noblePeripheral: NoblePeripheral) {
    _console.log(
      "onNoblePeripheralConnect",
      noblePeripheral.id,
      noblePeripheral.state,
    );
    if (noblePeripheral.state == "connected") {
      _console.log("discoverServicesAsync", noblePeripheral.id, {
        allServiceUUIDs,
      });
      // services don't show up if on ubuntu if serviceUUIDs are supplied
      if (filterUUIDs) {
        await this.#noblePeripheral!.discoverServicesAsync(
          allServiceUUIDs as string[],
        );
      } else {
        await this.#noblePeripheral!.discoverServicesAsync();
      }
    }
    // this gets called when it connects and disconnects, so we use the noblePeripheral's "state" property instead
    await this.#onNoblePeripheralState();
  }

  async #onNoblePeripheralDisconnect(this: NoblePeripheral) {
    //_console.log("#onNoblePeripheralDisconnect", this.id);
    await this.connectionManager!.onNoblePeripheralConnect(this);
  }
  async onNoblePeripheralDisconnect(noblePeripheral: NoblePeripheral) {
    _console.log("onNoblePeripheralDisconnect", noblePeripheral.id);
    await this.#onNoblePeripheralState();
  }

  async #onNoblePeripheralState() {
    _console.log(
      `noblePeripheral ${this.bluetoothId} state ${
        this.#noblePeripheral!.state
      }`,
    );

    switch (this.#noblePeripheral!.state) {
      case "connected":
        //this.status = "connected";
        break;
      case "connecting":
        //this.status = "connecting";
        break;
      case "disconnected":
        this.#removeEventListeners();
        this.status = "notConnected";
        break;
      case "disconnecting":
        this.status = "disconnecting";
        break;
      case "error":
        _console.error("noblePeripheral error");
        break;
      default:
        _console.log(
          `uncaught noblePeripheral state ${this.#noblePeripheral!.state}`,
        );
        break;
    }
  }

  #removeEventListeners() {
    _console.log("removing noblePeripheral eventListeners");
    this.#services.forEach((service) => {
      removeEventListeners(service, this.#unboundNobleServiceListeners);
    });
    this.#services.clear();

    this.#characteristics.forEach((characteristic) => {
      _console.log(
        `removing listeners from characteristic "${characteristic.name}" has ${characteristic.listeners.length} listeners`,
      );
      removeEventListeners(
        characteristic,
        this.#unboundNobleCharacteristicListeners,
      );
    });
    this.#characteristics.clear();
  }

  async #onNoblePeripheralRssiUpdate(this: NoblePeripheral, rssi: number) {
    await this.connectionManager!.onNoblePeripheralRssiUpdate(this, rssi);
  }
  async onNoblePeripheralRssiUpdate(
    noblePeripheral: NoblePeripheral,
    rssi: number,
  ) {
    _console.log("onNoblePeripheralRssiUpdate", noblePeripheral.id, rssi);
    // TODO: - can this be useful?
  }

  async #onNoblePeripheralServicesDiscover(
    this: NoblePeripheral,
    services: NobleService[],
  ) {
    await this.connectionManager!.onNoblePeripheralServicesDiscover(
      this,
      services,
    );
  }
  async onNoblePeripheralServicesDiscover(
    noblePeripheral: NoblePeripheral,
    services: NobleService[],
  ) {
    _console.log(
      "onNoblePeripheralServicesDiscover",
      noblePeripheral.id,
      services.map((service) => service.uuid),
    );
    for (const index in services) {
      const service = services[index];
      _console.log("service", service.uuid);
      const serviceName = getServiceNameFromUUID(service.uuid)!;
      if (!serviceName) {
        // a service the SDK doesn't know about - skip it
        _console.log(`no name found for service uuid "${service.uuid}" - skipping`);
        continue;
      }
      if (ignoredServiceNames.includes(serviceName)) {
        _console.log(`skipping "${serviceName}" service`);
        continue;
      }
      _console.log({ serviceName });
      this.#services.set(serviceName, service);
      service.name = serviceName;
      service.connectionManager = this;
      addEventListeners(service, this.#unboundNobleServiceListeners);
      await service.discoverCharacteristicsAsync();
    }
  }

  // NOBLE SERVICE
  #services: Map<BluetoothServiceName, NobleService> = new Map();

  #unboundNobleServiceListeners = {
    characteristicsDiscover: this.#onNobleServiceCharacteristicsDiscover,
  };

  async #onNobleServiceCharacteristicsDiscover(
    this: NobleService,
    characteristics: NobleCharacteristic[],
  ) {
    await this.connectionManager!.onNobleServiceCharacteristicsDiscover(
      this,
      characteristics,
    );
  }
  async onNobleServiceCharacteristicsDiscover(
    service: NobleService,
    characteristics: NobleCharacteristic[],
  ) {
    _console.log(
      "onNobleServiceCharacteristicsDiscover",
      service.uuid,
      characteristics.map((characteristic) => characteristic.uuid),
    );

    for (const index in characteristics) {
      const characteristic = characteristics[index];
      _console.log("characteristic", characteristic.uuid);
      const characteristicName = getCharacteristicNameFromUUID(
        characteristic.uuid,
      )!;
      _console.assertWithError(
        Boolean(characteristicName),
        `no name found for characteristic uuid "${characteristic.uuid}"`,
      );
      _console.log({ characteristicName });
      this.#characteristics.set(characteristicName, characteristic);
      characteristic.name = characteristicName;
      characteristic.connectionManager = this;
      _console.log(
        `adding listeners to characteristic "${characteristic.name}" (currently has ${characteristic.listeners.length} listeners)`,
      );
      addEventListeners(
        characteristic,
        this.#unboundNobleCharacteristicListeners,
      );
      if (characteristic.properties.includes("read")) {
        await characteristic.readAsync();
      }
      if (
        characteristic.properties.includes("notify") ||
        characteristic.properties.includes("indicate")
      ) {
        await characteristic.subscribeAsync();
      }
    }

    if (this.#hasAllCharacteristics) {
      this.status = "connected";
    }
  }

  // NOBLE CHARACTERISRTIC
  #unboundNobleCharacteristicListeners = {
    data: this.#onNobleCharacteristicData,
    write: this.#onNobleCharacteristicWrite,
    notify: this.#onNobleCharacteristicNotify,
  };

  #characteristics: Map<BluetoothCharacteristicName, NobleCharacteristic> =
    new Map();

  get #hasAllCharacteristics() {
    return allCharacteristicNames.every((characteristicName) => {
      if (optionalCharacteristicNames.includes(characteristicName)) {
        return true;
      }
      return this.#characteristics.has(characteristicName);
    });
  }

  #onNobleCharacteristicData(
    this: NobleCharacteristic,
    data: Buffer,
    isNotification: boolean,
  ) {
    this.connectionManager!.onNobleCharacteristicData(
      this,
      data,
      isNotification,
    );
  }
  onNobleCharacteristicData(
    characteristic: NobleCharacteristic,
    data: Buffer,
    isNotification: boolean,
  ) {
    _console.log(
      "onNobleCharacteristicData",
      characteristic.uuid,
      data,
      isNotification,
    );
    const dataView = new DataView(
      dataToArrayBuffer(data),
    ) as DataView<ArrayBuffer>;

    const characteristicName: BluetoothCharacteristicName = characteristic.name;
    _console.assertWithError(
      Boolean(characteristicName),
      `no name found for characteristic with uuid "${characteristic.uuid}"`,
    );

    this.onCharacteristicValueChanged(characteristicName, dataView);
  }

  #onNobleCharacteristicWrite(this: NobleCharacteristic) {
    this.connectionManager!.onNobleCharacteristicWrite(this);
  }
  onNobleCharacteristicWrite(characteristic: NobleCharacteristic) {
    _console.log("onNobleCharacteristicWrite", characteristic.uuid);
    // TODO: - can this be useful?
  }

  #onNobleCharacteristicNotify(
    this: NobleCharacteristic,
    isSubscribed: boolean,
  ) {
    this.connectionManager!.onNobleCharacteristicNotify(this, isSubscribed);
  }
  onNobleCharacteristicNotify(
    characteristic: NobleCharacteristic,
    isSubscribed: boolean,
  ) {
    _console.log(
      "onNobleCharacteristicNotify",
      characteristic.uuid,
      isSubscribed,
    );
  }

  remove() {
    super.remove();
    this.noblePeripheral = undefined;
  }
}

export default NobleConnectionManager;
