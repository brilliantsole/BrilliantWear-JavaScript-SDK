// connections to devices: connection managers, Bluetooth UUIDs and virtual devices

export { ConnectionEventTypes, ConnectionStatuses, DeviceConnectionStatuses } from "./BaseConnectionManager.ts";
export type {
  ConnectionMessageType,
  ConnectionEventType,
  TxRxMessageType,
  ConnectionStatus,
  ConnectionManagerConnectOptions,
  DeviceConnectionStatus,
} from "./BaseConnectionManager.ts";
export { default as BluetoothConnectionManager } from "./bluetooth/BluetoothConnectionManager.ts";
export * as BluetoothUUIDs from "./bluetooth/bluetoothUUIDs.ts";

// virtual devices: devices made in code (see DeviceManager.connectVirtualDevice)
export { default as VirtualConnectionManager } from "./virtual/VirtualConnectionManager.ts";
export type { VirtualDeviceAdapter, VirtualDeviceProperties, VirtualLed } from "./virtual/VirtualConnectionManager.ts";
export type { VirtualSensorValue, VirtualSensorValues } from "./virtual/VirtualSensorData.ts";
export type { VirtualMicrophoneOptions, VirtualMicrophoneStatus } from "./virtual/VirtualMicrophone.ts";
export { ConnectionManagers } from "./ConnectionManager.ts";
export type { ConnectionManager } from "./ConnectionManager.ts";
