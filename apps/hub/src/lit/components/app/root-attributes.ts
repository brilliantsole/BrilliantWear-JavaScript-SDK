import type { ReactiveControllerHost } from "lit";
import { Store, StoreController } from "../../../state/store.ts";

/** keeps an attribute on the document (<html>) in step with a store, eg for CSS: `[data-scroll-assist] ...` */
export function rootAttribute<T>(
  host: ReactiveControllerHost,
  name: string,
  store: Store<T>,
  isSet: (value: T) => boolean = Boolean,
) {
  return new StoreController(host, store, (value) => document.documentElement.toggleAttribute(name, isSet(value)), {
    requestUpdate: false,
  });
}
