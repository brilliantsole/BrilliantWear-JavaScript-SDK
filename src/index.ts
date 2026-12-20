// first: only one copy of the SDK can run (see instance.ts)
import "./instance.ts";

import {
  setAllConsoleLevelFlags,
  setConsoleLevelFlagsForType,
  setConsoleOptions,
  type ConsoleOptions,
} from "./utils/Console.ts";
export { setAllConsoleLevelFlags, setConsoleLevelFlagsForType, setConsoleOptions };
export type { ConsoleOptions };

import * as Environment from "./utils/environment.ts";
export { Environment };

/**
 * BW.Version (package.json's version) and BW.BuildTime, to check which SDK build you're using, and
 * BW.ProtocolVersion, the device protocol it uses (see device.isProtocolCompatible), and BW.ServerProtocolVersion, the
 * server/client protocol (see client.isProtocolCompatible)
 */
import {
  Version,
  BuildTime,
  ProtocolVersion,
  ServerProtocolVersion,
  FirstOtaChannelProtocolVersion,
} from "./version.ts";
export {
  Version,
  BuildTime,
  ProtocolVersion,
  ServerProtocolVersion,
  FirstOtaChannelProtocolVersion,
};

import { Vector2, Vector3, Quaternion, Euler } from "./utils/MathUtils.ts";
export { type Vector2, type Vector3, type Quaternion, type Euler };

import {
  default as Device,
  DeviceEvent,
  DeviceEventType,
  DeviceEventTypes,
  DeviceEventMap,
  DeviceEventListenerMap,
  BoundDeviceEventListeners,
} from "./Device.ts";
export {
  Device,
  type DeviceEvent,
  type DeviceEventType,
  DeviceEventTypes,
  type DeviceEventMap,
  type DeviceEventListenerMap,
  type BoundDeviceEventListeners,
};

import {
  default as DeviceManager,
  DeviceManagerEvent,
  DeviceManagerEventMap,
  DeviceManagerEventListenerMap,
  BoundDeviceManagerEventListeners,
  LocalStorageDeviceInformation,
} from "./DeviceManager.ts";
export {
  DeviceManager,
  type DeviceManagerEvent,
  type DeviceManagerEventMap,
  type DeviceManagerEventListenerMap,
  type BoundDeviceManagerEventListeners,
  type LocalStorageDeviceInformation,
};

import { default as ServerManager } from "./server/ServerManager.ts";
export { ServerManager };

import { default as ClientManager } from "./server/ClientManager.ts";
export { ClientManager };

import { default as PubSubManager, PubSubChannel } from "./pubSub/PubSubManager.ts";
export { PubSubManager, PubSubChannel };
export type { PubSubEvent, PubSubEventMessage, PubSubListener, PubSubPeerOrType } from "./pubSub/PubSubManager.ts";

import { default as ScannerManager } from "./scanner/ScannerManager.ts";
export { ScannerManager };

import { default as BaseScanner } from "./scanner/BaseScanner.ts";
export { BaseScanner };

import { ScannerLike, NullScanner } from "./scanner/Scanner.ts";
export { type ScannerLike, NullScanner };

// scanning and connecting with a Bluetooth library the SDK doesn't use directly (e.g. a Capacitor plugin)
export type {
  BluetoothAdapter,
  BluetoothAdapterScanResult,
  BluetoothAdapterService,
  BluetoothAdapterCharacteristic,
} from "./scanner/adapter/BluetoothAdapter.ts";
export { manufacturerDataToDataView } from "./scanner/adapter/BluetoothAdapter.ts";
export { BluetoothAdapterScanner, useBluetoothAdapter } from "./scanner/adapter/BluetoothAdapterScanner.ts";
export { capacitorCommunityAdapter, capgoAdapter } from "./scanner/adapter/capacitorAdapters.ts";
export { nativescriptAdapter } from "./scanner/adapter/nativescriptAdapter.ts";

