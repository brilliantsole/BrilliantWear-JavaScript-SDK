// The SDK's build (tsdown, on Rolldown): `npm run build` makes everything below. `npm run dev` (scripts/dev.js) rebuilds
// build/browser/brilliantwear.js and build/node/brilliantwear.js on changes, as development builds (see devBuilds).
//
// build/
//   browser/  browsers and bundlers, as an ES module - import maps, Vite/webpack, bookmarklets (copy the whole folder)
//     brilliantwear.js (+ .d.ts)   the font/SVG/outline libraries are separate files, loaded when first used:
//     brilliantwear.min.js         brilliantwear-<library>[.min].js
//   umd/      a <script> tag: a single file that sets window.BW, everything inside
//     brilliantwear.js (+ .d.ts: the global BW, from scripts/finish-build.js)
//     brilliantwear.min.js
//   node/     Node (and Bun, Deno): its dependencies stay in node_modules
//     brilliantwear.js (+ .d.ts)   ES module (import)
//     brilliantwear.cjs (+ .d.cts) CommonJS (require)
//
// package.json's "exports" picks the right one: "brilliantwear" is the Node build in Node, the browser build elsewhere.
// Source maps only for the ES modules and the Node builds (the minified files are for production, and the UMD file is
// readable already: they'd make the npm package much bigger).
//
// The browser and Node builds differ by their entry (src/index.browser.ts / src/index.node.ts) and by the
// "#platform/..." files (src/platform/browser|node), picked by package.json "imports" for each platform.

