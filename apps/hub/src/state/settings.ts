import { StoredStore } from "./store.ts";

/*
 * The user's settings (saved in localStorage)
 */

// INTERFACE
export const isLeftHanded = new StoredStore("isLeftHanded", false);
/** keep the header on the same side of the screen when it rotates (landscape) */
export const anchorHeader = new StoredStore("anchorHeader", false);
export const scrollAssist = new StoredStore("scrollAssist", false);
/** flip the header to the other side when the device starts charging (eg plugged in on that side) */
export const flipOnCharge = new StoredStore("flipOnCharge", false);

// GESTURES
export const swipeToChangeTab = new StoredStore("swipeToChangeTab", true);
export const swipeToHideHeader = new StoredStore("swipeToHideHeader", true);

// APPEARANCE
export type Theme = "light" | "dark";
export type ThemeSelection = Theme | "system";
export const selectedTheme = new StoredStore<ThemeSelection>("selectedTheme", "system");
export const disableTransitions = new StoredStore("disableTransitions", false);
export const disableViewTransitions = new StoredStore(
  "disableViewTransitions",
  !document.startViewTransition,
);

// ACTION BUTTONS (the corner buttons, on touch screens)
export const flipActionButton = new StoredStore("flipActionButton", true);
export const toggleThemeActionButton = new StoredStore("toggleThemeActionButton", false);
export const toggleFullscreenActionButton = new StoredStore("toggleFullscreenActionButton", false);
export const toggleHeaderHiddenActionButton = new StoredStore("toggleHeaderHiddenActionButton", false);

// LAYERS (the mini apps that are open)
export interface Layer {
  src: string;
  /** (the layer's iframe, once it's on the page: not saved) */
  iframe?: HTMLIFrameElement;
}
export const layers = new StoredStore<Layer[]>("layers", [{ src: "apps/basic/" }], {
  serialize: (layers) => layers.map(({ src }) => ({ src })),
});
