import { createLogger } from "../../utils/Logger.ts";
import { VibrationEffect, VibrationEffects } from "./VibrationEffects.ts";
import Device from "../../Device.ts";
import { SendMessagesCallback } from "../../DeviceMessages.ts";
import autoBind from "auto-bind";
import EventDispatcher from "../../utils/EventDispatcher.ts";

const logger = createLogger("VibrationManager", { log: false });

export const VibrationLocations = ["front", "rear", "left", "right"] as const;
export type VibrationLocation = (typeof VibrationLocations)[number];

/** the most steps in one vibration (a pattern's steps, or effects and pauses) */
export const MaxVibrationSteps = 32;
/** the longest step or pause, in ms */
export const MaxVibrationDuration = 65_535;
/** the most times a vibration, or an effect in it, can play */
export const MaxVibrationTimes = 255;

/** A pattern step: an intensity (0 to 1, default 1) for a while, or a pause */
export type VibrationPatternStep =
  | {
      /** in ms */
      duration: number;
      /** from 0 (off) to 1 (full strength), default 1 */
      intensity?: number;
      /**
       * true: ramps from the level it's at to "intensity" over "duration" (from 0 at the start and after a pause; when
       * the pattern repeats, from where it ended). false (default): jumps to "intensity" and holds it
       */
      ramp?: boolean;
    }
  | {
      /** off, for this many ms */
      pause: number;
    };

/**
 * What device.vibrate() plays:
 * - a number: full strength for that many ms, eg 200
 * - numbers: on and off, in turn, like the browser's navigator.vibrate(), eg [200, 100, 200]
 * - steps, eg [{ intensity: 0.5, duration: 300 }, { pause: 100 }, { duration: 100 }], or with ramps (fades):
 *   [{ intensity: 1, duration: 500, ramp: true }, { intensity: 0, duration: 500, ramp: true }]
 */
export type VibrationPattern =
  | number
  | readonly number[]
  | readonly VibrationPatternStep[];

/** An effect step: an effect (once, or "times" in a row), or a pause */
export type VibrationEffectStep =
  | VibrationEffect
  | {
      effect: VibrationEffect;
      /** plays in a row (default 1) */
      times?: number;
    }
  | {
      /** off, for this many ms */
      pause: number;
    };

export interface VibrationOptions {
  /** where to vibrate (default: all of the device's vibrationLocations) */
  locations?: readonly VibrationLocation[];
  /** how many times to play it all (default 1) */
  times?: number;
  /** false: send it with the next messages (default true) */
  sendImmediately?: boolean;
}

export interface StopVibrationOptions {
  /** where to stop (default: everywhere) */
  locations?: readonly VibrationLocation[];
  /** false: send it with the next messages (default true) */
  sendImmediately?: boolean;
}

/** A vibration as the device gets it (what server guards see): every step written out */
export type Vibration =
  | {
      type: "pattern";
      locations: VibrationLocation[];
      times: number;
      steps: { intensity: number; duration: number; ramp: boolean }[];
    }
  | {
      type: "effects";
      locations: VibrationLocation[];
      times: number;
      steps: ({ effect: VibrationEffect; times: number } | { pause: number })[];
    };
export type VibrationType = Vibration["type"];
/** (the order of the message's type byte) */
const VibrationTypes = ["pattern", "effects"] as const satisfies readonly VibrationType[];

export const VibrationMessageTypes = [
  "getVibrationLocations",
  "triggerVibration",
  "stopVibration",
] as const;
export type VibrationMessageType = (typeof VibrationMessageTypes)[number];

export const VibrationEventTypes = ["vibrationLocations"] as const;
export type VibrationEventType = (typeof VibrationEventTypes)[number];

export interface VibrationEventMessages {
  vibrationLocations: { vibrationLocations: VibrationLocation[] };
}

export type SendVibrationMessagesCallback =
  SendMessagesCallback<VibrationMessageType>;

export type VibrationEventDispatcher = EventDispatcher<
  Device,
  VibrationEventType,
  VibrationEventMessages
