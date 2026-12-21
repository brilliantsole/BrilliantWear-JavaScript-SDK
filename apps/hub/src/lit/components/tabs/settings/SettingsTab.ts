import { SignalWatcher } from "@lit-labs/signals";
import { touchEnabled } from "../../../../state/environment.ts";

import { LitElement, html } from "lit";


import "./SettingsAppearance.ts";
import "./SettingsInterface.ts";
import "./SettingsGestures.ts";
import "./SettingsSystem.ts";
import "./SettingsActionButtons.ts";

class SettingsTab extends SignalWatcher(LitElement) {
  createRenderRoot() {
    return this;
  }

  get touchEnabled() {
    return touchEnabled.get();
  }

  render() {
    const settingsInterface = this.touchEnabled
      ? html`<bw-settings-interface></bw-settings-interface>`
      : "";
    const settingsActionButtons = this.touchEnabled
      ? html`<bw-settings-action-buttons></bw-settings-action-buttons>`
      : "";
    const settingsGestures = this.touchEnabled
      ? html`<bw-settings-gestures></bw-settings-gestures>`
      : "";

    return html`
      <div class="bw-grid-lanes">
        <bw-settings-appearance></bw-settings-appearance>
        ${settingsInterface} ${settingsGestures} ${settingsActionButtons}
        <bw-settings-system></bw-settings-system>
      </div>
    `;
  }
}

customElements.define("bw-settings-tab", SettingsTab);
