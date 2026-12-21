import { isInBrowser } from "../../utils/environment.ts";
import { createLogger } from "../../utils/Logger.ts";

const logger = createLogger("bluetoothUUIDs", { log: false });

import type { BluetoothUUID as _BluetoothUUID } from "webbluetooth";
var BluetoothUUID: typeof _BluetoothUUID;

// (the browser's, or the optional webbluetooth package's in Node; without either, the fallback below)
import { platformBluetoothUUID } from "#platform/bluetooth";
BluetoothUUID = platformBluetoothUUID!;

if (typeof BluetoothUUID == "undefined") {
  function toUUID(uuid: number | string): string {
    if (typeof uuid === "number") {
      uuid = uuid.toString(16).padStart(4, "0");
    }

    switch (uuid) {
      case "generic_access":
        uuid = "1800";
        break;
      case "generic_attribute":
        uuid = "1801";
        break;

      case "battery_service":
        uuid = "180F";
        break;
      case "battery_level":
        uuid = "2A19";
        break;

      case "device_information":
        uuid = "180A";
        break;
      case "manufacturer_name_string":
        uuid = "2A29";
        break;
      case "model_number_string":
        uuid = "2A24";
        break;
      case "hardware_revision_string":
        uuid = "2A27";
        break;
      case "firmware_revision_string":
        uuid = "2A26";
        break;
      case "software_revision_string":
        uuid = "2A28";
        break;
      case "pnp_id":
        uuid = "2A50";
        break;
      case "serial_number_string":
        uuid = "2A25";
        break;
    }

    if (/^[0-9a-fA-F]{4,8}$/.test(uuid)) {
      uuid = `0000${uuid.padStart(4, "0")}-0000-1000-8000-00805f9b34fb`;
    }

    return uuid.toLowerCase();
  }

  BluetoothUUID = {
    getService: (uuid: number | string): string => toUUID(uuid),
    getCharacteristic: (uuid: number | string): string => toUUID(uuid),
    getDescriptor: (uuid: number | string): string => toUUID(uuid),
    canonicalUUID: (alias: string | number) => toUUID(alias),
  };
}

function generateBluetoothUUID(value: string): BluetoothServiceUUID {
  logger.assertTypeWithError(value, "string");
  logger.assertWithError(
    value.length == 4,
    "value must be 4 characters long",
  );

  return `4272${value}-696c-6c69-616e-742057656172`; // Brilliant Wear
  // return `ea6d${value}-a725-4f9b-893d-c3913e33b39f`; // legacy uuid
}

function stringToCharacteristicUUID(
  identifier: string,
): BluetoothCharacteristicUUID {
  return BluetoothUUID?.getCharacteristic?.(identifier);
}

function stringToServiceUUID(identifier: string): BluetoothServiceUUID {
  return BluetoothUUID?.getService?.(identifier);
}

export type BluetoothServiceName =
  | "genericAccess"
  | "genericAttribute"
  | "deviceInformation"
  | "battery"
  | "main"
  | "smp"
  | "dfu"
  | "legacyDfu";
import { DeviceInformationType } from "../../DeviceInformationManager.ts";
export type BluetoothCharacteristicName =
  | DeviceInformationType
  | "batteryLevel"
  | "rx"
  | "tx"
  | "ota"
  | "smp"
  | "dfuButtonless"
  | "dfuControl"
  | "dfuPacket"
  | "legacyDfuControl"
  | "legacyDfuPacket"
  | "legacyDfuVersion";

