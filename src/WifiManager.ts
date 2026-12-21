import Device from "./Device.ts";
import { SendMessagesCallback } from "./DeviceMessages.ts";
import {
  BaseExtendedFileConfiguration,
  BaseFileConfiguration,
} from "./FileTransferManager.ts";
import { valueToUInt8ArrayBuffer } from "./utils/ArrayBufferUtils.ts";
import { createLogger } from "./utils/Logger.ts";
import { isInNode } from "./utils/environment.ts";
import EventDispatcher from "./utils/EventDispatcher.ts";
import { textDecoder, textEncoder } from "./utils/Text.ts";
import autoBind from "auto-bind";

const logger = createLogger("WifiManager", { log: false });

export const MinWifiSSIDLength = 1;
export const MaxWifiSSIDLength = 32;

export const MinWifiPasswordLength = 8;
export const MaxWifiPasswordLength = 64;

export const WifiMessageTypes = [
  "isWifiAvailable",
  "getWifiConfiguration",
  "setWifiConfiguration",
  "wifiStatus",
  "ipAddress",
] as const;
export type WifiMessageType = (typeof WifiMessageTypes)[number];

/** join a network (wifiSSID and wifiPassword), or be an access point named after the device (open, or with wifiPassword) */
export const WifiModes = ["station", "accessPoint"] as const;
export type WifiMode = (typeof WifiModes)[number];

/** what the device's Wi-Fi is doing */
export const WifiStatuses = [
  /** the connection isn't enabled */
  "disabled",
  /** joining the network, or rejoining it after losing it */
  "connecting",
  /** joined, with an IP address */
  "connected",
  /** the access point is up */
  "accessPoint",
  /** station mode with no wifiSSID */
  "noSsid",
  /** the network isn't in range (it keeps looking, less often over time) */
  "notFound",
  /** the network rejected the password (it stops until the SSID, password or mode changes, or the connection is enabled again) */
  "wrongPassword",
  /** couldn't join for another reason (it keeps trying) */
  "failed",
] as const;
export type WifiStatus = (typeof WifiStatuses)[number];

/** a device's address when it's an access point (wifiMode "accessPoint") */
export const WifiAccessPointIpAddress = "192.168.4.1";
/**
 * a device's name on the local network: "brilliantsole-<id>.local" (in station and access point mode). It comes from
 * the device's id, so renaming the device doesn't change it. Devices also advertise a "_brilliantsole._tcp" mDNS
 * service, which Node.js and native apps can browse for (browsers can't)
 */
export function getWifiHostname(id: string) {
  return `brilliantsole-${id.toLowerCase()}.local`;
}

// (on the wire, the configuration is [type u8][length u8][value]..., and unknown types are skipped)
export const WifiConfigurationTypes = [
  /** utf-8, up to MaxWifiSSIDLength bytes ("" for none) */
  "ssid",
  /** set: utf-8, MinWifiPasswordLength to MaxWifiPasswordLength bytes ("" for none). get: [u8] 1 if one is set */
  "password",
  /** [u8] whether the device connects */
  "enabled",
  /** [u8] WifiModes */
  "mode",
] as const;
export type WifiConfigurationType = (typeof WifiConfigurationTypes)[number];

/** the device's Wi-Fi settings (the password itself never leaves the device: only whether it has one) */
export type WifiConfiguration = {
  ssid: string;
  hasPassword: boolean;
  enabled: boolean;
  mode: WifiMode;
};
/** what setWifiConfiguration takes: any of these, changed together (one reconnect) */
export type WifiConfigurationUpdate = {
  /** "" clears it */
  ssid?: string;
  /** "" clears it */
  password?: string;
  enabled?: boolean;
  mode?: WifiMode;
};

export const WifiEventTypes = [
  "isWifiAvailable",
  "wifiConfiguration",
  "wifiStatus",
  "ipAddress",
  "isWifiConnected",
] as const;
export type WifiEventType = (typeof WifiEventTypes)[number];

export interface WifiEventMessages {
  isWifiAvailable: { isWifiAvailable: boolean };
  wifiConfiguration: { wifiConfiguration: WifiConfiguration };
  wifiStatus: { wifiStatus: WifiStatus };
  isWifiConnected: { isWifiConnected: boolean };
  ipAddress: { ipAddress?: string };
}

export type WifiEventDispatcher = EventDispatcher<
  Device,
  WifiEventType,
  WifiEventMessages
>;
export type SendWifiMessagesCallback = SendMessagesCallback<WifiMessageType>;

class WifiManager {
  constructor() {
    autoBind(this);
  }

  sendMessages!: SendWifiMessagesCallback;

