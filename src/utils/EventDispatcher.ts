import autoBind from "auto-bind";
import { createLogger } from "./Logger.ts";
import { OneOrMany } from "./TypeScriptUtils.ts";
import EventStream from "./EventStream.ts";

const logger = createLogger("EventDispatcher", { log: false });

export const wildcardEventType = "*" as const;
export type WildcardEventType = typeof wildcardEventType;
/** what a listener can listen to: an event type, or the wildcard (every event) */
export type ListenerEventType<EventType extends string> = EventType | WildcardEventType;

export type EventMap<
  Target,
  EventType extends string,
  EventMessages extends Partial<Record<EventType, any>>,
> = {
  [T in keyof EventMessages]: {
    type: T;
    target: Target;
    message: EventMessages[T];
  };
} & {
  [wildcardEventType]: {
    [T in keyof EventMessages]: {
      type: T;
      target: Target;
      message: EventMessages[T];
    };
  }[keyof EventMessages];
};

export type EventListenerMap<
  Target extends any,
  EventType extends string,
  EventMessages extends Partial<Record<EventType, any>>,
> = {
  [T in keyof EventMessages]: (event: {
    type: T;
    target: Target;
    message: EventMessages[T];
  }) => void;
} & {
  [wildcardEventType]: (event: Event<Target, EventType, EventMessages>) => void;
};

export type Event<
  Target extends any,
  EventType extends string,
  EventMessages extends Partial<Record<EventType, any>>,
> = EventMap<Target, EventType, EventMessages>[keyof EventMessages];

/** each event type's event, and every event for the wildcard (an indexed object type: quick for editors to look up) */
type ListenerEvents<
  Target,
  EventType extends string,
  EventMessages extends Partial<Record<EventType, any>>,
> = {
  [K in EventType]: { type: K; target: Target; message: EventMessages[K] };
} & { [wildcardEventType]: Event<Target, EventType, EventMessages> };

export type ListenerEvent<
  Target,
  EventType extends string,
  EventMessages extends Partial<Record<EventType, any>>,
  T extends EventType | WildcardEventType,
> = ListenerEvents<Target, EventType, EventMessages>[T];

export type ListenerObject<
  Target,
  EventType extends string,
  EventMessages extends Partial<Record<EventType, any>>,
  T extends EventType | WildcardEventType,
> = {
  listener: (event: ListenerEvent<Target, EventType, EventMessages, T>) => void;
  once?: boolean;
  shouldRemove?: boolean;
};

type BoundEventListener<
  Target,
  EventType extends string,
  EventMessages extends Partial<Record<EventType, any>>,
  K extends EventType | typeof wildcardEventType,
> = (event: ListenerEvent<Target, EventType, EventMessages, K>) => void;

export type BoundEventListeners<
  Target,
  EventType extends string,
  EventMessages extends Partial<Record<EventType, any>>,
> = {
  [K in EventType | typeof wildcardEventType]?: OneOrMany<
    BoundEventListener<Target, EventType, EventMessages, K>
  >;
};

export type EventDispatcherTypes<
  Target,
  EventType extends string,
  EventMessages extends Partial<Record<EventType, any>>,
> = {
  Event: Event<Target, EventType, EventMessages>;
  EventMap: EventMap<Target, EventType, EventMessages>;
  EventListenerMap: EventListenerMap<Target, EventType, EventMessages>;
  BoundEventListeners: BoundEventListeners<Target, EventType, EventMessages>;
  EventDispatcher: EventDispatcher<Target, EventType, EventMessages>;
};

export type EventDispatcherOptions = {
  once?: boolean;
  immediate?: boolean;
  signal?: AbortSignal;
};
export const DefaultEventDispatcherOptions: EventDispatcherOptions = {
  once: false,
  immediate: false,
};

export type EventDispatcherListenerObject = {
  listener: Function;
  shouldRemove?: boolean;
  signalAbortController?: AbortController;
} & EventDispatcherOptions;

class EventDispatcher<
  Target extends any,
  EventType extends string,
  EventMessages extends Partial<Record<EventType, any>>,
