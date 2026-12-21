import autoBind from "auto-bind";
import { createLogger } from "../../utils/Logger.ts";
import Device from "../../Device.ts";
import EventDispatcher from "../../utils/EventDispatcher.ts";
import { Size2, Vector2 } from "../../utils/MathUtils.ts";

export const TrackpadSensorTypes = [
  "trackpadBitmaps",
  "trackpadTouches",
  "trackpadTouchMovements",
  "trackpadTouchPositions",
  "trackpadGestures",
  "trackpadTouchStrengths",
  "trackpadTouchAreas",
  "trackpadHeatmaps",
] as const;
export type TrackpadSensorType = (typeof TrackpadSensorTypes)[number];

export const TrackpadTapGestures = ["tap"] as const;
export type TrackpadTapGesture = (typeof TrackpadTapGestures)[number];

export const TrackpadSwipeGestures = [
  "swipeLeft",
  "swipeRight",
  "swipeUp",
  "swipeDown",
] as const;
export type TrackpadSwipeGesture = (typeof TrackpadSwipeGestures)[number];

/** a swipe's direction: the nearest to its angle */
export const TrackpadSwipeDirections = ["left", "right", "up", "down"] as const;
export type TrackpadSwipeDirection = (typeof TrackpadSwipeDirections)[number];

/*
 * Positions and movements come in two forms, with y up and from the pad's bottom left:
 * - `normalizedPosition`, `normalizedDelta`: a fraction of the pad's width (x) and height (y), 0 to 1 - eg to map a
 *   touch onto something on the screen. Always there
 * - `position`, `delta`: in mm on the pad - for real directions and distances (`Math.atan2(delta.y, delta.x)` is the
 *   angle the finger moved at). Only if the device sends the pad's size (`device.sensorSizes`): undefined otherwise
 * (a fraction of the width and of the height are different distances on a pad that isn't square, so an angle from the
 * normalized values is skewed)
 * - `displayPosition`, `displayDelta`: in the display's pixels, from its top left with y down (like drawing on it) -
 *   only on a touchscreen: the trackpad over the device's display (`displayInformation.trackpadIndex`)
 */

export interface TrackpadTapMessage {
  trackpadIndex: number;
  gesture: TrackpadTapGesture;
  /** where it was tapped: a fraction of the pad's width and height (0 to 1), y up */
  normalizedPosition: Vector2;
  /** where it was tapped, in mm from the pad's bottom left, y up (undefined if the device doesn't send the pad's size) */
  position?: Vector2;
  /** where it was tapped, in the display's pixels from its top left, y down (only on a touchscreen) */
  displayPosition?: Vector2;
}
/**
 * A swipe. Every swipe has the nearest `direction` (each covers 90°, so one always fires): to accept only straighter
 * swipes, check `offAxis`, eg `device.stream("trackpadSwipeLeft").filter((swipe) => swipe.offAxis < 20)`.
 */
export interface TrackpadSwipeMessage {
  trackpadIndex: number;
  /** `"swipe"` + the direction (eg "swipeLeft") */
  gesture: TrackpadSwipeGesture;
  /** the nearest direction to `angle` */
  direction: TrackpadSwipeDirection;
  /** how far it had moved when the device recognized the swipe: a fraction of the pad's width and height, y up */
  normalizedDelta: Vector2;
  /**
   * how far it had moved when the device recognized the swipe, in mm, y up (undefined if the device doesn't send the
   * pad's size)
   */
  delta?: Vector2;
  /**
   * degrees, counterclockwise from right: 0 is right, 90 up, -90 down, 180 left (like `Math.atan2`) - the angle of
   * `delta`, so a 45° swipe is diagonal on your finger (from `normalizedDelta` if the device doesn't send the pad's size)
   */
  angle: number;
  /** degrees away from the direction's axis: 0 is straight, 45 diagonal */
  offAxis: number;
  /**
   * how far it had moved in mm when the device recognized the swipe - not the whole swipe (follow `trackpadTouchMovement`
   * for that) - so mostly for comparing swipes (undefined if the device doesn't send the pad's size)
   */
  distance?: number;
}

