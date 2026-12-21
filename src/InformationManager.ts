import { ConnectionType } from "./connection/BaseConnectionManager.ts";
import Device from "./Device.ts";
import { SendMessagesCallback } from "./DeviceMessages.ts";
import { createLogger } from "./utils/Logger.ts";
import EventDispatcher from "./utils/EventDispatcher.ts";
import { enumToArrayBuffer } from "./utils/ParseUtils.ts";
import { textDecoder, textEncoder } from "./utils/Text.ts";
import autoBind from "auto-bind";

const logger = createLogger("InformationManager", { log: false });

export const DeviceTypes = [
  "leftInsole",
  "rightInsole",
  "leftGlove",
  "rightGlove",
  "glasses",
  "generic",
  "leftRing",
  "rightRing",
  "leftWristband",
  "rightWristband",
] as const;
export type DeviceType = (typeof DeviceTypes)[number];

export const Sides = ["left", "right"] as const;
export type Side = (typeof Sides)[number];

/**
 * What the device says about charging (the "isCharging" message's byte):
 * - "notCharging" (0), "charging" (1)
 * - "notSupported" (2): the device can't tell whether it's charging (eg no charger chip it can ask)
 * - "unknown" (3): it can tell, but doesn't know yet (eg its charger chip hasn't answered). Also the value before the
 *   device has said anything
 */
export const ChargingStatuses = ["notCharging", "charging", "notSupported", "unknown"] as const;
export type ChargingStatus = (typeof ChargingStatuses)[number];

export const MinNameLength = 2;
export const MaxNameLength = 30;

export const InformationMessageTypes = [
  "isCharging",
  "getMtu",
  "getId",
  "getName",
  "setName",
  "getType",
  "setType",
  "getCurrentTime",
  "setCurrentTime",
  /**
   * asks the device for everything the SDK needs to know about it: it sends its replies to the "get" messages its
   * firmware has, then replies to this one - so once that arrives, the SDK has all of it
   */
  "getRequiredInformation",
  /** whether the device takes commands and settings (a device that requires authentication ignores them until then) */
  "isAuthenticated",
  /** the types the device can be set to (its firmware's list), the default first */
  "getAvailableTypes",
] as const;
export type InformationMessageType = (typeof InformationMessageTypes)[number];

/** (named after the values they update: see the getters of the same names) */
export const InformationEventTypes = [
  "isCharging",
  "mtu",
  "id",
  "name",
  "type",
  "isAuthenticated",
  "availableTypes",
] as const;
export type InformationEventType = (typeof InformationEventTypes)[number];

export interface InformationEventMessages {
  isCharging: { isCharging: boolean; chargingStatus: ChargingStatus };
  mtu: { mtu: number };
  id: { id: string };
  name: { name: string };
  type: { type: DeviceType };
  isAuthenticated: { isAuthenticated: boolean };
  availableTypes: { availableTypes: DeviceType[] };
}

export type InformationEventDispatcher = EventDispatcher<
  Device,
  InformationEventType,
  InformationEventMessages
>;
export type SendInformationMessagesCallback =
  SendMessagesCallback<InformationMessageType>;

class InformationManager {
  constructor() {
    autoBind(this);
  }

  sendMessages!: SendInformationMessagesCallback;

  eventDispatcher!: InformationEventDispatcher;
  get #dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }
  get waitForEvent() {
    return this.eventDispatcher.waitForEvent;
  }

  // PROPERTIES

