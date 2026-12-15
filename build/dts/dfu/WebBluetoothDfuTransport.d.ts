import type { DfuTransport, DfuType } from "./DfuTypes.ts";
type WebBluetoothLike = {
    requestDevice(options: RequestDeviceOptions): Promise<BluetoothDevice>;
};
export interface WebBluetoothDfuTransportOptions {
    type: DfuType;
    /** navigator.bluetooth (or the "webbluetooth" package's bluetooth in Node.js) */
    bluetooth: WebBluetoothLike;
    /**
     * the bootloader's BluetoothDevice, if already known.
     * Legacy DFU bootloaders keep the app's address, so this can be the app's device.
     * Secure DFU bootloaders use a different address, so it's chosen with requestDevice()
     */
    device?: BluetoothDevice;
    /** extra requestDevice filters */
    filters?: BluetoothLEScanFilter[];
    packetSize?: number;
}
declare class WebBluetoothDfuTransport implements DfuTransport {
    #private;
    readonly type: DfuType;
    packetSize: number;
    onControl?: (dataView: DataView) => void;
    onDisconnect?: () => void;
    constructor(options: WebBluetoothDfuTransportOptions);
    get device(): BluetoothDevice | undefined;
    get hasDevice(): boolean;
    get requestDeviceNeedsUserGesture(): boolean;
    get isConnected(): boolean;
    /** Shows the chooser. Needs a user gesture in the browser. The bootloader can show up in the chooser after it opens. */
    requestDevice(): Promise<void>;
    connect(attempts?: number): Promise<void>;
    disconnect(): Promise<void>;
    writeControl(data: Uint8Array): Promise<void>;
    writePacket(data: Uint8Array): Promise<void>;
}
export default WebBluetoothDfuTransport;
