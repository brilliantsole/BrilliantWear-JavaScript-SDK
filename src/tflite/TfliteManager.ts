import { createConsole } from "../utils/Console.ts";
import EventDispatcher from "../utils/EventDispatcher.ts";
import { textDecoder, textEncoder } from "../utils/Text.ts";
import SensorDataManager, { SensorTypes } from "../sensor/SensorDataManager.ts";
import { arrayWithoutDuplicates } from "../utils/ArrayUtils.ts";
import { SensorRateStep } from "../sensor/SensorConfigurationManager.ts";
import { parseTimestamp } from "../utils/MathUtils.ts";
import { SensorType } from "../sensor/SensorDataManager.ts";
import Device, { SendMessagesCallback } from "../Device.ts";
import autoBind from "auto-bind";
import {
  BaseExtendedFileConfiguration,
  BaseFileConfiguration,
  OnParseFileCallback,
  SendFileCallback,
} from "../FileTransferManager.ts";
import {
  concatenateArrayBuffers,
  getFileBuffer,
  valueToUInt8ArrayBuffer,
} from "../utils/ArrayBufferUtils.ts";
import { enumToArrayBuffer } from "../utils/ParseUtils.ts";
import {
  parseTfliteModelConfig,
  setTfliteModelConfig,
  TfliteModelConfig,
} from "./TfliteMetadata.ts";

const _console = createConsole("TfliteManager", { log: false });

export const TfliteMessageTypes = [
  "getTfliteName",
  "setTfliteName",
  "getTfliteTask",
  "setTfliteTask",
  "getTfliteSampleRate",
  "setTfliteSampleRate",
  "getTfliteSensorTypes",
  "setTfliteSensorTypes",
  "tfliteIsReady",
  "getTfliteCaptureDelay",
  "setTfliteCaptureDelay",
  "getTfliteThreshold",
  "setTfliteThreshold",
  "getTfliteInferencingEnabled",
  "setTfliteInferencingEnabled",
  "tfliteInference",
] as const;
export type TfliteMessageType = (typeof TfliteMessageTypes)[number];

export const TfliteEventTypes = TfliteMessageTypes;
export type TfliteEventType = (typeof TfliteEventTypes)[number];

export const RequiredTfliteMessageTypes: TfliteMessageType[] = [
  "getTfliteName",
  "getTfliteTask",
  "getTfliteSampleRate",
  "getTfliteSensorTypes",
  "tfliteIsReady",
  "getTfliteCaptureDelay",
  "getTfliteThreshold",
  "getTfliteInferencingEnabled",
];

export const TfliteTasks = ["classification", "regression"] as const;
export type TfliteTask = (typeof TfliteTasks)[number];

