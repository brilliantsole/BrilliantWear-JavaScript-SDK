export declare const TemperatureSensorTypes: readonly ["temperature"];
export type TemperatureSensorType = (typeof TemperatureSensorTypes)[number];
export declare const ContinuousTemperatureSensorTypes: readonly ["temperature"];
export type ContinuousTemperatureSensorType = (typeof ContinuousTemperatureSensorTypes)[number];
export interface TemperatureSensorDataEventMessages {
    temperature: {
        /** celsius */
        temperature: number;
    };
}
declare class TemperatureSensorDataManager {
    parseData(dataView: DataView<ArrayBuffer>, scalar: number): number;
}
export default TemperatureSensorDataManager;
