import { createConsole } from "./utils/Console.ts";
import { crc32 } from "./utils/checksum.ts";
import {
  concatenateArrayBuffers,
  getFileBuffer,
} from "./utils/ArrayBufferUtils.ts";
import { FileLike } from "./utils/ArrayBufferUtils.ts";
import Device, { SendMessagesCallback } from "./Device.ts";
import EventDispatcher from "./utils/EventDispatcher.ts";
import autoBind from "auto-bind";
import { ConnectionType } from "./connection/BaseConnectionManager.ts";
import { enumToArrayBuffer } from "./utils/ParseUtils.ts";
import { compressLz4Frame } from "./utils/Lz4.ts";
import {
  ExtendedTfliteFileConfiguration,
  TfliteFileConfiguration,
} from "./tflite/TfliteManager.ts";
import {
  DisplaySpriteSheetFileConfiguration,
  ExtendedDisplaySpriteSheetFileConfiguration,
} from "./actuator/display/DisplayManager.ts";
import {
  CameraImageFileConfiguration,
  ExtendedCameraImageFileConfiguration,
} from "./sensor/camera/CameraManager.ts";
import {
  ExtendedWifiServerCertFileConfiguration,
  ExtendedWifiServerKeyFileConfiguration,
  WifiServerCertFileConfiguration,
  WifiServerKeyFileConfiguration,
} from "./WifiManager.ts";

const _console = createConsole("FileTransferManager", { log: false });

const emptyHeaderDataView = new DataView(new ArrayBuffer(2));

/**
 * A file type's top bit: the file is compressed (as an LZ4 frame storing its size; the device tells the algorithm from
 * the file's first bytes). A device's file types have it set on the types it can receive compressed
 */
export const FileTypeCompressedFlag = 0x80;
/** compress a file only if that saves at least this much (else it's sent as is) */
const minCompressionSaving = 0.1;
emptyHeaderDataView.setUint16(0, 2, true);
export { emptyHeaderDataView };

export const FileTransferMessageTypes = [
  "getFileTypes",
  "maxFileLength",
  "getFileType",
  "setFileType",
  "getFileLength",
  "setFileLength",
  "getFileChecksum",
  "setFileChecksum",
  "setFileTransferCommand",
  "fileTransferStatus",
  "getFileBlock",
  "setFileBlock",
  "fileBytesTransferred",
] as const;
export type FileTransferMessageType = (typeof FileTransferMessageTypes)[number];

export const FileTypes = [
  "tflite",
  "wifiServerCert",
  "wifiServerKey",
  "spriteSheet",
  "cameraImage",
  /** firmware update (ESP32 OTA): streamed into the device's OTA partition. See device.uploadFirmware() */
  "firmware",
] as const;
export type FileType = (typeof FileTypes)[number];

export type FileOrBlob = File | Blob;

export const FileTransferStatuses = ["idle", "sending", "receiving"] as const;
export type FileTransferStatus = (typeof FileTransferStatuses)[number];

export const FileTransferCommands = [
  "startSend",
  "startReceive",
  "cancel",
] as const;
export type FileTransferCommand = (typeof FileTransferCommands)[number];

export const FileTransferCommandStatusMap: Record<
  FileTransferCommand,
  FileTransferStatus
> = {
  startSend: "sending",
  startReceive: "receiving",
  cancel: "idle",
};

export const FileTransferDirections = ["sending", "receiving"] as const;
export type FileTransferDirection = (typeof FileTransferDirections)[number];

export const FileTransferEventTypes = [
  ...FileTransferMessageTypes,
  "fileTransferProgress",
  "fileTransferComplete",
  "fileReceived",
  "fileSent",
] as const;
export type FileTransferEventType = (typeof FileTransferEventTypes)[number];

export const RequiredFileTransferMessageTypes: FileTransferMessageType[] = [
  "maxFileLength",
  "getFileLength",
  "getFileChecksum",
  "getFileType",
  "fileTransferStatus",
];

export interface BaseFileConfiguration {
  readonly fileType: FileType;
  file: FileLike;
}

export interface BaseExtendedFileConfiguration extends BaseFileConfiguration {
  checksum: number;
  length: number;
  indirectly?: boolean;
  buffer: ArrayBuffer;
  file: FileOrBlob;
  direction: FileTransferDirection;
  removed?: boolean;
}

export type FileConfiguration =
  | TfliteFileConfiguration
  | DisplaySpriteSheetFileConfiguration
  | CameraImageFileConfiguration
  | WifiServerCertFileConfiguration
  | WifiServerKeyFileConfiguration;

export type ExtendedFileConfiguration =
  | ExtendedTfliteFileConfiguration
  | ExtendedDisplaySpriteSheetFileConfiguration
  | ExtendedCameraImageFileConfiguration
  | ExtendedWifiServerCertFileConfiguration
  | ExtendedWifiServerKeyFileConfiguration;

