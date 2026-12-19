import {
  ConnectionMessageType,
  TxRxMessageGroups,
  TxRxMessageType,
  BatteryLevelMessageTypes,
  MetaConnectionMessageTypes,
  SMPMessageTypes,
  DfuMessageTypes,
} from "../connection/BaseConnectionManager.ts";
import { DeviceInformationTypes } from "../DeviceInformationManager.ts";
import { OtaMessageTypes } from "../firmware/ota/Ota.ts";
import { MessageIds, createIdMessage } from "../utils/MessageIds.ts";
import { concatenateArrayBuffers } from "../utils/ArrayBufferUtils.ts";
import { createConsole } from "../utils/Console.ts";
import { DeviceEventType } from "../Device.ts";
import {
  ProtocolVersion,
  ServerProtocolVersion,
  Version,
} from "../version.ts";
import {
  parseStringFromDataView,
  valueToUInt16DataView,
} from "../utils/ParseUtils.ts";

const _console = createConsole("ServerUtils", { log: false });

export const ServerMessageTypes = [
  // (first, and the same in every version: see ServerProtocolVersion)
  "protocol",
  "isScanningAvailable",
  "isScanning",
  "startScan",
  "stopScan",
  "discoveredDevice",
  "discoveredDevices",
  "expiredDiscoveredDevice",
  "connectToDevice",
  "disconnectFromDevice",
  "connectedDevices",
  "deviceMessage",
  "requiredDeviceInformation",
  "pubSub",
] as const;
export type ServerMessageType = (typeof ServerMessageTypes)[number];

export const DeviceMessageTypes = [
  "connectionStatus",
  "batteryLevel",
  "deviceInformation",
  "rx",
  "smp",
] as const;
export type DeviceMessageType = (typeof DeviceMessageTypes)[number];

// MESSAGING

export type MessageLike =
  | number
  | number[]
  | ArrayBufferLike
  | DataView<ArrayBuffer>
  | boolean
  | string
  | any;

export interface Message<MessageType extends string> {
  type: MessageType;
  data?: MessageLike | MessageLike[];
}
export type MessageOrMessageType<MessageType extends string> =
  | Message<MessageType>
  | MessageType;

export function createMessage<MessageType extends string>(
  enumeration: readonly MessageType[],
  use2Bytes: boolean,
  ...messages: (Message<MessageType> | MessageType)[]
) {
  _console.log("createMessage", ...messages);

  const messageBuffers = messages.map((message) => {
    if (typeof message == "string") {
      message = { type: message };
    }

    if (message.data != undefined) {
      if (!Array.isArray(message.data)) {
        message.data = [message.data];
      }
    } else {
      message.data = [];
    }

    const messageDataArrayBuffer = concatenateArrayBuffers(...message.data);
    const messageDataArrayBufferByteLength = messageDataArrayBuffer.byteLength;

    _console.assertEnumWithError(enumeration, message.type);
    const messageTypeEnum = enumeration.indexOf(message.type);

    let messageDataLengthDataView: DataView;
    if (use2Bytes) {
      messageDataLengthDataView = new DataView(new ArrayBuffer(2));
      messageDataLengthDataView.setUint16(
        0,
        messageDataArrayBufferByteLength,
        true,
      );
    } else {
      messageDataLengthDataView = new DataView(new ArrayBuffer(1));
      messageDataLengthDataView.setUint8(0, messageDataArrayBufferByteLength);
    }

    return concatenateArrayBuffers(
      messageTypeEnum,
      messageDataLengthDataView,
      messageDataArrayBuffer,
    );
  });
  _console.log("messageBuffers", ...messageBuffers);
  return concatenateArrayBuffers(...messageBuffers);
}

export type ServerMessage = Message<ServerMessageType>;
export type ServerMessageOrMessageType =
  MessageOrMessageType<ServerMessageType>;
export function createServerMessage(...messages: ServerMessageOrMessageType[]) {
  _console.log("createServerMessage", ...messages);
  return createMessage(ServerMessageTypes, true, ...messages);
}

/**
 * The ids of the device messages a server and client exchange (see MessageIds): the device's own tx/rx groups (so
 * adding a message only adds an id), and groups at the end of the range for what isn't tx/rx
 */
