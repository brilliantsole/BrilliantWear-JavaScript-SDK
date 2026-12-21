import { SignalWatcher } from "@lit-labs/signals";
import { activeTab } from "../../../state/app.ts";
import { screenOrientation, touchEnabled } from "../../../state/environment.ts";

import { LitElement, html, css, nothing } from "lit";
import type WaButton from "@awesome.me/webawesome/dist/components/button/button.js";
import { styleMap } from "lit/directives/style-map.js";


import "@awesome.me/webawesome/dist/components/badge/badge.js";
import "@awesome.me/webawesome/dist/components/button/button.js";
import "@awesome.me/webawesome/dist/components/icon/icon.js";


class HeaderButton extends SignalWatcher(LitElement) {
  declare href?: string;
  declare iconFamily?: string;
  declare iconName?: string;
  declare pill: boolean;
  declare saturation: number;
  declare useSlot: boolean;
  declare variant: WaButton["variant"];
  static properties = {
    href: {},
    variant: {},
    iconFamily: { attribute: "icon-family" },
    iconName: { attribute: "icon-name" },
    click: { attribute: false },
    saturation: { type: Number },
    useSlot: { type: Boolean, attribute: "use-slot" },
  };

  static styles = css`
    [class*="wa-stack"] {
      display: flex;
      flex-direction: column;
    }
    .wa-gap-2xs {
      gap: var(--wa-space-2xs);
    }
    .wa-align-items-center {
      align-items: center;
    }
    .wa-font-size-xs {
      font-size: var(--wa-font-size-xs);
    }

    wa-button {
      -webkit-touch-callout: none;
    }
    wa-button::part(button) {
      padding: 0
        calc(var(--wa-form-control-padding-inline) - var(--wa-space-3xs));
    }

    wa-button[data-saturation]::part(button) {
      filter: saturate(var(--button-saturation));
    }

    @media (orientation: landscape) {
      :host {
        direction: var(--header-direction);
      }
    }

    wa-badge {
      @media (orientation: portrait) {
        translate: calc(0.5em * var(--negative-if-ltr)) 0em;
      }
      @media (orientation: landscape) {
        translate: 0 0;
        inset-inline-end: 0.5em;
      }
    }
  `;

  get touchEnabled() {
    return touchEnabled.get();
  }
  get isActive() {
    return `/${activeTab.get()}` == this.href;
  }

  constructor() {
    super();
    this.pill = true;
  }

  render() {
    const pill =
      screenOrientation.get().type.includes("landscape") &&
      this.touchEnabled;

    const styles = {
      "--button-saturation": this.saturation ?? 1,
    };

    return html`<wa-button
      ?pill=${pill}
      size="l"
      .variant=${this.variant}
      .appearance=${this.isActive ? "accent" : "plain"}
      .href=${this.href}
      @click=${this.click}
      data-saturation=${this.saturation ?? nothing}
      style="${styleMap(styles)}"
    >
      <div class="wa-align-items-center wa-stack wa-gap-2xs">
        <wa-icon family=${this.iconFamily} name=${this.iconName}></wa-icon>
        <span class="wa-font-size-xs"><slot></slot></span>
      </div>
      ${this.useSlot
        ? html` <wa-badge
            .variant=${this.variant}
            appearance="accent"
            style="font-size: var(--wa-font-size-3xs);"
            pill
            ><slot name="badge"></slot
          ></wa-badge>`
        : nothing}
    </wa-button>`;
  }
}
customElements.define("bw-header-button", HeaderButton);
