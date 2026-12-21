import { LitElement, html, nothing } from "lit";
import { SignalWatcher } from "@lit-labs/signals";
import type { Store } from "../../../../state/store.ts";

import "../../utils/Toggle.ts";

/**
 * A switch (or checkbox) for one setting: either a boolean store (`.setting`), or `.get` and `.set` functions for
 * anything else (eg the theme). It shows the setting's value, and re-renders when it changes
 */
class SettingToggle extends SignalWatcher(LitElement) {
  declare label: string;
  declare switch: boolean;
  declare setting?: Store<boolean>;
  declare get?: () => boolean;
  declare set?: (checked: boolean) => void;

  static properties = {
    label: {},
    switch: { type: Boolean },
    setting: { attribute: false },
    get: { attribute: false },
    set: { attribute: false },
  };

  createRenderRoot() {
    return this;
  }

  get checked() {
    return this.get ? this.get() : Boolean(this.setting?.get());
  }

  _onChange(event: Event) {
    const toggle = event.target as HTMLInputElement;
    const { checked } = toggle;
    // (the setting decides: it re-renders the toggle when it changes)
    toggle.checked = this.checked;
    if (this.set) {
      this.set(checked);
    } else {
      this.setting?.set(checked);
    }
  }

  render() {
    return html`<bw-toggle
      .checked=${this.checked}
      @change=${this._onChange}
      label=${this.label}
      ?switch=${this.switch}
    ></bw-toggle>`;
  }
}
customElements.define("bw-setting-toggle", SettingToggle);

/**
 * A toggle for a group of settings, with the group's own toggles under it: checked when they're all on, indeterminate
 * when some are. `invert` is for settings that turn something off (eg "disable transitions" under "Animations")
 */
class SettingsGroupToggle extends SignalWatcher(LitElement) {
  declare label: string;
  declare switch: boolean;
  declare invert: boolean;
  /** indent the group's own toggles */
  declare indent: boolean;
  declare settings: { setting: Store<boolean>; label: string; hidden?: boolean }[];

  static properties = {
    label: {},
    switch: { type: Boolean },
    invert: { type: Boolean },
    indent: { type: Boolean },
    settings: { attribute: false },
  };

  constructor() {
    super();
    this.settings = [];
    this.invert = false;
    this.indent = false;
    this.switch = false;
  }

  createRenderRoot() {
    return this;
  }

  get _values() {
    return this.settings.map(({ setting }) => setting.get() != this.invert);
  }

  _onChange(event: Event) {
    const { checked } = event.target as HTMLInputElement;
    this.settings.forEach(({ setting }) => setting.set(checked != this.invert));
  }

  render() {
    const values = this._values;
    const checked = values.every(Boolean);
    const toggle = html`<bw-toggle
      .checked=${checked}
      .indeterminate=${!this.switch && !checked && values.some(Boolean)}
      @change=${this._onChange}
      label=${this.label}
      ?switch=${this.switch}
    ></bw-toggle>`;
    if (this.switch) {
      return toggle;
    }
    return html`<div class="wa-stack wa-gap-xs">
      ${toggle}
      <div
        class="wa-stack wa-gap-xs"
        style=${this.indent ? "padding-inline-start: var(--wa-space-l);" : nothing}
      >
        ${this.settings.map(({ setting, label, hidden }) =>
          hidden
            ? nothing
            : this.invert
              ? html`<bw-setting-toggle
                  label=${label}
                  .get=${() => !setting.get()}
                  .set=${(checked: boolean) => setting.set(!checked)}
                ></bw-setting-toggle>`
              : html`<bw-setting-toggle label=${label} .setting=${setting}></bw-setting-toggle>`,
        )}
      </div>
    </div>`;
  }
}
customElements.define("bw-settings-group-toggle", SettingsGroupToggle);
