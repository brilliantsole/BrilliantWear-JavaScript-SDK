import { SignalWatcher } from "@lit-labs/signals";
import { navigationState } from "../../../state/app.ts";
import { viewportOrientation } from "../../../state/environment.ts";
import { StoreController } from "../../../state/store.ts";

import { LitElement, html } from "lit";
import { repeat } from "lit/directives/repeat.js";


import { capitalize } from "../../../utils/string-utils.ts";

import "@awesome.me/webawesome/dist/components/breadcrumb/breadcrumb.js";
import "@awesome.me/webawesome/dist/components/breadcrumb-item/breadcrumb-item.js";
import "@awesome.me/webawesome/dist/components/divider/divider.js";
import { tabIcons } from "./tabs.ts";

class TabBreadcrumb extends SignalWatcher(LitElement) {
  declare formattedRouteSegments: string[];
  declare routeSegments: string[];
  declare tab: string;
  createRenderRoot() {
    return this;
  }

  _navigationStateController = new StoreController(this, navigationState, () =>
    this._onNavigationStateUpdate(),
  );

  get viewportOrientation() {
    return viewportOrientation.get();
  }

  get navigationState() {
    return navigationState.peek() ?? { route: "/" };
  }
  _onNavigationStateUpdate() {
    this.routeSegments = this.navigationState.route.split("/").filter(Boolean);
    this.formattedRouteSegments = this.routeSegments.map((string) =>
      capitalize(string),
    );
    this.tab = this.routeSegments[0];
  }

  render() {

    let icons = tabIcons[this.tab];
    if (this.viewportOrientation in icons) {
      icons = icons[this.viewportOrientation];
    }
    const { name, family } = icons;

    return html`
      <div class="wa-stack wa-gap-2xs">
        <div>
          <wa-breadcrumb>
            ${repeat(
              this.formattedRouteSegments,
              (segment) => segment,
              (segment, index) => {
                if (index == 0) {
                  return html`<wa-breadcrumb-item>
                    <wa-icon
                      slot="start"
                      family=${family}
                      name=${name}
                    ></wa-icon>
                    ${segment}
                  </wa-breadcrumb-item>`;
                } else {
                  return html`<wa-breadcrumb-item>
                    ${segment}
                  </wa-breadcrumb-item>`;
                }
              },
            )}
          </wa-breadcrumb>
        </div>
        <wa-divider
          style="--color: var(--bw-breadcrumb-divider-color);"
        ></wa-divider>
      </div>
    `;
  }
}

customElements.define("bw-tab-breadcrumb", TabBreadcrumb);
