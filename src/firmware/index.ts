// firmware updates: DFU packages and transports, ESP32 app images, and the OTA channel

export { FirmwareStatuses } from "./FirmwareManager.ts";
export type { FirmwareStatus, FirmwareImage, FirmwareUploadOptions } from "./FirmwareManager.ts";
export { FirmwareUpdateTypes, DfuTypes } from "./dfu/DfuTypes.ts";
export type {
  FirmwareUpdateType,
  DfuType,
  DfuImage,
  DfuImageType,
  DfuPackage,
  DfuProgress,
  DfuTransport,
} from "./dfu/DfuTypes.ts";

// the OTA channel (ESP32 firmware updates): see firmware-update-protocol.md
export { OtaStatuses, OtaErrors } from "./ota/Ota.ts";
export type { OtaInfo, OtaStatus, OtaError } from "./ota/Ota.ts";
export { parseEspAppImage, isEspAppImage, extractEspAppImage } from "./dfu/EspAppImage.ts";
export type { EspAppImageInfo, ExtractedEspAppImage } from "./dfu/EspAppImage.ts";
export { parseDfuPackage, isZip } from "./dfu/DfuPackage.ts";
export { uploadDfuFirmware } from "./dfu/uploadDfuFirmware.ts";
export type { UploadDfuFirmwareOptions } from "./dfu/uploadDfuFirmware.ts";
export { default as WebBluetoothDfuTransport } from "./dfu/WebBluetoothDfuTransport.ts";
