// How a server relays files between its clients and a device: a client uploading a file (to the device, or to the
// server when the device already has it), and the server sending the device's files to its clients (as they arrive,
// and to a client that joins later). BaseServer does the messaging; this keeps the state, one DeviceFileRelay per device.
import type Device from "../Device.ts";
import type { ExtendedFileConfiguration, FileType } from "../FileTransferManager.ts";
import type { ConnectionMessageType } from "../connection/BaseConnectionManager.ts";
import type { DeviceMessage } from "./ServerUtils.ts";
import type { ExtendedDisplaySpriteSheetFileConfiguration } from "../actuator/display/DisplayManager.ts";
import type { ExtendedTfliteFileConfiguration } from "../tflite/TfliteManager.ts";
import { valueToUInt8DataView } from "../utils/ArrayBufferUtils.ts";

/** creates a device message from the device's current state (BaseServer's #createDeviceMessage) */
export type CreateDeviceMessage = (device: Device, messageType: ConnectionMessageType, dataView?: DataView) => DeviceMessage;

/** what's special about each file type, for relaying it */
export interface FileTypeRelay {
  /** a client that joins later gets the device's current one (not camera images: they're only for who's there) */
  catchUp: boolean;
  /** the device's messages about the file that wait until the clients have the file itself (sent with it: see after) */
  heldBackMessageTypes: ConnectionMessageType[];
  /** what a client gets before the file (what the file is) */
  before(device: Device, fileConfiguration: ExtendedFileConfiguration, create: CreateDeviceMessage): DeviceMessage[];
  /** what a client gets after the file (what the device made of it) */
  after(device: Device, fileConfiguration: ExtendedFileConfiguration, create: CreateDeviceMessage): DeviceMessage[];
  /** the server reads a file a client uploaded through it (as the device would) */
  onUploaded?(device: Device, fileConfiguration: ExtendedFileConfiguration, isOnlyForServer: boolean): Promise<void> | void;
}

const textEncoder = new TextEncoder();

export const fileTypeRelays: Record<FileType, FileTypeRelay> = {
  tflite: {
    catchUp: true,
    // (the model's status and metadata: the device sends them after the model)
    heldBackMessageTypes: ["tfliteStatus", "getTfliteModel"],
    // (the model carries its own metadata)
    before: () => [],
    after: (device, fileConfiguration, create) => [create(device, "tfliteStatus"), create(device, "getTfliteModel")],
    onUploaded(device, fileConfiguration) {
      // @ts-expect-error (internal)
      device._tfliteManager.onFileConfiguration(fileConfiguration as ExtendedTfliteFileConfiguration);
    },
  },
  spriteSheet: {
    catchUp: true,
    heldBackMessageTypes: ["displaySpriteSheetIndex"],
    before(device, fileConfiguration, create) {
      const { spriteSheet } = fileConfiguration as ExtendedDisplaySpriteSheetFileConfiguration;
      // (the file's own name: the device's latest name may be another sheet's by now)
      const name = spriteSheet?.name;
      return [
        name
          ? create(device, "setDisplaySpriteSheetName", new DataView(textEncoder.encode(name).buffer))
          : create(device, "setDisplaySpriteSheetName"),
      ];
    },
    after(device, fileConfiguration, create) {
      const { spriteSheetIndex } = fileConfiguration as ExtendedDisplaySpriteSheetFileConfiguration;
      return [
        spriteSheetIndex == undefined
          ? create(device, "displaySpriteSheetIndex")
          : create(device, "displaySpriteSheetIndex", valueToUInt8DataView(spriteSheetIndex)),
      ];
    },
    async onUploaded(device, fileConfiguration, isOnlyForServer) {
      const spriteSheet = device.parseDisplaySpriteSheet(
        new DataView(fileConfiguration.buffer),
        device.pendingDisplaySpriteSheetName,
      );
      if (!isOnlyForServer) {
        device.displayManager.pendingSpriteSheet = spriteSheet;
      }
      await device.uploadDisplaySpriteSheet(spriteSheet);
    },
  },
  cameraImage: {
    catchUp: false,
    heldBackMessageTypes: [],
    before: () => [],
    after: () => [],
  },
};

/** the device's messages that wait for their file to reach the clients */
export const heldBackMessageTypes = new Set(
  Object.values(fileTypeRelays).flatMap((fileTypeRelay) => fileTypeRelay.heldBackMessageTypes),
);

/** a client getting one of the device's files from the server */
export interface ClientDownload {
  /** started sending it */
  initiated?: boolean;
  /** sent it all (or the client cancelled it: it's not sent again) */
  sent?: boolean;
  bytesTransferred: number;
}

