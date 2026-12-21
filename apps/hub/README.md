# App Hub

The app hub (`examples/app-hub`) as an installable web app (PWA): the same design and layout, in TypeScript, built
with [Vite](https://vite.dev) from npm packages ([Lit](https://lit.dev), [Web Awesome](https://webawesome.com), the
Lit labs packages) instead of CDNs. The build goes to `examples/app/`.

It runs in a browser (with Web Bluetooth), or inside a [Capacitor](https://capacitorjs.com) app with a Bluetooth
plugin (see `src/sdk/platform.ts`).

## Running it

The app uses the SDK from this repo (`"brilliantwear": "file:../.."`), so build the SDK first:

```sh
npm run build          # in the repo's root: the SDK
cd apps/hub
npm install
npm run dev            # a dev server, with hot reload
npm run build          # type checks, then builds to examples/app/
npm run preview        # serves the build
```

After changing the SDK, run its `npm run build` again: the app uses the SDK's build, like any other app would.

## What's different from examples/app-hub

The components, router and styles started as the same files, as TypeScript (`src/lit/`, `src/utils/`). Besides that:

- **npm instead of CDNs**: `index.html` loads `src/main.ts`, which imports Web Awesome's styles and the components the
  app uses. Icons are bundled from `@fortawesome/fontawesome-free` (only the ones listed in `src/icons.ts`), so the app
  needs nothing from the network.
- **A PWA**: `vite-plugin-pwa` precaches the app, so it opens offline and can be installed. A new version waits for
  the next reload (`src/pwa.ts`), so it never interrupts a connection.
- **The mini apps are plain pages** (`public/apps/basic/`, `public/apps/lit/`): HTML and JavaScript, not built, the
  way a mini app hosted anywhere else would be. The build copies them to `examples/app/apps/`, and they load the SDK
  from the repo's build (`../../../../build/browser/brilliantwear.js`, which the dev server serves too). The service
  worker keeps the last copy of what they load, so they open offline after the first time.
- **The SDK's state as signals** (`src/sdk/`): see below.
- **The app's state as stores** (`src/state/`), instead of Lit contexts: see below.
- **The app element split by concern** (`src/lit/components/app/`): see below.

## The SDK as signals

`src/sdk/signals.ts` turns the SDK's values into signals:

```ts
value(device, "batteryLevel"); // device.batteryLevel, updated with the "batteryLevel" event
fromEvents(DeviceManager, ["devices"], () => DeviceManager.devices); // anything else that changes with events
```

The SDK names each value's event after it (`device.name` changes with the `"name"` event), so `value()` works for any
of them. A component that reads a signal (`SignalWatcher`) re-renders when it changes, and a signal only listens to
the SDK while something on screen reads it.

`src/sdk/devices.ts` has what the devices tab shows: `devices` (`DeviceManager.devices`: one entry per physical device,
with its `Device` and/or `DiscoveredDevice`), `connectedDevices`, the scanner (`isScanning`, `isScanningAvailable`) and
`webSocketClients`. The scanner is the first one that can scan here: a Capacitor app's plugin, or in a browser the
devices it remembers (`BW.WebBluetoothScanner`, behind Chrome flags), which then show with a Connect button that opens
no picker. A device card reads its entry's values with `value()`.

## The app's state

`src/state/` holds the app's own state as stores: a signal you can also subscribe to.

- `settings.ts`: the settings, kept in `localStorage` (as `hub.<name>`) and in step between tabs. Each has `reset()`.
- `environment.ts`: what the browser says (touch, reduced motion, orientation, the theme, fullscreen, battery,
  Bluetooth). `toggleFullscreen()` is here too.
- `app.ts`: the active tab, the navigation state, the header's side and whether it's hidden.

```ts
import { isLeftHanded } from "../state/settings.ts";

isLeftHanded.get(); // in render(): a SignalWatcher component re-renders when it changes
isLeftHanded.set(true);
new StoreController(this, isLeftHanded, (value) => ...); // or run code when it changes, while connected
```

A setting's switch is one element: `<bw-setting-toggle label="..." .setting=${isLeftHanded}>` (or
`<bw-settings-group-toggle>` for a switch over several).

`src/sdk/signals.ts` also has `SignalController`, to run code when one of the SDK's signals changes (eg pulsing the scan
button while scanning).

## The app element

`AppHub.ts` keeps the header (its side, hiding, flipping) and the tabs' router, and uses controllers in
`src/lit/components/app/` for the rest:

- `gestures.ts`: swipes (change tab, hide the header) and the iOS double-tap guard.
- `theme.ts`: the theme's circle reveal from the pointer, and the `theme-color` meta tag.
- `tab-layout.ts`: the tab's size and scrolling, and the overlays around the main area.
- `viewport.ts`: the iOS viewport fixes (scroll position after the keyboard, coming back to the page).
- `flip-on-charge.ts`: flipping the header to the side away from the charger.
- `root-attributes.ts`: settings shown as attributes on `<html>`, for the CSS.

## Styles

`src/styles/index.css` imports the app's styles in order, one file per concern (the layout, the header, the tab, the
layers…), with the view transitions in `src/styles/transitions/`. The components render into the page (no shadow DOM),
so these style them too; the build bundles them into one file.

## Adding things

- **A mini app**: add its folder (with an `index.html`) under `public/apps/`.
- **An icon**: add its Font Awesome name to `src/icons.ts` (the build checks it exists).
- **A Web Awesome component**: import it in `src/main.ts`.

## In a Capacitor app

Add `@capacitor-community/bluetooth-le` or `@capgo/capacitor-bluetooth-low-energy` to the native app: the hub finds
whichever it has, and scans and connects through it (`BW.useBluetoothAdapter`). Point Capacitor's `webDir` at
`examples/app` (or copy the build).
