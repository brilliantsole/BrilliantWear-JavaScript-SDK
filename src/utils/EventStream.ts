import { createLogger } from "./Logger.ts";

const logger = createLogger("EventStream", { log: false });

/** starts one subscription: `emit` values, call `end` when done, and stop everything when `signal` aborts */
type Start<T> = (emit: (value: T) => void, end: () => void, signal: AbortSignal) => void;

export interface EventStreamSubscribeOptions {
  /** ends the subscription when it aborts */
  signal?: AbortSignal;
  /**
   * called once when the subscription ends: by an operator (eg `take`), by `until`, by the signal, or by calling the
   * function `subscribe` returned
   */
  onEnd?: () => void;
}

export interface EventStreamWindowOptions {
  /** arrays of this many values (only full ones: a partial array when the stream ends is dropped) */
  count?: number;
  /** with `count`: how many values to move between arrays (default `count`, so arrays don't overlap; less overlaps) */
  step?: number;
  /** or arrays of the values in each period of this many milliseconds (empty periods are skipped) */
  ms?: number;
}

/**
 * A stream of an object's events, from its `stream()` method (eg `device.stream("pressure")`), that you can filter,
 * transform and stop, then `subscribe` to, `await` (`first`, `toArray`), or loop over with `for await`.
 *
 * - Values are the events' messages (eg `{ pressure, timestamp }`).
 * - Nothing listens until you subscribe, and each subscription has its own listener. Subscribing doesn't change the
 *   device: a sensor stream is empty until you turn the sensor on with `setSensorConfiguration`.
 * - `filter`, `map`, `take` and `toArray` work like the same methods on arrays (and on the web's Observables).
 * - Every operator returns a new stream: the one you called it on is unchanged.
 * @demo tflite-training
 */
export class EventStream<T, EventType extends string = never> {
  #start: Start<T>;
  #source?: (type: EventType) => EventStream<unknown, any>;

  /** @internal (streams come from the SDK's objects: `device.stream(type)`) */
  constructor(start: Start<T>, source?: (type: EventType) => EventStream<unknown, any>) {
    this.#start = start;
    this.#source = source;
  }

  #derive<U>(start: Start<U>) {
    return new EventStream<U, EventType>(start, this.#source);
  }
  #toStream(stop: EventType | EventStream<unknown, any>) {
    if (typeof stop == "string") {
      logger.assertWithError(this.#source, `this stream has no events to stop on ("${stop}")`);
      return this.#source!(stop);
    }
    return stop;
  }