> {
  #listeners: Partial<
    Record<EventType | WildcardEventType, EventDispatcherListenerObject[]>
  > = {};
  #latestEvents: Partial<{
    [K in EventType]: {
      type: K;
      target: Target;
      message: EventMessages[K];
    };
  }> = {};
  get latestEvents() {
    return this.#latestEvents;
  }

  getLatestMessage<K extends EventType>(type: K): EventMessages[K] | undefined {
    return this.#latestEvents[type]?.message;
  }

  #target!: Target;
  #validEventTypes!: readonly EventType[];
  #changeKeys?: readonly EventType[];

  /**
   * @param changeKeys events named after a value of the target (eg "name" for `device.name`): each also dispatches a
   * "change" event, `{ key }`, so one listener can follow every value (validEventTypes must include "change")
   */
  constructor(
    target: Target,
    validEventTypes: readonly EventType[],
    changeKeys?: readonly EventType[],
  ) {
    autoBind(this);

    this.#target = target;
    this.#validEventTypes = validEventTypes;
    this.#changeKeys = changeKeys;
    logger.assertWithError(
      !changeKeys || validEventTypes.includes("change" as EventType),
      `eventTypes must include "change" when there are changeKeys`,
    );

    logger.assertWithError(
      // @ts-expect-error
      !validEventTypes.includes(wildcardEventType),
      `eventTypes cannot include the wildcardSymbol "${wildcardEventType}"`,
    );
  }

  #isValidEventType(type: any): type is EventType {
    return this.#validEventTypes.includes(type);
  }
  #isValidListenerType(
    type: EventType | WildcardEventType,
  ): type is EventType | WildcardEventType {
    return (
      type === wildcardEventType ||
      this.#validEventTypes.includes(type as EventType)
    );
  }

  #updateListeners<T extends ListenerEventType<EventType>>(type: T) {
    if (!this.#listeners[type]) return;
    this.#listeners[type] = this.#listeners[type]!.filter(
      (listenerObj) => !listenerObj.shouldRemove,
    );
  }

  addEventListener<T extends ListenerEventType<EventType>>(
    type: T,
    listener: (
      event: ListenerEvent<Target, EventType, EventMessages, T>,
    ) => void,
    options: EventDispatcherOptions = structuredClone(
      DefaultEventDispatcherOptions,
    ),
  ): void {
    if (!this.#isValidListenerType(type)) {
      throw new Error(`Invalid event type: ${type}`);
    }

    // (like the DOM: a signal that's already aborted adds nothing)
    if (options.signal?.aborted) {
      logger.log(`not adding "${type}" listener: its signal is already aborted`);
      return;
    }

    if (!this.#listeners[type]) {
      this.#listeners[type] = [];
      logger.log(
        `creating "${type}" listeners array`,
        this.#listeners[type]!,
      );
    }
    // (like the DOM: adding a listener that's already added does nothing, whatever its options)
    const alreadyAdded = this.#listeners[type].some(
      (listenerObject) => listenerObject.listener === listener && !listenerObject.shouldRemove,
    );
    if (alreadyAdded) {
      logger.log("already added listener");
      return;
    }
    let signalAbortController: AbortController | undefined;
    if (options.signal) {
      signalAbortController = new AbortController();
      logger.log(`listening to "abort" signal`);
      options.signal.addEventListener(
        "abort",
        () => {
          logger.log(
            `removing "${type}" listener after receiving "abort" signal`,
          );
          this.removeEventListener<T>(type, listener);
        },
        { once: true, signal: signalAbortController.signal },
      );
    }
    const listenerObject: EventDispatcherListenerObject = {
      listener,
      once: options.once,
      immediate: options.immediate,
      signal: options.signal,
      signalAbortController,
    };
    logger.log(`adding "${type}" listener`, listenerObject);
    this.#listeners[type]!.push(listenerObject);

    logger.log(
      `currently have ${this.#listeners[type]!.length} "${type}" listeners`,
    );

    if (options.immediate && type != wildcardEventType) {
      const latestEvent = this.#latestEvents[type];

      if (latestEvent) {
        this.#invokeListener(
          listenerObject,
          latestEvent.type,
          latestEvent.message,
        );

        this.#updateListeners(type);
      }
    }
  }

  removeEventListener<T extends ListenerEventType<EventType>>(
    type: T,
    listener: (
      event: ListenerEvent<Target, EventType, EventMessages, T>,
    ) => void,
  ): void {
    if (!this.#isValidListenerType(type)) {
      throw new Error(`Invalid event type: ${type}`);
    }

    if (!this.#listeners[type]) return;

    logger.log(`removing "${type}" listener...`, listener);
    let foundListener = false;
    this.#listeners[type]!.forEach((listenerObj) => {
      const isListenerToRemove = listenerObj.listener === listener;
      if (isListenerToRemove) {
        logger.log(`flagging "${type}" listener for removal`, listener);
        listenerObj.shouldRemove = true;
        listenerObj?.signalAbortController?.abort();
        foundListener = true;
      }
    });

    if (foundListener) {
      this.#updateListeners(type);
    }
  }

  removeEventListeners<T extends ListenerEventType<EventType>>(type: T): void {
    if (!this.#isValidListenerType(type)) {
      throw new Error(`Invalid event type: ${type}`);
    }

    if (!this.#listeners[type]) return;

    logger.log(`removing "${type}" listeners...`);
    this.#listeners[type] = [];
  }

  removeAllEventListeners(): void {
    logger.log(`removing listeners...`);
    this.#listeners = {};
  }

  dispatchEvent<T extends EventType>(type: T, message: EventMessages[T]): void {
    if (!this.#isValidEventType(type)) {
      throw new Error(`Invalid event type: ${type}`);
    }

    this.#latestEvents[type] = {
      type,
      target: this.#target,
      message,
    };

    this.#dispatchEvent(type, message);
    this.#dispatchEvent(type, message, true);

    if (this.#changeKeys?.includes(type)) {
      this.dispatchEvent("change" as EventType, { key: type } as EventMessages[EventType]);
    }
  }
  #invokeListener<T extends EventType>(
    listenerObject: EventDispatcherListenerObject,
    type: T,
    message: EventMessages[T],
  ) {
    logger.log(`dispatching "${type}" listener`, listenerObject);
    try {
      listenerObject.listener({ type, target: this.#target, message });
    } catch (error) {
      logger.error(error);
    }

    if (listenerObject.once) {
      logger.log(`flagging "${type}" listener`, listenerObject);
      listenerObject.shouldRemove = true;
    }
  }
  #dispatchEvent<T extends EventType>(
    type: T,
    message: EventMessages[T],
    isWildcard = false,
  ): void {
    if (!this.#isValidEventType(type)) {
      throw new Error(`Invalid event type: ${type}`);
    }

    const listenersType = isWildcard ? wildcardEventType : type;

    if (!this.#listeners[listenersType]) return;

    // Take a snapshot of listeners at this moment
    const listenersSnapshot = [...this.#listeners[listenersType]!];

    listenersSnapshot.forEach((listenerObj) => {
      if (listenerObj.shouldRemove) {
        return;
      }
      this.#invokeListener(listenerObj, type, message);
    });

    this.#updateListeners(listenersType);
  }

  /** rejects with the signal's reason if it aborts first (like Node's `events.once()`) */
  waitForEvent<T extends EventType>(
    type: T,
    options: { immediate?: boolean; signal?: AbortSignal } = {},
  ): Promise<ListenerEvent<Target, EventType, EventMessages, T>> {
    const { signal, immediate } = options;
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(signal.reason);
        return;
      }
      const onAbort = () => {
        this.removeEventListener(type, listener);
        reject(signal!.reason);
      };
      const listener = (event: ListenerEvent<Target, EventType, EventMessages, T>) => {
        signal?.removeEventListener("abort", onAbort);
        resolve(event);
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      this.addEventListener(type, listener, { once: true, immediate });
    });
  }
}