export const TrackpadGestures = [
  ...TrackpadTapGestures,
  ...TrackpadSwipeGestures,
] as const;
export type TrackpadGesture = (typeof TrackpadGestures)[number];

/** (a trackpad's size in mm is in the device's sensorSizes) */
/** the device's getTrackpadInformation entries: [type][length][value] */
export const TrackpadInformationTypes = [
  /** [count u8] (first, so trackpads without other entries are listed too) */
  "numberOfTrackpads",
  /** [trackpad index u8][width u16][height u16] */
  "bitmapSize",
] as const;
export type TrackpadInformationType = (typeof TrackpadInformationTypes)[number];

export const TrackpadMessageTypes = ["getTrackpadInformation"] as const;
export type TrackpadMessageType = (typeof TrackpadMessageTypes)[number];

export interface TrackpadInformation {
  index: number;
  bitmapSize?: Size2;
}
export type TrackpadsInformation = TrackpadInformation[];

export interface TrackpadTouch {
  trackpadIndex: number;
  touchIndex: number;
  value: number;
  isDown: boolean;
  /** its last position: a fraction of the pad's width and height, y up */
  normalizedPosition?: Vector2;
  /** its last position in mm, y up (if the device sends the pad's size) */
  position?: Vector2;
  /** its last position in the display's pixels, y down (only on a touchscreen) */
  displayPosition?: Vector2;
  /** its last movement: a fraction of the pad's width and height, y up */
  normalizedDelta?: Vector2;
  /** its last movement in mm, y up (if the device sends the pad's size) */
  delta?: Vector2;
  /** its last movement in the display's pixels, y down (only on a touchscreen) */
  displayDelta?: Vector2;
  area?: number;
  strength?: number;
}

export interface InternalTrackpadTouch extends TrackpadTouch {
  lastTimeDown?: number;
}

export interface TrackpadBitmap {
  width: number;
  height: number;
  rows: Boolean[][];
}

export interface TrackpadHeatmap {
  width: number;
  height: number;
  /** per-channel delta from the reference, normalized to [-1, 1] (>0 = touch) */
  rows: number[][];
}

export interface TrackpadSensorDataEventMessages {
  trackpadBitmaps: {
    trackpadBitmaps: TrackpadSensorEventMessages["trackpadBitmap"][];
  };
  trackpadTouches: {
    trackpadTouches: TrackpadSensorEventMessages["trackpadTouch"][];
  };
  trackpadTouchMovements: {
    trackpadTouchMovements: TrackpadSensorEventMessages["trackpadTouchMovement"][];
  };
  trackpadTouchPositions: {
    trackpadTouchPositions: TrackpadSensorEventMessages["trackpadTouchPosition"][];
  };
  trackpadGestures: {
    trackpadGestures: TrackpadSensorEventMessages["trackpadGesture"][];
  };
  trackpadTouchStrengths: {
    trackpadTouchStrengths: TrackpadSensorEventMessages["trackpadTouchStrength"][];
  };
  trackpadTouchAreas: {
    trackpadTouchAreas: TrackpadSensorEventMessages["trackpadTouchArea"][];
  };
  trackpadHeatmaps: {
    trackpadHeatmaps: TrackpadSensorEventMessages["trackpadHeatmap"][];
  };
}

export const TrackpadSensorEventTypes = [
  ...TrackpadSensorTypes,

  "trackpadsInformation",
  "trackpadInformation",

  "trackpadBitmap",
  "trackpadTouch",
  "trackpadTouchMovement",
  "trackpadTouchPosition",
  "trackpadGesture",
  "trackpadTouchStrength",
  "trackpadTouchArea",
  "trackpadHeatmap",

  "trackpadTouchDown",
  "trackpadTouchUp",

  "trackpadTap",
  "trackpadSwipe",
  "trackpadSwipeLeft",
  "trackpadSwipeRight",
  "trackpadSwipeUp",
  "trackpadSwipeDown",
] as const;
export type TrackpadSensorEventType = (typeof TrackpadSensorEventTypes)[number];

