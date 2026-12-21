// TensorFlow Lite models on devices: their configuration, metadata and Edge Impulse imports

// models: embed and read the "bw_tflite" metadata that tells a device how to run a model, and check a model first
export {
  TfliteSensorTypes,
  TfliteTasks,
  TfliteModelMetadataName,
  TfliteModelMetadataTypes,
  TfliteStatuses,
  TflitePreprocessings,
  TfliteColorDepths,
  TfliteResizeModes,
  TfliteModelError,
  createTfliteModel,
  readTfliteMetadata,
  validateTfliteModel,
  serializeTfliteModelMetadata,
  parseTfliteModelMetadata,
  getTfliteModelInfo,
  listTfliteMetadata,
  getTfliteMetadataBytes,
  getTfliteMetadataString,
  setTfliteMetadata,
  setTfliteMetadataBytes,
} from "./TfliteMetadata.ts";
export type {
  TfliteSensorType,
  TfliteTask,
  TfliteModelMetadata,
  TfliteModelMetadataType,
  TfliteInformation,
  TfliteStatus,
  TflitePreprocessing,
  TfliteColorDepth,
  TfliteResizeMode,
  TfliteModelInfo,
  TfliteTensorInfo,
  TfliteModelIssue,
  TfliteModelSummary,
  TfliteModelValidationOptions,
} from "./TfliteMetadata.ts";
export { TfliteConfigurationTypes } from "./TfliteManager.ts";
export type {
  TfliteFileConfiguration,
  TfliteConfiguration,
  TfliteConfigurationType,
  TfliteInference,
  TfliteUploadOptions,
} from "./TfliteManager.ts";

// Edge Impulse "Custom block" exports (deployment-metadata.json + trained.tflite) as models with "bw_tflite" metadata
export { getEdgeImpulseTfliteMetadata, importEdgeImpulseModel } from "./EdgeImpulse.ts";
export type { EdgeImpulseDeploymentMetadata, EdgeImpulseImportOptions } from "./EdgeImpulse.ts";
