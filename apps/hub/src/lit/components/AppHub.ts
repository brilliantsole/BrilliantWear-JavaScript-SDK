import { LitElement, html, nothing } from "lit";
import { ref, createRef } from "lit/directives/ref.js";

import "@awesome.me/webawesome/dist/components/resize-observer/resize-observer.js";

import { Router } from "../router/Router.ts";
import { defaultPath, tabs } from "./tabs/tabs.ts";
import { isIOS } from "../../utils/environment.ts";
import { waitForAnimationFrames } from "../../utils/rendering.ts";
import * as settings from "../../state/settings.ts";
import * as environment from "../../state/environment.ts";
import * as app from "../../state/app.ts";
import type { HeaderSide } from "../../state/app.ts";
import { Store, StoreController } from "../../state/store.ts";
import { SwipeController, DoubleTapController, type Direction } from "./app/gestures.ts";
import { ThemeController } from "./app/theme.ts";
import { ViewportController } from "./app/viewport.ts";
import { FlipOnChargeController } from "./app/flip-on-charge.ts";
import { TabLayoutController, overlayAligns } from "./app/tab-layout.ts";
import { rootAttribute } from "./app/root-attributes.ts";

import "./header/header.ts";
import "./main/main.ts";
import "./tabs/layers/Layers.ts";

export type Tab = import("./tabs/tabs.ts").Tab;

const tabRenders: Record<string, () => unknown> = {
  layers: () => html`<bw-layers-tab></bw-layers-tab>`,
  apps: () => html`<bw-apps-tab></bw-apps-tab>`,
  devices: () => html`<bw-devices-tab></bw-devices-tab>`,
  settings: () => html`<bw-settings-tab></bw-settings-tab>`,
};

/** the corner buttons over the main area (by "mainAlign-crossAlign": see tab-layout.ts) */
const mainOverlayContents: Record<string, unknown> = {
  "start-start": html`
    <bw-main-corner-button-toggle-fullscreen
                data-portrait-only
                data-slide-on-enter
              ></bw-main-corner-button-toggle-fullscreen>
              <bw-main-corner-button-toggle-theme
                data-portrait-only
                data-slide-on-enter
              ></bw-main-corner-button-toggle-theme>

              <bw-main-corner-button-toggle-header
                data-portrait-only
                data-slide-on-enter
              ></bw-main-corner-button-toggle-header>
  `,
  "start-end": html`
    <bw-main-corner-button-flip
                data-portrait-only
                data-header-hidden-only
                data-slide-on-enter
              ></bw-main-corner-button-flip>

              <bw-main-corner-button-toggle-fullscreen
                data-landscape-only
                data-slide-on-enter
              ></bw-main-corner-button-toggle-fullscreen>
              <bw-main-corner-button-toggle-theme
                data-landscape-only
                data-slide-on-enter
              ></bw-main-corner-button-toggle-theme>
              <bw-main-corner-button-toggle-header
                data-landscape-only
                data-slide-on-enter
              ></bw-main-corner-button-toggle-header>
  `,
  "end-end": html`
    <bw-main-corner-button-flip
                data-landscape-only
                data-slide-on-enter
              ></bw-main-corner-button-flip>
  `,
};

/**
 * The app: the header (its side, hidden or not, flipping), the tabs and their router, and the layers. The rest is in
 * controllers (./app/): gestures, the theme, the tab's layout, the viewport and flip-on-charge
 */
class AppHub extends LitElement {
  createRenderRoot() {
    return this;
  }

  refs = {
    header: createRef<HTMLElement>(),
    layers: createRef<HTMLElement>(),
  };

