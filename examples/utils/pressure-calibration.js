// Center of pressure from a device's orientation, outside the SDK (the SDK's pressure events only have the center from
// the pressure sensors' positions). For a device with pressure sensors and an orientation sensor (gameRotation or
// rotation) enabled together:
//
// - motionCenter: (-roll, -pitch), normalized by the range it's been in while there's pressure (with motionAutoRange)
// - calibratedCenter: a small TensorFlow model trained on recorded samples (the pressure values, and motionCenter's
//   raw values at the same time), so it gives a center from the pressure values alone. Needs TensorFlow.js loaded as
//   window.tf (e.g. <script src="https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@latest"></script>)
//
//     const calibration = new PressureCalibration(device);
//     calibration.addEventListener("center", (event) => {
//       const { motionCenter, calibratedCenter, pressure } = event.detail;
//     });
//
// Events (event.detail): "center" { motionCenter?, calibratedCenter?, pressure } on each pressure sample,
// "motionAutoRange" { motionAutoRange }, "isRecording" { isRecording }, "numberOfSamples" { numberOfSamples },
// "trainProgress" { progress, epoch, epochs, loss }, "trained" { wasLoaded }

import * as BW from "brilliantwear";

const tf = () => window.tf;

// the most time between an orientation sample and a pressure sample for them to count as the same moment
const maxEulerAge = 100;
// samples whose (-roll, -pitch) are this close (squared) to one already recorded are skipped
const outputsThreshold = 0.008;
const maxNumberOfSamples = 2000;
const hiddenUnitScalars = [4, 2];
const epochs = 64;
const batchSize = 32;
// below this pressure (the pressure event's scaledSum) there's no center
const scaledSumThreshold = 0.05;