/** where a client's upload is: asking the device, sending to the device, or sending to the server */
export type UploadStage =
  /** asked the device to receive it, waiting for its answer */
  | "requesting"
  /** sending it to the device */
  | "toDevice"
  /** the device already had it, so it's sent to the server only (which keeps it, for the other clients) */
  | "toServer";

export interface ClientUpload<Client> {
  client: Client;
  stage: UploadStage;
  /** aborts the upload's listeners on the device when the upload ends */
  abortController: AbortController;
}

export class DeviceFileRelay<Client> {
  constructor(readonly device: Device) {}

  // UPLOADS (one at a time: the others wait their turn)
  #upload?: ClientUpload<Client>;
  get upload() {
    return this.#upload;
  }
  /** the client uploading at this stage */
  uploader(stage: UploadStage) {
    return this.#upload?.stage == stage ? this.#upload.client : undefined;
  }
  startUpload(client: Client) {
    this.endUpload();
    this.#upload = { client, stage: "requesting", abortController: new AbortController() };
  }
  setUploadStage(stage: UploadStage) {
    if (this.#upload) {
      this.#upload.stage = stage;
    }
  }
  endUpload() {
    this.#upload?.abortController.abort();
    this.#upload = undefined;
  }
  /** what each client sent before starting its upload (its file transfer configuration...): sent when its turn comes */
  #uploadSettings: Map<Client, DeviceMessage[]> = new Map();
  addUploadSetting(client: Client, message: DeviceMessage) {
    if (!this.#uploadSettings.has(client)) {
      this.#uploadSettings.set(client, []);
    }
    this.#uploadSettings.get(client)!.push(message);
  }
  takeUploadSettings(client: Client) {
    const messages = this.#uploadSettings.get(client) ?? [];
    this.#uploadSettings.delete(client);
    return messages;
  }
  /** clients waiting to upload */
  waitingUploaders: Client[] = [];
  /**
   * After an upload: the device's messages about the file still to come (eg the sprite sheet's index) - the uploader
   * needs them before anything else is transferred, or it could take another file's for its own
   */
  awaitingAfterMessages?: {
    client: Client;
    messageTypes: Set<ConnectionMessageType>;
    timeout: ReturnType<typeof setTimeout>;
  };

  // THE DEVICE'S FILES, AND EACH CLIENT'S DOWNLOADS
  #files: Map<ExtendedFileConfiguration, Map<Client, ClientDownload>> = new Map();
  /** the device's current files (a newer one replaces an older one of its kind: see FileTransferManager.onParseFile) */
  get files() {
    for (const fileConfiguration of [...this.#files.keys()]) {
      if (fileConfiguration.removed) {
        this.#files.delete(fileConfiguration);
      }
    }
    return [...this.#files.keys()];
  }
  addFile(fileConfiguration: ExtendedFileConfiguration) {
    if (!this.#files.has(fileConfiguration)) {
      this.#files.set(fileConfiguration, new Map());
    }
    // (drops the ones it replaced)
    this.files;
  }
  hasFile(fileConfiguration: ExtendedFileConfiguration) {
    return this.#files.has(fileConfiguration);
  }
  /** a client's download of a file (created if `create`) */
  download(fileConfiguration: ExtendedFileConfiguration, client: Client, create = false) {
    const downloads = this.#files.get(fileConfiguration);
    if (!downloads) {
      return;
    }
    if (!downloads.has(client) && create) {
      downloads.set(client, { bytesTransferred: 0 });
    }
    return downloads.get(client);
  }
  /** the file being sent to a client */
  currentDownload(client: Client) {
    for (const fileConfiguration of this.files) {
      const download = this.#files.get(fileConfiguration)!.get(client);
      if (download?.initiated && !download.sent) {
        return { fileConfiguration, download };
      }
    }
  }
  /** the next file waiting to be sent to a client */
  nextDownload(client: Client) {
    for (const fileConfiguration of this.files) {
      const download = this.#files.get(fileConfiguration)!.get(client);
      if (download && !download.sent && !download.initiated) {
        return fileConfiguration;
      }
    }
  }

  /** a client left: forgets it, and says whether it was uploading (so the device's transfer is cancelled) */
  removeClient(client: Client) {
    if (this.awaitingAfterMessages?.client == client) {
      clearTimeout(this.awaitingAfterMessages.timeout);
      this.awaitingAfterMessages = undefined;
    }
    const wasUploading = this.#upload?.client == client;
    if (wasUploading) {
      this.endUpload();
    }
    this.#uploadSettings.delete(client);
    this.waitingUploaders = this.waitingUploaders.filter((waitingClient) => waitingClient != client);
    for (const downloads of this.#files.values()) {
      downloads.delete(client);
    }
    return wasUploading;
  }
}
