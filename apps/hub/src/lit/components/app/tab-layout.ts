import { createRef, type Ref } from "lit/directives/ref.js";
import { throttle } from "../../../utils/timing.ts";
import { waitForAnimationFrames } from "../../../utils/rendering.ts";
import { touchEnabled, viewportOrientation } from "../../../state/environment.ts";
import { scrollAssist } from "../../../state/settings.ts";

const setRootProperty = (name: string, value: string) => document.documentElement.style.setProperty(name, value);
const sizeOf = (event: Event) => (event as CustomEvent).detail.entries[0].contentRect as DOMRectReadOnly;
const alignsOf = (event: Event) =>
  ((event.target as Element).children[0] as HTMLElement).dataset as { mainAlign: string; crossAlign: string };

/** where the overlays sit: each of mainAlign and crossAlign is "start", "center" or "end" */
export const overlayAligns = ["start", "center", "end"].flatMap((mainAlign) =>
  ["start", "center", "end"].map((crossAlign) => ({ mainAlign, crossAlign, key: `${mainAlign}-${crossAlign}` })),
);

/**
 * The sizes the CSS lays the tab out with (as custom properties on the document): the tab's content height, the
 * breadcrumb's height and the overlays' heights. With scroll assist (portrait, touch), keeps the tab's content scrolled
 * into view as it resizes
 */
export class TabLayoutController {
  tabContent = createRef<HTMLElement>();
  tabContentResizeObserver = createRef<HTMLElement>();
  mainOverlays: Record<string, Ref<HTMLElement>> = Object.fromEntries(
    overlayAligns.map(({ key }) => [key, createRef<HTMLElement>()]),
  );

  #contentHeight = 0;
  /** (0 while a new tab hasn't been measured yet) */
  #measuredContentHeight = 0;
  #scrollOnNextResize = false;
  #breadcrumbHeight?: number;
  #tabOverlayProperties = new Set<string>();

  /** with scroll assist on (and in portrait, on a touch screen), the tab's content is measured as it resizes */
  updateResizeObserver(updateScroll?: boolean, waitForResize?: boolean) {
    const enabled = viewportOrientation.peek() == "portrait" && touchEnabled.peek() && scrollAssist.peek();
    this.tabContentResizeObserver.value?.toggleAttribute("disabled", !enabled);
    if (updateScroll) {
      this.updateScroll(waitForResize);
    }
  }

  /** the main overlays start disabled (so they don't report sizes before the first layout) */
  enableMainOverlays() {
    Object.values(this.mainOverlays).forEach((ref) => ref.value?.toggleAttribute("disabled", false));
  }

  // NAVIGATION (see AppHub's router)
  beforeTabChange() {
    this.#measuredContentHeight = 0;
    setRootProperty("--tab-content-height", "0px");
  }
  afterTabChange() {
    this.#scrollOnNextResize = true;
    this.updateScroll();
    setTimeout(() => {
      if (this.#measuredContentHeight == 0) {
        this.#updateContentHeight(); // (it didn't resize: keep the last height)
      }
    }, 10);
  }

  #updateContentHeight(height?: number) {
    if (height != undefined) {
      this.#contentHeight = height;
    }
    this.#measuredContentHeight = this.#contentHeight;
    setRootProperty("--tab-content-height", `${this.#contentHeight}px`);
    if (this.#scrollOnNextResize) {
      this.#scrollOnNextResize = false;
      this.updateScroll();
    }
  }

  // EVENTS (from the wa-resize-observers in AppHub's render)
  onContentResize = (event: Event) => {
    if ((event as CustomEvent).detail.entries[0].target != this.tabContent.value) {
      return;
    }
    this.#updateContentHeight(sizeOf(event).height);
  };
  onBreadcrumbResize = (event: Event) => {
    const { height } = sizeOf(event);
    if (height != this.#breadcrumbHeight) {
      this.#breadcrumbHeight = height;
      setRootProperty("--tab-breadcrumb-height", `${height}px`);
    }
  };
  onMainOverlayResize = (event: Event) => {
    const { mainAlign, crossAlign } = alignsOf(event);
    setRootProperty(`--main-overlay-${mainAlign}-${crossAlign}-height`, `${sizeOf(event).height}px`);
  };
  onTabOverlayResize = (event: Event) => {
    const { mainAlign, crossAlign } = alignsOf(event);
    const name = `--tab-overlay-${mainAlign}-${crossAlign}-height`;
    this.#tabOverlayProperties.add(name);
    setRootProperty(name, `${sizeOf(event).height}px`);
  };
  /** (a new tab has its own overlays) */
  clearTabOverlaySizes() {
    this.#tabOverlayProperties.forEach((name) => document.documentElement.style.removeProperty(name));
    this.#tabOverlayProperties.clear();
  }

  // SCROLLING
  #waitForResizeAbortController?: AbortController;
  #isWaitingToScroll = false;
  /**
   * scrolls the tab's content into view (on the next frame)
   * @param waitForResize also each time the viewport resizes in the next 200ms (eg as the browser's bars move)
   */
  updateScroll = throttle(
    async (waitForResize?: boolean) => {
      if (waitForResize) {
        this.#waitForResizeAbortController?.abort();
        const abortController = new AbortController();
        this.#waitForResizeAbortController = abortController;
        visualViewport?.addEventListener("resize", () => this.updateScroll(), {
          signal: abortController.signal,
        });
        setTimeout(() => abortController.abort(), 200);
      }

      if (this.#isWaitingToScroll) {
        return;
      }
      this.#isWaitingToScroll = true;
      await waitForAnimationFrames(1);
      this.#isWaitingToScroll = false;
      this.tabContent.value?.scrollIntoView();
    },
    50,
    true,
  );
}