  // CONTROLLERS
  _theme = new ThemeController(this);
  _viewport = new ViewportController(this);
  _tabLayout = new TabLayoutController();
  _flipOnCharge = new FlipOnChargeController(this);
  _rootAttributes = [
    rootAttribute(this, "data-disable-view-transitions", settings.disableViewTransitions),
    rootAttribute(this, "data-fullscreen-enabled", environment.fullscreen, ({ isEnabled }) => isEnabled),
    rootAttribute(this, "data-scroll-assist", settings.scrollAssist),
    rootAttribute(this, "data-flip-action-button", settings.flipActionButton),
    rootAttribute(this, "data-toggle-theme-action-button", settings.toggleThemeActionButton),
    rootAttribute(this, "data-toggle-fullscreen-action-button", settings.toggleFullscreenActionButton),
    rootAttribute(this, "data-toggle-header-hidden-action-button", settings.toggleHeaderHiddenActionButton),
    rootAttribute(this, "data-web-bluetooth-available", environment.bluetooth, (state) => state.isWebBluetoothAvailable),
    // ("Add Device": this page's chooser, or the page around it, opening its own)
    rootAttribute(this, "data-add-device-available", environment.bluetooth, (state) => state.isWebBluetoothAvailable || state.isParentBluetoothAvailable),
    rootAttribute(this, "data-bluetooth-available", environment.bluetooth, (state) => state.isBluetoothAvailable),
    rootAttribute(this, "data-bluetooth-enabled", environment.bluetooth, (state) => state.isBluetoothAvailable),
    rootAttribute(
      this,
      "data-bluetooth-scanning-available",
      environment.bluetooth,
      (state) => state.isBluetoothScanningAvailable,
    ),
  ];

  /** calls "callback" when a store changes, while the app is connected (connectedCallback reads them all first) */
  _onChange<T>(store: Store<T>, callback: (value: T, oldValue: T) => void) {
    return new StoreController(this, store, callback, { immediate: false, requestUpdate: false });
  }

  _didFirstUpdate = false;
  get skipViewTransitions() {
    return (
      !document.startViewTransition ||
      !this._didFirstUpdate ||
      environment.reducedMotion.peek() ||
      settings.disableViewTransitions.peek() ||
      environment.isPageHidden.peek()
    );
  }

  // ROUTER
  router = new Router(
    this,
    tabs.map((tab) => ({ path: `/${tab}`, render: tabRenders[tab] })),
    {
      defaultPath,
      beforeGoto: (pathname, activeTab) => {
        const root = document.documentElement;
        root.toggleAttribute("data-changing-pathname", true);
        if (this.activeTab != activeTab) {
          root.toggleAttribute("data-changing-active-tab", true);
        }
        app.activeTab.set(activeTab);
        app.navigationState.set(navigation.currentEntry.getState() as app.NavigationState);
        this._doubleTapController?.reset();
        this._tabLayout.beforeTabChange();
      },
      afterGoto: (pathname, activeTab) => {
        const isActiveTabDifferent = this.activeTab != activeTab;
        this.activeTab = activeTab;
        this._tabLayout.afterTabChange();
        waitForAnimationFrames(1).then(() => {
          const root = document.documentElement;
          root.toggleAttribute("data-changing-pathname", false);
          if (isActiveTabDifferent) {
            root.toggleAttribute("data-changing-active-tab", false);
          }
        });
      },
    },
  );

  #activeTab?: string;
  get activeTab() {
    return this.#activeTab;
  }
  set activeTab(newActiveTab) {
    if (this.#activeTab == newActiveTab) {
      return;
    }
    const oldActiveTab = this.#activeTab;
    this.#activeTab = newActiveTab;
    document.documentElement.dataset.oldActiveTab = oldActiveTab;
    document.documentElement.dataset.activeTab = newActiveTab;
    this._theme.updateMetaColor();
    this._tabLayout.clearTabOverlaySizes();
  }

  constructor() {
    super();
    this.dataset.axis = "main";
  }

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener("bw-flip", this._onFlipEvent);

