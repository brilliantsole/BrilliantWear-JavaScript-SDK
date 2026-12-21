import Device from "../../Device.ts";
import { SendMessagesCallback } from "../../DeviceMessages.ts";
import { createLogger } from "../../utils/Logger.ts";
import EventDispatcher from "../../utils/EventDispatcher.ts";
import { parseTypeLengthValues } from "../../utils/ParseUtils.ts";
import autoBind from "auto-bind";

const logger = createLogger("PressureConfigurationManager", {
  log: false,
});

/**
 * A device's pressure sensor layout: which of the board's inputs each sensor is, where it is, the size of the area its
 * positions are in, and each sensor's gain and area. A device that takes different pressure-sensitive materials (an
 * insole, a glove...) gets the one plugged in with setPressureConfiguration; the device keeps it. Without one, it uses
 * its firmware's default. And its calibration: each sensor's baseline, learned by the device (see PressureCalibration).
 */
export const PressureMessageTypes = [
  "getPressureInformation",
  "getPressureConfiguration",
  "setPressureConfiguration",
  "getPressureCalibration",
  "setPressureCalibration",
] as const;
export type PressureMessageType = (typeof PressureMessageTypes)[number];

// (on the wire, information and configuration are [type u8][length u8][value]..., and unknown types are skipped)
export const PressureInformationTypes = [
  /** [u8] the inputs the board can read (a sensor's input is 0 to this - 1) */
  "numberOfInputs",
  /** [u8] */
  "maxNumberOfSensors",
] as const;
export type PressureInformationType = (typeof PressureInformationTypes)[number];

export const PressureConfigurationTypes = [
  /** [u8] each sensor's input, in order (its length is the number of sensors) */
  "inputs",
  /** [x u16][y u16] each sensor's position, 0 to 65535 (0 to 1) */
  "positions",
  /** [width u16][height u16] 0.1 mm */
  "size",
  /** get: [u8] 1 if it's the firmware's default layout */
  "isDefault",
  /** set: [u8] 1 to go back to the firmware's default layout */
  "reset",
  /** set: [u8] 1 to use the layout without saving it (until the device restarts) */
  "temporary",
  /** [u16] each sensor's gain in thousandths (1000 = 1; 0 leaves it out) */
  "gains",
  /** [u16] each sensor's area in 0.1 mm^2 (0 = unknown) */
  "areas",
] as const;
export type PressureConfigurationType =
  (typeof PressureConfigurationTypes)[number];

export const PressureCalibrationTypes = [
  /** get: [u8] 1 once calibrated */
  "isCalibrated",
  /** get: [u16] per sensor, in raw ADC units */
  "baselines",
  /** get: [u8] per sensor (PressureSensorStatuses) */
  "statuses",
  /** set: [u8] 1 to take the current readings as the baselines */
  "zero",
  /** set: [u8] 1 to forget the baselines and statuses, and relearn */
  "reset",
  /** get: [u8] 1 while a zero is averaging the readings (the reply to "zero" has 1, the message when it's done 0) */
  "isZeroing",
] as const;
export type PressureCalibrationType = (typeof PressureCalibrationTypes)[number];

/**
 * - "ok"
 * - "stuck": its baseline is near the top of the range, so it can't show load (eg it reads high when nothing touches it)
 * - "dead": its reading hasn't changed over many steps while the others' have
 *
 * A flagged sensor stays in the values (its load stays near 0): leave it out with a gain of 0
 */
export const PressureSensorStatuses = ["ok", "stuck", "dead"] as const;
export type PressureSensorStatus = (typeof PressureSensorStatuses)[number];

/**
 * The device's calibration of its pressure sensors: each sensor's baseline (its reading with nothing on it), learned
 * while the device is awake - from the short unloaded moments of steps (on an insole, confirmed by the accelerometer),
 * or set with zeroPressure(). It belongs to the device, so a zero or a reset applies to every app and client
 */
export interface PressureCalibration {
  /** after two steps, or a zero: until then the baselines are 0, so loads are the raw readings */
  isCalibrated: boolean;
  /** each sensor's baseline, 0 to 1 of the ADC's range (like "pressureRaw") */
  baselines: number[];
  statuses: PressureSensorStatus[];
  /** while a zero (zeroPressure()) is averaging the readings, about half a second */
  isZeroing: boolean;
}

