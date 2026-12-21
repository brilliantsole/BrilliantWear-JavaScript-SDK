import { LitElement, html, nothing } from "lit";
import { SignalWatcher } from "@lit-labs/signals";
import * as settings from "../../../../state/settings.ts";
import { isHeaderHidden } from "../../../../state/app.ts";
import { battery, touchEnabled, isLeftToRight } from "../../../../state/environment.ts";

import "./SettingsCard.ts";
import "./SettingToggle.ts";

class SettingsInterface extends SignalWatcher(LitElement) {
  createRenderRoot() {
    return this;
  }

  clear() {
    settings.isLeftHanded.reset();
    isHeaderHidden.set(false);
    settings.anchorHeader.reset();
    settings.flipOnCharge.reset();
    settings.scrollAssist.reset();
  }

  render() {
    // (the toggle is for the usual hand: "Right Handed" in a left-to-right language)
    const ltr = isLeftToRight.get();
    return html`
      <bw-settings-card label="Interface" @clear=${this.clear}>
        <bw-setting-toggle
          switch
          data-touch-only
          label=${ltr ? "Right Handed" : "Left Handed"}
          .get=${() => settings.isLeftHanded.get() != ltr}
          .set=${(checked: boolean) => settings.isLeftHanded.set(checked != ltr)}
        ></bw-setting-toggle>
        <bw-setting-toggle switch data-touch-only label="Hide Header" .setting=${isHeaderHidden}></bw-setting-toggle>
        <bw-setting-toggle
          switch
          data-touch-only
          label="Anchor Header"
          .setting=${settings.anchorHeader}
        ></bw-setting-toggle>
        <bw-setting-toggle
          switch
          data-touch-only
          label="Scroll Assist"
          .setting=${settings.scrollAssist}
        ></bw-setting-toggle>
        ${battery.get() && touchEnabled.get()
          ? html`<bw-setting-toggle
              switch
              data-touch-only
              label="Flip on Charge"
              .setting=${settings.flipOnCharge}
            ></bw-setting-toggle>`
          : nothing}
      </bw-settings-card>
    `;
  }
}
customElements.define("bw-settings-interface", SettingsInterface);
