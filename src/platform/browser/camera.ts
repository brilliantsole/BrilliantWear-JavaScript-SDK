import type { CameraImageFrame } from "../../sensor/camera/CameraManager.ts";

/** (browsers record with MediaRecorder instead: see CameraManager) */
export const encodeCameraRecording:
  | ((imageFrames: CameraImageFrame[]) => Promise<Blob>)
  | undefined = undefined;
