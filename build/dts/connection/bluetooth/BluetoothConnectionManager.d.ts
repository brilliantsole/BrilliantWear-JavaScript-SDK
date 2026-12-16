import BaseConnectionManager from "../BaseConnectionManager.ts";
import { BluetoothCharacteristicName } from "./bluetoothUUIDs.ts";
import { DfuMessageType } from "../../firmware/dfu/DfuTypes.ts";
declare abstract class BluetoothConnectionManager extends BaseConnectionManager {
    get isAvailable(): boolean;
    isInRange: boolean;
    static type: "bluetooth";
    readonly type: "bluetooth";
    protected onCharacteristicValueChanged(characteristicName: BluetoothCharacteristicName, dataView: DataView<ArrayBuffer>): void;
    protected abstract hasCharacteristic(characteristicName: BluetoothCharacteristicName): boolean;
    get firmwareUpdateTypes(): ("smp" | "dfu" | "legacyDfu" | "fileTransfer")[];
    protected writeCharacteristic(characteristicName: BluetoothCharacteristicName, data: ArrayBuffer): Promise<void>;
    sendSmpMessage(data: ArrayBuffer): Promise<void>;
    sendDfuMessage(messageType: DfuMessageType, data: ArrayBuffer): Promise<void>;
    sendTxData(data: ArrayBuffer): Promise<void>;
}
export default BluetoothConnectionManager;
