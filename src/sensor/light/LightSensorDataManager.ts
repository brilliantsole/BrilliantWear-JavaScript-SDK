import { createLogger } from "../../utils/Logger.ts";

export const LightSensorTypes = ["light"] as const;
export type LightSensorType = (typeof LightSensorTypes)[number];

export const ContinuousLightSensorTypes = LightSensorTypes;
export type ContinuousLightSensorType =
  (typeof ContinuousLightSensorTypes)[number];

export interface LightSensorDataEventMessages {
  light: {
    /** lux */
    light: number;
  };
}

const logger = createLogger("LightSensorDataManager", { log: false });

class LightSensorDataManager {
  parseData(dataView: DataView<ArrayBuffer>, scalar: number) {
    const light = dataView.getUint16(0, true) * scalar;
    logger.log({ light });
    return light;
  }
}

export default LightSensorDataManager;
