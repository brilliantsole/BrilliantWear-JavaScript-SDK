// actuators: vibration and LEDs, and the display (actuator/display)

export * from "./display/index.ts";

export {
  VibrationLocations,
  MaxVibrationSteps,
  MaxVibrationDuration,
  MaxVibrationTimes,
} from "./vibration/VibrationManager.ts";
export type {
  Vibration,
  VibrationType,
  VibrationLocation,
  VibrationPattern,
  VibrationPatternStep,
  VibrationEffectStep,
  VibrationOptions,
  StopVibrationOptions,
} from "./vibration/VibrationManager.ts";
export { VibrationEffects } from "./vibration/VibrationEffects.ts";
export type { VibrationEffect } from "./vibration/VibrationEffects.ts";
export { LedTypes, LedValueTypes } from "./led/LEDManager.ts";
export type {
  LedType,
  LedValue,
  LedValueType,
  LedConfiguration,
  LedColorConfiguration,
  LedBrightnessConfiguration,
  Led,
} from "./led/LEDManager.ts";
