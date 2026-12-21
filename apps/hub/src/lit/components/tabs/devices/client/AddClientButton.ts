import { disableViewTransitions, isLeftHanded } from "../../../../../state/settings.ts";
import { isLeftToRight } from "../../../../../state/environment.ts";
import { StoreController } from "../../../../../state/store.ts";

import { LitElement, html, css } from "lit";
import * as BW from "brilliantwear";
import { SignalWatcher } from "@lit-labs/signals";

import "@awesome.me/webawesome/dist/components/button/button.js";
import { waitForAnimationFrames } from "../../../../../utils/rendering.ts";
import { isAddingClientSignal } from "./AddClientSignals.ts";

class AddClientButton extends SignalWatcher(LitElement) {
  declare isLeftHanded: boolean;
  declare useHandedness: boolean;
  createRenderRoot() {
    return this;
  }

  static properties = {
    isLeftHanded: { type: Boolean },
    useHandedness: { type: Boolean, attribute: "use-handedness" },
  };

  get disableViewTransitions() {
    return disableViewTransitions.peek();
  }

  async _onClick() {
    this.dispatchEvent(
      new CustomEvent("bw-toggle-add-client", {
        bubbles: true,
        composed: true,
        detail: { manual: true },
      }),
    );
  }

  _isLeftHandedController = new StoreController(this, isLeftHanded, async (value) => {
    await waitForAnimationFrames(2);
    this.isLeftHanded = value;
  });


  render() {
    const isAddingClient = isAddingClientSignal.get();
    let slotName = "start";
    if (this.useHandedness) {
      if (isLeftToRight.get()) {
        slotName = this.isLeftHanded ? "start" : "end";
      } else {
        slotName = !this.isLeftHanded ? "start" : "end";
      }
    }
    return html`
      <wa-button variant="neutral" size="s" @click=${this._onClick}>
        ${isAddingClient ? "Remove Client" : "Add Client"}
        <wa-icon
          slot=${slotName}
          name=${isAddingClient ? "minus" : "plus"}
        ></wa-icon>
      </wa-button>
    `;
  }
}

customElements.define("bw-add-client-button", AddClientButton);
