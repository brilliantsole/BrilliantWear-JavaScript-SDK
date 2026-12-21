
import { LitElement, html } from "lit";


class AppsTab extends LitElement {
  createRenderRoot() {
    return this;
  }

  render() {
    return html`<p>coming soon</p>`;
  }
}

customElements.define("bw-apps-tab", AppsTab);
