import { Signal } from "@lit-labs/signals";
import type { ReactiveController, ReactiveControllerHost } from "lit";

export type StoreListener<T> = (value: T, oldValue: T) => void;

export interface StoreOptions<T> {
  /** whether two values are the same (then setting it changes nothing). Default: Object.is */
  equals?: (a: T, b: T) => boolean;
}

/**
 * A value the app shares (a setting, a media query, the header's side...): a signal, so components that read it in
 * render() (SignalWatcher) re-render when it changes, plus listeners for code that does something when it changes.
 * Listeners are called right away (synchronously), in the order they subscribed.
 */
export class Store<T> {
  #signal: Signal.State<T>;
  #listeners = new Set<StoreListener<T>>();
  #equals: (a: T, b: T) => boolean;

  constructor(value: T, options: StoreOptions<T> = {}) {
    this.#equals = options.equals ?? Object.is;
    // (the store decides what's a change, so the signal always takes the new value)
    this.#signal = new Signal.State(value, { equals: () => false });
  }

  /** its value (read in render(), the component re-renders when it changes) */
  get(): T {
    return this.#signal.get();
  }
  /** its value, without the reader re-rendering when it changes */
  peek(): T {
    return Signal.subtle.untrack(() => this.#signal.get());
  }

  /**
   * @param force call the listeners even if the value is the same (eg after changing an object in place)
   * @returns whether it changed (or was forced)
   */
  set(value: T, { force = false } = {}): boolean {
    const oldValue = this.peek();
    if (!force && this.#equals(value, oldValue)) {
      return false;
    }
    this.#signal.set(value);
    this.#listeners.forEach((listener) => listener(value, oldValue));
    return true;
  }
  update(change: (value: T) => T) {
    return this.set(change(this.peek()));
  }

  /** @returns a function that unsubscribes */
  subscribe(listener: StoreListener<T>, { immediate = false } = {}): () => void {
    this.#listeners.add(listener);
    if (immediate) {
      const value = this.peek();
      listener(value, value);
    }
    return () => this.#listeners.delete(listener);
  }
}

/** a Store saved in localStorage (and updated when another tab changes it). reset() goes back to its default */
export class StoredStore<T> extends Store<T> {
  readonly key: string;
  readonly defaultValue: T;

  constructor(
    key: string,
    defaultValue: T,
    options: StoreOptions<T> & {
      serialize?: (value: T) => unknown;
      parse?: (serialized: any) => T;
    } = {},
  ) {
    const storageKey = `hub.${key}`;
    const serialize = options.serialize ?? ((value) => value);
    const parse = options.parse ?? ((serialized) => serialized as T);
    let value = defaultValue;
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved != null) {
        value = parse(JSON.parse(saved));
      }
    } catch (error) {
      console.error(`couldn't load "${storageKey}"`, error);
    }
    super(value, options);
    this.key = storageKey;
    this.defaultValue = defaultValue;

    let isLoading = false;
    this.subscribe((value) => {
      if (isLoading) {
        return;
      }
      try {
        localStorage.setItem(storageKey, JSON.stringify(serialize(value)));
      } catch (error) {
        console.error(`couldn't save "${storageKey}"`, error);
      }
    });
    window.addEventListener("storage", (event) => {
      if (event.storageArea != localStorage || event.key != storageKey) {
        return;
      }
      isLoading = true;
      try {
        this.set(event.newValue == null ? defaultValue : parse(JSON.parse(event.newValue)));
      } finally {
        isLoading = false;
      }
    });
  }

  reset() {
    localStorage.removeItem(this.key);
    this.set(this.defaultValue);
  }
}

/** whether a media query matches, eg mediaQueryStore("(pointer: coarse)") */
export function mediaQueryStore(query: string) {
  const mediaQuery = window.matchMedia(query);
  const store = new Store(mediaQuery.matches);
  mediaQuery.addEventListener("change", () => store.set(mediaQuery.matches));
  return store;
}

/** a store whose value is worked out by "read", again whenever one of the events fires */
export function eventStore<T>(
  read: () => T,
  listen: (update: () => void) => void,
  options?: StoreOptions<T>,
) {
  const store = new Store(read(), options);
  listen(() => store.set(read()));
  return store;
}

/**
 * Calls "callback" with a store's value while the component is connected: when it connects (unless immediate is
 * false), and whenever it changes after that. Then the component updates (unless requestUpdate is false)
 */
export class StoreController<T> implements ReactiveController {
  #unsubscribe?: () => void;
  constructor(
    private host: ReactiveControllerHost,
    private store: Store<T>,
    private callback: StoreListener<T>,
    private options: { immediate?: boolean; requestUpdate?: boolean } = {},
  ) {
    host.addController(this);
  }
  hostConnected() {
    this.#unsubscribe = this.store.subscribe(
      (value, oldValue) => {
        this.callback(value, oldValue);
        if (this.options.requestUpdate ?? true) {
          this.host.requestUpdate();
        }
      },
      { immediate: this.options.immediate ?? true },
    );
  }
  hostDisconnected() {
    this.#unsubscribe?.();
    this.#unsubscribe = undefined;
  }
}

/** shallow equality, for stores of small objects (eg { type, angle }) */
export function shallowEqual<T extends object>(a: T, b: T) {
  if (a === b) {
    return true;
  }
  const keys = Object.keys(a) as (keyof T)[];
  return keys.length == Object.keys(b).length && keys.every((key) => Object.is(a[key], b[key]));
}
