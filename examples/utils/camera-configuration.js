// Inputs for camera settings that work on any device: number settings use device.normalizedCameraConfiguration (0 to 1,
// or -1 to 1 for the centered ones), width is in pixels (in the device's range), on/off settings are 0 or 1, and list
// settings (whiteBalancePreset, metering, imageFormat) are the index of one of the device's options
import {
  CameraConfigurationBooleanTypes,
  CameraConfigurationCenteredTypes,
  CameraConfigurationOptionTypes,
} from "brilliantwear";

const isBooleanType = (type) => CameraConfigurationBooleanTypes.includes(type);
const isCenteredType = (type) => CameraConfigurationCenteredTypes.includes(type);
const isOptionType = (type) => CameraConfigurationOptionTypes.includes(type);
const getOptions = (device, type) => device.cameraConfigurationOptions[type] ?? [];

/**
 * min, max and step for a setting's input
 * @param {import("brilliantwear").Device} device
 */
export function getCameraConfigurationRange(device, type) {
  if (isBooleanType(type)) {
    return { min: 0, max: 1, step: 1 };
  }
  if (isOptionType(type)) {
    return { min: 0, max: Math.max(0, getOptions(device, type).length - 1), step: 1 };
  }
  if (type == "width") {
    return device.cameraConfigurationRanges.width ?? { min: 0, max: 4096, step: 1 };
  }
  return { min: isCenteredType(type) ? -1 : 0, max: 1, step: 0.01 };
}

/** a setting's current value for its input */
export function getCameraConfigurationInputValue(device, type) {
  const value = device.normalizedCameraConfiguration[type];
  if (isOptionType(type)) {
    return getOptions(device, type).indexOf(value);
  }
  return Number(value);
}

/** an input's value as setNormalizedCameraConfiguration takes it */
export function parseCameraConfigurationValue(device, type, value) {
  if (isBooleanType(type)) {
    return Number(value) != 0;
  }
  if (isOptionType(type)) {
    return getOptions(device, type)[Number(value)];
  }
  return Number(value);
}
