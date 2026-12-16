import autoBind from "auto-bind";
import { createConsole } from "../../utils/Console.ts";
import Device from "../../Device.ts";
import EventDispatcher from "../../utils/EventDispatcher.ts";

export const SwitchSensorTypes = ["switches"] as const;
export type SwitchSensorType = (typeof SwitchSensorTypes)[number];

export interface Switch {
  index: number;
  value: number;
  isDown: boolean;
}

export interface InternalSwitch extends Switch {
  lastTimeDown?: number;
}

export interface SwitchSensorDataEventMessages {
  switches: { switches: Switch[] };
}

export const SwitchSensorEventTypes = [
  "numberOfSwitches",
  "switch",
  "switchDown",
  "switchUp",
] as const;
export type SwitchSensorEventType = (typeof SwitchSensorEventTypes)[number];

export interface SwitchSensorEventMessages {
  numberOfSwitches: { numberOfSwitches: number };
  switch: { switch: Switch };
  switchDown: { switch: Switch };
  switchUp: { switch: Switch; duration: number };
}

export type SwitchSensorEventDispatcher = EventDispatcher<
  Device,
  SwitchSensorEventType,
  SwitchSensorEventMessages
>;

const _console = createConsole("SwitchSensorDataManager", { log: false });

class SwitchSensorDataManager {
  constructor() {
    autoBind(this);
  }

  #eventDispatcher!: SwitchSensorEventDispatcher;
  get eventDispatcher() {
    return this.#eventDispatcher;
  }
  set eventDispatcher(eventDispatcher) {
    if (this.#eventDispatcher == eventDispatcher) {
      return;
    }
    _console.assertWithError(
      !this.#eventDispatcher,
      "eventDispatcher already defined",
    );
    this.#eventDispatcher = eventDispatcher;
  }
  get dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }

  parseData(dataView: DataView<ArrayBuffer>) {
    const switches: Switch[] = [];
    let offset = 0;
    while (offset < dataView.byteLength) {
      const index = dataView.getUint8(offset++);
      const value = dataView.getUint8(offset++);
      const isDown = value > 0;
      const _switch: Switch = { index, isDown, value };
      _console.log("switch", _switch);
      switches.push(_switch);
    }

    switches.forEach((_switch) => {
      _console.assertRangeWithError(
        "switch.index",
        _switch.index,
        0,
        this.numberOfSwitches - 1,
      );

      this.dispatchEvent("switch", { switch: _switch });

      const internalSwitch = this.#switches[_switch.index];
      if (_switch.isDown) {
        internalSwitch.lastTimeDown = Date.now();
        this.dispatchEvent("switchDown", { switch: _switch });
      } else {
        let duration = 0;
        if (internalSwitch.lastTimeDown != undefined) {
          duration = Date.now() - internalSwitch.lastTimeDown;
        }
        this.dispatchEvent("switchUp", { switch: _switch, duration });
      }
    });

    return switches;
  }

  #numberOfSwitches: number = 0;
  get numberOfSwitches() {
    return this.#numberOfSwitches;
  }
  set numberOfSwitches(newNumberOfSwitches) {
    this.#numberOfSwitches = newNumberOfSwitches;
    _console.log({ numberOfSwitches: this.numberOfSwitches });
    this.#switches = Array.from(
      { length: this.numberOfSwitches },
      (_, index) => ({
        index,
        value: 0,
        isDown: false,
      }),
    );
    this.dispatchEvent("numberOfSwitches", {
      numberOfSwitches: this.numberOfSwitches,
    });
  }

  #switches: InternalSwitch[] = [];
  get switches() {
    return this.#switches as Switch[];
  }

  clear() {
    _console.log("clear");
  }
}

export default SwitchSensorDataManager;
