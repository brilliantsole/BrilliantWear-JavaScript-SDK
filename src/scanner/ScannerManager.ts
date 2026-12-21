import EventDispatcher, { Listenable, EventDispatcherTypes, WildcardEventType, wildcardEventType } from "../utils/EventDispatcher.ts";
import { createLogger } from "../utils/Logger.ts";
import { addEventListeners } from "../utils/EventUtils.ts";
import {
  AddPrefixToInterfaceKeys,
  ExtendInterfaceValues,
  IfAny,
  KeyOf,
  Singleton,
} from "../utils/TypeScriptUtils.ts";
import BaseScanner, {
  ScannerEventType,
  ScannerEventTypes,
  BoundScannerEventListeners,
  ScannerEventMap,
  ScannerEventMessages,
} from "./BaseScanner.ts";
import {
  default as ClientManager,
  ClientManagerEventMap,
} from "../server/ClientManager.ts";

import { capitalizeFirstCharacter } from "../utils/stringUtils.ts";
import { ScannerLike } from "./Scanner.ts";
import { DiscoveredDevicesMap } from "./DiscoveredDevice.ts";

const logger = createLogger("ScannerManager", { log: false });

interface BaseScannerManagerScannerEventMessage {
  scanner: ScannerLike;
}
type ScannerManagerScannerEventMessages = ExtendInterfaceValues<
  AddPrefixToInterfaceKeys<ScannerEventMessages, "scanner">,
  BaseScannerManagerScannerEventMessage
>;
type ScannerManagerScannerEventType = KeyOf<ScannerManagerScannerEventMessages>;
function getScannerManagerScannerEventTypes(
  scannerEventType: ScannerEventType,
) {
  return ["scanner"].map(
    (prefix) =>
      `${prefix}${capitalizeFirstCharacter(
        scannerEventType,
      )}` as ScannerManagerScannerEventType,
  );
}
const ScannerManagerScannerEventTypes = ScannerEventTypes.flatMap((eventType) =>
  getScannerManagerScannerEventTypes(eventType),
) as ScannerManagerScannerEventType[];

export const wildcardScannerEventType = "scanner*" as const;
export type WildcardScannerEventType = typeof wildcardScannerEventType;

const BaseScannerManagerEventTypes = [
  "scanner",
  "scanners",
  "discoveredDevices",
  wildcardScannerEventType,
] as const;
type BaseScannerManagerEventType =
  (typeof BaseScannerManagerEventTypes)[number];

export type WildcardScannerEventMessage<BaseMessage> = {
  [K in ScannerEventType]: BaseMessage &
    (K extends keyof ScannerEventMessages
      ? IfAny<ScannerEventMessages[K], {}, ScannerEventMessages[K]>
      : {}) & {
      scannerEventType: K;
      scanner: ScannerLike;
    };
}[ScannerEventType];

interface BaseScannerManagerEventMessages {
  scanner: { scanner: ScannerLike };
  scanners: { scanners: ScannerLike[] };
  discoveredDevices: { discoveredDevices: DiscoveredDevicesMap };
  [wildcardScannerEventType]: WildcardScannerEventMessage<BaseScannerManagerScannerEventMessage>;
}

export const ScannerManagerEventTypes = [
  ...ScannerManagerScannerEventTypes,
  ...BaseScannerManagerEventTypes,
] as const;
export type ScannerManagerEventType = (typeof ScannerManagerEventTypes)[number];

export type ScannerManagerEventMessages = ScannerManagerScannerEventMessages &
  BaseScannerManagerEventMessages;

export type ScannerManagerEventDisptcherTypes = EventDispatcherTypes<
  ScannerManager,
  ScannerManagerEventType,
  ScannerManagerEventMessages
>;
export type ScannerManagerEvent = ScannerManagerEventDisptcherTypes["Event"];
export type ScannerManagerEventMap =
  ScannerManagerEventDisptcherTypes["EventMap"];
export type ScannerManagerEventListenerMap =
  ScannerManagerEventDisptcherTypes["EventListenerMap"];
export type ScannerManagerEventDispatcher =
  ScannerManagerEventDisptcherTypes["EventDispatcher"];
export type BoundScannerManagerEventListeners =
  ScannerManagerEventDisptcherTypes["BoundEventListeners"];

@Singleton
class ScannerManager extends Listenable<ScannerManager, ScannerManagerEventType, ScannerManagerEventMessages> {
  static readonly shared: ScannerManager;

