// Node: camera recordings as mp4 videos (ffmpeg, and the optional sharp package to decode the pictures)
import type Sharp from "sharp";
import { spawn } from "child_process";
import fs from "fs/promises";
import os from "os";
import { loadOptionalPackage } from "../../utils/optionalPackages.ts";
import type { CameraImageFrame } from "../../sensor/camera/CameraManager.ts";

/** Node: an mp4 made with ffmpeg (which has to be installed), each picture shown for as long as it was current */
export async function encodeCameraRecording(
  imageFrames: CameraImageFrame[],
): Promise<Blob> {
  const sharp = loadOptionalPackage<typeof Sharp>(
    "sharp",
    "Recording camera video",
  );
  const metadata = await sharp(imageFrames[0].arrayBuffer).metadata();
  const { width, height } = metadata;
  const fps = 30;
  const filename = `${os.tmpdir()}/camera-recording-${Date.now()}-${Math.random().toString(36).slice(2)}.mp4`;
  const ffmpeg = spawn("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "rawvideo",
    "-pix_fmt",
    "rgba",
    "-s",
    `${width}x${height}`,
    "-r",
    `${fps}`,
    "-i",
    "-",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    "-y",
    filename,
  ]);
  let hasEnded = false;
  const finished = new Promise<void>((resolve, reject) => {
    ffmpeg.on("close", (code) => {
      hasEnded = true;
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg exited with ${code}`));
    });
    ffmpeg.on("error", (error) => {
      // (eg ffmpeg isn't installed)
      hasEnded = true;
      reject(error);
    });
  });
  // (awaited below, after the frames are written: this keeps an early failure from being an unhandled rejection)
  finished.catch(() => {});
  // (a write error, eg ffmpeg exited, is reported by "close"/"error" above)
  ffmpeg.stdin.on("error", () => {});
  const write = async (data: Buffer) => {
    if (!ffmpeg.stdin.write(data)) {
      // wait until ffmpeg has caught up, instead of queueing every frame in memory
      await new Promise<void>((resolve) => {
        const done = () => {
          ffmpeg.stdin.off("drain", done);
          ffmpeg.off("close", done);
          ffmpeg.off("error", done);
          resolve();
        };
        ffmpeg.stdin.once("drain", done);
        ffmpeg.once("close", done);
        ffmpeg.once("error", done);
      });
    }
  };

  try {
    for (let i = 0; i < imageFrames.length; i++) {
      if (hasEnded) {
        break;
      }
      const imageFrame = imageFrames[i];
      const rawRGBA = await sharp(imageFrame.arrayBuffer, {
        failOn: "none",
      })
        .resize(width, height)
        .ensureAlpha()
        .raw()
        .toBuffer();

      // (the last picture is shown as long as the one before it)
      const duration =
        i == imageFrames.length - 1 && i > 0
          ? imageFrames[i - 1].duration
          : imageFrame.duration;
      const frames = Math.max(
        1,
        Math.round(Math.max(0, duration) / (1000 / fps)),
      );
      for (let j = 0; j < frames && !hasEnded; j++) {
        await write(rawRGBA);
      }
    }
    ffmpeg.stdin.end();
    await finished;
    const videoData = await fs.readFile(filename);
    return new Blob([videoData], { type: "video/mp4" });
  } finally {
    await fs.unlink(filename).catch(() => {});
  }
}
