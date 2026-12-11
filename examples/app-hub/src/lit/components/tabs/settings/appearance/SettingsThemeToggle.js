import { waitForGlobals } from "../../../../../utils/cross-origin-storage-utils.js";

const { lit, litRef } = await waitForGlobals();

const { LitElement, html } = lit;
const { ref, createRef } = litRef;

import "../../../utils/Toggle.js";

import {
  createThemeContextConsumer,
  getTheme,
} from "../../../../contexts/themeContext.js";

class SettingsThemeToggle extends LitElement {
  createRenderRoot() {
    return this;
  }

  static properties = {
    switch: { type: Boolean },
  };

  ref = createRef();
  _themeConsumer = createThemeContextConsumer(this, true, (themeState) => {
    this.theme = getTheme(themeState);
    if (this.ref.value) {
      this.ref.value.checked = this.checked;
    }
  });

  /** @type {import("../../../../contexts/themeContext.js").ThemeContextState} */
  get themeState() {
    return this._themeConsumer.value.state;
  }
  /** @type {import("../../../../contexts/themeContext.js").ThemeContextValue} */
  theme;
  get isDarkTheme() {
    return this.theme == "dark";
  }

  _onChange(event) {
    const { checked } = event.target;
    event.target.checked = this.checked;
    this.themeState.selectedTheme = checked ? "dark" : "light";
    this._themeConsumer.value.update(this.themeState, true);
  }

  get checked() {
    return this.isDarkTheme;
  }

  render() {
    return html`<bw-toggle
      ${ref(this.ref)}
      ?checked=${this.checked}
      @change=${this._onChange}
      label="Dark Mode"
      ?switch=${this.switch}
    ></bw-toggle>`;
  }
}

customElements.define("bw-settings-theme-toggle", SettingsThemeToggle);