import { DeviceInformation } from "./DeviceInformationManager.ts";
export { type DeviceInformation };

import {
  DeviceType,
  DeviceTypes,
  MinNameLength,
  MaxNameLength,
  Sides,
  Side,
  ChargingStatuses,
  ChargingStatus,
} from "./InformationManager.ts";
export { type DeviceType, DeviceTypes, MinNameLength, MaxNameLength, Sides, type Side, ChargingStatuses, type ChargingStatus };

import {
  MinWifiSSIDLength,
  MaxWifiSSIDLength,
  MinWifiPasswordLength,
  MaxWifiPasswordLength,
  WifiMode,
  WifiModes,
  WifiStatus,
  WifiStatuses,
  WifiConfiguration,
  WifiConfigurationUpdate,
  WifiConfigurationType,
  WifiConfigurationTypes,
  WifiAccessPointIpAddress,
  getWifiHostname,
} from "./WifiManager.ts";
export {
  MinWifiSSIDLength,
  MaxWifiSSIDLength,
  MinWifiPasswordLength,
  MaxWifiPasswordLength,
  type WifiMode,
  WifiModes,
  type WifiStatus,
  WifiStatuses,
  type WifiConfiguration,
  type WifiConfigurationUpdate,
  type WifiConfigurationType,
  WifiConfigurationTypes,
  WifiAccessPointIpAddress,
  getWifiHostname,
};

import {
  SensorType,
  SensorTypes,
  ContinuousSensorType,
  ContinuousSensorTypes,
} from "./sensor/SensorDataManager.ts";
export { type SensorType, SensorTypes, type ContinuousSensorType, ContinuousSensorTypes };

import {
  MaxSensorRate,
  SensorRateStep,
  SensorConfiguration,
} from "./sensor/SensorConfigurationManager.ts";
export { MaxSensorRate, SensorRateStep, type SensorConfiguration };

import {
  default as GuardManager,
  GuardManagerObject,
  GuardManagerOptions,
  DefaultGuardManagerOptions,
  Guard,
} from "./utils/GuardManager.ts";
export {
  GuardManager,
  type GuardManagerObject,
  type GuardManagerOptions,
  DefaultGuardManagerOptions,
  type Guard,
};

import {
  DefaultNumberOfPressureSensors,
  PressureData,
  PressureSensorPosition,
  PressureSensorValue,
} from "./sensor/pressure/PressureSensorDataManager.ts";
export {
  DefaultNumberOfPressureSensors,
  type PressureData,
  type PressureSensorPosition,
  type PressureSensorValue,
};

import { CenterOfPressure } from "./sensor/pressure/CenterOfPressureHelper.ts";
export { type CenterOfPressure };

import { concatenateArrayBuffers } from "./utils/ArrayBufferUtils.ts";
export { concatenateArrayBuffers };

import {
  VibrationConfiguration,
  VibrationLocation,
  VibrationLocations,
  VibrationType,
  VibrationTypes,
  MaxNumberOfVibrationWaveformEffectSegments,
  MaxVibrationWaveformSegmentDuration,
  MaxVibrationWaveformEffectSegmentDelay,
  MaxVibrationWaveformEffectSegmentLoopCount,
  MaxNumberOfVibrationWaveformSegments,
  MaxVibrationWaveformEffectSequenceLoopCount,
  VibrationWaveformSegment,
  VibrationWaveformEffectSegment,
  VibrationWaveformEffectConfiguration,
  VibrationWaveformConfiguration,
} from "./actuator/vibration/VibrationManager.ts";
export {
  type VibrationConfiguration,
  type VibrationLocation,
  VibrationLocations,
  type VibrationType,
  VibrationTypes,
  MaxNumberOfVibrationWaveformEffectSegments,
  MaxVibrationWaveformSegmentDuration,
  MaxVibrationWaveformEffectSegmentDelay,
  MaxVibrationWaveformEffectSegmentLoopCount,
  MaxNumberOfVibrationWaveformSegments,
  MaxVibrationWaveformEffectSequenceLoopCount,
  type VibrationWaveformSegment,
  type VibrationWaveformEffectSegment,
  type VibrationWaveformEffectConfiguration,
  type VibrationWaveformConfiguration,
};

