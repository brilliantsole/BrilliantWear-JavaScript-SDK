// Set when the SDK is built (tsdown.config.ts "define"). Running the source directly, they're undefined: "dev" and "".
declare const __BRILLIANTWEAR__VERSION__: string | undefined;
declare const __BRILLIANTWEAR__BUILD_TIME__: string | undefined;

/** The SDK's version - package.json's "version" when it was built, e.g. "0.0.11" ("dev" if running from source) */
export const Version: string =
  typeof __BRILLIANTWEAR__VERSION__ == "string" ? __BRILLIANTWEAR__VERSION__ : "dev";

/** When this build of the SDK was made (ISO 8601), e.g. "2026-12-14T16:21:00.000Z" ("" if running from source) */
export const BuildTime: string =
  typeof __BRILLIANTWEAR__BUILD_TIME__ == "string" ? __BRILLIANTWEAR__BUILD_TIME__ : "";

/**
 * The version of the protocol this SDK uses to talk to devices (messages, sprite sheet formats...). Devices report
 * theirs as their softwareRevision (device information). When the protocol changes, it goes up here and in the
 * firmwares together: a device with a lower one needs its firmware updated, a higher one needs a newer SDK
 * (see device.isProtocolCompatible and device.outdated).
 *
 * Adding a message isn't a change: messages have two-level ids (see TxRxMessageGroups and MessageIds), so a new one
 * doesn't move any other, and a side that doesn't know it skips it. It changes when a message's format changes, or
 * one is removed or moved.
 *
 * A device using another version is "incompatible" (device.connectionStatus): none of its tx/rx messages are used,
 * only what doesn't depend on the protocol - so only its firmware can be updated: over Bluetooth's SMP/DFU services,
 * or the OTA channel (ESP32, see firmware-update-protocol.md). These must stay the same in every version (frozen):
 * - the softwareRevision (Bluetooth's Device Information service, and the "deviceInformation" WebSocket/UDP message)
 * - the WebSocket/UDP message framing ([type u8][length u16]), and the numbers of its "ping", "pong",
 *   "deviceInformation" and "ota" messages (new ones only added at the end)
 * - the OTA channel (its Bluetooth service, and its messages: it has its own version for changes)
 */
export const ProtocolVersion = 2;

/**
 * The first protocol version whose firmwares have the OTA channel (see firmware-update-protocol.md): over
 * WebSocket/UDP, an older device isn't asked for it (over Bluetooth, the service is there or not)
 */
export const FirstOtaChannelProtocolVersion = 2;

/**
 * The version of the protocol servers and clients use to talk (window/iframe, broadcast, WebSocket, UDP): their
 * messages, and the device messages relayed between them (with the devices' own two-level ids, see
 * getDeviceMessageIds - so adding a device message doesn't change it). It goes up when a server message changes (or
 * one is added: their types are a flat list), and so does ProtocolVersion's.
 * A server and client compare both when they connect, and don't talk if either differs (see client.outdated).
 * The "protocol" message (the first server message type) and the transports' framing must stay the same (frozen).
 */
export const ServerProtocolVersion = 1;
