import type { ReactiveController, ReactiveControllerHost } from "lit";
import { debounce } from "../../../utils/timing.ts";
import { isIOS } from "../../../utils/environment.ts";
import { waitForAnimationFrames } from "../../../utils/rendering.ts";
import { fullscreen, isPageHidden } from "../../../state/environment.ts";
import { StoreController } from "../../../state/store.ts";

/**
 * Keeps the page scrolled 1px down (so the browser's bars stay as they are): when the page is shown, when it comes
 * back from the background, and on iOS after the page scrolls (eg the keyboard closing)
 */
export class ViewportController implements ReactiveController {
  /** (scrolling while one of these is focused is the keyboard's: left alone) */
  ignoreScrollWhileFocused = ["WA-INPUT"];
  #abortController?: AbortController;

  constructor(host: ReactiveControllerHost) {
    host.addController(this);
    new StoreController(
      host,
      isPageHidden,
      (hidden) => {
        if (!hidden) {
          this.reset();
        }
      },
      { requestUpdate: false },
    );
  }

  hostConnected() {
    this.#abortController = new AbortController();
    const { signal } = this.#abortController;
    window.addEventListener("pageshow", this.reset, { signal });
    document.addEventListener("scroll", this.#onScroll, { signal });
    // (iOS: an input only loses focus when you tap elsewhere if the document has a click listener)
    document.addEventListener("click", () => {}, { signal });
  }
  hostDisconnected() {
    this.#abortController?.abort();
  }

  reset = async () => {
    await waitForAnimationFrames();
    document.documentElement.scrollTop = 1;
    document.body.scrollTop = 1;
    window.scrollTo(0, 1);
  };

  #onScroll = debounce(() => {
    if (!isIOS) {
      return;
    }
    if (window.scrollY == 1 || window.scrollY == 0) {
      return;
    }
    if (window.scrollY == 0 && fullscreen.peek().isFullscreen) {
      return;
    }
    if (this.ignoreScrollWhileFocused.includes(document.activeElement?.nodeName ?? "")) {
      return;
    }
    this.reset();
  }, 100);
}
