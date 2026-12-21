import { activeTab } from "../../../../state/app.ts";
import { layers, type Layer as LayerState } from "../../../../state/settings.ts";
import { StoreController } from "../../../../state/store.ts";

import { LitElement, html } from "lit";
import { createRef, ref } from "lit/directives/ref.js";
import type WaInput from "@awesome.me/webawesome/dist/components/input/input.js";
import * as BW from "brilliantwear";


import WaZoomableFrame from "@awesome.me/webawesome/dist/components/zoomable-frame/zoomable-frame.js";
// (Lit's development build warns that <wa-zoomable-frame> updates itself after its first update: that's inside Web
// Awesome and harmless, so the dev console doesn't show it. Production builds don't have the warning)
(WaZoomableFrame as unknown as { disableWarning?: (warningKind: string) => void }).disableWarning?.("change-in-update");
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/input/input.js";


export type WindowManagerServerClient = import("brilliantwear").WindowManagerServerClient;

class Layer extends LitElement {
  declare abortController?: AbortController;
  declare didIframeLoad: boolean;
  declare didSetupIframe: boolean;
  declare isClientConnected: boolean;
  declare isDataEnabled: boolean;
  declare layer: LayerState;
  declare withoutInteraction: boolean;
  createRenderRoot() {
    return this;
  }

  static properties = {
    layer: { attribute: false },
    withoutInteraction: { type: Boolean },
    didSetupIframe: { type: Boolean },
    didIframeLoad: { type: Boolean, reflect: true, attribute: "iframe-loaded" },
    isClientConnected: {
      type: Boolean,
      reflect: true,
      attribute: "client-connected",
    },
    isDataEnabled: { type: Boolean },
  };

  get _layer(): LayerState {
    return this.layer;
  }

  _activeTabController = new StoreController(this, activeTab, (activeTab) => {
    this.withoutInteraction = activeTab != "layers";
  });

  /** (after changing the layer in place: saves it) */
  updateLayers() {
    layers.set(layers.peek(), { force: true });
  }

  onLoad(event) {
    const zoomableFrame = this.querySelector("wa-zoomable-frame");
    const iframe = zoomableFrame.shadowRoot.querySelector("iframe");
    this.didIframeLoad = true;
    if (this._layer.iframe != iframe) {
      this._layer.iframe = iframe;
      this.setupIframe();
    } else {
      this.didSetupIframe = true;
    }
  }
  onError(event) {
  }

  get iframe() {
    return this._layer.iframe;
  }
  setupIframe() {
    const { iframe } = this;
    if (!iframe) {
      return;
    }
    iframe.setAttribute("allow", "bluetooth 'none'");
    iframe.src = iframe.src;
  }

  size = "xs";

  onKeyDown(event) {
    switch (event.key) {
      case "Enter":
        event.preventDefault();
        const src = this.inputRef.value.value;
        this._layer.src = src;
        this.refresh();
        this.updateLayers();
        break;
    }
  }

  onInput(event) {
  }

  inputRef = createRef<WaInput>();

  refresh() {
    if (this.iframe) {
      this.didSetupIframe = false;
      this.didIframeLoad = false;
      this.iframe.src = this._layer.src;
    }
  }

  onClientConnected(event) {
    const client = event.detail.client;
    this.client = client;
    this.isClientConnected = true;
  }
  onClientNotConnected(event) {
    const client = event.detail.client;
    this.client = undefined;
    this.isClientConnected = false;
  }

  connectedCallback() {
    super.connectedCallback();

    this.isDataEnabled = true;

    this.abortController = new AbortController();
    const signal = this.abortController.signal;
    const options = { signal };

    BW.ServerManager.clientToDeviceGuardManager.add(({ client, message }) => {
      if (client != this.client) {
        return true;
      }
      switch (message?.type) {
        case "setSensorConfiguration":
        case "microphoneCommand":
        case "cameraCommand":
          return this.isDataEnabled;
        default:
          return true;
      }
    }, options);
    // (and no data from the device - including pictures and sound another layer asked for)
    BW.ServerManager.deviceToClientGuardManager.add(({ client, message }) => {
      if (client != this.client) {
        return true;
      }
      switch (message?.type) {
        case "sensorData":
        case "cameraData":
        case "microphoneData":
          return this.isDataEnabled;
        default:
          return true;
      }
    }, options);
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.abortController.abort();
  }

  /** @type {WindowManagerServerClient?} */
  client;

  toggleDataEnabled(event) {
    this.isDataEnabled = !this.isDataEnabled;
  }

  render() {
    return html`<div
      class="wa-stack wa-gap-2xs bw-wa-stack-touch-reverse"
      @bw-client-connected=${this.onClientConnected}
      @bw-client-not-connected=${this.onClientNotConnected}
    >
      <div class="wa-cluster wa-gap-2xs wa-flex-nowrap">
        <wa-button
          @click=${this.refresh}
          variant="neutral"
          size=${this.size}
          appearance="accent"
          ><wa-icon name="rotate-right" label="refresh"></wa-icon
        ></wa-button>
        <wa-input
          size=${this.size}
          placeholder="example.com"
          type="url"
          inputmode="url"
          enterkeyhint="go"
          autocapitalize="off"
          autocomplete="off"
          autocorrect="off"
          .defaultValue=${this._layer.src}
          @input=${this.onInput}
          @keydown=${this.onKeyDown}
          ${ref(this.inputRef)}
          style="flex: 1;"
        >
        </wa-input>
        <wa-button
          ?disabled=${!this.isClientConnected}
          @click=${this.toggleDataEnabled}
          variant="neutral"
          size=${this.size}
          appearance="accent"
          ><wa-icon
            name=${this.isDataEnabled ? "eye" : "eye-slash"}
            label="settings"
          ></wa-icon
        ></wa-button>
      </div>
      <wa-zoomable-frame
        ?data-hidden=${!this.didSetupIframe}
        @load=${this.onLoad}
        @error=${this.onError}
        sandbox="allow-scripts allow-same-origin"
        without-controls
        with-theme-sync
        ?without-interaction=${this.withoutInteraction}
        src=${this._layer.src}
      ></wa-zoomable-frame>
    </div>`;
  }
}

customElements.define("bw-layer", Layer);
