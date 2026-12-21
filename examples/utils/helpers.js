// Small helpers the examples share (not part of the SDK): timing, colors and ranges

/**
 * calls fn at most once every interval ms (with trailing, the last call that was skipped runs when the interval ends)
 * @template {(...args: any[]) => void} T
 * @param {T} fn
 * @param {number} interval
 * @param {boolean} [trailing]
 * @returns {(...args: Parameters<T>) => void}
 */
export function throttle(fn, interval, trailing = false) {
  let lastTime = 0;
  /** @type {ReturnType<typeof setTimeout>?} */
  let timeout = null;
  /** @type {Parameters<T>?} */
  let lastArgs = null;
  return (...args) => {
    const now = Date.now();
    const remaining = interval - (now - lastTime);
    if (remaining <= 0) {
      if (timeout) {
        clearTimeout(timeout);
        timeout = null;
      }
      lastTime = now;
      fn(...args);
    } else if (trailing) {
      lastArgs = args;
      if (!timeout) {
        timeout = setTimeout(() => {
          lastTime = Date.now();
          timeout = null;
          if (lastArgs) {
            fn(...lastArgs);
            lastArgs = null;
          }
        }, remaining);
      }
    }
  };
}

/**
 * calls fn once the calls stop for interval ms (with callImmediately, on the first call instead)
 * @template {(...args: any[]) => void} T
 * @param {T} fn
 * @param {number} interval
 * @param {boolean} [callImmediately]
 * @returns {(...args: Parameters<T>) => void}
 */
export function debounce(fn, interval, callImmediately = false) {
  /** @type {ReturnType<typeof setTimeout>?} */
  let timeout = null;
  return (...args) => {
    const callNow = callImmediately && !timeout;
    if (timeout) {
      clearTimeout(timeout);
    }
    timeout = setTimeout(() => {
      timeout = null;
      if (!callImmediately) {
        fn(...args);
      }
    }, interval);
    if (callNow) {
      fn(...args);
    }
  };
}

/**
 * resolves after delay ms (or as soon as the signal aborts)
 * @param {number} delay
 * @param {AbortSignal} [signal]
 * @returns {Promise<void>}
 */
export function wait(delay, signal) {
  return new Promise((resolve) => {
    signal?.addEventListener("abort", () => resolve(), { once: true });
    setTimeout(resolve, delay);
  });
}

/** calls a callback every interval ms while it's running */
export class Timer {
  /** @type {() => void} */
  #callback;
  get callback() {
    return this.#callback;
  }
  set callback(newCallback) {
    this.#callback = newCallback;
    if (this.isRunning) {
      this.restart();
    }
  }

  /** @type {number} */
  #interval;
  get interval() {
    return this.#interval;
  }
  set interval(newInterval) {
    if (!(newInterval > 0)) {
      throw new Error("interval must be above 0");
    }
    this.#interval = newInterval;
    if (this.isRunning) {
      this.restart();
    }
  }

  /**
   * @param {() => void} callback
   * @param {number} interval
   */
  constructor(callback, interval) {
    this.interval = interval;
    this.callback = callback;
  }

  /** @type {ReturnType<typeof setInterval> | undefined} */
  #intervalId;
  get isRunning() {
    return this.#intervalId != undefined;
  }

  start(immediately = false) {
    if (this.isRunning) {
      return;
    }
    this.#intervalId = setInterval(this.#callback, this.#interval);
    if (immediately) {
      this.#callback();
    }
  }
  stop() {
    if (!this.isRunning) {
      return;
    }
    clearInterval(this.#intervalId);
    this.#intervalId = undefined;
  }
  restart(startImmediately = false) {
    this.stop();
    this.start(startImmediately);
  }
}

/** @typedef {{ r: number, g: number, b: number }} RGBColor (0 to 255) */

/**
 * "#rrggbb"
 * @param {RGBColor} color
 */
export function rgbToHex({ r, g, b }) {
  const toHex = (value) => Math.round(value).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * how bright a color is relative to maxColor, 0 to 1 (each channel capped at maxColor's): eg for a single-color LED
 * @param {RGBColor} color
 * @param {RGBColor} maxColor
 */
export function projectColor(color, maxColor) {
  const r = Math.min(color.r, maxColor.r);
  const g = Math.min(color.g, maxColor.g);
  const b = Math.min(color.b, maxColor.b);
  return (r + g + b) / (maxColor.r + maxColor.g + maxColor.b);
}

/** whether text is only English letters, digits, spaces and ASCII punctuation */
export const englishRegex = /^[A-Za-z0-9 !"#$%&'()*+,\-./:;?@[\]^_`{|}~\\]+$/;

/** the smallest and largest values seen, to map a value to 0 to 1 within them */
export class RangeHelper {
  #updatedAtLeastOnce = false;
  get updatedAtLeastOnce() {
    return this.#updatedAtLeastOnce;
  }

  #range = { min: Infinity, max: -Infinity, span: 0 };
  get min() {
    return this.#range.min;
  }
  set min(newMin) {
    this.#range.min = newMin;
    this.#range.max = Math.max(newMin, this.#range.max);
    this.#updateSpan();
  }
  get max() {
    return this.#range.max;
  }
  set max(newMax) {
    this.#range.max = newMax;
    this.#range.min = Math.min(newMax, this.#range.min);
    this.#updateSpan();
  }
  get span() {
    return this.#range.span;
  }
  get range() {
    return { ...this.#range };
  }

  #updateSpan() {
    this.#range.span = this.#range.max - this.#range.min;
  }

  reset() {
    this.#range = { min: Infinity, max: -Infinity, span: 0 };
    this.#updatedAtLeastOnce = false;
  }

  /** @param {number} value */
  update(value) {
    this.#range.min = Math.min(value, this.#range.min);
    this.#range.max = Math.max(value, this.#range.max);
    this.#updateSpan();
    this.#updatedAtLeastOnce = true;
  }

  /**
   * value's place between min and max, 0 to 1
   * @param {number} value
   * @param {boolean} [weightByRange] times the span
   * @param {boolean} [clampValue] kept within 0 and 1
   */
  getNormalization(value, weightByRange, clampValue = true) {
    let normalization = (value - this.#range.min) / this.#range.span;
    if (weightByRange) {
      normalization *= this.#range.span;
    }
    normalization = normalization || 0;
    if (clampValue) {
      normalization = Math.min(Math.max(normalization, 0), 1);
    }
    return normalization || 0;
  }

  /**
   * @param {number} value
   * @param {boolean} [weightByRange]
   */
  updateAndGetNormalization(value, weightByRange) {
    this.update(value);
    return this.getNormalization(value, weightByRange);
  }
}
