// What a Device's managers send, and which of the device's messages are handled specially (see Device)
import type { ConnectionMessageType } from "./connection/BaseConnectionManager.ts";

/** how a Device's managers send their messages to the device */
export type SendMessagesCallback<MessageType extends string> = (
  messages?: { type: MessageType; data?: ArrayBuffer }[],
  sendImmediately?: boolean,
) => Promise<void>;

export type SendSmpMessageCallback = (data: ArrayBuffer) => Promise<void>;

/**
 * Stream messages: not part of a device's required information, even if one arrives while it's being sent
 * (see Device._requiredInformationMessageTypes)
 */
export const StreamMessageTypes: readonly ConnectionMessageType[] = [
  "sensorData",
  "cameraData",
  "microphoneData",
  "tfliteInference",
  "getFileBlock",
  "setFileBlock",
  "fileBytesTransferred",
  "batteryLevel",
];

/** the messages a device that requires authentication ignores until it's authenticated (commands and settings) */
export const AuthRequiredMessageTypes: readonly string[] = [
  "setSensorConfiguration",
  "triggerVibration",
  "stopVibration",
  "setLeds",
  "setPressureConfiguration",
  "setPressureCalibration",
  "clearLeds",
  "setWifiConfiguration",
  "cameraCommand",
  "setCameraConfiguration",
  "microphoneCommand",
  "setMicrophoneConfiguration",
  "displayCommand",
  "setDisplayConfiguration",
  "displayContextCommands",
  "setDisplaySpriteSheetName",
];