export interface FileTransferEventMessages {
  getFileTypes: { fileTypes: FileType[] };
  maxFileLength: { maxFileLength: number };
  getFileType: { fileType: FileType };
  getFileLength: { fileLength: number };
  getFileChecksum: { fileChecksum: number };
  fileTransferStatus: {
    fileType: FileType;
    fileTransferStatus: FileTransferStatus;
  };
  getFileBlock: { fileTransferBlock: DataView };
  fileTransferProgress: {
    fileType: FileType;
    progress: number;
    direction: FileTransferDirection;
    bytesTransferred: number;
    file?: FileOrBlob;
    fileConfiguration?: ExtendedFileConfiguration;
    indirectly?: boolean;
    isComplete: boolean;
  };
  fileTransferComplete: {
    fileType: FileType;
    direction: FileTransferDirection;
    file: FileOrBlob;
    indirectly?: boolean;
    fileConfiguration: ExtendedFileConfiguration;
  };
  fileReceived: {
    fileType: FileType;
    file: FileOrBlob;
    indirectly?: boolean;
    fileConfiguration: ExtendedFileConfiguration;
  };
  fileSent: {
    fileType: FileType;
    file: FileOrBlob;
    indirectly?: boolean;
    fileConfiguration: ExtendedFileConfiguration;
  };
  fileBytesTransferred: { bytesTransferred: number };
}

export type FileTransferEventDispatcher = EventDispatcher<
  Device,
  FileTransferEventType,
  FileTransferEventMessages
>;
export type SendFileTransferMessagesCallback =
  SendMessagesCallback<FileTransferMessageType>;

export type SendFileCallback = (
  fileType: FileType,
  file: FileLike,
  includesHeader?: boolean,
) => Promise<boolean>;

export type OnParseFileCallback = (
  fileConfiguration: Partial<FileConfiguration>,
) => Promise<void>;

export type OnFileConfigurationCallback = (
  fileConfiguration: ExtendedFileConfiguration,
) => Promise<void>;

class FileTransferManager {
  constructor() {
    autoBind(this);
  }
  sendMessages!: SendFileTransferMessagesCallback;