import {
  VibrationWaveformEffect,
  VibrationWaveformEffects,
} from "./actuator/vibration/VibrationWaveformEffects.ts";
export { type VibrationWaveformEffect, VibrationWaveformEffects };

import {
  FileType,
  FileTypes,
  FileTransferDirection,
  FileTransferDirections,
  FileCompression,
  FileCompressions,
  FileTransferConfiguration,
  FileTypeCompressions,
} from "./FileTransferManager.ts";
export {
  type FileType,
  FileTypes,
  type FileTransferDirection,
  FileTransferDirections,
  type FileCompression,
  FileCompressions,
  type FileTransferConfiguration,
  type FileTypeCompressions,
};

import { compressLz4Frame, decompressLz4Frame, isLz4Frame } from "./utils/Lz4.ts";
// LZ4 frames: how files are compressed when sent to devices that accept it (eg sprite sheets on the Frame)
export { compressLz4Frame, decompressLz4Frame, isLz4Frame };

import {
  TfliteSensorType,
  TfliteSensorTypes,
  TfliteTask,
  TfliteTasks,
  TfliteFileConfiguration,
  TfliteConfiguration,
  TfliteConfigurationType,
  TfliteConfigurationTypes,
  TfliteInference,
  TfliteUploadOptions,
} from "./tflite/TfliteManager.ts";
export {
  type TfliteSensorType,
  TfliteSensorTypes,
  type TfliteTask,
  TfliteTasks,
  type TfliteFileConfiguration,
  type TfliteConfiguration,
  type TfliteConfigurationType,
  TfliteConfigurationTypes,
  type TfliteInference,
  type TfliteUploadOptions,
};

import {
  TfliteModelMetadata,
  TfliteModelMetadataName,
  TfliteModelMetadataType,
  TfliteModelMetadataTypes,
  TfliteInformation,
  TfliteStatus,
  TfliteStatuses,
  TflitePreprocessing,
  TflitePreprocessings,
  TfliteColorDepth,
  TfliteColorDepths,
  TfliteResizeMode,
  TfliteResizeModes,
  TfliteModelInfo,
  TfliteTensorInfo,
  TfliteModelIssue,
  TfliteModelSummary,
  TfliteModelValidationOptions,
  TfliteModelError,
  createTfliteModel,
  readTfliteMetadata,
  validateTfliteModel,
  serializeTfliteModelMetadata,
  parseTfliteModelMetadata,
  getTfliteModelInfo,
  listTfliteMetadata,
  getTfliteMetadataBytes,
  getTfliteMetadataString,
  setTfliteMetadata,
  setTfliteMetadataBytes,
} from "./tflite/TfliteMetadata.ts";
import {
  EdgeImpulseDeploymentMetadata,
  EdgeImpulseImportOptions,
  getEdgeImpulseTfliteMetadata,
  importEdgeImpulseModel,
} from "./tflite/EdgeImpulse.ts";
// Edge Impulse "Custom block" exports (deployment-metadata.json + trained.tflite) as models with "bw_tflite" metadata
export {
  type EdgeImpulseDeploymentMetadata,
  type EdgeImpulseImportOptions,
  getEdgeImpulseTfliteMetadata,
  importEdgeImpulseModel,
};

