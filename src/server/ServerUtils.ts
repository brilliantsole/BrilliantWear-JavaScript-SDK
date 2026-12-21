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
import { DeviceTypes } from "../InformationManager.ts";
import type { DiscoveredDeviceMetadata } from "../scanner/DiscoveredDevice.ts";
import { MessageIds, createIdMessage } from "../utils/MessageIds.ts";
import { concatenateArrayBuffers } from "../utils/ArrayBufferUtils.ts";
import { createLogger } from "../utils/Logger.ts";
import {
  ProtocolVersion,
  ServerProtocolVersion,
  Version,
} from "../version.ts";
import {
  parseStringFromDataView,
  valueToUInt16DataView,
} from "../utils/ParseUtils.ts";

const logger = createLogger("ServerUtils", { log: false });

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
  // whether the server opens its Bluetooth chooser for the client: [can u8]
  "canConnectViaBluetooth",
  // client: [requestId u8]; server's answer: [requestId u8], then the picked device's key (none: no device)
  "connectViaBluetooth",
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

// DISCOVERED DEVICES
// (binary, like the device messages, so a client on any platform parses them without a JSON library)

// DEVICE KEYS
/**
 * The server identifies each device it tells clients about (discovered or connected) by a number it assigns: a u16,
 * unique on that server while it runs. Every message about a device starts with it
 */
export type DeviceKey = number;
export const DeviceKeyLength = 2;
export function serializeDeviceKey(deviceKey: DeviceKey) {
  const dataView = new DataView(new ArrayBuffer(DeviceKeyLength));
  dataView.setUint16(0, deviceKey, true);
  return dataView.buffer;
}
export function parseDeviceKey(dataView: DataView<ArrayBuffer>, byteOffset = 0) {
  if (byteOffset + DeviceKeyLength > dataView.byteLength) {
    return {};
  }
  return { deviceKey: dataView.getUint16(byteOffset, true) as DeviceKey, byteOffset: byteOffset + DeviceKeyLength };
}

/**
 * The fields of a "discoveredDevice" message, by index: after its device key (u16), each field sent is
 * [key u8][length u8][value]:
 * - "name": UTF-8
 * - "deviceType": u8, its index in DeviceTypes
 * - "rssi": i8 (dBm)
 * - "ipAddress": UTF-8 (empty: none)
 * - "bluetoothId": UTF-8, the id the server's Bluetooth knows it by (empty: none)
 *
 * The first message about a device has all of them; later ones only those that changed. A client skips a field it
 * doesn't know (new ones are added at the end)
 */
export const DiscoveredDeviceMessageKeys = ["name", "deviceType", "rssi", "ipAddress", "bluetoothId"] as const;
export type DiscoveredDeviceMessageKey = (typeof DiscoveredDeviceMessageKeys)[number];

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();
/** UTF-8, cut to at most 255 bytes (whole characters) */
function encodeShortString(string: string) {
  let bytes = textEncoder.encode(string);
  while (bytes.byteLength > 255) {
    string = string.slice(0, -1);
    bytes = textEncoder.encode(string);
  }
  return bytes;
}

/** a "discoveredDevice" message's data: the given fields (all of them by default) */
export function serializeDiscoveredDevice(
  deviceKey: DeviceKey,
  metadata: Partial<DiscoveredDeviceMetadata> & { bluetoothId: string },
  keys: readonly DiscoveredDeviceMessageKey[] = DiscoveredDeviceMessageKeys,
) {
  const bytes: number[] = [...new Uint8Array(serializeDeviceKey(deviceKey))];
  for (const key of DiscoveredDeviceMessageKeys) {
    if (!keys.includes(key)) {
      continue;
    }
    let value: Uint8Array | number[];
    switch (key) {
      case "name":
        value = encodeShortString(metadata.name ?? "");
        break;
      case "deviceType": {
        const index = metadata.deviceType == undefined ? -1 : DeviceTypes.indexOf(metadata.deviceType);
        if (index < 0) {
          continue;
        }
        value = [index];
        break;
      }
      case "rssi":
        value = [Math.max(-128, Math.min(127, Math.round(metadata.rssi ?? 0))) & 255];
        break;
      case "ipAddress":
        value = encodeShortString(metadata.ipAddress ?? "");
        break;
      case "bluetoothId":
        value = encodeShortString(metadata.bluetoothId ?? "");
        break;
    }
    bytes.push(DiscoveredDeviceMessageKeys.indexOf(key), value.length, ...value);
  }
  return Uint8Array.from(bytes).buffer;
}

