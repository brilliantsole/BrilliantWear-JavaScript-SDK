import { createLogger } from "./utils/Logger.ts";
import { MessageHeaderLength } from "./utils/MessageIds.ts";
import { crc32 } from "./utils/checksum.ts";
import {
  concatenateArrayBuffers,
  getFileBuffer,
} from "./utils/ArrayBufferUtils.ts";
import { FileLike } from "./utils/ArrayBufferUtils.ts";
import Device from "./Device.ts";
import { SendMessagesCallback } from "./DeviceMessages.ts";
import EventDispatcher from "./utils/EventDispatcher.ts";
import autoBind from "auto-bind";
import { ConnectionType } from "./connection/BaseConnectionManager.ts";
import { enumToArrayBuffer, parseTypeLengthValues } from "./utils/ParseUtils.ts";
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
} from "./WifiManager.ts";

const logger = createLogger("FileTransferManager", { log: false });

const emptyHeaderDataView = new DataView(new ArrayBuffer(2));

/** compress a file only if that saves at least this much (else it's sent as is) */
const minCompressionSaving = 0.1;
emptyHeaderDataView.setUint16(0, 2, true);
export { emptyHeaderDataView };

export const FileTransferMessageTypes = [
  "getFileTransferInformation",
  "getFileTransferConfiguration",
  "setFileTransferConfiguration",
  "fileTransferCommand",
  "fileTransferStatus",
  "getFileBlock",
  "setFileBlock",
  "fileBytesTransferred",
] as const;
export type FileTransferMessageType = (typeof FileTransferMessageTypes)[number];

/** how a file is sent: "lz4" is an LZ4 frame (storing its size) of the file */
export const FileCompressions = ["none", "lz4"] as const;
export type FileCompression = (typeof FileCompressions)[number];

/**
 * A file transfer's configuration, set in one message before a transfer starts (and sent by the device before it
 * sends a file). Its length and checksum (CRC-32) are of the bytes transferred, so of the compressed file if compressed
 */
export interface FileTransferConfiguration {
  fileType: FileType;
  compression: FileCompression;
  length: number;
  checksum: number;
}
/** a file transfer configuration message's types, in wire order ([type u8][length u8][value]) */
export const FileTransferConfigurationTypes = [
  "fileType", // u8
  "compression", // u8
  "length", // u32
  "checksum", // u32
] as const;
export type FileTransferConfigurationType =
  (typeof FileTransferConfigurationTypes)[number];

/**
 * a file transfer information message's types ([type u8][length u8][value]): "maxLength" (u32 bytes), and a
 * "fileType" entry per file type the device takes ([fileType u8][compression u8...], the compressions it can take it in)
 */
/** a file transfer configuration message (the given settings only) */
export function serializeFileTransferConfiguration(
configuration: Partial<FileTransferConfiguration>,
) {
  const bytes: number[] = [];
  const add = (type: FileTransferConfigurationType, value: number[]) => {
    bytes.push(FileTransferConfigurationTypes.indexOf(type), value.length, ...value);
  };
  const u32 = (value: number) => [
    value & 0xff,
    (value >>> 8) & 0xff,
    (value >>> 16) & 0xff,
    (value >>> 24) & 0xff,
  ];
  const { fileType, compression, length, checksum } = configuration;
  if (fileType != undefined) {
    add("fileType", [FileTypes.indexOf(fileType)]);
  }
  if (compression != undefined) {
    add("compression", [FileCompressions.indexOf(compression)]);
  }
  if (length != undefined) {
    add("length", u32(length));
  }
  if (checksum != undefined) {
    add("checksum", u32(checksum));
  }
  return Uint8Array.from(bytes).buffer;
}
export const FileTransferInformationTypes
 = ["maxLength", "fileType"] as const;
export type FileTransferInformationType =
  (typeof FileTransferInformationTypes)[number];

