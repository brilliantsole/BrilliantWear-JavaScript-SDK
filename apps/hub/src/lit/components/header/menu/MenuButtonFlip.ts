import { LitElement, html } from "lit";


import "../HeaderButton.ts";

class MenuButtonFlip extends LitElement {
  createRenderRoot() {
    return this;
  }

  onClick(event) {
    this.dispatchEvent(
      new CustomEvent("bw-flip", {
        bubbles: true,
        detail: { overrideAnchorHeader: true },
      }),
    );
  }

  render() {
    return html`<bw-header-button
      icon-name="arrow-right-arrow-left"
      variant="neutral"
      @click=${this.onClick}
    >
      Flip
    </bw-header-button>`;
  }
}
customElements.define("bw-menu-button-flip", MenuButtonFlip);