/** what the device's board can read */
export interface PressureInformation {
  /** a sensor's input is 0 to numberOfInputs - 1 (eg a 16-channel multiplexer: 0 to 15) */
  numberOfInputs: number;
  maxNumberOfSensors: number;
}

/** a sensor's position, from 0 to 1 across the layout's size (0, 0 is the top left) */
export interface PressureSensorPosition2D {
  x: number;
  y: number;
}

export interface PressureConfiguration {
  /** each sensor's input on the board, in order: sensor i's values come from inputs[i] */
  inputs: number[];
  /** each sensor's position (one for each input) */
  positions: PressureSensorPosition2D[];
  /** the area the positions are in, in mm (to 0.1 mm) */
  size: { width: number; height: number };
  /** true when it's the firmware's default layout (nothing has been set) */
  isDefault: boolean;
  /** each sensor's gain (1 by default; 0 leaves the sensor out of the loads, total, center and contact area) */
  gains: number[];
  /** each sensor's area in mm^2 (0 = unknown): with every sensor's, the total and center are weighted by them */
  areas: number[];
}

/** what setPressureConfiguration takes: any of these, applied together */
export interface PressureConfigurationUpdate {
  /** each sensor's input (1 to maxNumberOfSensors of them, each once). Changing how many needs their positions too */
  inputs?: number[];
  positions?: PressureSensorPosition2D[];
  /** in mm, to 0.1 mm (more decimals are rounded), up to 6553.5 */
  size?: { width: number; height: number };
  /**
   * each sensor's gain, to even out sensors of different sensitivity (to 0.001, up to 65.535; 0 leaves the sensor out).
   * Changing the number of sensors without them sets them to 1
   */
  gains?: number[];
  /** each sensor's area in mm^2 (to 0.1 mm^2, up to 6553.5; 0 = unknown) */
  areas?: number[];
  /**
   * true: the device uses it without saving it, until it restarts (eg while finding which input each sensor is). By
   * default the device keeps it
   */
  temporary?: boolean;
}

/** (a set's reply comes as "getPressureConfiguration") */
export const PressureEventTypes = [
  "pressureInformation",
  "pressureConfiguration",
  "pressureCalibration",
] as const;
export type PressureEventType = (typeof PressureEventTypes)[number];

export interface PressureEventMessages {
  pressureInformation: { pressureInformation: PressureInformation };
  pressureConfiguration: { pressureConfiguration: PressureConfiguration };
  pressureCalibration: { pressureCalibration: PressureCalibration };
}

export type PressureEventDispatcher = EventDispatcher<
  Device,
  PressureEventType,
  PressureEventMessages
>;
export type SendPressureMessagesCallback =
  SendMessagesCallback<PressureMessageType>;

class PressureConfigurationManager {
  constructor() {
    autoBind(this);
  }

  sendMessages!: SendPressureMessagesCallback;
  eventDispatcher!: PressureEventDispatcher;
  get #dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }
  get waitForEvent() {
    return this.eventDispatcher.waitForEvent;
  }

