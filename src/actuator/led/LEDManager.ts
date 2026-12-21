import { parseTypeLengthValues } from "../../utils/ParseUtils.ts";
import { createLogger } from "../../utils/Logger.ts";
import { concatenateArrayBuffers } from "../../utils/ArrayBufferUtils.ts";
import Device from "../../Device.ts";
import { SendMessagesCallback } from "../../DeviceMessages.ts";
import autoBind from "auto-bind";
import EventDispatcher from "../../utils/EventDispatcher.ts";
import {
  DisplayColorRGB,
  DisplayColorRGBOrString,
} from "../display/DisplayUtils.ts";
import {
  areColorsEqual,
  blackColor,
  clampColor,
  projectColor,
  roundColor,
  scaleColor,
  stringToRGB,
  whiteColor,
} from "../../utils/ColorUtils.ts";
import { clamp } from "../../utils/MathUtils.ts";

const logger = createLogger("LedManager", { log: false });

export const LedTypes = [
  "digitalSingle",
  "analogSingle",
  "digitalRGB",
  "analogRGB",
] as const;

export type LedType = (typeof LedTypes)[number];

// (on the wire, information is [type u8][length u8][value]..., and unknown types are skipped)
export const LedInformationTypes = [
  /** one entry per LED, in order: [LedType u8] then, for single-color LEDs, [max r][max g][max b] */
  "led",
] as const;
export type LedInformationType = (typeof LedInformationTypes)[number];

export const LedValueTypes = ["color", "brightness"] as const;
export type LedValueType = (typeof LedValueTypes)[number];

export type LedValue = DisplayColorRGB | number;

export const LedMessageTypes = [
  "getLedInformation",
  "setLeds",
  "clearLeds",
] as const;
export type LedMessageType = (typeof LedMessageTypes)[number];

export const LedEventTypes = ["leds", "led"] as const;
export type LedEventType = (typeof LedEventTypes)[number];

export type Led = {
  index: number;
  type: LedType;
  color: DisplayColorRGB;
  maxColor: DisplayColorRGB;

  isSingle: boolean;
  isRGB: boolean;
  isAnalog: boolean;
  isDigital: boolean;
};

export interface LedEventMessages {
  leds: { leds: Led[] };
  // setLeds: {};
  // clearLeds: {};
  led: {
    ledIndex: number;
    led: Led;
  };
}

export type SendLedMessagesCallback = SendMessagesCallback<LedMessageType>;

export type LedEventDispatcher = EventDispatcher<
  Device,
  LedEventType,
  LedEventMessages
>;

export interface LedColorConfiguration {
  index: number;
  color: DisplayColorRGBOrString;
}
export interface LedBrightnessConfiguration {
  index: number;
  brightness: number;
}
export type LedConfiguration =
  | LedColorConfiguration
  | LedBrightnessConfiguration;

class LedManager {
  constructor() {
    autoBind(this);
  }
  sendMessages!: SendLedMessagesCallback;

