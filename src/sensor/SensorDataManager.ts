import { createConsole } from "../utils/Console.ts";
import { parseTimestamp, Size2 } from "../utils/MathUtils.ts";
import PressureSensorDataManager, {
  PressureDataEventMessages,
  PressureSensorEventDispatcher,
  PressureSensorEventMessages,
  PressureSensorEventTypes,
} from "./pressure/PressureSensorDataManager.ts";
import MotionSensorDataManager, {
  MotionSensorDataEventMessages,
  MotionSensorTypes,
  ContinuousMotionTypes,
  MotionSensorTypes2,
  ContinuousMotionTypes2,
} from "./motion/MotionSensorDataManager.ts";
import PpgSensorDataManager, {
  PpgSensorDataEventMessages,
  PpgSensorEventDispatcher,
  PpgSensorEventTypes,
  PpgSensorTypes,
  ContinuousPpgSensorTypes,
  CountablePpgSensorType,
  CountablePpgSensorTypes,
} from "./ppg/PpgSensorDataManager.ts";
import BarometerSensorDataManager, {
  BarometerSensorDataEventMessages,
} from "./barometer/BarometerSensorDataManager.ts";
import { parseMessage } from "../utils/ParseUtils.ts";
import EventDispatcher from "../utils/EventDispatcher.ts";
import {
  PressureSensorTypes,
  ContinuousPressureSensorTypes,
} from "./pressure/PressureSensorDataManager.ts";
import {
  BarometerSensorTypes,
  ContinuousBarometerSensorTypes,
} from "./barometer/BarometerSensorDataManager.ts";
import ButtonSensorDataManager, {
  ButtonSensorDataEventMessages,
  ButtonSensorEventDispatcher,
  ButtonSensorEventMessages,
  ButtonSensorEventTypes,
  ButtonSensorTypes,
} from "./button/ButtonSensorDataManager.ts";
import TouchSensorDataManager, {
  TouchSensorDataEventMessages,
  TouchSensorEventDispatcher,
  TouchSensorEventMessages,
  TouchSensorEventTypes,
  TouchSensorTypes,
} from "./touch/TouchSensorDataManager.ts";
import SwitchSensorDataManager, {
  SwitchSensorDataEventMessages,
  SwitchSensorEventDispatcher,
  SwitchSensorEventMessages,
  SwitchSensorEventTypes,
  SwitchSensorTypes,
} from "./switch/SwitchSensorDataManager.ts";
import Device from "../Device.ts";
import {
  AddKeysAsPropertyToInterface,
  ExtendInterfaceValues,
  ValueOf,
} from "../utils/TypeScriptUtils.ts";
import { CameraSensorTypes } from "./camera/CameraManager.ts";
import { MicrophoneSensorTypes } from "./microphone/MicrophoneManager.ts";
import autoBind from "auto-bind";
import LightSensorDataManager, {
  ContinuousLightSensorTypes,
  LightSensorDataEventMessages,
  LightSensorTypes,
} from "./light/LightSensorDataManager.ts";
import TemperatureSensorDataManager, {
  ContinuousTemperatureSensorTypes,
  TemperatureSensorDataEventMessages,
  TemperatureSensorTypes,
} from "./temperature/TemperatureSensorDataManager.ts";
import TrackpadSensorDataManager, {
  TrackpadMessageType,
  TrackpadSensorDataEventMessages,
  TrackpadSensorEventDispatcher,
  TrackpadSensorEventMessages,
  TrackpadSensorEventTypes,
  TrackpadSensorTypes,
  TrackpadSensorType,
} from "./trackpad/TrackpadSensorDataManager.ts";

const _console = createConsole("SensorDataManager", { log: false });

export const SensorTypes = [
  ...PressureSensorTypes,
  ...MotionSensorTypes,
  ...BarometerSensorTypes,
  ...CameraSensorTypes,
  ...MicrophoneSensorTypes,
  ...ButtonSensorTypes,
  ...TouchSensorTypes,
  ...LightSensorTypes,
  ...TrackpadSensorTypes,
  ...TemperatureSensorTypes,
  ...SwitchSensorTypes,
  ...PpgSensorTypes,
  ...MotionSensorTypes2, // must stay after PpgSensorTypes - index = firmware SensorType enum value
] as const;
export type SensorType = (typeof SensorTypes)[number];

