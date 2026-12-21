import type { ReactiveController, ReactiveControllerHost } from "lit";
import { isIOS } from "../../../utils/environment.ts";
import { cssColorToHex } from "../../../utils/color-utils.ts";
import { theme } from "../../../state/environment.ts";
import { StoreController } from "../../../state/store.ts";

export interface ThemeHost extends ReactiveControllerHost {
  readonly skipViewTransitions: boolean;
  readonly _touchEnabled: boolean;
}

/**
 * The theme (the wa-light/wa-dark classes): when it changes because the user tapped something, the new theme spreads
 * from where they tapped, in a view transition. Also keeps the browser's theme-color (its toolbar) the page's colour
 */
export class ThemeController implements ReactiveController {
  #theme?: string;
  #lastPointerDown?: { clientX: number; clientY: number; timeStamp: number };
  #abortController?: AbortController;
  #themeColorMeta: HTMLMetaElement;
  #metaTimeout?: number;

  constructor(private host: ThemeHost) {
    host.addController(this);
    new StoreController(host, theme, () => this.#onThemeUpdate(), { requestUpdate: false });

    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    this.#themeColorMeta = meta;
  }

  hostConnected() {
    this.#abortController = new AbortController();
    document.addEventListener(
      "pointerdown",
      ({ clientX, clientY, timeStamp }) => {
        this.#lastPointerDown = { clientX, clientY, timeStamp };
      },
      { signal: this.#abortController.signal },
    );
  }
  hostDisconnected() {
    this.#abortController?.abort();
  }

  /** sets the browser's theme-color to the page's background colour (eg after the theme or tab changes) */
  updateMetaColor() {
    let color = getComputedStyle(document.body).getPropertyValue("background-color").trim();
    if (isIOS) {
      color = cssColorToHex(color);
    }
    this.#themeColorMeta.removeAttribute("content");
    window.clearTimeout(this.#metaTimeout);
    this.#metaTimeout = window.setTimeout(() => {
      this.#themeColorMeta.setAttribute("content", color);
    }, 100);
  }

  async #onThemeUpdate() {
    const newTheme = theme.peek();
    const didThemeChange = this.#theme != newTheme;
    this.#theme = newTheme;

    const update = () => {
      document.documentElement.classList.toggle("wa-light", newTheme == "light");
      document.documentElement.classList.toggle("wa-dark", newTheme == "dark");
    };

    // (only when a tap just changed it: not for the system's theme changing on its own)
    const position = this.#lastPointerDown;
    const isPositionTooLate = !position || performance.now() - position.timeStamp > 500;
    if (this.host.skipViewTransitions || !didThemeChange || isPositionTooLate) {
      update();
      this.updateMetaColor();
      return;
    }

    let { clientX: x, clientY: y } = position;
    const useOuterSize = !isIOS && this.host._touchEnabled;
    const width = useOuterSize ? window.outerWidth : window.innerWidth;
    const height = useOuterSize ? window.outerHeight : window.innerHeight;
    if (useOuterSize) {
      y += window.outerHeight - window.innerHeight;
    }

    const root = document.documentElement;
    const isRelative = !isIOS;
    root.style.setProperty("--theme-transition-x", isRelative ? `${(100 * x) / width}%` : `${x}px`);
    root.style.setProperty("--theme-transition-y", isRelative ? `${(100 * y) / height}%` : `${y}px`);

    // (to the farthest corner)
    const radius = Math.max(
      Math.hypot(x, y),
      Math.hypot(width - x, y),
      Math.hypot(x, height - y),
      Math.hypot(width - x, height - y),
    );
    root.style.setProperty(
      "--theme-transition-radius",
      isIOS ? `${radius}px` : `${(100 * radius) / (Math.hypot(width, height) / Math.SQRT2)}%`,
    );

    // (the toolbar changes colour when the circle reaches the top of the screen)
    const duration = parseFloat(getComputedStyle(root).getPropertyValue("--theme-transition-duration"));
    setTimeout(() => this.updateMetaColor(), duration * (y / radius));
    await document.startViewTransition({ update: async () => update(), types: ["theme"] }).finished;
    this.updateMetaColor();
  }
}
