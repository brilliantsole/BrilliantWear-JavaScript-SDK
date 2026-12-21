import { SignalWatcher } from "@lit-labs/signals";
import { layers } from "../../../../state/settings.ts";
import { tabIcons, tabVariants } from "../../tabs/tabs.ts";
import { LitElement, html } from "lit";


import "../HeaderButton.ts";

class NavButtonLayers extends SignalWatcher(LitElement) {
  createRenderRoot() {
    return this;
  }

  static properties = {
  };

  get numberOfLayers() {
    return layers.get().length;
  }

  render() {
    const { name } = tabIcons["layers"];

    return html`<bw-header-button
      href="/layers"
      icon-name=${name}
      variant=${tabVariants["layers"]}
      ?use-slot=${this.numberOfLayers > 0}
    >
      Layers
      <div slot="badge">${this.numberOfLayers}</div>
    </bw-header-button>`;
  }
}
customElements.define("bw-nav-button-layers", NavButtonLayers);