/** a "discoveredDevice" message's data: its device key and the fields it has */
export function parseDiscoveredDevice(dataView: DataView<ArrayBuffer>, byteOffset = 0) {
  const { deviceKey, byteOffset: _byteOffset } = parseDeviceKey(dataView, byteOffset);
  if (deviceKey == undefined) {
    return {};
  }
  byteOffset = _byteOffset!;
  const metadata: Partial<DiscoveredDeviceMetadata> = {};
  while (byteOffset + 2 <= dataView.byteLength) {
    const keyIndex = dataView.getUint8(byteOffset);
    const length = dataView.getUint8(byteOffset + 1);
    byteOffset += 2;
    if (byteOffset + length > dataView.byteLength) {
      break;
    }
    const value = new Uint8Array(dataView.buffer, dataView.byteOffset + byteOffset, length);
    byteOffset += length;
    const key = DiscoveredDeviceMessageKeys[keyIndex];
    switch (key) {
      case "name":
        metadata.name = textDecoder.decode(value);
        break;
      case "deviceType": {
        const deviceType = DeviceTypes[value[0]];
        if (length >= 1 && deviceType) {
          metadata.deviceType = deviceType;
        } else {
          logger.warn(`unknown deviceType index ${value[0]}`);
        }
        break;
      }
      case "rssi":
        if (length >= 1) {
          metadata.rssi = new Int8Array(value.buffer, value.byteOffset, 1)[0];
        }
        break;
      case "ipAddress": {
        const ipAddress = textDecoder.decode(value);
        metadata.ipAddress = ipAddress || undefined;
        break;
      }
      case "bluetoothId":
        metadata.bluetoothId = textDecoder.decode(value);
        break;
      default:
        // (a field added after this SDK: skipped)
        logger.log(`skipping discovered device field ${keyIndex}`);
        break;
    }
  }
  return { deviceKey, metadata };
}

/** a device the server shares: its key, and the id its Bluetooth knows it by (empty: none) */
export interface ConnectedDeviceEntry {
  deviceKey: DeviceKey;
  bluetoothId: string;
}
/** a "connectedDevices" message's data: each device as [key u16][bluetoothId: length u8, UTF-8] */
export function serializeConnectedDevices(entries: ConnectedDeviceEntry[]) {
  const bytes: number[] = [];
  for (const { deviceKey, bluetoothId } of entries) {
    const encoded = encodeShortString(bluetoothId);
    bytes.push(...new Uint8Array(serializeDeviceKey(deviceKey)), encoded.byteLength, ...encoded);
  }
  return Uint8Array.from(bytes).buffer;
}
export function parseConnectedDevices(dataView: DataView<ArrayBuffer>, byteOffset = 0) {
  const entries: ConnectedDeviceEntry[] = [];
  while (byteOffset < dataView.byteLength) {
    const { deviceKey, byteOffset: _byteOffset } = parseDeviceKey(dataView, byteOffset);
    if (deviceKey == undefined) {
      break;
    }
    const { string: bluetoothId, byteOffset: __byteOffset } = parseStringFromDataView(dataView, _byteOffset!);
    byteOffset = __byteOffset;
    entries.push({ deviceKey, bluetoothId });
  }
  return entries;
}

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
  logger.log("createMessage", ...messages);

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

    logger.assertEnumWithError(enumeration, message.type);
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
  logger.log("messageBuffers", ...messageBuffers);
  return concatenateArrayBuffers(...messageBuffers);
}

export type ServerMessage = Message<ServerMessageType>;
export type ServerMessageOrMessageType =
  MessageOrMessageType<ServerMessageType>;
export function createServerMessage(...messages: ServerMessageOrMessageType[]) {
  logger.log("createServerMessage", ...messages);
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

/** a device's own messages, plus the server's messages about it (eg "isConnected": whether it's connected) */
export type ServerDeviceMessageType = ConnectionMessageType | DeviceMessageType | "isConnected";
export type DeviceMessage = Message<ServerDeviceMessageType>;
export type DeviceMessageOrMessageType = MessageOrMessageType<ServerDeviceMessageType>;
/** a device's messages from a server to a client */
export function createDeviceMessage(...messages: DeviceMessageOrMessageType[]) {
  logger.log("createDeviceMessage", ...messages);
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
  logger.log("createClientDeviceMessage", ...messages);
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

export const ServerTypes = ["window", "webSocket", "udp", "broadcast"] as const;
export type ServerType = (typeof ServerTypes)[number];

/**
 * The largest message (in bytes) sent to/from a client of each server type.
 * - window, broadcast: postMessage has no real limit and copies at memory speed, so this is as big as our messages
 *   allow: lengths are 2 bytes (65535 max) and messages are nested (a file block in a device message in a server
 *   message), so it leaves room for their headers. Bigger means fewer round trips (eg 2 blocks for a 100 KB file
 *   instead of 20)
 * - udp: under a network packet (~1500 bytes), so a message is never fragmented (losing one fragment loses it all)
 * - webSocket: small, so one big message doesn't hold up the ones behind it (eg sensor data) on a slow network
 */
export const serverMtus: Record<ServerType, number> = {
  udp: 1024,
  webSocket: 1024,
  window: 1024 * 60,
  broadcast: 1024 * 60,
};

/** a server's own events (BaseServer's, and ServerManager's "server…" events) */
export const ServerEventTypes = ["clientConnected", "clientNotConnected"] as const;
export type ServerEventType = (typeof ServerEventTypes)[number];
