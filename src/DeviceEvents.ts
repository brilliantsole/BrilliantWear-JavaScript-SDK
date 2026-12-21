// A Device's events: their types, their messages, and the values that dispatch "change" (see Device)
import type Device from "./Device.ts";
import { EventDispatcherTypes } from "./utils/EventDispatcher.ts";
import {
  ConnectionMessageType,
  BatteryLevelMessageTypes,
  DeviceConnectionEventTypes,
  DeviceConnectionStatusEventMessages,
} from "./connection/BaseConnectionManager.ts";
import {
  SensorConfigurationEventMessages,
  SensorConfigurationEventTypes,
} from "./sensor/SensorConfigurationManager.ts";
import {
  SensorDataEventMessages,
  SensorDataEventTypes,
  SensorMetaDataEventTypes,
  SensorMetaDataEventMessages,
} from "./sensor/SensorDataManager.ts";
import { VibrationEventTypes } from "./actuator/vibration/VibrationManager.ts";
import {
  FileTransferEventTypes,
  FileTransferEventMessages,
} from "./FileTransferManager.ts";
import { TfliteEventTypes, TfliteEventMessages } from "./tflite/TfliteManager.ts";
import {
  FirmwareEventMessages,
  FirmwareEventTypes,
} from "./firmware/FirmwareManager.ts";
import {
  DeviceInformationEventTypes,
  DeviceInformationEventMessages,
} from "./DeviceInformationManager.ts";
import {
  InformationEventTypes,
  InformationEventMessages,
} from "./InformationManager.ts";
import {
  CameraEventMessages,
  CameraEventTypes,
} from "./sensor/camera/CameraManager.ts";
import {
  MicrophoneEventMessages,
  MicrophoneEventTypes,
} from "./sensor/microphone/MicrophoneManager.ts";
import {
  DisplayEventMessages,
  DisplayEventTypes,
} from "./actuator/display/DisplayManager.ts";
import { WifiEventMessages, WifiEventTypes } from "./WifiManager.ts";
import { LedEventMessages, LedEventTypes } from "./actuator/led/LEDManager.ts";
import {
  PressureEventMessages,
  PressureEventTypes,
} from "./sensor/pressure/PressureConfigurationManager.ts";

export const DeviceEventTypes = [
  "change",
  "connectionMessage",
  ...DeviceConnectionEventTypes,
  ...BatteryLevelMessageTypes,
  ...InformationEventTypes,
  ...DeviceInformationEventTypes,
  ...SensorConfigurationEventTypes,
  ...SensorDataEventTypes,
  ...VibrationEventTypes,
  ...FileTransferEventTypes,
  ...TfliteEventTypes,
  ...WifiEventTypes,
  ...CameraEventTypes,
  ...MicrophoneEventTypes,
  ...DisplayEventTypes,
  ...SensorMetaDataEventTypes,
  ...LedEventTypes,
  ...PressureEventTypes,
  ...FirmwareEventTypes,
] as const;
export type DeviceEventType = (typeof DeviceEventTypes)[number];

/**
 * the device's values that have an event of the same name (eg "name" for `device.name`): each also dispatches a
 * "change" event with its key, so one listener can follow them all
 */
export const DeviceChangeKeys = [
  "connectionStatus",
  "isConnected",
  "batteryLevel",
  "isCharging",
  "mtu",
  "id",
  "name",
  "type",
  "isAuthenticated",
  "availableTypes",
  "deviceInformation",
  "sensorConfiguration",
  "availableSensorTypes",
  "numberOfButtons",
  "numberOfTouches",
  "numberOfToggles",
  "trackpadsInformation",
  "vibrationLocations",
  "fileTransferInformation",
  "fileTransferConfiguration",
  "fileTransferStatus",
  "tfliteInformation",
  "tfliteStatus",
  "tfliteModel",
  "tfliteConfiguration",
  "isWifiAvailable",
  "wifiConfiguration",
  "wifiStatus",
  "ipAddress",
  "isWifiConnected",
  "cameraStatus",
  "cameraConfiguration",
  "cameraInformation",
  "isRecordingCamera",
  "autoPicture",
  "microphoneStatus",
  "microphoneConfiguration",
  "microphoneInformation",
  "isRecordingMicrophone",
  "isDisplayAvailable",
  "displayStatus",
  "displayInformation",
  "displayConfiguration",
  "displayContextState",
  "leds",
  "pressureInformation",
  "pressureConfiguration",
  "pressureCalibration",
  "motionAccuracy",
  "firmwareImages",
  "otaInfo",
  "firmwareStatus",
] as const satisfies readonly (DeviceEventType & keyof Device)[];
export type DeviceChangeKey = (typeof DeviceChangeKeys)[number];

export interface DeviceEventMessages
  extends
    DeviceConnectionStatusEventMessages,
    DeviceInformationEventMessages,
    InformationEventMessages,
    SensorDataEventMessages,
    SensorConfigurationEventMessages,
    TfliteEventMessages,
    FileTransferEventMessages,
    WifiEventMessages,
    CameraEventMessages,
    MicrophoneEventMessages,
    DisplayEventMessages,
    SensorMetaDataEventMessages,
    LedEventMessages,
    PressureEventMessages,
    FirmwareEventMessages {
  batteryLevel: { batteryLevel?: number };
  /** one of the device's values changed (see DeviceChangeKeys): read it as `device[key]` */
  change: { key: DeviceChangeKey };
  connectionMessage: {
    messageType: ConnectionMessageType;
    dataView: DataView<ArrayBuffer>;
  };
}

export type DeviceEventDispatcherTypes = EventDispatcherTypes<
  Device,
  DeviceEventType,
  DeviceEventMessages
>;
export type DeviceEvent = DeviceEventDispatcherTypes["Event"];
export type DeviceEventMap = DeviceEventDispatcherTypes["EventMap"];
export type DeviceEventListenerMap =
  DeviceEventDispatcherTypes["EventListenerMap"];
export type DeviceEventDispatcher =
  DeviceEventDispatcherTypes["EventDispatcher"];
export type BoundDeviceEventListeners =
  DeviceEventDispatcherTypes["BoundEventListeners"];
