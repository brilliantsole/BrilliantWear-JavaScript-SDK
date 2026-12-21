import { createLogger } from "./Logger.ts";

const logger = createLogger("Timer", { log: false });

export async function wait(delay: number, signal?: AbortSignal): Promise<void> {
  logger.log(`waiting for ${delay}ms`);
  return new Promise((resolve: Function) => {
    if (signal) {
      logger.log("aborting out of wait early");
      signal.onabort = () => resolve();
    }
    setTimeout(() => resolve(), delay);
  });
}

export class Timer {
  #callback!: Function;
  get callback() {
    return this.#callback;
  }
  set callback(newCallback) {
    logger.assertTypeWithError(newCallback, "function");
    logger.log({ newCallback });
    this.#callback = newCallback;
    if (this.isRunning) {
      this.restart();
    }
  }

  #interval!: number;
  get interval() {
    return this.#interval;
  }
  set interval(newInterval) {
    logger.assertTypeWithError(newInterval, "number");
    logger.assertWithError(newInterval > 0, "interval must be above 0");
    logger.log({ newInterval });
    this.#interval = newInterval;
    if (this.isRunning) {
      this.restart();
    }
  }

  constructor(callback: Function, interval: number) {
    this.interval = interval;
    this.callback = callback;
  }

  #intervalId: number | undefined;
  get isRunning() {
    return this.#intervalId != undefined;
  }

  start(immediately = false) {
    if (this.isRunning) {
      logger.log("interval already running");
      return;
    }
    logger.log(`starting interval every ${this.#interval}ms`);
    this.#intervalId = setInterval(this.#callback, this.#interval);
    if (immediately) {
      this.#callback();
    }
  }
  stop() {
    if (!this.isRunning) {
      logger.log("interval already not running");
      return;
    }
    logger.log("stopping interval");
    clearInterval(this.#intervalId);
    this.#intervalId = undefined;
  }
  restart(startImmediately = false) {
    this.stop();
    this.start(startImmediately);
  }
}
