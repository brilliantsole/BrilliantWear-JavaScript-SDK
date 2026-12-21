import autoBind from "auto-bind";
import { createLogger } from "../../utils/Logger.ts";
import Device from "../../Device.ts";
import EventDispatcher from "../../utils/EventDispatcher.ts";

/** On/off switches that hold their position (slide, toggle or rocker switches). For momentary ones, see buttons. */
export const ToggleSensorTypes = ["toggles"] as const;
export type ToggleSensorType = (typeof ToggleSensorTypes)[number];

export interface Toggle {
  index: number;
  /** the raw reading (0 = off) */
  value: number;
  isOn: boolean;
}

export interface InternalToggle extends Toggle {
  lastTimeOn?: number;
}

export interface ToggleSensorDataEventMessages {
  toggles: { toggles: Toggle[] };
}

export const ToggleSensorEventTypes = [
  "numberOfToggles",
  "toggle",
  "toggleOn",
  "toggleOff",
] as const;
export type ToggleSensorEventType = (typeof ToggleSensorEventTypes)[number];

export interface ToggleSensorEventMessages {
  numberOfToggles: { numberOfToggles: number };
  /** every reading, on or off */
  toggle: { toggle: Toggle };
  toggleOn: { toggle: Toggle };
  /** duration: how long it was on (ms), 0 if it wasn't seen turning on */
  toggleOff: { toggle: Toggle; duration: number };
}

export type ToggleSensorEventDispatcher = EventDispatcher<
  Device,
  ToggleSensorEventType,
  ToggleSensorEventMessages
>;

const logger = createLogger("ToggleSensorDataManager", { log: false });

class ToggleSensorDataManager {
  constructor() {
    autoBind(this);
  }

  #eventDispatcher!: ToggleSensorEventDispatcher;
  get eventDispatcher() {
    return this.#eventDispatcher;
  }
  set eventDispatcher(eventDispatcher) {
    if (this.#eventDispatcher == eventDispatcher) {
      return;
    }
    logger.assertWithError(
      !this.#eventDispatcher,
      "eventDispatcher already defined",
    );
    this.#eventDispatcher = eventDispatcher;
  }
  get dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }

  parseData(dataView: DataView<ArrayBuffer>) {
    const toggles: Toggle[] = [];
    let offset = 0;
    while (offset < dataView.byteLength) {
      const index = dataView.getUint8(offset++);
      const value = dataView.getUint8(offset++);
      const isOn = value > 0;
      const toggle: Toggle = { index, value, isOn };
      logger.log("toggle", toggle);
      toggles.push(toggle);
    }

    toggles.forEach((toggle) => {
      logger.assertRangeWithError(
        "toggle.index",
        toggle.index,
        0,
        this.numberOfToggles - 1,
      );

      const internalToggle = this.#toggles[toggle.index];
      internalToggle.value = toggle.value;
      internalToggle.isOn = toggle.isOn;

      this.dispatchEvent("toggle", { toggle });

      if (toggle.isOn) {
        internalToggle.lastTimeOn = Date.now();
        this.dispatchEvent("toggleOn", { toggle });
      } else {
        let duration = 0;
        if (internalToggle.lastTimeOn != undefined) {
          duration = Date.now() - internalToggle.lastTimeOn;
          delete internalToggle.lastTimeOn;
        }
        this.dispatchEvent("toggleOff", { toggle, duration });
      }
    });

    return toggles;
  }

  #numberOfToggles: number = 0;
  get numberOfToggles() {
    return this.#numberOfToggles;
  }
  set numberOfToggles(newNumberOfToggles) {
    this.#numberOfToggles = newNumberOfToggles;
    logger.log({ numberOfToggles: this.numberOfToggles });
    this.#toggles = Array.from(
      { length: this.numberOfToggles },
      (_, index) => ({ index, value: 0, isOn: false }),
    );
    this.dispatchEvent("numberOfToggles", {
      numberOfToggles: this.numberOfToggles,
    });
  }

  #toggles: InternalToggle[] = [];
  /** the latest reading of each toggle */
  get toggles(): Toggle[] {
    return this.#toggles.map(({ index, value, isOn }) => ({ index, value, isOn }));
  }

  clear() {
    logger.log("clear");
  }
}

export default ToggleSensorDataManager;
