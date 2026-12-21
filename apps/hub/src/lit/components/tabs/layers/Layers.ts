import { SignalWatcher } from "@lit-labs/signals";
import { layers } from "../../../../state/settings.ts";

import { LitElement, html } from "lit";
import { repeat } from "lit/directives/repeat.js";


import "./Layer.ts";

class Layers extends SignalWatcher(LitElement) {
  createRenderRoot() {
    return this;
  }

  get layers() {
    return layers.get();
  }

  render() {
    return html`${repeat(
      this.layers,
      (layer) => layer,
      (layer) => html`<bw-layer .layer=${layer}></bw-layer>`,
    )}`;
  }
}

customElements.define("bw-layers", Layers);
