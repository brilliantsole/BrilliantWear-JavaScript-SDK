import { createConsole } from "../../utils/Console.ts";
import BaseConnectionManager, {
  ConnectionMessageType,
} from "../BaseConnectionManager.ts";

const _console = createConsole("BluetoothConnectionManager", { log: false });

import { BluetoothCharacteristicName } from "./bluetoothUUIDs.ts";
import {
  DfuMessageType,
  FirmwareUpdateType,
} from "../../firmware/dfu/DfuTypes.ts";

abstract class BluetoothConnectionManager extends BaseConnectionManager {
  get isAvailable() {
    // no way to tell if the user has turned bluetooth on or off
    return true;
  }

  isInRange = true;

  static type = "bluetooth" as const;
  readonly type = BluetoothConnectionManager.type;

  protected onCharacteristicValueChanged(
    characteristicName: BluetoothCharacteristicName,
    dataView: DataView<ArrayBuffer>,
  ) {
    if (characteristicName == "rx") {
      this.parseRxMessage(dataView);
    } else {
      this.onMessageReceived?.(
        characteristicName as ConnectionMessageType,
        dataView,
      );
    }
  }

  protected abstract hasCharacteristic(
    characteristicName: BluetoothCharacteristicName,
  ): boolean;

  get firmwareUpdateTypes() {
    const firmwareUpdateTypes: FirmwareUpdateType[] = [];
    if (this.hasCharacteristic("smp")) {
      firmwareUpdateTypes.push("smp");
    }
    if (this.hasCharacteristic("dfuButtonless")) {
      firmwareUpdateTypes.push("dfu");
    }
    if (this.hasCharacteristic("legacyDfuControl")) {
      firmwareUpdateTypes.push("legacyDfu");
    }
    return firmwareUpdateTypes;
  }

  protected async writeCharacteristic(
    characteristicName: BluetoothCharacteristicName,
    data: ArrayBuffer,
  ) {
    _console.log("writeCharacteristic", ...arguments);
  }

  async sendSmpMessage(data: ArrayBuffer) {
    super.sendSmpMessage(data);
    await this.writeCharacteristic("smp", data);
  }

  get mayHaveOtaChannel() {
    return this.hasCharacteristic("ota");
  }
  async sendOtaMessage(data: ArrayBuffer) {
    super.sendOtaMessage(data);
    await this.writeCharacteristic("ota", data);
  }

  async sendDfuMessage(messageType: DfuMessageType, data: ArrayBuffer) {
    super.sendDfuMessage(messageType, data);
    await this.writeCharacteristic(messageType, data);
  }

  async sendTxData(data: ArrayBuffer) {
    super.sendTxData(data);
    if (data.byteLength == 0) {
      return;
    }
    await this.writeCharacteristic("tx", data);
  }
}

export default BluetoothConnectionManager;