export interface TrackpadSensorEventMessages {
  trackpadBitmap: {
    trackpadIndex: number;
    bitmap: TrackpadBitmap;
  };
  trackpadTouch: {
    trackpadIndex: number;
    touchIndex: number;
    value: number;
    isDown: boolean;
  };
  trackpadTouchMovement: {
    trackpadIndex: number;
    touchIndex: number;
    /** a fraction of the pad's width and height, y up */
    normalizedDelta: Vector2;
    /** in mm, y up (undefined if the device doesn't send the pad's size) */
    delta?: Vector2;
    /** in the display's pixels, y down (only on a touchscreen: see displayInformation.trackpadIndex) */
    displayDelta?: Vector2;
  };
  trackpadTouchPosition: {
    trackpadIndex: number;
    touchIndex: number;
    /** a fraction of the pad's width and height (0 to 1), from its bottom left, y up */
    normalizedPosition: Vector2;
    /** in mm from the pad's bottom left, y up (undefined if the device doesn't send the pad's size) */
    position?: Vector2;
    /** in the display's pixels from its top left, y down (only on a touchscreen: see displayInformation.trackpadIndex) */
    displayPosition?: Vector2;
  };
  trackpadGesture: TrackpadTapMessage | TrackpadSwipeMessage;
  trackpadTouchStrength: {
    trackpadIndex: number;
    touchIndex: number;
    strength: number;
  };
  trackpadTouchArea: {
    trackpadIndex: number;
    touchIndex: number;
    area: number;
  };
  trackpadHeatmap: {
    trackpadIndex: number;
    heatmap: TrackpadHeatmap;
  };

  trackpadInformation: {
    trackpadInformation: TrackpadInformation;
  };
  trackpadsInformation: {
    trackpadsInformation: TrackpadsInformation;
  };
  trackpadTouchDown: {
    trackpadIndex: number;
    touchIndex: number;
    position?: Vector2;
  };
  trackpadTouchUp: {
    trackpadIndex: number;
    touchIndex: number;
    position?: Vector2;
  };
  trackpadTap: TrackpadTapMessage;
  trackpadSwipe: TrackpadSwipeMessage;
  trackpadSwipeLeft: TrackpadSwipeMessage;
  trackpadSwipeRight: TrackpadSwipeMessage;
  trackpadSwipeUp: TrackpadSwipeMessage;
  trackpadSwipeDown: TrackpadSwipeMessage;
}

export type TrackpadSensorEventDispatcher = EventDispatcher<
  Device,
  TrackpadSensorEventType,
  TrackpadSensorEventMessages
>;

const logger = createLogger("TrackpadSensorDataManager", { log: false });

const swipeGestureDirections: Record<TrackpadSwipeGesture, TrackpadSwipeDirection> = {
  swipeLeft: "left",
  swipeRight: "right",
  swipeUp: "up",
  swipeDown: "down",
};
const swipeDirectionGestures: Record<TrackpadSwipeDirection, TrackpadSwipeGesture> = {
  left: "swipeLeft",
  right: "swipeRight",
  up: "swipeUp",
  down: "swipeDown",
};
const swipeEventTypes = {
  left: "trackpadSwipeLeft",
  right: "trackpadSwipeRight",
  up: "trackpadSwipeUp",
  down: "trackpadSwipeDown",
} as const satisfies Record<TrackpadSwipeDirection, TrackpadSensorEventType>;

class TrackpadSensorDataManager {
  constructor() {
    autoBind(this);
  }

