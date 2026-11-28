export declare const LightSensorTypes: readonly ["light"];
export type LightSensorType = (typeof LightSensorTypes)[number];
export declare const ContinuousLightSensorTypes: readonly ["light"];
export type ContinuousLightSensorType = (typeof ContinuousLightSensorTypes)[number];
export interface LightSensorDataEventMessages {
    light: {
        /** lux */
        light: number;
    };
}
declare class LightSensorDataManager {
    parseData(dataView: DataView<ArrayBuffer>, scalar: number): number;
}
export default LightSensorDataManager;
