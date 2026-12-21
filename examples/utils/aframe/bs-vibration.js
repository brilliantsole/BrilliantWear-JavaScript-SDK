import * as BW from "brilliantwear";

AFRAME.registerComponent("bs-vibration", {
  schema: {
    type: {
      default: "insole",
      oneOf: ["glove", "insole"],
    },
    side: {
      default: "right",
      oneOf: ["left", "right"],
    },
  },

  dependencies: ["hand-tracking-controls"],

  init() {
    this.type = this.data.type;
    this.side = this.data.side;

    this.hand = this.el.components["hand-tracking-controls"];
    if (this.hand) {
      this.side = this.hand.data.hand;
      this.type = "glove";
    }

    switch (this.type) {
      case "glove":
        this.devicePair = BW.DevicePair.gloves;

        this.el.addEventListener("grabstarted", () =>
          this.setGrabEnabled(true),
        );
        this.el.addEventListener("grabended", () => this.setGrabEnabled(false));

        this.setGrabEnabled = AFRAME.utils.throttleLeadingAndTrailing(
          this.setGrabEnabled.bind(this),
          70,
        );

        this.el.sceneEl.addEventListener(
          "startPetting",
          this.onStartPetting.bind(this),
        );
        this.el.sceneEl.addEventListener(
          "stopPetting",
          this.onStopPetting.bind(this),
        );
        break;
      case "insole":
        this.devicePair = BW.DevicePair.insoles;
        break;
    }

    this.el.sceneEl.addEventListener(
      "bs-trigger-vibration",
      this.onVibrate.bind(this),
    );
  },

  setGrabEnabled: function (enabled) {
    if (enabled) {
      this.onGrabStarted();
    } else {
      this.onGrabEnded();
    }
  },

  onGrabStarted: function (event) {
    this.vibrate("sharpClick100");
  },
  onGrabEnded: function (event) {
    this.vibrate("shortDoubleSharpTick100");
  },

  onStartPetting: function (event) {
    const { side } = event.detail;
    if (side != this.side) {
      return;
    }
    // (hums until stopPetting)
    this.vibrate("transitionHum40", true);
  },
  onStopPetting: function (event) {
    const { side } = event.detail;
    if (side != this.side) {
      return;
    }
    this.getDevice()?.stopVibration({ locations: ["rear"] });
  },

  onVibrate: function (event) {
    const { side, type, effect } = event.detail;
    if (side != this.side || type != this.type) {
      return;
    }
    this.vibrate(effect);
  },

  /** this side's device, if it's connected */
  getDevice: function () {
    if (!this.devicePair) {
      console.log("devicePair not defined");
      return;
    }
    /** @type {BW.Device?} */
    const device = this.devicePair[this.side];
    return device?.isConnected && device.hasVibration ? device : undefined;
  },

  /**
   * @param {BW.VibrationEffect} effect
   * @param {boolean} repeat over and over (until stopVibration)
   */
  vibrate: function (effect, repeat = false) {
    this.getDevice()?.playVibrationEffects([{ effect, times: repeat ? BW.MaxVibrationTimes : 1 }], {
      locations: ["rear"],
    });
  },
});