import type { UserConfig } from "tsdown";
import type { Plugin, PreRenderedChunk } from "rolldown";
import MagicString from "magic-string";
import { readFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const buildTime = new Date().toISOString();

const name = "BW";
const fullName = "brilliantwear";

const banner = `/**
 * @copyright 2026 Brilliant Sole, Inc.
 * @license BUSL-1.1 (see LICENSE)
 * @version ${version}
 */`;

/** rebuilding on changes (--watch): a development build */
const isWatching = process.argv.some((arg) => arg == "--watch" || arg == "-w");

/** BW.Version, BW.BuildTime (src/version.ts), and the environment (src/utils/environment.ts: dev logs more) */
const define = {
  __BRILLIANTWEAR__VERSION__: JSON.stringify(version),
  __BRILLIANTWEAR__BUILD_TIME__: JSON.stringify(buildTime),
  __BRILLIANTWEAR__ENVIRONMENT__: JSON.stringify(
    isWatching ? "__BRILLIANTWEAR__DEV__" : "__BRILLIANTWEAR__PROD__",
  ),
};

/**
 * woff2-encoder/decompress compiles its WebAssembly as soon as it's imported (decoding it with atob, which isn't in
 * every JavaScript runtime, e.g. NativeScript or React Native): this starts it on the first decompress instead
 */
function lazyWoff2Decompress(): Plugin {
  const eager = "let C=new Promise(A=>{I({onRuntimeInitialized(){A(this)}})});";
  const loader = "async function g(){let A=await C;";
  return {
    name: "lazy-woff2-decompress",
    transform(code, id) {
      if (!/woff2-encoder[\\/]dist[\\/]decompress\.js$/.test(id)) {
        return null;
      }
      if (!code.includes(eager) || !code.includes(loader)) {
        this.error("woff2-encoder/decompress changed: update lazyWoff2Decompress in tsdown.config.ts");
      }
      const magicString = new MagicString(code);
      const eagerIndex = code.indexOf(eager);
      magicString.overwrite(eagerIndex, eagerIndex + eager.length, "let C;");
      const loaderIndex = code.indexOf(loader);
      magicString.overwrite(
        loaderIndex,
        loaderIndex + loader.length,
        "async function g(){C??=new Promise(A=>{I({onRuntimeInitialized(){A(this)}})});let A=await C;",
      );
      return { code: magicString.toString(), map: magicString.generateMap({ hires: true }) };
    },
  };
}

/**
 * names the files loaded later (the font, SVG and outline libraries) after their package (brilliantwear-opentype.js),
 * and Rolldown's helpers that they share with the main file brilliantwear-runtime.js
 */
const chunkFileNames = (suffix: string) => (chunkInfo: PreRenderedChunk) => {
  const packageName = chunkInfo.facadeModuleId?.match(/node_modules[\\/](?:@[^\\/]+[\\/])?([^\\/]+)/)?.[1];
  const name = (packageName ?? chunkInfo.name).replace(/\.js$/, "").replace(/^rolldown-runtime$/, "runtime");
  return `${fullName}-${name}${suffix}`;
};

/** what every build shares */
const common = {
  clean: false, // (each folder has two builds' files: npm run build empties build/ first)
  hash: false,
  sourcemap: true,
  define,
  banner,
  // (license notices and tree-shaking annotations are kept)
  outputOptions: { comments: { legal: true, annotation: true, jsdoc: false } },
  // (type declarations only where they're set: tsconfig.json's "declaration" would add them to every build)
  dts: false,
} satisfies UserConfig;

const browser = {
  ...common,
  outDir: "build/browser",
  entry: { [fullName]: "src/index.browser.ts" },
  platform: "browser",
  // (everything bundled: the browser has no node_modules)
  deps: { alwaysBundle: [/.*/], onlyBundle: false },
  plugins: [lazyWoff2Decompress()],
} satisfies UserConfig;

const node = {
  ...common,
  outDir: "build/node",
  entry: { [fullName]: "src/index.node.ts" },
  platform: "node",
  // (dependencies stay in node_modules; the optional ones - noble, sharp, webbluetooth, harfbuzzjs, @napi-rs/canvas -
  // load when first used, see src/utils/optionalPackages.ts)
  deps: {
    // (their types are copied into the type declarations, so apps type-check without @types/ws, @types/opentype.js or
    // noble - an optional package, installed only to use Bluetooth in Node. Web Bluetooth's types come from
    // @types/web-bluetooth, a dependency: see scripts/finish-build.js)
    dts: { alwaysBundle: ["ws", "opentype.js"] },
  },
} satisfies UserConfig;

/** build/browser/brilliantwear.js (what the examples load) */
const browserModule = {
  ...browser,
  format: "esm",
  dts: true, // build/browser/brilliantwear.d.ts
  outputOptions: {
    ...common.outputOptions,
    entryFileNames: "[name].js",
    chunkFileNames: chunkFileNames(".js"),
  },
} satisfies UserConfig;

/** build/node/brilliantwear.js (what the dev server's device hub loads) */
const nodeModule = {
  ...node,
  format: "esm",
  // build/node/brilliantwear.d.ts: "#platform/..." resolved to the Node files
  dts: { compilerOptions: { customConditions: ["node"] } },
  outputOptions: {
    ...common.outputOptions,
    entryFileNames: "[name].js",
    chunkFileNames: chunkFileNames(".js"),
  },
} satisfies UserConfig;

const builds = [
  // BROWSER
  browserModule,
  {
    ...browser,
    format: "esm",
    minify: true,
    sourcemap: false,
    outputOptions: {
      ...common.outputOptions,
      entryFileNames: "[name].min.js",
      chunkFileNames: chunkFileNames(".min.js"),
    },
  },
  {
    ...browser,
    outDir: "build/umd",
    format: "umd",
    globalName: name,
    // (readable already: its source map would be the package's biggest file, for little)
    sourcemap: false,
    // (import.meta.url, the file's address in src/instance.ts, is "" in a UMD file: as intended)
    suppressWarnings: [/EMPTY_IMPORT_META/],
    // (a single file: the libraries loaded later are in it)
    outputOptions: { ...common.outputOptions, entryFileNames: "[name].js", codeSplitting: false },
  },
  {
    ...browser,
    outDir: "build/umd",
    format: "umd",
    globalName: name,
    suppressWarnings: [/EMPTY_IMPORT_META/],
    minify: true,
    sourcemap: false,
    outputOptions: { ...common.outputOptions, entryFileNames: "[name].min.js", codeSplitting: false },
  },

  // NODE
  nodeModule,
  {
    ...node,
    format: "cjs",
    shims: true, // (import.meta.url, used to load the optional packages)
    // (its types, build/node/brilliantwear.d.cts, are a copy of the Node ES module's: see the "build" script)
    deps: {
      ...node.deps,
      // these are ES modules only, which require() can't load reliably: they go in the file
      alwaysBundle: ["auto-bind", "clipper2-ts", "svg-pathdata", "woff2-encoder"],
    },
    // (a single file: the libraries loaded later are in it)
    outputOptions: { ...common.outputOptions, entryFileNames: "[name].cjs", codeSplitting: false },
  },
] satisfies UserConfig[];

/**
 * rebuilding on changes (npm run dev): only the two files the examples and the dev server use, without type declarations,
 * so a change rebuilds quickly. (npm run build makes everything)
 */
const devBuilds = [browserModule, nodeModule].map((build) => ({ ...build, dts: false }));

export default isWatching ? devBuilds : builds;
