import { isLeftHanded } from "../../../../../state/settings.ts";
import { touchEnabled } from "../../../../../state/environment.ts";
import { StoreController } from "../../../../../state/store.ts";

import { LitElement, html, nothing } from "lit";
import * as BW from "brilliantwear";
import { SignalWatcher } from "@lit-labs/signals";
import { deviceEntry } from "../../../../../sdk/devices.ts";
import { value } from "../../../../../sdk/signals.ts";
import { repeat } from "lit/directives/repeat.js";
import { classMap } from "lit/directives/class-map.js";


export type ConnectionStatus = import("brilliantwear").ConnectionStatus;
export type EventDispatcherOptions = import("brilliantwear").EventDispatcherOptions;
export type DeviceType = import("brilliantwear").DeviceType;
export type Device = import("brilliantwear").Device;
export type DiscoveredDevice = import("brilliantwear").DiscoveredDevice;

import "@awesome.me/webawesome/dist/components/card/card.js";
import "@awesome.me/webawesome/dist/components/spinner/spinner.js";
import "@awesome.me/webawesome/dist/components/animation/animation.js";
import "@awesome.me/webawesome/dist/components/button-group/button-group.js";
import "@awesome.me/webawesome/dist/components/divider/divider.js";

import { waitForAnimationFrames } from "../../../../../utils/rendering.ts";


/** how each device type is shown (left devices use the right one's icon, mirrored) */
const deviceTypes: Record<
  BW.DeviceType,
  { label: string; isLeft?: boolean; icon: { name?: string; src?: string; variant?: string; style?: string } }
> = {
  leftInsole: { label: "left insole", isLeft: true, icon: { src: "./assets/icons/shoe.svg" } },
  rightInsole: { label: "right insole", icon: { src: "./assets/icons/shoe.svg" } },
  leftGlove: { label: "left glove", isLeft: true, icon: { name: "hand", variant: "regular", style: "font-size: 1rem;" } },
  rightGlove: { label: "right glove", icon: { name: "hand", variant: "regular", style: "font-size: 1rem;" } },
  glasses: { label: "glasses", icon: { name: "glasses" } },
  leftRing: { label: "left ring", isLeft: true, icon: { name: "ring" } },
  rightRing: { label: "right ring", icon: { name: "ring" } },
  leftWristband: { label: "left wristband", isLeft: true, icon: { name: "stopwatch" } },
  rightWristband: { label: "right wristband", icon: { name: "stopwatch" } },
  generic: { label: "generic device", icon: { name: "circle-question", variant: "regular" } },
};

class DeviceCard extends SignalWatcher(LitElement) {
  declare _abortController: AbortController;
  declare _lastRssiTimestamp?: number;
  declare deviceKey: string;
  declare includeRssiInterval: boolean;
  declare isLeftHanded: boolean;
  declare rssiInterval: number;
  declare touchEnabled: boolean;
  createRenderRoot() {
    return this;
  }

  static properties = {
    deviceKey: {},
    rssiInterval: { type: Number },
    isLeftHanded: { type: Boolean },
    touchEnabled: { type: Boolean },
    includeRssiInterval: { type: Boolean },
  };

  _isLeftHandedController = new StoreController(this, isLeftHanded, async (value) => {
    await waitForAnimationFrames(2);
    this.isLeftHanded = value;
  });

  _touchEnabledController = new StoreController(this, touchEnabled, (value) => {
    this.touchEnabled = value;
  });

  // the device's values, as signals (reading them in render() re-renders when they change): its Device's, or its
  // DiscoveredDevice's before it has one
  get entry() {
    return deviceEntry(this.deviceKey);
  }
  get _device() {
    return this.entry?.device;
  }
  get _discoveredDevice() {
    return this.entry?.discoveredDevice;
  }
  _value<K extends keyof BW.Device & keyof BW.DiscoveredDevice & string>(key: K) {
    const { _device, _discoveredDevice } = this;
    if (_device) {
      return value(_device, key).get();
    }
    if (_discoveredDevice) {
      return value(_discoveredDevice, key).get();
    }
  }
  _deviceValue<K extends keyof BW.Device & string>(key: K) {
    return this._device ? value(this._device, key).get() : undefined;
  }
  get name() {
    return this._value("name");
  }
  get deviceType() {
    return this._value("type");
  }
  get connectionStatus() {
    return this._value("connectionStatus");
  }
  get isDeviceConnected() {
    return this._value("isConnected");
  }
  get ipAddress() {
    return this._value("ipAddress");
  }
  get connectionType() {
    // (changes when it connects or disconnects)
    this._deviceValue("connectionStatus");
    return this._device?.connectionType;
  }
  get isCharging() {
    return this._deviceValue("isCharging");
  }
  get batteryLevel() {
    return this._deviceValue("batteryLevel");
  }
  get rssi() {
    return this._discoveredDevice ? value(this._discoveredDevice, "rssi").get() : undefined;
  }
  get isScanning() {
    const scanner = this._discoveredDevice?.scanner;
    return scanner ? value(scanner, "isScanning").get() : false;
  }

