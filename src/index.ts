// The SDK's API, as BW.<name> (in both builds: index.browser.ts and index.node.ts add what only browsers or only
// Node have). Each area's public names are listed in its folder's index.ts.

// first: only one copy of the SDK can run (see instance.ts)
import "./instance.ts";

export * from "./utils/index.ts";

/**
 * BW.Version (package.json's version) and BW.BuildTime, to check which SDK build you're using, and
 * BW.ProtocolVersion, the device protocol it uses (see device.isProtocolCompatible), and BW.ServerProtocolVersion, the
 * server/client protocol (see client.isProtocolCompatible)
 */
export { Version, BuildTime, ProtocolVersion, ServerProtocolVersion } from "./version.ts";
export { default as Device } from "./Device.ts";
export { DeviceEventTypes, DeviceChangeKeys } from "./DeviceEvents.ts";
export type {
  DeviceEvent,
  DeviceEventType,
  DeviceChangeKey,
  DeviceEventMap,
  DeviceEventListenerMap,
  BoundDeviceEventListeners,
} from "./DeviceEvents.ts";
export { default as DeviceManager } from "./DeviceManager.ts";
export type {
  DeviceManagerEvent,
  DeviceManagerEventMap,
  DeviceManagerEventListenerMap,
  BoundDeviceManagerEventListeners,
  DeviceEntry,
} from "./DeviceManager.ts";
export type { DeviceInformation } from "./DeviceInformationManager.ts";
export { DeviceTypes, MinNameLength, MaxNameLength, Sides, ChargingStatuses } from "./InformationManager.ts";
export type { DeviceType, Side, ChargingStatus } from "./InformationManager.ts";
export {
  MinWifiSSIDLength,
  MaxWifiSSIDLength,
  MinWifiPasswordLength,
  MaxWifiPasswordLength,
  WifiModes,
  WifiStatuses,
  WifiConfigurationTypes,
} from "./WifiManager.ts";
export type {
  WifiMode,
  WifiStatus,
  WifiConfiguration,
  WifiConfigurationUpdate,
  WifiConfigurationType,
} from "./WifiManager.ts";
export { FileTypes, FileTransferDirections, FileCompressions } from "./FileTransferManager.ts";
export type {
  FileType,
  FileTransferDirection,
  FileCompression,
  FileTransferConfiguration,
  FileTypeCompressions,
  FileTransferInformation,
} from "./FileTransferManager.ts";

export * from "./sensor/index.ts";
export * from "./server/index.ts";
export * from "./pubSub/index.ts";
export * from "./scanner/index.ts";
export * from "./devicePair/index.ts";
export * from "./actuator/index.ts";
export * from "./tflite/index.ts";
export * from "./connection/index.ts";
export * from "./firmware/index.ts";
