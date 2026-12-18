// Only one copy of the SDK can run in a page (or Node process): two would each keep their own devices and both try to
// use the same connections. Each copy records itself under a global symbol, and a second copy throws, saying which
// copies they are. The same version loaded again from the same file (a dev server reloading the SDK's code, often with
// "?t=..." added to its address) just takes over the record. Imported first by index.ts, so it runs before anything else
import { BuildTime, Version } from "./version.ts";

type BrilliantWearInstance = {
  version?: string;
  buildTime?: string;
  /** the file it was loaded from ("" if unknown) */
  url?: string;
  stack?: string;
};

const INSTANCE_KEY = Symbol.for("brilliantwear");

let url = "";
try {
  url = import.meta.url ?? "";
} catch {}

const current: BrilliantWearInstance = {
  version: Version,
  buildTime: BuildTime,
  url,
  // (where it was loaded from: the stack without its "Error" line)
  stack: (new Error().stack ?? "").split("\n").slice(1).join("\n"),
};

const describeInstance = (instance: BrilliantWearInstance) => {
  if (instance.version == undefined) {
    return "an older build (from before versions were recorded)";
  }
  const parts = [instance.version];
  if (instance.buildTime) parts.push(`built ${instance.buildTime}`);
  if (instance.url) parts.push(`from ${instance.url}`);
  return parts.join(", ");
};

const globals = globalThis as { [INSTANCE_KEY]?: BrilliantWearInstance };
const existing = globals[INSTANCE_KEY];
if (existing) {
  const withoutQuery = (url = "") => url.replace(/[?#].*$/, "");
  const isReload = !!url && withoutQuery(existing.url) == withoutQuery(url) && existing.version == Version;
  if (!isReload) {
    throw new Error(
      `Two copies of brilliantwear are loaded: ${describeInstance(existing)}, and this one, ${describeInstance(current)}. ` +
        `Only one can run, since both would try to connect to the same devices: load the SDK once.\n` +
        `The first was loaded from: ${existing.stack ?? "(unknown)"}`,
    );
  }
}
globals[INSTANCE_KEY] = current;

export {};
