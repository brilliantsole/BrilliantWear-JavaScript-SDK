import { SignalWatcher } from "@lit-labs/signals";
import { fullscreen, toggleFullscreen } from "../../../../state/environment.ts";

import { LitElement, html } from "lit";


import "./MainCornerButton.ts";

class MainCornerButtonToggleFullscreen extends SignalWatcher(LitElement) {
  createRenderRoot() {
    return this;
  }


  get isFullscreen() {
    return fullscreen.get().isFullscreen;
  }

  onClick(event) {
    toggleFullscreen();
  }

  render() {
    return html`<bw-main-corner-button
      icon-name=${this.isFullscreen
        ? "down-left-and-up-right-to-center"
        : "up-right-and-down-left-from-center"}
      label=${this.isFullscreen ? "exit fullscreen" : "enter fullscreen"}
      @click="${this.onClick}"
    >
    </bw-main-corner-button>`;
  }
}
customElements.define(
  "bw-main-corner-button-toggle-fullscreen",
  MainCornerButtonToggleFullscreen,
);