export default EventDispatcher;

/**
 * Something you can listen to: the SDK's classes with events (Device, DeviceManager, the scanners, clients...) extend
 * it. Each event has a `type`, its `target` (the object) and a `message`.
 */
export abstract class Listenable<
  Target,
  EventType extends string,
  EventMessages extends Partial<Record<EventType, any>>,
> {
  #eventDispatcher: EventDispatcher<Target, EventType, EventMessages>;

  /** @internal */
  constructor(eventTypes: readonly EventType[], changeKeys?: readonly EventType[]) {
    this.#eventDispatcher = new EventDispatcher(this as unknown as Target, eventTypes, changeKeys);
    // (bound, so they can be passed around, eg `const { addEventListener } = device`; not enumerable, so they don't
    // show when the object is logged or spread)
    for (const name of [
      "addEventListener",
      "removeEventListener",
      "removeEventListeners",
      "removeAllEventListeners",
      "waitForEvent",
      "stream",
    ] as const) {
      Object.defineProperty(this, name, {
        value: (this[name] as Function).bind(this),
        writable: true,
        configurable: true,
        enumerable: false,
      });
    }
  }

  /**
   * Calls `listener` with each event of this `type` (or every event, for `"*"`). Adding a listener that's already
   * added does nothing.
   * @param options.once remove the listener after its first event
   * @param options.immediate also call it now with the latest event of this type, if there's been one (eg to get a
   * value that was set before you started listening)
   * @param options.signal remove the listener when this signal aborts (nothing is added if it's already aborted)
   */
  addEventListener<T extends ListenerEventType<EventType>>(
    type: T,
    listener: (event: ListenerEvent<Target, EventType, EventMessages, T>) => void,
    options?: EventDispatcherOptions,
  ): void {
    this.#eventDispatcher.addEventListener(type, listener, options);
  }

  /** Removes a listener added with {@link addEventListener} */
  removeEventListener<T extends ListenerEventType<EventType>>(
    type: T,
    listener: (event: ListenerEvent<Target, EventType, EventMessages, T>) => void,
  ): void {
    this.#eventDispatcher.removeEventListener(type, listener);
  }

  /** Removes every listener of this `type` */
  removeEventListeners<T extends ListenerEventType<EventType>>(type: T): void {
    this.#eventDispatcher.removeEventListeners(type);
  }

  /** Removes every listener */
  removeAllEventListeners(): void {
    this.#eventDispatcher.removeAllEventListeners();
  }

  /**
   * Resolves with the next event of this `type`.
   * @param options.immediate resolve now with the latest event of this type, if there's been one
   * @param options.signal reject with the signal's reason if it aborts first
   */
  waitForEvent<T extends EventType>(
    type: T,
    options?: { immediate?: boolean; signal?: AbortSignal },
  ): Promise<ListenerEvent<Target, EventType, EventMessages, T>> {
    return this.#eventDispatcher.waitForEvent(type, options);
  }

  /**
   * A stream of this `type`'s event messages, to filter, transform and stop, then subscribe to or loop over (see
   * {@link EventStream}). Nothing listens until you subscribe.
   * @param options.immediate start with the latest message of this type, if there's been one (eg the current value)
   * @example
   * const values = await device.stream("pressure").take(100).toArray();
   * device.stream("batteryLevel", { immediate: true }).until("notConnected").subscribe(({ batteryLevel }) => {...});
   */
  stream<T extends EventType>(
    type: T,
    options: { immediate?: boolean } = {},
  ): EventStream<EventMessages[T], EventType> {
    const { immediate } = options;
    return new EventStream<EventMessages[T], EventType>(
      (emit, _end, signal) =>
        this.addEventListener(type, (event) => emit(event.message as EventMessages[T]), { signal, immediate }),
      (type) => this.stream(type),
    );
  }

  /** @internal (the SDK's own classes dispatch on it, and share it with their parts) */
  protected get eventDispatcher() {
    return this.#eventDispatcher;
  }
  /** @internal */
  protected dispatchEvent<T extends EventType>(type: T, message: EventMessages[T]): void {
    this.#eventDispatcher.dispatchEvent(type, message);
  }
}
