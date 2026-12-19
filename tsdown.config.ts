// The SDK's build (tsdown, on Rolldown): `npm run build` makes everything below. `npm run dev` (scripts/dev.js) rebuilds
// brilliantwear.module.js and brilliantwear.node.module.js on changes, as development builds (see devBuilds).
//
// build/
//   brilliantwear.module.js      browser, ES module (+ .d.ts): the font/SVG/outline libraries are separate files
//   brilliantwear.module.min.js  the same, minified          (brilliantwear-<library>[.min].js, loaded when needed)
//   brilliantwear.js             browser, UMD (window.BW): a single file, everything inside
//   brilliantwear.min.js         the same, minified
//   brilliantwear.node.module.js Node, ES module (+ .d.ts): its dependencies stay in node_modules
//   brilliantwear.cjs            Node, CommonJS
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
 * @copyright Zack Qattan 2024
 * @license MIT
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
  outDir: "build",
  clean: false, // (build/ also has the other builds' files)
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
  entry: { [`${fullName}.module`]: "src/index.browser.ts" },
  platform: "browser",
  // (everything bundled: the browser has no node_modules)
  deps: { alwaysBundle: [/.*/], onlyBundle: false },
  plugins: [lazyWoff2Decompress()],
} satisfies UserConfig;

const node = {
  ...common,
  entry: { [`${fullName}.node.module`]: "src/index.node.ts" },
  platform: "node",
  // (dependencies stay in node_modules; the optional ones - noble, sharp, webbluetooth, harfbuzzjs, @napi-rs/canvas -
  // load when first used, see src/utils/optionalPackages.ts)
  deps: {
    // (their types are copied into the type declarations, so apps don't need @types/ws or @types/opentype.js to
    // type-check; noble's stay an import - it's an optional package you install to use Bluetooth in Node)
    dts: { alwaysBundle: ["ws", "opentype.js"] },
  },
} satisfies UserConfig;

/** build/brilliantwear.module.js (what the examples load) */
const browserModule = {
  ...browser,
  format: "esm",
  dts: true, // build/brilliantwear.module.d.ts
  outputOptions: {
    ...common.outputOptions,
    entryFileNames: "[name].js",
    chunkFileNames: chunkFileNames(".js"),
  },
} satisfies UserConfig;

/** build/brilliantwear.node.module.js (what the dev server's device hub loads) */
const nodeModule = {
  ...node,
  format: "esm",
  // build/brilliantwear.node.module.d.ts: "#platform/..." resolved to the Node files
  dts: { compilerOptions: { customConditions: ["node"] } },
  outputOptions: {
    ...common.outputOptions,
    entryFileNames: "[name].js",
    // (brilliantwear-runtime.node.js: not the browser build's)
    chunkFileNames: chunkFileNames(".node.js"),
  },
} satisfies UserConfig;

const builds = [
  // BROWSER
  browserModule,
  {
    ...browser,
    format: "esm",
    minify: true,
    outputOptions: {
      ...common.outputOptions,
      entryFileNames: "[name].min.js",
      chunkFileNames: chunkFileNames(".min.js"),
    },
  },
  {
    ...browser,
    entry: { [fullName]: "src/index.browser.ts" },
    format: "umd",
    globalName: name,
    // (import.meta.url, the file's address in src/instance.ts, is "" in a UMD file: as intended)
    suppressWarnings: [/EMPTY_IMPORT_META/],
    // (a single file: the libraries loaded later are in it)
    outputOptions: { ...common.outputOptions, entryFileNames: "[name].js", codeSplitting: false },
  },
  {
    ...browser,
    entry: { [fullName]: "src/index.browser.ts" },
    format: "umd",
    globalName: name,
    suppressWarnings: [/EMPTY_IMPORT_META/],
    minify: true,
    outputOptions: { ...common.outputOptions, entryFileNames: "[name].min.js", codeSplitting: false },
  },

  // NODE
  nodeModule,
  {
    ...node,
    entry: { [fullName]: "src/index.node.ts" },
    format: "cjs",
    shims: true, // (import.meta.url, used to load the optional packages)
    // (its types, build/brilliantwear.d.cts, are a copy of the Node ES module's: see the "build" script)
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