// models: embed and read the "bw_tflite" metadata that tells a device how to run a model, and check a model first
export {
  type TfliteModelMetadata,
  TfliteModelMetadataName,
  type TfliteModelMetadataType,
  TfliteModelMetadataTypes,
  type TfliteInformation,
  type TfliteStatus,
  TfliteStatuses,
  type TflitePreprocessing,
  TflitePreprocessings,
  type TfliteColorDepth,
  TfliteColorDepths,
  type TfliteResizeMode,
  TfliteResizeModes,
  type TfliteModelInfo,
  type TfliteTensorInfo,
  type TfliteModelIssue,
  type TfliteModelSummary,
  type TfliteModelValidationOptions,
  TfliteModelError,
  createTfliteModel,
  readTfliteMetadata,
  validateTfliteModel,
  serializeTfliteModelMetadata,
  parseTfliteModelMetadata,
  getTfliteModelInfo,
  listTfliteMetadata,
  getTfliteMetadataBytes,
  getTfliteMetadataString,
  setTfliteMetadata,
  setTfliteMetadataBytes,
};

import {
  CameraConfiguration,
  CameraCommand,
  CameraCommands,
  CameraConfigurationType,
  CameraConfigurationTypes,
  CameraConfigurationBooleanType,
  CameraConfigurationBooleanTypes,
  CameraConfigurationCenteredType,
  CameraConfigurationCenteredTypes,
  CameraConfigurationOptions,
  CameraConfigurationOptionType,
  CameraConfigurationOptionTypes,
  CameraConfigurationOptionsOnDevice,
  CameraWhiteBalancePreset,
  CameraWhiteBalancePresets,
  CameraMeteringMode,
  CameraMeteringModes,
  CameraImageFormat,
  CameraImageFormats,
  CameraImageMimeTypes,
  CameraConfigurationNumberType,
  CameraConfigurationRange,
  CameraConfigurationRanges,
  CameraInformation,
  CameraInformationType,
  CameraInformationTypes,
  CameraFocusPoint,
  CameraImageIncomplete,
  DefaultIncompleteImageTimeout,
} from "./sensor/camera/CameraManager.ts";
export {
  type CameraImageIncomplete,
  DefaultIncompleteImageTimeout,
  type CameraConfiguration,
  type CameraCommand,
  CameraCommands,
  type CameraConfigurationType,
  CameraConfigurationTypes,
  type CameraConfigurationBooleanType,
  CameraConfigurationBooleanTypes,
  type CameraConfigurationCenteredType,
  CameraConfigurationCenteredTypes,
  CameraConfigurationOptions,
  type CameraConfigurationOptionType,
  CameraConfigurationOptionTypes,
  type CameraConfigurationOptionsOnDevice,
  type CameraWhiteBalancePreset,
  CameraWhiteBalancePresets,
  type CameraMeteringMode,
  CameraMeteringModes,
  type CameraImageFormat,
  CameraImageFormats,
  CameraImageMimeTypes,
  type CameraConfigurationNumberType,
  type CameraConfigurationRange,
  type CameraConfigurationRanges,
  type CameraInformation,
  type CameraInformationType,
  CameraInformationTypes,
  type CameraFocusPoint,
};

import {
  MicrophoneConfiguration,
  MicrophoneCommand,
  MicrophoneCommands,
  MicrophoneConfigurationType,
  MicrophoneConfigurationTypes,
  MicrophoneCompression,
  MicrophoneCompressions,
  MicrophoneVadSensitivity,
  MicrophoneVadSensitivities,
  MicrophoneInformation,
  MicrophoneInformationType,
  MicrophoneInformationTypes,
  MicrophoneRecordingConfiguration,
} from "./sensor/microphone/MicrophoneManager.ts";
export {
  type MicrophoneConfiguration,
  type MicrophoneCommand,
  MicrophoneCommands,
  type MicrophoneConfigurationType,
  MicrophoneConfigurationTypes,
  type MicrophoneCompression,
  MicrophoneCompressions,
  type MicrophoneVadSensitivity,
  MicrophoneVadSensitivities,
  type MicrophoneInformation,
  type MicrophoneInformationType,
  MicrophoneInformationTypes,
  type MicrophoneRecordingConfiguration,
};

