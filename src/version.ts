// Replaced when the SDK is built (see rollup.config.js). The defaults are what you get running the source directly.
const __BRILLIANTWEAR__VERSION__: string = "dev";
const __BRILLIANTWEAR__BUILD_TIME__: string = "";

/** The SDK's version - package.json's "version" when it was built, e.g. "0.0.11" ("dev" if running from source) */
export const Version: string = __BRILLIANTWEAR__VERSION__;

/** When this build of the SDK was made (ISO 8601), e.g. "2026-12-14T16:21:00.000Z" ("" if running from source) */
export const BuildTime: string = __BRILLIANTWEAR__BUILD_TIME__;
