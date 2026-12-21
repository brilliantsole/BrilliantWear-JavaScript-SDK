// (the signals come from the SDK's events: see src/sdk/devices.ts)
import { Signal } from "@lit-labs/signals";
import { deviceKeys, connectedDevices } from "../../../../sdk/devices.ts";

export { deviceKeys as deviceKeysSignal };
export const connectedDeviceCountSignal = new Signal.Computed(() => connectedDevices.get().length);
