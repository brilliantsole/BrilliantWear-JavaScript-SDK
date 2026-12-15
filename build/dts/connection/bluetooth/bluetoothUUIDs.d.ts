export type BluetoothServiceName = "genericAccess" | "genericAttribute" | "deviceInformation" | "battery" | "main" | "smp" | "dfu" | "legacyDfu";
import { DeviceInformationType } from "../../DeviceInformationManager.ts";
export type BluetoothCharacteristicName = DeviceInformationType | "batteryLevel" | "rx" | "tx" | "smp" | "dfuButtonless" | "dfuControl" | "dfuPacket" | "legacyDfuControl" | "legacyDfuPacket" | "legacyDfuVersion";
export declare const dfuBluetoothUUIDs: {
    dfu: {
        service: string;
        control: string;
        packet: string;
    };
    legacyDfu: {
        service: string;
        control: string;
        packet: string;
    };
};
/** services that are recognized but skipped (their characteristics aren't discovered, read or subscribed to) */
export declare const ignoredServiceNames: BluetoothServiceName[];
/** characteristics that are optional (a device doesn't need them to be considered connected) */
export declare const optionalCharacteristicNames: BluetoothCharacteristicName[];
export declare const serviceUUIDs: BluetoothServiceUUID[];
/** used by Web Bluetooth's requestDevice (legacy dfu is blocklisted by Web Bluetooth, so it isn't requested) */
export declare const optionalServiceUUIDs: BluetoothServiceUUID[];
export declare const allServiceUUIDs: BluetoothServiceUUID[];
export declare function getServiceNameFromUUID(serviceUUID: BluetoothServiceUUID): BluetoothServiceName | undefined;
export declare const characteristicUUIDs: BluetoothCharacteristicUUID[];
export declare const allCharacteristicUUIDs: BluetoothCharacteristicUUID[];
export declare const characteristicNames: BluetoothCharacteristicName[];
export declare const allCharacteristicNames: BluetoothCharacteristicName[];
export declare function getCharacteristicNameFromUUID(characteristicUUID: BluetoothCharacteristicUUID): BluetoothCharacteristicName | undefined;
export declare function getCharacteristicProperties(characteristicName: BluetoothCharacteristicName): BluetoothCharacteristicProperties;
export declare const serviceDataUUID = "0000";