>;

// CHECKS

function assertDuration(name: string, value: unknown) {
  logger.assertWithError(
    typeof value == "number" &&
      Number.isFinite(value) &&
      value >= 0 &&
      value <= MaxVibrationDuration,
    `${name} must be a number of ms from 0 to ${MaxVibrationDuration} (got ${value})`,
  );
}
function assertTimes(name: string, value: unknown) {
  logger.assertWithError(
    Number.isInteger(value) &&
      (value as number) >= 1 &&
      (value as number) <= MaxVibrationTimes,
    `${name} must be a whole number from 1 to ${MaxVibrationTimes} (got ${value})`,
  );
}
function assertStepCount(count: number) {
  logger.assertWithError(
    count > 0,
    "a vibration needs at least 1 step",
  );
  logger.assertWithError(
    count <= MaxVibrationSteps,
    `a vibration can have at most ${MaxVibrationSteps} steps (got ${count})`,
  );
}

/** the steps of a pattern, written out (ms of 0 are left out) */
function toPatternSteps(pattern: VibrationPattern) {
  const steps: { intensity: number; duration: number; ramp: boolean }[] = [];
  if (typeof pattern == "number") {
    assertDuration("the duration", pattern);
    steps.push({ intensity: 1, duration: pattern, ramp: false });
  } else {
    logger.assertWithError(
      Array.isArray(pattern),
      "a pattern is a number of ms, an array of ms (on, off, on...), or an array of steps",
    );
    const isNumbers = pattern.every((step) => typeof step == "number");
    logger.assertWithError(
      isNumbers || pattern.every((step) => typeof step == "object" && step),
      "a pattern's array is either all numbers (on, off, on... ms) or all steps ({ duration, intensity? } or { pause })",
    );
    pattern.forEach((step: number | VibrationPatternStep, index) => {
      if (typeof step == "number") {
        assertDuration(`pattern[${index}]`, step);
        steps.push({ intensity: index % 2 == 0 ? 1 : 0, duration: step, ramp: false });
      } else if ("pause" in step) {
        assertDuration(`pattern[${index}].pause`, step.pause);
        steps.push({ intensity: 0, duration: step.pause, ramp: false });
      } else {
        assertDuration(`pattern[${index}].duration`, step.duration);
        const intensity = step.intensity ?? 1;
        logger.assertWithError(
          typeof intensity == "number" && intensity >= 0 && intensity <= 1,
          `pattern[${index}].intensity must be from 0 to 1 (got ${intensity})`,
        );
        const ramp = step.ramp ?? false;
        logger.assertWithError(
          typeof ramp == "boolean",
          `pattern[${index}].ramp must be true or false (got ${ramp})`,
        );
        steps.push({ intensity, duration: step.duration, ramp });
      }
    });
  }
  const playedSteps = steps.filter((step) => step.duration > 0);
  assertStepCount(playedSteps.length);
  return playedSteps;
}

/** the steps of effects, written out */
function toEffectSteps(effects: readonly VibrationEffectStep[]) {
  logger.assertWithError(
    Array.isArray(effects),
    'effects are an array, eg ["doubleClick100", { pause: 200 }, { effect: "softBump60", times: 2 }]',
  );
  const steps: ({ effect: VibrationEffect; times: number } | { pause: number })[] =
    effects.map((step, index) => {
      if (typeof step == "string") {
        step = { effect: step };
      }
      logger.assertWithError(
        typeof step == "object" && step,
        `effects[${index}] must be an effect name, { effect, times? } or { pause }`,
      );
      if ("pause" in step) {
        assertDuration(`effects[${index}].pause`, step.pause);
        return { pause: step.pause };
      }
      logger.assertWithError(
        VibrationEffects.includes(step.effect),
        `effects[${index}]: no effect "${step.effect}" (see VibrationEffects)`,
      );
      const times = step.times ?? 1;
      assertTimes(`effects[${index}].times`, times);
      return { effect: step.effect, times };
    });
  assertStepCount(steps.length);
  return steps;
}

