import { ConnectionType } from "./connection/BaseConnectionManager.ts";
import Device, { SendMessagesCallback } from "./Device.ts";
import { createConsole } from "./utils/Console.ts";
import EventDispatcher from "./utils/EventDispatcher.ts";
import { enumToArrayBuffer } from "./utils/ParseUtils.ts";
import { textDecoder, textEncoder } from "./utils/Text.ts";
import autoBind from "auto-bind";

const _console = createConsole("InformationManager", { log: false });

export const DeviceTypes = [
  "leftInsole",
  "rightInsole",
  "leftGlove",
  "rightGlove",
  "glasses",
  "generic",
  "leftRing",
  "rightRing",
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
] as const;
export type InformationMessageType = (typeof InformationMessageTypes)[number];

export const InformationEventTypes = InformationMessageTypes;
export type InformationEventType = (typeof InformationEventTypes)[number];

export interface InformationEventMessages {
  isCharging: { isCharging: boolean; chargingStatus: ChargingStatus };
  getMtu: { mtu: number };
  getId: { id: string };
  getName: { name: string };
  getType: { type: DeviceType };
  getCurrentTime: { currentTime: number };
  isAuthenticated: { isAuthenticated: boolean };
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
    _console.log({ chargingStatus: this.#chargingStatus });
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
    _console.assertTypeWithError(updatedId, "string");
    this.#id = updatedId;
    _console.log({ id: this.#id });
    this.#dispatchEvent("getId", { id: this.#id });
  }

  #name = "";
  get name() {
    return this.#name;
  }

  updateName(updatedName: string) {
    _console.assertTypeWithError(updatedName, "string");
    this.#name = updatedName;
    _console.log({ updatedName: this.#name });
    this.#dispatchEvent("getName", { name: this.#name });
  }
  async setName(newName: string) {
    _console.assertTypeWithError(newName, "string");
    _console.assertRangeWithError(
      "newName",
      newName.length,
      MinNameLength,
      MaxNameLength,
    );
    const setNameData = textEncoder.encode(newName);
    _console.log({ setNameData });

    const promise = this.waitForEvent("getName");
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
    _console.assertEnumWithError(DeviceTypes, type);
  }
  #assertValidDeviceTypeEnum(typeEnum: number) {
    _console.assertTypeWithError(typeEnum, "number");
    _console.assertWithError(
      typeEnum in DeviceTypes,
      `invalid typeEnum ${typeEnum}`,
    );
  }
  updateType(updatedType: DeviceType) {
    this.#assertValidDeviceType(updatedType);
    // if (updatedType == this.type) {
    //   _console.log("redundant type assignment");
    //   return;
    // }
    this.#type = updatedType;
    _console.log({ updatedType: this.#type });

    this.#dispatchEvent("getType", { type: this.#type });
  }
  async setType(newType: DeviceType) {
    this.#assertValidDeviceType(newType);
    const promise = this.waitForEvent("getType");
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
        return "left";
      case "rightInsole":
      case "rightGlove":
      case "rightRing":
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
    _console.assertTypeWithError(newMtu, "number");
    // if (this.#mtu == newMtu) {
    //   _console.log("redundant mtu assignment", newMtu);
    //   return;
    // }
    this.#mtu = newMtu;

    this.#dispatchEvent("getMtu", { mtu: this.#mtu });
  }

  #isCurrentTimeSet = false;
  get isCurrentTimeSet() {
    return this.#isCurrentTimeSet;
  }

  #currentTimeThreshold = 10_000;
  #onCurrentTime(currentTime: number) {
    _console.log({ currentTime });
    const timeDifference = Date.now() - currentTime;
    const absTimeDifference = Math.abs(timeDifference);
    _console.log({ timeDifference, absTimeDifference });
    this.#isCurrentTimeSet = currentTime != 0;
    if (false) {
      this.#isCurrentTimeSet &&= absTimeDifference < this.#currentTimeThreshold;
    }
    _console.log("isCurrentTimeSet", this.#isCurrentTimeSet);
    if (!this.#isCurrentTimeSet) {
      this.#setCurrentTime(false);
    }
  }
  async #setCurrentTime(sendImmediately?: boolean) {
    const now = Date.now();
    _console.log("setting current time...", { now });
    const dataView = new DataView(new ArrayBuffer(8));
    dataView.setBigUint64(0, BigInt(now), true);
    const promise = this.waitForEvent("getCurrentTime");
    this.sendMessages(
      [{ type: "setCurrentTime", data: dataView.buffer }],
      sendImmediately,
    );
    await promise;
  }

  // MESSAGE
  parseMessage(
    messageType: InformationMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    _console.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "isCharging":
        // (a value newer firmware might add counts as "unknown")
        const chargingStatus = ChargingStatuses[dataView.getUint8(0)] ?? "unknown";
        _console.log({ chargingStatus });
        this.#updateChargingStatus(chargingStatus);
        break;
      case "getId":
        const id = textDecoder.decode(dataView.buffer);
        _console.log({ id });
        this.#updateId(id);
        break;
      case "getName":
      case "setName":
        const name = textDecoder.decode(dataView.buffer);
        _console.log({ name });
        this.updateName(name);
        break;
      case "getType":
      case "setType":
        const typeEnum = dataView.getUint8(0);
        const type = DeviceTypes[typeEnum];
        _console.log({ typeEnum, type });
        this.updateType(type);
        break;
      case "getMtu":
        let mtu = dataView.getUint16(0, true);
        if (
          this.connectionType != "client" &&
          this.connectionType != "webSocket" &&
          this.connectionType != "udp"
        ) {
          mtu = Math.min(mtu, 512);
        }
        _console.log({ mtu });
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
        _console.log({ isAuthenticated: this.#isAuthenticated });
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
