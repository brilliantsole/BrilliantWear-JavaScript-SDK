import { ConnectionType } from "./connection/BaseConnectionManager.ts";
import Device, { SendMessagesCallback } from "./Device.ts";
import EventDispatcher from "./utils/EventDispatcher.ts";
export declare const DeviceTypes: readonly ["leftInsole", "rightInsole", "leftGlove", "rightGlove", "glasses", "generic", "leftRing", "rightRing"];
export type DeviceType = (typeof DeviceTypes)[number];
export declare const Sides: readonly ["left", "right"];
export type Side = (typeof Sides)[number];
/**
 * What the device says about charging (the "isCharging" message's byte):
 * - "notCharging" (0), "charging" (1)
 * - "notSupported" (2): the device can't tell whether it's charging (eg no charger chip it can ask)
 * - "unknown" (3): it can tell, but doesn't know yet (eg its charger chip hasn't answered). Also the value before the
 *   device has said anything
 */
export declare const ChargingStatuses: readonly ["notCharging", "charging", "notSupported", "unknown"];
export type ChargingStatus = (typeof ChargingStatuses)[number];
export declare const MinNameLength = 2;
export declare const MaxNameLength = 30;
export declare const InformationMessageTypes: readonly ["isCharging", "getBatteryCurrent", "getMtu", "getId", "getName", "setName", "getType", "setType", "getCurrentTime", "setCurrentTime"];
export type InformationMessageType = (typeof InformationMessageTypes)[number];
export declare const InformationEventTypes: readonly ["isCharging", "getBatteryCurrent", "getMtu", "getId", "getName", "setName", "getType", "setType", "getCurrentTime", "setCurrentTime"];
export type InformationEventType = (typeof InformationEventTypes)[number];
export interface InformationEventMessages {
    isCharging: {
        isCharging: boolean;
        chargingStatus: ChargingStatus;
    };
    getBatteryCurrent: {
        batteryCurrent: number;
    };
    getMtu: {
        mtu: number;
    };
    getId: {
        id: string;
    };
    getName: {
        name: string;
    };
    getType: {
        type: DeviceType;
    };
    getCurrentTime: {
        currentTime: number;
    };
}
export type InformationEventDispatcher = EventDispatcher<Device, InformationEventType, InformationEventMessages>;
export type SendInformationMessagesCallback = SendMessagesCallback<InformationMessageType>;
declare class InformationManager {
    #private;
    constructor();
    sendMessages: SendInformationMessagesCallback;
    eventDispatcher: InformationEventDispatcher;
    get waitForEvent(): <T extends "isCharging" | "getBatteryCurrent" | "getMtu" | "getId" | "getName" | "setName" | "getType" | "setType" | "getCurrentTime" | "setCurrentTime">(type: T, options?: {
        immediate?: boolean;
        signal?: AbortSignal;
    }) => Promise<import("./utils/EventDispatcher.ts").ListenerEvent<Device, "isCharging" | "getBatteryCurrent" | "getMtu" | "getId" | "getName" | "setName" | "getType" | "setType" | "getCurrentTime" | "setCurrentTime", InformationEventMessages, T>>;
    /** whether it's charging, or "notSupported" if the device can't tell, or "unknown" if it doesn't know yet */
    get chargingStatus(): "unknown" | "notCharging" | "charging" | "notSupported";
    /** true only while it's charging (false if the device can't tell: see chargingStatus) */
    get isCharging(): boolean;
    get batteryCurrent(): number;
    getBatteryCurrent(): Promise<void>;
    get id(): string;
    get name(): string;
    updateName(updatedName: string): void;
    setName(newName: string): Promise<void>;
    get type(): "generic" | "leftInsole" | "rightInsole" | "leftGlove" | "rightGlove" | "glasses" | "leftRing" | "rightRing";
    get typeEnum(): number;
    updateType(updatedType: DeviceType): void;
    setType(newType: DeviceType): Promise<void>;
    get isInsole(): boolean;
    get isGlove(): boolean;
    get isGlasses(): boolean;
    get isRing(): boolean;
    get isGeneric(): boolean;
    get side(): Side;
    get mtu(): number;
    get isCurrentTimeSet(): boolean;
    parseMessage(messageType: InformationMessageType, dataView: DataView<ArrayBuffer>, isSending?: boolean): void;
    clear(): void;
    connectionType?: ConnectionType;
}
export default InformationManager;
