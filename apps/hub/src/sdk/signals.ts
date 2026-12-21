import { Signal } from "@lit-labs/signals";
import type { ReactiveController, ReactiveControllerHost } from "lit";

/** anything in the SDK with events (devices, managers, scanners, clients...) */
export interface SDKEventTarget {
  addEventListener(type: any, listener: () => void, options?: { signal?: AbortSignal }): void;
}

/**
 * A signal for a value in the SDK that changes with its events, eg
 * `fromEvents(DeviceManager, ["devices"], () => DeviceManager.devices)`: components that read it update when it changes.
 *
 * It only listens to the SDK while something is watching it (a rendered component), so unused ones cost nothing.
 */
export function fromEvents<T>(
  target: SDKEventTarget,
  eventTypes: readonly string[],
  read: () => T,
  options?: Signal.Options<T>,
): Signal.Computed<T> {
  let abortController: AbortController | undefined;
  const bump = () => version.set(version.get() + 1);
  const version = new Signal.State(0, {
    [Signal.subtle.watched]() {
      abortController = new AbortController();
      for (const eventType of eventTypes) {
        target.addEventListener(eventType, bump, { signal: abortController.signal });
      }
      // (it may have changed while nothing was listening; a signal can't be written while it's being watched)
      queueMicrotask(bump);
    },
    [Signal.subtle.unwatched]() {
      abortController?.abort();
      abortController = undefined;
    },
  });
  return new Signal.Computed(() => {
    version.get();
    return read();
  }, options);
}

/**
 * `target[key]` as a signal, eg `value(device, "name")`: the SDK names each value's event after it, so this listens to
 * the event of the same name. Made once per target and key, then reused
 */
export function value<T extends SDKEventTarget, K extends keyof T & string>(
  target: T,
  key: K,
): Signal.Computed<T[K]> {
  let signals = valueSignals.get(target);
  if (!signals) {
    signals = new Map();
    valueSignals.set(target, signals);
  }
  let signal = signals.get(key);
  if (!signal) {
    signal = fromEvents(target, [key], () => target[key]);
    signals.set(key, signal);
  }
  return signal as Signal.Computed<T[K]>;
}
const valueSignals = new WeakMap<object, Map<string, Signal.Computed<unknown>>>();

/** fromEvents for an object that's created once per key (eg a device's signals): made the first time, then reused */
export function cachedPerObject<K extends object, V>(create: (key: K) => V): (key: K) => V {
  const cache = new WeakMap<K, V>();
  return (key) => {
    let value = cache.get(key);
    if (!value) {
      value = create(key);
      cache.set(key, value);
    }
    return value;
  };
}

/** like cachedPerObject, for strings and numbers (eg a bluetoothId) */
export function cachedPerKey<K extends string | number, V>(create: (key: K) => V): (key: K) => V {
  const cache = new Map<K, V>();
  return (key) => {
    let value = cache.get(key);
    if (!value) {
      value = create(key);
      cache.set(key, value);
    }
    return value;
  };
}

/** `equals` for list signals: the same items in the same order count as unchanged (so nothing re-renders) */
export function sameItems<T>(a: readonly T[], b: readonly T[]) {
  return a.length == b.length && a.every((item, index) => item === b[index]);
}

/**
 * Calls "callback" after a signal changes, while the host is connected (and once when it connects, unless "immediate" is
 * false). (a Watcher is only told a signal *may* have changed, so the callback runs after a microtask, and may get the
 * same value again)
 */
export class SignalController<T> implements ReactiveController {
  #watcher?: Signal.subtle.Watcher;
  constructor(
    host: ReactiveControllerHost,
    public signal: Signal.State<T> | Signal.Computed<T>,
    public callback: (value: T, options: { initial: boolean }) => void,
    public options: { immediate?: boolean } = {},
  ) {
    host.addController(this);
  }
  hostConnected() {
    const watcher = new Signal.subtle.Watcher(async () => {
      await 0;
      this.callback(this.signal.get(), { initial: false });
      watcher.watch();
    });
    this.#watcher = watcher;
    watcher.watch(this.signal);
    if (this.options.immediate ?? true) {
      this.callback(this.signal.get(), { initial: true });
    }
  }
  hostDisconnected() {
    this.#watcher?.unwatch(this.signal);
    this.#watcher = undefined;
  }
}
