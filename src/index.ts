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

/** BW.Version (package.json's version) and BW.BuildTime, to check which SDK build you're using */
import { Version, BuildTime } from "./version.ts";
export { Version, BuildTime };

import { Vector2, Vector3, Quaternion, Euler } from "./utils/MathUtils.ts";
export { Vector2, Vector3, Quaternion, Euler };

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
  DeviceEvent,
  DeviceEventType,
  DeviceEventTypes,
  DeviceEventMap,
  DeviceEventListenerMap,
  BoundDeviceEventListeners,
};

import {
  isTensorFlowAvailable,
  listTensorflowModels,
  isTensorFlowModelAvailable,
  getTensorFlowModel,
} from "./utils/Tensorflow.ts";
export {
  isTensorFlowAvailable,
  listTensorflowModels,
  isTensorFlowModelAvailable,
  getTensorFlowModel,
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
  DeviceManagerEvent,
  DeviceManagerEventMap,
  DeviceManagerEventListenerMap,
  BoundDeviceManagerEventListeners,
  LocalStorageDeviceInformation,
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
export { ScannerLike, NullScanner };

/** BROWSER_START */

import {
  default as WindowManagerServer,
  WindowManagerServerClient,
} from "./window/WindowManagerServer.ts";
export { WindowManagerServer, WindowManagerServerClient };

import { default as WindowManagerClient } from "./window/WindowManagerClient.ts";
export { WindowManagerClient };

import { default as WindowServer } from "./server/window/WindowServer.ts";
export { WindowServer };

import { default as WindowClient } from "./server/window/WindowClient.ts";
export { WindowClient };

// other pages of this origin using the SDK: one is the server of the others (see BroadcastManager)
import {
  default as BroadcastManager,
  BroadcastRole,
  BroadcastManagerClient,
} from "./broadcast/BroadcastManager.ts";
export { BroadcastManager, BroadcastRole, BroadcastManagerClient };

import { default as BroadcastServer } from "./server/broadcast/BroadcastServer.ts";
export { BroadcastServer };

import { default as BroadcastClient } from "./server/broadcast/BroadcastClient.ts";
export { BroadcastClient };

/** BROWSER_END */

import { DeviceInformation } from "./DeviceInformationManager.ts";
export { DeviceInformation };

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
export { DeviceType, DeviceTypes, MinNameLength, MaxNameLength, Sides, Side, ChargingStatuses, ChargingStatus };

import {
  MinWifiSSIDLength,
  MaxWifiSSIDLength,
  MinWifiPasswordLength,
  MaxWifiPasswordLength,
} from "./WifiManager.ts";
export {
  MinWifiSSIDLength,
  MaxWifiSSIDLength,
  MinWifiPasswordLength,
  MaxWifiPasswordLength,
};

import {
  SensorType,
  SensorTypes,
  ContinuousSensorType,
  ContinuousSensorTypes,
} from "./sensor/SensorDataManager.ts";
export { SensorType, SensorTypes, ContinuousSensorType, ContinuousSensorTypes };

import {
  MaxSensorRate,
  SensorRateStep,
  SensorConfiguration,
} from "./sensor/SensorConfigurationManager.ts";
export { MaxSensorRate, SensorRateStep, SensorConfiguration };

import {
  default as GuardManager,
  GuardManagerObject,
  GuardManagerOptions,
  DefaultGuardManagerOptions,
  Guard,
} from "./utils/GuardManager.ts";
export {
  GuardManager,
  GuardManagerObject,
  GuardManagerOptions,
  DefaultGuardManagerOptions,
  Guard,
};

import {
  DefaultNumberOfPressureSensors,
  PressureData,
  PressureSensorPosition,
  PressureSensorValue,
} from "./sensor/pressure/PressureSensorDataManager.ts";
export {
  DefaultNumberOfPressureSensors,
  PressureData,
  PressureSensorPosition,
  PressureSensorValue,
};

import { CenterOfPressure } from "./sensor/pressure/CenterOfPressureHelper.ts";
export { CenterOfPressure };

import CenterOfPressureModel from "./sensor/pressure/CenterOfPressureModel.ts";
export { CenterOfPressureModel };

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
};

