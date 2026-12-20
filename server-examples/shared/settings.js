// An example's settings, kept in a JSON file next to it (made on the first change), so they last between runs and can
// be edited by hand while the server is stopped.

import { readFileSync, writeFileSync } from "node:fs";

/**
 * @template T
 * @param {string | URL} file
 * @param {T} defaults used for anything the file doesn't have (and while there's no file)
 * @returns {T}
 */
export function loadSettings(file, defaults) {
  try {
    return { ...structuredClone(defaults), ...JSON.parse(readFileSync(file, "utf8")) };
  } catch (error) {
    if (error.code != "ENOENT") console.error(`couldn't read ${file}: ${error.message} (using the defaults)`);
    return structuredClone(defaults);
  }
}

/**
 * @param {string | URL} file
 * @param {object} settings
 */
export function saveSettings(file, settings) {
  writeFileSync(file, JSON.stringify(settings, null, 2) + "\n");
}
