import { SignalWatcher } from "@lit-labs/signals";
import { theme } from "../../../../state/environment.ts";
import { selectedTheme } from "../../../../state/settings.ts";

import { LitElement, html } from "lit";


import "./MainCornerButton.ts";

class MainCornerButtonToggleTheme extends SignalWatcher(LitElement) {
  createRenderRoot() {
    return this;
  }

  get isDarkTheme() {
    return theme.get() == "dark";
  }

  toggleTheme() {
    selectedTheme.set(this.isDarkTheme ? "light" : "dark");
  }

  onClick() {
    this.toggleTheme();
  }

  render() {
    return html`<bw-main-corner-button
      icon-name=${this.isDarkTheme ? "moon" : "sun"}
      label=${this.isDarkTheme ? "enable light theme" : "enable dark theme"}
      @click="${this.onClick}"
    >
    </bw-main-corner-button>`;
  }
}
customElements.define(
  "bw-main-corner-button-toggle-theme",
  MainCornerButtonToggleTheme,
);
