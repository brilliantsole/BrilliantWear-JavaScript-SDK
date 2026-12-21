import { Store, shallowEqual } from "./store.ts";

/*
 * The app's own state (where it is, how it's laid out)
 */

/** the tab that's showing (eg "devices") */
export const activeTab = new Store<string | undefined>(undefined);

export interface NavigationState {
  route: string;
  hash?: string;
}
/** the router's state for the current page (eg { route: "/devices" }) */
export const navigationState = new Store<NavigationState | undefined>(undefined, {
  equals: (a, b) => (a && b ? shallowEqual(a, b) : a === b),
});

export type HeaderSide = "left" | "right" | "top" | "bottom";
export const headerSide = new Store<HeaderSide>("bottom");
export const isHeaderHidden = new Store(false);