  constructor() {
    super(ScannerManagerEventTypes);
    logger.log("assigning OnScanner");
    // @ts-expect-error
    BaseScanner.OnScanner = this._onScanner.bind(this);
    // @ts-expect-error
    BaseScanner.EarlyScanners.splice(0).forEach((scanner) => this._onScanner(scanner));

    addEventListeners(ClientManager, this.#boundClientManagerListeners);
  }

  #scanners: ScannerLike[] = [];
  /** the SDK's own scanners (eg Web Bluetooth's, Node's noble), then those of the clients of servers */
  get scanners() {
    // (a copy: changing it doesn't change the SDK's list)
    return this.#scanners.slice();
  }

  #discoveredDevices: DiscoveredDevicesMap = {};
  get discoveredDevices() {
    // (a copy: changing it doesn't change the SDK's list)
    return { ...this.#discoveredDevices };
  }

  #boundScannerEventListeners: BoundScannerEventListeners = {
    [wildcardEventType]: this.#onScannerEvent.bind(this),
    discoveredDevice: this.#onDiscoveredDevice.bind(this),
    expiredDiscoveredDevice: this.#onExpiredDiscoveredDevice.bind(this),
  };
  private _onScanner(scanner: ScannerLike) {
    logger.log("_onScanner", scanner);
    addEventListeners(scanner, this.#boundScannerEventListeners);
    if (!this.#scanners.includes(scanner)) {
      logger.log("adding scanner", scanner);
      // (the SDK's own scanners first, then clients', each in the order they were added)
      const firstClientIndex = this.#scanners.findIndex((other) => other.isClient);
      if (scanner.isClient || firstClientIndex == -1) {
        this.#scanners.push(scanner);
      } else {
        this.#scanners.splice(firstClientIndex, 0, scanner);
      }
      this.dispatchEvent("scanner", { scanner });
      this.dispatchEvent("scanners", {
        scanners: this.scanners,
      });
    }
  }
  #onDiscoveredDevice(scannerEvent: ScannerEventMap["discoveredDevice"]) {
    const { type: scannerEventType, target: scanner, message } = scannerEvent;
    const { discoveredDevice } = message;
    logger.log("#onDiscoveredDevice", discoveredDevice);
    const firstTime = !(
      discoveredDevice.bluetoothId in this.#discoveredDevices
    );
    this.#discoveredDevices[discoveredDevice.bluetoothId] = discoveredDevice;
    if (firstTime) {
      this.dispatchEvent("discoveredDevices", {
        discoveredDevices: { ...this.#discoveredDevices },
      });
    }
  }
  #onExpiredDiscoveredDevice(
    scannerEvent: ScannerEventMap["expiredDiscoveredDevice"],
  ) {
    const { type: scannerEventType, target: scanner, message } = scannerEvent;
    const { discoveredDevice } = message;
    logger.log("#onExpiredDiscoveredDevice", discoveredDevice);
    const existed = discoveredDevice.bluetoothId in this.#discoveredDevices;
    delete this.#discoveredDevices[discoveredDevice.bluetoothId];
    if (existed) {
      this.dispatchEvent("discoveredDevices", {
        discoveredDevices: { ...this.#discoveredDevices },
      });
    }
  }
  #onScannerEvent(scannerEvent: ScannerEventMap[WildcardEventType]) {
    const { type: scannerEventType, target: scanner, message } = scannerEvent;

    if (!ScannerEventTypes.includes(scannerEventType)) {
      return;
    }

    logger.log("#onScannerEvent", scannerEvent);

    // @ts-expect-error
    this.dispatchEvent(wildcardScannerEventType, {
      ...message,
      scanner: scanner as ScannerLike,
      scannerEventType,
    });

    getScannerManagerScannerEventTypes(
      scannerEventType as ScannerEventType,
    ).forEach((eventType) => {
      this.dispatchEvent(eventType, {
        ...message,
        scanner: scanner as ScannerLike,
      });
    });
  }

  // CLIENT MANAGER LISTENERS
  #boundClientManagerListeners: {
    [K in keyof ClientManagerEventMap]?: (
      event: ClientManagerEventMap[K],
    ) => void;
  } = {
    client: this.#onClient.bind(this),
  };
  #onClient(event: ClientManagerEventMap["client"]) {
    const { message } = event;
    logger.log("#onClient", message);

    this._onScanner(message.client);
  }

  // STATIC EVENTLISTENERS

}

export default ScannerManager.shared;
