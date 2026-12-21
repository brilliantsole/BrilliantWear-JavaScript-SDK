import { LitElement, html } from "lit";
import { SignalWatcher } from "@lit-labs/signals";
import * as settings from "../../../../state/settings.ts";
import { fullscreen } from "../../../../state/environment.ts";

import "./SettingsCard.ts";
import "./SettingToggle.ts";

class SettingsActionButtons extends SignalWatcher(LitElement) {
  createRenderRoot() {
    return this;
  }

  clear() {
    settings.flipActionButton.reset();
    settings.toggleFullscreenActionButton.reset();
    settings.toggleThemeActionButton.reset();
    settings.toggleHeaderHiddenActionButton.reset();
  }

  render() {
    return html`
      <bw-settings-card label="Action Buttons" @clear=${this.clear}>
        <bw-settings-group-toggle
          label="All Buttons"
          .settings=${[
            { setting: settings.flipActionButton, label: "Flip" },
            { setting: settings.toggleHeaderHiddenActionButton, label: "Hide Header" },
            {
              setting: settings.toggleFullscreenActionButton,
              label: "Fullscreen",
              hidden: !fullscreen.get().isEnabled,
            },
            { setting: settings.toggleThemeActionButton, label: "Theme" },
          ]}
        ></bw-settings-group-toggle>
      </bw-settings-card>
    `;
  }
}
customElements.define("bw-settings-action-buttons", SettingsActionButtons);