  eventDispatcher!: WifiEventDispatcher;
  get #dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }
  get waitForEvent() {
    return this.eventDispatcher.waitForEvent;
  }

  // PROPERTIES

  #isWifiAvailable = false;
  get isWifiAvailable() {
    return this.#isWifiAvailable;
  }
  #updateIsWifiAvailable(updatedIsWifiAvailable: boolean) {
    logger.assertTypeWithError(updatedIsWifiAvailable, "boolean");
    this.#isWifiAvailable = updatedIsWifiAvailable;
    logger.log({ isWifiAvailable: this.#isWifiAvailable });
    this.#dispatchEvent("isWifiAvailable", {
      isWifiAvailable: this.#isWifiAvailable,
    });
  }

  #assertWifiIsAvailable() {
    logger.assertWithError(this.#isWifiAvailable, "wifi is not available");
  }

  // WIFI CONFIGURATION
  #wifiConfiguration: WifiConfiguration = {
    ssid: "",
    hasPassword: false,
    enabled: false,
    mode: "station",
  };
  /** the device's Wi-Fi settings: ssid, hasPassword (the password itself can't be read back), enabled, mode */
  get wifiConfiguration() {
    return this.#wifiConfiguration;
  }
  get wifiSSID() {
    return this.#wifiConfiguration.ssid;
  }
  /** whether the device has a wifi password (it can't be read back) */
  get hasWifiPassword() {
    return this.#wifiConfiguration.hasPassword;
  }
  get wifiConnectionEnabled() {
    return this.#wifiConfiguration.enabled;
  }
  get wifiMode() {
    return this.#wifiConfiguration.mode;
  }

  #parseWifiConfiguration(dataView: DataView<ArrayBuffer>) {
    // (a new object each time, so one the app kept doesn't change under it)
    const wifiConfiguration = { ...this.#wifiConfiguration };
    let offset = 0;
    while (offset + 2 <= dataView.byteLength) {
      const type = WifiConfigurationTypes[dataView.getUint8(offset++)];
      const length = dataView.getUint8(offset++);
      if (offset + length > dataView.byteLength) {
        break;
      }
      const value = new DataView(dataView.buffer, dataView.byteOffset + offset, length);
      offset += length;
      switch (type) {
        case "ssid":
          wifiConfiguration.ssid = textDecoder.decode(
            new Uint8Array(value.buffer, value.byteOffset, value.byteLength),
          );
          break;
        case "password":
          wifiConfiguration.hasPassword = length > 0 && value.getUint8(0) != 0;
          break;
        case "enabled":
          if (length == 1) {
            wifiConfiguration.enabled = value.getUint8(0) != 0;
          }
          break;
        case "mode":
          if (length == 1) {
            wifiConfiguration.mode = WifiModes[value.getUint8(0)] ?? "station";
          }
          break;
        default:
          logger.log("skipping an unknown wifi configuration type");
          break;
      }
    }
    this.#wifiConfiguration = wifiConfiguration;
    logger.log({ wifiConfiguration });
    this.#dispatchEvent("wifiConfiguration", { wifiConfiguration });
  }

  /**
   * Changes some of the device's Wi-Fi settings together (one reconnect), and resolves with its configuration once the
   * device has applied them. When the connection is enabled, the device rejoins with the new settings right away (also
   * after "wrongPassword"). Throws for an ssid or password of the wrong length, or an unknown mode
   */
  async setWifiConfiguration(
    newWifiConfiguration: WifiConfigurationUpdate,
    sendImmediately: boolean = true,
  ) {
    this.#assertWifiIsAvailable();
    const bytes: number[] = [];
    const add = (type: WifiConfigurationType, value: ArrayLike<number>) =>
      bytes.push(WifiConfigurationTypes.indexOf(type), value.length, ...Array.from(value));
    const { ssid, password, enabled, mode } = newWifiConfiguration;
    if (ssid != undefined) {
      logger.assertTypeWithError(ssid, "string");
      const encoded = textEncoder.encode(ssid);
      if (encoded.length > 0) {
        logger.assertRangeWithError("wifiSSID", encoded.length, MinWifiSSIDLength, MaxWifiSSIDLength);
      }
      if (ssid != this.#wifiConfiguration.ssid) {
        add("ssid", encoded);
      }
    }
    if (password != undefined) {
      logger.assertTypeWithError(password, "string");
      const encoded = textEncoder.encode(password);
      if (encoded.length > 0) {
        logger.assertRangeWithError("wifiPassword", encoded.length, MinWifiPasswordLength, MaxWifiPasswordLength);
      }
      // (always sent: the device's password can't be compared)
      add("password", encoded);
    }
    if (enabled != undefined) {
      logger.assertTypeWithError(enabled, "boolean");
      if (enabled != this.#wifiConfiguration.enabled) {
        add("enabled", [enabled ? 1 : 0]);
      }
    }
    if (mode != undefined) {
      logger.assertEnumWithError(WifiModes, mode);
      if (mode != this.#wifiConfiguration.mode) {
        add("mode", [WifiModes.indexOf(mode)]);
      }
    }
    if (bytes.length == 0) {
      logger.log("redundant wifi configuration");
      return this.#wifiConfiguration;
    }
    const promise = this.waitForEvent("wifiConfiguration");
    this.sendMessages(
      [{ type: "setWifiConfiguration", data: Uint8Array.from(bytes).buffer }],
      sendImmediately,
    );
    await promise;
    return this.#wifiConfiguration;
  }

  /** "" clears it. When the connection is enabled, the device rejoins with it right away */
  async setWifiSSID(newWifiSSID: string) {
    await this.setWifiConfiguration({ ssid: newWifiSSID });
  }
  /**
   * sets the device's wifi password ("" clears it) - it can't be read back, only hasWifiPassword. When the connection is
   * enabled, the device rejoins with it right away (also after "wrongPassword")
   */
  async setWifiPassword(newWifiPassword: string) {
    await this.setWifiConfiguration({ password: newWifiPassword });
  }
  async setWifiConnectionEnabled(
    newWifiConnectionEnabled: boolean,
    sendImmediately: boolean = true,
  ) {
    await this.setWifiConfiguration({ enabled: newWifiConnectionEnabled }, sendImmediately);
  }
  async toggleWifiConnection() {
    return this.setWifiConnectionEnabled(!this.wifiConnectionEnabled);
  }
  async enableWifiConnection() {
    return this.setWifiConnectionEnabled(true);
  }
  async disableWifiConnection() {
    return this.setWifiConnectionEnabled(false);
  }
  /** "station" joins wifiSSID; "accessPoint" makes the device its own network. When enabled, it switches right away */
  async setWifiMode(newWifiMode: WifiMode, sendImmediately: boolean = true) {
    await this.setWifiConfiguration({ mode: newWifiMode }, sendImmediately);
  }

  // WIFI STATUS
  #wifiStatus: WifiStatus = "disabled";
  get wifiStatus() {
    return this.#wifiStatus;
  }
  #updateWifiStatus(wifiStatus: WifiStatus) {
    this.#wifiStatus = wifiStatus;
    logger.log({ wifiStatus });
    this.#dispatchEvent("wifiStatus", { wifiStatus });
    const isWifiConnected = this.isWifiConnected;
    if (isWifiConnected != this.#wasWifiConnected) {
      this.#wasWifiConnected = isWifiConnected;
      this.#dispatchEvent("isWifiConnected", { isWifiConnected });
    }
  }

  // IS WIFI CONNECTED
  #wasWifiConnected = false;
  /** joined a network, or the access point is up (so the device can be reached at ipAddress) */
  get isWifiConnected() {
    return this.#wifiStatus == "connected" || this.#wifiStatus == "accessPoint";
  }

  // IP ADDRESS
  #ipAddress?: string;
  get ipAddress() {
    return this.#ipAddress;
  }

  #updateIpAddress(updatedIpAddress?: string) {
    this.#ipAddress = updatedIpAddress;
    logger.log({ ipAddress: this.#ipAddress });
    this.#dispatchEvent("ipAddress", {
      ipAddress: this.#ipAddress,
    });
  }

  // MESSAGE
  parseMessage(
    messageType: WifiMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    logger.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "isWifiAvailable":
        const isWifiAvailable = Boolean(dataView.getUint8(0));
        logger.log({ isWifiAvailable });
        this.#updateIsWifiAvailable(isWifiAvailable);
        break;
      case "getWifiConfiguration":
      case "setWifiConfiguration":
        this.#parseWifiConfiguration(dataView);
        break;
      case "wifiStatus":
        this.#updateWifiStatus(WifiStatuses[dataView.getUint8(0)] ?? "failed");
        break;
      case "ipAddress":
        let ipAddress: string | undefined = undefined;
        if (dataView.byteLength == 4) {
          ipAddress = new Uint8Array(dataView.buffer.slice(0, 4)).join(".");
        }
        logger.log({ ipAddress });
        this.#updateIpAddress(ipAddress);
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }

  clear() {
    this.#wifiConfiguration = {
      ssid: "",
      hasPassword: false,
      enabled: false,
      mode: "station",
    };
    this.#ipAddress = "";
    this.#wifiStatus = "disabled";
    this.#wasWifiConnected = false;
    this.#isWifiAvailable = false;
  }
}

export default WifiManager;
