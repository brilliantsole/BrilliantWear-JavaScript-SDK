import { waitForGlobals } from "../../../../utils/cross-origin-storage-utils.js";

const { lit } = await waitForGlobals();

const { LitElement, html } = lit;

class AppsTab extends LitElement {
  createRenderRoot() {
    return this;
  }

  render() {
    return html`<p>coming soon</p>`;
  }
}

customElements.define("bw-apps-tab", AppsTab);
