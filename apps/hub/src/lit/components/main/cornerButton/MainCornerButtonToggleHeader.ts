import { SignalWatcher } from "@lit-labs/signals";
import { headerSide, isHeaderHidden, type HeaderSide } from "../../../../state/app.ts";

import { LitElement, html } from "lit";


import "./MainCornerButton.ts";

export type ChevronDirection = "left" | "right" | "top" | "bottom";

/** @type {Record<HeaderSide, ChevronDirection>} */
const chevronDirections = {
  top: "up",
  bottom: "down",
  left: "left",
  right: "right",
};
/** @type {Record<HeaderSide, ChevronDirection>} */
const oppositeChevronDirections = {
  bottom: "up",
  top: "down",
  left: "right",
  right: "left",
};

class MainCornerButtonToggleHeader extends SignalWatcher(LitElement) {
  createRenderRoot() {
    return this;
  }

  get isHeaderHidden() {
    return isHeaderHidden.get();
  }
  /** @type {HeaderSide} */
  get headerSide(): HeaderSide {
    return headerSide.get();
  }

  toggleHeader() {
    isHeaderHidden.set(!this.isHeaderHidden);
  }

  onClick(event) {
    this.toggleHeader();
  }

  render() {
    const iconName = `chevron-${this.isHeaderHidden ? oppositeChevronDirections[this.headerSide] : chevronDirections[this.headerSide]}`;

    return html`<bw-main-corner-button
      icon-name=${iconName}
      label=${this.isHeaderHidden ? "show header" : "hide header"}
      @click="${this.onClick}"
    >
    </bw-main-corner-button>`;
  }
}
customElements.define(
  "bw-main-corner-button-toggle-header",
  MainCornerButtonToggleHeader,
);