  eventDispatcher!: LedEventDispatcher;
  get #dispatchEvent() {
    return this.eventDispatcher.dispatchEvent;
  }
  get waitForEvent() {
    return this.eventDispatcher.waitForEvent;
  }

  // Led
  #leds: Led[] = [];
  #pendingColors: DisplayColorRGB[] = [];
  get leds() {
    return this.#leds;
  }
  #updateLeds(newLeds: Led[]) {
    logger.log("updateLeds", newLeds);
    this.#leds = newLeds;
    this.#pendingColors.length = 0;
    logger.log("leds", this.leds);
    this.#dispatchEvent("leds", { leds: this.leds });
  }

  #isLedTypeAnalog(ledType: LedType) {
    return Boolean(ledType?.startsWith("analog"));
  }
  #isLedTypeDigital(ledType: LedType) {
    return Boolean(ledType?.startsWith("digital"));
  }
  #isLedTypeSingle(ledType: LedType) {
    return Boolean(ledType?.endsWith("Single"));
  }
  #isLedTypeRGB(ledType: LedType) {
    return Boolean(ledType?.endsWith("RGB"));
  }
  #parseLedInformation(dataView: DataView<ArrayBuffer>) {
    logger.log("parseLedInformation", dataView);

    const newLeds: Led[] = [];

    // a "led" entry for each LED, in order: [type u8] then, for single-color LEDs, [max r][max g][max b]
    parseTypeLengthValues(dataView, LedInformationTypes, (type, value) => {
      switch (type) {
        case "led": {
          if (value.byteLength < 1) {
            return;
          }
          const ledType: LedType = LedTypes[value.getUint8(0)];
          logger.log({ ledType });
          const maxColor: DisplayColorRGB = structuredClone(whiteColor);
          if (ledType == undefined) {
            // (a type this SDK doesn't know: kept in place, so the indices still match the device's)
            logger.warn(`unknown led type ${value.getUint8(0)}`);
          } else if (
            (ledType == "digitalSingle" || ledType == "analogSingle") &&
            value.byteLength >= 4
          ) {
            maxColor.r = value.getUint8(1);
            maxColor.g = value.getUint8(2);
            maxColor.b = value.getUint8(3);
          }
          const led: Led = {
            index: newLeds.length,
            type: ledType,
            color: structuredClone(blackColor),
            maxColor,
            isAnalog: this.#isLedTypeAnalog(ledType),
            isDigital: this.#isLedTypeDigital(ledType),
            isSingle: this.#isLedTypeSingle(ledType),
            isRGB: this.#isLedTypeRGB(ledType),
          };
          logger.log("led", led);
          newLeds.push(led);
          break;
        }
      }
    });

    this.#updateLeds(newLeds);
  }

  #clampColor(color: DisplayColorRGB, led: Led): LedValue {
    const { type, maxColor, index } = led;
    switch (type) {
      case "digitalSingle":
        {
          const value = Math.floor(projectColor(color, maxColor));
          if (true) {
            return value;
          } else {
            return value == 0 ? blackColor : maxColor;
          }
        }
        break;
      case "analogSingle":
        {
          const value = projectColor(color, maxColor);
          if (true) {
            return value;
          } else {
            return scaleColor(color, value / 255);
          }
        }
        break;
      case "digitalRGB":
        return roundColor(clampColor(color, maxColor));
        break;
      case "analogRGB":
        return clampColor(color, maxColor);
        break;
      default:
        logger.error(`uncaught led #${index} type "${type}"`);
        return blackColor;
        break;
    }
  }
  #verifyLedIndex(ledIndex: number) {
    logger.assertRangeWithError(
      "ledConfiguration.index",
      ledIndex,
      0,
      this.leds.length - 1,
    );
  }

  async setLeds(
    ledConfigurations: LedConfiguration[],
    sendImmediately?: boolean,
  ) {
    if (ledConfigurations.length == 0) {
      logger.log("empty ledConfigurations");
      return;
    }
    logger.log("setLeds", ledConfigurations, { sendImmediately });
    let setLedsData!: ArrayBuffer;
    ledConfigurations.forEach((ledConfiguration) => {
      const { index } = ledConfiguration;
      this.#verifyLedIndex(index);
      const led = this.#leds[index];
      logger.assertWithError(
        led.type != undefined,
        `led #${index} is a type this SDK doesn't know (update the SDK to set it)`,
      );

      let arrayBuffer: ArrayBuffer;

      let value: LedValue;

      if ("color" in ledConfiguration) {
        let { color } = ledConfiguration;
        if (typeof color == "string") {
          color = stringToRGB(color);
        }
        value = this.#clampColor(color, led);
      } else if ("brightness" in ledConfiguration) {
        let { brightness } = ledConfiguration;
        value = clamp(brightness, 0, 255);
      } else {
        logger.error(
          `ledConfiguration contains neither a "color" nor "brightness"`,
          ledConfiguration,
        );
        return;
      }

      if (typeof value == "number") {
        arrayBuffer = concatenateArrayBuffers(
          led.index,
          LedValueTypes.indexOf("brightness"),
          value,
        );
      } else {
        arrayBuffer = concatenateArrayBuffers(
          led.index,
          LedValueTypes.indexOf("color"),
          value.r,
          value.g,
          value.b,
        );
      }

      let newColor = value;
      if (typeof newColor == "number") {
        newColor = scaleColor(led.maxColor, newColor / 255);
      }

      logger.log(`led.index ${led.index} newColor:`, newColor);
      const isColorRedundant = areColorsEqual(led.color, newColor);
      if (!isColorRedundant) {
        this.#pendingColors[led.index] = newColor;
        setLedsData = concatenateArrayBuffers(setLedsData, arrayBuffer);
      } else {
        logger.log("redundant color - skipping");
      }
    });

    await this.sendMessages(
      [{ type: "setLeds", data: setLedsData }],
      sendImmediately,
    );
  }
  async setLed(ledConfiguration: LedConfiguration, sendImmediately?: boolean) {
    logger.log("setLed", ledConfiguration, { sendImmediately });
    return this.setLeds([ledConfiguration], sendImmediately);
  }
  async clearLeds(sendImmediately?: boolean) {
    logger.log("clearLeds");
    this.#pendingColors = this.#leds.map(() => blackColor);
    await this.sendMessages([{ type: "clearLeds" }], sendImmediately);
  }

  // MESSAGE
  parseMessage(
    messageType: LedMessageType,
    dataView: DataView<ArrayBuffer>,
    isSending?: boolean,
  ) {
    logger.log({ messageType, isSending }, dataView);

    switch (messageType) {
      case "getLedInformation":
        this.#parseLedInformation(dataView);
        break;
      case "setLeds":
        break;
      case "clearLeds":
        break;
      default:
        throw Error(`uncaught messageType ${messageType}`);
    }
  }

  onSendTxMessages() {
    logger.log("onSendTxMessages");
    this.#flushPendingColors();
  }
  #flushPendingColors() {
    logger.log("flushPendingColors");
    this.#pendingColors.forEach((color, ledIndex) => {
      this.#verifyLedIndex(ledIndex);
      const led = this.#leds[ledIndex];
      led.color = color;
      this.#dispatchEvent("led", {
        ledIndex,
        led,
      });
    });
    this.#pendingColors.length = 0;
  }

  clear() {
    // logger.log("clear");
    this.#leds.length = 0;
    this.#pendingColors.length = 0;
  }
}

export default LedManager;