  /**
   * Calls `next` with each value until the stream ends.
   * @returns a function that ends the subscription
   */
  subscribe(next: (value: T) => void, options: EventStreamSubscribeOptions = {}): () => void {
    const { signal, onEnd } = options;
    const controller = new AbortController();
    let ended = false;
    const end = () => {
      if (ended) {
        return;
      }
      ended = true;
      controller.abort();
      signal?.removeEventListener("abort", end);
      try {
        onEnd?.();
      } catch (error) {
        logger.error(error);
      }
    };
    if (signal?.aborted) {
      end();
      return end;
    }
    signal?.addEventListener("abort", end, { once: true });
    this.#start(
      (value) => {
        if (!ended) {
          next(value);
        }
      },
      end,
      controller.signal,
    );
    return end;
  }

  // BUILDING BLOCKS (like arrays' methods)

  /** only the values `predicate` returns true for */
  filter<S extends T>(predicate: (value: T, index: number) => value is S): EventStream<S, EventType>;
  filter(predicate: (value: T, index: number) => boolean): EventStream<T, EventType>;
  filter(predicate: (value: T, index: number) => boolean) {
    return this.#derive<T>((emit, end, signal) => {
      let index = 0;
      this.subscribe((value) => predicate(value, index++) && emit(value), { signal, onEnd: end });
    });
  }

  /** each value transformed */
  map<U>(transform: (value: T, index: number) => U): EventStream<U, EventType> {
    return this.#derive<U>((emit, end, signal) => {
      let index = 0;
      this.subscribe((value) => emit(transform(value, index++)), { signal, onEnd: end });
    });
  }

  /** the first `count` values, then it ends */
  take(count: number): EventStream<T, EventType> {
    return this.#derive<T>((emit, end, signal) => {
      if (count <= 0) {
        end();
        return;
      }
      let taken = 0;
      this.subscribe(
        (value) => {
          emit(value);
          if (++taken >= count) {
            end();
          }
        },
        { signal, onEnd: end },
      );
    });
  }

  /** resolves with the first value (rejects if the stream ends first, or with the signal's reason if it aborts) */
  first(options: { signal?: AbortSignal } = {}): Promise<T> {
    const { signal } = options;
    return new Promise((resolve, reject) => {
      let resolved = false;
      this.take(1).subscribe(
        (value) => {
          resolved = true;
          resolve(value);
        },
        {
          signal,
          onEnd: () => {
            if (!resolved) {
              reject(signal?.aborted ? signal.reason : new Error("the stream ended before its first value"));
            }
          },
        },
      );
    });
  }

  /**
   * resolves with every value once the stream ends - so end it, eg with `take` or `until` (rejects with the signal's
   * reason if it aborts)
   */
  toArray(options: { signal?: AbortSignal } = {}): Promise<T[]> {
    const { signal } = options;
    return new Promise((resolve, reject) => {
      const values: T[] = [];
      this.subscribe((value) => values.push(value), {
        signal,
        onEnd: () => (signal?.aborted ? reject(signal.reason) : resolve(values)),
      });
    });
  }

  // OURS

  /**
   * ends the stream when `stop` happens: an event of the same object (eg `"notConnected"`), another stream's first
   * value, or a signal aborting
   */
  until(stop: EventType | EventStream<unknown, any> | AbortSignal): EventStream<T, EventType> {
    return this.#derive<T>((emit, end, signal) => {
      if (stop instanceof AbortSignal) {
        if (stop.aborted) {
          end();
          return;
        }
        stop.addEventListener("abort", end, { once: true, signal });
      } else {
        this.#toStream(stop).take(1).subscribe(end, { signal });
      }
      this.subscribe(emit, { signal, onEnd: end });
    });
  }

  /** at most one value every `ms` milliseconds: the first right away, then the latest (eg for updating a UI) */
  throttle(ms: number): EventStream<T, EventType> {
    return this.#latestPer((callback) => {
      const timeout = setTimeout(callback, ms);
      return () => clearTimeout(timeout);
    });
  }

  /**
   * at most one value per animation frame: the first right away, then the latest (eg for drawing a chart; outside
   * browsers, about 60 per second)
   */
  perFrame(): EventStream<T, EventType> {
    return this.#latestPer((callback) => {
      if (typeof requestAnimationFrame == "function") {
        const frame = requestAnimationFrame(callback);
        return () => cancelAnimationFrame(frame);
      }
      const timeout = setTimeout(callback, 1000 / 60);
      return () => clearTimeout(timeout);
    });
  }
  /** (the last value isn't lost: it's sent when the wait is over, or when the stream ends) */
  #latestPer(schedule: (callback: () => void) => () => void) {
    return this.#derive<T>((emit, end, signal) => {
      let cancel: (() => void) | undefined;
      let latest: { value: T } | undefined;
      const onWaited = () => {
        cancel = undefined;
        if (latest) {
          const { value } = latest;
          latest = undefined;
          emit(value);
          cancel = schedule(onWaited);
        }
      };
      signal.addEventListener("abort", () => cancel?.(), { once: true });
      this.subscribe(
        (value) => {
          if (cancel) {
            latest = { value };
          } else {
            emit(value);
            cancel = schedule(onWaited);
          }
        },
        {
          signal,
          onEnd: () => {
            if (latest) {
              emit(latest.value);
            }
            end();
          },
        },
      );
    });
  }

  /**
   * arrays of values: `{ count: 50 }` (each 50 values), `{ count: 50, step: 10 }` (the last 50, every 10 values), or
   * `{ ms: 1000 }` (each second's values)
   */
  window(options: EventStreamWindowOptions): EventStream<T[], EventType> {
    const { count, ms } = options;
    logger.assertWithError(
      (count != undefined) != (ms != undefined),
      "window needs either count or ms",
    );
    if (ms != undefined) {
      logger.assertWithError(ms > 0, "window's ms must be more than 0");
      return this.#derive<T[]>((emit, end, signal) => {
        let values: T[] = [];
        const interval = setInterval(() => {
          if (values.length > 0) {
            const _values = values;
            values = [];
            emit(_values);
          }
        }, ms);
        signal.addEventListener("abort", () => clearInterval(interval), { once: true });
        this.subscribe((value) => values.push(value), { signal, onEnd: end });
      });
    }
    const step = options.step ?? count!;
    logger.assertWithError(
      Number.isInteger(count) && count! >= 1 && Number.isInteger(step) && step >= 1,
      "window's count and step must be whole numbers of at least 1",
    );
    return this.#derive<T[]>((emit, end, signal) => {
      let values: T[] = [];
      let skip = 0;
      this.subscribe(
        (value) => {
          if (skip > 0) {
            skip--;
            return;
          }
          values.push(value);
          if (values.length == count) {
            emit(values.slice());
            if (step >= count!) {
              values = [];
              skip = step - count!;
            } else {
              values.splice(0, step);
            }
          }
        },
        { signal, onEnd: end },
      );
    });
  }

  /**
   * after each `trigger` (an event of the same object, eg `"tapDetector"`, or another stream's values), an array of
   * the next `count` values (a new trigger starts a new array)
   */
  after(trigger: EventType | EventStream<unknown, any>, count: number): EventStream<T[], EventType> {
    logger.assertWithError(Number.isInteger(count) && count >= 1, "after's count must be a whole number of at least 1");
    return this.#derive<T[]>((emit, end, signal) => {
      let values: T[] | undefined;
      this.#toStream(trigger).subscribe(() => (values = []), { signal });
      this.subscribe(
        (value) => {
          if (!values) {
            return;
          }
          values.push(value);
          if (values.length == count) {
            const _values = values;
            values = undefined;
            emit(_values);
          }
        },
        { signal, onEnd: end },
      );
    });
  }

  // LOOPING

  /**
   * the values, for `for await (const value of stream.values())` (stops listening when the loop ends)
   * @param options.bufferSize how many values to keep while the loop is busy: the oldest are dropped past it
   * (default 100)
   */
  values(options: { bufferSize?: number; signal?: AbortSignal } = {}): AsyncIterableIterator<T> {
    const { bufferSize = 100, signal } = options;
    const queue: T[] = [];
    let waiting: ((result: IteratorResult<T>) => void) | undefined;
    let ended = false;
    const unsubscribe = this.subscribe(
      (value) => {
        if (waiting) {
          const resolve = waiting;
          waiting = undefined;
          resolve({ value, done: false });
          return;
        }
        queue.push(value);
        if (queue.length > bufferSize) {
          queue.shift();
        }
      },
      {
        signal,
        onEnd: () => {
          ended = true;
          if (waiting) {
            const resolve = waiting;
            waiting = undefined;
            resolve({ value: undefined, done: true });
          }
        },
      },
    );
    const iterator: AsyncIterableIterator<T> = {
      next: () => {
        if (queue.length > 0) {
          return Promise.resolve({ value: queue.shift()!, done: false });
        }
        if (ended) {
          return Promise.resolve({ value: undefined, done: true });
        }
        return new Promise((resolve) => (waiting = resolve));
      },
      return: () => {
        queue.length = 0;
        unsubscribe();
        return Promise.resolve({ value: undefined, done: true });
      },
      [Symbol.asyncIterator]() {
        return iterator;
      },
    };
    return iterator;
  }
  /** `for await (const value of stream)` - the same as `stream.values()` */
  [Symbol.asyncIterator](): AsyncIterableIterator<T> {
    return this.values();
  }
}

export default EventStream;