// THE MESSAGES

function toLocationMask(locations: readonly VibrationLocation[]) {
  return locations.reduce(
    (mask, location) => mask | (1 << VibrationLocations.indexOf(location)),
    0,
  );
}
function fromLocationMask(mask: number) {
  return VibrationLocations.filter((_, index) => mask & (1 << index));
}

/** a step's flags byte */
const VibrationStepFlags = { ramp: 1 << 0 };

/**
 * Each vibration: [locationMask u8][type u8][times u8][stepCount u8], then a step per 4 bytes:
 * - pattern: [intensity u8 (0-255)][flags u8 (VibrationStepFlags)][duration u16 ms]
 * - effects: [effect u8 (1 + its VibrationEffects index)][flags u8 (none yet)][times u16], or [0][flags][pause u16 ms]
 */
export function serializeVibrations(vibrations: readonly Vibration[]) {
  const length = vibrations.reduce(
    (length, vibration) => length + 4 + vibration.steps.length * 4,
    0,
  );
  const dataView = new DataView(new ArrayBuffer(length));
  let offset = 0;
  vibrations.forEach((vibration) => {
    dataView.setUint8(offset++, toLocationMask(vibration.locations));
    dataView.setUint8(offset++, VibrationTypes.indexOf(vibration.type));
    dataView.setUint8(offset++, vibration.times);
    dataView.setUint8(offset++, vibration.steps.length);
    vibration.steps.forEach((step) => {
      if ("intensity" in step) {
        dataView.setUint8(offset, Math.round(step.intensity * 255));
        dataView.setUint8(offset + 1, step.ramp ? VibrationStepFlags.ramp : 0);
        dataView.setUint16(offset + 2, Math.round(step.duration), true);
      } else if ("pause" in step) {
        dataView.setUint8(offset, 0);
        dataView.setUint16(offset + 2, Math.round(step.pause), true);
      } else {
        dataView.setUint8(offset, VibrationEffects.indexOf(step.effect) + 1);
        dataView.setUint16(offset + 2, step.times, true);
      }
      offset += 4;
    });
  });
  return dataView.buffer;
}

/** (vibrations of a type this SDK doesn't know are skipped) */
export function parseVibrations(dataView: DataView<ArrayBuffer>) {
  const vibrations: Vibration[] = [];
  let offset = 0;
  while (offset + 4 <= dataView.byteLength) {
    const locations = fromLocationMask(dataView.getUint8(offset++));
    const type = VibrationTypes[dataView.getUint8(offset++)];
    const times = dataView.getUint8(offset++) || 1;
    const stepCount = dataView.getUint8(offset++);
    const stepBytes = Array.from({ length: stepCount }, (_, index) => ({
      value: dataView.getUint8(offset + index * 4),
      flags: dataView.getUint8(offset + index * 4 + 1),
      amount: dataView.getUint16(offset + index * 4 + 2, true),
    }));
    offset += stepCount * 4;
    switch (type) {
      case "pattern":
        vibrations.push({
          type,
          locations,
          times,
          steps: stepBytes.map(({ value, flags, amount }) => ({
            intensity: value / 255,
            duration: amount,
            ramp: (flags & VibrationStepFlags.ramp) != 0,
          })),
        });
        break;
      case "effects":
        vibrations.push({
          type,
          locations,
          times,
          steps: stepBytes.map(({ value, amount }) =>
            value == 0
              ? { pause: amount }
              : { effect: VibrationEffects[value - 1], times: amount },
          ),
        });
        break;
    }
  }
  return vibrations;
}

class VibrationManager {
  constructor() {
    autoBind(this);
  }
  sendMessages!: SendVibrationMessagesCallback;

  eventDispatcher!: VibrationEventDispatcher;
  get #dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }
  get waitForEvent() {
    return this.eventDispatcher.waitForEvent;
  }

  #vibrationLocations: VibrationLocation[] = [];
  get vibrationLocations() {
    return this.#vibrationLocations;
  }