import {
  VibrationWaveformEffect,
  VibrationWaveformEffects,
} from "./actuator/vibration/VibrationWaveformEffects.ts";
export { VibrationWaveformEffect, VibrationWaveformEffects };

import {
  FileType,
  FileTypes,
  FileTransferDirection,
  FileTransferDirections,
} from "./FileTransferManager.ts";
export { FileType, FileTypes, FileTransferDirection, FileTransferDirections };

import { compressLz4Frame, decompressLz4Frame, isLz4Frame } from "./utils/Lz4.ts";
// LZ4 frames: how files are compressed when sent to devices that accept it (eg sprite sheets on the Frame)
export { compressLz4Frame, decompressLz4Frame, isLz4Frame };

import {
  TfliteSensorType,
  TfliteSensorTypes,
  TfliteTask,
  TfliteTasks,
  TfliteFileConfiguration,
} from "./tflite/TfliteManager.ts";
export {
  TfliteSensorType,
  TfliteSensorTypes,
  TfliteTask,
  TfliteTasks,
  TfliteFileConfiguration,
};

import {
  CameraConfiguration,
  CameraCommand,
  CameraCommands,
  CameraConfigurationType,
  CameraConfigurationTypes,
  CameraImageIncomplete,
  DefaultIncompleteImageTimeout,
} from "./sensor/camera/CameraManager.ts";
export {
  CameraImageIncomplete,
  DefaultIncompleteImageTimeout,
  CameraConfiguration,
  CameraCommand,
  CameraCommands,
  CameraConfigurationType,
  CameraConfigurationTypes,
};

import {
  MicrophoneConfiguration,
  MicrophoneCommand,
  MicrophoneCommands,
  MicrophoneConfigurationType,
  MicrophoneConfigurationTypes,
  MicrophoneConfigurationValues,
  MicrophoneBitDepth,
  MicrophoneBitDepths,
  MicrophoneSampleRate,
  MicrophoneSampleRates,
} from "./sensor/microphone/MicrophoneManager.ts";
export {
  MicrophoneConfiguration,
  MicrophoneCommand,
  MicrophoneCommands,
  MicrophoneConfigurationType,
  MicrophoneConfigurationTypes,
  MicrophoneConfigurationValues,
  MicrophoneBitDepth,
  MicrophoneBitDepths,
  MicrophoneSampleRate,
  MicrophoneSampleRates,
};

import {
  DisplaySize,
  DisplayBitmapColorPair,
  DisplayPixelDepths,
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
  DisplaySize,
  DisplayBitmapColorPair,
  DisplayPixelDepths,
  DefaultNumberOfDisplayColors,
  MinSpriteSheetNameLength,
  MaxSpriteSheetNameLength,
  DisplayBitmap,
  DisplaySpriteColorPair,
  DisplayWireframeEdge,
  DisplayWireframe,
  DisplayBezierCurveType,
  DisplayBezierCurveTypes,
};

import { DisplayManagerInterface } from "./actuator/display/DisplayManagerInterface.ts";
export type { DrawSpriteTextOptions, DrawSpritesStringOptions, DisplaySpritesHighlight } from "./actuator/display/DisplayManagerInterface.ts";
export { DisplayManagerInterface };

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
  DisplaySegmentCap,
  DisplaySegmentCaps,
  DisplayFillRule,
  DisplayFillRules,
  DisplayAlignment,
  DisplayAlignments,
  DisplayDirection,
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
  DisplayColorRGB,
  DisplayColorRGBOrString,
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
  DisplayContextCommand,
  DisplayContextCommandType,
  DisplayContextCommandTypes,
  DisplaySpriteContextCommandType,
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
export {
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
};

import {
  WildcardEventType,
  wildcardEventType,
  EventDispatcherOptions,
} from "./utils/EventDispatcher.ts";
export { WildcardEventType, wildcardEventType, EventDispatcherOptions };