export interface TfliteEventMessages {
  getTfliteName: { tfliteName: string };
  getTfliteTask: { tfliteTask: TfliteTask };
  getTfliteSampleRate: { tfliteSampleRate: number };
  getTfliteSensorTypes: { tfliteSensorTypes: SensorType[] };
  tfliteIsReady: { tfliteIsReady: boolean };
  getTfliteCaptureDelay: { tfliteCaptureDelay: number };
  getTfliteThreshold: { tfliteThreshold: number };
  getTfliteInferencingEnabled: { tfliteInferencingEnabled: boolean };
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

export const TfliteSensorTypes = [
  "pressure",
  "acceleration",
  "linearAcceleration",
  "gyroscope",
  "magnetometer",
  "microphone",
  "camera",
  "gravity",
  "tiltCompensatedGameRotatedGyroscope",
  "tiltCompensatedGameRotatedLinearAcceleration",
] as const satisfies readonly SensorType[];
export type TfliteSensorType = (typeof TfliteSensorTypes)[number];

export interface BaseTfliteFileConfiguration {
  fileType: "tflite";
  name: string;
  sensorTypes: TfliteSensorType[];
  task: TfliteTask;
  sampleRate: number;
  captureDelay?: number;
  threshold?: number;
  classes?: string[];
  /**
   * Settings embedded in the model as its "bw_config" metadata before uploading (sensor types, preprocessing,
   * threshold, microphone feature settings). The firmware applies them when the model loads, and they take priority
   * over keys in the model name and over sensorTypes/threshold sent separately.
   */
  modelConfig?: TfliteModelConfig | string;
}

export type TfliteFileConfiguration = BaseFileConfiguration &
  BaseTfliteFileConfiguration;

export type ExtendedTfliteFileConfiguration = BaseExtendedFileConfiguration &
  BaseTfliteFileConfiguration;

export function serializeTfliteFileHeader(
  fileConfiguration: TfliteFileConfiguration,
) {
  _console.log("serializeTfliteFileHeader", fileConfiguration);
  const { classes } = fileConfiguration;
  if (!classes || classes.length == 0) {
    return;
  }

  const encodedClasses = classes.map((_class) => textEncoder.encode(_class));
  _console.log("encodedClasses", encodedClasses);

  // [headerLength, numberOfClasses, classNameOffsets, ...classNames]

  let headerLength = 0;
  headerLength += 2; // headerLength
  headerLength += 1; // numberOfClasses
  headerLength += 2 * classes.length; // nameOffsets
  headerLength += encodedClasses.reduce(
    (encodedClassLength, encodedClass) =>
      encodedClassLength + encodedClass.byteLength,
    0,
  ); // classesLength
  _console.log({ headerLength });
  const headerDataView = new DataView(new ArrayBuffer(headerLength));
  _console.log("created headerDataView", headerDataView);

  let offset = 0;
  headerDataView.setUint16(offset, headerLength, true);
  offset += 2;

  headerDataView.setUint8(offset++, classes.length);

  let classOffset = offset + 2 * classes.length;
  for (const encodedClass of encodedClasses) {
    _console.log("encodedClass", encodedClass);
    headerDataView.setUint16(offset, classOffset, true);
    offset += 2;
    _console.log("before", { classOffset });
    for (const value of encodedClass) {
      headerDataView.setUint8(classOffset++, value);
    }
    _console.log("after", { classOffset });
  }

  _console.log("serialized headerDataView", headerDataView);

  return headerDataView;
}
export function parseTfliteFileHeader(
  fileConfiguration: ExtendedTfliteFileConfiguration,
) {
  fileConfiguration;
  _console.log("parseTfliteFileHeader", fileConfiguration);
  const dataView = new DataView(fileConfiguration.buffer);
  let offset = 0;

  const headerLength = dataView.getUint16(offset, true);
  offset += 2;

  if (headerLength == 2) {
    console.log("tfliteFile doesn't contain any metadata");
    return;
  }

  const numberOfClasses = dataView.getUint8(offset++);
  _console.log({ numberOfClasses });

  const classes: string[] = [];

  for (
    let classNameIndex = 0;
    classNameIndex < numberOfClasses;
    classNameIndex++
  ) {
    const isLast = classNameIndex == numberOfClasses - 1;

    _console.log("parsing", { classNameIndex, isLast });

    const classNameOffset = dataView.getUint16(offset, true);
    _console.log({ classNameOffset });
    offset += 2;

    const nextClassOffset = isLast
      ? headerLength
      : dataView.getUint16(offset, true);
    const classNameLength = nextClassOffset - classNameOffset;
    _console.log({ nextClassOffset, classNameLength });

    const _class = textDecoder.decode(
      dataView.buffer.slice(classNameOffset, classNameOffset + classNameLength),
    );
    _console.log({ _class });

    classes.push(_class);
  }
  _console.log("classes", classes);

  offset = headerLength;

  Object.assign(fileConfiguration, { classes });
}

class TfliteManager {
  constructor() {
    autoBind(this);
  }

  sendMessages!: SendTfliteMessagesCallback;
  sendFile!: SendFileCallback;
  onParseFile!: OnParseFileCallback;

