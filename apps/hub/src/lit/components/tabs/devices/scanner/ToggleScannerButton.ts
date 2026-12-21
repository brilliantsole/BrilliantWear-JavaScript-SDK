import { disableTransitions, isLeftHanded } from "../../../../../state/settings.ts";
import { isLeftToRight } from "../../../../../state/environment.ts";
import { StoreController } from "../../../../../state/store.ts";

import { LitElement, html, css } from "lit";
import * as BW from "brilliantwear";
import { ref, createRef } from "lit/directives/ref.js";
import type WaAnimation from "@awesome.me/webawesome/dist/components/animation/animation.js";
import { SignalWatcher } from "@lit-labs/signals";
import { SignalController } from "../../../../../sdk/signals.ts";



import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/spinner/spinner.js";
import "@awesome.me/webawesome/dist/components/animation/animation.js";

import { waitForAnimationFrames } from "../../../../../utils/rendering.ts";
import {
  isScanningAvailableSignal,
  isScanningSignal,
  scannerSignal,
} from "./ScannerSignals.ts";

class ToggleScannerButton extends SignalWatcher(LitElement) {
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
    const scanner = scannerSignal.get();
    scanner?.toggleScan();
  }

  _isScanningController = new SignalController(this, isScanningSignal, () => this._onIsScanningUpdate());

  _onIsScanningUpdate() {
    const isScanning = isScanningSignal.get();

    if (!this.animationRef.value) {
      return;
    }
    if (!this.disableTransitions) {
      if (isScanning) {
        this.animationRef.value.play = true;
      } else {
        this.animationRef.value.cancel();
      }
    }
  }


  render() {
    const isScanningAvailable = isScanningAvailableSignal.get();
    const isScanning = isScanningSignal.get();

    let slotName = "start";
    if (this.useHandedness) {
      if (isLeftToRight.get()) {
        slotName = this.isLeftHanded ? "start" : "end";
      } else {
        slotName = !this.isLeftHanded ? "start" : "end";
      }
    }
    const slot = isScanning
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
          ?disabled=${!isScanningAvailable}
        >
          ${slot} ${isScanning ? "Scanning" : "Start Scan"}
        </wa-button>
      </wa-animation>
    `;
  }
}

customElements.define("bw-toggle-scanner-button", ToggleScannerButton);
