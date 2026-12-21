import { createLogger } from "./Logger.ts";

const logger = createLogger("EventUtils", { log: false });

export type BoundGenericEventListeners = {
  [eventType: string]: Function | Function[];
};

export function addEventListeners(
  target: any,
  boundEventListeners: BoundGenericEventListeners,
  options?: AddEventListenerOptions,
) {
  let addEventListener =
    target.addEventListener ||
    target.addListener ||
    target.on ||
    target.addEventListener;
  logger.assertWithError(
    addEventListener,
    "no add listener function found for target",
  );
  addEventListener = addEventListener.bind(target);
  Object.entries(boundEventListeners).forEach(([eventType, eventListeners]) => {
    eventListeners = Array.isArray(eventListeners)
      ? eventListeners
      : [eventListeners];
    eventListeners.forEach((eventListener) => {
      addEventListener(eventType, eventListener, options);
    });
  });
}

export function removeEventListeners(
  target: any,
  boundEventListeners: BoundGenericEventListeners,
) {
  let removeEventListener =
    target.removeEventListener ||
    target.removeListener ||
    target.removeEventListener;
  logger.assertWithError(
    removeEventListener,
    "no remove listener function found for target",
  );
  removeEventListener = removeEventListener.bind(target);
  Object.entries(boundEventListeners).forEach(([eventType, eventListeners]) => {
    eventListeners = Array.isArray(eventListeners)
      ? eventListeners
      : [eventListeners];
    eventListeners.forEach((eventListener) => {
      removeEventListener(eventType, eventListener);
    });
  });
}
