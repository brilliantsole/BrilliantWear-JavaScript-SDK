// The browser build's entry (build/browser/brilliantwear.js and the UMD build, build/umd/brilliantwear.js): everything both builds have (index.ts),
// plus what only browsers have
export * from "./index.ts";

import {
  default as WindowManagerServer,
  WindowManagerServerClient,
} from "./window/WindowManagerServer.ts";
export { WindowManagerServer, type WindowManagerServerClient };

import { default as WindowManagerClient } from "./window/WindowManagerClient.ts";
export { WindowManagerClient };

import { default as WindowServer } from "./server/window/WindowServer.ts";
export { WindowServer };

import { default as WindowClient } from "./server/window/WindowClient.ts";
export { WindowClient };

// other pages of this origin using the SDK: one is the server of the others (see BroadcastManager)
import {
  default as BroadcastManager,
  BroadcastRole,
  BroadcastManagerClient,
} from "./broadcast/BroadcastManager.ts";
export { BroadcastManager, type BroadcastRole, type BroadcastManagerClient };

// the devices this browser remembers, found by their advertisements (see WebBluetoothScanner)
import { default as WebBluetoothScanner } from "./scanner/WebBluetoothScanner.ts";
export { WebBluetoothScanner };

import { default as BroadcastServer } from "./server/broadcast/BroadcastServer.ts";
export { BroadcastServer };

import { default as BroadcastClient } from "./server/broadcast/BroadcastClient.ts";
export { BroadcastClient };

import {
  default as DisplayCanvas,
  DisplayCanvasEvent,
  DisplayCanvasEventMap,
  DisplayCanvasEventListenerMap,
  DisplaySimulatedLatency,
  DisplaySimulatedLatencyPreset,
  DisplaySimulatedLatencyPresets,
} from "./actuator/display/DisplayCanvas.ts";
export {
  DisplayCanvas,
  type DisplayCanvasEvent,
  type DisplayCanvasEventMap,
  type DisplayCanvasEventListenerMap,
  type DisplaySimulatedLatency,
  type DisplaySimulatedLatencyPreset,
  DisplaySimulatedLatencyPresets,
};

import {
  default as DisplayCanvasManager,
  DisplayCanvasManagerEvent,
  DisplayCanvasManagerEventMap,
  DisplayCanvasManagerEventListenerMap,
} from "./actuator/display/DisplayCanvasManager.ts";
export {
  DisplayCanvasManager,
  type DisplayCanvasManagerEvent,
  type DisplayCanvasManagerEventMap,
  type DisplayCanvasManagerEventListenerMap,
};

// (types only: the fonts from parseFont are opentype.js Fonts, which loads when the first font is used)
import type { Font, Glyph } from "opentype.js";
export type { Font, Glyph };

import { default as WebSocketClient } from "./server/websocket/WebSocketClient.ts";
export { WebSocketClient };