/** BROWSER_START */
import {
  default as DisplayCanvasHelper,
  DisplayCanvasHelperEvent,
  DisplayCanvasHelperEventMap,
  DisplayCanvasHelperEventListenerMap,
  DisplaySimulatedLatency,
  DisplaySimulatedLatencyPreset,
  DisplaySimulatedLatencyPresets,
} from "./actuator/display/DisplayCanvasHelper.ts";
export {
  DisplayCanvasHelper,
  DisplayCanvasHelperEvent,
  DisplayCanvasHelperEventMap,
  DisplayCanvasHelperEventListenerMap,
  DisplaySimulatedLatency,
  DisplaySimulatedLatencyPreset,
  DisplaySimulatedLatencyPresets,
};

import {
  default as DisplayCanvasHelperManager,
  DisplayCanvasHelperManagerEvent,
  DisplayCanvasHelperManagerEventMap,
  DisplayCanvasHelperManagerEventListenerMap,
} from "./actuator/display/DisplayCanvasHelperManager.ts";
export {
  DisplayCanvasHelperManager,
  DisplayCanvasHelperManagerEvent,
  DisplayCanvasHelperManagerEventMap,
  DisplayCanvasHelperManagerEventListenerMap,
};
/** BROWSER_END */

/** BROWSER_START */
import { Font, Glyph } from "opentype.js";
export { Font, Glyph };
/** BROWSER_END */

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
  DevicePairEvent,
  DevicePairEventMap,
  DevicePairEventListenerMap,
  BoundDevicePairEventListeners,
  DevicePairType,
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
  LedType,
  LedTypes,
  LedValue,
  LedValueType,
  LedValueTypes,
  LedConfiguration,
  LedColorConfiguration,
  LedBrightnessConfiguration,
  Led,
};

import {
  ConnectionMessageType,
  ConnectionMessageTypes,
  ConnectionEventType,
  ConnectionEventTypes,
  TxRxMessageType,
  TxRxMessageTypes,
  ConnectionStatus,
  ConnectionStatuses,
  ConnectionManagerConnectOptions,
} from "./connection/BaseConnectionManager.ts";
export {
  ConnectionMessageType,
  ConnectionMessageTypes,
  ConnectionEventType,
  ConnectionEventTypes,
  TxRxMessageType,
  TxRxMessageTypes,
  ConnectionStatus,
  ConnectionStatuses,
  ConnectionManagerConnectOptions,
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
  FirmwareStatus,
  FirmwareStatuses,
  FirmwareImage,
  FirmwareUpdateType,
  FirmwareUpdateTypes,
  FirmwareUploadOptions,
};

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
  EspAppImageInfo,
  ExtractedEspAppImage,
};
export {
  DfuType,
  DfuTypes,
  DfuImage,
  DfuImageType,
  DfuPackage,
  DfuProgress,
  DfuTransport,
  parseDfuPackage,
  isZip,
  uploadDfuFirmware,
  UploadDfuFirmwareOptions,
  WebBluetoothDfuTransport,
};
/** NODE_START */
import { default as NobleDfuTransport } from "./firmware/dfu/NobleDfuTransport.ts";
export { NobleDfuTransport };
/** NODE_END */

import {
  ConnectionManager,
  ConnectionManagers,
} from "./connection/ConnectionManager.ts";
export { ConnectionManager, ConnectionManagers };

import {
  default as DiscoveredDevice,
  DiscoveredDeviceMetadata,
} from "./scanner/DiscoveredDevice.ts";
export { DiscoveredDevice, DiscoveredDeviceMetadata };

/** NODE_START */
import { default as WebSocketServer } from "./server/websocket/WebSocketServer.ts";
import { default as UDPServer } from "./server/udp/UDPServer.ts";

export { WebSocketServer };
export { UDPServer };
/** NODE_END */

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
  Server,
  Servers,
  ServerClient,
  ServerEvent,
  ServerEventDispatcher,
  ServerEventDispatcherTypes,
  ServerEventListenerMap,
  ServerEventMap,
  BoundServerEventListeners,
};

import { Client, Clients } from "./server/Client.ts";
export { Client, Clients };

/** BROWSER_START */
import { default as WebSocketClient } from "./server/websocket/WebSocketClient.ts";
export { WebSocketClient };
/** BROWSER_END */

import { default as RangeHelper, Range } from "./utils/RangeHelper.ts";
export { RangeHelper, Range };

import { default as RangeHelper2 } from "./utils/RangeHelper2.ts";
export { RangeHelper2 };
