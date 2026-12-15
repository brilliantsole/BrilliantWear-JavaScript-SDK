import terser from "@rollup/plugin-terser";
import MagicString from "magic-string";
import replace from "@rollup/plugin-replace";
import resolve from "@rollup/plugin-node-resolve";
import commonjs from "@rollup/plugin-commonjs";
import typescript from "@rollup/plugin-typescript";
import { dts } from "rollup-plugin-dts";
import copy from "rollup-plugin-copy";
import cleanup from "rollup-plugin-cleanup";
import { visualizer } from "rollup-plugin-visualizer";
import { readFileSync } from "fs";

/** package.json's version, built into the SDK as BW.Version */
const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
);
const buildTime = new Date().toISOString();

const production = !process.env.ROLLUP_WATCH;

const name = "BW";
const fullName = "brilliantwear";
const input = "src/index.ts";

function header() {
  return {
    renderChunk(code) {
      code = new MagicString(code);

      code.prepend(`/**
 * @copyright Zack Qattan 2024
 * @license MIT
 * @version ${version}
 */\n`);

      return {
        code: code.toString(),
        map: code.generateMap(),
      };
    },
  };
}

/** @param {"node" | "browser"} context  */
function removeLines(context) {
  const isInBrowser = context == "browser";
  const isInNode = context == "node";

  /**
   *
   * @param {string} string
   * @param {boolean | () => boolean} exception
   * @returns
   */
  const remove = (string, exception) => {
    exception = typeof exception == "function" ? exception() : exception;
    return {
      [string]: exception ? string : "",
    };
  };

  return replace({
    preventAssignment: true,
    delimiters: ["", ""],
    values: {
      "/** BROWSER_START */": isInBrowser ? "" : "/** BROWSER_START",
      "/** BROWSER_END */": isInBrowser ? "" : "BROWSER_END */",
      "/** NODE_START */": isInNode ? "" : "/** NODE_START",
      "/** NODE_END */": isInNode ? "" : "NODE_END */",
      ...remove("typeof WebSocketServer, typeof UDPServer", isInNode),
      ...remove("typeof WindowServer", isInBrowser),
      ...remove(
        "typeof NobleConnectionManager, typeof UDPConnectionManager",
        isInNode,
      ),
    },
  });
}

function replaceEnvironment() {
  return replace({
    preventAssignment: true,
    values: {
      __BRILLIANTWEAR__ENVIRONMENT__: JSON.stringify("__BRILLIANTWEAR__PROD__"),
    },
  });
}

/** BW.Version and BW.BuildTime (src/version.ts) */
function replaceVersion() {
  return replace({
    preventAssignment: true,
    values: {
      __BRILLIANTWEAR__VERSION__: JSON.stringify(version),
      __BRILLIANTWEAR__BUILD_TIME__: JSON.stringify(buildTime),
    },
  });
}

const _plugins = [
  typescript(),
  replaceVersion(),
  cleanup({ comments: "none", extensions: ["js", "ts"] }),
  header(),
];

if (production) {
  _plugins.push(replaceEnvironment());
}

const _browserPlugins = [
  resolve({
    browser: true,
    preferBuiltins: false,
  }),
  commonjs(),
  removeLines("browser"),
];
const _nodePlugins = [removeLines("node")];
const nodeExternal = [
  "webbluetooth",
  "debounce",
  "ws",
  "@stoprocent/noble",
  "auto-bind",
  "dgram",
  "rgbquant",
  "opentype.js",
  "woff2-encoder/decompress",
  "svgson",
  "svg-pathdata",
  "simplify-js",
  "fit-curve",
  "os",
  "alawmulaw",
  "sharp",
  "fs/promises",
  "child_process",
  "@tensorflow/tfjs",
  "fflate",
];

const defaultOutput = {
  sourcemap: true,
  sourcemapPathTransform: (relativeSourcePath, sourcemapPath) => {
    return relativeSourcePath.replace("../src/", `../${fullName}/`);
  },
};