export const ContinuousSensorTypes = [
  ...ContinuousPressureSensorTypes,
  ...ContinuousMotionTypes,
  ...ContinuousBarometerSensorTypes,
  ...ContinuousLightSensorTypes,
  ...ContinuousTemperatureSensorTypes,
  ...ContinuousPpgSensorTypes,
  ...ContinuousMotionTypes2,
] as const;
export type ContinuousSensorType = (typeof ContinuousSensorTypes)[number];

export const CountableSensorTypes = [
  ...ButtonSensorTypes,
  ...TouchSensorTypes,
  ...CountablePpgSensorTypes,
] as const;
export type CountableSensorType = (typeof CountableSensorTypes)[number];

export const SensorDataMessageTypes = [
  /** each sensor's relative 2d position, from 0 to 1 (only pressure has them, for now) */
  "getSensorPositions",
  "getSensorScalars",
  "sensorData",
] as const;
export type SensorDataMessageType = (typeof SensorDataMessageTypes)[number];

/** the number of pressure sensors (in the sensor counts), and where they are (none if the device doesn't say) */
export const SensorDataEventTypes = [
  ...SensorDataMessageTypes,
  ...SensorTypes,
  ...PressureSensorEventTypes,
  ...ButtonSensorEventTypes,
  ...TouchSensorEventTypes,
  ...TrackpadSensorEventTypes,
  ...SwitchSensorEventTypes,
  ...PpgSensorEventTypes,
] as const;
export type SensorDataEventType = (typeof SensorDataEventTypes)[number];

export interface BaseSensorDataEventMessage {
  timestamp: number;
  isLast: boolean;
}

export type BaseSensorDataEventMessages = BarometerSensorDataEventMessages &
  MotionSensorDataEventMessages &
  PressureDataEventMessages &
  ButtonSensorDataEventMessages &
  TouchSensorDataEventMessages &
  LightSensorDataEventMessages &
  TrackpadSensorDataEventMessages &
  TemperatureSensorDataEventMessages &
  SwitchSensorDataEventMessages &
  PpgSensorDataEventMessages;
type _SensorDataEventMessages = ExtendInterfaceValues<
  AddKeysAsPropertyToInterface<BaseSensorDataEventMessages, "sensorType">,
  BaseSensorDataEventMessage
>;
export type SensorDataEventMessage = ValueOf<_SensorDataEventMessages>;
interface AnySensorDataEventMessages {
  sensorData: SensorDataEventMessage;
  isLast: boolean;
}
export type SensorDataEventMessages = (_SensorDataEventMessages &
  AnySensorDataEventMessages) &
  PressureSensorEventMessages &
  ButtonSensorEventMessages &
  TouchSensorEventMessages &
  TrackpadSensorEventMessages &
  TemperatureSensorDataEventMessages &
  SwitchSensorEventMessages &
  PpgSensorDataEventMessages;

export type SensorDataEventDispatcher = EventDispatcher<
  Device,
  SensorDataEventType,
  SensorDataEventMessages
>;

export type SensorDataParseContext = {
  timestamp: number;
  messages: {
    [T in keyof _SensorDataEventMessages]: {
      sensorType: T;
      message: _SensorDataEventMessages[T];
      dataView?: DataView<ArrayBuffer>;
    };
  }[keyof _SensorDataEventMessages][];
};

export const SensorMetaDataMessageTypes = [
  "getSensorCounts",
  /** the size in mm of each instance of a sensor (e.g. all of a device's pressure sensors as one, or each trackpad) */
  "getSensorSizes",
] as const;
export type SensorMetaDataMessageType =
  (typeof SensorMetaDataMessageTypes)[number];

export const SensorMetaDataEventTypes = [
  ...SensorMetaDataMessageTypes,
] as const;
export type SensorMetaDataEventType = (typeof SensorMetaDataEventTypes)[number];

