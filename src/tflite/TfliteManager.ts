import { createLogger } from "../utils/Logger.ts";
import EventDispatcher from "../utils/EventDispatcher.ts";
import { parseTimestamp } from "../utils/MathUtils.ts";
import Device from "../Device.ts";
import { SendMessagesCallback } from "../DeviceMessages.ts";
import autoBind from "auto-bind";
import {
  BaseExtendedFileConfiguration,
  BaseFileConfiguration,
  OnParseFileCallback,
  SendFileCallback,
} from "../FileTransferManager.ts";
import { FileLike, getFileBuffer } from "../utils/ArrayBufferUtils.ts";
import {
  createTfliteModel,
  parseTfliteModelMetadata,
  parseTypeLengthValues,
  readTfliteMetadata,
  serializeTfliteModelMetadata,
  serializeTypeLengthValues,
  TfliteInformation,
  TfliteModelError,
  TfliteModelMetadata,
  TfliteModelValidationOptions,
  TflitePreprocessings,
  TfliteResizeModes,
  TfliteSensorType,
  TfliteSensorTypes,
  TfliteStatus,
  TfliteStatuses,
  TfliteTask,
  TfliteTasks,
  validateTfliteModel,
} from "./TfliteMetadata.ts";
import { readSensorType, serializeSensorType } from "../sensor/SensorDataManager.ts";

const logger = createLogger("TfliteManager", { log: false });

export { TfliteSensorTypes, TfliteTasks };
export type { TfliteSensorType, TfliteTask };

export const TfliteMessageTypes = [
  "getTfliteInformation",
  "tfliteStatus",
  "getTfliteModel",
  "getTfliteConfiguration",
  "setTfliteConfiguration",
  "tfliteInference",
] as const;
export type TfliteMessageType = (typeof TfliteMessageTypes)[number];

export const TfliteEventTypes = [
  "tfliteInformation",
  "tfliteStatus",
  "tfliteModel",
  "tfliteConfiguration",
  "tfliteInference",
] as const;
export type TfliteEventType = (typeof TfliteEventTypes)[number];

/** the device's getTfliteInformation entries, in order */
export const TfliteInformationTypes = [
  "maxModelLength",
  "arenaSize",
  "sensorTypes",
  "preprocessings",
  "fftLengths",
  "maxClasses",
  "operators",
  "resizeModes",
  "maxMetadataLength",
] as const;
export type TfliteInformationType = (typeof TfliteInformationTypes)[number];

/** settings that can change while a model is loaded */
export const TfliteConfigurationTypes = [
  /** inferencing (only turns on when the model is ready) */
  "enabled",
  /** classification: inferences whose top class is under this aren't reported */
  "threshold",
  /** ms from the start of one inference to the next; 0 is automatic (a quarter of the window, or as often as possible for the camera) */
  "inferenceInterval",
  /** ms after a reported inference before the next one */
  "captureDelay",
] as const;
export type TfliteConfigurationType = (typeof TfliteConfigurationTypes)[number];
export interface TfliteConfiguration {
  enabled: boolean;
  threshold: number;
  inferenceInterval: number;
  captureDelay: number;
}

export interface TfliteEventMessages {
  tfliteInformation: { tfliteInformation: TfliteInformation };
  tfliteStatus: { tfliteStatus: TfliteStatus };
  tfliteModel: { tfliteModel?: TfliteModelMetadata };
  tfliteConfiguration: { tfliteConfiguration: TfliteConfiguration };
  tfliteInference: { tfliteInference: TfliteInference };
}

export interface TfliteInference {
  timestamp: number;
  values: number[];
  maxValue?: number;
  maxIndex?: number;
  maxClass?: string;
  classValues?: { [key: string]: number };
}

export type TfliteEventDispatcher = EventDispatcher<
  Device,
  TfliteEventType,
  TfliteEventMessages
>;
export type SendTfliteMessagesCallback =
  SendMessagesCallback<TfliteMessageType>;

export interface BaseTfliteFileConfiguration {
  fileType: "tflite";
  /** the model's "bw_tflite" metadata */
  metadata?: TfliteModelMetadata;
}
export type TfliteFileConfiguration = BaseFileConfiguration &
  BaseTfliteFileConfiguration;
export type ExtendedTfliteFileConfiguration = BaseExtendedFileConfiguration &
  BaseTfliteFileConfiguration;

