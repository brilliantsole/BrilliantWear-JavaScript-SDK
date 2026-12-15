import type { DfuTransport, DfuType } from "./DfuTypes.ts";
import type * as Noble from "@stoprocent/noble";
/**
 * The SDK's noble scanner, so it can be paused while scanning for the bootloader.
 * Passed in rather than imported: importing NobleScanner here creates a circular import
 * (Device -> NobleConnectionManager -> NobleDfuTransport -> NobleScanner -> DeviceManager -> Device)
 */
export interface NobleDfuScanner {
    readonly isScanning: boolean;
    startScan(): unknown;
    stopScan(): unknown;
}
export interface NobleDfuTransportOptions {
    type: DfuType;
    /** connect to this peripheral directly (legacy DFU bootloaders keep the app's address) */
    peripheral?: Noble.Peripheral;
    /** otherwise scan for a bootloader, preferring this address (the secure bootloader uses the app's address + 1) */
    expectedAddress?: string;
    /** or match a discovered peripheral yourself */
    match?: (peripheral: Noble.Peripheral) => boolean;
    scanTimeout?: number;
    /** paused while scanning for the bootloader, then resumed */
    scanner?: NobleDfuScanner;
    packetSize?: number;
    /** called before connecting/after disconnecting, e.g. so a connection manager can ignore the peripheral meanwhile */
    onWillConnect?: () => void;
    onDidDisconnect?: () => void;
}
declare class NobleDfuTransport implements DfuTransport {
    #private;
    readonly type: DfuType;
    packetSize: number;
    onControl?: (dataView: DataView) => void;
    onDisconnect?: () => void;
    constructor(options: NobleDfuTransportOptions);
    get hasDevice(): boolean;
    get isConnected(): boolean;
    /** scan for the bootloader */
    requestDevice(): Promise<void>;
    connect(attempts?: number): Promise<void>;
    disconnect(): Promise<void>;
    writeControl(data: Uint8Array): Promise<void>;
    writePacket(data: Uint8Array): Promise<void>;
}
export default NobleDfuTransport;
