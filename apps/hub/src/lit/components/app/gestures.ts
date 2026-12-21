import type { ReactiveController, ReactiveControllerHost } from "lit";

export type Direction = "right" | "down" | "left" | "up";

export const oppositeDirections: Record<Direction, Direction> = {
  right: "left",
  left: "right",
  down: "up",
  up: "down",
};

export interface SwipeOptions {
  /** whether a touch starting at this point (client coordinates) can be a swipe */
  canStartAt: (x: number, y: number) => boolean;
  onSwipe: (direction: Direction) => void;
  /** how far the finger moves before it's a swipe (px, default 12) */
  distance?: number;
  /** how much more it moves along one axis than the other (default 1.5, about 34° either side of the axis) */
  axisRatio?: number;
}

/**
 * One-finger swipes on the document: decided once per touch, from how far the finger has moved since it went down.
 * A touch that swiped doesn't also click what it started on.
 *
 * (Touch events rather than pointer events: the page can scroll, and once the browser starts scrolling it stops
 * sending pointer events for that touch - it keeps sending touch events)
 */
export class SwipeController implements ReactiveController {
  #start?: { identifier: number; x: number; y: number };
  #didSwipe = false;
  #abortController?: AbortController;

  constructor(
    host: ReactiveControllerHost,
    private options: SwipeOptions,
  ) {
    host.addController(this);
  }

  hostConnected() {
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;
    document.addEventListener("touchstart", this.#onTouchStart, { signal, passive: true });
    document.addEventListener("touchmove", this.#onTouchMove, { signal, passive: true });
    // (not passive: a touch that swiped cancels its click)
    document.addEventListener("touchend", this.#onTouchEnd, { signal, passive: false });
    document.addEventListener("touchcancel", this.#onTouchCancel, { signal, passive: true });
  }
  hostDisconnected() {
    this.#abortController?.abort();
    this.#abortController = undefined;
    this.#start = undefined;
  }

  #onTouchStart = (event: TouchEvent) => {
    this.#didSwipe = false;
    if (event.touches.length != 1) {
      this.#start = undefined;
      return;
    }
    const { identifier, clientX: x, clientY: y } = event.touches[0];
    this.#start = this.options.canStartAt(x, y) ? { identifier, x, y } : undefined;
  };

  #onTouchMove = (event: TouchEvent) => {
    const start = this.#start;
    if (!start || this.#didSwipe) {
      return;
    }
    const touch = Array.from(event.touches).find((touch) => touch.identifier == start.identifier);
    if (!touch || event.touches.length != 1) {
      this.#start = undefined;
      return;
    }

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.hypot(dx, dy) < (this.options.distance ?? 12)) {
      return;
    }
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    const axisRatio = this.options.axisRatio ?? 1.5;
    let direction: Direction | undefined;
    if (absDx >= absDy * axisRatio) {
      direction = dx > 0 ? "right" : "left";
    } else if (absDy >= absDx * axisRatio) {
      direction = dy > 0 ? "down" : "up";
    }
    if (!direction) {
      return; // (diagonal so far: it may still become a swipe)
    }
    this.#didSwipe = true;
    this.options.onSwipe(direction);
  };

  #onTouchEnd = (event: TouchEvent) => {
    if (this.#didSwipe && event.cancelable) {
      event.preventDefault(); // (so the button it started on isn't clicked)
    }
    if (event.touches.length == 0) {
      this.#start = undefined;
      this.#didSwipe = false;
    }
  };
  #onTouchCancel = () => {
    this.#start = undefined;
    this.#didSwipe = false;
  };
}

/** what a double tap can still click on iOS (the controls people tap twice quickly) */
const doubleTapClickableNodeNames = ["BUTTON", "SWITCH", "CHECKBOX", "DROPDOWN"];

/**
 * iOS: a quick second tap zooms the page instead of clicking (even with user-scalable=no). This keeps the second tap a
 * tap: it cancels the zoom, and clicks the control it landed on.
 */
export class DoubleTapController implements ReactiveController {
  /** how soon a second tap counts as a double tap (ms) */
  doubleTapTime = 700;
  /** how far a tap can move and still click (px) */
  tapDistance = 10;

  #lastTapTime = 0;
  #touchStart?: { x: number; y: number };
  #abortController?: AbortController;

  constructor(host: ReactiveControllerHost) {
    host.addController(this);
  }

  /** forget the last tap (eg after changing tab, so the next tap is a first tap) */
  reset() {
    this.#lastTapTime = 0;
  }

  hostConnected() {
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;
    document.addEventListener("touchstart", this.#onTouchStart, { signal, passive: true });
    document.addEventListener("touchend", this.#onTouchEnd, { signal, passive: false });
  }
  hostDisconnected() {
    this.#abortController?.abort();
    this.#abortController = undefined;
  }

  #onTouchStart = (event: TouchEvent) => {
    if (event.touches.length != 1) {
      return;
    }
    const { clientX: x, clientY: y } = event.touches[0];
    this.#touchStart = { x, y };
  };

  #onTouchEnd = (event: TouchEvent) => {
    if (event.changedTouches.length != 1 || event.touches.length != 0) {
      return;
    }
    const target = event.target as Element;
    const touch = event.changedTouches[0];

    // (an element with a dblclick handler isn't double-tap zoomed by iOS: Web Awesome buttons get one on their inner
    // button)
    const dblclickTarget =
      target.nodeName == "WA-BUTTON" ? target.shadowRoot?.querySelector("button") : (target as HTMLElement);
    if (dblclickTarget && !dblclickTarget.ondblclick) {
      dblclickTarget.ondblclick = () => {};
    }

    const now = event.timeStamp;
    const timeSinceLastTap = now - this.#lastTapTime;
    this.#lastTapTime = now;

    const isEditing = document.activeElement?.nodeName.includes("INPUT") ?? false;
    const isDoubleTap =
      timeSinceLastTap > 0 &&
      timeSinceLastTap < this.doubleTapTime &&
      !target.nodeName.includes("BUTTON") &&
      !target.nodeName.includes("INPUT") &&
      !isEditing;
    if (!isDoubleTap) {
      return;
    }

    event.preventDefault(); // (no zoom)
    const control = event
      .composedPath()
      .find((element) =>
        doubleTapClickableNodeNames.some((nodeName) => (element as Element).nodeName?.includes(nodeName)),
      ) as HTMLElement | undefined;
    const start = this.#touchStart;
    const distance = start ? Math.hypot(touch.clientX - start.x, touch.clientY - start.y) : Infinity;
    if (control && distance < this.tapDistance) {
      control.click();
    }
  };
}