  // INFORMATION
  #information?: PressureInformation;
  /** what the board can read (undefined if the device has no pressure sensors) */
  get information() {
    return this.#information;
  }
  get isAvailable() {
    return Boolean(this.#information);
  }
  #parseInformation(dataView: DataView<ArrayBuffer>) {
    if (dataView.byteLength == 0) {
      this.#information = undefined;
      return;
    }
    const information: PressureInformation = {
      numberOfInputs: 0,
      maxNumberOfSensors: 0,
      ...this.#information,
    };
    parseTypeLengthValues(dataView, PressureInformationTypes, (type, value) => {
      if (value.byteLength < 1) {
        return;
      }
      information[type] = value.getUint8(0);
    });
    this.#information = information;
    logger.log({ information });
    this.#dispatchEvent("pressureInformation", {
      pressureInformation: information,
    });
  }

  // CONFIGURATION
  #configuration?: PressureConfiguration;
  /** the current layout (undefined if the device has no pressure sensors) */
  get configuration() {
    return this.#configuration;
  }
  #parseConfiguration(dataView: DataView<ArrayBuffer>) {
    if (dataView.byteLength == 0) {
      this.#configuration = undefined;
      return;
    }
    // (a new object each time, so one the app kept doesn't change under it. It can come in parts: merged)
    const configuration: PressureConfiguration = structuredClone(
      this.#configuration ?? {
        inputs: [],
        positions: [],
        size: { width: 0, height: 0 },
        isDefault: true,
        gains: [],
        areas: [],
      },
    );
    const parseUint16s = (value: DataView, scalar: number) => {
      const values: number[] = [];
      for (let offset = 0; offset + 2 <= value.byteLength; offset += 2) {
        values.push(value.getUint16(offset, true) * scalar);
      }
      return values;
    };
    parseTypeLengthValues(
      dataView,
      PressureConfigurationTypes,
      (type, value) => {
        switch (type) {
          case "inputs":
            configuration.inputs = Array.from(
              new Uint8Array(value.buffer, value.byteOffset, value.byteLength),
            );
            break;
          case "positions":
            configuration.positions = [];
            for (let offset = 0; offset + 4 <= value.byteLength; offset += 4) {
              configuration.positions.push({
                x: value.getUint16(offset, true) / 65535,
                y: value.getUint16(offset + 2, true) / 65535,
              });
            }
            break;
          case "size":
            if (value.byteLength == 4) {
              configuration.size = {
                width: value.getUint16(0, true) / 10,
                height: value.getUint16(2, true) / 10,
              };
            }
            break;
          case "isDefault":
            if (value.byteLength == 1) {
              configuration.isDefault = value.getUint8(0) != 0;
            }
            break;
          case "gains":
            configuration.gains = parseUint16s(value, 1 / 1000);
            break;
          case "areas":
            configuration.areas = parseUint16s(value, 1 / 10);
            break;
        }
      },
    );
    this.#configuration = configuration;
    logger.log({ configuration });
    this.#dispatchEvent("pressureConfiguration", {
      pressureConfiguration: configuration,
    });
  }

  #assertIsAvailable() {
    logger.assertWithError(
      this.#information && this.#configuration,
      "the device has no pressure sensors",
    );
  }

  /**
   * Changes the device's pressure layout (it keeps it), and resolves with the new configuration once the device has
   * applied it. The device then sends its new sensor counts, positions and size, so device.pressureSensorPositions,
   * pressure data and models follow. Throws for inputs or positions that don't fit the device
   */
  async setConfiguration(
    update: PressureConfigurationUpdate,
    sendImmediately: boolean = true,
  ) {
    this.#assertIsAvailable();
    const { numberOfInputs, maxNumberOfSensors } = this.#information!;
    const bytes: number[] = [];
    const add = (type: PressureConfigurationType, value: ArrayLike<number>) =>
      bytes.push(
        PressureConfigurationTypes.indexOf(type),
        value.length,
        ...Array.from(value),
      );

    const { inputs, positions, size, gains, areas, temporary } = update;
    const numberOfSensors =
      inputs?.length ?? this.#configuration!.inputs.length;
    if (inputs) {
      logger.assertRangeWithError(
        "number of sensors",
        inputs.length,
        1,
        maxNumberOfSensors,
      );
      inputs.forEach((input, index) => {
        logger.assertWithError(
          Number.isInteger(input) && input >= 0 && input < numberOfInputs,
          `input ${input} (sensor ${index}) must be 0 to ${numberOfInputs - 1}`,
        );
        logger.assertWithError(
          inputs.indexOf(input) == index,
          `input ${input} is used more than once`,
        );
      });
      logger.assertWithError(
        positions || inputs.length == this.#configuration!.inputs.length,
        `${inputs.length} sensors instead of ${this.#configuration!.inputs.length}: give their positions too`,
      );
      add("inputs", inputs);
    }
    if (positions) {
      logger.assertWithError(
        positions.length == numberOfSensors,
        `${positions.length} positions for ${numberOfSensors} sensors`,
      );
      const values: number[] = [];
      positions.forEach(({ x, y }, index) => {
        logger.assertWithError(
          x >= 0 && x <= 1 && y >= 0 && y <= 1,
          `position ${index} (${x}, ${y}) must be from 0 to 1`,
        );
        for (const value of [x, y]) {
          const uint16 = Math.round(value * 65535);
          values.push(uint16 & 0xff, uint16 >> 8);
        }
      });
      add("positions", values);
    }
    if (size) {
      // (sent in 0.1 mm)
      const [width, height] = [size.width, size.height].map((mm) => Math.round(mm * 10));
      [width, height].forEach((value) =>
        logger.assertWithError(
          Number.isFinite(value) && value >= 1 && value <= 65535,
          `size ${size.width} x ${size.height} mm must be from 0.1 to 6553.5 mm`,
        ),
      );
      add("size", [width & 0xff, width >> 8, height & 0xff, height >> 8]);
    }
    // (gains in thousandths, areas in 0.1 mm^2)
    const addUint16s = (type: "gains" | "areas", values: number[], scale: number, what: string) => {
      logger.assertWithError(
        values.length == numberOfSensors,
        `${values.length} ${type} for ${numberOfSensors} sensors`,
      );
      const bytes: number[] = [];
      values.forEach((value, index) => {
        const uint16 = Math.round(value * scale);
        logger.assertWithError(
          Number.isFinite(uint16) && uint16 >= 0 && uint16 <= 65535,
          `${type} ${index} (${value}) must be ${what}`,
        );
        bytes.push(uint16 & 0xff, uint16 >> 8);
      });
      add(type, bytes);
    };
    if (gains) {
      addUint16s("gains", gains, 1000, "from 0 to 65.535");
    }
    if (areas) {
      addUint16s("areas", areas, 10, "from 0 to 6553.5 mm^2");
    }
    if (bytes.length == 0) {
      return this.#configuration!;
    }
    if (temporary) {
      add("temporary", [1]);
    }
    return this.#send(bytes, sendImmediately);
  }

  /** goes back to the firmware's default layout (eg the Sense's insole) */
  async resetConfiguration(sendImmediately: boolean = true) {
    this.#assertIsAvailable();
    return this.#send(
      [PressureConfigurationTypes.indexOf("reset"), 1, 1],
      sendImmediately,
    );
  }

  async #send(bytes: number[], sendImmediately: boolean) {
    const promise = this.waitForEvent("pressureConfiguration");
    this.sendMessages(
      [
        {
          type: "setPressureConfiguration",
          data: Uint8Array.from(bytes).buffer,
        },
      ],
      sendImmediately,
    );
    await promise;
    return this.#configuration!;
  }

  /** (for a server's new clients: the whole state, as one message) */
  serializeInformation() {
    if (!this.#information) {
      return;
    }
    const { numberOfInputs, maxNumberOfSensors } = this.#information;
    return new DataView(
      Uint8Array.from([0, 1, numberOfInputs, 1, 1, maxNumberOfSensors]).buffer,
    );
  }
  serializeConfiguration() {
    if (!this.#configuration) {
      return;
    }
    const { inputs, positions, size, isDefault, gains, areas } = this.#configuration;
    const toBytes = (values: number[], scale: number) =>
      values.flatMap((value) => {
        const uint16 = Math.min(65535, Math.max(0, Math.round(value * scale)));
        return [uint16 & 0xff, uint16 >> 8];
      });
    const positionBytes = positions.flatMap(({ x, y }) => toBytes([x, y], 65535));
    const sizeBytes = toBytes([size.width, size.height], 10);
    const gainBytes = toBytes(gains, 1000);
    const areaBytes = toBytes(areas, 10);
    return new DataView(
      Uint8Array.from([
        0,
        inputs.length,
        ...inputs,
        1,
        positionBytes.length,
        ...positionBytes,
        2,
        4,
        ...sizeBytes,
        3,
        1,
        isDefault ? 1 : 0,
        PressureConfigurationTypes.indexOf("gains"),
        gainBytes.length,
        ...gainBytes,
        PressureConfigurationTypes.indexOf("areas"),
        areaBytes.length,
        ...areaBytes,
      ]).buffer,
    );
  }

  // CALIBRATION
  /** to scale the baselines like "pressureRaw" (the device's scalar for it) */
  getRawScalar?: () => number;
  #calibration?: PressureCalibration;
  /** the device's calibration (undefined without pressure sensors) */
  get calibration() {
    return this.#calibration;
  }
  #rawBaselines: number[] = [];
  #parseCalibration(dataView: DataView<ArrayBuffer>) {
    if (dataView.byteLength == 0) {
      this.#calibration = undefined;
      return;
    }
    const rawScalar = this.getRawScalar?.() ?? 1;
    const calibration: PressureCalibration = structuredClone(
      this.#calibration ?? { isCalibrated: false, baselines: [], statuses: [], isZeroing: false },
    );
    parseTypeLengthValues(dataView, PressureCalibrationTypes, (type, value) => {
      switch (type) {
        case "isCalibrated":
          if (value.byteLength == 1) {
            calibration.isCalibrated = value.getUint8(0) != 0;
          }
          break;
        case "baselines":
          this.#rawBaselines = [];
          for (let offset = 0; offset + 2 <= value.byteLength; offset += 2) {
            this.#rawBaselines.push(value.getUint16(offset, true));
          }
          calibration.baselines = this.#rawBaselines.map((baseline) => baseline * rawScalar);
          break;
        case "statuses":
          calibration.statuses = Array.from(
            new Uint8Array(value.buffer, value.byteOffset, value.byteLength),
            (status) => PressureSensorStatuses[status] ?? "ok",
          );
          break;
        case "isZeroing":
          if (value.byteLength == 1) {
            calibration.isZeroing = value.getUint8(0) != 0;
          }
          break;
      }
    });
    this.#calibration = calibration;
    logger.log({ calibration });
    // (a zero is done once the device has said it's zeroing, then that it isn't: other calibration messages can come
    // in between, eg when it becomes calibrated)
    if (this.#zero) {
      if (calibration.isZeroing) {
        this.#zero.started = true;
      } else if (this.#zero.started) {
        const { resolve } = this.#zero;
        this.#zero = undefined;
        resolve();
      }
    }
    this.#dispatchEvent("pressureCalibration", { pressureCalibration: calibration });
  }

  /** asks the device for its calibration (eg for the latest baselines: they're only sent when asked) */
  async getCalibration(sendImmediately: boolean = true) {
    this.#assertIsAvailable();
    const promise = this.waitForEvent("pressureCalibration");
    this.sendMessages([{ type: "getPressureCalibration" }], sendImmediately);
    await promise;
    return this.#calibration!;
  }
  /**
   * Takes the sensors' current readings (averaged over half a second) as their baselines: do it with nothing on the
   * sensors (eg the foot lifted, the glove off). Resolves once the device is done (or the zero was cut short by a
   * reset); rejects on a disconnection
   */
  async zero(sendImmediately: boolean = true) {
    this.#assertIsAvailable();
    // (the device replies right away saying it's zeroing, then says it's done)
    const promise = new Promise<void>((resolve, reject) => {
      this.#zero?.reject(Error("zeroPressure called again"));
      this.#zero = { resolve, reject, started: false };
    });
    this.#sendCalibration("zero", sendImmediately);
    await promise;
    return this.#calibration!;
  }
  #zero?: { resolve: () => void; reject: (error: Error) => void; started: boolean };
  /** forgets the baselines (back to 0) and statuses: the device learns them again */
  async resetCalibration(sendImmediately: boolean = true) {
    this.#assertIsAvailable();
    const promise = this.waitForEvent("pressureCalibration");
    this.#sendCalibration("reset", sendImmediately);
    await promise;
    return this.#calibration!;
  }
  #sendCalibration(type: "zero" | "reset", sendImmediately: boolean) {
    this.sendMessages(
      [
        {
          type: "setPressureCalibration",
          data: Uint8Array.from([PressureCalibrationTypes.indexOf(type), 1, 1]).buffer,
        },
      ],
      sendImmediately,
    );
  }
  serializeCalibration() {
    if (!this.#calibration) {
      return;
    }
    const { isCalibrated, statuses, isZeroing } = this.#calibration;
    const baselineBytes = this.#rawBaselines.flatMap((baseline) => [baseline & 0xff, baseline >> 8]);
    return new DataView(
      Uint8Array.from([
        0,
        1,
        isCalibrated ? 1 : 0,
        1,
        baselineBytes.length,
        ...baselineBytes,
        2,
        statuses.length,
        ...statuses.map((status) => PressureSensorStatuses.indexOf(status)),
        PressureCalibrationTypes.indexOf("isZeroing"),
        1,
        isZeroing ? 1 : 0,
      ]).buffer,
    );
  }

  // MESSAGE
  parseMessage(messageType: PressureMessageType, dataView: DataView<ArrayBuffer>) {
    logger.log({ messageType });
    switch (messageType) {
      case "getPressureInformation":
        this.#parseInformation(dataView);
        break;
      case "getPressureConfiguration":
      case "setPressureConfiguration":
        this.#parseConfiguration(dataView);
        break;
      case "getPressureCalibration":
        this.#parseCalibration(dataView);
        break;
      case "setPressureCalibration":
        this.#parseCalibration(dataView);
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }

  clear() {
    this.#information = undefined;
    this.#configuration = undefined;
    this.#calibration = undefined;
    this.#rawBaselines = [];
    this.#zero?.reject(Error("disconnected while zeroing"));
    this.#zero = undefined;
  }
}

export default PressureConfigurationManager;
