
import { LitElement, html } from "lit";


import "./SettingsCard.ts";

import "./SettingsRefreshButton.ts";

class SettingsSystem extends LitElement {
  createRenderRoot() {
    return this;
  }

  clear() {}

  render() {
    return html`
      <bw-settings-card label="System" @clear=${this.clear} hide-clear>
        <bw-settings-refresh-button></bw-settings-refresh-button>
      </bw-settings-card>
    `;
  }
}

customElements.define("bw-settings-system", SettingsSystem);
