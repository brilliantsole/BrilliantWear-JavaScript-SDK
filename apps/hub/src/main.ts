// URLPattern (for @lit-labs/router) where the browser doesn't have it yet
if (!("URLPattern" in globalThis)) {
  await import("urlpattern-polyfill");
}

// Web Awesome: its theme, utility classes and native styles, then every component the app uses (each registers
// itself: there's no autoloader in a build)
import "@awesome.me/webawesome/dist/styles/themes/default.css";
import "@awesome.me/webawesome/dist/styles/utilities.css";
import "@awesome.me/webawesome/dist/styles/native.css";
import "@awesome.me/webawesome/dist/components/animation/animation.js";
import "@awesome.me/webawesome/dist/components/badge/badge.js";
import "@awesome.me/webawesome/dist/components/breadcrumb/breadcrumb.js";
import "@awesome.me/webawesome/dist/components/breadcrumb-item/breadcrumb-item.js";
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/button-group/button-group.js";
import "@awesome.me/webawesome/dist/components/card/card.js";
import "@awesome.me/webawesome/dist/components/checkbox/checkbox.js";
import "@awesome.me/webawesome/dist/components/divider/divider.js";
import "@awesome.me/webawesome/dist/components/dropdown/dropdown.js";
import "@awesome.me/webawesome/dist/components/dropdown-item/dropdown-item.js";
import "@awesome.me/webawesome/dist/components/icon/icon.js";
import "@awesome.me/webawesome/dist/components/input/input.js";
import "@awesome.me/webawesome/dist/components/resize-observer/resize-observer.js";
import "@awesome.me/webawesome/dist/components/spinner/spinner.js";
import "@awesome.me/webawesome/dist/components/switch/switch.js";
import "@awesome.me/webawesome/dist/components/zoomable-frame/zoomable-frame.js";
import { setIconPath } from "@awesome.me/webawesome/dist/utilities/base-path.js";

import * as BW from "brilliantwear";
import { setupBluetooth } from "./sdk/platform.ts";
import { registerServiceWorker } from "./pwa.ts";
import "./styles/index.css";
import "./lit/components/AppHub.ts";

// icons from the app itself (see icons.ts), not a CDN: they work offline
setIconPath(new URL("icons", document.baseURI).href);

// (in place of Web Awesome's autoloader, which shows the page once its components are defined: they are now)
document.documentElement.classList.remove("wa-cloak");

await setupBluetooth();

// (a new version is used the next time the app opens: it never reloads while it's in use)
registerServiceWorker();

// the SDK in the console (for debugging: eg BW.DeviceManager.connectedDevices, BW.LogManager.setPrintLevels(...))
Object.assign(globalThis, { BW });