export interface TfliteUploadOptions extends Omit<
  TfliteModelValidationOptions,
  "information"
> {
  /**
   * metadata to embed in the model before uploading (replacing any it has); without it the model must already have
   * its "bw_tflite" metadata (see createTfliteModel)
   */
  metadata?: TfliteModelMetadata;
}

const defaultConfiguration: TfliteConfiguration = {
  enabled: false,
  threshold: 0,
  inferenceInterval: 0,
  captureDelay: 0,
};

class TfliteManager {
  constructor() {
    autoBind(this);
  }

  sendMessages!: SendTfliteMessagesCallback;
  sendFile!: SendFileCallback;
  onParseFile!: OnParseFileCallback;

  eventDispatcher!: TfliteEventDispatcher;
  get addEventListenter() {
    return this.eventDispatcher.addEventListener;
  }
  get #dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }
  get removeEventListener() {
    return this.eventDispatcher.removeEventListener;
  }
  get waitForEvent() {
    return this.eventDispatcher.waitForEvent;
  }

  // INFORMATION

  #information?: TfliteInformation;
  /** what the device can run (undefined until the device sends it, e.g. devices without models) */
  get information() {
    return this.#information;
  }
  /** whether the device can run models */
  get isAvailable() {
    return (this.#information?.maxModelLength ?? 0) > 0;
  }
  #parseInformation(dataView: DataView<ArrayBuffer>) {
    const information: TfliteInformation = {
      maxModelLength: 0,
      arenaSize: 0,
      sensorTypes: [],
      preprocessings: [],
      fftLengths: [],
      maxClasses: 0,
      operators: [],
      resizeModes: [],
      maxMetadataLength: 0,
    };
    const bytes = new Uint8Array(
      dataView.buffer,
      dataView.byteOffset,
      dataView.byteLength,
    );
    for (const [typeEnum, value] of parseTypeLengthValues(bytes)) {
      const type = TfliteInformationTypes[typeEnum];
      const view = new DataView(value.buffer, value.byteOffset, value.byteLength);
      switch (type) {
        case "maxModelLength":
          information.maxModelLength = view.getUint32(0, true);
          break;
        case "arenaSize":
          information.arenaSize = view.getUint32(0, true);
          break;
        case "sensorTypes":
          information.sensorTypes = [];
          for (let offset = 0; offset < view.byteLength; ) {
            const { sensorType, byteOffset } = readSensorType(view, offset);
            offset = byteOffset;
            if (TfliteSensorTypes.includes(sensorType as TfliteSensorType)) {
              information.sensorTypes.push(sensorType as TfliteSensorType);
            }
          }
          break;
        case "preprocessings":
          for (let offset = 0; offset + 3 <= value.length; offset += 3) {
            const preprocessing = TflitePreprocessings[value[offset]];
            if (preprocessing) {
              information.preprocessings.push({
                preprocessing,
                minVersion: value[offset + 1],
                maxVersion: value[offset + 2],
              });
            }
          }
          break;
        case "fftLengths":
          for (let offset = 0; offset + 2 <= value.length; offset += 2) {
            information.fftLengths.push(view.getUint16(offset, true));
          }
          break;
        case "maxClasses":
          information.maxClasses = value[0];
          break;
        case "operators":
          information.operators = Array.from(value);
          break;
        case "resizeModes":
          information.resizeModes = Array.from(value)
            .map((resizeMode) => TfliteResizeModes[resizeMode])
            .filter(Boolean);
          break;
        case "maxMetadataLength":
          information.maxMetadataLength = view.getUint16(0, true);
          break;
        default:
          logger.log(`skipping unknown information type ${typeEnum}`);
          break;
      }
    }
    logger.log("information", information);
    this.#information = information;
    this.#dispatchEvent("tfliteInformation", {
      tfliteInformation: information,
    });
  }
  /** @private the information as the device sends it (for a server's clients) */
  serializeInformation() {
    const information = this.#information;
    if (!information) {
      return;
    }
    const uint16s = (values: number[]) => {
      const view = new DataView(new ArrayBuffer(2 * values.length));
      values.forEach((value, index) => view.setUint16(2 * index, value, true));
      return new Uint8Array(view.buffer);
    };
    const uint32 = (value: number) => {
      const view = new DataView(new ArrayBuffer(4));
      view.setUint32(0, value, true);
      return new Uint8Array(view.buffer);
    };
    const entries: [TfliteInformationType, Uint8Array][] = [
      ["maxModelLength", uint32(information.maxModelLength)],
      ["arenaSize", uint32(information.arenaSize)],
      [
        "sensorTypes",
        Uint8Array.from(information.sensorTypes.flatMap((sensorType) => serializeSensorType(sensorType))),
      ],
      [
        "preprocessings",
        Uint8Array.from(
          information.preprocessings.flatMap(({ preprocessing, minVersion, maxVersion }) => [
            TflitePreprocessings.indexOf(preprocessing),
            minVersion,
            maxVersion,
          ]),
        ),
      ],
      ["fftLengths", uint16s(information.fftLengths)],
      ["maxClasses", Uint8Array.of(information.maxClasses)],
      ["operators", Uint8Array.from(information.operators)],
      [
        "resizeModes",
        Uint8Array.from(information.resizeModes.map((resizeMode) => TfliteResizeModes.indexOf(resizeMode))),
      ],
      ["maxMetadataLength", uint16s([information.maxMetadataLength])],
    ];
    // devices that can't run models send no entries
    return new DataView(
      serializeTypeLengthValues(
        information.maxModelLength == 0
          ? []
          : entries.map(([type, value]) => [TfliteInformationTypes.indexOf(type), value]),
      ).buffer as ArrayBuffer,
    );
  }

  // STATUS

  #status: TfliteStatus = "noModel";
  /** "ready", or why the device's model can't be used */
  get status() {
    return this.#status;
  }
  get isReady() {
    return this.#status == "ready";
  }
  #parseStatus(dataView: DataView<ArrayBuffer>) {
    const status = TfliteStatuses[dataView.getUint8(0)] ?? "invalidModel";
    logger.log({ status });
    this.#status = status;
    // the device sends the model's metadata after each status
    this.#model = undefined;
    this.#modelBytes = new Uint8Array(0);
    this.#dispatchEvent("tfliteStatus", { tfliteStatus: status });
  }
  /** @private */
  serializeStatus() {
    return new DataView(Uint8Array.of(TfliteStatuses.indexOf(this.#status)).buffer);
  }

  // MODEL

  #model?: TfliteModelMetadata;
  #modelBytes = new Uint8Array(0);
  /** the device's model's metadata, when it's ready */
  get model() {
    return this.#model;
  }
  get classes() {
    return this.#model?.classes;
  }
  get task() {
    return this.#model?.task ?? (this.#model ? "classification" : undefined);
  }
  get sensorTypes() {
    return this.#model?.sensorTypes ?? [];
  }
  #parseModel(dataView: DataView<ArrayBuffer>) {
    // a long model can arrive in more than one message (split between entries)
    const bytes = new Uint8Array(
      dataView.buffer,
      dataView.byteOffset,
      dataView.byteLength,
    );
    const modelBytes = new Uint8Array(this.#modelBytes.length + bytes.length);
    modelBytes.set(this.#modelBytes);
    modelBytes.set(bytes, this.#modelBytes.length);
    this.#modelBytes = modelBytes;
    this.#model =
      modelBytes.length > 0
        ? parseTfliteModelMetadata(modelBytes, false)
        : undefined;
    logger.log("model", this.#model);
    this.#dispatchEvent("tfliteModel", { tfliteModel: this.#model });
  }
  /** @private */
  serializeModel() {
    return new DataView(this.#modelBytes.slice().buffer);
  }

  // CONFIGURATION

  #configuration: TfliteConfiguration = { ...defaultConfiguration };
  get configuration(): Readonly<TfliteConfiguration> {
    return this.#configuration;
  }
  get inferencingEnabled() {
    return this.#configuration.enabled;
  }
  get threshold() {
    return this.#configuration.threshold;
  }
  get inferenceInterval() {
    return this.#configuration.inferenceInterval;
  }
  get captureDelay() {
    return this.#configuration.captureDelay;
  }
  #parseConfiguration(dataView: DataView<ArrayBuffer>) {
    const bytes = new Uint8Array(
      dataView.buffer,
      dataView.byteOffset,
      dataView.byteLength,
    );
    const configuration = { ...this.#configuration };
    for (const [typeEnum, value] of parseTypeLengthValues(bytes)) {
      const type = TfliteConfigurationTypes[typeEnum];
      const view = new DataView(value.buffer, value.byteOffset, value.byteLength);
      switch (type) {
        case "enabled":
          configuration.enabled = value[0] != 0;
          break;
        case "threshold":
          configuration.threshold = Number(view.getFloat32(0, true).toPrecision(7));
          break;
        case "inferenceInterval":
          configuration.inferenceInterval = view.getUint16(0, true);
          break;
        case "captureDelay":
          configuration.captureDelay = view.getUint16(0, true);
          break;
        default:
          logger.log(`skipping unknown configuration type ${typeEnum}`);
          break;
      }
    }
    this.#configuration = configuration;
    logger.log("configuration", configuration);
    this.#dispatchEvent("tfliteConfiguration", {
      tfliteConfiguration: configuration,
    });
  }
  #serializeConfiguration(configuration: Partial<TfliteConfiguration>) {
    const entries: [number, Uint8Array][] = [];
    for (const type of TfliteConfigurationTypes) {
      const value = configuration[type];
      if (value == undefined) {
        continue;
      }
      const index = TfliteConfigurationTypes.indexOf(type);
      switch (type) {
        case "enabled":
          logger.assertTypeWithError(value, "boolean");
          entries.push([index, Uint8Array.of(value ? 1 : 0)]);
          break;
        case "threshold":
          {
            logger.assertWithError(
              typeof value == "number" && value >= 0,
              `threshold must be 0 or more (got ${value})`,
            );
            const view = new DataView(new ArrayBuffer(4));
            view.setFloat32(0, value as number, true);
            entries.push([index, new Uint8Array(view.buffer)]);
          }
          break;
        default:
          {
            logger.assertRangeWithError(type, value as number, 0, 65535);
            const view = new DataView(new ArrayBuffer(2));
            view.setUint16(0, Math.round(value as number), true);
            entries.push([index, new Uint8Array(view.buffer)]);
          }
          break;
      }
    }
    return serializeTypeLengthValues(entries);
  }
  /** @private */
  serializeConfiguration() {
    return new DataView(this.#serializeConfiguration(this.#configuration).buffer);
  }
  /**
   * Changes any of the settings; resolves with the device's configuration once it replies. Inferencing only turns on
   * when the model is ready (the reply says whether it did).
   */
  async setConfiguration(
    newConfiguration: Partial<TfliteConfiguration>,
    sendImmediately = true,
  ) {
    const changes = Object.fromEntries(
      Object.entries(newConfiguration).filter(
        ([key, value]) =>
          value != undefined &&
          TfliteConfigurationTypes.includes(key as TfliteConfigurationType) &&
          this.#configuration[key as TfliteConfigurationType] !== value,
      ),
    ) as Partial<TfliteConfiguration>;
    if (Object.keys(changes).length == 0) {
      return this.configuration;
    }
    if (changes.enabled) {
      logger.assertWithError(
        this.isReady,
        `can't enable inferencing - the model status is "${this.status}"`,
      );
    }
    const data = this.#serializeConfiguration(changes);
    const promise = this.waitForEvent("tfliteConfiguration");
    this.sendMessages(
      [{ type: "setTfliteConfiguration", data: data.buffer as ArrayBuffer }],
      sendImmediately,
    );
    await promise;
    return this.configuration;
  }
  async setInferencingEnabled(enabled: boolean, sendImmediately = true) {
    if (!enabled && !this.inferencingEnabled) {
      return;
    }
    await this.setConfiguration({ enabled }, sendImmediately);
  }
  async enableInferencing() {
    return this.setInferencingEnabled(true);
  }
  async disableInferencing() {
    return this.setInferencingEnabled(false);
  }
  async toggleInferencingEnabled() {
    return this.setInferencingEnabled(!this.inferencingEnabled);
  }
  async setThreshold(threshold: number, sendImmediately = true) {
    await this.setConfiguration({ threshold }, sendImmediately);
  }
  async setInferenceInterval(inferenceInterval: number, sendImmediately = true) {
    await this.setConfiguration({ inferenceInterval }, sendImmediately);
  }
  async setCaptureDelay(captureDelay: number, sendImmediately = true) {
    await this.setConfiguration({ captureDelay }, sendImmediately);
  }

  // INFERENCE

  #parseInference(dataView: DataView<ArrayBuffer>) {
    const timestamp = parseTimestamp(dataView, 0);
    const values: number[] = [];
    for (let byteOffset = 2; byteOffset + 4 <= dataView.byteLength; byteOffset += 4) {
      values.push(dataView.getFloat32(byteOffset, true));
    }
    const inference: TfliteInference = { timestamp, values };
    if (this.task == "classification") {
      let maxValue = -Infinity;
      let maxIndex = 0;
      values.forEach((value, index) => {
        if (value > maxValue) {
          maxValue = value;
          maxIndex = index;
        }
      });
      inference.maxIndex = maxIndex;
      inference.maxValue = maxValue;
      const { classes } = this;
      if (classes) {
        inference.maxClass = classes[maxIndex];
        inference.classValues = {};
        values.forEach((value, index) => {
          inference.classValues![classes[index]] = value;
        });
      }
    }
    this.#dispatchEvent("tfliteInference", { tfliteInference: inference });
  }

  parseMessage(
    messageType: TfliteMessageType,
    dataView: DataView<ArrayBuffer>,
  ) {
    logger.log({ messageType });
    switch (messageType) {
      case "getTfliteInformation":
        this.#parseInformation(dataView);
        break;
      case "tfliteStatus":
        this.#parseStatus(dataView);
        break;
      case "getTfliteModel":
        this.#parseModel(dataView);
        break;
      case "getTfliteConfiguration":
      case "setTfliteConfiguration":
        this.#parseConfiguration(dataView);
        break;
      case "tfliteInference":
        this.#parseInference(dataView);
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }

  // UPLOAD

  /** checks a model (with its metadata) against what the device supports, like the device does when it loads */
  validateModel(
    model: ArrayBuffer | ArrayBufferView,
    metadata?: TfliteModelMetadata,
    options: Omit<TfliteModelValidationOptions, "information"> = {},
  ) {
    return validateTfliteModel(model, metadata ?? readTfliteMetadata(model), {
      ...options,
      information: this.#information,
    });
  }

  /**
   * Uploads a model and resolves with its status once the device has loaded it ("ready"). Throws a TfliteModelError
   * (before uploading) if the model or its metadata isn't something the device can run, and also when the device
   * reports another status after loading it.
   */
  async uploadModel(file: FileLike, options: TfliteUploadOptions = {}) {
    logger.assertWithError(this.isAvailable, "the device can't run models");
    let buffer: ArrayBuffer = await getFileBuffer(file);
    const { metadata, ...validationOptions } = options;
    if (metadata) {
      buffer = createTfliteModel(buffer, metadata, {
        ...validationOptions,
        information: this.#information,
      });
    } else {
      const { status, issues } = this.validateModel(buffer, undefined, validationOptions);
      issues
        .filter((issue) => issue.level == "warning")
        .forEach((issue) => console.warn(`[TfliteManager] ${issue.message}`));
      if (status != "ready") {
        throw new TfliteModelError(status, issues);
      }
    }
    // once it has loaded the model, the device sends its status, the model's metadata, then its configuration
    const statusPromise = new Promise<TfliteStatus>((resolve) => {
      const onStatus = async (event: { message: { tfliteStatus: TfliteStatus } }) => {
        if (event.message.tfliteStatus == "noModel") {
          return; // (while the previous model is unloaded)
        }
        this.removeEventListener("tfliteStatus", onStatus);
        await Promise.all([
          this.waitForEvent("tfliteModel"),
          this.waitForEvent("tfliteConfiguration"),
        ]);
        resolve(event.message.tfliteStatus);
      };
      this.addEventListenter("tfliteStatus", onStatus);
    });
    this.#uploadedMetadata = readTfliteMetadata(buffer);
    await this.sendFile("tflite", buffer, false);
    const status = await statusPromise;
    if (status != "ready") {
      throw new TfliteModelError(status, [
        { status, level: "error", message: `the device couldn't load the model (${status})` },
      ]);
    }
    await this.onParseFile({ fileType: "tflite", metadata: this.#uploadedMetadata });
    return status;
  }
  #uploadedMetadata?: TfliteModelMetadata;
  /** @private when a file is relayed through a server */
  onFileConfiguration(fileConfiguration: ExtendedTfliteFileConfiguration) {
    try {
      fileConfiguration.metadata ??= readTfliteMetadata(fileConfiguration.buffer);
    } catch (error) {
      logger.log("couldn't read the model's metadata", error);
    }
  }

  clear() {
    this.#information = undefined;
    this.#status = "noModel";
    this.#model = undefined;
    this.#modelBytes = new Uint8Array(0);
    this.#configuration = { ...defaultConfiguration };
    this.#uploadedMetadata = undefined;
  }
}

export default TfliteManager;
