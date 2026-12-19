import type Device from "../Device.ts";
import type { SendSmpMessageCallback } from "../Device.ts";
import { getFileBuffer } from "../utils/ArrayBufferUtils.ts";
import { createConsole } from "../utils/Console.ts";
import EventDispatcher from "../utils/EventDispatcher.ts";
import { MCUManager, constants } from "./mcumgr/mcumgr.js";
import type { FileLike } from "../utils/ArrayBufferUtils.ts";
import autoBind from "auto-bind";
import { DfuMessageTypes, FirmwareUpdateTypes } from "./dfu/DfuTypes.ts";
import type {
  DfuMessageType,
  DfuTransport,
  DfuType,
  FirmwareUpdateType,
} from "./dfu/DfuTypes.ts";
import { isZip, parseDfuPackage } from "./dfu/DfuPackage.ts";
import { getDfuImage, transferDfuImage } from "./dfu/uploadDfuFirmware.ts";
import { LegacyDfuEnterBootloaderCommand } from "./dfu/LegacyDfu.ts";
import { isMissingUserGestureError, wait } from "./dfu/DfuUtils.ts";
import { extractEspAppImage, isEspImage } from "./dfu/EspAppImage.ts";
import {
  OtaMessageTypes,
  createOtaGetInfoMessage,
  OtaInfo,
  OtaResponse,
  parseOtaMessages,
  uploadOtaFirmware,
} from "./ota/Ota.ts";
import type { OtaMessageType } from "./ota/Ota.ts";

const _console = createConsole("FirmwareManager", { log: false });

export { FirmwareUpdateTypes };
export type { FirmwareUpdateType };

export { OtaMessageTypes };
export type { OtaMessageType };

export const FirmwareMessageTypes = [
  "smp",
  ...DfuMessageTypes,
  ...OtaMessageTypes,
] as const;
export type FirmwareMessageType = (typeof FirmwareMessageTypes)[number];

export const FirmwareEventTypes = [
  ...FirmwareMessageTypes,
  "firmwareImages",
  "otaInfo",
  "firmwareUploadProgress",
  "firmwareStatus",
  "firmwareUploadComplete",
] as const;
export type FirmwareEventType = (typeof FirmwareEventTypes)[number];

export const FirmwareStatuses = [
  "idle",
  "uploading",
  "uploaded",
  "pending",
  "testing",
  "erasing",
  // dfu
  "enteringBootloader",
  /** in the browser, if the bootloader couldn't be chosen automatically: call connectToBootloader() from a user gesture */
  "waitingForBootloader",
  "connectingToBootloader",
] as const;
export type FirmwareStatus = (typeof FirmwareStatuses)[number];

export interface FirmwareImage {
  slot: number;
  active: boolean;
  confirmed: boolean;
  pending: boolean;
  permanent: boolean;
  bootable: boolean;
  version: string;
  hash?: Uint8Array;
  empty?: boolean;
}

export interface FirmwareEventMessages {
  smp: { dataView: DataView<ArrayBuffer> };
  dfuButtonless: { dataView: DataView<ArrayBuffer> };
  legacyDfuControl: { dataView: DataView<ArrayBuffer> };
  legacyDfuVersion: { legacyDfuVersion: number };
  ota: { dataView: DataView<ArrayBuffer> };
  otaInfo: { otaInfo: OtaInfo };
  firmwareImages: { firmwareImages: FirmwareImage[] };
  firmwareUploadProgress: { progress: number };
  firmwareStatus: { firmwareStatus: FirmwareStatus };
  //firmwareUploadComplete: {};
}

export type FirmwareEventDispatcher = EventDispatcher<
  Device,
  FirmwareEventType,
  FirmwareEventMessages
>;

export type SendDfuMessageCallback = (
  messageType: DfuMessageType,
  data: ArrayBuffer,
) => Promise<void>;

export interface FirmwareUploadOptions {
  /** defaults to the package's type (.zip) or "smp" (.bin) */
  type?: FirmwareUpdateType;
  signal?: AbortSignal;
  /**
   * dfu/legacyDfu flow control: the bootloader confirms every this many packets
   * (default 12 for dfu like nRF Connect, 10 for legacyDfu). Lowered automatically if packets get dropped
   */
  packetReceiptNotificationInterval?: number;
  /** dfu only: milliseconds to wait after creating each data object before sending it (default 300, like nRF Connect) */
  dataObjectPreparationDelay?: number;
}