import {
  DisplaySize,
  DisplayBitmapColorPair,
  DisplayPixelDepths,
  DisplayInformation,
  DisplayInformationTypes,
  DisplayConfiguration,
  DisplayConfigurationType,
  DisplayConfigurationTypes,
  DefaultNumberOfDisplayColors,
  MinSpriteSheetNameLength,
  MaxSpriteSheetNameLength,
  DisplayBitmap,
  DisplaySpriteColorPair,
  DisplayWireframeEdge,
  DisplayWireframe,
  DisplayBezierCurveType,
  DisplayBezierCurveTypes,
} from "./actuator/display/DisplayManager.ts";
export {
  type DisplaySize,
  type DisplayBitmapColorPair,
  DisplayPixelDepths,
  type DisplayInformation,
  DisplayInformationTypes,
  type DisplayConfiguration,
  type DisplayConfigurationType,
  DisplayConfigurationTypes,
  DefaultNumberOfDisplayColors,
  MinSpriteSheetNameLength,
  MaxSpriteSheetNameLength,
  type DisplayBitmap,
  type DisplaySpriteColorPair,
  type DisplayWireframeEdge,
  type DisplayWireframe,
  type DisplayBezierCurveType,
  DisplayBezierCurveTypes,
};
export type { DisplayPoint } from "./actuator/display/DisplayPointRadii.ts";

import { DisplayManagerInterface } from "./actuator/display/DisplayManagerInterface.ts";
export type { DrawSpriteTextOptions, DrawSpritesStringOptions, DisplaySpritesHighlight } from "./actuator/display/DisplayManagerInterface.ts";
export { type DisplayManagerInterface };

import { wait, Timer } from "./utils/Timer.ts";
export { wait, Timer };

import {
  DisplaySegmentCap,
  DisplaySegmentCaps,
  DisplayFillRule,
  DisplayFillRules,
  DisplayAlignment,
  DisplayAlignments,
  DisplayDirection,
  DisplayDirections,
} from "./actuator/display/DisplayContextState.ts";
export {
  type DisplaySegmentCap,
  DisplaySegmentCaps,
  type DisplayFillRule,
  DisplayFillRules,
  type DisplayAlignment,
  DisplayAlignments,
  type DisplayDirection,
  DisplayDirections,
};

import {
  maxDisplayScale,
  DisplayColorRGB,
  DisplayColorRGBOrString,
  pixelDepthToNumberOfColors,
  displayCurveTypeToNumberOfControlPoints,
  mergeWireframes,
  intersectWireframes,
  isWireframePolygon,
} from "./actuator/display/DisplayUtils.ts";
export {
  maxDisplayScale,
  type DisplayColorRGB,
  type DisplayColorRGBOrString,
  pixelDepthToNumberOfColors,
  displayCurveTypeToNumberOfControlPoints,
  mergeWireframes,
  intersectWireframes,
  isWireframePolygon,
};

// (no DOM needed: also in Node and web workers)
import {
  svgToDisplayContextCommands,
  svgToSprite,
  svgToSpriteSheet,
  isValidSVG,
  getSvgStringFromDataUrl,
} from "./actuator/display/SvgUtils.ts";
export {
  svgToDisplayContextCommands,
  svgToSprite,
  svgToSpriteSheet,
  isValidSVG,
  getSvgStringFromDataUrl,
};
export type {
  ParseSvgOptions,
  SvgToDisplayContextCommandsOptions,
  SvgToSpriteOptions,
  SvgToSpriteSheetOptions,
  SvgRenderMode,
  SvgRenderOptions,
} from "./actuator/display/SvgUtils.ts";

