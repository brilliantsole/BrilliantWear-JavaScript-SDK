import type { ReactiveControllerHost } from "lit";
import { battery, screenOrientation } from "../../../state/environment.ts";
import { flipOnCharge } from "../../../state/settings.ts";
import { StoreController } from "../../../state/store.ts";
import type { HeaderSide } from "../../../state/app.ts";

export interface FlipOnChargeHost extends ReactiveControllerHost {
  readonly headerSide: HeaderSide;
  readonly _touchEnabled: boolean;
  readonly _didFirstUpdate: boolean;
  _flip(): void;
}

/** the header side that a charger would be next to, in landscape (it flips away from it) */
const chargerSides: Partial<Record<OrientationType, HeaderSide>> = {
  "landscape-primary": "right",
  "landscape-secondary": "left",
};

/**
 * Sets data-charging on the document, and with the "flip on charge" setting, flips the header to the other side when
 * charging starts in landscape with the header on the charger's side
 */
export class FlipOnChargeController {
  #charging?: boolean;

  constructor(private host: FlipOnChargeHost) {
    new StoreController(
      host,
      battery,
      (battery) => {
        if (battery && battery.charging != this.#charging) {
          this.#onChargingChange(battery.charging);
        }
      },
      { requestUpdate: false },
    );
  }

  #onChargingChange(charging: boolean) {
    const isFirstTime = this.#charging == undefined;
    this.#charging = charging;
    document.documentElement.toggleAttribute("data-charging", charging);

    const { host } = this;
    if (!flipOnCharge.peek() || !charging || isFirstTime || !host._touchEnabled || !host._didFirstUpdate) {
      return;
    }
    if (chargerSides[screenOrientation.peek().type] == host.headerSide) {
      host._flip();
    }
  }
}
