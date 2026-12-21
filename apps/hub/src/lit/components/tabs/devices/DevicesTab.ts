import { disableViewTransitions } from "../../../../state/settings.ts";
import { bluetooth } from "../../../../state/environment.ts";
import { StoreController } from "../../../../state/store.ts";

import "@awesome.me/webawesome/dist/components/resize-observer/resize-observer.js";

import { LitElement, html, nothing } from "lit";
import * as BW from "brilliantwear";
import { repeat } from "lit/directives/repeat.js";
import { styleMap } from "lit/directives/style-map.js";


import "./bluetooth/AddDeviceButton.ts";

import "./client/AddClientButton.ts";
import "./client/ClientInput.ts";

import "./scanner/ToggleScannerButton.ts";

import "./device/DeviceCard.ts";

import {
  isAddingClientSignal,
  addClientConfigSignal,
  defaultAddClientConfig,
} from "./client/AddClientSignals.ts";
import { deviceKeysSignal } from "./DevicesSignals.ts";
import { webSocketClients } from "../../../../sdk/devices.ts";
import { SignalController } from "../../../../sdk/signals.ts";
import { waitForAnimationFrames } from "../../../../utils/rendering.ts";

import {
  isScanningAvailableSignal,
  isScanningSignal,
} from "./scanner/ScannerSignals.ts";

export type WebSocketClient = import("brilliantwear").WebSocketClient;

class DevicesTab extends LitElement {
  declare _abortController: AbortController;
  declare _addClientViewTransition?: ViewTransition;
  declare _devicesViewTransition?: ViewTransition;
  declare isScanning: boolean;
  declare isScanningAvailable: boolean;
  createRenderRoot() {
    return this;
  }

  static properties = {
    isScanning: { type: Boolean },
    isScanningAvailable: { type: Boolean },
  };

  // (re-renders when Bluetooth becomes available or not)
  _bluetoothController = new StoreController(this, bluetooth, () => {}, { immediate: false });
  get isBluetoothEnabled() {
    return bluetooth.get().isBluetoothAvailable;
  }

  get disableViewTransitions() {
    return disableViewTransitions.peek();
  }

  get _viewTransition() {
    return this._addClientViewTransition || this._devicesViewTransition;
  }

  async _toggleAddClient(manual) {
    const newIsAddingClient = !isAddingClientSignal.get();
    const update = async (noViewTransition?) => {
      isAddingClientSignal.set(newIsAddingClient);
      if (!newIsAddingClient) {
        addClientConfigSignal.set({ ...defaultAddClientConfig });
      }
      if (noViewTransition) {
        await waitForAnimationFrames(1);
        if (!this._viewTransition) {
          this.requestUpdate();
        }
      } else {
        this.requestUpdate();
      }
    };
    if (this.disableViewTransitions || !manual || this._viewTransition) {
      update(true);
    } else {
      const types = [manual ? "toggle-client-manual" : "toggle-client"];
      this._addClientViewTransition = document.startViewTransition({
        update: async () => {
          update();
        },
        types,
      });
      await this._addClientViewTransition.finished;
      this._addClientViewTransition = undefined;
    }
  }

  _onIsScanningAvailableUpdate() {
    this.isScanningAvailable = isScanningAvailableSignal.get();
  }
  _onIsScanningUpdate() {
    this.isScanning = isScanningSignal.get();
  }

  /** @type {string[]} */
  deviceKeys = [];
  async _onDeviceKeysUpdate(requestUpdate = true) {
    const deviceKeys = deviceKeysSignal.get();
    // (a watcher is told a signal *may* have changed: the list is the same object if it didn't)
    if (requestUpdate && deviceKeys == this.deviceKeys) {
      return;
    }
    this.deviceKeys = deviceKeys;

    if (requestUpdate) {
      const update = async (noViewTransition?: boolean) => {
        if (noViewTransition) {
          if (this._viewTransition) {
            await this._viewTransition.finished;
            this._onDeviceKeysUpdate();
            return;
          }
        }
        this.requestUpdate();
      };
      if (this.disableViewTransitions || this._viewTransition) {
        update(Boolean(this._viewTransition));
      } else {
        const types = ["devices-update"];
        this._devicesViewTransition = document.startViewTransition({
          update: async () => {
            update();
          },
          types,
        });
        await this._devicesViewTransition.finished;
        this._devicesViewTransition = undefined;
      }
    }
  }