  get isClient() {
    return (
      this._discoveredDevice?.scanner.isClient ||
      this._device?.connectionType == "client"
    );
  }

  willUpdate(changedProperties) {
    super.willUpdate(changedProperties);
    // (the time between rssi updates, only when it's shown)
    if (!this.includeRssiInterval) {
      return;
    }
    const rssi = this.rssi;
    if (rssi == undefined) {
      this._lastRssiTimestamp = undefined;
      return;
    }
    const now = Date.now();
    if (this._lastRssiTimestamp != undefined && now != this._lastRssiTimestamp) {
      this.rssiInterval = now - this._lastRssiTimestamp;
    }
    this._lastRssiTimestamp = now;
  }

  /** @type {DeviceType} */
  get _deviceType() {
    return this.deviceType;
  }

  renderDeviceTypeIcon() {
    const info = deviceTypes[this._deviceType as BW.DeviceType];
    if (!info) {
      console.error(`uncaught deviceType "${this._deviceType}"`);
      return nothing;
    }
    const { name, src, variant, style } = info.icon;
    return html`<wa-icon
      name=${name ?? nothing}
      src=${src ?? nothing}
      variant=${variant ?? nothing}
      style=${style ?? nothing}
      flip=${info.isLeft ? "x" : nothing}
    ></wa-icon>`;
  }

  get deviceTypeLabel() {
    return deviceTypes[this._deviceType as BW.DeviceType]?.label;
  }

  _renderLabelWrapper(content) {
    return html`<div class="wa-cluster wa-gap-2xs">${content}</div>`;
  }

  renderRssi() {
    if (this._connectionStatus != "notConnected" || this.rssi == undefined) {
      return nothing;
    }
    if (!this.isScanning) {
      return nothing;
    }
    return this._renderLabelWrapper(
      html`<wa-icon name="signal"></wa-icon>
        <div style="width: 1.5em;">${this.rssi}</div>`,
    );
  }
  renderRssiInterval() {
    if (
      this._connectionStatus != "notConnected" ||
      this.rssiInterval == undefined
    ) {
      return nothing;
    }
    return this._renderLabelWrapper(
      html`<wa-icon name="clock" variant="regular"></wa-icon>
        <div style="width: 2em;">${this.rssiInterval}</div>`,
    );
  }
  renderIpAddress() {
    if (this.ipAddress == undefined) {
      return nothing;
    }

    const classes = {
      "bw-wa-color": true,
    };
    if (this.isDeviceConnected && this.connectionType == "webSocket") {
      classes["wa-brand"] = true;
    }

    return this._renderLabelWrapper(
      html`<wa-icon name="wifi" class=${classMap(classes)}></wa-icon>
        <div class=${classMap(classes)}>${this.ipAddress}</div>`,
    );
  }
  renderClientIpAddress() {
    const client = this.getClient();
    if (client?.type != "webSocket") {
      return nothing;
    }
    return this._renderLabelWrapper(
      html`<wa-icon name="globe"></wa-icon>
        <div>
          ${client.url.protocol}//${client.url.host}${client.url.port
            ? `:${client.url.port}`
            : nothing}
        </div>`,
    );
  }
  renderBattery() {
    if (!this.isDeviceConnected || this.batteryLevel == undefined) {
      return nothing;
    }

    const classes = {
      "bw-wa-color": true,
    };
    let colorName;

    let iconName;
    if (this.batteryLevel < 5) {
      iconName = "battery-empty";
      colorName = "wa-danger";
    } else if (this.batteryLevel < 30) {
      iconName = "battery-quarter";
      colorName = "wa-warning";
    } else if (this.batteryLevel < 55) {
      iconName = "battery-half";
    } else if (this.batteryLevel < 80) {
      iconName = "battery-three-quarters";
      colorName = "wa-warning";
    } else {
      iconName = "battery-full";
      colorName = "wa-success";
    }

    const greenIfCharging = true;
    if (greenIfCharging) {
      if (this.isCharging) {
        classes["wa-success"] = true;
      }
    } else {
      classes[colorName] = true;
    }

    return this._renderLabelWrapper(
      html`<wa-icon name=${iconName} class=${classMap(classes)}></wa-icon>
        <div class=${classMap(classes)}>${this.batteryLevel}%</div>
        ${!greenIfCharging && this.isCharging
          ? html`<wa-icon name="bolt" class=${classMap(classes)}></wa-icon>`
          : nothing} `,
    );
  }

  /** @type {ConnectionStatus} */
  get _connectionStatus() {
    return this.connectionStatus ?? "notConnected";
  }
  toggleConnection() {
    if (this._device) {
      this._device.toggleConnection();
    } else {
      this._discoveredDevice.connect();
    }
  }