import {
  DisplayContextCommand,
  DisplayContextCommandType,
  DisplayContextCommandTypes,
  DisplaySpriteContextCommandType,
  DisplaySpriteContextCommandTypes,
} from "./actuator/display/DisplayContextCommand.ts";
export {
  type DisplayContextCommand,
  type DisplayContextCommandType,
  DisplayContextCommandTypes,
  type DisplaySpriteContextCommandType,
  DisplaySpriteContextCommandTypes,
};

import {
  simplifyPoints,
  simplifyCurves,
  simplifyPointsAsCubicCurveControlPoints,
} from "./actuator/display/PathUtils.ts";
export {
  simplifyPoints,
  simplifyCurves,
  simplifyPointsAsCubicCurveControlPoints,
};

import {
  DisplaySprite,
  DisplaySpriteSheet,
  DisplaySpriteSheetMetrics,
  DisplaySpriteSheetKerning,
  DisplaySpriteSheetPalette,
  parseFont,
  getFontUnicodeRange,
  textToSprites,
  textToSpriteLines,
  textToSpriteLinesWithRanges,
  stringToSprites,
  stringToSpriteLines,
  stringToSpriteLinesWithRanges,
  DisplaySpriteRange,
  DisplaySpriteLinesRanges,
  getSpriteLinesRangeRects,
  DisplaySpriteRangeRect,
  getSpriteLinesRuns,
  DisplaySpriteLineRun,
  getMissingSpriteCharacters,
  fontToSpriteSheet,
  getFontMetrics,
  DisplaySpriteSubLine,
  DisplaySpriteLine,
  DisplaySpriteLines,
  DisplaySpriteLineEntry,
  DisplaySpriteOp,
  DisplaySpriteShiftOp,
  DisplaySpriteAttachOp,
  DisplaySpriteOffset,
  getFontMaxHeight,
  getMaxSpriteSheetSize,
  englishRegex,
  FontToSpriteSheetOptions,
  FontMetrics,
  FontSource,
} from "./actuator/display/DisplaySpriteSheetUtils.ts";
import { setHarfBuzzUrl } from "./actuator/display/DisplayShaping.ts";
export { setHarfBuzzUrl };
import { isSingleLineFont } from "./actuator/display/SingleLineFontUtils.ts";
/** a font from parseFont is a single-line (SVG) font: its glyphs are lines (see fontToSpriteSheet's lineWidth, taper, nibAngle) */
export { isSingleLineFont };
export {
  type DisplaySprite,
  type DisplaySpriteSheet,
  type DisplaySpriteSheetMetrics,
  type DisplaySpriteSheetKerning,
  type DisplaySpriteSheetPalette,
  parseFont,
  getFontUnicodeRange,
  textToSprites,
  textToSpriteLines,
  textToSpriteLinesWithRanges,
  stringToSprites,
  stringToSpriteLines,
  stringToSpriteLinesWithRanges,
  type DisplaySpriteRange,
  type DisplaySpriteLinesRanges,
  getSpriteLinesRangeRects,
  type DisplaySpriteRangeRect,
  getSpriteLinesRuns,
  type DisplaySpriteLineRun,
  getMissingSpriteCharacters,
  fontToSpriteSheet,
  getFontMetrics,
  type DisplaySpriteSubLine,
  type DisplaySpriteLine,
  type DisplaySpriteLines,
  type DisplaySpriteLineEntry,
  type DisplaySpriteOp,
  type DisplaySpriteShiftOp,
  type DisplaySpriteAttachOp,
  type DisplaySpriteOffset,
  getFontMaxHeight,
  getMaxSpriteSheetSize,
  englishRegex,
  type FontToSpriteSheetOptions,
  type FontMetrics,
  type FontSource,
};

import {
  WildcardEventType,
  wildcardEventType,
  EventDispatcherOptions,
} from "./utils/EventDispatcher.ts";
export { type WildcardEventType, wildcardEventType, type EventDispatcherOptions };

