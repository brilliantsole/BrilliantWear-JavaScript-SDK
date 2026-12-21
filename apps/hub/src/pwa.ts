import { Workbox } from "workbox-window";

/**
 * Installs the service worker (made by vite-plugin-pwa: see vite.config.ts), so the app works offline and can be
 * installed. A new version waits until the app is next opened (it never interrupts a device connection); to switch
 * sooner, pass `onUpdateReady`: it gets a function that switches to it and reloads
 */
export function registerServiceWorker(onUpdateReady?: (update: () => void) => void) {
  if (import.meta.env.DEV || !("serviceWorker" in navigator)) {
    return;
  }
  const workbox = new Workbox("./sw.js", { scope: "./" });
  workbox.addEventListener("waiting", () => {
    onUpdateReady?.(() => {
      workbox.addEventListener("controlling", () => location.reload());
      workbox.messageSkipWaiting();
    });
  });
  workbox.register();
}