interface BluetoothCharacteristicInformation {
  uuid: BluetoothCharacteristicUUID;
}
interface BluetoothServiceInformation {
  uuid: BluetoothServiceUUID;
  characteristics: {
    [characteristicName in BluetoothCharacteristicName]?: BluetoothCharacteristicInformation;
  };
}
interface BluetoothServicesInformation {
  services: {
    [serviceName in BluetoothServiceName]: BluetoothServiceInformation;
  };
}
const bluetoothUUIDs: BluetoothServicesInformation = Object.freeze({
  services: {
    // standard GAP/GATT services: some browsers (e.g. beacio) list them, but the SDK doesn't use them
    genericAccess: {
      uuid: stringToServiceUUID("generic_access"),
      characteristics: {},
    },
    genericAttribute: {
      uuid: stringToServiceUUID("generic_attribute"),
      characteristics: {},
    },
    deviceInformation: {
      uuid: stringToServiceUUID("device_information"),
      characteristics: {
        manufacturerName: {
          uuid: stringToCharacteristicUUID("manufacturer_name_string"),
        },
        modelNumber: {
          uuid: stringToCharacteristicUUID("model_number_string"),
        },
        hardwareRevision: {
          uuid: stringToCharacteristicUUID("hardware_revision_string"),
        },
        firmwareRevision: {
          uuid: stringToCharacteristicUUID("firmware_revision_string"),
        },
        softwareRevision: {
          uuid: stringToCharacteristicUUID("software_revision_string"),
        },
        pnpId: {
          uuid: stringToCharacteristicUUID("pnp_id"),
        },
        serialNumber: {
          uuid: stringToCharacteristicUUID("serial_number_string"),
        },
      },
    },
    battery: {
      uuid: stringToServiceUUID("battery_service"),
      characteristics: {
        batteryLevel: {
          uuid: stringToCharacteristicUUID("battery_level"),
        },
      },
    },
    main: {
      uuid: generateBluetoothUUID("0000"),
      characteristics: {
        rx: { uuid: generateBluetoothUUID("1000") },
        tx: { uuid: generateBluetoothUUID("1001") },
        /**
         * the OTA channel (ESP32 firmware updates, see firmware-update-protocol.md), independent of rx/tx: the app
         * writes to it, the device notifies it. Optional (a device without it connects as usual)
         */
        ota: { uuid: generateBluetoothUUID("1002") },
      },
    },
    smp: {
      uuid: "8d53dc1d-1db7-4cd3-868b-8a527460aa84",
      characteristics: {
        smp: { uuid: "da2e7828-fbce-4e01-ae9e-261174997c48" },
      },
    },
    /**
     * Nordic Secure DFU (nRF5 SDK 15+ secure bootloader).
     * The app exposes "dfuButtonless" to reboot into the bootloader,
     * which then advertises as "DfuTarg" (usually at the app's address + 1) with "dfuControl" and "dfuPacket"
     */
    dfu: {
      uuid: "0000fe59-0000-1000-8000-00805f9b34fb",
      characteristics: {
        dfuButtonless: { uuid: "8ec90003-f315-4f60-9fb8-838830daea50" },
        dfuControl: { uuid: "8ec90001-f315-4f60-9fb8-838830daea50" },
        dfuPacket: { uuid: "8ec90002-f315-4f60-9fb8-838830daea50" },
      },
    },
    /**
     * Nordic Legacy DFU (nRF5 SDK 11 / Adafruit nRF52 bootloader, e.g. Bluefruit's BLEDfu).
     * Blocklisted by Web Bluetooth, so this is only available in Node.js
     */
    legacyDfu: {
      uuid: "00001530-1212-efde-1523-785feabcd123",
      characteristics: {
        legacyDfuControl: { uuid: "00001531-1212-efde-1523-785feabcd123" },
        legacyDfuPacket: { uuid: "00001532-1212-efde-1523-785feabcd123" },
        legacyDfuVersion: { uuid: "00001534-1212-efde-1523-785feabcd123" },
      },
    },
  },
});

export const dfuBluetoothUUIDs = {
  dfu: {
    service: bluetoothUUIDs.services.dfu.uuid as string,
    control: bluetoothUUIDs.services.dfu.characteristics.dfuControl!.uuid as string,
    packet: bluetoothUUIDs.services.dfu.characteristics.dfuPacket!.uuid as string,
  },
  legacyDfu: {
    service: bluetoothUUIDs.services.legacyDfu.uuid as string,
    control: bluetoothUUIDs.services.legacyDfu.characteristics.legacyDfuControl!.uuid as string,
    packet: bluetoothUUIDs.services.legacyDfu.characteristics.legacyDfuPacket!.uuid as string,
  },
};

/** services that are recognized but skipped (their characteristics aren't discovered, read or subscribed to) */
export const ignoredServiceNames: BluetoothServiceName[] = [
  "genericAccess",
  "genericAttribute",
];

/** characteristics that are optional (a device doesn't need them to be considered connected) */
export const optionalCharacteristicNames: BluetoothCharacteristicName[] = [
  "ota",
  "smp",
  "dfuButtonless",
  "dfuControl",
  "dfuPacket",
  "legacyDfuControl",
  "legacyDfuPacket",
  "legacyDfuVersion",
];

export const serviceUUIDs = [bluetoothUUIDs.services.main.uuid];
/**
 * the company ids the firmware advertises its manufacturer data with (Espressif and Nordic): its first byte is the
 * device type. Web Bluetooth's requestDevice asks for them, or the browser hides them from the page
 */
export const manufacturerIds = [0x02e5, 0x0059];
/** used by Web Bluetooth's requestDevice (legacy dfu is blocklisted by Web Bluetooth, so it isn't requested) */
export const optionalServiceUUIDs = [
  bluetoothUUIDs.services.deviceInformation.uuid,
  bluetoothUUIDs.services.battery.uuid,
  bluetoothUUIDs.services.smp.uuid,
  bluetoothUUIDs.services.dfu.uuid,
];
export const allServiceUUIDs = [
  ...serviceUUIDs,
  ...optionalServiceUUIDs,
  bluetoothUUIDs.services.legacyDfu.uuid,
];