export interface SensorMetaDataEventMessages {
  // getSensorCounts: { sensorCounts: Partial<Record<SensorType, number>> };
}

export type SensorMetaDataEventDispatcher = EventDispatcher<
  Device,
  SensorMetaDataEventType,
  SensorMetaDataEventMessages
>;

export function parseSensorData(
  dataView: DataView<ArrayBuffer>,
  callback: (
    sensorType: SensorType,
    dataView: DataView<ArrayBuffer>,
    context: SensorDataParseContext,
    isLast?: boolean,
  ) => void,
) {
  _console.log("sensorData", Array.from(new Uint8Array(dataView.buffer)));

  let byteOffset = 0;
  const timestamp = parseTimestamp(dataView, byteOffset);
  byteOffset += 2;

  const _dataView = new DataView(dataView.buffer, byteOffset);

  const context: SensorDataParseContext = {
    timestamp,
    messages: [],
  };
  parseMessage(_dataView, SensorTypes, callback, context);
  return context;
}

class SensorDataManager {
  constructor() {
    autoBind(this);
  }

  pressureSensorDataManager = new PressureSensorDataManager();
  motionSensorDataManager = new MotionSensorDataManager();
  barometerSensorDataManager = new BarometerSensorDataManager();
  buttonSensorDataManager = new ButtonSensorDataManager();
  touchSensorDataManager = new TouchSensorDataManager();
  lightSensorDataManager = new LightSensorDataManager();
  trackpadSensorDataManager = new TrackpadSensorDataManager();
  temperatureSensorDataManager = new TemperatureSensorDataManager();
  switchSensorDataManager = new SwitchSensorDataManager();
  ppgSensorDataManager = new PpgSensorDataManager();

  #scalars: Map<SensorType, number> = new Map();
  get scalars() {
    return this.#scalars;
  }
  #counts: Map<SensorType, number> = new Map();
  get counts() {
    return this.#counts;
  }
  #sizes: Map<SensorType, Size2[]> = new Map();
  /**
   * the size in mm of each instance of each sensor type that has them, by index (e.g. all the pressure sensors as one,
   * or each trackpad by its trackpadIndex)
   */
  get sizes() {
    return this.#sizes;
  }

  static AssertValidSensorType(sensorType: SensorType) {
    _console.assertEnumWithError(SensorTypes, sensorType);
  }
  static AssertValidSensorTypeEnum(sensorTypeEnum: number) {
    _console.assertTypeWithError(sensorTypeEnum, "number");
    _console.assertWithError(
      sensorTypeEnum in SensorTypes,
      `invalid sensorTypeEnum ${sensorTypeEnum}`,
    );
  }

