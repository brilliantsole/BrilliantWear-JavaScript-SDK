
import { LitElement, html } from "lit";


class SettingsRefreshButton extends LitElement {
  createRenderRoot() {
    return this;
  }

  _refresh() {
    window.location.reload();
  }

  render() {
    return html`<wa-button
      size="s"
      appearance="accent"
      variant="warning"
      @click=${this._refresh}
      >Refresh page</wa-button
    >`;
  }
}

customElements.define("bw-settings-refresh-button", SettingsRefreshButton);