export const FileTypes = [
  "tflite",
  "spriteSheet",
  "cameraImage",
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
  "fileTransferInformation",
  "fileTransferConfiguration",
  "fileTransferStatus",
  "fileBlockReceived",
  "fileBlockSent",
  "fileBytesTransferred",
  "fileTransferProgress",
  "fileTransferComplete",
  "fileReceived",
  "fileSent",
  "fileTransferCancelled",
] as const;
export type FileTransferEventType = (typeof FileTransferEventTypes)[number];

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
;

export type ExtendedFileConfiguration =
  | ExtendedTfliteFileConfiguration
  | ExtendedDisplaySpriteSheetFileConfiguration
  | ExtendedCameraImageFileConfiguration
;

export interface FileTransferInformation {
  fileTypes: FileType[];
  fileTypeCompressions: FileTypeCompressions;
  maxFileLength: number;
}

export interface FileTransferEventMessages {
  fileTransferInformation: {
    fileTransferInformation: FileTransferInformation;
    fileTypes: FileType[];
    fileTypeCompressions: FileTypeCompressions;
    maxFileLength: number;
  };
  fileTransferConfiguration: {
    fileTransferConfiguration: FileTransferConfiguration;
  };
  fileTransferStatus: {
    fileType: FileType;
    fileTransferStatus: FileTransferStatus;
  };
  fileBlockReceived: { fileTransferBlock: DataView };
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
  /** a transfer stopped by cancel() (the device went back to "idle") */
  fileTransferCancelled: { fileType: FileType };
}