export class PressureCalibration extends EventTarget {
  /** @param {BW.Device} device */
  constructor(device) {
    super();
    this.device = device;
    device.addEventListener("gameRotation", (event) => this.#onEuler(event.message.gameRotationEuler, event.message.timestamp));
    device.addEventListener("rotation", (event) => this.#onEuler(event.message.rotationEuler, event.message.timestamp));
    device.addEventListener("pressure", (event) => this.#onPressure(event.message.pressure, event.message.timestamp));
  }
  #dispatch(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  static get canCalibrate() {
    return Boolean(tf());
  }
  /** whether a model was saved at `url` (e.g. "indexeddb://...") */
  static async isModelAvailable(url) {
    if (!tf()) return false;
    const models = await tf().io.listModels();
    return Boolean(models[url]);
  }

  // ORIENTATION

  #euler;
  #eulerTimestamp = 0;
  #onEuler(euler, timestamp) {
    if (!euler) return;
    this.#euler = euler;
    this.#eulerTimestamp = timestamp;
  }
  /** (-roll, -pitch) if there's an orientation sample from about the same time */
  #getMotion(timestamp) {
    if (!this.#euler || Math.abs(timestamp - this.#eulerTimestamp) > maxEulerAge) return;
    return { x: -this.#euler.roll, y: -this.#euler.pitch };
  }

  // MOTION CENTER

  #motionRange = new BW.RangeHelper2();
  #motionAutoRange = false;
  get motionAutoRange() {
    return this.#motionAutoRange;
  }
  setMotionAutoRange(motionAutoRange) {
    if (this.#motionAutoRange == motionAutoRange) return;
    this.#motionAutoRange = motionAutoRange;
    this.#dispatch("motionAutoRange", { motionAutoRange });
  }
  toggleMotionAutoRange() {
    this.setMotionAutoRange(!this.motionAutoRange);
  }
  resetMotionRange() {
    this.#motionRange.reset();
  }

  #onPressure(pressure, timestamp) {
    const hasPressure = pressure.scaledSum > scaledSumThreshold;
    const motion = this.#getMotion(timestamp);
    let motionCenter, calibratedCenter;
    if (hasPressure && motion) {
      if (this.motionAutoRange) {
        this.#motionRange.update(motion);
      }
      if (this.#motionRange.updatedAtLeastOnce) {
        motionCenter = this.#motionRange.getNormalization(motion);
      }
      if (this.isRecording) {
        this.#addSample(this.#getInputs(pressure), [motion.x, motion.y]);
      }
    }
    if (hasPressure && !this.isRecording && !this.isTraining) {
      calibratedCenter = this.#predict(pressure);
    }
    this.#dispatch("center", { motionCenter, calibratedCenter, pressure });
  }

  // RECORDING

  #inputs = [];
  #outputs = [];
  get numberOfSamples() {
    return this.#inputs.length;
  }
  #getInputs(pressure) {
    return pressure.sensors.map((sensor) => sensor.truncatedScaledValue);
  }
  #addSample(inputs, outputs) {
    const isRedundant = this.#outputs.some(
      (recorded) => recorded.reduce((sum, value, index) => sum + (value - outputs[index]) ** 2, 0) < outputsThreshold,
    );
    if (isRedundant) return;
    this.#inputs.push(inputs);
    this.#outputs.push(outputs);
    while (this.#inputs.length > maxNumberOfSamples) {
      this.#inputs.shift();
      this.#outputs.shift();
    }
    this.#dispatch("numberOfSamples", { numberOfSamples: this.numberOfSamples });
  }
  clearSamples() {
    this.#inputs.length = this.#outputs.length = 0;
    this.#dispatch("numberOfSamples", { numberOfSamples: 0 });
  }

  #isRecording = false;
  get isRecording() {
    return this.#isRecording;
  }
  #setIsRecording(isRecording) {
    if (this.#isRecording == isRecording) return;
    if (isRecording && !PressureCalibration.canCalibrate) {
      console.error("can't calibrate: TensorFlow.js isn't loaded (window.tf)");
      return;
    }
    this.#isRecording = isRecording;
    this.#dispatch("isRecording", { isRecording });
  }
  startRecording() {
    this.#setIsRecording(true);
  }
  stopRecording() {
    this.#setIsRecording(false);
  }
  toggleRecording() {
    this.#setIsRecording(!this.isRecording);
  }

  // MODEL

  /** @type {import("@tensorflow/tfjs").Sequential | undefined} */
  #model;
  #modelNumberOfSensors = 0;
  /** the model for the device's number of pressure sensors (made again if it changes) */
  #getModel() {
    const numberOfSensors = this.device.numberOfPressureSensors;
    if (!tf() || numberOfSensors == 0) return;
    if (this.#model && this.#modelNumberOfSensors == numberOfSensors) return this.#model;
    this.#model?.dispose();
    this.#isTrained = false;
    const model = tf().sequential();
    hiddenUnitScalars.forEach((hiddenUnitScalar, index) => {
      model.add(
        tf().layers.dense({
          units: Math.round(numberOfSensors * hiddenUnitScalar),
          activation: "relu",
          inputShape: index == 0 ? [numberOfSensors] : undefined,
        }),
      );
    });
    model.add(tf().layers.dense({ units: 2 })); // (x, y)
    model.compile({ optimizer: tf().train.adam(0.001), loss: "meanSquaredError" });
    this.#model = model;
    this.#modelNumberOfSensors = numberOfSensors;
    return model;
  }

  #isTrained = false;
  get isTrained() {
    return this.#isTrained;
  }
  #isTraining = false;
  get isTraining() {
    return this.#isTraining;
  }
  async train() {
    const model = this.#getModel();
    if (!model || this.isTraining || this.numberOfSamples == 0) return;
    this.stopRecording();
    await tf().nextFrame();
    const xs = tf().tensor2d(this.#inputs);
    // (the outputs normalized to 0-1)
    const ys = tf().tidy(() => {
      const ys = tf().tensor2d(this.#outputs);
      const min = ys.min();
      return ys.sub(min).div(ys.max().sub(min));
    });
    this.#isTrained = false;
    this.#isTraining = true;
    try {
      await model.fit(xs, ys, {
        epochs,
        batchSize,
        shuffle: true,
        callbacks: {
          onEpochEnd: (epoch, logs) =>
            this.#dispatch("trainProgress", { progress: (epoch + 1) / epochs, epoch, epochs, loss: logs?.loss }),
        },
      });
      this.#isTrained = true;
    } catch (error) {
      console.error("couldn't train the model", error);
    }
    xs.dispose();
    ys.dispose();
    this.#isTraining = false;
    if (this.#isTrained) {
      this.#dispatch("trained", { wasLoaded: false });
    }
  }

  #predict(pressure) {
    if (!this.#isTrained || !this.#model) return;
    const inputs = this.#getInputs(pressure);
    if (inputs.length != this.#modelNumberOfSensors) return;
    const input = tf().tensor2d([inputs]);
    const prediction = this.#model.predict(input);
    const [x, y] = prediction.dataSync().map((value) => Math.min(1, Math.max(0, value)));
    input.dispose();
    prediction.dispose();
    return { x, y };
  }

  /** @param {string} url e.g. "indexeddb://..." or "downloads://..." */
  async save(url) {
    if (!this.#model || !this.isTrained) return false;
    try {
      await this.#model.save(url);
      return true;
    } catch (error) {
      console.error("couldn't save the model", error);
      return false;
    }
  }
  /** @param {string | FileList} urlOrFiles a saved model's url, or its .json and .bin files */
  async load(urlOrFiles) {
    const model = this.#getModel();
    if (!model) return false;
    let source = urlOrFiles;
    if (urlOrFiles instanceof FileList) {
      const files = Array.from(urlOrFiles);
      const json = files.find((file) => file.name.endsWith(".json"));
      const weights = files.find((file) => file.name.endsWith(".bin"));
      if (!json || !weights) {
        console.error("choose the model's .json and .bin files");
        return false;
      }
      source = tf().io.browserFiles([json, weights]);
    }
    let loaded;
    try {
      loaded = await tf().loadLayersModel(source);
      // (the same shape: for the same number of sensors)
      const weights = model.getWeights();
      const loadedWeights = loaded.getWeights();
      const sameShape =
        weights.length == loadedWeights.length &&
        weights.every((weight, i) => weight.shape.join() == loadedWeights[i].shape.join());
      if (!sameShape) throw Error("the model is for a different number of sensors");
      model.setWeights(loadedWeights);
      this.#isTrained = true;
      this.#dispatch("trained", { wasLoaded: true });
      return true;
    } catch (error) {
      console.error("couldn't load the model", error);
      return false;
    } finally {
      loaded?.dispose();
    }
  }
}