export const DeviceInformationMessageGroup = 254;
export const ConnectionMessageGroup = 255;
export const ConnectionMessageGroupTypes = [
  "isConnected",
  ...BatteryLevelMessageTypes,
  ...MetaConnectionMessageTypes,
  ...SMPMessageTypes,
  ...DfuMessageTypes,
  ...OtaMessageTypes,
] as const;
export type DeviceIdMessageType = ConnectionMessageType | "isConnected";
let deviceMessageIds: MessageIds<DeviceIdMessageType> | undefined;
/** (created when first used: the groups' lists come from modules that may still be loading) */
export function getDeviceMessageIds() {
  if (!deviceMessageIds) {
    const groups: { [group: number]: readonly DeviceIdMessageType[] } =
      Object.fromEntries(TxRxMessageGroups.entries()) as {
        [group: number]: readonly TxRxMessageType[];
      };
    groups[DeviceInformationMessageGroup] = DeviceInformationTypes;
    groups[ConnectionMessageGroup] = ConnectionMessageGroupTypes;
    deviceMessageIds = new MessageIds<DeviceIdMessageType>(groups);
  }
  return deviceMessageIds;
}

export type DeviceMessage = Message<DeviceEventType>;
export type DeviceMessageOrMessageType = MessageOrMessageType<DeviceEventType>;
/** a device's messages from a server to a client */
export function createDeviceMessage(...messages: DeviceMessageOrMessageType[]) {
  _console.log("createDeviceMessage", ...messages);
  return createIdMessage(
    getDeviceMessageIds(),
    ...(messages as (Message<DeviceIdMessageType> | DeviceIdMessageType)[]),
  );
}

export type ClientDeviceMessage = Message<ConnectionMessageType>;
export type ClientDeviceMessageOrMessageType =
  MessageOrMessageType<ConnectionMessageType>;
export function createClientDeviceMessage(
  ...messages: ClientDeviceMessageOrMessageType[]
) {
  _console.log("createClientDeviceMessage", ...messages);
  return createIdMessage(getDeviceMessageIds(), ...messages);
}

// PROTOCOL

/** what a server or client says about itself when they connect (the "protocol" message) */
export interface ServerProtocol {
  /** see BW.ServerProtocolVersion */
  serverProtocolVersion: number;
  /** see BW.ProtocolVersion */
  protocolVersion: number;
  /** its SDK's version (BW.Version), to say which one to update */
  version: string;
}
/** [serverProtocolVersion: u16][protocolVersion: u16][version: string (u8 length + utf8)] */
export const protocolServerMessage: ServerMessage = {
  type: "protocol",
  data: [
    valueToUInt16DataView(ServerProtocolVersion, true),
    valueToUInt16DataView(ProtocolVersion, true),
    Version,
  ],
};
export const protocolMessage = createServerMessage(protocolServerMessage);
export function parseProtocolMessage(
  dataView: DataView<ArrayBuffer>,
): ServerProtocol | undefined {
  if (dataView.byteLength < 4) {
    return;
  }
  const serverProtocolVersion = dataView.getUint16(0, true);
  const protocolVersion = dataView.getUint16(2, true);
  let version = "";
  if (dataView.byteLength > 4) {
    version = parseStringFromDataView(dataView, 4).string;
  }
  return { serverProtocolVersion, protocolVersion, version };
}
/** whether the other side's protocol is older ("other"), newer ("this") or the same (undefined) */
export function getOutdatedSide(
  other: ServerProtocol | undefined,
): "this" | "other" | undefined {
  if (!other) {
    // (it didn't say: an SDK from before the "protocol" message)
    return "other";
  }
  const difference =
    other.serverProtocolVersion != ServerProtocolVersion
      ? other.serverProtocolVersion - ServerProtocolVersion
      : other.protocolVersion - ProtocolVersion;
  if (difference == 0) {
    return;
  }
  return difference < 0 ? "other" : "this";
}
export function describeProtocol(protocol: ServerProtocol | undefined) {
  if (!protocol) {
    return "an older protocol";
  }
  const { serverProtocolVersion, protocolVersion, version } = protocol;
  return `server protocol ${serverProtocolVersion} and device protocol ${protocolVersion}${version ? ` (SDK ${version})` : ""}`;
}
export function describeOwnProtocol() {
  return describeProtocol({
    serverProtocolVersion: ServerProtocolVersion,
    protocolVersion: ProtocolVersion,
    version: Version,
  });
}

// STATIC MESSAGES
export const isScanningAvailableRequestMessage = createServerMessage(
  "isScanningAvailable",
);
export const isScanningRequestMessage = createServerMessage("isScanning");
export const startScanRequestMessage = createServerMessage("startScan");
export const stopScanRequestMessage = createServerMessage("stopScan");
export const discoveredDevicesMessage =
  createServerMessage("discoveredDevices");