  #eventDispatcher!: SensorDataEventDispatcher & SensorMetaDataEventDispatcher;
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
    this.pressureSensorDataManager.eventDispatcher =
      eventDispatcher as PressureSensorEventDispatcher;
    this.buttonSensorDataManager.eventDispatcher =
      eventDispatcher as ButtonSensorEventDispatcher;
    this.touchSensorDataManager.eventDispatcher =
      eventDispatcher as TouchSensorEventDispatcher;
    this.trackpadSensorDataManager.eventDispatcher =
      eventDispatcher as TrackpadSensorEventDispatcher;
    this.switchSensorDataManager.eventDispatcher =
      eventDispatcher as SwitchSensorEventDispatcher;
    this.ppgSensorDataManager.eventDispatcher =
      eventDispatcher as PpgSensorEventDispatcher;
  }

  get dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }

  parseMessage(
    messageType:
      | SensorDataMessageType
      | SensorMetaDataMessageType
      | TrackpadMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    _console.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "getSensorScalars":
        this.#parseScalars(dataView);
        break;
      case "getSensorPositions":
        this.#parsePositions(dataView);
        break;
      case "getSensorSizes":
        this.#parseSizes(dataView);
        break;
      case "sensorData":
        this.#parseData(dataView);
        break;
      case "getSensorCounts":
        this.#parseCounts(dataView);
        break;
      case "getTrackpadInformation":
        this.trackpadSensorDataManager.parseInformation(dataView);
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }

  #parseScalars(dataView: DataView<ArrayBuffer>) {
    for (
      let byteOffset = 0;
      byteOffset < dataView.byteLength;
      byteOffset += 5
    ) {
      const sensorTypeIndex = dataView.getUint8(byteOffset);
      const sensorType = SensorTypes[sensorTypeIndex];
      if (!sensorType) {
        _console.warn(`unknown sensorType index ${sensorTypeIndex}`);
        continue;
      }
      const sensorScalar = dataView.getFloat32(byteOffset + 1, true);
      _console.log({ sensorType, sensorScalar });
      this.#scalars.set(sensorType, sensorScalar);
    }
  }

  /** [sensorType u8][count u8] then [x u16][y u16] (0 to 65535 = 0 to 1) for each sensor, for each sensor type */
  #parsePositions(dataView: DataView<ArrayBuffer>) {
    for (let byteOffset = 0; byteOffset + 2 <= dataView.byteLength; ) {
      const sensorTypeIndex = dataView.getUint8(byteOffset);
      const count = dataView.getUint8(byteOffset + 1);
      byteOffset += 2;
      const positionsDataView = new DataView(
        dataView.buffer,
        dataView.byteOffset + byteOffset,
        Math.min(count * 4, dataView.byteLength - byteOffset),
      );
      byteOffset += count * 4;
      const sensorType = SensorTypes[sensorTypeIndex];
      switch (sensorType) {
        case "pressure":
          this.pressureSensorDataManager.parsePositions(positionsDataView);
          break;
        default:
          // (e.g. a sensor type this SDK doesn't know: skipped)
          _console.warn(
            `uncaught positions for sensorType "${sensorType ?? sensorTypeIndex}"`,
          );
          break;
      }
    }
  }

  /**
   * [sensorType u8][count u8] then [width u16][height u16] (mm) for each instance (e.g. each trackpad, by trackpad
   * index), for each sensor type
   */
  #parseSizes(dataView: DataView<ArrayBuffer>) {
    this.#sizes.clear();
    for (let byteOffset = 0; byteOffset + 2 <= dataView.byteLength; ) {
      const sensorTypeIndex = dataView.getUint8(byteOffset);
      const count = dataView.getUint8(byteOffset + 1);
      byteOffset += 2;
      const sizes: Size2[] = [];
      for (
        let index = 0;
        index < count && byteOffset + 4 <= dataView.byteLength;
        index++, byteOffset += 4
      ) {
        sizes.push({
          width: dataView.getUint16(byteOffset, true),
          height: dataView.getUint16(byteOffset + 2, true),
        });
      }
      const sensorType = SensorTypes[sensorTypeIndex];
      if (!sensorType) {
        _console.warn(`unknown sensorType index ${sensorTypeIndex}`);
        continue;
      }
      _console.log({ sensorType, sizes });
      if (TrackpadSensorTypes.includes(sensorType as TrackpadSensorType)) {
        // (all the trackpad sensor types are from the same trackpads: their sizes are sent under one of them)
        TrackpadSensorTypes.forEach((trackpadSensorType) =>
          this.#sizes.set(trackpadSensorType, sizes),
        );
      } else {
        this.#sizes.set(sensorType, sizes);
      }
    }
  }

  #parseCounts(dataView: DataView<ArrayBuffer>) {
    for (
      let byteOffset = 0;
      byteOffset < dataView.byteLength;
      byteOffset += 2
    ) {
      const sensorTypeIndex = dataView.getUint8(byteOffset);
      const sensorType = SensorTypes[sensorTypeIndex];
      if (!sensorType) {
        _console.warn(`unknown sensorType index ${sensorTypeIndex}`);
        continue;
      }
      const sensorCount = dataView.getUint8(byteOffset + 1);
      _console.log({ sensorType, sensorCount });
      this.#counts.set(sensorType, sensorCount);

      switch (sensorType) {
        case "pressure":
          this.pressureSensorDataManager.setNumberOfSensors(sensorCount);
          break;
        case "buttons":
          this.buttonSensorDataManager.numberOfButtons = sensorCount;
          break;
        case "touches":
          this.touchSensorDataManager.numberOfTouches = sensorCount;
          break;
        case "switches":
          this.switchSensorDataManager.numberOfSwitches = sensorCount;
          break;
        default:
          if (
            CountablePpgSensorTypes.includes(
              sensorType as CountablePpgSensorType,
            )
          ) {
            this.ppgSensorDataManager.setNumberOfSensors(
              sensorType as CountablePpgSensorType,
              sensorCount,
            );
          } else {
            _console.warn(`uncaught count for sensorType "${sensorType}"`);
          }
          break;
      }
    }
  }

  allSensorTypes: SensorType[] = [];
  #parseData(dataView: DataView<ArrayBuffer>) {
    const context = parseSensorData(
      dataView,
      this.#parseDataCallback.bind(this),
    );
    const { messages } = context;

    messages.forEach(({ sensorType, message, dataView }) => {
      if (sensorType == "pressure") {
        const scalar = this.#scalars.get("pressure") || 1;
        message.pressure = this.pressureSensorDataManager.parseData(
          dataView!,
          scalar,
        );
      }

      this.dispatchEvent(sensorType, message);
      this.dispatchEvent("sensorData", message);
    });
  }

  #parseDataCallback(
    sensorType: SensorType,
    dataView: DataView<ArrayBuffer>,
    context: SensorDataParseContext,
    isLast?: boolean,
  ) {
    const { timestamp, messages } = context;

    const scalar = this.#scalars.get(sensorType) || 1;

    let sensorData = null;
    let sensorDataEuler = null;
    switch (sensorType) {
      case "pressure":
        // parse afterward in case euler is parsed
        break;
      case "acceleration":
      case "gravity":
      case "linearAcceleration":
      case "gyroscope":
      case "magnetometer":
      case "gameRotatedLinearAcceleration":
      case "rotatedLinearAcceleration":
      case "gameRotatedGyroscope":
      case "rotatedGyroscope":
      case "gameRotatedMagnetometer":
      case "rotatedMagnetometer":
      case "tiltCompensatedGameRotatedGyroscope":
      case "tiltCompensatedRotatedGyroscope":
      case "tiltCompensatedGameRotatedLinearAcceleration":
      case "tiltCompensatedRotatedLinearAcceleration":
      case "tiltCompensatedGameRotatedMagnetometer":
      case "tiltCompensatedRotatedMagnetometer":
        sensorData = this.motionSensorDataManager.parseVector3(
          dataView,
          scalar,
        );
        break;
      case "gameRotation":
      case "rotation":
        sensorData = this.motionSensorDataManager.parseQuaternion(
          dataView,
          scalar,
        );
        sensorDataEuler = this.motionSensorDataManager.quaternionToEuler(
          sensorData,
          sensorType == "rotation",
        );
        break;
      case "orientation":
        sensorData = this.motionSensorDataManager.parseEuler(
          dataView,
          scalar,
          this.allSensorTypes.includes("magnetometer"),
        );
        break;
      case "stepCounter":
        sensorData = this.motionSensorDataManager.parseStepCounter(dataView);
        break;
      case "stepDetector":
        sensorData = {};
        break;
      case "activity":
        sensorData = this.motionSensorDataManager.parseActivity(dataView);
        break;
      case "deviceOrientation":
        sensorData =
          this.motionSensorDataManager.parseDeviceOrientation(dataView);
        break;
      case "tapDetector":
        sensorData = {};
        break;
      case "barometer":
        sensorData = this.barometerSensorDataManager.parseData(
          dataView,
          scalar,
        );
        break;
      case "buttons":
        sensorData = this.buttonSensorDataManager.parseData(dataView);
        break;
      case "touches":
        sensorData = this.touchSensorDataManager.parseData(dataView);
        break;
      case "switches":
        sensorData = this.switchSensorDataManager.parseData(dataView);
        break;
      case "camera":
        // we parse camera data using CameraManager
        return;
      case "microphone":
        // we parse microphone data using MicrophoneManager
        return;
      case "light":
        sensorData = this.lightSensorDataManager.parseData(dataView, scalar);
        break;
      case "temperature":
        sensorData = this.temperatureSensorDataManager.parseData(
          dataView,
          scalar,
        );
        break;
      case "trackpadBitmaps":
        sensorData = this.trackpadSensorDataManager.parseBitmaps(dataView);
        break;
      case "trackpadTouches":
        sensorData = this.trackpadSensorDataManager.parseTouches(dataView);
        break;
      case "trackpadTouchMovements":
        sensorData = this.trackpadSensorDataManager.parseTouchMovements(
          dataView,
          scalar,
        );
        break;
      case "trackpadTouchPositions":
        sensorData = this.trackpadSensorDataManager.parseTouchPositions(
          dataView,
          scalar,
        );
        break;
      case "trackpadGestures":
        sensorData = this.trackpadSensorDataManager.parseGestures(
          dataView,
          scalar,
        );
        break;
      case "trackpadTouchStrengths":
        sensorData = this.trackpadSensorDataManager.parseTouchStrengths(
          dataView,
          scalar,
        );
        break;
      case "trackpadTouchAreas":
        sensorData = this.trackpadSensorDataManager.parseTouchAreas(
          dataView,
          scalar,
        );
        break;
      case "trackpadHeatmaps":
        sensorData = this.trackpadSensorDataManager.parseHeatmaps(
          dataView,
          scalar,
        );
        break;
      case "ppgGreen":
        sensorData = this.ppgSensorDataManager.parsePpgGreen(dataView, scalar);
        break;
      case "ppgRed":
        sensorData = this.ppgSensorDataManager.parsePpgRed(dataView, scalar);
        break;
      case "ppgIr":
        sensorData = this.ppgSensorDataManager.parsePpgIr(dataView, scalar);
        break;
      case "ppgHeartRate":
        sensorData = this.ppgSensorDataManager.parsePpgHeartRate(
          dataView,
          scalar,
        );
        break;
      case "ppgPulseInterval":
        sensorData = this.ppgSensorDataManager.parsePpgPulseInterval(
          dataView,
          scalar,
        );
        break;
      case "ppgSpo2":
        sensorData = this.ppgSensorDataManager.parsePpgSpo2(dataView, scalar);
        break;
      case "ppgSpo2R":
        sensorData = this.ppgSensorDataManager.parsePpgSpo2R(dataView, scalar);
        break;
      case "ppgIsWearing":
        sensorData = this.ppgSensorDataManager.parsePpgWear(dataView);
        break;
      case "ppgGreenPerfusion":
        sensorData = this.ppgSensorDataManager.parsePpgGreenPerfusion(
          dataView,
          scalar,
        );
        break;
      case "ppgRedPerfusion":
        sensorData = this.ppgSensorDataManager.parsePpgRedPerfusion(
          dataView,
          scalar,
        );
        break;
      case "ppgIrPerfusion":
        sensorData = this.ppgSensorDataManager.parsePpgIrPerfusion(
          dataView,
          scalar,
        );
        break;
      default:
        _console.error(`uncaught sensorType "${sensorType}"`);
    }

    _console.assertWithError(
      sensorData != null || sensorType == "pressure",
      `no sensorData defined for sensorType "${sensorType}"`,
    );

    _console.log({ sensorType, sensorData });

    const message = {
      sensorType,
      [sensorType]: sensorData,
      timestamp,
      isLast: isLast!,
    };
    if (sensorType == "pressure") {
      message.dataView = dataView;
    }
    if (sensorDataEuler) {
      message[`${sensorType}Euler`] = sensorDataEuler;
    }

    messages.push({
      sensorType,
      // @ts-expect-error
      message,
      dataView: sensorType == "pressure" ? dataView : undefined,
    });
  }

  clear() {
    _console.log("clear");
    // this.pressureSensorDataManager.resetRange();
    this.buttonSensorDataManager.clear();
    this.touchSensorDataManager.clear();
    this.trackpadSensorDataManager.clear();
    this.switchSensorDataManager.clear();
    this.ppgSensorDataManager.clear();
  }
}

export default SensorDataManager;
