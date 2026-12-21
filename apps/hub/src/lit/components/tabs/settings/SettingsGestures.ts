import { LitElement, html } from "lit";
import * as settings from "../../../../state/settings.ts";

import "./SettingsCard.ts";
import "./SettingToggle.ts";

class SettingsGestures extends LitElement {
  createRenderRoot() {
    return this;
  }

  clear() {
    settings.swipeToChangeTab.reset();
    settings.swipeToHideHeader.reset();
  }

  render() {
    return html`
      <bw-settings-card label="Gestures" @clear=${this.clear}>
        <bw-settings-group-toggle
          label="All Gestures"
          .settings=${[
            { setting: settings.swipeToHideHeader, label: "Swipe away Header" },
            { setting: settings.swipeToChangeTab, label: "Swipe Tabs" },
          ]}
        ></bw-settings-group-toggle>
      </bw-settings-card>
    `;
  }
}
customElements.define("bw-settings-gestures", SettingsGestures);
