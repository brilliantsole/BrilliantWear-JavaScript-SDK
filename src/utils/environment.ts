type ENVIRONMENT_FLAG = "__BRILLIANTWEAR__DEV__" | "__BRILLIANTWEAR__PROD__";
// Set when the SDK is built (tsdown.config.ts "define"). Running the source directly, it's undefined: dev
declare const __BRILLIANTWEAR__ENVIRONMENT__: ENVIRONMENT_FLAG | undefined;

const environment: ENVIRONMENT_FLAG =
  typeof __BRILLIANTWEAR__ENVIRONMENT__ == "string"
    ? __BRILLIANTWEAR__ENVIRONMENT__
    : "__BRILLIANTWEAR__DEV__";
const isInProduction = environment == "__BRILLIANTWEAR__PROD__";
const isInDev = environment == "__BRILLIANTWEAR__DEV__";

// https://github.com/flexdinesh/browser-or-node/blob/master/src/index.ts
const isInBrowser =
  typeof window !== "undefined" && typeof window?.document !== "undefined";
let isInIframe = false;
try {
  isInIframe = window.self !== window.top;
} catch {
  isInIframe = true;
}

// (WKWebView's bridge to the app: not in the standard Window type)
declare global {
  interface Window {
    webkit?: { messageHandlers?: unknown };
  }
}

const isInWKWebView =
  typeof window !== "undefined" &&
  typeof window?.webkit?.messageHandlers !== "undefined";

const isInNode =
  typeof process !== "undefined" && process?.versions?.node != null;

const userAgent = (isInBrowser && navigator.userAgent) || "";

const isInBluefy = isInBrowser && /Bluefy/i.test(userAgent);
const isInWebBLE = isInBrowser && /WebBLE/i.test(userAgent);

const isAndroid = isInBrowser && /Android/i.test(userAgent);
const isSafari =
  isInBrowser && /Safari/i.test(userAgent) && !/Chrome/i.test(userAgent);

const isIOS = isInBrowser && /iPad|iPhone|iPod/i.test(userAgent);
const isMac = isInBrowser && /Macintosh/i.test(userAgent);

export {
  isInDev,
  isInProduction,
  isInBrowser,
  isInIframe,
  isInWKWebView,
  isInNode,
  isAndroid,
  isInBluefy,
  isInWebBLE,
  isSafari,
  isIOS,
  isMac,
};