  onConnectionSelect(event) {
    const { item } = event.detail;
    const connectionType = item.value;
    console.log("onConnectionSelect", item, { connectionType });

    if (this._device) {
      if (this._device.connectionType == "client") {
        this._device.connect({ type: "client", subType: connectionType });
      } else {
        this._device.connect({
          type: connectionType,
          ipAddress: this.ipAddress,
        });
      }
    } else {
      this._discoveredDevice.connect(connectionType);
    }
  }
  buttonSize = "s";
  renderConnection() {
    const size = this.buttonSize;
    const variant = "brand";
    const disconnectVariant = "danger";
    switch (this._connectionStatus) {
      case "notConnected":
        const connectButton = html`<wa-button
          @click=${this.toggleConnection}
          size=${size}
          variant=${variant}
          >Connect</wa-button
        >`;
        if (this.ipAddress) {
          return html`
            <wa-button-group label="Connect" size=${size}>
              ${connectButton}
              <wa-dropdown
                placement="bottom-end"
                size=${size}
                @wa-select=${this.onConnectionSelect}
              >
                <wa-button slot="trigger" variant=${variant} size=${size}>
                  <wa-icon
                    name="chevron-down"
                    label="Connection options"
                  ></wa-icon>
                </wa-button>

                <wa-dropdown-item value="bluetooth">
                  <wa-icon name="bluetooth" family="brands"></wa-icon>
                  Bluetooth
                </wa-dropdown-item>

                ${!this.isClient
                  ? html`<wa-dropdown-item value="webSocket">
                      <wa-icon name="wifi"></wa-icon>
                      WebSocket
                    </wa-dropdown-item>`
                  : nothing}
                ${this.isClient
                  ? html`<wa-dropdown-item value="udp">
                      <wa-icon name="wifi"></wa-icon>
                      UDP
                    </wa-dropdown-item>`
                  : nothing}
              </wa-dropdown>
            </wa-button-group>
          `;
        } else {
          return connectButton;
        }
        break;
      case "connecting":
        return html`<wa-animation
          name="pulse"
          easing="ease-in-out"
          duration="2000"
          play
          ><wa-button
            @click=${this.toggleConnection}
            size=${size}
            variant=${variant}
          >
            <wa-spinner slot="start"></wa-spinner>
            Connecting
          </wa-button>
        </wa-animation>`;
        break;
      case "connected":
        return html`<wa-button
          @click=${this.toggleConnection}
          size=${size}
          variant=${disconnectVariant}
          >Disconnect</wa-button
        >`;
        break;
      case "disconnecting":
        return html`<wa-animation
          name="pulse"
          easing="ease-in-out"
          duration="2000"
          play
          ><wa-button
            @click=${this.toggleConnection}
            size=${size}
            variant=${disconnectVariant}
          >
            <wa-spinner slot="start"></wa-spinner>
            Disconnecting
          </wa-button>
        </wa-animation>`;
        break;
    }
  }
  renderSelect() {
    if (this._connectionStatus != "connected") {
      return nothing;
    }
    const size = this.buttonSize;
    return html`<wa-button size=${size}>Select</wa-button>`;
  }

  getClient() {
    if (this._discoveredDevice) {
      if (this._discoveredDevice.scanner.isClient) {
        return this._discoveredDevice.scanner;
      }
    } else {
      if (this._device.connectionManager?.type == "client") {
        return this._device.connectionManager.client;
      }
    }
  }

  renderConnectionTypeIcon() {
    const client = this.getClient();
    if (client) {
      if (this.isDeviceConnected) {
        switch (client.type) {
          case "webSocket":
            return html`<wa-icon name="globe"></wa-icon>`;
            break;
          case "window":
            return html`<wa-icon name="window-maximize"></wa-icon>`;
            break;
        }
      } else {
        return html`<wa-icon name="bluetooth" family="brands"></wa-icon>`;
      }
    } else if (this.isDeviceConnected) {
      switch (this.connectionType) {
        case "bluetooth":
          return html`<wa-icon name="bluetooth" family="brands"></wa-icon>`;
          break;
        case "webSocket":
          return html`<wa-icon name="wifi"></wa-icon>`;
          break;
        case "client":
          return html`<wa-icon name="globe"></wa-icon>`;
        case "none":
          return nothing;
          break;
      }
    } else {
      return html`<wa-icon name="bluetooth" family="brands"></wa-icon>`;
    }
  }

  render() {
    return html`<wa-card>
      <div class="wa-stack wa-gap-2xs">
        <div class="wa-cluster wa-gap-2xs wa-flex-nowrap wa-heading-m">
          ${this.renderConnectionTypeIcon()}
          <div class="wa-text-truncate">${this.name}</div>
        </div>
        <div class="wa-cluster wa-gap-2xs wa-flex-nowrap wa-body-m">
          ${this.renderDeviceTypeIcon()}
          <div>${this.deviceTypeLabel}</div>
        </div>
        <wa-divider></wa-divider>
        <div class="wa-cluster wa-gap-xs wa-flex-nowrap">
          ${this.renderConnection()} ${this.renderSelect()}
        </div>
        <div class="wa-cluster wa-gap-m bw-row-gap-normal">
          ${this.renderClientIpAddress()} ${this.renderIpAddress()}
          ${this.renderBattery()} ${this.renderRssi()}
          ${this.includeRssiInterval ? this.renderRssiInterval() : nothing}
        </div>
      </div>
    </wa-card>`;
  }
}

customElements.define("bw-device-card", DeviceCard);
