/*
  Cross-origin isolation shim.

  Moonshine's WASM build uses threads, which need SharedArrayBuffer, which the
  browser only exposes when the page is cross-origin isolated:

    Cross-Origin-Opener-Policy: same-origin
    Cross-Origin-Embedder-Policy: credentialless (or require-corp)

  If the server already sends those headers (the dev server, npm run dev, does for this folder)
  this file does nothing. Otherwise it registers itself as a service worker that
  adds the headers to every response, then reloads the page once.

  The same file runs in two places: as a classic <script> in the page, and as
  the service worker itself.
*/

if (typeof window === "undefined") {
  // SERVICE WORKER
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", (event) =>
    event.waitUntil(self.clients.claim()),
  );

  self.addEventListener("fetch", (event) => {
    const { request } = event;
    if (request.cache === "only-if-cached" && request.mode !== "same-origin") {
      return;
    }
    // "credentialless" lets cross-origin no-cors loads through without a
    // Cross-Origin-Resource-Policy header, as long as they carry no cookies.
    const outgoing =
      request.mode === "no-cors"
        ? new Request(request, { credentials: "omit" })
        : request;

    event.respondWith(
      fetch(outgoing)
        .then((response) => {
          if (response.status === 0) {
            return response; // opaque, headers can't be touched
          }
          const headers = new Headers(response.headers);
          headers.set("Cross-Origin-Embedder-Policy", "credentialless");
          headers.set("Cross-Origin-Opener-Policy", "same-origin");
          return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers,
          });
        })
        .catch((error) => {
          console.error("coi-serviceworker fetch failed", error);
          return Response.error();
        }),
    );
  });
} else {
  // PAGE
  (() => {
    const reloadedKey = "coiReloaded";
    if (window.crossOriginIsolated) {
      sessionStorage.removeItem(reloadedKey);
      return;
    }
    if (!window.isSecureContext || !("serviceWorker" in navigator)) {
      console.warn(
        "can't make this page cross-origin isolated (needs https or localhost) - Moonshine won't load",
      );
      return;
    }
    if (sessionStorage.getItem(reloadedKey)) {
      // we already reloaded once and are still not isolated - don't loop
      console.warn("service worker didn't make the page cross-origin isolated");
      sessionStorage.removeItem(reloadedKey);
      return;
    }

    const reload = () => {
      sessionStorage.setItem(reloadedKey, "1");
      window.location.reload();
    };

    navigator.serviceWorker
      .register(document.currentScript.src)
      .then((registration) => {
        if (registration.active && !navigator.serviceWorker.controller) {
          reload();
          return;
        }
        const worker = registration.installing ?? registration.waiting;
        worker?.addEventListener("statechange", () => {
          if (worker.state === "activated") {
            reload();
          }
        });
      })
      .catch((error) => {
        console.error("coi-serviceworker registration failed", error);
      });
  })();
}
