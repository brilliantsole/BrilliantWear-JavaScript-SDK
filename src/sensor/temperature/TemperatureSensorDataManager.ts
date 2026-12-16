import { createConsole } from "../../utils/Console.ts";

export const TemperatureSensorTypes = ["temperature"] as const;
export type TemperatureSensorType = (typeof TemperatureSensorTypes)[number];

export const ContinuousTemperatureSensorTypes = TemperatureSensorTypes;
export type ContinuousTemperatureSensorType =
  (typeof ContinuousTemperatureSensorTypes)[number];

export interface TemperatureSensorDataEventMessages {
  temperature: {
    /** celsius */
    temperature: number;
  };
}

const _console = createConsole("TemperatureSensorDataManager", { log: false });

class TemperatureSensorDataManager {
  parseData(dataView: DataView<ArrayBuffer>, scalar: number) {
    const temperature = dataView.getInt16(0, true) * scalar;
    _console.log({ temperature });
    return temperature;
  }
}

export default TemperatureSensorDataManager;