/** the compressions the device can take each of its file types in */
export type FileTypeCompressions = Partial<Record<FileType, FileCompression[]>>;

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
    logger.assertEnumWithError(FileTypes, type);
  }
  #isValidType(type: FileType) {
    return FileTypes.includes(type);
  }
  #assertValidTypeEnum(typeEnum: number) {
    logger.assertWithError(
      typeEnum in FileTypes,
      `invalid typeEnum ${typeEnum}`,
    );
  }

  #assertValidStatusEnum(statusEnum: number) {
    logger.assertWithError(
      statusEnum in FileTransferStatuses,
      `invalid statusEnum ${statusEnum}`,
    );
  }
  #assertValidCommand(command: FileTransferCommand) {
    logger.assertEnumWithError(FileTransferCommands, command);
  }

  // INFORMATION

  #fileTypeCompressions: FileTypeCompressions = {};
  /** the compressions the device can take each of its file types in (e.g. { spriteSheet: ["none", "lz4"] }) */
  get fileTypeCompressions(): Readonly<FileTypeCompressions> {
    return this.#fileTypeCompressions;
  }
  #fileTypes: FileType[] = [];
  /** the file types the device takes */
  get fileTypes() {
    return this.#fileTypes;
  }
  /** the file types, their compressions and the maximum file length, together */
  get information(): FileTransferInformation {
    return {
      fileTypes: this.#fileTypes,
      fileTypeCompressions: this.#fileTypeCompressions,
      maxFileLength: this.#maxLength,
    };
  }
  /** compress files the device can take compressed, when that saves enough (default true) */
  compressFiles = true;

  static #MaxLength = 0; // kB
  static get MaxLength() {
    return this.#MaxLength;
  }
  #maxLength = FileTransferManager.MaxLength;
  /** the largest file the device takes (bytes) */
  get maxLength() {
    return this.#maxLength;
  }
  /** (a partial message adds to what's known: a "fileType" entry replaces that type's compressions) */
  #parseInformation(dataView: DataView<ArrayBuffer>, isSending?: boolean) {
    if (isSending) {
      return;
    }
    logger.log("parseFileTransferInformation", dataView);
    parseTypeLengthValues(
      dataView,
      FileTransferInformationTypes,
      (type, value) => {
        switch (type) {
          case "maxLength":
            if (value.byteLength >= 4) {
              this.#maxLength = value.getUint32(0, true);
            }
            break;
          case "fileType":
            {
              if (value.byteLength < 1) {
                break;
              }
              const fileType = FileTypes[value.getUint8(0)];
              if (!fileType) {
                logger.log(`skipping unknown fileType ${value.getUint8(0)}`);
                break;
              }
              const compressions: FileCompression[] = [];
              for (let i = 1; i < value.byteLength; i++) {
                const compression = FileCompressions[value.getUint8(i)];
                if (compression && !compressions.includes(compression)) {
                  compressions.push(compression);
                }
              }
              if (compressions.length == 0) {
                compressions.push("none");
              }
              this.#fileTypeCompressions[fileType] = compressions;
            }
            break;
        }
      },
    );
    this.#fileTypes = FileTypes.filter(
      (fileType) => fileType in this.#fileTypeCompressions,
    );
    logger.log({
      maxLength: this.#maxLength,
      fileTypeCompressions: this.#fileTypeCompressions,
    });
    this.#dispatchEvent("fileTransferInformation", {
      fileTransferInformation: this.information,
      fileTypes: this.#fileTypes,
      fileTypeCompressions: this.#fileTypeCompressions,
      maxFileLength: this.#maxLength,
    });
  }
  /** the whole information as one "getFileTransferInformation" message (e.g. for a server's new client) */
  serializeInformation() {
    const bytes: number[] = [];
    const maxLength = this.#maxLength;
    bytes.push(FileTransferInformationTypes.indexOf("maxLength"), 4);
    bytes.push(
      maxLength & 0xff,
      (maxLength >>> 8) & 0xff,
      (maxLength >>> 16) & 0xff,
      (maxLength >>> 24) & 0xff,
    );
    this.#fileTypes.forEach((fileType) => {
      const compressions = this.#fileTypeCompressions[fileType] ?? ["none"];
      bytes.push(
        FileTransferInformationTypes.indexOf("fileType"),
        1 + compressions.length,
        FileTypes.indexOf(fileType),
        ...compressions.map((compression) =>
          FileCompressions.indexOf(compression),
        ),
      );
    });
    return new DataView(Uint8Array.from(bytes).buffer);
  }
  /** the whole configuration as one "getFileTransferConfiguration" message (e.g. for a server's new client) */
  serializeConfiguration() {
    const { fileType, ...configuration } = this.configuration;
    return new DataView(
      serializeFileTransferConfiguration(
        fileType ? { fileType, ...configuration } : configuration,
      ),
    );
  }
  #assertValidLength(length: number) {
    logger.assertWithError(
      length <= this.maxLength,
      `file length ${(length / 1024).toFixed(1)}kB too large - must be ${(this.maxLength / 1024).toFixed(1)}kB or less`,
    );
  }

  // CONFIGURATION

  #type: FileType | undefined;
  get type() {
    return this.#type;
  }
  #compression: FileCompression = "none";
  /** how the current file transfer's file is compressed */
  get compression() {
    return this.#compression;
  }
  #length = 0;
  /** the current file transfer's length (bytes transferred) */
  get length() {
    return this.#length;
  }
  #checksum = 0;
  /** the current file transfer's checksum (of the bytes transferred) */
  get checksum() {
    return this.#checksum;
  }
  get configuration(): FileTransferConfiguration {
    return {
      fileType: this.#type!,
      compression: this.#compression,
      length: this.#length,
      checksum: this.#checksum,
    };
  }
  #parseConfiguration(dataView: DataView<ArrayBuffer>, isSending?: boolean) {
    if (isSending) {
      return;
    }
    logger.log("parseFileTransferConfiguration", dataView);
    parseTypeLengthValues(
      dataView,
      FileTransferConfigurationTypes,
      (type, value) => {
        switch (type) {
          case "fileType":
            if (value.byteLength >= 1) {
              const typeEnum = value.getUint8(0);
              this.#assertValidTypeEnum(typeEnum);
              this.#type = FileTypes[typeEnum];
            }
            break;
          case "compression":
            if (value.byteLength >= 1) {
              this.#compression =
                FileCompressions[value.getUint8(0)] ?? this.#compression;
            }
            break;
          case "length":
            if (value.byteLength >= 4) {
              this.#length = value.getUint32(0, true);
            }
            break;
          case "checksum":
            if (value.byteLength >= 4) {
              this.#checksum = value.getUint32(0, true);
            }
            break;
        }
      },
    );
    const fileTransferConfiguration = this.configuration;
    logger.log({ fileTransferConfiguration });
    this.#dispatchEvent("fileTransferConfiguration", {
      fileTransferConfiguration,
    });
  }
  /** sets the configuration (in one message), resolving with the device's reply (the configuration it now has) */
  async #setConfiguration(
    configuration: Partial<FileTransferConfiguration>,
    sendImmediately?: boolean,
  ) {
    const { fileType, compression, length } = configuration;
    if (fileType != undefined) {
      this.#assertValidType(fileType);
    }
    if (compression != undefined) {
      logger.assertEnumWithError(FileCompressions, compression);
    }
    if (length != undefined) {
      logger.assertTypeWithError(length, "number");
      this.#assertValidLength(length);
    }
    logger.log("#setConfiguration", configuration, { sendImmediately });

    const promise = this.waitForEvent("fileTransferConfiguration");
    this.sendMessages(
      [
        {
          type: "setFileTransferConfiguration",
          data: serializeFileTransferConfiguration(configuration),
        },
      ],
      sendImmediately,
    );
    const { fileTransferConfiguration } = (await promise).message;
    return fileTransferConfiguration as FileTransferConfiguration;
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
              logger.log(
                `different fileTransferStatus "${fileTransferStatus}" - waiting for "${expectedStatus}"`,
              );
            }
          },
          { signal: abortController.signal },
        );
      });
    }

    logger.log(`setting command ${command}`);
    this.sendMessages(
      [
        {
          type: "fileTransferCommand",
          data: enumToArrayBuffer(FileTransferCommands, command),
        },
      ],
      sendImmediately,
    );

    await promise;
  }
  #parseFileTransferCommand(dataView: DataView<ArrayBuffer>) {
    logger.log("parseFileTransferCommand", dataView);
    const commandEnum = dataView.getUint8(0);
    const command = FileTransferCommands[commandEnum];
    logger.assertEnumWithError(FileTransferCommands, command);
    logger.log({ command });
  }

  #status: FileTransferStatus = "idle";
  get status() {
    return this.#status;
  }
  #parseStatus(dataView: DataView<ArrayBuffer>, isSending?: boolean) {
    if (isSending) {
      return;
    }
    logger.log("parseFileTransferStatus", dataView);
    const statusEnum = dataView.getUint8(0);
    this.#assertValidStatusEnum(statusEnum);
    const status = FileTransferStatuses[statusEnum];
    this.#updateStatus(status);
  }
  #updateStatus(status: FileTransferStatus) {
    logger.log({ status });
    const wasCancelled = this.#isCancelling && status == "idle";
    this.#status = status;
    this.#receivedBlocks.length = 0;
    if (status == "idle") {
      // (a transfer relayed through a server that stopped partway - eg cancelled - leaves its blocks: the next one starts
      // over)
      this.#indirectSentBlocks.length = 0;
    }
    this.#isCancelling = false;
    this.#buffer = undefined;
    this.#bytesTransferred = 0;
    this.#dispatchEvent("fileTransferStatus", {
      fileTransferStatus: status,
      fileType: this.type!,
    });
    if (wasCancelled) {
      this.#dispatchEvent("fileTransferCancelled", { fileType: this.type! });
    }
    if (this.#isRequestingReceive && this.status != "receiving") {
      this.#isRequestingReceive = false;
    }
    if (this.status == "receiving" && this.type == "cameraImage") {
      this.#isRequestingReceive = true;
    }
  }
  #assertIsIdle() {
    logger.assertWithError(this.#status == "idle", "status is not idle");
  }
  #assertIsNotIdle() {
    logger.assertWithError(this.#status != "idle", "status is idle");
  }

  // BLOCK

  #receivedBlocks: ArrayBuffer[] = [];
  async #parseFileBlock(dataView: DataView<ArrayBuffer>, isSending?: boolean) {
    logger.log("parseFileBlock", dataView, { isSending });

    if (this.#receivedBlocks.length == 0) {
      if (this.isClientConnectionType) {
        const headerLength = dataView.getUint16(0, true);
        logger.log({ headerLength });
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

    logger.log(
      `received ${bytesReceived}/${length}} bytes (${progress * 100}%) - ${
        length - bytesReceived
      } bytes remaining`,
    );

    const direction: FileTransferDirection = "receiving";
    const indirectly = !this.#isRequestingReceive;
    const fileType = this.type!;
    let file: FileOrBlob | undefined;
    const isComplete = progress == 1;
    logger.log({ isComplete });

    let buffer: ArrayBuffer | undefined;
    let fileConfiguration: BaseExtendedFileConfiguration | undefined;
    if (isComplete) {
      buffer = concatenateArrayBuffers(this.#receivedBlocks);
      file = this.#createFile(buffer);
      logger.assertWithError(file, "file not created");
      logger.log("received file", file);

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
    this.#dispatchEvent("fileBlockReceived", { fileTransferBlock: dataView });

    if (isComplete) {
      this.onFileConfiguration(fileConfiguration as ExtendedFileConfiguration);
    } else {
      if (
        this.#isRequestingReceive ||
        (this.isClientConnectionType && !isSending)
      ) {
        const dataView = new DataView(new ArrayBuffer(4));
        dataView.setUint32(0, bytesReceived, true);
        logger.log("sending fileBytesTransferred", { bytesReceived });
        await this.sendMessages([
          { type: "fileBytesTransferred", data: dataView.buffer },
        ]);
      } else {
        logger.log("not sending fileBytesTransferred (not requesting)");
      }
    }
  }

  parseMessage(
    messageType: FileTransferMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    logger.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "getFileTransferInformation":
        this.#parseInformation(dataView, isSending);
        break;
      case "getFileTransferConfiguration":
      case "setFileTransferConfiguration":
        this.#parseConfiguration(dataView, isSending);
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
      case "fileTransferCommand":
        this.#parseFileTransferCommand(dataView);
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }

  #file: FileOrBlob | undefined;
  async send(type: FileType, file: FileLike, includesHeader?: boolean) {
    logger.log("send", { type, includesHeader }, file);
    if (true) {
      this.#assertIsIdle();
      this.#assertValidType(type);
    } else {
      if (this.status != "idle") {
        logger.warn(`cannot send file - status is ${this.status}`);
        return false;
      }
      if (!this.#isValidType(type)) {
        logger.warn(`invalid fileType ${type}`);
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
      logger.log({ headerLength });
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

    logger.log({
      fileBufferWithHeader,
      fileBuffer,
    });

    // compressed, if the device takes this type compressed and it saves enough. Only by whatever sends to the device
    // itself (a client sending through a server sends it as is, and the server compresses it). The length and
    // checksum are of what's sent; the file kept here (for events and other clients) stays as it was
    let compression: FileCompression = "none";
    let sentBuffer = fileBuffer;
    if (
      this.compressFiles &&
      !this.isClientConnectionType &&
      this.#fileTypeCompressions[type]?.includes("lz4")
    ) {
      const compressed = compressLz4Frame(new Uint8Array(fileBuffer));
      if (compressed.byteLength <= fileBuffer.byteLength * (1 - minCompressionSaving)) {
        compression = "lz4";
        sentBuffer = compressed.buffer as ArrayBuffer;
        logger.log(`compressed ${type} file: ${fileBuffer.byteLength} -> ${compressed.byteLength} bytes`);
      }
    }

    const fileLength = sentBuffer.byteLength;
    const checksum = crc32(sentBuffer);
    logger.log({ checksum, fileLength, compression });
    this.#assertValidLength(fileLength);

    if (type != this.type) {
      logger.log("different fileTypes - sending");
    } else if (fileLength != this.length) {
      logger.log("different fileLengths - sending");
    } else if (checksum != this.checksum) {
      logger.log("different fileChecksums - sending");
    } else {
      logger.log("attempted sending similar file");
      // return false;
    }

    const promises: Promise<any>[] = [];

    this.#pendingBufferWithHeader = fileBufferWithHeader;
    // (the file's own checksum: the transfer's is of what's sent, which may be compressed)
    this.#pendingBufferChecksum = crc32(fileBuffer);

    const configuration: FileTransferConfiguration = {
      fileType: type,
      compression,
      length: fileLength,
      checksum,
    };
    promises.push(this.#setConfiguration(configuration, false));
    promises.push(this.#setCommand("startSend", false));
    promises.push(this.waitForEvent("fileTransferStatus"));

    this.sendMessages();

    await Promise.all(promises);

    if (this.#pendingBufferWithHeader != fileBufferWithHeader) {
      logger.log("file uploaded early - exiting");
      return;
    }

    this.#pendingBufferWithHeader = undefined;

    if (this.#status != "sending") {
      logger.log(`status is not "sending" - not gonna send file`);
      return false;
    }

    if (this.#buffer) {
      logger.log("existing buffer");
      await this.cancel();
      return false;
    }
    const mismatch = FileTransferConfigurationTypes.find(
      (key) => this.configuration[key] != configuration[key],
    );
    if (mismatch) {
      logger.error(
        `the device didn't take the file transfer configuration - expected ${mismatch} ${configuration[mismatch]}, got ${this.configuration[mismatch]}`,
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

  #pendingBufferWithHeader?: ArrayBuffer;
  #pendingBufferChecksum?: number;
  get pendingBufferWithHeader() {
    return this.#pendingBufferWithHeader;
  }
  onFileConfiguration!: OnFileConfigurationCallback;
  /** forgets older files this one replaces: the camera image or model, or a sprite sheet with the same name */
  _removeReplacedFileConfigurations(fileConfiguration: ExtendedFileConfiguration) {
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
                fileConfiguration.spriteSheet != undefined &&
                fileConfiguration.spriteSheet.name ==
                (_fileConfiguration as DisplaySpriteSheetFileConfiguration)
                  .spriteSheet?.name;
              break;
          }

          if (remove) {
            logger.log("removing fileConfiguration", _fileConfiguration);
            _fileConfiguration.removed = true;
            this.fileConfigurations.splice(i, 1);
          }
        }
        break;
    }
  }
  async onParseFile<T extends FileConfiguration>(
    partialFileConfiguration: Partial<T>,
  ) {
    logger.log("onParseFile", partialFileConfiguration);
    logger.assertWithError(
      this.#type == partialFileConfiguration.fileType,
      `wrong fileType - expected "${this.#type}", received "${partialFileConfiguration.fileType}"`,
    );

    // TODO: - replace files (e.g. 2 spriteSheets with the same name or spriteSheetIndex)

    let fileConfiguration = this.getCurrentFileConfiguration();

    if (fileConfiguration) {
      logger.log("fileConfiguration - assigning", partialFileConfiguration);
      Object.assign(fileConfiguration, partialFileConfiguration);
    } else {
      logger.log("no fileConfiguration - checking #pendingBufferWithHeader");
      if (!this.#pendingBufferWithHeader) {
        logger.log("no pendingBuffer - skipping");
        return;
      }

      const file = this.#createFile(this.#pendingBufferWithHeader, this.#pendingBufferChecksum);
      const buffer = this.#pendingBufferWithHeader;
      this.#pendingBufferWithHeader = undefined;
      if (!file) {
        logger.error("no file defined");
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

    this._removeReplacedFileConfigurations(fileConfiguration);

    const { indirectly, fileType, file } = fileConfiguration!;
    logger.log("onParseFile", {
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
    logger.log("#buffer", this.#buffer);
    return this.#sendBlock();
  }

  mtu!: number;
  async #sendBlock(): Promise<void> {
    if (this.status != "sending") {
      return;
    }
    if (this.#isCancelling) {
      logger.log("not sending block - busy cancelling");
      return;
    }
    if (!this.#buffer) {
      logger.log("can't send block - no buffer defined");
      return;
    }

    const buffer = this.#buffer;
    let offset = this.#bytesTransferred;

    logger.log("sending block", { buffer, offset, mtu: this.mtu });

    // (minus the ATT header and the message's)
    const slicedBuffer = buffer.slice(
      offset,
      offset + (this.mtu - 3 - MessageHeaderLength),
    );
    logger.log("slicedBuffer", slicedBuffer);
    const bytesLeft = buffer.byteLength - offset;

    const progress = 1 - bytesLeft / buffer.byteLength;
    logger.log(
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
      logger.log("finished sending buffer");

      fileConfiguration = {
        file,
        fileType,
        length: this.#length,
        checksum: this.#checksum,
        buffer: this.#bufferWithHeader!,
        direction,
      };
      logger.log("sent file directly", fileConfiguration);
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
    logger.log({
      arrayBufferWithHeader,
      arrayBuffer,
      checksum,
      headerLength,
    });

    if (checksum != expectedChecksum) {
      logger.error(
        `wrong checksum - expected ${expectedChecksum}, got ${checksum}`,
      );
      return;
    }
    logger.log("created file", file);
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
    logger.log(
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
    logger.log("parseFileBlock", dataView, { isSending });
    if (!isSending) {
      return;
    }

    if (this.#indirectSentBlocks.length == 0) {
      const headerLength = dataView.getUint16(0, true);
      logger.log({ headerLength });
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

    logger.log(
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
      logger.assertWithError(file, "file not created");
      logger.log("file transfer complete", file);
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
        logger.log(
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
      logger.log("sent file indirectly", fileConfiguration);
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
    this.#dispatchEvent("fileBlockSent", { fileTransferBlock: dataView });
  }

  async #parseBytesTransferred(
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    logger.log("parseBytesTransferred", dataView);
    const bytesTransferred = dataView.getUint32(0, true);
    logger.log({ bytesTransferred });
    this.#dispatchEvent("fileBytesTransferred", { bytesTransferred });
    if (isSending) {
      logger.log("skipping parseBytesTransferred (isSending)");
      return;
    }
    // if (bytesTransferred == this.#bytesTransferred) {
    //   logger.log("finished");
    //   this.#sendBlock();
    //   return;
    // }
    if (this.status != "sending") {
      logger.log(
        "skipping parseBytesTransferred (not currently sending file)",
      );
      return;
    }
    if (!this.#buffer) {
      logger.log("skipping parseBytesTransferred (no buffer defined)");
      return;
    }
    if (this.#bytesTransferred != bytesTransferred) {
      logger.error(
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
    const promises = [
      this.#setConfiguration({ fileType: type, compression: "none" }, false),
      this.#setCommand("startReceive", false),
    ];
    this.sendMessages();
    await Promise.all(promises);
    return true;
  }

  #isCancelling = false;
  async cancel() {
    this.#assertIsNotIdle();
    logger.log("cancelling file transfer...");
    this.#isCancelling = true;
    await this.#setCommand("cancel");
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
    this.#fileTypes = [];
    this.#fileTypeCompressions = {};
    this.#maxLength = FileTransferManager.MaxLength;
    this.#type = undefined;
    this.#compression = "none";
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
