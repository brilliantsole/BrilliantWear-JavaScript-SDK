import * as BW from "brilliantwear";
import { Store, mediaQueryStore, eventStore, shallowEqual } from "./store.ts";
import { selectedTheme, type Theme } from "./settings.ts";

/*
 * The device and browser the app is running on (they change on their own: rotating, plugging in...)
 */

export const touchEnabled = mediaQueryStore("(pointer: coarse)");
export const reducedMotion = mediaQueryStore("(prefers-reduced-motion: reduce)");

export type ViewportOrientation = "landscape" | "portrait";
const isLandscape = mediaQueryStore("(orientation: landscape)");
export const viewportOrientation = new Store<ViewportOrientation>(isLandscape.peek() ? "landscape" : "portrait");
isLandscape.subscribe((isLandscape) => viewportOrientation.set(isLandscape ? "landscape" : "portrait"));

export const screenOrientation = eventStore(
  () => {
    const { type, angle } = window.screen.orientation;
    return { type, angle };
  },
  (update) => window.screen.orientation.addEventListener("change", update),
  { equals: shallowEqual },
);

// THEME
const isSystemDark = mediaQueryStore("(prefers-color-scheme: dark)");
export const systemTheme = new Store<Theme>(isSystemDark.peek() ? "dark" : "light");
isSystemDark.subscribe((isDark) => systemTheme.set(isDark ? "dark" : "light"));
/** the theme shown: the selected one, or the system's */
export const theme = new Store<Theme>(getTheme());
function getTheme(): Theme {
  const selected = selectedTheme.peek();
  return selected == "system" ? systemTheme.peek() : selected;
}
selectedTheme.subscribe(() => theme.set(getTheme()));
systemTheme.subscribe(() => theme.set(getTheme()));

/** whether the page's text runs left to right (the dir attribute) */
export const isLeftToRight = eventStore(
  () => getComputedStyle(document.documentElement).direction == "ltr",
  (update) =>
    new MutationObserver(update).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["dir"],
    }),
);

// FULLSCREEN
export const fullscreen = eventStore(
  () => ({
    // (WebKit's fullscreen API isn't for the page: it's off on iOS)
    isEnabled: document.fullscreenEnabled && !(window as any).webkit,
    isFullscreen: Boolean(document.fullscreenElement),
  }),
  (update) => document.addEventListener("fullscreenchange", update),
  { equals: shallowEqual },
);
document.addEventListener("fullscreenerror", (event) => console.error("fullscreenerror", event));
export function toggleFullscreen(force?: boolean) {
  const shouldEnterFullscreen = force ?? !document.fullscreenElement;
  if (shouldEnterFullscreen && !document.fullscreenElement) {
    document.documentElement.requestFullscreen();
  } else if (!shouldEnterFullscreen && document.fullscreenElement) {
    document.exitFullscreen();
  }
}

/** whether the page is hidden (another tab, or the app is in the background) */
export const isPageHidden = eventStore(
  () => document.hidden,
  (update) => document.addEventListener("visibilitychange", update),
);

// BATTERY (Chrome; undefined where the browser doesn't say)
export interface BatteryState {
  charging: boolean;
  level: number;
  chargingTime: number;
  dischargingTime: number;
}
export const battery = new Store<BatteryState | undefined>(undefined, {
  equals: (a, b) => (a && b ? shallowEqual(a, b) : a === b),
});
if ("getBattery" in navigator) {
  (navigator as any).getBattery().then((batteryManager: any) => {
    const update = () => {
      const { charging, level, chargingTime, dischargingTime } = batteryManager;
      battery.set({ charging, level, chargingTime, dischargingTime });
    };
    ["chargingchange", "levelchange", "chargingtimechange", "dischargingtimechange"].forEach((type) =>
      batteryManager.addEventListener(type, update),
    );
    update();
  });
}

// BLUETOOTH
export interface BluetoothState {
  /** Web Bluetooth (the browser's) */
  isWebBluetoothAvailable: boolean;
  /** a scanner (eg a Capacitor app's Bluetooth plugin) */
  isBluetoothScanningAvailable: boolean;
  /** the page around this one opens its Web Bluetooth chooser for it (eg this hub in an iframe without Bluetooth) */
  isParentBluetoothAvailable: boolean;
  /** any of them */
  isBluetoothAvailable: boolean;
}
function getBluetoothState(): BluetoothState {
  const isBluetoothScanningAvailable = BW.ScannerManager.scanners.some(
    (scanner) => scanner.isScanningAvailable && !scanner.isClient,
  );
  const isWebBluetoothAvailable = BW.DeviceManager.canConnectViaBluetooth;
  const isParentBluetoothAvailable = BW.WindowClient.canConnectViaBluetooth;
  return {
    isWebBluetoothAvailable,
    isBluetoothScanningAvailable,
    isParentBluetoothAvailable,
    isBluetoothAvailable: isWebBluetoothAvailable || isBluetoothScanningAvailable || isParentBluetoothAvailable,
  };
}
export const bluetooth = new Store<BluetoothState>(getBluetoothState(), { equals: shallowEqual });
const updateBluetooth = () => bluetooth.set(getBluetoothState());
BW.DeviceManager.addEventListener("canConnectViaBluetooth", updateBluetooth);
BW.WindowClient.addEventListener("canConnectViaBluetooth", updateBluetooth);
BW.ScannerManager.addEventListener("scannerIsScanningAvailable", updateBluetooth);

