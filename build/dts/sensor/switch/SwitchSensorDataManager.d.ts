import Device from "../../Device.ts";
import EventDispatcher from "../../utils/EventDispatcher.ts";
export declare const SwitchSensorTypes: readonly ["switches"];
export type SwitchSensorType = (typeof SwitchSensorTypes)[number];
export interface Switch {
    index: number;
    value: number;
    isDown: boolean;
}
export interface InternalSwitch extends Switch {
    lastTimeDown?: number;
}
export interface SwitchSensorDataEventMessages {
    switches: {
        switches: Switch[];
    };
}
export declare const SwitchSensorEventTypes: readonly ["numberOfSwitches", "switch", "switchDown", "switchUp"];
export type SwitchSensorEventType = (typeof SwitchSensorEventTypes)[number];
export interface SwitchSensorEventMessages {
    numberOfSwitches: {
        numberOfSwitches: number;
    };
    switch: {
        switch: Switch;
    };
    switchDown: {
        switch: Switch;
    };
    switchUp: {
        switch: Switch;
        duration: number;
    };
}
export type SwitchSensorEventDispatcher = EventDispatcher<Device, SwitchSensorEventType, SwitchSensorEventMessages>;
declare class SwitchSensorDataManager {
    #private;
    constructor();
    get eventDispatcher(): SwitchSensorEventDispatcher;
    set eventDispatcher(eventDispatcher: SwitchSensorEventDispatcher);
    get dispatchEvent(): <T extends "numberOfSwitches" | "switch" | "switchDown" | "switchUp">(type: T, message: SwitchSensorEventMessages[T]) => void;
    parseData(dataView: DataView<ArrayBuffer>): Switch[];
    get numberOfSwitches(): number;
    set numberOfSwitches(newNumberOfSwitches: number);
    get switches(): Switch[];
    clear(): void;
}
export default SwitchSensorDataManager;