export function getServiceNameFromUUID(
  serviceUUID: BluetoothServiceUUID,
): BluetoothServiceName | undefined {
  serviceUUID = serviceUUID.toString().toLowerCase();
  const serviceNames = Object.keys(
    bluetoothUUIDs.services,
  ) as BluetoothServiceName[];
  return serviceNames.find((serviceName) => {
    const serviceInfo = bluetoothUUIDs.services[serviceName];
    let serviceInfoUUID = serviceInfo.uuid.toString();
    if (serviceUUID.length == 4) {
      serviceInfoUUID = serviceInfoUUID.slice(4, 8);
    }
    if (!serviceUUID.includes("-")) {
      serviceInfoUUID = serviceInfoUUID.replaceAll("-", "");
    }
    // logger.log("comparing", { serviceUUID, serviceInfoUUID });
    return serviceUUID == serviceInfoUUID;
  });
}

export const characteristicUUIDs: BluetoothCharacteristicUUID[] = [];
export const allCharacteristicUUIDs: BluetoothCharacteristicUUID[] = [];

export const characteristicNames: BluetoothCharacteristicName[] = [];
export const allCharacteristicNames: BluetoothCharacteristicName[] = [];

Object.values(bluetoothUUIDs.services).forEach((serviceInfo) => {
  if (!serviceInfo.characteristics) {
    return;
  }
  const characteristicNames = Object.keys(
    serviceInfo.characteristics,
  ) as BluetoothCharacteristicName[];
  characteristicNames.forEach((characteristicName) => {
    const characteristicInfo = serviceInfo.characteristics[characteristicName]!;
    if (serviceUUIDs.includes(serviceInfo.uuid)) {
      characteristicUUIDs.push(characteristicInfo.uuid);
      characteristicNames.push(characteristicName);
    }
    allCharacteristicUUIDs.push(characteristicInfo.uuid);
    allCharacteristicNames.push(characteristicName);
  });
}, []);

//logger.log({ characteristicUUIDs, allCharacteristicUUIDs });

export function getCharacteristicNameFromUUID(
  characteristicUUID: BluetoothCharacteristicUUID,
): BluetoothCharacteristicName | undefined {
  //logger.log({ characteristicUUID });
  characteristicUUID = characteristicUUID.toString().toLowerCase();
  var characteristicName: BluetoothCharacteristicName | undefined;
  Object.values(bluetoothUUIDs.services).some((serviceInfo) => {
    const characteristicNames = Object.keys(
      serviceInfo.characteristics,
    ) as BluetoothCharacteristicName[];
    characteristicName = characteristicNames.find((_characteristicName) => {
      const characteristicInfo =
        serviceInfo.characteristics[_characteristicName]!;
      let characteristicInfoUUID = characteristicInfo.uuid.toString();
      if (characteristicUUID.length == 4) {
        characteristicInfoUUID = characteristicInfoUUID.slice(4, 8);
      }
      if (!characteristicUUID.includes("-")) {
        characteristicInfoUUID = characteristicInfoUUID.replaceAll("-", "");
      }
      return characteristicUUID == characteristicInfoUUID;
    });
    return characteristicName;
  });
  return characteristicName;
}

export function getCharacteristicProperties(
  characteristicName: BluetoothCharacteristicName,
): BluetoothCharacteristicProperties {
  const properties = {
    broadcast: false,
    read: true,
    writeWithoutResponse: false,
    write: false,
    notify: false,
    indicate: false,
    authenticatedSignedWrites: false,
    reliableWrite: false,
    writableAuxiliaries: false,
  };

  // read
  switch (characteristicName) {
    case "rx":
    case "tx":
    case "ota":
    case "smp":
    case "dfuButtonless":
    case "dfuControl":
    case "dfuPacket":
    case "legacyDfuControl":
    case "legacyDfuPacket":
      properties.read = false;
      break;
  }

  // notify
  switch (characteristicName) {
    case "batteryLevel":
    case "rx":
    case "ota":
    case "smp":
    case "dfuControl":
    case "legacyDfuControl":
      properties.notify = true;
      break;
  }

  // indicate
  switch (characteristicName) {
    case "dfuButtonless":
      properties.indicate = true;
      break;
  }

  // write without response
  switch (characteristicName) {
    case "ota":
    case "smp":
    case "dfuPacket":
    case "legacyDfuPacket":
      properties.writeWithoutResponse = true;
      break;
  }

  // write
  switch (characteristicName) {
    case "tx":
    case "dfuButtonless":
    case "dfuControl":
    case "legacyDfuControl":
      properties.write = true;
      break;
  }

  return properties;
}

export const serviceDataUUID = "0000";