const warningsToIgnore = [
  "PLUGIN_WARNING",
  "CIRCULAR_DEPENDENCY",
  "MISSING_EXPORT",
];
const onwarn = (warning) => {
  if (warningsToIgnore.includes(warning.code)) {
    return;
  }
  console.warn(warning);
};

/** @typedef {import("rollup").RollupOptions} RollupOptions */

/** @type {RollupOptions} */
const defaultBuild = {
  treeshake: true,
  watch: {
    clearScreen: false,
  },
  onwarn,
  moduleContext: (id) => {
    // In order to match native module behaviour, Rollup sets `this`
    // as `undefined` at the top level of modules. Rollup also outputs
    // a warning if a module tries to access `this` at the top level.
    // The following modules use `this` at the top level and expect it
    // to be the global `window` object, so we tell Rollup to set
    // `this = window` for these modules.
    const thisAsWindowForModules = [
      "node_modules/intl-messageformat/lib/core.js",
      "node_modules/intl-messageformat/lib/compiler.js",
    ];

    if (thisAsWindowForModules.some((id_) => id.trimRight().endsWith(id_))) {
      return "window";
    }
  },
};

/** @type {RollupOptions[]} */
const builds = [
  {
    input,
    plugins: [
      ..._browserPlugins,
      ..._plugins,
      //  visualizer()
    ],
    output: [
      {
        ...defaultOutput,
        format: "esm",
        file: `build/${fullName}.module.js`,
      },
    ],
    ...defaultBuild,
  },
  {
    input: "./build/dts/index.d.ts",
    output: [{ file: "build/index.d.ts", format: "es" }],
    plugins: [
      removeLines("browser"),
      dts(),
      copy({
        targets: [
          {
            src: "build/index.d.ts",
            dest: "build",
            rename: `${fullName}.module.d.ts`,
          },
          {
            src: "build/index.d.ts",
            dest: "build",
            rename: `${fullName}.module.min.d.ts`,
          },
        ],
      }),
    ],
    ...defaultBuild,
  },

  {
    input,
    plugins: [..._nodePlugins, ..._plugins],
    external: nodeExternal,
    output: [
      {
        ...defaultOutput,
        format: "esm",
        file: `build/${fullName}.node.module.js`,
      },
    ],
    ...defaultBuild,
  },
  {
    input: "./build/dts/index.d.ts",
    output: [{ file: "build/index.node.d.ts", format: "es" }],
    external: nodeExternal,
    plugins: [
      removeLines("node"),
      dts(),
      copy({
        targets: [
          {
            src: "build/index.node.d.ts",
            dest: "build",
            rename: `${fullName}.node.module.d.ts`,
          },
        ],
      }),
    ],
    ...defaultBuild,
  },
];

/** @type {import("rollup").RollupOptions[]} */
const productionOnlyBuilds = [
  {
    input,
    plugins: [..._browserPlugins, ..._plugins, terser()],
    output: [
      {
        ...defaultOutput,
        format: "esm",
        file: `build/${fullName}.module.min.js`,
      },
    ],
    ...defaultBuild,
  },
  {
    input,
    plugins: [..._browserPlugins, ..._plugins],
    output: [
      {
        name,
        ...defaultOutput,
        format: "umd",
        file: `build/${fullName}.js`,
        indent: "\t",
      },
    ],
    ...defaultBuild,
  },
  {
    input,
    plugins: [..._browserPlugins, ..._plugins, terser()],
    output: [
      {
        ...defaultOutput,
        format: "umd",
        name,
        file: `build/${fullName}.min.js`,
      },
    ],
    ...defaultBuild,
  },

  {
    input,
    plugins: [..._nodePlugins, ..._plugins],
    external: nodeExternal,
    output: [
      {
        ...defaultOutput,
        format: "cjs",
        name,
        file: `build/${fullName}.cjs`,
      },
    ],
    ...defaultBuild,
  },
];

if (production) {
  builds.push(...productionOnlyBuilds);
}

export default builds;
