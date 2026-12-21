import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { icons } from "./src/icons.ts";

const fontAwesomeSvgs = fileURLToPath(new URL("./node_modules/@fortawesome/fontawesome-free/svgs/", import.meta.url));

/** the Font Awesome icons in src/icons.ts, as icons/<folder>/<name>.svg (see main.ts' setIconPath) */
function bundledIcons(): Plugin {
  const files = Object.entries(icons).flatMap(([folder, names]) =>
    names.map((name) => {
      const path = `${fontAwesomeSvgs}${folder}/${name}.svg`;
      if (!existsSync(path)) {
        throw new Error(`no Font Awesome icon "${folder}/${name}" (see src/icons.ts)`);
      }
      return { fileName: `icons/${folder}/${name}.svg`, path };
    }),
  );
  return {
    name: "brilliantwear:bundled-icons",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const file = files.find((file) => request.url?.split("?")[0] == `/${file.fileName}`);
        if (!file) {
          return next();
        }
        response.setHeader("Content-Type", "image/svg+xml");
        response.end(readFileSync(file.path));
      });
    },
    generateBundle() {
      for (const file of files) {
        this.emitFile({ type: "asset", fileName: file.fileName, source: readFileSync(file.path) });
      }
    },
  };
}

const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
const publicDir = fileURLToPath(new URL("./public/", import.meta.url));

/**
 * the dev server serves mini apps' folders (public/apps/<app>/), and the repo's SDK build (build/) and favicon, like a server for the whole repo would (the build gets a copy of the favicon): the mini apps
 * load the SDK from "../../../../build/browser/brilliantwear.js" (the repo's build, from examples/app/apps/<app>/)
 */
function repoFiles(): Plugin {
  const contentTypes: Record<string, string> = { ".js": "text/javascript", ".map": "application/json", ".ico": "image/x-icon" };
  return {
    name: "brilliantwear:repo-files",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = decodeURIComponent(request.url?.split("?")[0] ?? "");
        // (a mini app's folder is its index.html, like on any static server)
        if (path.endsWith("/") && path != "/" && existsSync(`${publicDir}${path.slice(1)}index.html`)) {
          request.url = `${path}index.html`;
          return next();
        }
        if (!(path.startsWith("/build/") || path == "/favicon.ico") || path.includes("..")) {
          return next();
        }
        const file = repoRoot + path.slice(1);
        if (!existsSync(file)) {
          return next();
        }
        response.setHeader("Content-Type", contentTypes[path.slice(path.lastIndexOf("."))] ?? "application/octet-stream");
        response.end(readFileSync(file));
      });
    },
    // the repo's favicon, in the build (so the app has it wherever it's hosted, and offline)
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "favicon.ico", source: readFileSync(`${repoRoot}favicon.ico`) });
    },
  };
}

export default defineConfig({
  // relative URLs: the build works wherever it's served from
  base: "./",
  // several pages (the hub and the mini apps in public/apps/), so an unknown URL is a 404 rather than the hub (which would load itself in its iframes)
  appType: "mpa",
  build: {
    outDir: "../../examples/app",
    // (the mini apps are plain pages in public/apps/: copied as they are)
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
      },
    },
    emptyOutDir: true,
    target: "es2022",
    // (the SDK is most of it: one file the service worker caches)
    chunkSizeWarningLimit: 1500,
  },
  plugins: [
    bundledIcons(),
    repoFiles(),
    VitePWA({
      // a new version waits for the user to reload (see main.ts), so it never interrupts a device connection
      registerType: "prompt",
      injectRegister: false,
      manifest: {
        name: "BrilliantWear App Hub",
        short_name: "App Hub",
        description: "Connect to BrilliantWear devices and run apps with them",
        start_url: "./",
        scope: "./",
        display: "standalone",
        background_color: "#ffffff",
        theme_color: "#ffffff",
        icons: [
          { src: "pwa/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "pwa/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico,webmanifest,woff2}"],
        // (the app is one page: its routes are in the Navigation API's state, not the URL)
        navigateFallback: null,
        // the SDK's lazily loaded font and SVG libraries (only in the build if the app uses them) are big: cached when
        // used, not up front
        globIgnores: ["**/brilliantwear-{opentype,woff2-encoder,svg-pathdata,clipper2-ts}*"],
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              /\/assets\/brilliantwear-(opentype|woff2-encoder|svg-pathdata|clipper2-ts)/.test(url.pathname),
            handler: "CacheFirst",
            options: { cacheName: "sdk-libraries" },
          },
          // what the mini apps load from elsewhere (the repo's SDK build, CDNs): from the network, or the last copy
          // when offline
          {
            urlPattern: ({ url, sameOrigin }) =>
              (sameOrigin && url.pathname.includes("/build/browser/")) ||
              ["cdn.jsdelivr.net", "ka-f.webawesome.com", "unpkg.com"].includes(url.hostname),
            handler: "NetworkFirst",
            options: { cacheName: "mini-apps", networkTimeoutSeconds: 5 },
          },
        ],
      },
    }),
  ],
});