  #chargingStatus: ChargingStatus = "unknown";
  /** whether it's charging, or "notSupported" if the device can't tell, or "unknown" if it doesn't know yet */
  get chargingStatus() {
    return this.#chargingStatus;
  }
  /** true only while it's charging (false if the device can't tell: see chargingStatus) */
  get isCharging() {
    return this.#chargingStatus == "charging";
  }
  #updateChargingStatus(updatedChargingStatus: ChargingStatus) {
    this.#chargingStatus = updatedChargingStatus;
    logger.log({ chargingStatus: this.#chargingStatus });
    this.#dispatchEvent("isCharging", {
      isCharging: this.isCharging,
      chargingStatus: this.#chargingStatus,
    });
  }

  #id!: string;
  get id() {
    return this.#id;
  }
  #updateId(updatedId: string) {
    logger.assertTypeWithError(updatedId, "string");
    this.#id = updatedId;
    logger.log({ id: this.#id });
    this.#dispatchEvent("id", { id: this.#id });
  }

  #name = "";
  get name() {
    return this.#name;
  }

  updateName(updatedName: string) {
    logger.assertTypeWithError(updatedName, "string");
    this.#name = updatedName;
    logger.log({ updatedName: this.#name });
    this.#dispatchEvent("name", { name: this.#name });
  }
  async setName(newName: string) {
    logger.assertTypeWithError(newName, "string");
    logger.assertRangeWithError(
      "newName",
      newName.length,
      MinNameLength,
      MaxNameLength,
    );
    const setNameData = textEncoder.encode(newName);
    logger.log({ setNameData });

    const promise = this.waitForEvent("name");
    this.sendMessages([{ type: "setName", data: setNameData.buffer }]);
    await promise;
  }

  // TYPE
  #type!: DeviceType;
  get type() {
    return this.#type;
  }
  get typeEnum() {
    return DeviceTypes.indexOf(this.type);
  }
  #assertValidDeviceType(type: DeviceType) {
    logger.assertEnumWithError(DeviceTypes, type);
  }
  #assertValidDeviceTypeEnum(typeEnum: number) {
    logger.assertTypeWithError(typeEnum, "number");
    logger.assertWithError(
      typeEnum in DeviceTypes,
      `invalid typeEnum ${typeEnum}`,
    );
  }
  updateType(updatedType: DeviceType) {
    this.#assertValidDeviceType(updatedType);
    // if (updatedType == this.type) {
    //   logger.log("redundant type assignment");
    //   return;
    // }
    this.#type = updatedType;
    logger.log({ updatedType: this.#type });

    this.#dispatchEvent("type", { type: this.#type });
  }
  #availableTypes: DeviceType[] = [];
  /** the types the device can be set to (its firmware decides), the default first, eg ["generic", "leftInsole", ...] */
  get availableTypes() {
    return this.#availableTypes.slice();
  }
  /** whether the device's type can be changed (it has more than one available type) */
  get canSetType() {
    return this.#availableTypes.length > 1;
  }
  #updateAvailableTypes(availableTypes: DeviceType[]) {
    this.#availableTypes = availableTypes;
    logger.log({ availableTypes });
    this.#dispatchEvent("availableTypes", {
      availableTypes: this.availableTypes,
    });
  }

  /**
   * Sets the device's type (it keeps it)
   * @throws {Error} if "newType" isn't one of the device's availableTypes
   */
  async setType(newType: DeviceType) {
    this.#assertValidDeviceType(newType);
    logger.assertWithError(
      this.#availableTypes.includes(newType),
      `this device can't be set to "${newType}" (its availableTypes: ${this.#availableTypes.map((type) => `"${type}"`).join(", ") || "none"})`,
    );
    const promise = this.waitForEvent("type");
    this.sendMessages([
      { type: "setType", data: enumToArrayBuffer(DeviceTypes, newType) },
    ]);
    await promise;
  }

  get isInsole() {
    switch (this.type) {
      case "leftInsole":
      case "rightInsole":
        return true;
      default:
        return false;
    }
  }

  get isGlove() {
    switch (this.type) {
      case "leftGlove":
      case "rightGlove":
        return true;
      default:
        return false;
    }
  }

  get isGlasses() {
    switch (this.type) {
      case "glasses":
        return true;
      default:
        return false;
    }
  }

  get isRing() {
    switch (this.type) {
      case "leftRing":
      case "rightRing":
        return true;
      default:
        return false;
    }
  }

  get isWristband() {
    switch (this.type) {
      case "leftWristband":
      case "rightWristband":
        return true;
      default:
        return false;
    }
  }

  get isGeneric() {
    switch (this.type) {
      case "generic":
        return true;
      default:
        return false;
    }
  }

  get side(): Side {
    switch (this.type) {
      case "leftInsole":
      case "leftGlove":
      case "leftRing":
      case "leftWristband":
        return "left";
      case "rightInsole":
      case "rightGlove":
      case "rightRing":
      case "rightWristband":
        return "right";
      default:
        return "left";
    }
  }

  #mtu = 0;
  get mtu() {
    return this.#mtu;
  }
  #updateMtu(newMtu: number) {
    logger.assertTypeWithError(newMtu, "number");
    // if (this.#mtu == newMtu) {
    //   logger.log("redundant mtu assignment", newMtu);
    //   return;
    // }
    this.#mtu = newMtu;

    this.#dispatchEvent("mtu", { mtu: this.#mtu });
  }

  #isCurrentTimeSet = false;
  get isCurrentTimeSet() {
    return this.#isCurrentTimeSet;
  }

  #currentTimeThreshold = 10_000;
  #onCurrentTime(currentTime: number) {
    logger.log({ currentTime });
    const timeDifference = Date.now() - currentTime;
    const absTimeDifference = Math.abs(timeDifference);
    logger.log({ timeDifference, absTimeDifference });
    this.#isCurrentTimeSet = currentTime != 0;
    if (false) {
      this.#isCurrentTimeSet &&= absTimeDifference < this.#currentTimeThreshold;
    }
    logger.log("isCurrentTimeSet", this.#isCurrentTimeSet);
    if (!this.#isCurrentTimeSet) {
      this.#setCurrentTime(false);
    }
  }
  async #setCurrentTime(sendImmediately?: boolean) {
    const now = Date.now();
    logger.log("setting current time...", { now });
    const dataView = new DataView(new ArrayBuffer(8));
    dataView.setBigUint64(0, BigInt(now), true);
    // (the device replies with its time, but nothing waits for it)
    await this.sendMessages(
      [{ type: "setCurrentTime", data: dataView.buffer }],
      sendImmediately,
    );
  }

  // MESSAGE
  parseMessage(
    messageType: InformationMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    logger.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "isCharging":
        // (a value newer firmware might add counts as "unknown")
        const chargingStatus = ChargingStatuses[dataView.getUint8(0)] ?? "unknown";
        logger.log({ chargingStatus });
        this.#updateChargingStatus(chargingStatus);
        break;
      case "getId":
        const id = textDecoder.decode(dataView.buffer);
        logger.log({ id });
        this.#updateId(id);
        break;
      case "getName":
      case "setName":
        const name = textDecoder.decode(dataView.buffer);
        logger.log({ name });
        this.updateName(name);
        break;
      case "getType":
      case "setType":
        const typeEnum = dataView.getUint8(0);
        const type = DeviceTypes[typeEnum];
        logger.log({ typeEnum, type });
        this.updateType(type);
        break;
      case "getAvailableTypes": {
        // (types newer firmware might add are left out)
        const availableTypes = Array.from(
          new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength),
        )
          .map((typeEnum) => DeviceTypes[typeEnum])
          .filter((type) => type != undefined);
        this.#updateAvailableTypes(availableTypes);
        break;
      }
      case "getMtu":
        let mtu = dataView.getUint16(0, true);
        if (
          this.connectionType != "client" &&
          this.connectionType != "webSocket" &&
          this.connectionType != "udp" &&
          this.connectionType != "virtual"
        ) {
          mtu = Math.min(mtu, 512);
        }
        logger.log({ mtu });
        this.#updateMtu(mtu);
        break;
      case "getCurrentTime":
      case "setCurrentTime":
        const currentTime = Number(dataView.getBigUint64(0, true));
        this.#onCurrentTime(currentTime);
        break;
      case "getRequiredInformation":
        // (the end of the required information: see Device)
        break;
      case "isAuthenticated":
        this.#isAuthenticated = dataView.getUint8(0) != 0;
        logger.log({ isAuthenticated: this.#isAuthenticated });
        this.#dispatchEvent("isAuthenticated", {
          isAuthenticated: this.#isAuthenticated,
        });
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }

  #isAuthenticated?: boolean;
  /** whether the device takes commands and settings (undefined if its firmware doesn't say: then it does) */
  get isAuthenticated() {
    return this.#isAuthenticated;
  }

  clear() {
    this.#isCurrentTimeSet = false;
    this.#mtu = 0;
    this.#isAuthenticated = undefined;
  }

  connectionType?: ConnectionType;
}

export default InformationManager;