class FirmwareManager {
  sendMessages!: SendSmpMessageCallback;

  // set by the Device
  sendDfuMessage!: SendDfuMessageCallback;
  getFirmwareUpdateTypes!: () => FirmwareUpdateType[];
  createDfuTransport!: (type: DfuType) => DfuTransport | undefined;
  /** resolves when the device disconnects (or times out) */
  waitForDisconnection!: (timeout: number) => Promise<void>;
  /** sends a message over the OTA channel (see firmware-update-protocol.md) */
  sendOtaMessage?: (message: ArrayBuffer) => Promise<void> | void;
  /** a lower limit on OTA block lengths than the device's (e.g. a server relay's) */
  getMaxOtaBlockLength?: () => number | undefined;
  /** the device stops/starts reconnecting while it's in its bootloader */
  onDfuStart?: () => void;
  onDfuEnd?: (didSucceed: boolean) => void;

  get firmwareUpdateTypes() {
    return this.getFirmwareUpdateTypes?.() ?? [];
  }
  /** the preferred way to update the firmware ("smp", "dfu" or "legacyDfu"), if any */
  get firmwareUpdateType(): FirmwareUpdateType | undefined {
    const firmwareUpdateTypes = this.firmwareUpdateTypes;
    return FirmwareUpdateTypes.find((firmwareUpdateType) =>
      firmwareUpdateTypes.includes(firmwareUpdateType),
    );
  }

  constructor() {
    this.#assignMcuManagerCallbacks();
    autoBind(this);
  }

  eventDispatcher!: FirmwareEventDispatcher;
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

