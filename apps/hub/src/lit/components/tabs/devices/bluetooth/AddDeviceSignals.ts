import { signal } from "@lit-labs/signals";

/** @type {import("@lit-labs/signals").Signal.State<Boolean>} */
export const isAddingDeviceSignal = signal(false);

/** @type {import("@lit-labs/signals").Signal.State<AbortController?>} */
export const addDeviceAbortControllerSignal = signal<AbortController | undefined>(undefined);
