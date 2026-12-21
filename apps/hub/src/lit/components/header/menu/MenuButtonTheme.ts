import { SignalWatcher } from "@lit-labs/signals";
import { theme } from "../../../../state/environment.ts";
import { selectedTheme, type ThemeSelection } from "../../../../state/settings.ts";

import { LitElement, html, css } from "lit";


import "../HeaderButton.ts";

import "@awesome.me/webawesome/dist/components/dropdown/dropdown.js";
import "@awesome.me/webawesome/dist/components/dropdown-item/dropdown-item.js";
import "@awesome.me/webawesome/dist/components/divider/divider.js";

class MenuButtonTheme extends SignalWatcher(LitElement) {
  declare dropdown: boolean;
  static properties = {
    dropdown: { type: Boolean, reflect: true },
  };

  static styles = css`
    [checked] {
      font-weight: var(--wa-font-weight-bold);
    }
  `;

  get isDarkTheme() {
    return theme.get() == "dark";
  }
  get selectedTheme() {
    return selectedTheme.get();
  }

  toggleTheme() {
    selectedTheme.set(this.isDarkTheme ? "light" : "dark");
  }

  onClick() {
    this.toggleTheme();
  }

  get label() {
    return this.isDarkTheme ? "enable light theme" : "enable dark theme";
  }
  get iconName() {
    return this.isDarkTheme ? "moon" : "sun";
  }
  get variant() {
    return "neutral";
  }

  onSelect(event) {
    const { item } = event.detail;
    selectedTheme.set(item.value as ThemeSelection);
  }

  renderDropdown() {
    return html`<wa-dropdown value="light" @wa-select=${this.onSelect}>
      <bw-header-button
        slot="trigger"
        icon-name=${this.iconName}
        variant=${this.variant}
        label=${this.label}
      >
      </bw-header-button>

      <wa-dropdown-item
        value="light"
        type="checkbox"
        ?checked=${this.selectedTheme == "light"}
      >
        <wa-icon slot="icon" name="sun"></wa-icon>
        Light
      </wa-dropdown-item>
      <wa-dropdown-item
        value="dark"
        type="checkbox"
        ?checked=${this.selectedTheme == "dark"}
      >
        <wa-icon slot="icon" name="moon"></wa-icon>
        Dark
      </wa-dropdown-item>
      <wa-divider></wa-divider>
      <wa-dropdown-item
        value="system"
        type="checkbox"
        ?checked=${this.selectedTheme == "system"}
      >
        <wa-icon slot="icon" name="circle-half-stroke"></wa-icon>
        System
      </wa-dropdown-item>
    </wa-dropdown>`;
  }

  renderToggle() {
    return html`<bw-header-button
      icon-name=${this.iconName}
      variant=${this.variant}
      @click=${this.onClick}
      label=${this.label}
    >
    </bw-header-button>`;
  }

  render() {
    return this.dropdown ? this.renderDropdown() : this.renderToggle();
  }
}
customElements.define("bw-menu-button-theme", MenuButtonTheme);