// images -> bitmaps: in browsers, workers and Node (with @napi-rs/canvas for decoding and resizing images)
import {
  resizeAndQuantizeImage,
  quantizeImage,
  quantizePixels,
  imageToSprite,
  imageToSpriteSheet,
  canvasToSprite,
  canvasToSpriteSheet,
  resizeImage,
  imageToBitmaps,
  canvasToBitmaps,
} from "./actuator/display/DisplayBitmapUtils.ts";
export {
  resizeAndQuantizeImage,
  quantizeImage,
  quantizePixels,
  imageToSprite,
  imageToSpriteSheet,
  canvasToSprite,
  canvasToSpriteSheet,
  resizeImage,
  imageToBitmaps,
  canvasToBitmaps,
};
import { createCanvas, loadImage } from "./utils/CanvasUtils.ts";
export { createCanvas, loadImage };
import type {
  DisplayImageOptions,
  DisplayImageSize,
  QuantizePixelsOptions,
  QuantizeImageOptions,
  ResizeImageOptions,
  CanvasToBitmapsOptions,
  ImageToBitmapsOptions,
  CanvasToSpriteOptions,
  ImageToSpriteOptions,
  CanvasToSpriteSheetOptions,
  ImageToSpriteSheetOptions,
} from "./actuator/display/DisplayBitmapUtils.ts";
import type { DitherMode } from "./utils/ColorQuantization.ts";
export type {
  DisplayImageOptions,
  DisplayImageSize,
  QuantizePixelsOptions,
  QuantizeImageOptions,
  ResizeImageOptions,
  CanvasToBitmapsOptions,
  ImageToBitmapsOptions,
  CanvasToSpriteOptions,
  ImageToSpriteOptions,
  CanvasToSpriteSheetOptions,
  ImageToSpriteSheetOptions,
  DitherMode,
};

import { rgbToHex, hexToRGB, projectColor } from "./utils/ColorUtils.ts";
export { rgbToHex, hexToRGB, projectColor };

import {
  default as DevicePair,
  DevicePairEvent,
  DevicePairEventMap,
  DevicePairEventListenerMap,
  BoundDevicePairEventListeners,
  DevicePairType,
  DevicePairTypes,
} from "./devicePair/DevicePair.ts";
export {
  DevicePair,
  type DevicePairEvent,
  type DevicePairEventMap,
  type DevicePairEventListenerMap,
  type BoundDevicePairEventListeners,
  type DevicePairType,
  DevicePairTypes,
};

import { addEventListeners, removeEventListeners } from "./utils/EventUtils.ts";
export const EventUtils = {
  addEventListeners,
  removeEventListeners,
};

import { throttle, debounce } from "./utils/ThrottleUtils.ts";
export const ThrottleUtils = {
  throttle,
  debounce,
};

import {
  LedType,
  LedTypes,
  LedValue,
  LedValueType,
  LedValueTypes,
  LedConfiguration,
  LedColorConfiguration,
  LedBrightnessConfiguration,
  Led,
} from "./actuator/led/LEDManager.ts";
export {
  type LedType,
  LedTypes,
  type LedValue,
  type LedValueType,
  LedValueTypes,
  type LedConfiguration,
  type LedColorConfiguration,
  type LedBrightnessConfiguration,
  type Led,
};

import {
  ConnectionMessageType,
  ConnectionMessageTypes,
  ConnectionEventType,
  ConnectionEventTypes,
  TxRxMessageType,
  TxRxMessageTypes,
  TxRxMessageGroups,
  ConnectionStatus,
  ConnectionStatuses,
  ConnectionManagerConnectOptions,
  DeviceConnectionStatus,
  DeviceConnectionStatuses,
} from "./connection/BaseConnectionManager.ts";
export {
  type ConnectionMessageType,
  ConnectionMessageTypes,
  type ConnectionEventType,
  ConnectionEventTypes,
  type TxRxMessageType,
  TxRxMessageTypes,
  TxRxMessageGroups,
  type ConnectionStatus,
  ConnectionStatuses,
  type ConnectionManagerConnectOptions,
  type DeviceConnectionStatus,
  DeviceConnectionStatuses,
};

