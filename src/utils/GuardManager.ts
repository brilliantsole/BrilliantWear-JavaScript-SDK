import { createLogger } from "./Logger.ts";

const logger = createLogger("GuardManager");

/** returns whether to allow it (every guard has to). A guard that throws refuses (the error is logged) */
export type Guard<TArgs extends unknown[]> = (...args: TArgs) => boolean;

export type GuardManagerOptions = {
  signal?: AbortSignal;
};
export const DefaultGuardManagerOptions: GuardManagerOptions = {};

export type GuardManagerObject<TArgs extends unknown[]> = {
  guard: Guard<TArgs>;
  signalAbortController?: AbortController;
} & GuardManagerOptions;

class GuardManager<TArgs extends unknown[]> {
  #guardObjects: GuardManagerObject<TArgs>[] = [];
  #findGuardObjectByGuard(guard: Guard<TArgs>) {
    return this.#guardObjects.find((guardObject) => guardObject.guard == guard);
  }

  add(
    guard: Guard<TArgs>,
    options: GuardManagerOptions = structuredClone(DefaultGuardManagerOptions),
  ): void {
    if (this.#findGuardObjectByGuard(guard)) {
      logger.log("already added guard", guard);
      return;
    }
    let signalAbortController: AbortController | undefined;
    if (options?.signal) {
      signalAbortController = new AbortController();
      options.signal.addEventListener(
        "abort",
        () => {
          this.remove(guard);
        },
        { once: true, signal: signalAbortController.signal },
      );
    }
    const { signal } = options;
    this.#guardObjects.push({ guard, signal, signalAbortController });
  }

  remove(guard: Guard<TArgs>): void {
    const guardObject = this.#findGuardObjectByGuard(guard);
    if (!guardObject) {
      return;
    }
    guardObject.signalAbortController?.abort();
    this.#guardObjects.splice(this.#guardObjects.indexOf(guardObject), 1);
  }

  /** whether every guard allows it (a guard that throws refuses: one guard's mistake doesn't stop the messages) */
  evaluate(...args: TArgs): boolean {
    return this.#guardObjects.every((guardObject) => {
      try {
        return guardObject.guard(...args);
      } catch (error) {
        logger.error("a guard threw (counted as refusing)", error);
        return false;
      }
    });
  }

  clear() {
    // (a copy: removing changes the list)
    this.#guardObjects.slice().forEach((guardObject) => {
      this.remove(guardObject.guard);
    });
  }

  get length() {
    return this.#guardObjects.length;
  }
  get isEmpty() {
    return this.length == 0;
  }
}

export default GuardManager;
