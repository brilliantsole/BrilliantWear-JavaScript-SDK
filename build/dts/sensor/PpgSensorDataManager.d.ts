import Device from "../Device.ts";
import EventDispatcher from "../utils/EventDispatcher.ts";
export declare const PpgSensorTypes: readonly ["ppgGreen", "ppgRed", "ppgIr", "ppgHeartRate", "ppgPulseInterval", "ppgSpo2", "ppgSpo2R", "ppgIsWearing", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion"];
export type PpgSensorType = (typeof PpgSensorTypes)[number];
export declare const ContinuousPpgSensorTypes: readonly ["ppgGreen", "ppgRed", "ppgIr", "ppgHeartRate", "ppgPulseInterval", "ppgSpo2", "ppgSpo2R", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion"];
export declare const CountablePpgSensorTypes: readonly ["ppgGreen", "ppgRed", "ppgIr", "ppgGreenPerfusion", "ppgRedPerfusion", "ppgIrPerfusion"];
export type CountablePpgSensorType = (typeof CountablePpgSensorTypes)[number];
export interface PpgSensorDataEventMessages {
    ppgGreen: {
        ppgGreen: number[];
    };
    ppgRed: {
        ppgRed: number[];
    };
    ppgIr: {
        ppgIr: number[];
    };
    ppgHeartRate: {
        ppgHeartRate: {
            bpm: number;
            /** [0, 100] */
            quality: number;
        };
    };
    ppgPulseInterval: {
        ppgPulseInterval: {
            /** "Pulse interval (PPI)", ms */
            ppi: number;
            /** [0, 100] */
            quality: number;
        };
    };
    ppgSpo2: {
        ppgSpo2: {
            /** percent */
            spo2: number;
            /** [0, 100] */
            quality: number;
        };
    };
    ppgSpo2R: {
        ppgSpo2R: {
            r: number;
            /** [0, 100] */
            quality: number;
        };
    };
    ppgIsWearing: {
        ppgIsWearing: boolean;
    };
    ppgGreenPerfusion: {
        /** percent % */
        ppgGreenPerfusion: number[];
    };
    ppgRedPerfusion: {
        /** percent % */
        ppgRedPerfusion: number[];
    };
    ppgIrPerfusion: {
        /** percent % */
        ppgIrPerfusion: number[];
    };
}
export declare const PpgSensorEventTypes: readonly ["ppgWearing", "ppgNotWearing"];
export type PpgSensorEventType = (typeof PpgSensorEventTypes)[number];
export interface PpgSensorEventMessages {
    ppgWearing: {};
    ppgNotWearing: {};
}
export type PpgSensorEventDispatcher = EventDispatcher<Device, PpgSensorEventType, PpgSensorEventMessages>;
declare class PpgSensorDataManager {
    #private;
    constructor();
    get eventDispatcher(): PpgSensorEventDispatcher;
    set eventDispatcher(eventDispatcher: PpgSensorEventDispatcher);
    get dispatchEvent(): <T extends "ppgWearing" | "ppgNotWearing">(type: T, message: PpgSensorEventMessages[T]) => void;
    parsePpgGreen(dataView: DataView<ArrayBuffer>, scalar: number): number[];
    parsePpgRed(dataView: DataView<ArrayBuffer>, scalar: number): number[];
    parsePpgIr(dataView: DataView<ArrayBuffer>, scalar: number): number[];
    parsePpgHeartRate(dataView: DataView<ArrayBuffer>, scalar: number): {
        bpm: number;
        /** [0, 100] */
        quality: number;
    };
    parsePpgPulseInterval(dataView: DataView<ArrayBuffer>, scalar: number): {
        /** "Pulse interval (PPI)", ms */
        ppi: number;
        /** [0, 100] */
        quality: number;
    };
    parsePpgSpo2(dataView: DataView<ArrayBuffer>, scalar: number): {
        /** percent */
        spo2: number;
        /** [0, 100] */
        quality: number;
    };
    parsePpgSpo2R(dataView: DataView<ArrayBuffer>, scalar: number): {
        r: number;
        /** [0, 100] */
        quality: number;
    };
    get isWearing(): boolean;
    parsePpgWear(dataView: DataView<ArrayBuffer>): boolean;
    parsePpgGreenPerfusion(dataView: DataView<ArrayBuffer>, scalar: number): number[];
    parsePpgRedPerfusion(dataView: DataView<ArrayBuffer>, scalar: number): number[];
    parsePpgIrPerfusion(dataView: DataView<ArrayBuffer>, scalar: number): number[];
    clear(): void;
    get numberOfSensors(): Partial<Record<"ppgGreen" | "ppgRed" | "ppgIr" | "ppgGreenPerfusion" | "ppgRedPerfusion" | "ppgIrPerfusion", number>>;
    setNumberOfSensors(sensorType: CountablePpgSensorType, sensorCount: number): void;
}
export default PpgSensorDataManager;
