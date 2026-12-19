// How the SDK calls its own display methods, apart from how apps call them.
//
// Apps call display methods with their own arguments only (e.g. displayManager.show(sendImmediately)). The SDK's own
// calls also say:
// - isSending: the display canvas is sending what was drawn on it to the device (it's not a new drawing)
// - displayCanvas: which display canvas forwarded the call to the device's display manager (so it isn't forwarded
//   back to it)
// They're not parameters, so apps never see them: the SDK calls with callDisplayInternal, and the method reads them
// with takeDisplayInternalCall as it starts (before anything else can run, so no other call can take them).
// e.g. callDisplayInternal({ isSending: true }, displayManager.show, sendImmediately)

import { createConsole } from "../../utils/Console.ts";
import type DisplayCanvas from "./DisplayCanvas.ts";

const _console = createConsole("DisplayInternalCall", { log: false });

export interface DisplayInternalCall {
  /** the display canvas is sending what was drawn on it to the device (not a new drawing) */
  isSending?: boolean;
  /** the display canvas that forwarded this call to the device's display manager */
  displayCanvas?: DisplayCanvas;
}

/** the call a display method is about to receive (read and cleared by takeDisplayInternalCall) */
let pendingCall: DisplayInternalCall | undefined;

/** the first line of a display method that the SDK calls with callDisplayInternal: what the call said ({} for apps) */
export function takeDisplayInternalCall(): DisplayInternalCall {
  const call = pendingCall ?? {};
  pendingCall = undefined;
  return call;
}

const isEmpty = (call: DisplayInternalCall) => call.isSending === undefined && call.displayCanvas === undefined;

/**
 * runs callback (which calls one display method) with the call pending: the method takes it as it starts.
 * (a method that doesn't take it is a mistake in the SDK: logged, and the call cleared so nothing else takes it)
 */
export function runWithDisplayInternalCall<T>(call: DisplayInternalCall, methodName: string, callback: () => T): T {
  if (isEmpty(call)) {
    return callback();
  }
  const previousCall = pendingCall;
  pendingCall = call;
  try {
    return callback();
  } finally {
    if (pendingCall === call) {
      _console.error(`"${methodName}" didn't take its internal call (it should start with takeDisplayInternalCall)`);
    }
    pendingCall = previousCall;
  }
}

/**
 * calls a display method from inside the SDK, e.g. callDisplayInternal({ isSending: true }, displayManager.show, sendImmediately)
 * (display managers and canvases bind their methods, so they can be passed like this. The arguments are evaluated
 * before the call is pending, so a display method used in them can't take it)
 */
export function callDisplayInternal<Args extends any[], Result>(
  call: DisplayInternalCall,
  method: (...args: Args) => Result,
  ...args: Args
): Result {
  return runWithDisplayInternalCall(call, method.name.replace(/^bound /, ""), () => method(...args));
}
