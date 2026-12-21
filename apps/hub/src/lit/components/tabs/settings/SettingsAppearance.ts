import { LitElement, html, nothing } from "lit";
import { SignalWatcher } from "@lit-labs/signals";
import * as settings from "../../../../state/settings.ts";
import { theme, fullscreen, toggleFullscreen } from "../../../../state/environment.ts";

import "./SettingsCard.ts";
import "./SettingToggle.ts";

class SettingsAppearance extends SignalWatcher(LitElement) {
  createRenderRoot() {
    return this;
  }

  clear() {
    settings.selectedTheme.reset();
    settings.disableTransitions.reset();
    settings.disableViewTransitions.reset();
    toggleFullscreen(false);
  }

  render() {
    return html`
      <bw-settings-card label="Appearance" @clear=${this.clear}>
        ${fullscreen.get().isEnabled
          ? html`<bw-setting-toggle
              switch
              label="Fullscreen"
              .get=${() => fullscreen.get().isFullscreen}
              .set=${(checked: boolean) => toggleFullscreen(checked)}
            ></bw-setting-toggle>`
          : nothing}
        <bw-setting-toggle
          switch
          label="Dark Mode"
          .get=${() => theme.get() == "dark"}
          .set=${(checked: boolean) => settings.selectedTheme.set(checked ? "dark" : "light")}
        ></bw-setting-toggle>
        <bw-settings-group-toggle
          label="Animations"
          invert
          indent
          .settings=${[
            {
              setting: settings.disableViewTransitions,
              label: "View Transitions",
              hidden: !document.startViewTransition,
            },
            { setting: settings.disableTransitions, label: "Transitions" },
          ]}
        ></bw-settings-group-toggle>
      </bw-settings-card>
    `;
  }
}
customElements.define("bw-settings-appearance", SettingsAppearance);
