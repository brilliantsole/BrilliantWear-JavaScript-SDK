
import { LitElement, html, css } from "lit";


import "../../utils/Card.ts";

class SettingsCard extends LitElement {
  declare hideClear: boolean;
  declare label?: string;
  static properties = {
    label: {},
    hideClear: { type: Boolean, attribute: "hide-clear" },
  };

  _onClearClick() {
    this.dispatchEvent(new Event("clear"));
  }

  render() {
    return html`<bw-card label=${this.label}>
      <slot></slot>
      <wa-button
        ?hidden=${this.hideClear}
        appearance="plain"
        slot="header-actions"
        size="m"
        @click=${this._onClearClick}
      >
        <wa-icon name="rotate-left" variant="solid" label="clear"></wa-icon>
      </wa-button>
    </bw-card>`;
  }
}

customElements.define("bw-settings-card", SettingsCard);