  parseMessage(
    messageType: FirmwareMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    _console.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "smp":
        this.#mcuManager._notification(
          Array.from(new Uint8Array(dataView.buffer)),
        );
        this.#dispatchEvent("smp", { dataView });
        break;
      case "dfuButtonless":
        this.#dispatchEvent("dfuButtonless", { dataView });
        break;
      case "legacyDfuControl":
        this.#dispatchEvent("legacyDfuControl", { dataView });
        break;
      case "ota":
        this.#parseOtaMessage(dataView);
        this.#dispatchEvent("ota", { dataView });
        break;
      case "legacyDfuVersion":
        if (dataView.byteLength >= 2) {
          this.#legacyDfuVersion = dataView.getUint16(0, true);
          _console.log({ legacyDfuVersion: this.#legacyDfuVersion });
          this.#dispatchEvent("legacyDfuVersion", {
            legacyDfuVersion: this.#legacyDfuVersion,
          });
        }
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }

  /**
   * - "smp" devices: a .bin (MCUboot image), uploaded to slot 1 (then use testImage/confirmImage/reset)
   * - "ota" devices (ESP32): the app .bin (.pio/build/<env>/firmware.bin), or a merged image (the app is extracted
   *   from it). The device verifies it, restarts into it, and keeps it once a client reconnects (otherwise it rolls
   *   back)
   * - "dfu"/"legacyDfu" devices: a Nordic DFU package (.zip). The device reboots into its bootloader,
   *   which is then connected to and updated. In the browser, call this from a user gesture (e.g. a click):
   *   the Bluetooth chooser opens so you can pick the bootloader ("DfuTarg")
   */
  async uploadFirmware(file: FileLike, options: FirmwareUploadOptions = {}) {
    _console.log("uploadFirmware", file, options);
    const arrayBuffer = await getFileBuffer(file);
    const firmwareUpdateTypes = this.firmwareUpdateTypes;

    let type = options.type;
    if (!type) {
      if (isZip(arrayBuffer)) {
        type = parseDfuPackage(arrayBuffer).type;
      } else if (
        firmwareUpdateTypes.includes("ota") &&
        (!firmwareUpdateTypes.includes("smp") ||
          Boolean(extractEspAppImage(arrayBuffer)))
      ) {
        type = "ota";
      } else {
        type = "smp";
      }
    }
    _console.assertWithError(
      firmwareUpdateTypes.includes(type),
      `this device's firmware can't be updated via "${type}" (supports ${
        firmwareUpdateTypes.map((type) => `"${type}"`).join(", ") || "nothing"
      })${
        type == "legacyDfu"
          ? ". Legacy DFU isn't available in the browser (Web Bluetooth blocklists it) - use Node.js"
          : ""
      }`,
    );

    if (type == "smp") {
      _console.assertWithError(
        !isZip(arrayBuffer),
        "smp firmware must be a .bin image, not a .zip",
      );
      await this.#uploadSmpFirmware(arrayBuffer);
    } else if (type == "ota") {
      await this.#uploadOtaFirmware(arrayBuffer, options);
    } else {
      await this.#uploadDfuFirmware(type, arrayBuffer, options);
    }
  }

  async #uploadSmpFirmware(arrayBuffer: ArrayBuffer) {
    const promise = this.waitForEvent("firmwareUploadComplete");

    await this.getImages();

    const imageInfo = await this.#mcuManager.imageInfo(arrayBuffer);
    _console.log({ imageInfo });

    this.#mcuManager.cmdUpload(arrayBuffer, 1);

    this.#updateStatus("uploading");

    await promise;
  }

  #status: FirmwareStatus = "idle";
  get status() {
    return this.#status;
  }
  #updateStatus(newStatus: FirmwareStatus) {
    _console.assertEnumWithError(FirmwareStatuses, newStatus);
    if (this.#status == newStatus) {
      _console.log(`redundant firmwareStatus assignment "${newStatus}"`);
      return;
    }

    this.#status = newStatus;
    _console.log({ firmwareStatus: this.#status });
    this.#dispatchEvent("firmwareStatus", { firmwareStatus: this.#status });
  }

  // OTA CHANNEL

  #otaInfo?: OtaInfo;
  /** what the device said about its OTA channel (undefined until it has, or if it has none) */
  get otaInfo() {
    return this.#otaInfo;
  }
  #otaInfoMessage?: DataView<ArrayBuffer>;
  /** the device's last "info" message, as it sent it (for a server to pass on to clients) */
  get otaInfoMessage() {
    return this.#otaInfoMessage;
  }
  clearOta() {
    this.#otaInfo = undefined;
    this.#otaInfoMessage = undefined;
    this.#otaResponses.length = 0;
  }
  /** asks the device for its OTA channel's info ("otaInfo" event) */
  async requestOtaInfo() {
    _console.assertWithError(
      this.sendOtaMessage,
      "no OTA channel over this connection",
    );
    await this.sendOtaMessage!(createOtaGetInfoMessage());
  }

  #otaResponses: OtaResponse[] = [];
  #otaResponseWaiters: ((response: OtaResponse) => void)[] = [];
  #parseOtaMessage(dataView: DataView<ArrayBuffer>) {
    for (const { response, raw } of parseOtaMessages(dataView)) {
      _console.log("ota", response);
      if (response.type == "info") {
        this.#otaInfo = response.info;
        // (copied: the dataView may be reused)
        this.#otaInfoMessage = new DataView(
          raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength),
        );
        this.#dispatchEvent("otaInfo", { otaInfo: response.info });
      }
      const waiter = this.#otaResponseWaiters.shift();
      if (waiter) {
        waiter(response);
      } else if (this.#status == "uploading") {
        this.#otaResponses.push(response);
      }
    }
  }
  #nextOtaResponse(signal: AbortSignal) {
    const response = this.#otaResponses.shift();
    if (response) {
      return Promise.resolve(response);
    }
    return new Promise<OtaResponse>((resolve) => {
      const waiter = (response: OtaResponse) => resolve(response);
      this.#otaResponseWaiters.push(waiter);
      signal.addEventListener(
        "abort",
        () => {
          const index = this.#otaResponseWaiters.indexOf(waiter);
          if (index != -1) {
            this.#otaResponseWaiters.splice(index, 1);
          }
        },
        { once: true },
      );
    });
  }

  async #uploadOtaFirmware(
    arrayBuffer: ArrayBuffer,
    options: FirmwareUploadOptions,
  ) {
    _console.assertWithError(
      this.sendOtaMessage,
      "no OTA channel over this connection",
    );
    _console.assertWithError(this.#status == "idle", "already uploading");
    // the app inside a merged image (bootloader + partition table + app). Anything else is sent as it is: the device
    // checks it
    const appImage = isEspImage(arrayBuffer)
      ? extractEspAppImage(arrayBuffer)
      : undefined;
    if (isEspImage(arrayBuffer) && !appImage) {
      throw Error(
        "this is a bootloader image, not an app - upload .pio/build/<env>/firmware.bin or a merged image",
      );
    }
    if (appImage) {
      if (appImage.isMerged) {
        // only the app is updated - the bootloader and partition table in the merged image are ignored
        _console.log(
          `using the app from the merged image (${appImage.image.byteLength} bytes at 0x${appImage.offset.toString(16)})`,
        );
      }
      _console.log("uploading ESP32 app image", appImage.info);
      arrayBuffer = appImage.image.slice().buffer as ArrayBuffer;
    }

    this.#otaResponses.length = 0;
    this.#abortController = new AbortController();
    const signal = options.signal
      ? AbortSignal.any([options.signal, this.#abortController.signal])
      : this.#abortController.signal;
    this.#isUploadingViaOta = true;
    this.#updateStatus("uploading");
    try {
      // (fresh: the block length depends on the connection)
      const infoPromise = this.waitForEvent("otaInfo");
      await this.requestOtaInfo();
      const info = await Promise.race([
        infoPromise.then((event) => event.message.otaInfo),
        wait(5000).then(() => undefined),
      ]);
      _console.assertWithError(info, "the device's OTA channel didn't answer");
      this.#otaResponses.length = 0;

      this.#dispatchEvent("firmwareUploadProgress", { progress: 0 });
      await uploadOtaFirmware(arrayBuffer, {
        info: info!,
        send: (message) => this.sendOtaMessage!(message),
        nextResponse: (signal) => this.#nextOtaResponse(signal),
        onProgress: (progress) =>
          this.#dispatchEvent("firmwareUploadProgress", { progress }),
        maxBlockLength: this.getMaxOtaBlockLength?.(),
        signal,
      });
      this.#dispatchEvent("firmwareUploadProgress", { progress: 1 });
      this.#dispatchEvent("firmwareUploadComplete", {});
    } finally {
      this.#isUploadingViaOta = false;
      this.#otaResponses.length = 0;
      this.#updateStatus("idle");
    }
  }
  #isUploadingViaOta = false;
  /** the connection was lost: an "ota" upload stops (the device keeps its firmware) */
  onDisconnected() {
    if (this.#isUploadingViaOta) {
      this.#abortController?.abort(
        Error("firmware upload interrupted (disconnected)"),
      );
    }
  }

  // DFU

  #legacyDfuVersion?: number;
  /** from the legacy DFU "version" characteristic (1 = the app) */
  get legacyDfuVersion() {
    return this.#legacyDfuVersion;
  }

  #isUpdatingViaDfu = false;
  get isUpdatingViaDfu() {
    return this.#isUpdatingViaDfu;
  }

  async #uploadDfuFirmware(
    type: DfuType,
    arrayBuffer: ArrayBuffer,
    options: FirmwareUploadOptions,
  ) {
    _console.assertWithError(!this.#isUpdatingViaDfu, "already updating");
    const dfuPackage = parseDfuPackage(arrayBuffer);
    _console.assertWithError(
      dfuPackage.type == type,
      `this is a "${dfuPackage.type}" package, but the device uses "${type}" (${
        type == "dfu"
          ? "make it with nrfutil pkg generate"
          : "make it with adafruit-nrfutil dfu genpkg"
      })`,
    );
    const image = getDfuImage(dfuPackage);

    const transport = this.createDfuTransport(type);
    _console.assertWithError(transport, `no "${type}" transport available`);

    this.#isUpdatingViaDfu = true;
    this.#abortController = new AbortController();
    const signal = options.signal
      ? AbortSignal.any([options.signal, this.#abortController.signal])
      : this.#abortController.signal;
    this.onDfuStart?.();

    let didSucceed = false;
    try {
      this.#updateStatus("enteringBootloader");
      await this.#enterBootloader(type);

      // in the browser, open the chooser right away so we still have the user gesture -
      // the bootloader shows up in it once the device reboots
      let requestPromise: Promise<void> | undefined;
      if (
        transport!.requestDevice &&
        !transport!.hasDevice &&
        transport!.requestDeviceNeedsUserGesture
      ) {
        requestPromise = this.#requestBootloader(transport!, signal);
        requestPromise.catch(() => {});
      }

      await this.waitForDisconnection(10_000);
      _console.log("device disconnected - it should be rebooting into its bootloader");

      if (requestPromise) {
        await requestPromise;
      } else if (transport!.requestDevice && !transport!.hasDevice) {
        this.#updateStatus("connectingToBootloader");
        await transport!.requestDevice();
      }
      this.#assertNotAborted(signal);

      this.#updateStatus("connectingToBootloader");
      if (type == "legacyDfu") {
        // give the bootloader a moment to start advertising
        await wait(500);
      }
      await transport!.connect();
      this.#assertNotAborted(signal);

      this.#updateStatus("uploading");
      this.#dispatchEvent("firmwareUploadProgress", { progress: 0 });
      await transferDfuImage(transport!, image, {
        signal,
        packetReceiptNotificationInterval:
          options.packetReceiptNotificationInterval,
        dataObjectPreparationDelay: options.dataObjectPreparationDelay,
        onProgress: ({ progress }) => {
          this.#dispatchEvent("firmwareUploadProgress", { progress });
        },
      });

      didSucceed = true;
      this.#dispatchEvent("firmwareUploadProgress", { progress: 1 });
      this.#dispatchEvent("firmwareUploadComplete", {});
    } catch (error) {
      _console.error("dfu failed", error);
      try {
        await transport!.disconnect();
      } catch {}
      throw error;
    } finally {
      this.#bootloaderRequest = undefined;
      this.#abortController = undefined;
      this.#isUpdatingViaDfu = false;
      this.onDfuEnd?.(didSucceed);
      this.#updateStatus("idle");
    }
  }

  #assertNotAborted(signal?: AbortSignal) {
    if (signal?.aborted) {
      throw Error("firmware upload aborted");
    }
  }

  #abortController?: AbortController;
  /**
   * stop an upload: "ota" cancels it (the device keeps its firmware). "dfu": the device may stay in its bootloader until
   * it times out, or until you upload again
   */
  abortFirmwareUpload() {
    this.#abortController?.abort();
    this.#bootloaderRequest?.reject(Error("firmware upload aborted"));
  }

  async #enterBootloader(type: DfuType) {
    switch (type) {
      case "dfu": {
        // the app indicates [0x20, 0x01, result] before it resets
        const indicationPromise = Promise.race([
          this.waitForEvent("dfuButtonless").then(
            (event) => event.message.dataView,
          ),
          wait(5000).then(() => undefined),
        ]);
        try {
          await this.sendDfuMessage(
            "dfuButtonless",
            Uint8Array.from([0x01]).buffer,
          );
        } catch (error) {
          // the device may have reset before responding
          _console.warn("error writing to buttonless characteristic", error);
        }
        const dataView = await indicationPromise;
        if (dataView && dataView.byteLength >= 3) {
          const result = dataView.getUint8(2);
          _console.assertWithError(
            result == 0x01,
            `device refused to enter its bootloader (result 0x${result.toString(16)})`,
          );
        } else {
          _console.warn("no response from buttonless characteristic");
        }
        break;
      }
      case "legacyDfu":
        if (
          this.#legacyDfuVersion != undefined &&
          this.#legacyDfuVersion != 1
        ) {
          _console.warn(
            `unexpected legacy dfu version ${this.#legacyDfuVersion} (expected 1 for the app)`,
          );
        }
        try {
          await this.sendDfuMessage(
            "legacyDfuControl",
            LegacyDfuEnterBootloaderCommand.buffer as ArrayBuffer,
          );
        } catch (error) {
          _console.warn("error writing to legacy dfu control point", error);
        }
        break;
    }
  }

  #bootloaderRequest?: {
    transport: DfuTransport;
    resolve: () => void;
    reject: (error: Error) => void;
  };
  get isWaitingForBootloader() {
    return Boolean(this.#bootloaderRequest);
  }

  async #requestBootloader(transport: DfuTransport, signal: AbortSignal) {
    try {
      this.#updateStatus("connectingToBootloader");
      await transport.requestDevice!();
      return;
    } catch (error) {
      if (signal.aborted) {
        throw error;
      }
      // no user gesture left, or the chooser was cancelled - wait for connectToBootloader()
      _console.warn(
        isMissingUserGestureError(error)
          ? "connectToBootloader() needs to be called from a user gesture"
          : "bootloader wasn't chosen - call connectToBootloader() to try again",
        error,
      );
    }
    await new Promise<void>((resolve, reject) => {
      this.#bootloaderRequest = { transport, resolve, reject };
      this.#updateStatus("waitingForBootloader");
    });
  }

  /**
   * While the status is "waitingForBootloader" (browser only): pick the bootloader ("DfuTarg") in the Bluetooth chooser.
   * Call this from a user gesture (e.g. a click)
   */
  async connectToBootloader() {
    const bootloaderRequest = this.#bootloaderRequest;
    _console.assertWithError(bootloaderRequest, "not waiting for bootloader");
    this.#updateStatus("connectingToBootloader");
    try {
      await bootloaderRequest!.transport.requestDevice!();
    } catch (error) {
      this.#updateStatus("waitingForBootloader");
      throw error;
    }
    this.#bootloaderRequest = undefined;
    bootloaderRequest!.resolve();
  }

  // COMMANDS

  #images!: FirmwareImage[];
  get images() {
    return this.#images;
  }
  #assertImages() {
    _console.assertWithError(this.#images, "didn't get imageState");
  }
  #assertValidImageIndex(imageIndex: number) {
    _console.assertTypeWithError(imageIndex, "number");
    _console.assertWithError(
      imageIndex == 0 || imageIndex == 1,
      "imageIndex must be 0 or 1",
    );
  }
  async getImages() {
    const promise = this.waitForEvent("firmwareImages");

    _console.log("getting firmware image state...");
    this.sendMessages(Uint8Array.from(this.#mcuManager.cmdImageState()).buffer);

    await promise;
  }

  async testImage(imageIndex: number = 1) {
    this.#assertValidImageIndex(imageIndex);
    this.#assertImages();
    if (!this.#images[imageIndex]) {
      _console.log(`image ${imageIndex} not found`);
      return;
    }
    if (this.#images[imageIndex].pending == true) {
      _console.log(`image ${imageIndex} is already pending`);
      return;
    }
    if (this.#images[imageIndex].empty) {
      _console.log(`image ${imageIndex} is empty`);
      return;
    }

    const promise = this.waitForEvent("smp");

    _console.log("testing firmware image...");
    this.sendMessages(
      Uint8Array.from(
        this.#mcuManager.cmdImageTest(this.#images[imageIndex].hash),
      ).buffer,
    );

    await promise;
  }

  async eraseImage() {
    this.#assertImages();
    const promise = this.waitForEvent("smp");

    _console.log("erasing image...");
    this.sendMessages(Uint8Array.from(this.#mcuManager.cmdImageErase()).buffer);

    this.#updateStatus("erasing");

    await promise;
    await this.getImages();
  }

  async confirmImage(imageIndex: number = 0) {
    this.#assertValidImageIndex(imageIndex);
    this.#assertImages();
    if (this.#images[imageIndex].confirmed === true) {
      _console.log(`image ${imageIndex} is already confirmed`);
      return;
    }

    const promise = this.waitForEvent("smp");

    _console.log("confirming image...");
    this.sendMessages(
      Uint8Array.from(
        this.#mcuManager.cmdImageConfirm(this.#images[imageIndex].hash),
      ).buffer,
    );

    await promise;
  }

  async echo(string: string) {
    _console.assertTypeWithError(string, "string");

    const promise = this.waitForEvent("smp");

    _console.log("sending echo...");
    this.sendMessages(Uint8Array.from(this.#mcuManager.smpEcho(string)).buffer);

    await promise;
  }

  async reset() {
    const promise = this.waitForEvent("smp");

    _console.log("resetting...");
    this.sendMessages(Uint8Array.from(this.#mcuManager.cmdReset()).buffer);

    await promise;
  }

  // MTU
  #mtu!: number;
  get mtu() {
    return this.#mtu;
  }
  set mtu(newMtu: number) {
    this.#mtu = newMtu;
    this.#mcuManager._mtu = newMtu;
  }

  // MCUManager
  #mcuManager = new MCUManager();

  #assignMcuManagerCallbacks() {
    this.#mcuManager.onMessage(this.#onMcuMessage.bind(this));

    this.#mcuManager.onFileDownloadNext(this.#onMcuFileDownloadNext);
    this.#mcuManager.onFileDownloadProgress(
      this.#onMcuFileDownloadProgress.bind(this),
    );
    this.#mcuManager.onFileDownloadFinished(
      this.#onMcuFileDownloadFinished.bind(this),
    );

    this.#mcuManager.onFileUploadNext(this.#onMcuFileUploadNext.bind(this));
    this.#mcuManager.onFileUploadProgress(
      this.#onMcuFileUploadProgress.bind(this),
    );
    this.#mcuManager.onFileUploadFinished(
      this.#onMcuFileUploadFinished.bind(this),
    );

    this.#mcuManager.onImageUploadNext(this.#onMcuImageUploadNext.bind(this));
    this.#mcuManager.onImageUploadProgress(
      this.#onMcuImageUploadProgress.bind(this),
    );
    this.#mcuManager.onImageUploadFinished(
      this.#onMcuImageUploadFinished.bind(this),
    );
  }

  #onMcuMessage({
    op,
    group,
    id,
    data,
    length,
  }: {
    op: number;
    group: number;
    id: number;
    data: any;
    length: number;
  }) {
    _console.log("onMcuMessage", ...arguments);

    switch (group) {
      case constants.MGMT_GROUP_ID_OS:
        switch (id) {
          case constants.OS_MGMT_ID_ECHO:
            _console.log(`echo "${data.r}"`);
            break;
          case constants.OS_MGMT_ID_TASKSTAT:
            _console.table(data.tasks);
            break;
          case constants.OS_MGMT_ID_MPSTAT:
            _console.log(data);
            break;
        }
        break;
      case constants.MGMT_GROUP_ID_IMAGE:
        switch (id) {
          case constants.IMG_MGMT_ID_STATE:
            this.#onMcuImageState(data);
        }
        break;
      default:
        throw Error(`uncaught mcuMessage group ${group}`);
    }
  }

  #onMcuFileDownloadNext() {
    _console.log("onMcuFileDownloadNext", ...arguments);
  }
  #onMcuFileDownloadProgress() {
    _console.log("onMcuFileDownloadProgress", ...arguments);
  }
  #onMcuFileDownloadFinished() {
    _console.log("onMcuFileDownloadFinished", ...arguments);
  }

  #onMcuFileUploadNext() {
    _console.log("onMcuFileUploadNext");
  }
  #onMcuFileUploadProgress() {
    _console.log("onMcuFileUploadProgress");
  }
  #onMcuFileUploadFinished() {
    _console.log("onMcuFileUploadFinished");
  }

  #onMcuImageUploadNext({ packet }: { packet: number[] }) {
    _console.log("onMcuImageUploadNext");
    this.sendMessages(Uint8Array.from(packet).buffer);
  }
  #onMcuImageUploadProgress({ percentage }: { percentage: number }) {
    const progress = percentage / 100;
    _console.log("onMcuImageUploadProgress", ...arguments);
    this.#dispatchEvent("firmwareUploadProgress", { progress });
  }
  async #onMcuImageUploadFinished() {
    _console.log("onMcuImageUploadFinished", ...arguments);

    await this.getImages();

    this.#dispatchEvent("firmwareUploadProgress", { progress: 1 });
    this.#dispatchEvent("firmwareUploadComplete", {});
  }

  #onMcuImageState({ images }: { images?: FirmwareImage[] }) {
    if (images) {
      this.#images = images;
      _console.log("images", this.#images);
    } else {
      _console.log("no images found");
      return;
    }

    let newStatus: FirmwareStatus = "idle";

    if (this.#images.length == 2) {
      if (!this.#images[1].bootable) {
        _console.warn(
          'Slot 1 has a invalid image. Click "Erase Image" to erase it or upload a different image',
        );
      } else if (!this.#images[0].confirmed) {
        _console.log(
          'Slot 0 has a valid image. Click "Confirm Image" to confirm it or wait and the device will swap images back.',
        );
        newStatus = "testing";
      } else {
        if (this.#images[1].pending) {
          _console.log("reset to upload to the new firmware image");
          newStatus = "pending";
        } else {
          _console.log(
            "Slot 1 has a valid image. run testImage() to test it or upload a different image.",
          );
          newStatus = "uploaded";
        }
      }
    }

    if (this.#images.length == 1) {
      this.#images.push({
        slot: 1,
        empty: true,
        version: "Empty",
        pending: false,
        confirmed: false,
        bootable: false,
        active: false,
        permanent: false,
      });

      _console.log("Select a firmware upload image to upload to slot 1.");
    }

    this.#updateStatus(newStatus);
    this.#dispatchEvent("firmwareImages", { firmwareImages: this.#images });
  }
}

export default FirmwareManager;
