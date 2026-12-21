import { tabIcons, tabVariants } from "../../tabs/tabs.ts";
import { LitElement, html } from "lit";


import "../HeaderButton.ts";

class NavButtonSettings extends LitElement {
  createRenderRoot() {
    return this;
  }

  render() {
    const { name } = tabIcons["settings"];

    return html`<bw-header-button
      href="/settings"
      icon-name=${name}
      variant=${tabVariants["settings"]}
    >
      Settings
    </bw-header-button>`;
  }
}
customElements.define("bw-nav-button-settings", NavButtonSettings);
