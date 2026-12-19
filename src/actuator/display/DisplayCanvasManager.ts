import { createConsole } from "../../utils/Console.ts";
import { addEventListeners } from "../../utils/EventUtils.ts";

import EventDispatcher, {
  EventDispatcherTypes,
  WildcardEventType,
  wildcardEventType,
} from "../../utils/EventDispatcher.ts";
import { capitalizeFirstCharacter } from "../../utils/stringUtils.ts";
import {
  AddPrefixToInterfaceKeys,
  ExtendInterfaceValues,
  IfAny,
  KeyOf,
  Singleton,
} from "../../utils/TypeScriptUtils.ts";
import DisplayCanvas, {
  BoundDisplayCanvasEventListeners,
  DisplayCanvasEventMap,
  DisplayCanvasEventMessages,
  DisplayCanvasEventType,
  DisplayCanvasEventTypes,
} from "./DisplayCanvas.ts";
import Device from "../../Device.ts";
import DisplayManager from "./DisplayManager.ts";

const _console = createConsole("DisplayCanvasManager", { log: false });

interface BaseDisplayCanvasManagerDisplayCanvasEventMessage {
  displayCanvas: DisplayCanvas;
}
type DisplayCanvasManagerDisplayCanvasEventMessages =
  ExtendInterfaceValues<
    AddPrefixToInterfaceKeys<
      DisplayCanvasEventMessages,
      "displayCanvas"
    >,
    BaseDisplayCanvasManagerDisplayCanvasEventMessage
  >;
type DisplayCanvasManagerDisplayCanvasEventType =
  KeyOf<DisplayCanvasManagerDisplayCanvasEventMessages>;
function getDisplayCanvasManagerDisplayCanvasEventTypes(
  displayCanvasEventType: DisplayCanvasEventType,
) {
  return ["displayCanvas"].map(
    (prefix) =>
      `${prefix}${capitalizeFirstCharacter(
        displayCanvasEventType,
      )}` as DisplayCanvasManagerDisplayCanvasEventType,
  );
}
const DisplayCanvasManagerDisplayCanvasEventTypes =
  DisplayCanvasEventTypes.flatMap((eventType) =>
    getDisplayCanvasManagerDisplayCanvasEventTypes(eventType),
  ) as DisplayCanvasManagerDisplayCanvasEventType[];

export const wildcardDisplayCanvasEventType =
  "displayCanvas*" as const;
export type WildcardDisplayCanvasEventType =
  typeof wildcardDisplayCanvasEventType;

const BaseDisplayCanvasManagerEventTypes = [
  "displayCanvas",
  "displayCanvases",
  wildcardDisplayCanvasEventType,
] as const;
type BaseDisplayCanvasManagerEventType =
  (typeof BaseDisplayCanvasManagerEventTypes)[number];

export type WildcardDisplayCanvasEventMessage<BaseMessage> = {
  [K in DisplayCanvasEventType]: BaseMessage &
    (K extends keyof DisplayCanvasEventMessages
      ? IfAny<
          DisplayCanvasEventMessages[K],
          {},
          DisplayCanvasEventMessages[K]
        >
      : {}) & {
      displayCanvasEventType: K;
      displayCanvas: DisplayCanvas;
    };
}[DisplayCanvasEventType];

interface BaseDisplayCanvasManagerEventMessages {
  displayCanvas: { displayCanvas: DisplayCanvas };
  displayCanvases: { displayCanvases: DisplayCanvas[] };
  [wildcardDisplayCanvasEventType]: WildcardDisplayCanvasEventMessage<BaseDisplayCanvasManagerDisplayCanvasEventMessage>;
}

export const DisplayCanvasManagerEventTypes = [
  ...DisplayCanvasManagerDisplayCanvasEventTypes,
  ...BaseDisplayCanvasManagerEventTypes,
] as const;
export type DisplayCanvasManagerEventType =
  (typeof DisplayCanvasManagerEventTypes)[number];

export type DisplayCanvasManagerEventMessages =
  DisplayCanvasManagerDisplayCanvasEventMessages &
    BaseDisplayCanvasManagerEventMessages;

