import { signal } from "@lit-labs/signals";

/** @type {import("@lit-labs/signals").Signal.State<Boolean>} */
export const isAddingClientSignal = signal(false);

/**
 * @typedef {Object} ClientConfig
 * @property {"ws:" | "wss:"} protocol
 * @property {string} host
 */
/** @type {ClientConfig} */
export const defaultAddClientConfig = {
  protocol: "wss:",
  host: "",
};
/** @type {import("@lit-labs/signals").Signal.State<ClientConfig>} */
export const addClientConfigSignal = signal({ ...defaultAddClientConfig });