  // (in this order: the device keys, scanning, then the clients)
  _deviceKeysController = new SignalController(this, deviceKeysSignal, (_, { initial }) =>
    this._onDeviceKeysUpdate(!initial),
  );
  _isScanningAvailableController = new SignalController(this, isScanningAvailableSignal, () =>
    this._onIsScanningAvailableUpdate(),
  );
  _isScanningController = new SignalController(this, isScanningSignal, () => this._onIsScanningUpdate());
  _clientsController = new SignalController(this, webSocketClients, (_, { initial }) =>
    this._updateClients(!initial),
  );

  connectedCallback() {
    super.connectedCallback();

    this._abortController = new AbortController();
    /** @type {AddEventListenerOptions} */
    const options = { signal: this._abortController.signal };

    this.addEventListener(
      "bw-toggle-add-client",
      (event: Event) => {
        const { manual } = (event as CustomEvent).detail;
        event.stopPropagation();
        this._toggleAddClient(manual);
      },
      options,
    );
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this._abortController.abort();
  }

  /** @type {WebSocketClient[]} */
  clients = [];
  async _updateClients(requestUpdate = false) {
    const clients = webSocketClients.get();
    if (requestUpdate && clients == this.clients) {
      return;
    }
    this.clients = clients;
    await waitForAnimationFrames(2);
    if (requestUpdate && !this._viewTransition) {
      this.requestUpdate();
    }
  }

  render() {
    const isAddingClient = isAddingClientSignal.get();
    const deviceKeys = this.deviceKeys;


    const clientsStyles = {
      "--bw-grid-lane-width": "17em",
      "justify-items": "stretch !important",
    };
    const devicesStyles = {
      "--bw-grid-lane-width": "15em",
      "justify-items": "stretch !important",
    };

    return html`
      <div class="wa-stack wa-gap-xs">
        <p data-ios-only data-bluetooth-not-available-only data-web-only>
          Bluetooth is not available - download the
          <a href="https://ioswebble.com/" target="_blank">ioswebble</a> app
        </p>
        <div
          data-not-touch-not-portrait-only
          class="wa-cluster wa-gap-xs bw-justify-content"
          data-tab-view-transition-container
        >
          <bw-add-device-button
            data-add-device-available-only
          ></bw-add-device-button>
          <bw-toggle-scanner-button
            data-bluetooth-scanning-available-only
          ></bw-toggle-scanner-button>
          <bw-add-client-button></bw-add-client-button>
        </div>

        <div
          class="bw-grid-lanes"
          style="${styleMap(clientsStyles)}"
          data-manual-width
          ?data-hidden=${!isAddingClient && this.clients.length == 0}
        >
          ${repeat(
            this.clients.filter((client) => client.type == "webSocket"),
            (client) => client,
            (client) =>
              html`<bw-client-input .client=${client}></bw-client-input>`,
          )}
          ${isAddingClient
            ? html` <bw-client-input></bw-client-input>`
            : nothing}
        </div>

        <div
          class="bw-grid-lanes"
          style="${styleMap(devicesStyles)}"
          data-max-width
          ?data-hidden=${deviceKeys.length == 0}
        >
          ${repeat(
            deviceKeys,
            (deviceKey) => deviceKey,
            (deviceKey) =>
              html`<bw-device-card
                .deviceKey=${deviceKey}
              ></bw-device-card>`,
          )}
        </div>
      </div>

      <div class="bw-overlay">
        <wa-resize-observer>
          <div
            data-main-align="start"
            data-cross-align="start"
            data-tab-view-transition
            data-portrait-only
            data-touch-only
          >
            <div class="wa-stack wa-gap-xs" data-align-items>
              <bw-add-client-button use-handedness></bw-add-client-button>
              <bw-toggle-scanner-button
                data-bluetooth-scanning-available-only
                use-handedness
              ></bw-toggle-scanner-button>
              <bw-add-device-button
                data-add-device-available-only
                use-handedness
              ></bw-add-device-button>
            </div>
          </div>
        </wa-resize-observer>
      </div>
    `;
  }
}

customElements.define("bw-devices-tab", DevicesTab);