export type DisplayCanvasManagerEventDisptcherTypes =
  EventDispatcherTypes<
    DisplayCanvasManager,
    DisplayCanvasManagerEventType,
    DisplayCanvasManagerEventMessages
  >;
export type DisplayCanvasManagerEvent =
  DisplayCanvasManagerEventDisptcherTypes["Event"];
export type DisplayCanvasManagerEventMap =
  DisplayCanvasManagerEventDisptcherTypes["EventMap"];
export type DisplayCanvasManagerEventListenerMap =
  DisplayCanvasManagerEventDisptcherTypes["EventListenerMap"];
export type DisplayCanvasManagerEventDispatcher =
  DisplayCanvasManagerEventDisptcherTypes["EventDispatcher"];
export type BoundDisplayCanvasManagerEventListeners =
  DisplayCanvasManagerEventDisptcherTypes["BoundEventListeners"];

@Singleton
class DisplayCanvasManager {
  static readonly shared: DisplayCanvasManager;

  constructor() {
    // @ts-expect-error
    DisplayCanvas.OnDisplayCanvas =
      this.#onDisplayCanvas.bind(this);
  }

  #displayCanvases: DisplayCanvas[] = [];
  get displayCanvases() {
    return this.#displayCanvases;
  }
  findDisplayCanvasesByDevice(device: Device) {
    return this.displayCanvases.find(
      (displayCanvas) => displayCanvas.device == device,
    );
  }
  findDisplayCanvasesByDisplayManager(displayManager: DisplayManager) {
    return this.displayCanvases.find(
      (displayCanvas) =>
        displayCanvas.device?.displayManager == displayManager,
    );
  }

  // DISPLAY CANVAS LISTENERS
  #boundDisplayCanvasEventListeners: BoundDisplayCanvasEventListeners =
    {
      [wildcardEventType]: this.#onDisplayCanvasEvent.bind(this),
    };
  #onDisplayCanvas(displayCanvas: DisplayCanvas) {
    _console.log("onDisplayCanvas", displayCanvas);
    addEventListeners(
      displayCanvas,
      this.#boundDisplayCanvasEventListeners,
    );
    if (!this.#displayCanvases.includes(displayCanvas)) {
      _console.log("displayCanvas", displayCanvas);
      this.#displayCanvases.push(displayCanvas);
      this.#dispatchEvent("displayCanvas", { displayCanvas });
      this.#dispatchEvent("displayCanvases", {
        displayCanvases: this.displayCanvases,
      });
    }
  }

  // STATIC EVENTLISTENERS
  #eventDispatcher: DisplayCanvasManagerEventDispatcher =
    new EventDispatcher(
      this as DisplayCanvasManager,
      DisplayCanvasManagerEventTypes,
    );

  get addEventListener() {
    return this.#eventDispatcher.addEventListener;
  }
  get #dispatchEvent() {
    return this.#eventDispatcher.dispatchEvent;
  }
  get removeEventListener() {
    return this.#eventDispatcher.removeEventListener;
  }
  get removeEventListeners() {
    return this.#eventDispatcher.removeEventListeners;
  }
  // removeAllEventListeners() {
  //   this.#eventDispatcher.removeAllEventListeners();
  // }

  #onDisplayCanvasEvent(
    displayCanvasEvent: DisplayCanvasEventMap[WildcardEventType],
  ) {
    const {
      type: displayCanvasEventType,
      target: displayCanvas,
      message,
    } = displayCanvasEvent;

    // @ts-expect-error
    this.#dispatchEvent(wildcardDisplayCanvasEventType, {
      ...message,
      displayCanvas,
      displayCanvasEventType,
    });

    getDisplayCanvasManagerDisplayCanvasEventTypes(
      displayCanvasEventType as DisplayCanvasEventType,
    ).forEach((eventType) => {
      this.#dispatchEvent(eventType, {
        ...message,
        displayCanvas,
      });
    });
  }
}

export default DisplayCanvasManager.shared;
