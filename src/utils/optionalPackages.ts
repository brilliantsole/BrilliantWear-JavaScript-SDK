// Node packages the SDK uses only for some features (Bluetooth, recording camera video): they're optional, so
// installing the SDK doesn't pull in native builds an app doesn't use. Each is loaded the first time it's needed;
// a missing one throws an error that says what to install. (Node only: the browser build doesn't include this.)

import { createRequire } from "module";

const require = createRequire(import.meta.url);

const loadedPackages = new Map<string, any>();
/** why an installed package couldn't be loaded (eg its native part wasn't built for this computer) */
const loadErrors = new Map<string, Error>();

function isMissing(error: any, name: string) {
  return (
    error?.code == "MODULE_NOT_FOUND" &&
    String(error.message).includes(`'${name}'`)
  );
}

/**
 * The package, or undefined if it isn't installed or can't be loaded - so a feature the app doesn't use never
 * stops the SDK from loading (an installed package that fails to load is reported once, with console.warn)
 */
export function tryLoadOptionalPackage<T = any>(name: string): T | undefined {
  if (loadedPackages.has(name)) {
    return loadedPackages.get(name);
  }
  if (loadErrors.has(name)) {
    return undefined;
  }
  try {
    const loadedPackage = require(name);
    loadedPackages.set(name, loadedPackage);
    return loadedPackage;
  } catch (error) {
    if (!isMissing(error, name)) {
      loadErrors.set(name, error as Error);
      console.warn(
        `[brilliantwear] "${name}" is installed but couldn't be loaded: ${(error as Error).message}`,
      );
    }
    return undefined;
  }
}

/** the error for a package that isn't installed (or couldn't be loaded): it says what to install */
export function missingOptionalPackageError(name: string, feature: string) {
  const loadError = loadErrors.get(name);
  if (loadError) {
    return new Error(
      `${feature} in Node needs the "${name}" package, which is installed but couldn't be loaded (try reinstalling it with "npm i ${name}"): ${loadError.message}`,
      { cause: loadError },
    );
  }
  return new Error(
    `${feature} in Node needs the "${name}" package: install it with "npm i ${name}"`,
  );
}

/** the package, or throws saying what to install */
export function loadOptionalPackage<T = any>(name: string, feature: string): T {
  const loadedPackage = tryLoadOptionalPackage<T>(name);
  if (loadedPackage == undefined) {
    throw missingOptionalPackageError(name, feature);
  }
  return loadedPackage;
}
