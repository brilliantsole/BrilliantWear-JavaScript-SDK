import { disableTransitions, isLeftHanded } from "../../../../../state/settings.ts";
import { bluetooth, isLeftToRight } from "../../../../../state/environment.ts";
import { StoreController } from "../../../../../state/store.ts";

import { LitElement, html, css } from "lit";
import * as BW from "brilliantwear";
import { ref, createRef } from "lit/directives/ref.js";
import type WaAnimation from "@awesome.me/webawesome/dist/components/animation/animation.js";
import { SignalWatcher } from "@lit-labs/signals";



import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/spinner/spinner.js";
import "@awesome.me/webawesome/dist/components/animation/animation.js";

import {
  addDeviceAbortControllerSignal,
  isAddingDeviceSignal,
} from "./AddDeviceSignals.ts";
import { waitForAnimationFrames } from "../../../../../utils/rendering.ts";

class AddDeviceButton extends SignalWatcher(LitElement) {
  declare isLeftHanded: boolean;
  declare useHandedness: boolean;
  createRenderRoot() {
    return this;
  }

  static properties = {
    isLeftHanded: { type: Boolean },
    useHandedness: { type: Boolean, attribute: "use-handedness" },
  };

  animationRef = createRef<WaAnimation>();

  get disableTransitions() {
    return disableTransitions.peek();
  }

  _isLeftHandedController = new StoreController(this, isLeftHanded, async (value) => {
    await waitForAnimationFrames(2);
    this.isLeftHanded = value;
  });

  async _onClick() {
    const abortController = addDeviceAbortControllerSignal.get();
    if (abortController) {
      console.log("cancelling existing device connection");
      abortController.abort();
      addDeviceAbortControllerSignal.set(undefined);
      return;
    }

    try {
      if (!this.disableTransitions) {
        this.animationRef.value.play = true;
      }
      isAddingDeviceSignal.set(true);

      const abortController = new AbortController();
      addDeviceAbortControllerSignal.set(abortController);

      const { signal } = abortController;
      const { isWebBluetoothAvailable, isParentBluetoothAvailable } = bluetooth.get();
      if (isWebBluetoothAvailable) {
        await BW.DeviceManager.connectViaBluetooth({ signal });
      } else if (isParentBluetoothAvailable) {
        // (the page around this one opens its chooser: the device is its, shared with this page)
        await BW.WindowClient.connectViaBluetooth({ signal });
      }
    } catch (error) {
      console.error("failed to connect to device", error);
    } finally {
      isAddingDeviceSignal.set(false);
      if (this.animationRef.value) {
        this.animationRef.value.cancel();
      }
      addDeviceAbortControllerSignal.set(undefined);
    }
  }


  get isBluetoothEnabled() {
    return bluetooth.get().isBluetoothAvailable;
  }

  render() {
    const isAddingDevice = isAddingDeviceSignal.get();
    let slotName = "start";
    if (this.useHandedness) {
      if (isLeftToRight.get()) {
        slotName = this.isLeftHanded ? "start" : "end";
      } else {
        slotName = !this.isLeftHanded ? "start" : "end";
      }
    }
    const slot = isAddingDevice
      ? html`<wa-spinner slot=${slotName}></wa-spinner>`
      : html`<wa-icon slot=${slotName} name="plus"></wa-icon>`;
    return html`
      <wa-animation
        name="pulse"
        easing="ease-in-out"
        duration="2000"
        ${ref(this.animationRef)}
      >
        <wa-button
          variant="brand"
          size="s"
          @click=${this._onClick}
          ?disabled=${!this.isBluetoothEnabled}
        >
          ${slot} ${isAddingDevice ? "Adding Device" : "Add Device"}
        </wa-button>
      </wa-animation>
    `;
  }
}

customElements.define("bw-add-device-button", AddDeviceButton);
