import { bluetooth } from "../../../../state/environment.ts";
import { tabIcons, tabVariants } from "../../tabs/tabs.ts";
import { LitElement, html, nothing } from "lit";
import { SignalWatcher } from "@lit-labs/signals";


import { connectedDeviceCountSignal } from "../../tabs/devices/DevicesSignals.ts";

import "../HeaderButton.ts";

class NavButtonDevices extends SignalWatcher(LitElement) {
  createRenderRoot() {
    return this;
  }

  get isBluetoothEnabled() {
    return bluetooth.get().isBluetoothAvailable;
  }

  render() {
    const { name, family } = tabIcons["devices"];

    const connectedDeviceCount = connectedDeviceCountSignal.get();

    const variant = this.isBluetoothEnabled
      ? tabVariants["devices"]
      : "neutral";

    return html`<bw-header-button
      href="/devices"
      icon-name=${name}
      icon-family=${family}
      variant=${variant}
      ?use-slot=${connectedDeviceCount > 0}
    >
      Devices
      <div slot="badge">${connectedDeviceCount}</div>
    </bw-header-button>`;
  }
}
customElements.define("bw-nav-button-devices", NavButtonDevices);
