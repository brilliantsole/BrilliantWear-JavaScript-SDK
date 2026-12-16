import autoBind from "auto-bind";
import { createConsole } from "../utils/Console.ts";
import Device from "../Device.ts";
import EventDispatcher from "../utils/EventDispatcher.ts";

export const PpgSensorTypes = [
  "ppgGreen",
  "ppgRed",
  "ppgIr",
  "ppgHeartRate",
  "ppgPulseInterval",
  "ppgSpo2",
  "ppgSpo2R",
  "ppgIsWearing",
  "ppgGreenPerfusion",
  "ppgRedPerfusion",
  "ppgIrPerfusion",
] as const;
export type PpgSensorType = (typeof PpgSensorTypes)[number];

export const ContinuousPpgSensorTypes = [
  "ppgGreen",
  "ppgRed",
  "ppgIr",
  "ppgHeartRate",
  "ppgPulseInterval",
  "ppgSpo2",
  "ppgSpo2R",
  "ppgGreenPerfusion",
  "ppgRedPerfusion",
  "ppgIrPerfusion",
] as const satisfies readonly PpgSensorType[];

export const CountablePpgSensorTypes = [
  "ppgGreen",
  "ppgRed",
  "ppgIr",
  "ppgGreenPerfusion",
  "ppgRedPerfusion",
  "ppgIrPerfusion",
] as const satisfies readonly PpgSensorType[];
export type CountablePpgSensorType = (typeof CountablePpgSensorTypes)[number];

export interface PpgSensorDataEventMessages {
  ppgGreen: {
    ppgGreen: number[];
  };
  ppgRed: {
    ppgRed: number[];
  };
  ppgIr: {
    ppgIr: number[];
  };
  ppgHeartRate: {
    ppgHeartRate: {
      bpm: number;
      /** [0, 100] */
      quality: number;
    };
  };
  ppgPulseInterval: {
    ppgPulseInterval: {
      /** "Pulse interval (PPI)", ms */
      ppi: number;
      /** [0, 100] */
      quality: number;
    };
  };
  ppgSpo2: {
    ppgSpo2: {
      /** percent */
      spo2: number;
      /** [0, 100] */
      quality: number;
    };
  };
  ppgSpo2R: {
    ppgSpo2R: {
      r: number;
      /** [0, 100] */
      quality: number;
    };
  };
  ppgIsWearing: {
    ppgIsWearing: boolean;
  };
  ppgGreenPerfusion: {
    /** percent % */
    ppgGreenPerfusion: number[];
  };
  ppgRedPerfusion: {
    /** percent % */
    ppgRedPerfusion: number[];
  };
  ppgIrPerfusion: {
    /** percent % */
    ppgIrPerfusion: number[];
  };
}

export const PpgSensorEventTypes = ["ppgWearing", "ppgNotWearing"] as const;
export type PpgSensorEventType = (typeof PpgSensorEventTypes)[number];

export interface PpgSensorEventMessages {
  ppgWearing: {};
  ppgNotWearing: {};
}

export type PpgSensorEventDispatcher = EventDispatcher<
  Device,
  PpgSensorEventType,
  PpgSensorEventMessages
>;

const _console = createConsole("PpgSensorDataManager", { log: false });

class PpgSensorDataManager {
  constructor() {
    autoBind(this);
  }

  #eventDispatcher!: PpgSensorEventDispatcher;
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