    this._onFullscreenUpdate();
    this._onScreenOrientationUpdate();
    this._onIsLeftHandedUpdate();
    this._onTouchEnabledUpdate();
    this._onViewportOrientationUpdate();
    this._onAnchorHeaderUpdate();
    this._onDisableTransitionsUpdate();
    this._onScrollAssistUpdate();
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.removeEventListener("bw-flip", this._onFlipEvent);
  }

  async firstUpdated() {
    this._didFirstUpdate = true;
    this._tabLayout.updateResizeObserver(true);

    await waitForAnimationFrames();
    this._updateCSSVariables();
    if (!CSS.supports("interpolate-size: allow-keywords")) {
      this._updateHeaderCSSVariables();
    }
    this._viewport.reset();

    this._disableTransitionsBeforeUpdate();
    this._tabLayout.enableMainOverlays();
    this._enableTransitionsAfterUpdate();
    document.documentElement.setAttribute("data-loaded", "true");
  }

  // ENVIRONMENT
  _screenOrientationType?: OrientationType;
  _screenOrientationController = this._onChange(environment.screenOrientation, () =>
    this._onScreenOrientationUpdate(),
  );
  async _onScreenOrientationUpdate() {
    const { type } = environment.screenOrientation.peek();
    this._screenOrientationType = type;
    document.documentElement.setAttribute("data-screen-orientation-type", type);
    this._updateHeaderSide();

    this._disableTransitionsBeforeUpdate();
    await waitForAnimationFrames(2);
    this._enableTransitionsAfterUpdate();
  }

  _fullscreenController = this._onChange(environment.fullscreen, () => this._onFullscreenUpdate());
  _onFullscreenUpdate() {
    // (the browser's bars move: again once they have)
    this._tabLayout.updateScroll(true);
    setTimeout(() => this._tabLayout.updateScroll(true), 200);
  }

  _touchEnabled = false;
  _touchEnabledController = this._onChange(environment.touchEnabled, () => this._onTouchEnabledUpdate());
  _onTouchEnabledUpdate() {
    this._touchEnabled = environment.touchEnabled.peek();
    if (!this._touchEnabled && this._isHeaderHidden) {
      app.isHeaderHidden.set(false);
    }
    this._updateHeaderSide();
    this._tabLayout.updateResizeObserver(true);
  }

  _viewportOrientation: environment.ViewportOrientation = "landscape";
  _viewportOrientationController = this._onChange(environment.viewportOrientation, () =>
    this._onViewportOrientationUpdate(),
  );
  _onViewportOrientationUpdate() {
    this._viewportOrientation = environment.viewportOrientation.peek();
    this._updateCSSVariables();
    this._tabLayout.updateResizeObserver(true, true);
  }

  _scrollAssistController = this._onChange(settings.scrollAssist, () => this._onScrollAssistUpdate());
  _onScrollAssistUpdate() {
    if (this._viewportOrientation == "portrait") {
      this._tabLayout.updateResizeObserver(true);
    }
  }

  // TRANSITIONS
  _disableTransitions = false;
  _disableTransitionsController = this._onChange(settings.disableTransitions, () =>
    this._onDisableTransitionsUpdate(),
  );
  _onDisableTransitionsUpdate() {
    this._disableTransitions = settings.disableTransitions.peek();
    document.documentElement.toggleAttribute("data-disable-transitions", this._disableTransitions);
  }

  /** (for changes that shouldn't animate, eg the header jumping sides: undone on the next frame) */
  _isTemporarilyDisablingTransitions = false;
  _disableTransitionsBeforeUpdate() {
    if (this._disableTransitions || this._isTemporarilyDisablingTransitions) {
      return;
    }
    this._isTemporarilyDisablingTransitions = true;
    document.documentElement.toggleAttribute("data-disable-transitions", true);
  }
  async _enableTransitionsAfterUpdate() {
    await waitForAnimationFrames();
    if (!this._isTemporarilyDisablingTransitions) {
      return;
    }
    this._isTemporarilyDisablingTransitions = false;
    document.documentElement.toggleAttribute("data-disable-transitions", this._disableTransitions);
  }

  // HEADER
  _updateCSSVariables(isOld?: boolean) {
    const header = this.refs.header.value;
    if (header) {
      const length = header.getBoundingClientRect()[this._viewportOrientation == "landscape" ? "width" : "height"];
      document.documentElement.style.setProperty(`--header${isOld ? "-old" : ""}-length`, `${length}px`);
    }
  }
  /** (browsers without interpolate-size: the size of the header's biggest button) */
  _updateHeaderCSSVariables() {
    let maxWidth = 0;
    let maxHeight = 0;
    this.refs.header.value?.querySelectorAll(":scope > * > *").forEach((child) => {
      const { width, height } = child.getBoundingClientRect();
      maxWidth = Math.max(width, maxWidth);
      maxHeight = Math.max(height, maxHeight);
    });
    document.documentElement.style.setProperty("--header-base-width", `${maxWidth}px`);
    document.documentElement.style.setProperty("--header-base-height", `${maxHeight}px`);
  }

  get headerSide() {
    return app.headerSide.peek();
  }
  _updateHeaderSide() {
    let headerSide: HeaderSide = "bottom";
    switch (this._screenOrientationType) {
      case "landscape-primary":
      case "landscape-secondary":
        if (this._anchorHeader) {
          headerSide = this._screenOrientationType == "landscape-primary" ? "right" : "left";
        } else {
          headerSide = this._isLeftHanded ? "left" : "right";
        }
        break;
      case "portrait-primary":
      case "portrait-secondary":
        headerSide = this._touchEnabled ? "bottom" : "top";
        break;
    }
    // (a landscape screen without touch, eg a laptop: at the bottom)
    if (this._viewportOrientation == "landscape" && !this._touchEnabled) {
      headerSide = "bottom";
    }
    app.headerSide.set(headerSide);
  }

  _isLeftHanded = false;
  _isLeftHandedController = this._onChange(settings.isLeftHanded, () => this._onIsLeftHandedUpdate());
  get isLeftHanded() {
    return this._isLeftHanded;
  }
  set isLeftHanded(newIsLeftHanded) {
    settings.isLeftHanded.set(newIsLeftHanded);
  }
  _onIsLeftHandedUpdate() {
    const isLeftHanded = settings.isLeftHanded.peek();
    const update = () => {
      document.documentElement.toggleAttribute("data-left-handed", isLeftHanded);
      this._updateCSSVariables();
      this._isLeftHanded = isLeftHanded;
      this._updateHeaderSide();
      if (this._overrideAnchorHeader) {
        document.documentElement.removeAttribute("data-anchor-header");
        this._overrideAnchorHeader = undefined;
      }
    };

    if (this.skipViewTransitions || !this._touchEnabled) {
      this._disableTransitionsBeforeUpdate();
      update();
      this._enableTransitionsAfterUpdate();
    } else {
      this._updateCSSVariables(true);
      document.startViewTransition({
        update: async () => update(),
        types: [isLeftHanded ? "left-handed" : "right-handed"],
      });
    }
  }

  _anchorHeader = false;
  /** (set while a flip moves an anchored header: see _flip) */
  _overrideAnchorHeader?: boolean;
  _anchorHeaderController = this._onChange(settings.anchorHeader, () => this._onAnchorHeaderUpdate());
  get anchorHeader() {
    return this._anchorHeader;
  }
  set anchorHeader(newAnchorHeader) {
    settings.anchorHeader.set(newAnchorHeader);
  }
  _onAnchorHeaderUpdate() {
    this._anchorHeader = settings.anchorHeader.peek();
    if (this._overrideAnchorHeader) {
      return;
    }
    this._disableTransitionsBeforeUpdate();
    document.documentElement.toggleAttribute("data-anchor-header", this._anchorHeader);
    this._updateHeaderSide();
    this._enableTransitionsAfterUpdate();
  }

  _onFlipEvent = (event: Event) => {
    const { overrideAnchorHeader } = (event as CustomEvent).detail;
    this._flip(overrideAnchorHeader);
  };
  /** moves the header to the other side (landscape), or swaps the hand it's for (portrait) */
  _flip(overrideAnchorHeader?: boolean) {
    let newIsLeftHanded = this.isLeftHanded;
    let newAnchorHeader = this.anchorHeader;
    switch (this._viewportOrientation) {
      case "landscape":
        newIsLeftHanded = this.headerSide != "left";
        if (this.anchorHeader && overrideAnchorHeader) {
          newAnchorHeader = false;
        }
        break;
      case "portrait":
        newIsLeftHanded = !this.isLeftHanded;
        break;
    }
    // (un-anchoring moves the header even if the hand doesn't change)
    const forceLeftHanded = newAnchorHeader != this.anchorHeader && !newAnchorHeader;
    this._overrideAnchorHeader = overrideAnchorHeader;
    settings.anchorHeader.set(newAnchorHeader);
    settings.isLeftHanded.set(newIsLeftHanded, { force: forceLeftHanded });
  }

  _isHeaderHidden = false;
  _isHeaderHiddenController = this._onChange(app.isHeaderHidden, () => this._onIsHeaderHiddenUpdate());
  _onIsHeaderHiddenUpdate() {
    const isHeaderHidden = app.isHeaderHidden.peek();
    const update = () => {
      document.documentElement.toggleAttribute("data-header-hidden", isHeaderHidden);
      this._updateCSSVariables();
      this._isHeaderHidden = isHeaderHidden;
    };
    if (this.skipViewTransitions || this._viewportOrientation == "portrait") {
      update();
    } else {
      this._updateCSSVariables(true);
      document.startViewTransition({
        update: async () => update(),
        types: [isHeaderHidden ? "header-hidden" : "header-visible", `header-${this.headerSide}`],
      });
    }
  }
  _hideHeader() {
    app.isHeaderHidden.set(true);
  }

  // GESTURES (see app/gestures.ts)
  _swipeController = new SwipeController(this, {
    // (swipes on the header, or starting near it)
    canStartAt: (x, y) => {
      const header = this.refs.header.value;
      if (!header) {
        return false;
      }
      const { left, top, right, bottom } = header.getBoundingClientRect();
      const distanceToHeader = Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
      return distanceToHeader <= 40;
    },
    onSwipe: (direction) => this._onSwipe(direction),
  });
  _doubleTapController = isIOS ? new DoubleTapController(this) : undefined;

  /**
   * A swipe along the header changes tab; a swipe toward the edge the header is on hides it.
   * (in portrait the header is at the top or bottom, in landscape on the left or right)
   */
  _onSwipe(direction: Direction) {
    if (!this._touchEnabled) {
      return;
    }
    const isAlongHeader =
      this._viewportOrientation == "landscape"
        ? direction == "up" || direction == "down"
        : direction == "left" || direction == "right";

    if (!isAlongHeader) {
      if (this._isTowardHeader(direction) && settings.swipeToHideHeader.peek()) {
        this._hideHeader();
      }
      return;
    }
    if (!settings.swipeToChangeTab.peek()) {
      return;
    }
    // the swipe that goes to the next tab (the tabs run the other way for left-handed use in portrait)
    const nextTabDirection: Direction =
      this._viewportOrientation == "landscape" ? "up" : this._isLeftHanded ? "left" : "right";
    this._navigateTab(direction == nextTabDirection ? 1 : -1);
  }
  _isTowardHeader(direction: Direction) {
    const edges: Record<Direction, HeaderSide> = { left: "left", right: "right", up: "top", down: "bottom" };
    return edges[direction] == this.headerSide;
  }

  /** the next (1) or previous (-1) tab, wrapping around */
  _navigateTab(offset: 1 | -1) {
    const tabIndex = (tabs.indexOf(this.activeTab as any) + offset + tabs.length) % tabs.length;
    const types = [offset > 0 ? "next-tab" : "previous-tab"];
    // (the router turns this into a navigation to the app's own URL, which aborts this one: nothing to report)
    const { committed, finished } = navigation.navigate(`/${tabs[tabIndex]}`, { info: { types } });
    committed.catch(() => {});
    finished.catch(() => {});
  }

  render() {
    return html`
      <header ${ref(this.refs.header)} id="header" data-axis="cross">
        <nav id="nav" data-axis="cross">
          <bw-nav-button-layers></bw-nav-button-layers>
          <bw-nav-button-apps></bw-nav-button-apps>
          <bw-nav-button-devices></bw-nav-button-devices>
          <bw-nav-button-settings></bw-nav-button-settings>
        </nav>
        <menu id="menu" data-axis="cross">
          <bw-menu-button-flip data-touch-only></bw-menu-button-flip>
          <bw-menu-button-theme data-mouse-only></bw-menu-button-theme>
        </menu>
      </header>

      <div id="main">
        <bw-layers ${ref(this.refs.layers)}></bw-layers>

        <div id="mainOverlay" @wa-resize=${this._tabLayout.onMainOverlayResize}>
          ${overlayAligns.map(
            ({ mainAlign, crossAlign, key }) =>
              html`<wa-resize-observer ${ref(this._tabLayout.mainOverlays[key])} disabled>
                <div data-touch-only data-main-align=${mainAlign} data-cross-align=${crossAlign}>
                  ${mainOverlayContents[key] ?? nothing}
                </div>
              </wa-resize-observer>`,
          )}
        </div>

        <main>
          <wa-resize-observer
            @wa-resize=${this._tabLayout.onBreadcrumbResize}
          >
            <bw-tab-breadcrumb></bw-tab-breadcrumb>
          </wa-resize-observer>
          <div id="tab">
            <div id="tabBefore"></div>
            <wa-resize-observer
              @wa-resize=${this._tabLayout.onContentResize}
              ${ref(this._tabLayout.tabContentResizeObserver)}
              disabled
            >
              <div
                id="tabContent"
                ${ref(this._tabLayout.tabContent)}
                @wa-resize=${this._tabLayout.onTabOverlayResize}
              >
                ${this.router.outlet()}
              </div>
            </wa-resize-observer>
            <div id="tabAfter"></div>
          </div>
        </main>
      </div>
    `;
  }
}
customElements.define("bw-app-hub", AppHub);