  eventDispatcher!: FileTransferEventDispatcher;
  get addEventListener() {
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

  #assertValidType(type: FileType) {
    _console.assertEnumWithError(FileTypes, type);
  }
  #isValidType(type: FileType) {
    return FileTypes.includes(type);
  }
  #assertValidTypeEnum(typeEnum: number) {
    _console.assertWithError(
      typeEnum in FileTypes,
      `invalid typeEnum ${typeEnum}`,
    );
  }
  /** a type byte as [type, compressed] */
  #parseTypeByte(typeByte: number): [FileType, boolean] {
    const typeEnum = typeByte & ~FileTypeCompressedFlag;
    this.#assertValidTypeEnum(typeEnum);
    return [FileTypes[typeEnum], (typeByte & FileTypeCompressedFlag) != 0];
  }

  #assertValidStatusEnum(statusEnum: number) {
    _console.assertWithError(
      statusEnum in FileTransferStatuses,
      `invalid statusEnum ${statusEnum}`,
    );
  }
  #assertValidCommand(command: FileTransferCommand) {
    _console.assertEnumWithError(FileTransferCommands, command);
  }

  #fileTypes: FileType[] = [];
  get fileTypes() {
    return this.#fileTypes;
  }
  #compressibleFileTypes: FileType[] = [];
  /** the file types the device can receive compressed (sent compressed when that saves enough, if compressFiles) */
  get compressibleFileTypes() {
    return this.#compressibleFileTypes;
  }
  /** compress files the device can receive compressed (default true) */
  compressFiles = true;
  #parseFileTypes(dataView: DataView<ArrayBuffer>, isSending?: boolean) {
    if (isSending) {
      return;
    }
    const typeBytes = Array.from(new Uint8Array(dataView.buffer));
    const typeOf = (typeByte: number) => FileTypes[typeByte & ~FileTypeCompressedFlag];
    const fileTypes = typeBytes.map(typeOf).filter(Boolean);
    this.#fileTypes = fileTypes;
    this.#compressibleFileTypes = typeBytes
      .filter((typeByte) => typeByte & FileTypeCompressedFlag)
      .map(typeOf)
      .filter(Boolean);
    _console.log("fileTypes", fileTypes, "compressible", this.#compressibleFileTypes);
    this.#dispatchEvent("getFileTypes", {
      fileTypes: this.#fileTypes,
    });
  }

  static #MaxLength = 0; // kB
  static get MaxLength() {
    return this.#MaxLength;
  }
  #maxLength = FileTransferManager.MaxLength;
  /** kB */
  get maxLength() {
    return this.#maxLength;
  }
  #parseMaxLength(dataView: DataView<ArrayBuffer>, isSending?: boolean) {
    if (isSending) {
      return;
    }
    _console.log("parseFileMaxLength", dataView);
    const maxLength = dataView.getUint32(0, true);
    _console.log(`maxLength: ${maxLength / 1024}kB`);
    this.#updateMaxLength(maxLength);
  }
  #updateMaxLength(maxLength: number) {
    _console.log({ maxLength });
    this.#maxLength = maxLength;
    this.#dispatchEvent("maxFileLength", { maxFileLength: maxLength });
  }
  #assertValidLength(length: number) {
    _console.assertWithError(
      length <= this.maxLength,
      `file length ${(length / 1024).toFixed(1)}kB too large - must be ${(this.maxLength / 1024).toFixed(1)}kB or less`,
    );
  }
  /** ask the device for the max length (it can depend on the file type, e.g. "firmware") */
  async #requestMaxLength() {
    const promise = this.waitForEvent("maxFileLength");
    this.sendMessages([{ type: "maxFileLength" }]);
    await promise;
  }

  #type: FileType | undefined;
  get type() {
    return this.#type;
  }
  #parseType(dataView: DataView<ArrayBuffer>, isSending?: boolean) {
    if (isSending) {
      return;
    }
    _console.log("parseFileType", dataView);
    const [type, isCompressed] = this.#parseTypeByte(dataView.getUint8(0));
    this.#isCompressed = isCompressed;
    this.#updateType(type);
  }
  #isCompressed = false;
  /** whether the current file transfer is of a compressed file */
  get isCompressed() {
    return this.#isCompressed;
  }
  #updateType(type: FileType) {
    _console.log({ fileTransferType: type });
    this.#type = type;
    this.#dispatchEvent("getFileType", { fileType: type });
  }
  async #setType(newType: FileType, sendImmediately?: boolean, isCompressed = false) {
    this.#assertValidType(newType);
    if (this.type == newType && this.#isCompressed == isCompressed && !this.isClientConnectionType) {
      _console.log(`redundant type assignment ${newType}`);
      return;
    }

    let promise: Promise<any>;
    if (false) {
      promise = this.waitForEvent("getFileType");
    } else {
      const abortController = new AbortController();
      promise = new Promise<void>((resolve) => {
        this.addEventListener(
          "getFileType",
          (event) => {
            const { fileType } = event.message;
            if (fileType == newType && this.#isCompressed == isCompressed) {
              abortController.abort();
              resolve();
            } else {
              _console.log(
                `different fileType "${fileType}" - waiting for "${newType}"`,
              );
            }
          },
          { signal: abortController.signal },
        );
      });
    }

    this.sendMessages(
      [
        {
          type: "setFileType",
          data: Uint8Array.from([FileTypes.indexOf(newType) | (isCompressed ? FileTypeCompressedFlag : 0)]).buffer,
        },
      ],
      sendImmediately,
    );

    await promise;
  }

  #length = 0;
  get length() {
    return this.#length;
  }
  #parseLength(dataView: DataView<ArrayBuffer>, isSending?: boolean) {
    if (isSending) {
      return;
    }
    _console.log("parseFileLength", dataView, { isSending });
    const length = dataView.getUint32(0, true);

    this.#updateLength(length);
  }
  #updateLength(length: number) {
    _console.log(`length: ${length / 1024}kB (${length} bytes)`);
    this.#length = length;
    this.#dispatchEvent("getFileLength", { fileLength: length });
  }
  async #setLength(newLength: number, sendImmediately: boolean) {
    _console.assertTypeWithError(newLength, "number");
    this.#assertValidLength(newLength);
    _console.log("#setLength", { newLength, sendImmediately });
    if (this.length == newLength && !this.isClientConnectionType) {
      _console.log(`redundant length assignment ${newLength}`);
      return;
    }

    let promise: Promise<any>;
    if (false) {
      promise = this.waitForEvent("getFileLength");
    } else {
      const abortController = new AbortController();
      promise = new Promise<void>((resolve) => {
        this.addEventListener(
          "getFileLength",
          (event) => {
            const { fileLength } = event.message;
            if (fileLength == newLength) {
              abortController.abort();
              resolve();
            } else {
              _console.log(
                `different fileLength "${fileLength}" - waiting for "${newLength}"`,
              );
            }
          },
          { signal: abortController.signal },
        );
      });
    }

    const dataView = new DataView(new ArrayBuffer(4));
    dataView.setUint32(0, newLength, true);
    this.sendMessages(
      [{ type: "setFileLength", data: dataView.buffer }],
      sendImmediately,
    );

    await promise;
  }

  #checksum = 0;
  get checksum() {
    return this.#checksum;
  }
  #parseChecksum(dataView: DataView<ArrayBuffer>, isSending?: boolean) {
    if (isSending) {
      return;
    }
    _console.log("checksum", dataView);
    const checksum = dataView.getUint32(0, true);
    this.#updateChecksum(checksum);
  }
  #updateChecksum(checksum: number) {
    _console.log({ checksum });
    this.#checksum = checksum;
    this.#dispatchEvent("getFileChecksum", { fileChecksum: checksum });
  }
  async #setChecksum(newChecksum: number, sendImmediately: boolean) {
    _console.assertTypeWithError(newChecksum, "number");
    _console.log("#setChecksum", { newChecksum, sendImmediately });
    if (this.checksum == newChecksum && !this.isClientConnectionType) {
      _console.log(`redundant checksum assignment ${newChecksum}`);
      return;
    }

    let promise: Promise<any>;
    if (false) {
      promise = this.waitForEvent("getFileChecksum");
    } else {
      const abortController = new AbortController();
      promise = new Promise<void>((resolve) => {
        this.addEventListener(
          "getFileChecksum",
          (event) => {
            const { fileChecksum } = event.message;
            if (fileChecksum == newChecksum) {
              abortController.abort();
              resolve();
            } else {
              _console.log(
                `different fileChecksum "${fileChecksum}" - waiting for "${newChecksum}"`,
              );
            }
          },
          { signal: abortController.signal },
        );
      });
    }

    const dataView = new DataView(new ArrayBuffer(4));
    dataView.setUint32(0, newChecksum, true);
    this.sendMessages(
      [{ type: "setFileChecksum", data: dataView.buffer }],
      sendImmediately,
    );

    await promise;
  }

  async #setCommand(command: FileTransferCommand, sendImmediately?: boolean) {
    this.#assertValidCommand(command);

    let promise: Promise<any>;
    if (false) {
      promise = this.waitForEvent("fileTransferStatus");
    } else {
      const abortController = new AbortController();
      promise = new Promise<void>((resolve) => {
        this.addEventListener(
          "fileTransferStatus",
          (event) => {
            const { fileTransferStatus } = event.message;
            const expectedStatus = FileTransferCommandStatusMap[command];

            if (fileTransferStatus == expectedStatus) {
              abortController.abort();
              resolve();
            } else {
              _console.log(
                `different fileTransferStatus "${fileTransferStatus}" - waiting for "${expectedStatus}"`,
              );
            }
          },
          { signal: abortController.signal },
        );
      });
    }

    _console.log(`setting command ${command}`);
    this.sendMessages(
      [
        {
          type: "setFileTransferCommand",
          data: enumToArrayBuffer(FileTransferCommands, command),
        },
      ],
      sendImmediately,
    );

    await promise;
  }
  #parseFileTransferCommand(dataView: DataView<ArrayBuffer>) {
    _console.log("parseFileTransferCommand", dataView);
    const commandEnum = dataView.getUint8(0);
    const command = FileTransferCommands[commandEnum];
    _console.assertEnumWithError(FileTransferCommands, command);
    _console.log({ command });
  }

  #status: FileTransferStatus = "idle";
  get status() {
    return this.#status;
  }
  #parseStatus(dataView: DataView<ArrayBuffer>, isSending?: boolean) {
    if (isSending) {
      return;
    }
    _console.log("parseFileTransferStatus", dataView);
    const statusEnum = dataView.getUint8(0);
    this.#assertValidStatusEnum(statusEnum);
    const status = FileTransferStatuses[statusEnum];
    this.#updateStatus(status);
  }
  #updateStatus(status: FileTransferStatus) {
    _console.log({ status });
    this.#status = status;
    this.#receivedBlocks.length = 0;
    this.#isCancelling = false;
    this.#buffer = undefined;
    this.#bytesTransferred = 0;
    this.#dispatchEvent("fileTransferStatus", {
      fileTransferStatus: status,
      fileType: this.type!,
    });
    if (this.#isRequestingReceive && this.status != "receiving") {
      this.#isRequestingReceive = false;
    }
    if (this.status == "receiving" && this.type == "cameraImage") {
      this.#isRequestingReceive = true;
    }
  }
  #assertIsIdle() {
    _console.assertWithError(this.#status == "idle", "status is not idle");
  }
  #assertIsNotIdle() {
    _console.assertWithError(this.#status != "idle", "status is idle");
  }

  // BLOCK

  #receivedBlocks: ArrayBuffer[] = [];
  async #parseFileBlock(dataView: DataView<ArrayBuffer>, isSending?: boolean) {
    _console.log("parseFileBlock", dataView, { isSending });

    if (this.#receivedBlocks.length == 0) {
      if (this.isClientConnectionType) {
        const headerLength = dataView.getUint16(0, true);
        _console.log({ headerLength });
        this.#headerLength = headerLength;
      } else {
        this.#receivedBlocks.push(emptyHeaderDataView.buffer);
        this.#headerLength = emptyHeaderDataView.byteLength;
      }
    }

    this.#receivedBlocks.push(dataView.buffer);

    let bytesReceived = this.#receivedBlocks.reduce(
      (sum, arrayBuffer) => (sum += arrayBuffer.byteLength),
      0,
    );
    if (!this.isClientConnectionType) {
      bytesReceived -= emptyHeaderDataView.byteLength;
    }
    this.#bytesTransferred = bytesReceived;

    const length = this.isClientConnectionType
      ? this.#length + this.#headerLength!
      : this.#length;
    const progress = bytesReceived / length;

    _console.log(
      `received ${bytesReceived}/${length}} bytes (${progress * 100}%) - ${
        length - bytesReceived
      } bytes remaining`,
    );

    const direction: FileTransferDirection = "receiving";
    const indirectly = !this.#isRequestingReceive;
    const fileType = this.type!;
    let file: FileOrBlob | undefined;
    const isComplete = progress == 1;
    _console.log({ isComplete });

    let buffer: ArrayBuffer | undefined;
    let fileConfiguration: BaseExtendedFileConfiguration | undefined;
    if (isComplete) {
      buffer = concatenateArrayBuffers(this.#receivedBlocks);
      file = this.#createFile(buffer);
      _console.assertWithError(file, "file not created");
      _console.log("received file", file);

      file = file!;
      buffer = buffer!;
      const checksum = this.#checksum;
      fileConfiguration = {
        fileType,
        file,
        buffer,
        indirectly,
        checksum,
        length: this.#length,
        direction,
      };
      this.fileConfigurations.push(
        fileConfiguration as ExtendedFileConfiguration,
      );
    }

    this.#dispatchEvent("fileTransferProgress", {
      progress,
      fileType,
      direction,
      bytesTransferred: this.#bytesTransferred,
      isComplete,
      file,
      fileConfiguration: fileConfiguration as ExtendedFileConfiguration,
      indirectly,
    });
    this.#dispatchEvent("getFileBlock", { fileTransferBlock: dataView });

    if (isComplete) {
      this.onFileConfiguration(fileConfiguration as ExtendedFileConfiguration);
    } else {
      if (
        this.#isRequestingReceive ||
        (this.isClientConnectionType && !isSending)
      ) {
        const dataView = new DataView(new ArrayBuffer(4));
        dataView.setUint32(0, bytesReceived, true);
        _console.log("sending fileBytesTransferred", { bytesReceived });
        await this.sendMessages([
          { type: "fileBytesTransferred", data: dataView.buffer },
        ]);
      } else {
        _console.log("not sending fileBytesTransferred (not requesting)");
      }
    }
  }

  parseMessage(
    messageType: FileTransferMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    _console.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "getFileTypes":
        this.#parseFileTypes(dataView, isSending);
        break;
      case "maxFileLength":
        this.#parseMaxLength(dataView, isSending);
        break;
      case "getFileType":
      case "setFileType":
        this.#parseType(dataView, isSending);
        break;
      case "getFileLength":
      case "setFileLength":
        this.#parseLength(dataView, isSending);
        break;
      case "getFileChecksum":
      case "setFileChecksum":
        this.#parseChecksum(dataView, isSending);
        break;
      case "fileTransferStatus":
        this.#parseStatus(dataView, isSending);
        break;
      case "getFileBlock":
        this.#parseFileBlock(dataView, isSending);
        break;
      case "fileBytesTransferred":
        this.#parseBytesTransferred(dataView, isSending);
        break;
      case "setFileBlock":
        this.#parseSentFileBlock(dataView, isSending);
        break;
      case "setFileTransferCommand":
        this.#parseFileTransferCommand(dataView);
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }

  #file: FileOrBlob | undefined;
  async send(type: FileType, file: FileLike, includesHeader?: boolean) {
    _console.log("send", { type, includesHeader }, file);
    if (true) {
      this.#assertIsIdle();
      this.#assertValidType(type);
    } else {
      if (this.status != "idle") {
        _console.warn(`cannot send file - status is ${this.status}`);
        return false;
      }
      if (!this.#isValidType(type)) {
        _console.warn(`invalid fileType ${type}`);
        return false;
      }
    }

    let fileBufferWithHeader = await getFileBuffer(file);
    let fileBuffer: ArrayBuffer;
    let headerLength: number;
    if (includesHeader) {
      const fileDataView = new DataView(fileBufferWithHeader);

      let offset = 0;
      headerLength = fileDataView.getUint16(offset, true);
      _console.log({ headerLength });
      // offset += 2; // headerLength includes "headerLength" itself

      offset += headerLength;
      fileBuffer = fileBufferWithHeader.slice(offset);
    } else {
      headerLength = 2;
      fileBuffer = fileBufferWithHeader;
      fileBufferWithHeader = concatenateArrayBuffers(
        emptyHeaderDataView.buffer,
        fileBuffer,
      );
    }
    this.#headerLength = headerLength;

    _console.log({
      fileBufferWithHeader,
      fileBuffer,
    });

    // compressed, if the device takes this type compressed and it saves enough. Only by whatever sends to the device
    // itself (a client sending through a server sends it as is, and the server compresses it). The length and
    // checksum are of what's sent; the file kept here (for events and other clients) stays as it was
    let isCompressed = false;
    let sentBuffer = fileBuffer;
    if (this.compressFiles && !this.isClientConnectionType && this.#compressibleFileTypes.includes(type)) {
      const compressed = compressLz4Frame(new Uint8Array(fileBuffer));
      if (compressed.byteLength <= fileBuffer.byteLength * (1 - minCompressionSaving)) {
        isCompressed = true;
        sentBuffer = compressed.buffer as ArrayBuffer;
        _console.log(`compressed ${type} file: ${fileBuffer.byteLength} -> ${compressed.byteLength} bytes`);
      }
    }

    const fileLength = sentBuffer.byteLength;
    const checksum = crc32(sentBuffer);
    _console.log({ checksum, fileLength, isCompressed });
    if ((type != this.type || isCompressed != this.#isCompressed) && !this.isClientConnectionType) {
      // the max length depends on the type (e.g. "firmware" is limited by the OTA partition, not the file buffer)
      await this.#setType(type, undefined, isCompressed);
      await this.#requestMaxLength();
    }
    this.#assertValidLength(fileLength);

    if (type != this.type) {
      _console.log("different fileTypes - sending");
    } else if (fileLength != this.length) {
      _console.log("different fileLengths - sending");
    } else if (checksum != this.checksum) {
      _console.log("different fileChecksums - sending");
    } else {
      _console.log("attempted sending similar file");
      // return false;
    }

    const promises: Promise<any>[] = [];

    this.#pendingBufferWithHeader = fileBufferWithHeader;
    // (the file's own checksum: the transfer's is of what's sent, which may be compressed)
    this.#pendingBufferChecksum = crc32(fileBuffer);

    promises.push(this.#setType(type, false, isCompressed));
    promises.push(this.#setLength(fileLength, false));
    promises.push(this.#setChecksum(checksum, false));
    promises.push(this.#setCommand("startSend", false));
    promises.push(this.waitForEvent("fileTransferStatus"));

    this.sendMessages();

    await Promise.all(promises);

    if (this.#pendingBufferWithHeader != fileBufferWithHeader) {
      _console.log("file uploaded early - exiting");
      return;
    }

    this.#pendingBufferWithHeader = undefined;

    if (this.#status != "sending") {
      _console.log(`status is not "sending" - not gonna send file`);
      return false;
    }

    if (this.#buffer) {
      _console.log("existing buffer");
      await this.cancel();
      return false;
    }
    if (this.#length != fileLength) {
      _console.log(
        `wrong fileLength - expected ${fileLength}, got ${this.#length}`,
      );
      await this.cancel();
      return false;
    }
    if (this.#checksum != checksum) {
      _console.log(
        `wrong checksum - expected ${checksum}, got ${this.#checksum}`,
      );
      await this.cancel();
      return false;
    }

    this.#file = this.#createFile(fileBufferWithHeader, crc32(fileBuffer));

    await this.#send(
      this.isClientConnectionType ? fileBufferWithHeader : sentBuffer,
      fileBufferWithHeader,
    );

    return true;
  }

  /**
   * Send a firmware image (e.g. an ESP32 app .bin) as a "firmware" file. The device writes it straight to its OTA
   * partition, and only acknowledges the last block once it has verified the image and set it to boot - so the
   * transfer going back to "idle" before it completes means the device rejected it. Resolves once it's accepted
   * (the device then restarts into it). Pass a signal that aborts on disconnection.
   */
  sendFirmware(
    file: FileLike,
    options: { onProgress?: (progress: number) => void; signal?: AbortSignal } = {},
  ) {
    const { onProgress, signal } = options;
    return new Promise<void>((resolve, reject) => {
      const abortController = new AbortController();
      const listenerOptions = { signal: abortController.signal };
      let didStart = false;
      let isComplete = false;
      let isDone = false;
      let completeTimeoutId: ReturnType<typeof setTimeout> | undefined;
      const finish = (error?: Error) => {
        if (isDone) {
          return;
        }
        isDone = true;
        clearTimeout(completeTimeoutId);
        abortController.abort();
        signal?.removeEventListener("abort", onAbort);
        if (error) {
          reject(error);
        } else {
          resolve();
        }
      };
      const rejectedError = () =>
        Error(
          "the device rejected the firmware (wrong chip, not an app image, too big for its OTA partition, or it failed verification) - its logs say why",
        );
      const onAbort = () =>
        finish(Error("firmware upload interrupted (disconnected)"));
      if (signal?.aborted) {
        onAbort();
        return;
      }
      signal?.addEventListener("abort", onAbort);

      this.addEventListener(
        "fileTransferProgress",
        (event) => {
          const { fileType, direction, progress } = event.message;
          if (fileType != "firmware" || direction != "sending") {
            return;
          }
          onProgress?.(progress);
          if (event.message.isComplete) {
            // accepted - finish once the status is back to idle (it's sent right after), so another transfer can start
            isComplete = true;
            if (this.status == "idle") {
              finish();
            } else {
              completeTimeoutId = setTimeout(() => finish(), 2000);
            }
          }
        },
        listenerOptions,
      );
      this.addEventListener(
        "fileTransferStatus",
        (event) => {
          const { fileTransferStatus } = event.message;
          if (fileTransferStatus == "sending") {
            didStart = true;
          } else if (fileTransferStatus == "idle" && didStart) {
            // idle after the last block was acknowledged: done. Before that: the device rejected it
            finish(isComplete ? undefined : rejectedError());
          }
        },
        listenerOptions,
      );

      this.send("firmware", file).then(
        (didSend) => {
          if (didSend === false) {
            finish(rejectedError());
          }
        },
        (error) => finish(error),
      );
    });
  }

  #pendingBufferWithHeader?: ArrayBuffer;
  #pendingBufferChecksum?: number;
  get pendingBufferWithHeader() {
    return this.#pendingBufferWithHeader;
  }
  onFileConfiguration!: OnFileConfigurationCallback;
  async onParseFile<T extends FileConfiguration>(
    partialFileConfiguration: Partial<T>,
  ) {
    _console.log("onParseFile", partialFileConfiguration);
    _console.assertWithError(
      this.#type == partialFileConfiguration.fileType,
      `wrong fileType - expected "${this.#type}", received "${partialFileConfiguration.fileType}"`,
    );

    // TODO: - replace files (e.g. 2 spriteSheets with the same name or spriteSheetIndex)

    let fileConfiguration = this.getCurrentFileConfiguration();

    if (fileConfiguration) {
      _console.log("fileConfiguration - assigning", partialFileConfiguration);
      Object.assign(fileConfiguration, partialFileConfiguration);
    } else {
      _console.log("no fileConfiguration - checking #pendingBufferWithHeader");
      if (!this.#pendingBufferWithHeader) {
        _console.log("no pendingBuffer - skipping");
        return;
      }

      const file = this.#createFile(this.#pendingBufferWithHeader, this.#pendingBufferChecksum);
      const buffer = this.#pendingBufferWithHeader;
      this.#pendingBufferWithHeader = undefined;
      if (!file) {
        _console.error("no file defined");
        return;
      }

      const fileType = partialFileConfiguration.fileType!;
      const indirectly = false;

      // @ts-expect-error
      fileConfiguration = {
        ...partialFileConfiguration,
        fileType,
        file,
        length: this.#length,
        checksum: this.#checksum,
        indirectly,
        buffer,
        direction: "sending",
      };
      this.fileConfigurations.push(fileConfiguration!);
    }
    fileConfiguration = fileConfiguration!;

    switch (fileConfiguration.fileType) {
      case "cameraImage":
      case "tflite":
      case "spriteSheet":
        for (let i = this.fileConfigurations.length - 1; i >= 0; i--) {
          const _fileConfiguration = this.fileConfigurations[i];

          if (_fileConfiguration.fileType != fileConfiguration.fileType) {
            continue;
          }
          if (_fileConfiguration == fileConfiguration) {
            continue;
          }

          let remove = false;
          switch (fileConfiguration.fileType) {
            case "cameraImage":
              remove = true;
              break;
            case "tflite":
              remove = true;
              break;
            case "spriteSheet":
              remove =
                fileConfiguration.spriteSheet.name ==
                (_fileConfiguration as DisplaySpriteSheetFileConfiguration)
                  .spriteSheet.name;
              break;
          }

          if (remove) {
            _console.log("removing fileConfiguration", _fileConfiguration);
            _fileConfiguration.removed = true;
            this.fileConfigurations.splice(i, 1);
          }
        }
        break;
    }

    const { indirectly, fileType, file } = fileConfiguration!;
    _console.log("onParseFile", {
      fileConfiguration,
      indirectly,
    });
    const { direction } = fileConfiguration;
    this.#dispatchEvent("fileTransferComplete", {
      direction,
      fileType,
      file,
      indirectly,
      fileConfiguration,
    });
    if (direction == "receiving") {
      this.#dispatchEvent("fileReceived", {
        fileType,
        file,
        indirectly,
        fileConfiguration,
      });
    } else {
      this.#dispatchEvent("fileSent", {
        fileType,
        file,
        indirectly,
        fileConfiguration,
      });
    }
  }

  #buffer?: ArrayBuffer;
  #bufferWithHeader?: ArrayBuffer;
  #bytesTransferred = 0;
  get bytesTransferred() {
    return this.#bytesTransferred;
  }
  async #send(buffer: ArrayBuffer, bufferWithHeader: ArrayBuffer) {
    this.#buffer = buffer;
    this.#bufferWithHeader = bufferWithHeader;
    _console.log("#buffer", this.#buffer);
    return this.#sendBlock();
  }

  mtu!: number;
  async #sendBlock(): Promise<void> {
    if (this.status != "sending") {
      return;
    }
    if (this.#isCancelling) {
      _console.error("not sending block - busy cancelling");
      return;
    }
    if (!this.#buffer) {
      _console.log("can't send block - no buffer defined");
      return;
    }

    const buffer = this.#buffer;
    let offset = this.#bytesTransferred;

    _console.log("sending block", { buffer, offset, mtu: this.mtu });

    const slicedBuffer = buffer.slice(offset, offset + (this.mtu - 3 - 3));
    _console.log("slicedBuffer", slicedBuffer);
    const bytesLeft = buffer.byteLength - offset;

    const progress = 1 - bytesLeft / buffer.byteLength;
    _console.log(
      `sending bytes ${offset}-${offset + slicedBuffer.byteLength} of ${
        buffer.byteLength
      } bytes (currently ${progress * 100}%)`,
    );
    const isComplete = progress == 1;
    const fileType = this.type!;

    const file = this.#file!;
    const direction: FileTransferDirection = "sending";
    let fileConfiguration: BaseExtendedFileConfiguration | undefined;
    if (isComplete) {
      _console.log("finished sending buffer");

      fileConfiguration = {
        file,
        fileType,
        length: this.#length,
        checksum: this.#checksum,
        buffer: this.#bufferWithHeader!,
        direction,
      };
      _console.log("sent file directly", fileConfiguration);
      // don't hold on to firmware images (they're megabytes)
      if (fileType != "firmware") {
        this.fileConfigurations.push(
          fileConfiguration as ExtendedFileConfiguration,
        );
      }
    }

    this.#dispatchEvent("fileTransferProgress", {
      progress,
      fileType,
      direction,
      bytesTransferred: this.#bytesTransferred,
      isComplete,
      fileConfiguration: fileConfiguration as ExtendedFileConfiguration,
      file: isComplete ? file : undefined,
    });

    if (!isComplete) {
      this.#bytesTransferred = offset + slicedBuffer.byteLength;
      await this.sendMessages([{ type: "setFileBlock", data: slicedBuffer }]);
    }
  }

  /** a file of a buffer (header + data), if the data matches the checksum (default: the transfer's) */
  #createFile(buffer: ArrayBuffer, expectedChecksum = this.#checksum) {
    let fileName = new Date().toLocaleString();
    // file has a header now, so we won't use this
    if (false) {
      switch (this.type) {
        case "tflite":
          fileName += ".tflite";
          break;
        case "cameraImage":
          fileName += ".tflite";
          break;
        case "wifiServerCert":
          fileName += "_server.crt";
          break;
        case "wifiServerKey":
          fileName += "_server.key";
          break;
      }
    }

    let file: FileOrBlob;
    if (typeof File !== "undefined") {
      file = new File([buffer], fileName);
    } else {
      file = new Blob([buffer]);
    }

    const headerLength = new DataView(buffer).getUint16(0, true);
    const arrayBufferWithHeader = buffer;
    const arrayBuffer = arrayBufferWithHeader.slice(headerLength);
    const checksum = crc32(arrayBuffer);
    _console.log({
      arrayBufferWithHeader,
      arrayBuffer,
      checksum,
      headerLength,
    });

    if (checksum != expectedChecksum) {
      _console.error(
        `wrong checksum - expected ${expectedChecksum}, got ${checksum}`,
      );
      return;
    }
    _console.log("created file", file);
    return file;
  }

  #indirectSentBlocks: DataView<ArrayBuffer>[] = [];
  get indirectSentBlocks() {
    return this.#indirectSentBlocks;
  }
  fileConfigurations: ExtendedFileConfiguration[] = [];
  getCurrentFileConfiguration() {
    const currentFileConfiguration = this.fileConfigurations.find(
      ({ fileType, checksum, length }) => {
        return (
          fileType == this.type &&
          checksum == this.checksum &&
          length == this.length
        );
      },
    );
    _console.log(
      "currentFileConfiguration",
      currentFileConfiguration,
      this.fileConfigurations,
    );
    return currentFileConfiguration;
  }
  #headerLength?: number;
  get headerLength() {
    return this.#headerLength;
  }
  async #parseSentFileBlock(
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    _console.log("parseFileBlock", dataView, { isSending });
    if (!isSending) {
      return;
    }

    if (this.#indirectSentBlocks.length == 0) {
      const headerLength = dataView.getUint16(0, true);
      _console.log({ headerLength });
      this.#headerLength = headerLength;
    }

    this.#indirectSentBlocks.push(dataView);

    const bytesReceived = this.#indirectSentBlocks.reduce(
      (sum, dataView) => (sum += dataView.byteLength),
      0,
    );
    this.#bytesTransferred = bytesReceived;
    const lengthPlusHeader = this.#length + (this.headerLength ?? 0);
    const progress = bytesReceived / lengthPlusHeader;
    const isComplete = progress == 1;

    _console.log(
      `sent ${bytesReceived}/${lengthPlusHeader} bytes indirectly (${progress * 100}%) - ${
        lengthPlusHeader - bytesReceived
      } bytes remaining`,
    );

    let file: FileOrBlob | undefined;
    const fileType = this.type!;
    const indirectly = true;

    const bufferWithHeader = concatenateArrayBuffers(
      this.#indirectSentBlocks.map((dataView) => dataView.buffer),
    );

    if (isComplete) {
      file = this.#createFile(bufferWithHeader);
      _console.assertWithError(file, "file not created");
      _console.log("file transfer complete", file);
    }

    const direction: FileTransferDirection = "sending";

    let fileConfiguration: BaseExtendedFileConfiguration | undefined;
    if (isComplete) {
      this.#indirectSentBlocks.length = 0;
      file = file!;

      fileConfiguration = {
        file,
        fileType,
        length: this.#length,
        checksum: this.#checksum,
        indirectly,
        buffer: bufferWithHeader,
        direction,
      };
      const currentSentFileConfiguration = this.getCurrentFileConfiguration();
      if (currentSentFileConfiguration) {
        _console.log(
          "replacing currentSentFileConfiguration...",
          currentSentFileConfiguration,
        );
        this.fileConfigurations.splice(
          this.fileConfigurations.indexOf(currentSentFileConfiguration),
          1,
        );
      }
      this.fileConfigurations.push(
        fileConfiguration as ExtendedFileConfiguration,
      );
      _console.log("sent file indirectly", fileConfiguration);
    }

    this.#dispatchEvent("fileTransferProgress", {
      isComplete,
      progress,
      fileType,
      direction,
      bytesTransferred: this.#bytesTransferred,
      indirectly,
      file,
      fileConfiguration: fileConfiguration as ExtendedFileConfiguration,
    });
    this.#dispatchEvent("setFileBlock", { fileTransferBlock: dataView });
  }

  async #parseBytesTransferred(
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    _console.log("parseBytesTransferred", dataView);
    const bytesTransferred = dataView.getUint32(0, true);
    _console.log({ bytesTransferred });
    this.#dispatchEvent("fileBytesTransferred", { bytesTransferred });
    if (isSending) {
      _console.log("skipping parseBytesTransferred (isSending)");
      return;
    }
    // if (bytesTransferred == this.#bytesTransferred) {
    //   _console.log("finished");
    //   this.#sendBlock();
    //   return;
    // }
    if (this.status != "sending") {
      _console.log(
        "skipping parseBytesTransferred (not currently sending file)",
      );
      return;
    }
    if (!this.#buffer) {
      _console.log("skipping parseBytesTransferred (no buffer defined)");
      return;
    }
    if (this.#bytesTransferred != bytesTransferred) {
      _console.error(
        `bytesTransferred are not equal - got ${bytesTransferred}, expected ${
          this.#bytesTransferred
        }`,
      );
      this.cancel();
      return;
    }
    this.#sendBlock();
  }

  #isRequestingReceive = false;
  async receive(type: FileType) {
    this.#assertIsIdle();

    this.#assertValidType(type);

    // TODO: - return false if failed

    this.#isRequestingReceive = true;
    await this.#setType(type);
    await this.#setCommand("startReceive");
    return true;
  }

  #isCancelling = false;
  async cancel() {
    this.#assertIsNotIdle();
    _console.log("cancelling file transfer...");
    this.#isCancelling = true;
    await this.#setCommand("cancel");
  }

  requestRequiredInformation() {
    _console.log("requesting required fileTransfer information");
    const messages = RequiredFileTransferMessageTypes.map((messageType) => ({
      type: messageType,
    }));
    this.sendMessages(messages, false);
  }

  clear() {
    this.#receivedBlocks.length = 0;
    this.#indirectSentBlocks.length = 0;
    this.fileConfigurations.length = 0;
    this.#isCancelling = false;
    this.#buffer = undefined;
    this.#bufferWithHeader = undefined;
    this.#bytesTransferred = 0;
    this.#checksum = 0;
    this.#fileTypes.length = 0;
    this.#type = undefined;
    this.#length = 0;
    this.#checksum = 0;
    this.#status = "idle";
    // @ts-expect-error
    this.mtu = undefined;
    this.#file = undefined;
    this.#isRequestingReceive = false;
    this.#headerLength = undefined;
    this.#pendingBufferWithHeader = undefined;
  }

  connectionType?: ConnectionType;
  get isClientConnectionType() {
    return this.connectionType == "client";
  }
}

export default FileTransferManager;