  parsePpgGreen(dataView: DataView<ArrayBuffer>, scalar: number) {
    // _console.log("parsePpgGreen", dataView);
    const ppgGreen: PpgSensorDataEventMessages["ppgGreen"]["ppgGreen"] = [];
    let offset = 0;
    while (offset < dataView.byteLength) {
      const sample = dataView.getFloat32(offset, true) * scalar;
      ppgGreen.push(sample);
      offset += 4;
    }
    _console.log("ppgGreen", ppgGreen);
    return ppgGreen;
  }
  parsePpgRed(dataView: DataView<ArrayBuffer>, scalar: number) {
    // _console.log("parsePpgRed", dataView);
    const ppgRed: PpgSensorDataEventMessages["ppgRed"]["ppgRed"] = [];
    let offset = 0;
    while (offset < dataView.byteLength) {
      const sample = dataView.getFloat32(offset, true) * scalar;
      ppgRed.push(sample);
      offset += 4;
    }
    _console.log("ppgRed", ppgRed);
    return ppgRed;
  }
  parsePpgIr(dataView: DataView<ArrayBuffer>, scalar: number) {
    // _console.log("parsePpgIr", dataView);
    const ppgIr: PpgSensorDataEventMessages["ppgIr"]["ppgIr"] = [];
    let offset = 0;
    while (offset < dataView.byteLength) {
      const sample = dataView.getFloat32(offset, true) * scalar;
      ppgIr.push(sample);
      offset += 4;
    }
    _console.log("ppgIr", ppgIr);
    return ppgIr;
  }
  parsePpgHeartRate(dataView: DataView<ArrayBuffer>, scalar: number) {
    _console.log("parsePpgHeartRate", dataView);
    let offset = 0;
    const bpm = dataView.getUint16(offset, true) * scalar;
    offset += 2;
    const quality = dataView.getUint8(offset);
    const ppgHeartRate: PpgSensorDataEventMessages["ppgHeartRate"]["ppgHeartRate"] =
      { bpm, quality };
    _console.log("ppgHeartRate", ppgHeartRate);
    return ppgHeartRate;
  }
  parsePpgPulseInterval(dataView: DataView<ArrayBuffer>, scalar: number) {
    _console.log("parsePpgPulseInterval", dataView);
    let offset = 0;
    const ppi = dataView.getUint16(offset, true) * scalar;
    offset += 2;
    const quality = dataView.getUint8(offset);
    const ppgPulseInterval: PpgSensorDataEventMessages["ppgPulseInterval"]["ppgPulseInterval"] =
      {
        ppi,
        quality,
      };
    _console.log("ppgPulseInterval", ppgPulseInterval);
    return ppgPulseInterval;
  }
  parsePpgSpo2(dataView: DataView<ArrayBuffer>, scalar: number) {
    _console.log("parsePpgSpo2", dataView);
    let offset = 0;
    const spo2 = dataView.getUint16(offset, true) * scalar;
    offset += 2;
    const quality = dataView.getUint8(offset);
    const ppgSpo2: PpgSensorDataEventMessages["ppgSpo2"]["ppgSpo2"] = {
      spo2,
      quality,
    };
    _console.log("ppgSpo2", ppgSpo2);
    return ppgSpo2;
  }
  parsePpgSpo2R(dataView: DataView<ArrayBuffer>, scalar: number) {
    _console.log("parsePpgSpo2R", dataView);
    let offset = 0;
    const r = dataView.getUint16(offset, true) * scalar;
    offset += 2;
    const quality = dataView.getUint8(offset);
    const spo2R: PpgSensorDataEventMessages["ppgSpo2R"]["ppgSpo2R"] = {
      r,
      quality,
    };
    _console.log("spo2R", spo2R);
    return spo2R;
  }

  #isWearing = false;
  get isWearing() {
    return this.#isWearing;
  }
  parsePpgWear(dataView: DataView<ArrayBuffer>) {
    _console.log("parsePpgWear", dataView);
    const isWearing: PpgSensorDataEventMessages["ppgIsWearing"]["ppgIsWearing"] =
      Boolean(dataView.getUint8(0));
    _console.log({ isWearing });
    this.#isWearing = isWearing;
    if (isWearing) {
      this.dispatchEvent("ppgWearing", {});
    } else {
      this.dispatchEvent("ppgNotWearing", {});
    }
    return isWearing;
  }

  parsePpgGreenPerfusion(dataView: DataView<ArrayBuffer>, scalar: number) {
    // _console.log("parsePpgGreenPerfusion", dataView);
    const ppgGreenPerfusion: PpgSensorDataEventMessages["ppgGreenPerfusion"]["ppgGreenPerfusion"] =
      [];
    let offset = 0;
    while (offset < dataView.byteLength) {
      const sample = dataView.getUint16(offset, true) * scalar;
      ppgGreenPerfusion.push(sample);
      offset += 2;
    }
    _console.log("ppgGreenPerfusion", ppgGreenPerfusion);
    return ppgGreenPerfusion;
  }
  parsePpgRedPerfusion(dataView: DataView<ArrayBuffer>, scalar: number) {
    // _console.log("parsePpgRedPerfusion", dataView);
    const ppgRedPerfusion: PpgSensorDataEventMessages["ppgRedPerfusion"]["ppgRedPerfusion"] =
      [];
    let offset = 0;
    while (offset < dataView.byteLength) {
      const sample = dataView.getUint16(offset, true) * scalar;
      ppgRedPerfusion.push(sample);
      offset += 2;
    }
    _console.log("ppgRedPerfusion", ppgRedPerfusion);
    return ppgRedPerfusion;
  }
  parsePpgIrPerfusion(dataView: DataView<ArrayBuffer>, scalar: number) {
    // _console.log("parsePpgIrPerfusion", dataView);
    const ppgIrPerfusion: PpgSensorDataEventMessages["ppgIrPerfusion"]["ppgIrPerfusion"] =
      [];
    let offset = 0;
    while (offset < dataView.byteLength) {
      const sample = dataView.getUint16(offset, true) * scalar;
      ppgIrPerfusion.push(sample);
      offset += 2;
    }
    _console.log("ppgIrPerfusion", ppgIrPerfusion);
    return ppgIrPerfusion;
  }

  clear() {
    _console.log("clear");
    this.#isWearing = false;
    Object.keys(this.#numberOfSensors).forEach((key) => {
      delete this.#numberOfSensors[key as CountablePpgSensorType];
    });
  }

  #numberOfSensors: Partial<Record<CountablePpgSensorType, number>> = {};
  get numberOfSensors() {
    return this.#numberOfSensors;
  }
  setNumberOfSensors(sensorType: CountablePpgSensorType, sensorCount: number) {
    _console.log(`setNumberOfSensors ${sensorType}: ${sensorCount}`);
    this.#numberOfSensors[sensorType] = sensorCount;
  }
}

export default PpgSensorDataManager;
