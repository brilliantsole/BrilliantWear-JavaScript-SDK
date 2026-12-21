import { SignalWatcher } from "@lit-labs/signals";
import { viewportOrientation } from "../../../../state/environment.ts";
import { tabIcons, tabVariants } from "../../tabs/tabs.ts";
import { LitElement, html } from "lit";


import "../HeaderButton.ts";

class NavButtonApps extends SignalWatcher(LitElement) {
  createRenderRoot() {
    return this;
  }


  get viewportOrientation() {
    return viewportOrientation.get();
  }

  render() {
    const { name } = tabIcons["apps"][this.viewportOrientation];
    return html`<bw-header-button
      href="/apps"
      icon-name=${name}
      variant=${tabVariants["apps"]}
    >
      Apps
    </bw-header-button>`;
  }
}
customElements.define("bw-nav-button-apps", NavButtonApps);
