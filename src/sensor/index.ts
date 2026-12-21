// sensors: their configuration, and each sensor type's data (motion, pressure, trackpad, camera, microphone...)

export { Postures } from "./motion/MotionSensorDataManager.ts";
export type { Orientation, Posture } from "./motion/MotionSensorDataManager.ts";
export {
  SensorTypes,
  ContinuousSensorTypes,
  MotionAccuracyLevels,
  MotionAccuracyParts,
  MotionSensorAccuracyParts,
  SensorTypeUnits,
} from "./SensorDataManager.ts";
export type {
  SensorType,
  ContinuousSensorType,
  MotionAccuracyLevel,
  MotionAccuracyPart,
  MotionAccuracy,
  SensorRange,
  SensorTypeWithUnits,
  SensorTypeUnit,
} from "./SensorDataManager.ts";
export { MaxSensorRate, SensorRateStep } from "./SensorConfigurationManager.ts";
export type { SensorConfiguration } from "./SensorConfigurationManager.ts";
export {
  DefaultNumberOfPressureSensors,
  PressureSensorTypes,
  PressureLoadUnits,
} from "./pressure/PressureSensorDataManager.ts";
export type {
  PressureData,
  PressureSensorPosition,
  PressureSensorValue,
  PressureCenter,
  PressureContactArea,
  PressureSensorType,
  PressureLoadUnit,
} from "./pressure/PressureSensorDataManager.ts";
export {
  fitPressureGains,
  minimumCoverage as minimumPressureGainCoverage,
} from "./pressure/PressureGainCalibration.ts";
export type {
  PressureGainFit,
  PressureGainFitOptions,
  PressureGainSample,
} from "./pressure/PressureGainCalibration.ts";
export { TrackpadGestures, TrackpadSwipeDirections } from "./trackpad/TrackpadSensorDataManager.ts";
export type {
  TrackpadGesture,
  TrackpadSwipeDirection,
  TrackpadTapMessage,
  TrackpadSwipeMessage,
} from "./trackpad/TrackpadSensorDataManager.ts";
export type { CenterOfPressure } from "./pressure/CenterOfPressureHelper.ts";
export {
  CameraCommands,
  CameraConfigurationTypes,
  CameraConfigurationBooleanTypes,
  CameraConfigurationCenteredTypes,
  CameraConfigurationOptions,
  CameraConfigurationOptionTypes,
  CameraWhiteBalancePresets,
  CameraMeteringModes,
  CameraImageFormats,
  CameraImageMimeTypes,
  CameraInformationTypes,
} from "./camera/CameraManager.ts";
export type {
  CameraImageIncomplete,
  CameraConfiguration,
  CameraCommand,
  CameraConfigurationType,
  CameraConfigurationBooleanType,
  CameraConfigurationCenteredType,
  CameraConfigurationOptionType,
  CameraConfigurationOptionsOnDevice,
  CameraWhiteBalancePreset,
  CameraMeteringMode,
  CameraImageFormat,
  CameraConfigurationNumberType,
  CameraConfigurationRange,
  CameraConfigurationRanges,
  CameraInformation,
  CameraInformationType,
  CameraFocusPoint,
} from "./camera/CameraManager.ts";
export {
  MicrophoneCommands,
  MicrophoneConfigurationTypes,
  MicrophoneCompressions,
  MicrophoneVadSensitivities,
  MicrophoneInformationTypes,
} from "./microphone/MicrophoneManager.ts";
export type {
  MicrophoneConfiguration,
  MicrophoneCommand,
  MicrophoneConfigurationType,
  MicrophoneCompression,
  MicrophoneVadSensitivity,
  MicrophoneInformation,
  MicrophoneInformationType,
  MicrophoneRecordingConfiguration,
} from "./microphone/MicrophoneManager.ts";
export {
  PressureInformationTypes,
  PressureConfigurationTypes,
  PressureEventTypes,
  PressureCalibrationTypes,
  PressureSensorStatuses,
} from "./pressure/PressureConfigurationManager.ts";
export type {
  PressureInformation,
  PressureConfiguration,
  PressureConfigurationUpdate,
  PressureSensorPosition2D,
  PressureCalibration,
  PressureSensorStatus,
} from "./pressure/PressureConfigurationManager.ts";
