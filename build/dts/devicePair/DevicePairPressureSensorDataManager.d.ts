import { PressureData, PressureSensorValue } from "../sensor/pressure/PressureSensorDataManager.ts";
import { CenterOfPressure } from "../sensor/pressure/CenterOfPressureHelper.ts";
import { Side } from "../InformationManager.ts";
import { DeviceEventMap } from "../Device.ts";
export type DevicePairRawPressureData = {
    [side in Side]: PressureData;
};
export type DevicePairPressureTimestamps = {
    [side in Side]: number;
};
export interface DevicePairPressureData {
    sides: {
        [key in Side]: PressureData;
    };
    sensors: {
        [key in Side]: PressureSensorValue[];
    };
    scaledSum: number;
    normalizedSum: number;
    center?: CenterOfPressure;
    normalizedCenter?: CenterOfPressure;
}
export interface DevicePairPressureDataEventMessage {
    pressure: DevicePairPressureData;
}
export interface DevicePairPressureDataEventMessages {
    pressure: DevicePairPressureDataEventMessage;
}
declare class DevicePairPressureSensorDataManager {
    #private;
    constructor();
    resetPressureRange(): void;
    onDevicePressureData(event: DeviceEventMap["pressure"]): DevicePairPressureData | undefined;
}
export default DevicePairPressureSensorDataManager;
