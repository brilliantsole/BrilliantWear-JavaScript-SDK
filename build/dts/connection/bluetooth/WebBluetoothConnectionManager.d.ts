import { BluetoothCharacteristicName, BluetoothServiceName } from "./bluetoothUUIDs.ts";
import BluetoothConnectionManager from "./BluetoothConnectionManager.ts";
import WebBluetoothDfuTransport from "../../firmware/dfu/WebBluetoothDfuTransport.ts";
import { DfuType } from "../../firmware/dfu/DfuTypes.ts";
import { ConnectionManagerConnectOptions } from "../BaseConnectionManager.ts";
export interface BluetoothService extends BluetoothRemoteGATTService {
    name?: BluetoothServiceName;
}
export interface BluetoothCharacteristic extends BluetoothRemoteGATTCharacteristic {
    name?: BluetoothCharacteristicName;
}
declare class WebBluetoothConnectionManager extends BluetoothConnectionManager {
    #private;
    get bluetoothId(): string;
    protected hasCharacteristic(characteristicName: BluetoothCharacteristicName): boolean;
    createDfuTransport(type: DfuType): WebBluetoothDfuTransport;
    get device(): BluetoothDevice | undefined;
    set device(newDevice: BluetoothDevice | undefined);
    get server(): BluetoothRemoteGATTServer | undefined;
    get isConnected(): boolean;
    get deviceMap(): Map<BluetoothDevice, WebBluetoothConnectionManager>;
    connect(options?: ConnectionManagerConnectOptions): Promise<boolean>;
    disconnect(): Promise<boolean>;
    writeCharacteristic(characteristicName: BluetoothCharacteristicName, data: ArrayBuffer): Promise<void>;
    /**
     * a device chosen before, not connected now. Whether it's in range is only known by trying (isInRange: the last
     * attempt's result), so it doesn't stop reconnecting: the device may come back in range
     */
    get canReconnect(): boolean;
    reconnect(): Promise<boolean>;
    remove(): void;
}
export default WebBluetoothConnectionManager;
