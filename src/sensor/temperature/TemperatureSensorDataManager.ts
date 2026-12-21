import { createLogger } from "../../utils/Logger.ts";

export const TemperatureSensorTypes = ["temperature"] as const;
export type TemperatureSensorType = (typeof TemperatureSensorTypes)[number];

export const ContinuousTemperatureSensorTypes = TemperatureSensorTypes;
export type ContinuousTemperatureSensorType =
  (typeof ContinuousTemperatureSensorTypes)[number];

export interface TemperatureSensorDataEventMessages {
  temperature: {
    /** °C (celsius) */
    temperature: number;
  };
}

const logger = createLogger("TemperatureSensorDataManager", { log: false });

class TemperatureSensorDataManager {
  parseData(dataView: DataView<ArrayBuffer>, scalar: number) {
    const temperature = dataView.getInt16(0, true) * scalar;
    logger.log({ temperature });
    return temperature;
  }
}

export default TemperatureSensorDataManager;