  /** @throws {Error} if the device has no vibration, or a location isn't one of its vibrationLocations */
  #getLocations(locations?: readonly VibrationLocation[]) {
    logger.assertWithError(
      this.#vibrationLocations.length > 0,
      "this device has no vibration (see device.hasVibration)",
    );
    if (locations == undefined) {
      return this.#vibrationLocations.slice();
    }
    logger.assertWithError(
      Array.isArray(locations) && locations.length > 0,
      "locations must be a non-empty array (leave it out for all of them)",
    );
    locations.forEach((location) => {
      logger.assertWithError(
        this.#vibrationLocations.includes(location),
        `this device can't vibrate at "${location}" (its vibrationLocations: ${this.#vibrationLocations.map((location) => `"${location}"`).join(", ")})`,
      );
    });
    return [...new Set(locations)];
  }

  async #trigger(vibration: Vibration, sendImmediately = true) {
    logger.log("vibration", vibration);
    await this.sendMessages(
      [{ type: "triggerVibration", data: serializeVibrations([vibration]) }],
      sendImmediately,
    );
  }

  /**
   * Vibrates in a pattern: how strong, for how long. Replaces whatever its locations were playing
   * @example
   * device.vibrate(200); // 200 ms
   * device.vibrate([200, 100, 200]); // on, off, on
   * device.vibrate([{ intensity: 0.5, duration: 300 }, { pause: 100 }, { duration: 100 }], { times: 3 });
   * device.vibrate([{ intensity: 1, duration: 500, ramp: true }, { intensity: 0, duration: 500, ramp: true }]); // fade in, out
   * @throws {Error} if the pattern or options aren't valid, or the device has no vibration
   */
  async vibrate(pattern: VibrationPattern, options: VibrationOptions = {}) {
    const locations = this.#getLocations(options.locations);
    const times = options.times ?? 1;
    assertTimes("times", times);
    await this.#trigger(
      { type: "pattern", locations, times, steps: toPatternSteps(pattern) },
      options.sendImmediately,
    );
  }

  /**
   * Plays built-in effects (VibrationEffects), with pauses. Replaces whatever its locations were playing
   * @example
   * device.playVibrationEffects(["doubleClick100"]);
   * device.playVibrationEffects(["strongClick100", { pause: 200 }, { effect: "softBump60", times: 2 }], { times: 2 });
   * @throws {Error} if an effect or option isn't valid, or the device has no vibration
   */
  async playVibrationEffects(
    effects: readonly VibrationEffectStep[],
    options: VibrationOptions = {},
  ) {
    const locations = this.#getLocations(options.locations);
    const times = options.times ?? 1;
    assertTimes("times", times);
    await this.#trigger(
      { type: "effects", locations, times, steps: toEffectSteps(effects) },
      options.sendImmediately,
    );
  }

  /**
   * Stops vibrating
   * @throws {Error} if the device has no vibration, or a location isn't one of its vibrationLocations
   */
  async stopVibration(options: StopVibrationOptions = {}) {
    const locations = this.#getLocations(options.locations);
    await this.sendMessages(
      [
        {
          type: "stopVibration",
          data: Uint8Array.from([toLocationMask(locations)]).buffer,
        },
      ],
      options.sendImmediately ?? true,
    );
  }

  #onVibrationLocations(vibrationLocations: VibrationLocation[]) {
    this.#vibrationLocations = vibrationLocations;
    logger.log("vibrationLocations", vibrationLocations);
    this.#dispatchEvent("vibrationLocations", {
      vibrationLocations: this.#vibrationLocations,
    });
  }

  // MESSAGE
  parseMessage(
    messageType: VibrationMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    logger.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "getVibrationLocations": {
        // (a location this SDK doesn't know is left out)
        const vibrationLocations = Array.from(
          new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength),
        )
          .map((index) => VibrationLocations[index])
          .filter((location) => location != undefined);
        this.#onVibrationLocations(vibrationLocations);
        break;
      }
      case "triggerVibration":
      case "stopVibration":
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }
}

export default VibrationManager;
