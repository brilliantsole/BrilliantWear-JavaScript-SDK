import BluetoothConnectionManager from "./BluetoothConnectionManager.ts";
import NobleDfuTransport from "../../firmware/dfu/NobleDfuTransport.ts";
import { DfuType } from "../../firmware/dfu/DfuTypes.ts";
import * as noble from "@stoprocent/noble";
import { BluetoothCharacteristicName, BluetoothServiceName } from "./bluetoothUUIDs.ts";
import { NobleScanner } from "../../scanner/NobleScanner.ts";
import { ConnectionManagerConnectOptions } from "../BaseConnectionManager.ts";
interface HasConnectionManager {
    connectionManager: NobleConnectionManager | undefined;
}
export interface NoblePeripheral extends noble.Peripheral, HasConnectionManager {
    scanner: NobleScanner;
    shouldConnect?: boolean;
}
interface NobleService extends noble.Service, HasConnectionManager {
    name: BluetoothServiceName;
}
interface NobleCharacteristic extends noble.Characteristic, HasConnectionManager {
    name: BluetoothCharacteristicName;
}
declare class NobleConnectionManager extends BluetoothConnectionManager {
    #private;
    get bluetoothId(): string;
    protected hasCharacteristic(characteristicName: BluetoothCharacteristicName): boolean;
    createDfuTransport(type: DfuType): NobleDfuTransport;
    get isConnected(): boolean;
    constructor(noblePeripheral?: NoblePeripheral);
    connect(options?: ConnectionManagerConnectOptions): Promise<boolean>;
    disconnect(): Promise<boolean>;
    writeCharacteristic(characteristicName: BluetoothCharacteristicName, data: ArrayBuffer): Promise<void>;
    get canReconnect(): boolean;
    reconnect(): Promise<boolean>;
    get noblePeripheral(): NoblePeripheral | undefined;
    set noblePeripheral(newNoblePeripheral: NoblePeripheral | undefined);
    onNoblePeripheralConnect(noblePeripheral: NoblePeripheral): Promise<void>;
    onNoblePeripheralDisconnect(noblePeripheral: NoblePeripheral): Promise<void>;
    onNoblePeripheralRssiUpdate(noblePeripheral: NoblePeripheral, rssi: number): Promise<void>;
    onNoblePeripheralServicesDiscover(noblePeripheral: NoblePeripheral, services: NobleService[]): Promise<void>;
    onNobleServiceCharacteristicsDiscover(service: NobleService, characteristics: NobleCharacteristic[]): Promise<void>;
    onNobleCharacteristicData(characteristic: NobleCharacteristic, data: Buffer, isNotification: boolean): void;
    onNobleCharacteristicWrite(characteristic: NobleCharacteristic): void;
    onNobleCharacteristicNotify(characteristic: NobleCharacteristic, isSubscribed: boolean): void;
    remove(): void;
}
export default NobleConnectionManager;
