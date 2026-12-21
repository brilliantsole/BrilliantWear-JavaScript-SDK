
import { LitElement, html } from "lit";
import { ref, createRef } from "lit/directives/ref.js";


import "@awesome.me/webawesome/dist/components/switch/switch.js";
import type WaSwitch from "@awesome.me/webawesome/dist/components/switch/switch.js";
import "@awesome.me/webawesome/dist/components/checkbox/checkbox.js";
import type WaCheckbox from "@awesome.me/webawesome/dist/components/checkbox/checkbox.js";

export class Toggle extends LitElement {
  declare _checked: boolean;
  declare indeterminate: boolean;
  declare label?: string;
  declare switch: boolean;
  createRenderRoot() {
    return this;
  }

  static properties = {
    switch: { type: Boolean },
    label: {},
    checked: { type: Boolean },
    indeterminate: { type: Boolean },
  };

  ref = createRef<WaSwitch | WaCheckbox>();

  get checked() {
    return this._checked;
  }
  set checked(value) {
    value = Boolean(value);

    const oldValue = this._checked;
    if (oldValue === value) return;

    this._checked = value;
    if (this.ref.value) {
      this.ref.value.checked = value;
    }
    this.requestUpdate("checked", oldValue);
  }

  render() {
    if (this.switch) {
      return html`<wa-switch ${ref(this.ref)} ?checked=${this.checked}
        >${this.label}</wa-switch
      >`;
    } else {
      return html`<wa-checkbox
        ?indeterminate=${this.indeterminate}
        ${ref(this.ref)}
        ?checked=${this.checked}
        >${this.label}</wa-checkbox
      >`;
    }
  }
}

customElements.define("bw-toggle", Toggle);