  #assertValidTask(task: TfliteTask) {
    _console.assertEnumWithError(TfliteTasks, task);
  }
  #assertValidTaskEnum(taskEnum: number) {
    _console.assertWithError(
      taskEnum in TfliteTasks,
      `invalid taskEnum ${taskEnum}`,
    );
  }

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

  // PROPERTIES

  #classes?: string[];
  get classes() {
    return this.#classes;
  }
  setClasses(newClasses?: string[]) {
    this.#classes = newClasses?.slice();
    _console.log("classes", this.classes);
  }

  #name!: string;
  get name() {
    return this.#name;
  }
  #parseName(dataView: DataView<ArrayBuffer>) {
    _console.log("parseName", dataView);
    const name = textDecoder.decode(dataView.buffer);
    this.#updateName(name);
  }
  #updateName(name: string) {
    _console.log({ name });
    this.#name = name;
    this.#dispatchEvent("getTfliteName", { tfliteName: name });
  }
  async setName(newName: string, sendImmediately?: boolean) {
    _console.assertTypeWithError(newName, "string");
    if (this.name == newName) {
      _console.log(`redundant name assignment ${newName}`);
      return;
    }

    const promise = this.waitForEvent("getTfliteName");

    const setNameData = textEncoder.encode(newName);
    this.sendMessages(
      [{ type: "setTfliteName", data: setNameData.buffer }],
      sendImmediately,
    );

    await promise;
  }

  #task!: TfliteTask;
  get task() {
    return this.#task;
  }
  #parseTask(dataView: DataView<ArrayBuffer>) {
    _console.log("parseTask", dataView);
    const taskEnum = dataView.getUint8(0);
    this.#assertValidTaskEnum(taskEnum);
    const task = TfliteTasks[taskEnum];
    this.#updateTask(task);
  }
  #updateTask(task: TfliteTask) {
    _console.log({ task });
    this.#task = task;
    this.#dispatchEvent("getTfliteTask", { tfliteTask: task });
  }
  async setTask(newTask: TfliteTask, sendImmediately?: boolean) {
    this.#assertValidTask(newTask);
    if (this.task == newTask) {
      _console.log(`redundant task assignment ${newTask}`);
      return;
    }

    const promise = this.waitForEvent("getTfliteTask");

    this.sendMessages(
      [
        {
          type: "setTfliteTask",
          data: enumToArrayBuffer(TfliteTasks, newTask),
        },
      ],
      sendImmediately,
    );

    await promise;
  }

  #sampleRate!: number;
  get sampleRate() {
    return this.#sampleRate;
  }
  #parseSampleRate(dataView: DataView<ArrayBuffer>) {
    _console.log("parseSampleRate", dataView);
    const sampleRate = dataView.getUint16(0, true);
    this.#updateSampleRate(sampleRate);
  }
  #updateSampleRate(sampleRate: number) {
    _console.log({ sampleRate });
    this.#sampleRate = sampleRate;
    this.#dispatchEvent("getTfliteSampleRate", {
      tfliteSampleRate: sampleRate,
    });
  }
  async setSampleRate(newSampleRate: number, sendImmediately?: boolean) {
    _console.assertTypeWithError(newSampleRate, "number");
    newSampleRate -= newSampleRate % SensorRateStep;
    _console.assertWithError(
      newSampleRate >= SensorRateStep,
      `sampleRate must be multiple of ${SensorRateStep} greater than 0 (got ${newSampleRate})`,
    );
    if (this.#sampleRate == newSampleRate) {
      _console.log(`redundant sampleRate assignment ${newSampleRate}`);
      return;
    }

    const promise = this.waitForEvent("getTfliteSampleRate");

    const dataView = new DataView(new ArrayBuffer(2));
    dataView.setUint16(0, newSampleRate, true);
    this.sendMessages(
      [{ type: "setTfliteSampleRate", data: dataView.buffer }],
      sendImmediately,
    );

    await promise;
  }

  static AssertValidSensorType(sensorType: SensorType) {
    SensorDataManager.AssertValidSensorType(sensorType);
    const tfliteSensorType = sensorType as TfliteSensorType;
    _console.assertWithError(
      TfliteSensorTypes.includes(tfliteSensorType),
      `invalid tflite sensorType "${sensorType}"`,
    );
  }

  #sensorTypes: TfliteSensorType[] = [];
  get sensorTypes() {
    return this.#sensorTypes.slice();
  }
  #parseSensorTypes(dataView: DataView<ArrayBuffer>) {
    _console.log("parseSensorTypes", dataView);
    const sensorTypes: TfliteSensorType[] = [];
    for (let index = 0; index < dataView.byteLength; index++) {
      const sensorTypeEnum = dataView.getUint8(index);
      const sensorType = SensorTypes[sensorTypeEnum] as TfliteSensorType;
      if (sensorType) {
        if (TfliteSensorTypes.includes(sensorType)) {
          sensorTypes.push(sensorType);
        } else {
          _console.error(`invalid tfliteSensorType ${sensorType}`);
        }
      } else {
        _console.error(`invalid sensorTypeEnum ${sensorTypeEnum}`);
      }
    }
    this.#updateSensorTypes(sensorTypes);
  }
  #updateSensorTypes(sensorTypes: TfliteSensorType[]) {
    _console.log({ sensorTypes });
    this.#sensorTypes = sensorTypes;
    this.#dispatchEvent("getTfliteSensorTypes", {
      tfliteSensorTypes: sensorTypes,
    });
  }
  async setSensorTypes(
    newSensorTypes: SensorType[],
    sendImmediately?: boolean,
  ) {
    newSensorTypes.forEach((sensorType) => {
      TfliteManager.AssertValidSensorType(sensorType);
    });
    newSensorTypes = arrayWithoutDuplicates(newSensorTypes);

    if (newSensorTypes.length == this.sensorTypes.length) {
      if (this.sensorTypes.every((value) => newSensorTypes.includes(value))) {
        _console.log(`redundant tflite sensorTypes`, newSensorTypes);
        return;
      }
    }

    const promise = this.waitForEvent("getTfliteSensorTypes");

    const newSensorTypeEnums = newSensorTypes
      .map((sensorType) => SensorTypes.indexOf(sensorType))
      .sort();
    _console.log(newSensorTypes, newSensorTypeEnums);
    this.sendMessages(
      [
        {
          type: "setTfliteSensorTypes",
          data: Uint8Array.from(newSensorTypeEnums).buffer,
        },
      ],
      sendImmediately,
    );

    await promise;
  }

  #isReady!: boolean;
  get isReady() {
    return this.#isReady;
  }
  #parseIsReady(dataView: DataView<ArrayBuffer>) {
    _console.log("parseIsReady", dataView);
    const isReady = Boolean(dataView.getUint8(0));
    this.#updateIsReady(isReady);
  }
  #updateIsReady(isReady: boolean) {
    _console.log({ isReady });
    this.#isReady = isReady;
    this.onIsReady();
  }
  onFileConfiguration(fileConfiguration: ExtendedTfliteFileConfiguration) {
    _console.log("onFileConfiguration", fileConfiguration);
    parseTfliteFileHeader(fileConfiguration);
    if (fileConfiguration.classes) {
      this.setClasses(fileConfiguration.classes);
    }
    this.onIsReady();
  }
  onIsReady() {
    _console.log("onIsReady");
    this.#dispatchEvent("tfliteIsReady", { tfliteIsReady: this.isReady });
    if (this.isReady) {
      this.onParseFile({
        fileType: "tflite",
        name: this.name,
        sampleRate: this.sampleRate,
        sensorTypes: this.sensorTypes.slice(),
        captureDelay: this.captureDelay,
        task: this.task,
        classes: this.classes,
      });
    }
  }
  #assertIsReady() {
    _console.assertWithError(this.isReady, `tflite is not ready`);
  }

  #captureDelay!: number;
  get captureDelay() {
    return this.#captureDelay;
  }
  #parseCaptureDelay(dataView: DataView<ArrayBuffer>) {
    _console.log("parseCaptureDelay", dataView);
    const captureDelay = dataView.getUint16(0, true);
    this.#updateCaptueDelay(captureDelay);
  }
  #updateCaptueDelay(captureDelay: number) {
    _console.log({ captureDelay });
    this.#captureDelay = captureDelay;
    this.#dispatchEvent("getTfliteCaptureDelay", {
      tfliteCaptureDelay: captureDelay,
    });
  }
  async setCaptureDelay(newCaptureDelay: number, sendImmediately: boolean) {
    _console.assertTypeWithError(newCaptureDelay, "number");
    if (this.#captureDelay == newCaptureDelay) {
      _console.log(`redundant captureDelay assignment ${newCaptureDelay}`);
      return;
    }

    const promise = this.waitForEvent("getTfliteCaptureDelay");

    const dataView = new DataView(new ArrayBuffer(2));
    dataView.setUint16(0, newCaptureDelay, true);
    this.sendMessages(
      [{ type: "setTfliteCaptureDelay", data: dataView.buffer }],
      sendImmediately,
    );

    await promise;
  }

  #threshold!: number;
  get threshold() {
    return this.#threshold;
  }
  #parseThreshold(dataView: DataView<ArrayBuffer>) {
    _console.log("parseThreshold", dataView);
    const threshold = dataView.getFloat32(0, true);
    this.#updateThreshold(threshold);
  }
  #updateThreshold(threshold: number) {
    _console.log({ threshold });
    this.#threshold = threshold;
    this.#dispatchEvent("getTfliteThreshold", { tfliteThreshold: threshold });
  }
  async setThreshold(newThreshold: number, sendImmediately: boolean) {
    _console.assertTypeWithError(newThreshold, "number");
    _console.assertWithError(
      newThreshold >= 0,
      `threshold must be positive (got ${newThreshold})`,
    );
    if (this.#threshold == newThreshold) {
      _console.log(`redundant threshold assignment ${newThreshold}`);
      return;
    }

    const promise = this.waitForEvent("getTfliteThreshold");

    const dataView = new DataView(new ArrayBuffer(4));
    dataView.setFloat32(0, newThreshold, true);
    this.sendMessages(
      [{ type: "setTfliteThreshold", data: dataView.buffer }],
      sendImmediately,
    );

    await promise;
  }

  #inferencingEnabled!: boolean;
  get inferencingEnabled() {
    return this.#inferencingEnabled;
  }
  #parseInferencingEnabled(dataView: DataView<ArrayBuffer>) {
    _console.log("parseInferencingEnabled", dataView);
    const inferencingEnabled = Boolean(dataView.getUint8(0));
    this.#updateInferencingEnabled(inferencingEnabled);
  }
  #updateInferencingEnabled(inferencingEnabled: boolean) {
    _console.log({ inferencingEnabled });
    this.#inferencingEnabled = inferencingEnabled;
    this.#dispatchEvent("getTfliteInferencingEnabled", {
      tfliteInferencingEnabled: inferencingEnabled,
    });
  }
  async setInferencingEnabled(
    newInferencingEnabled: boolean,
    sendImmediately: boolean = true,
  ) {
    _console.assertTypeWithError(newInferencingEnabled, "boolean");
    if (!newInferencingEnabled && !this.isReady) {
      return;
    }
    this.#assertIsReady();
    if (this.#inferencingEnabled == newInferencingEnabled) {
      _console.log(
        `redundant inferencingEnabled assignment ${newInferencingEnabled}`,
      );
      return;
    }

    const promise = this.waitForEvent("getTfliteInferencingEnabled");

    this.sendMessages(
      [
        {
          type: "setTfliteInferencingEnabled",

          data: valueToUInt8ArrayBuffer(Number(newInferencingEnabled)),
        },
      ],
      sendImmediately,
    );

    await promise;
  }
  async toggleInferencingEnabled() {
    return this.setInferencingEnabled(!this.inferencingEnabled);
  }

  async enableInferencing() {
    if (this.inferencingEnabled) {
      return;
    }
    this.setInferencingEnabled(true);
  }
  async disableInferencing() {
    if (!this.inferencingEnabled) {
      return;
    }
    this.setInferencingEnabled(false);
  }

  #parseInference(dataView: DataView<ArrayBuffer>) {
    _console.log("parseInference", dataView);

    const timestamp = parseTimestamp(dataView, 0);
    _console.log({ timestamp });

    const values: number[] = [];
    for (
      let index = 0, byteOffset = 2;
      byteOffset < dataView.byteLength;
      index++, byteOffset += 4
    ) {
      const value = dataView.getFloat32(byteOffset, true);
      values.push(value);
    }
    _console.log("values", values);

    const inference: TfliteInference = {
      timestamp,
      values,
    };

    if (this.task == "classification") {
      let maxValue = 0;
      let maxIndex = 0;
      values.forEach((value, index) => {
        if (value > maxValue) {
          maxValue = value;
          maxIndex = index;
        }
      });
      _console.log({ maxIndex, maxValue });
      inference.maxIndex = maxIndex;
      inference.maxValue = maxValue;
      if (this.classes) {
        const { classes } = this;
        inference.maxClass = classes[maxIndex];
        inference.classValues = {};
        values.forEach((value, index) => {
          const key = classes[index];
          inference.classValues![key] = value;
        });
      }
    }

    this.#dispatchEvent("tfliteInference", { tfliteInference: inference });
  }

  parseMessage(
    messageType: TfliteMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    _console.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "getTfliteName":
      case "setTfliteName":
        this.#parseName(dataView);
        break;
      case "getTfliteTask":
      case "setTfliteTask":
        this.#parseTask(dataView);
        break;
      case "getTfliteSampleRate":
      case "setTfliteSampleRate":
        this.#parseSampleRate(dataView);
        break;
      case "getTfliteSensorTypes":
      case "setTfliteSensorTypes":
        this.#parseSensorTypes(dataView);
        break;
      case "tfliteIsReady":
        this.#parseIsReady(dataView);
        break;
      case "getTfliteCaptureDelay":
      case "setTfliteCaptureDelay":
        this.#parseCaptureDelay(dataView);
        break;
      case "getTfliteThreshold":
      case "setTfliteThreshold":
        this.#parseThreshold(dataView);
        break;
      case "getTfliteInferencingEnabled":
      case "setTfliteInferencingEnabled":
        this.#parseInferencingEnabled(dataView);
        break;
      case "tfliteInference":
        this.#parseInference(dataView);
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }

  #configuration?: TfliteFileConfiguration;
  get configuration() {
    return this.#configuration;
  }
  async #sendConfiguration(
    configuration: TfliteFileConfiguration,
    sendImmediately?: boolean,
  ) {
    if (configuration == this.#configuration) {
      _console.log("redundant tflite configuration assignment");
      return;
    }
    this.#configuration = configuration;
    _console.log("assigned new tflite configuration", this.configuration);
    if (!this.configuration) {
      return;
    }
    const {
      name,
      task,
      captureDelay,
      sampleRate,
      threshold,
      sensorTypes,
      classes,
    } = this.configuration;

    this.setClasses(classes);

    const promises = [
      this.setTask(task, false),
      captureDelay != undefined
        ? this.setCaptureDelay(captureDelay, false)
        : null,
      this.setSampleRate(sampleRate, false),
      threshold != undefined ? this.setThreshold(threshold, false) : null,
      this.setSensorTypes(sensorTypes, false),
      this.setName(name, sendImmediately),
    ].filter(Boolean);

    await Promise.all(promises);
  }

  clear() {
    this.#classes = undefined;
    this.#inferencingEnabled = false;
    this.#sensorTypes = [];
    this.#sampleRate = 0;
    this.#isReady = false;
    // @ts-expect-error
    this.#name = undefined;
    // @ts-expect-error
    this.#task = undefined;
    // @ts-expect-error
    this.#sampleRate = undefined;
    this.#sensorTypes.length = 0;
    // @ts-expect-error
    this.#isReady = undefined;
    // @ts-expect-error
    this.#captureDelay = undefined;
    // @ts-expect-error
    this.#threshold = undefined;
    // @ts-expect-error
    this.#inferencingEnabled = undefined;
    this.#configuration = undefined;
  }

  requestRequiredInformation() {
    _console.log("requesting required tflite information");
    const messages = RequiredTfliteMessageTypes.map((messageType) => ({
      type: messageType,
    }));
    this.sendMessages(messages, false);
  }

  /** the device applies the model's bw_config on load, so values sent separately that differ get overridden */
  #warnOnModelConfigMismatch(configuration: TfliteFileConfiguration) {
    if (configuration.modelConfig == undefined) {
      return;
    }
    const modelConfig =
      typeof configuration.modelConfig == "string"
        ? parseTfliteModelConfig(configuration.modelConfig)
        : configuration.modelConfig;
    const modelSensorTypes = modelConfig.sensorTypes;
    if (
      modelSensorTypes &&
      (modelSensorTypes.length != configuration.sensorTypes.length ||
        !modelSensorTypes.every((sensorType) =>
          configuration.sensorTypes.includes(sensorType),
        ))
    ) {
      _console.error(
        `modelConfig.sensorTypes [${modelSensorTypes}] differ from sensorTypes [${configuration.sensorTypes}]; the model's config will be used`,
      );
    }
    if (
      modelConfig.threshold != undefined &&
      configuration.threshold != undefined &&
      Math.abs(modelConfig.threshold - configuration.threshold) > 1e-6
    ) {
      _console.error(
        `modelConfig.threshold ${modelConfig.threshold} differs from threshold ${configuration.threshold}; the model's config will be used`,
      );
    }
  }

  async uploadModel(configuration: TfliteFileConfiguration) {
    configuration.fileType = "tflite";
    _console.log("uploadModel", configuration);
    // if (!configuration.classes && this.classes) {
    //   configuration.classes = this.classes.slice();
    // }
    this.#warnOnModelConfigMismatch(configuration);
    this.#sendConfiguration(configuration, false);
    const header = serializeTfliteFileHeader(configuration);
    const includesHeader = Boolean(header);
    let fileBufferWithoutHeader = await getFileBuffer(configuration.file);
    if (configuration.modelConfig != undefined) {
      // throws if the firmware would reject the config for this model (e.g. input size vs. frames)
      fileBufferWithoutHeader = setTfliteModelConfig(
        fileBufferWithoutHeader,
        configuration.modelConfig,
        { sampleRate: configuration.sampleRate },
      );
    }
    const fileBuffer = concatenateArrayBuffers(header, fileBufferWithoutHeader);
    this.sendFile(configuration.fileType, fileBuffer, includesHeader);
  }
}

export default TfliteManager;