import { default as BluetoothConnectionManager } from "./connection/bluetooth/BluetoothConnectionManager.ts";
export { BluetoothConnectionManager };

import * as BluetoothUUIDs from "./connection/bluetooth/bluetoothUUIDs.ts";
export { BluetoothUUIDs };

import {
  FirmwareStatus,
  FirmwareStatuses,
  FirmwareImage,
  FirmwareUpdateType,
  FirmwareUpdateTypes,
  FirmwareUploadOptions,
} from "./firmware/FirmwareManager.ts";
export {
  type FirmwareStatus,
  FirmwareStatuses,
  type FirmwareImage,
  type FirmwareUpdateType,
  FirmwareUpdateTypes,
  type FirmwareUploadOptions,
};

// the OTA channel (ESP32 firmware updates): see firmware-update-protocol.md
import {
  OtaInfo,
  OtaStatus,
  OtaStatuses,
  OtaError,
  OtaErrors,
  OtaChannelVersion,
} from "./firmware/ota/Ota.ts";
export { type OtaInfo, type OtaStatus, OtaStatuses, type OtaError, OtaErrors, OtaChannelVersion };

import {
  DfuType,
  DfuTypes,
  DfuImage,
  DfuImageType,
  DfuPackage,
  DfuProgress,
  DfuTransport,
} from "./firmware/dfu/DfuTypes.ts";
import { parseDfuPackage, isZip } from "./firmware/dfu/DfuPackage.ts";
import {
  uploadDfuFirmware,
  UploadDfuFirmwareOptions,
} from "./firmware/dfu/uploadDfuFirmware.ts";
import { default as WebBluetoothDfuTransport } from "./firmware/dfu/WebBluetoothDfuTransport.ts";
import {
  parseEspAppImage,
  isEspAppImage,
  extractEspAppImage,
  EspAppImageInfo,
  ExtractedEspAppImage,
} from "./firmware/dfu/EspAppImage.ts";
export {
  parseEspAppImage,
  isEspAppImage,
  extractEspAppImage,
  type EspAppImageInfo,
  type ExtractedEspAppImage,
};
export {
  type DfuType,
  DfuTypes,
  type DfuImage,
  type DfuImageType,
  type DfuPackage,
  type DfuProgress,
  type DfuTransport,
  parseDfuPackage,
  isZip,
  uploadDfuFirmware,
  type UploadDfuFirmwareOptions,
  WebBluetoothDfuTransport,
};

import {
  ConnectionManager,
  ConnectionManagers,
} from "./connection/ConnectionManager.ts";
export { type ConnectionManager, ConnectionManagers };

import {
  default as DiscoveredDevice,
  DiscoveredDeviceMetadata,
} from "./scanner/DiscoveredDevice.ts";
export { DiscoveredDevice, type DiscoveredDeviceMetadata };

import {
  Server,
  Servers,
  ServerClient,
  ServerEvent,
  ServerEventDispatcher,
  ServerEventDispatcherTypes,
  ServerEventListenerMap,
  ServerEventMap,
  BoundServerEventListeners,
} from "./server/Server.ts";
export {
  type Server,
  Servers,
  type ServerClient,
  type ServerEvent,
  type ServerEventDispatcher,
  type ServerEventDispatcherTypes,
  type ServerEventListenerMap,
  type ServerEventMap,
  type BoundServerEventListeners,
};

import { Client, Clients } from "./server/Client.ts";
export { type Client, Clients };

import { default as RangeHelper, Range } from "./utils/RangeHelper.ts";
export { RangeHelper, type Range };

import { default as RangeHelper2 } from "./utils/RangeHelper2.ts";
export { RangeHelper2 };