  #eventDispatcher!: TrackpadSensorEventDispatcher;
  get eventDispatcher() {
    return this.#eventDispatcher;
  }
  set eventDispatcher(eventDispatcher) {
    if (this.#eventDispatcher == eventDispatcher) {
      return;
    }
    logger.assertWithError(
      !this.#eventDispatcher,
      "eventDispatcher already defined",
    );
    this.#eventDispatcher = eventDispatcher;
  }
  get dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }

  #information: TrackpadsInformation = [];
  get information() {
    return this.#information;
  }
  get numberOfTrackPads() {
    return this.information.length;
  }
  parseInformation(dataView: DataView<ArrayBuffer>) {
    logger.log("parseInformation", dataView);

    // [type][length][value] entries, which a long reply splits between messages (on entry boundaries), so entries
    // are merged into the current information. An empty message means no trackpads
    let trackpadsInformation: TrackpadsInformation =
      dataView.byteLength == 0
        ? []
        : this.#information.map((trackpadInformation) => ({
            ...trackpadInformation,
          }));
    const getTrackpadInformation = (index: number) => {
      while (trackpadsInformation.length <= index) {
        trackpadsInformation.push({ index: trackpadsInformation.length });
      }
      return trackpadsInformation[index];
    };

    let offset = 0;
    while (offset + 2 <= dataView.byteLength) {
      const typeIndex = dataView.getUint8(offset++);
      const length = dataView.getUint8(offset++);
      const valueOffset = offset;
      offset += length;
      logger.assertWithError(
        offset <= dataView.byteLength,
        `trackpad information entry overruns the message (${offset} > ${dataView.byteLength})`,
      );
      const type = TrackpadInformationTypes[typeIndex];
      switch (type) {
        case "numberOfTrackpads":
          {
            const numberOfTrackpads = dataView.getUint8(valueOffset);
            trackpadsInformation = [];
            getTrackpadInformation(numberOfTrackpads - 1);
          }
          break;
        case "bitmapSize":
          {
            const trackpadInformation = getTrackpadInformation(
              dataView.getUint8(valueOffset),
            );
            trackpadInformation.bitmapSize = {
              width: dataView.getUint16(valueOffset + 1, true),
              height: dataView.getUint16(valueOffset + 3, true),
            };
          }
          break;
        default:
          logger.log(`skipping unknown trackpad information type ${typeIndex}`);
          break;
      }
    }

    this.touches.length = 0;
    trackpadsInformation.forEach((_) => {
      this.touches.push([]);
    });

    logger.log("getTrackpadInformation", ...trackpadsInformation);
    this.#information = trackpadsInformation.slice();

    trackpadsInformation.forEach((trackpadInformation) => {
      this.#eventDispatcher.dispatchEvent("trackpadInformation", {
        trackpadInformation,
      });
    });
    this.#eventDispatcher.dispatchEvent("trackpadsInformation", {
      trackpadsInformation,
    });
  }

  /** @private the information as the device sends it (for a server's clients) */
  serializeInformation() {
    const bytes: number[] = [];
    if (this.#information.length > 0) {
      bytes.push(TrackpadInformationTypes.indexOf("numberOfTrackpads"), 1, this.#information.length);
    }
    this.#information.forEach(({ index, bitmapSize }) => {
      if (bitmapSize) {
        const { width, height } = bitmapSize;
        bytes.push(
          TrackpadInformationTypes.indexOf("bitmapSize"),
          5,
          index,
          width & 255,
          width >> 8,
          height & 255,
          height >> 8,
        );
      }
    });
    return new DataView(Uint8Array.from(bytes).buffer);
  }

  #touches: InternalTrackpadTouch[][] = [];
  get touches() {
    return this.#touches as TrackpadTouch[][];
  }

  #assertValidTrackpadIndex(trackpadIndex: number) {
    logger.assertWithError(
      this.numberOfTrackPads > 0,
      "no trackpads defined",
    );
    logger.assertRangeWithError(
      "trackpadIndex",
      trackpadIndex,
      0,
      this.numberOfTrackPads - 1,
    );
  }
  parseBitmaps(dataView: DataView<ArrayBuffer>) {
    const bitmaps: TrackpadSensorDataEventMessages["trackpadBitmaps"]["trackpadBitmaps"] =
      [];

    let offset = 0;
    while (offset < dataView.byteLength) {
      const trackpadIndex = dataView.getUint8(offset++);
      this.#assertValidTrackpadIndex(trackpadIndex);
      const rawBitmap = dataView.getUint32(offset, true);
      offset += 4;
      logger.log({ trackpadIndex, rawBitmap });

      const { width, height } = this.information[trackpadIndex].bitmapSize!;
      const rows: Boolean[][] = [];
      let bitOffset = 0;
      for (let y = 0; y < height; y++) {
        rows.push([]);
        for (let x = 0; x < width; x++) {
          rows[y][x] = Boolean(rawBitmap & (1 << bitOffset++));
        }
        if (bitOffset >= 32) {
          logger.log(`max bitOffset 32 reached (${bitOffset})`);
          break;
        }
      }
      const bitmap: TrackpadBitmap = {
        width,
        height,
        rows,
      };
      logger.log("bitmap", bitmap);

      const bitmapMessage = { trackpadIndex, bitmap };
      bitmaps.push(bitmapMessage);
    }

    bitmaps.forEach((bitmapMessage) => {
      this.#eventDispatcher.dispatchEvent("trackpadBitmap", bitmapMessage);
    });

    return bitmaps;
  }
  parseTouches(dataView: DataView<ArrayBuffer>) {
    const touchMessages: TrackpadSensorDataEventMessages["trackpadTouches"]["trackpadTouches"] =
      [];

    const touches: TrackpadTouch[] = [];
    let offset = 0;
    while (offset < dataView.byteLength) {
      const trackpadIndex = dataView.getUint8(offset++);
      this.#assertValidTrackpadIndex(trackpadIndex);

      const touchIndex = dataView.getUint8(offset++);

      const value = dataView.getUint8(offset++);
      const isDown = value > 0;

      const touch: TrackpadTouch = { trackpadIndex, touchIndex, value, isDown };
      logger.log("touch", touch);
      touches.push(touch);
    }

    touches.forEach((touch) => {
      const touchMessage = { ...touch };
      touchMessages.push(touchMessage);

      const { touchIndex, trackpadIndex } = touch;
      const trackpadTouches = this.#touches[trackpadIndex];
      const existingTouch = trackpadTouches.find(
        (_touch) => _touch.touchIndex == touchIndex,
      );
      if (existingTouch) {
        if (!touch.isDown) {
          logger.log("removing touch", existingTouch);
          trackpadTouches.splice(trackpadTouches.indexOf(existingTouch), 1);
          this.#eventDispatcher.dispatchEvent("trackpadTouchUp", touchMessage);
        }
      } else {
        if (touch.isDown) {
          logger.log("adding touch", touch);
          trackpadTouches.push(touch);
          this.#eventDispatcher.dispatchEvent(
            "trackpadTouchDown",
            touchMessage,
          );
        }
      }
    });

    touchMessages.forEach((touchMessage) => {
      this.#eventDispatcher.dispatchEvent("trackpadTouch", touchMessage);
    });

    return touchMessages;
  }
  parseTouchMovements(dataView: DataView<ArrayBuffer>, scalar: number) {
    const touchMovements: TrackpadSensorDataEventMessages["trackpadTouchMovements"]["trackpadTouchMovements"] =
      [];

    logger.log("parseTouchMovements", dataView, { scalar });

    let offset = 0;
    while (offset < dataView.byteLength) {
      const trackpadIndex = dataView.getUint8(offset++);
      this.#assertValidTrackpadIndex(trackpadIndex);

      const touchIndex = dataView.getUint8(offset++);

      const x = dataView.getInt16(offset, true) * scalar;
      offset += 2;
      const y = dataView.getInt16(offset, true) * scalar;
      offset += 2;

      const normalizedDelta = { x, y };
      logger.log({ trackpadIndex, touchIndex, ...normalizedDelta });
      touchMovements.push({
        trackpadIndex,
        touchIndex,
        normalizedDelta,
        delta: this.#toMm(trackpadIndex, normalizedDelta),
        displayDelta: this.#toDisplayDelta(trackpadIndex, normalizedDelta),
      });
    }

    touchMovements.forEach((touchMovement) => {
      const touch = this.touches[touchMovement.trackpadIndex].find(
        (touch) => touch.touchIndex == touchMovement.touchIndex,
      );
      if (touch) {
        touch.normalizedDelta = touchMovement.normalizedDelta;
        touch.delta = touchMovement.delta;
        touch.displayDelta = touchMovement.displayDelta;
      }

      this.#eventDispatcher.dispatchEvent(
        "trackpadTouchMovement",
        touchMovement,
      );
    });

    return touchMovements;
  }
  parseTouchPositions(dataView: DataView<ArrayBuffer>, scalar: number) {
    const touchPositions: TrackpadSensorDataEventMessages["trackpadTouchPositions"]["trackpadTouchPositions"] =
      [];

    logger.log("parseTouchPositions", dataView, { scalar });

    let offset = 0;
    while (offset < dataView.byteLength) {
      const trackpadIndex = dataView.getUint8(offset++);
      this.#assertValidTrackpadIndex(trackpadIndex);

      const touchIndex = dataView.getUint8(offset++);

      const x = dataView.getUint16(offset, true) * scalar;
      offset += 2;
      const y = dataView.getUint16(offset, true) * scalar;
      offset += 2;

      const normalizedPosition = { x, y };
      logger.log({ trackpadIndex, touchIndex, ...normalizedPosition });
      touchPositions.push({
        trackpadIndex,
        touchIndex,
        normalizedPosition,
        position: this.#toMm(trackpadIndex, normalizedPosition),
        displayPosition: this.#toDisplay(trackpadIndex, normalizedPosition),
      });
    }

    touchPositions.forEach((touchPosition) => {
      const touch = this.touches[touchPosition.trackpadIndex].find(
        (touch) => touch.touchIndex == touchPosition.touchIndex,
      );
      if (touch) {
        touch.normalizedPosition = touchPosition.normalizedPosition;
        touch.position = touchPosition.position;
        touch.displayPosition = touchPosition.displayPosition;
      }

      this.#eventDispatcher.dispatchEvent(
        "trackpadTouchPosition",
        touchPosition,
      );
    });

    return touchPositions;
  }
  /** the pad's size in mm, if the device sent it (for swipes' angles and distances) */
  getTrackpadSize?: (trackpadIndex: number) => Size2 | undefined;
  /** the display's size in pixels, if the trackpad is over it (a touchscreen) */
  getDisplaySize?: (trackpadIndex: number) => Size2 | undefined;

  /** a normalized position in the display's pixels, y down (undefined if the trackpad isn't over the display) */
  #toDisplay(trackpadIndex: number, normalized: Vector2): Vector2 | undefined {
    const size = this.getDisplaySize?.(trackpadIndex);
    if (!size) {
      return;
    }
    return { x: normalized.x * size.width, y: (1 - normalized.y) * size.height };
  }
  /** a normalized movement in the display's pixels, y down (undefined if the trackpad isn't over the display) */
  #toDisplayDelta(trackpadIndex: number, normalized: Vector2): Vector2 | undefined {
    const size = this.getDisplaySize?.(trackpadIndex);
    if (!size) {
      return;
    }
    return { x: normalized.x * size.width, y: -normalized.y * size.height };
  }

  /** a normalized position or movement in mm (undefined if the pad's size isn't known) */
  #toMm(trackpadIndex: number, normalized: Vector2): Vector2 | undefined {
    const size = this.getTrackpadSize?.(trackpadIndex);
    if (!size) {
      return;
    }
    return { x: normalized.x * size.width, y: normalized.y * size.height };
  }

  /**
   * a swipe's angle, distance and direction - in mm when the pad's size is known (its width and height differ) - with
   * the direction from the angle, so the direction events, `direction` and `offAxis` agree
   */
  #createSwipe(trackpadIndex: number, deviceGesture: TrackpadSwipeGesture, normalizedDelta: Vector2): TrackpadSwipeMessage {
    const delta = this.#toMm(trackpadIndex, normalizedDelta);
    const { x, y } = delta ?? normalizedDelta;
    let direction: TrackpadSwipeDirection;
    let angle: number;
    if (x == 0 && y == 0) {
      // (no movement to go by: the device's direction)
      direction = swipeGestureDirections[deviceGesture];
      angle = { right: 0, up: 90, left: 180, down: -90 }[direction];
    } else {
      angle = (Math.atan2(y, x) * 180) / Math.PI;
      direction =
        Math.abs(angle) <= 45 ? "right" : Math.abs(angle) >= 135 ? "left" : angle > 0 ? "up" : "down";
    }
    const fromAxis = Math.abs(angle) % 90;
    return {
      trackpadIndex,
      gesture: swipeDirectionGestures[direction],
      direction,
      normalizedDelta,
      delta,
      angle,
      offAxis: Math.min(fromAxis, 90 - fromAxis),
      distance: delta ? Math.hypot(x, y) : undefined,
    };
  }

  parseGestures(dataView: DataView<ArrayBuffer>, scalar: number) {
    const gestureMessage: TrackpadSensorDataEventMessages["trackpadGestures"]["trackpadGestures"] =
      [];

    let offset = 0;
    while (offset < dataView.byteLength) {
      const trackpadIndex = dataView.getUint8(offset++);
      this.#assertValidTrackpadIndex(trackpadIndex);

      const gestureIndex = dataView.getUint8(offset++);
      logger.log({ trackpadIndex, gestureIndex });
      const gesture = TrackpadGestures[gestureIndex];
      logger.assertEnumWithError(TrackpadGestures, gesture);
      logger.log({ gesture });

      if (TrackpadTapGestures.includes(gesture as TrackpadTapGesture)) {
        const x = dataView.getUint16(offset, true) * scalar;
        offset += 2;
        const y = dataView.getUint16(offset, true) * scalar;
        offset += 2;
        gestureMessage.push({
          trackpadIndex,
          gesture: gesture as TrackpadTapGesture,
          normalizedPosition: { x, y },
          position: this.#toMm(trackpadIndex, { x, y }),
          displayPosition: this.#toDisplay(trackpadIndex, { x, y }),
        });
      } else if (
        TrackpadSwipeGestures.includes(gesture as TrackpadSwipeGesture)
      ) {
        const x = dataView.getInt16(offset, true) * scalar;
        offset += 2;
        const y = dataView.getInt16(offset, true) * scalar;
        offset += 2;
        gestureMessage.push(
          this.#createSwipe(trackpadIndex, gesture as TrackpadSwipeGesture, { x, y }),
        );
      } else {
        throw `uncaught gesture "${gesture}"`;
        // return { trackpadIndex, gesture };
      }
    }

    gestureMessage.forEach((gestureMessage) => {
      this.#eventDispatcher.dispatchEvent("trackpadGesture", gestureMessage);
      if (gestureMessage.gesture == "tap") {
        this.#eventDispatcher.dispatchEvent("trackpadTap", gestureMessage as TrackpadTapMessage);
      } else {
        const swipe = gestureMessage as TrackpadSwipeMessage;
        this.#eventDispatcher.dispatchEvent("trackpadSwipe", swipe);
        this.#eventDispatcher.dispatchEvent(swipeEventTypes[swipe.direction], swipe);
      }
    });

    return gestureMessage;
  }
  parseTouchStrengths(dataView: DataView<ArrayBuffer>, scalar: number) {
    const touchStrengths: TrackpadSensorDataEventMessages["trackpadTouchStrengths"]["trackpadTouchStrengths"] =
      [];

    let offset = 0;
    while (offset < dataView.byteLength) {
      const trackpadIndex = dataView.getUint8(offset++);
      this.#assertValidTrackpadIndex(trackpadIndex);

      const touchIndex = dataView.getUint8(offset++);
      logger.log({ trackpadIndex, touchIndex });

      const strength = dataView.getUint16(offset, true) * scalar;
      offset += 2;

      logger.log({ trackpadIndex, touchIndex, strength });
      touchStrengths.push({ trackpadIndex, touchIndex, strength });
    }

    touchStrengths.forEach((touchStrength) => {
      const touch = this.touches[touchStrength.trackpadIndex].find(
        (touch) => touch.touchIndex == touchStrength.touchIndex,
      );
      if (touch) {
        touch.strength = touchStrength.strength;
      }

      this.#eventDispatcher.dispatchEvent(
        "trackpadTouchStrength",
        touchStrength,
      );
    });

    return touchStrengths;
  }
  parseTouchAreas(dataView: DataView<ArrayBuffer>, scalar: number) {
    const touchAreas: TrackpadSensorDataEventMessages["trackpadTouchAreas"]["trackpadTouchAreas"] =
      [];

    let offset = 0;
    while (offset < dataView.byteLength) {
      const trackpadIndex = dataView.getUint8(offset++);
      this.#assertValidTrackpadIndex(trackpadIndex);

      const touchIndex = dataView.getUint8(offset++);
      logger.log({ trackpadIndex, touchIndex });

      const area = dataView.getUint16(offset, true) * scalar;
      offset += 2;

      logger.log({ trackpadIndex, touchIndex, area });
      touchAreas.push({ trackpadIndex, touchIndex, area });
    }

    touchAreas.forEach((touchArea) => {
      const touch = this.touches[touchArea.trackpadIndex].find(
        (touch) => touch.touchIndex == touchArea.touchIndex,
      );
      if (touch) {
        touch.area = touchArea.area;
      }

      this.#eventDispatcher.dispatchEvent("trackpadTouchArea", touchArea);
    });

    return touchAreas;
  }

  /**
   * Per trackpad: [trackpadIndex: uint8][width * height x int16 LE], channels
   * row-major in the same order as the bitmap bits. value * scalar is in [-1, 1].
   */
  parseHeatmaps(dataView: DataView<ArrayBuffer>, scalar: number) {
    const heatmaps: TrackpadSensorDataEventMessages["trackpadHeatmaps"]["trackpadHeatmaps"] =
      [];

    logger.log("parseHeatmaps", dataView, { scalar });

    let offset = 0;
    while (offset < dataView.byteLength) {
      const trackpadIndex = dataView.getUint8(offset++);
      this.#assertValidTrackpadIndex(trackpadIndex);

      const bitmapSize = this.information[trackpadIndex].bitmapSize;
      logger.assertWithError(
        bitmapSize,
        `no bitmapSize for trackpad ${trackpadIndex}`,
      );
      const { width, height } = bitmapSize!;
      const _finalOffset = offset + width * height * 2;
      logger.assertWithError(
        _finalOffset <= dataView.byteLength,
        `invalid heatmap length: need ${_finalOffset} bytes, got ${dataView.byteLength}`,
      );

      const rows: number[][] = [];
      for (let y = 0; y < height; y++) {
        const row: number[] = [];
        for (let x = 0; x < width; x++) {
          row.push(dataView.getInt16(offset, true) * scalar);
          offset += 2;
        }
        rows.push(row);
      }
      const heatmap: TrackpadHeatmap = { width, height, rows };
      logger.log("heatmap", heatmap);
      heatmaps.push({ trackpadIndex, heatmap });
    }

    heatmaps.forEach((heatmapMessage) => {
      this.#eventDispatcher.dispatchEvent("trackpadHeatmap", heatmapMessage);
    });

    return heatmaps;
  }

  clear() {
    logger.log("clear");
    this.#information.length = 0;
  }
}

export default TrackpadSensorDataManager;
