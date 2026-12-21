
import { LitElement, html } from "lit";
import type WaButton from "@awesome.me/webawesome/dist/components/button/button.js";


import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/icon/icon.js";

class MainCornerButton extends LitElement {
  declare appearance: WaButton["appearance"];
  declare iconFamily?: string;
  declare iconName?: string;
  declare label?: string;
  declare pill: boolean;
  declare size: WaButton["size"];
  declare variant: WaButton["variant"];
  static properties = {
    variant: {},
    appearance: {},
    iconFamily: { attribute: "icon-family" },
    iconName: { attribute: "icon-name" },
    click: { attribute: false },
    label: {},
    size: {},
  };

  createRenderRoot() {
    return this;
  }

  constructor() {
    super();
    this.pill = true;
    this.appearance = "accent";
    this.variant = "neutral";
    this.size = "xs";
  }

  render() {
    return html`
      <wa-button
        ?pill=${this.pill}
        .size=${this.size}
        .variant=${this.variant}
        .appearance=${this.appearance}
        @click=${this.click}
      >
        <wa-icon
          family=${this.iconFamily}
          name=${this.iconName}
          label=${this.label}
        ></wa-icon>
      </wa-button>
    `;
  }
}
customElements.define("bw-main-corner-button", MainCornerButton);
