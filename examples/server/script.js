import * as BW from "brilliantwear";
import {
  getCameraConfigurationInputValue,
  getCameraConfigurationRange,
  parseCameraConfigurationValue,
} from "../utils/camera-configuration.js";
import {
  parseMicrophoneConfigurationValue,
  setMicrophoneConfigurationOptions,
} from "../utils/microphone-configuration.js";
window.BW = BW;
console.log({ BW });
//BW.setAllConsoleLevelFlags({ log: true });

// CLIENT

const client = new BW.WebSocketClient();
console.log({ client });
window.client = client;

// SEARCH PARAMS

const url = new URL(location);
function setUrlParam(key, value) {
  if (history.pushState) {
    let searchParams = new URLSearchParams(window.location.search);
    if (value) {
      searchParams.set(key, value);
    } else {
      searchParams.delete(key);
    }
    let newUrl =
      window.location.protocol +
      "//" +
      window.location.host +
      window.location.pathname +
      "?" +
      searchParams.toString();
    window.history.pushState({ path: newUrl }, "", newUrl);
  }
}
client.addEventListener("isConnected", () => {
  if (client.isConnected) {
    setUrlParam("webSocketUrl", client.webSocket.url);
    webSocketUrlInput.value = client.webSocket.url;
  } else {
    setUrlParam("webSocketUrl");
  }
});

// CONNECTION

/** @type {HTMLInputElement} */
const webSocketUrlInput = document.getElementById("webSocketUrl");
webSocketUrlInput.value = url.searchParams.get("webSocketUrl") || "";
client.addEventListener("isConnected", () => {
  webSocketUrlInput.disabled = client.isConnected;
});

/** @type {HTMLButtonElement} */
const toggleConnectionButton = document.getElementById("toggleConnection");
toggleConnectionButton.addEventListener("click", () => {
  if (client.isConnected) {
    client.disconnect();
  } else {
    /** @type {string?} */
    let webSocketUrl;
    if (webSocketUrlInput.value.length > 0) {
      webSocketUrl = webSocketUrlInput.value;
    }
    webSocketUrl = client.connect(webSocketUrl);
  }
});
client.addEventListener("connectionStatus", () => {
  switch (client.connectionStatus) {
    case "connected":
    case "notConnected":
      toggleConnectionButton.disabled = false;
      toggleConnectionButton.innerText = client.isConnected
        ? "disconnect"
        : "connect";
      break;
    case "connecting":
    case "disconnecting":
      toggleConnectionButton.innerText = client.connectionStatus;
      toggleConnectionButton.disabled = true;
      break;
  }
});

// SCANNER

/** @type {HTMLInputElement} */
const isScanningAvailableCheckbox = document.getElementById(
  "isScanningAvailable",
);
client.addEventListener("isScanningAvailable", () => {
  isScanningAvailableCheckbox.checked = client.isScanningAvailable;
});

/** @type {HTMLButtonElement} */
const toggleScanButton = document.getElementById("toggleScan");
toggleScanButton.addEventListener("click", () => {
  client.toggleScan();
});
client.addEventListener("isScanningAvailable", () => {
  toggleScanButton.disabled = !client.isScanningAvailable;
});
client.addEventListener("isScanning", () => {
  toggleScanButton.innerText = client.isScanning ? "stop scanning" : "scan";
});

// DISCOVERED DEVICES

/** @type {HTMLTemplateElement} */
const discoveredDeviceTemplate = document.getElementById(
  "discoveredDeviceTemplate",
);
const discoveredDevicesContainer = document.getElementById("discoveredDevices");
/** @type {Object.<string, HTMLElement>} */
let discoveredDeviceContainers = {};

client.addEventListener("discoveredDevice", (event) => {
  const discoveredDevice = event.message.discoveredDevice;

  let discoveredDeviceContainer =
    discoveredDeviceContainers[discoveredDevice.bluetoothId];
  if (!discoveredDeviceContainer) {
    discoveredDeviceContainer = discoveredDeviceTemplate.content
      .cloneNode(true)
      .querySelector(".discoveredDevice");

    /** @type {HTMLButtonElement} */
    const toggleConnectionButton =
      discoveredDeviceContainer.querySelector(".toggleConnection");
    toggleConnectionButton.addEventListener("click", () => {
      let device = client.devices[discoveredDevice.bluetoothId];
      console.log("toggleConnection", device);
      if (device) {
        device.toggleConnection();
      } else {
        device = client.connectToDevice(discoveredDevice.bluetoothId);
        onDevice(device);
      }
    });

    /** @param {BW.Device} device */
    const onDevice = (device) => {
      console.log("onDevice", device);
      device.addEventListener("connectionStatus", () => {
        console.log("connectionStatus", device.connectionStatus);
        updateToggleConnectionButton(device);
      });
      updateToggleConnectionButton(device);
      delete discoveredDeviceContainer._onDevice;
    };

    /** @param {BW.Device} device */
    const updateToggleConnectionButton = (device) => {
      console.log({ deviceConnectionStatus: device.connectionStatus });
      switch (device.connectionStatus) {
        case "connected":
        case "notConnected":
          toggleConnectionButton.innerText = device.isConnected
            ? "disconnect"
            : "connect";
          toggleConnectionButton.disabled = false;
          break;
        case "connecting":
        case "disconnecting":
          toggleConnectionButton.innerText = device.connectionStatus;
          toggleConnectionButton.disabled = true;
          break;
      }
    };

    discoveredDeviceContainer._onDevice = onDevice;
    let device = client.devices[discoveredDevice.bluetoothId];
    if (device) {
      onDevice(device);
    }

    discoveredDeviceContainers[discoveredDevice.bluetoothId] =
      discoveredDeviceContainer;
    discoveredDevicesContainer.appendChild(discoveredDeviceContainer);
  }

  updateDiscoveredDeviceContainer(discoveredDevice);
});

/** @param {BW.DiscoveredDevice} discoveredDevice */
function updateDiscoveredDeviceContainer(discoveredDevice) {
  const discoveredDeviceContainer =
    discoveredDeviceContainers[discoveredDevice.bluetoothId];
  if (!discoveredDeviceContainer) {
    console.warn(
      `no discoveredDeviceContainer for device id ${discoveredDevice.bluetoothId}`,
    );
    return;
  }
  discoveredDeviceContainer.querySelector(".name").innerText =
    discoveredDevice.name;
  discoveredDeviceContainer.querySelector(".rssi").innerText =
    discoveredDevice.rssi;
  discoveredDeviceContainer.querySelector(".deviceType").innerText =
    discoveredDevice.deviceType;
}

/** @param {BW.DiscoveredDevice} discoveredDevice */
function removeDiscoveredDeviceContainer(discoveredDevice) {
  const discoveredDeviceContainer =
    discoveredDeviceContainers[discoveredDevice.bluetoothId];
  if (!discoveredDeviceContainer) {
    console.warn(
      `no discoveredDeviceContainer for device id ${discoveredDevice.bluetoothId}`,
    );
    return;
  }

  discoveredDeviceContainer.remove();
  delete discoveredDeviceContainers[discoveredDevice.bluetoothId];
}

client.addEventListener("expiredDiscoveredDevice", (event) => {
  const discoveredDevice = event.message.discoveredDevice;
  removeDiscoveredDeviceContainer(discoveredDevice);
});

function clearDiscoveredDevices() {
  discoveredDevicesContainer.innerHTML = "";
  discoveredDeviceContainers = {};
}

client.addEventListener("notConnected", () => {
  clearDiscoveredDevices();
});

client.addEventListener("isScanning", () => {
  if (client.isScanning) {
    clearDiscoveredDevices();
  }
});

BW.DeviceManager.addEventListener("deviceIsConnected", (event) => {
  const device = event.message.device;
  console.log("deviceIsConnected", device);
  const discoveredDeviceContainer =
    discoveredDeviceContainers[device.bluetoothId];
  if (!discoveredDeviceContainer) {
    return;
  }
  discoveredDeviceContainer._onDevice?.(device);
});

// WEB AUDIO

const audioContext = new (window.AudioContext || window.webkitAudioContext)({
  sampleRate: 16_000,
  latencyHint: "interactive",
});
window.audioContext = audioContext;
const checkAudioContextState = () => {
  const { state } = audioContext;
  console.log({ audioContextState: state });
  if (state != "running") {
    document.addEventListener("click", () => audioContext.resume(), {
      once: true,
    });
  }
};
audioContext.addEventListener("statechange", () => {
  checkAudioContextState();
});
checkAudioContextState();

// AVAILABLE DEVICES

/** @type {HTMLTemplateElement} */
const connectedDeviceTemplate = document.getElementById(
  "connectedDeviceTemplate",
);
const connectedDevicesContainer = document.getElementById("connectedDevices");
/** @type {Object.<string, HTMLElement>} */
let connectedDeviceContainers = {};

BW.DeviceManager.addEventListener("connectedDevices", (event) => {
  const { connectedDevices } = event.message;
  console.log({ connectedDevices });

  connectedDevices.forEach((device) => {
    if (device.connectionType != "client" || !device.bluetoothId) {
      return;
    }
    let connectedDeviceContainer =
      connectedDeviceContainers[device.bluetoothId];
    if (!connectedDeviceContainer) {
      connectedDeviceContainer = connectedDeviceTemplate.content
        .cloneNode(true)
        .querySelector(".connectedDevice");
      connectedDeviceContainers[device.bluetoothId] = connectedDeviceContainer;

      // DEVICE INFORMATION
      /** @type {HTMLPreElement} */
      const deviceInformationPre =
        connectedDeviceContainer.querySelector(".deviceInformation");
      const setDeviceInformationPre = () =>
        (deviceInformationPre.textContent = JSON.stringify(
          device.deviceInformation,
          null,
          2,
        ));
      setDeviceInformationPre();
      device.addEventListener("deviceInformation", () =>
        setDeviceInformationPre(),
      );

      // DEVICE BATTERY
      /** @type {HTMLSpanElement} */
      const batteryLevelSpan =
        connectedDeviceContainer.querySelector(".batteryLevel");
      const setBatteryLevelSpan = () =>
        (batteryLevelSpan.innerText = device.batteryLevel);
      setBatteryLevelSpan();
      device.addEventListener("batteryLevel", () => setBatteryLevelSpan());

      // DEVICE NAME
      /** @type {HTMLSpanElement} */
      const nameSpan = connectedDeviceContainer.querySelector(".name");
      const setNameSpan = () => (nameSpan.innerText = device.name);
      setNameSpan();
      device.addEventListener("getName", () => setNameSpan());

      // DEVICE TYPE
      /** @type {HTMLSpanElement} */
      const deviceTypeSpan =
        connectedDeviceContainer.querySelector(".deviceType");
      const setDeviceTypeSpan = () => (deviceTypeSpan.innerText = device.type);
      setDeviceTypeSpan();
      device.addEventListener("getType", () => setDeviceTypeSpan());

      // DEVICE SENSOR CONFIGURATION
      /** @type {HTMLPreElement} */
      const sensorConfigurationPre = connectedDeviceContainer.querySelector(
        ".sensorConfiguration",
      );
      const setSensorConfigurationPre = () =>
        (sensorConfigurationPre.textContent = JSON.stringify(
          device.sensorConfiguration,
          null,
          2,
        ));
      setSensorConfigurationPre();
      device.addEventListener("getSensorConfiguration", () =>
        setSensorConfigurationPre(),
      );

      /** @type {HTMLTemplateElement} */
      const sensorTypeConfigurationTemplate =
        connectedDeviceContainer.querySelector(
          ".sensorTypeConfigurationTemplate",
        );
      device.sensorTypes.forEach((sensorType) => {
        const sensorTypeConfigurationContainer =
          sensorTypeConfigurationTemplate.content
            .cloneNode(true)
            .querySelector(".sensorTypeConfiguration");
        sensorTypeConfigurationContainer.querySelector(
          ".sensorType",
        ).innerText = sensorType;

        /** @type {HTMLInputElement} */
        const sensorRateInput =
          sensorTypeConfigurationContainer.querySelector(".sensorRate");
        sensorRateInput.value = 0;
        sensorRateInput.max = BW.MaxSensorRate;
        sensorRateInput.step = BW.SensorRateStep;
        sensorRateInput.addEventListener("input", () => {
          const sensorRate = Number(sensorRateInput.value);
          console.log({ sensorType, sensorRate });
          device.setSensorConfiguration({ [sensorType]: sensorRate });
        });
        sensorRateInput.disabled = !device.isConnected;

        sensorTypeConfigurationTemplate.parentElement.insertBefore(
          sensorTypeConfigurationContainer,
          sensorTypeConfigurationTemplate,
        );
        sensorTypeConfigurationContainer.dataset.sensorType = sensorType;
      });

      device.addEventListener("isConnected", () => {
        connectedDeviceContainer
          .querySelectorAll("input")
          .forEach((input) => (input.disabled = !device.isConnected));
      });

      device.addEventListener("getSensorConfiguration", () => {
        for (const sensorType in device.sensorConfiguration) {
          connectedDeviceContainer.querySelector(
            `.sensorTypeConfiguration[data-sensor-type="${sensorType}"] .input`,
          ).value = device.sensorConfiguration[sensorType];
        }
      });

      // DEVICE SENSOR DATA
      /** @type {HTMLPreElement} */
      const sensorDataPre =
        connectedDeviceContainer.querySelector(".sensorData");
      const setSensorDataPre = (event) =>
        (sensorDataPre.textContent = JSON.stringify(event.message, null, 2));
      device.addEventListener("sensorData", (event) => setSensorDataPre(event));

      // DEVICE CONNECTION
      /** @type {HTMLButtonElement} */
      const toggleConnectionButton =
        connectedDeviceContainer.querySelector(".toggleConnection");
      toggleConnectionButton.addEventListener("click", () => {
        device.toggleConnection();
      });
      const updateToggleConnectionButton = () => {
        console.log({ deviceConnectionStatus2: device.connectionStatus });
        switch (device.connectionStatus) {
          case "connected":
          case "notConnected":
            toggleConnectionButton.disabled = false;
            toggleConnectionButton.innerText = device.isConnected
              ? "disconnect"
              : "connect";
            break;
          case "connecting":
          case "disconnecting":
            toggleConnectionButton.innerText = device.connectionStatus;
            toggleConnectionButton.disabled = true;
            break;
        }
      };
      updateToggleConnectionButton();
      device.addEventListener("connectionStatus", () => {
        updateToggleConnectionButton();
      });

      // DEVICE CAMERA
      const deviceCameraContainer =
        connectedDeviceContainer.querySelector(".camera");

      /** @type {HTMLImageElement} */
      const deviceCameraImage =
        deviceCameraContainer.querySelector(".cameraImage");
      device.addEventListener("cameraImage", (event) => {
        deviceCameraImage.src = event.message.url;
      });

      /** @type {HTMLButtonElement} */
      const takePictureButton =
        deviceCameraContainer.querySelector(".takePicture");
      takePictureButton.addEventListener("click", () => {
        device.takePicture();
      });
      const updateTakePictureButton = () => {
        const { cameraStatus } = device;
        let innerText = "take picture";
        let enabled = false;
        switch (cameraStatus) {
          case "takingPicture":
            innerText = "taking picture...";
            enabled = true;
            break;
          case "idle":
            enabled = true;
            break;
          case "focusing":
            break;
          case "asleep":
            break;
        }
        takePictureButton.disabled = !enabled;
        takePictureButton.innerText = innerText;
      };
      device.addEventListener("cameraStatus", () => {
        updateTakePictureButton();
      });

      /** @type {HTMLButtonElement} */
      const focusCameraButton =
        deviceCameraContainer.querySelector(".focusCamera");
      focusCameraButton.addEventListener("click", () => {
        device.focusCamera();
      });
      const updateFocusCameraButton = () => {
        const { cameraStatus } = device;
        let innerText = "focus camera";
        let enabled = false;
        switch (cameraStatus) {
          case "takingPicture":
            break;
          case "idle":
            enabled = true;
            break;
          case "focusing":
            innerText = "focusing...";
            break;
          case "asleep":
            break;
        }
        focusCameraButton.disabled = !enabled;
        focusCameraButton.innerText = innerText;
      };
      device.addEventListener("cameraStatus", () => {
        updateFocusCameraButton();
      });
      device.addEventListener("cameraStatus", (event) => {
        const { previousCameraStatus } = event.message;
        if (previousCameraStatus == "focusing") {
          device.takePicture();
        }
      });

      /** @type {HTMLProgressElement} */
      const cameraProgress =
        deviceCameraContainer.querySelector(".cameraProgress");
      device.addEventListener("cameraImageProgress", (event) => {
        const { progress } = event.message;
        cameraProgress.value = progress;
        if (progress == 1) {
          cameraProgress.value = 0;
        }
      });

      /** @type {HTMLButtonElement} */
      const autoPictureCheckbox =
        deviceCameraContainer.querySelector(".autoPicture");
      autoPictureCheckbox.addEventListener("input", () => {
        device.autoPicture = autoPictureCheckbox.checked;
      });
      device.addEventListener("autoPicture", () => {
        autoPictureCheckbox.checked = device.autoPicture;
      });

      /** @type {HTMLPreElement} */
      const cameraConfigurationPre = deviceCameraContainer.querySelector(
        ".cameraConfigurationPre",
      );
      const updateCameraConfigurationPre = () => {
        cameraConfigurationPre.textContent = JSON.stringify(
          device.cameraConfiguration,
          null,
          2,
        );
      };
      device.addEventListener("getCameraConfiguration", () => {
        updateCameraConfigurationPre();
        updateCameraWhiteBalanceInput();
      });

      /** @type {HTMLInputElement} */
      const takePictureAfterUpdateCheckbox =
        deviceCameraContainer.querySelector(".takePictureAfterUpdate");
      let takePictureAfterUpdate = false;
      takePictureAfterUpdateCheckbox.addEventListener("input", () => {
        takePictureAfterUpdate = takePictureAfterUpdateCheckbox.checked;
        console.log({ takePictureAfterUpdate });
      });

      const cameraConfigurationContainer = deviceCameraContainer.querySelector(
        ".cameraConfiguration",
      );
      /** @type {HTMLTemplateElement} */
      const cameraConfigurationTypeTemplate =
        deviceCameraContainer.querySelector(".cameraConfigurationTypeTemplate");
      BW.CameraConfigurationTypes.forEach((cameraConfigurationType) => {
        const cameraConfigurationTypeContainer =
          cameraConfigurationTypeTemplate.content
            .cloneNode(true)
            .querySelector(".cameraConfigurationType");

        cameraConfigurationContainer.appendChild(
          cameraConfigurationTypeContainer,
        );

        cameraConfigurationTypeContainer.querySelector(".type").innerText =
          cameraConfigurationType;

        /** @type {HTMLInputElement} */
        const input = cameraConfigurationTypeContainer.querySelector("input");

        /** @type {HTMLSpanElement} */
        const span = cameraConfigurationTypeContainer.querySelector("span");

        device.addEventListener("isConnected", () => {
          updateIsInputDisabled();
        });
        device.addEventListener("connected", () => {
          updateContainerVisibility();
        });
        device.addEventListener("cameraStatus", () => {
          updateIsInputDisabled();
        });
        const updateIsInputDisabled = () => {
          input.disabled =
            !device.isConnected ||
            !device.hasCamera ||
            device.cameraStatus != "idle";
        };

        const updateContainerVisibility = () => {
          const isVisible =
            cameraConfigurationType in device.cameraConfiguration;
          cameraConfigurationTypeContainer.style.display = isVisible
            ? ""
            : "none";
        };

        const updateInput = () => {
          const value = device.cameraConfiguration[cameraConfigurationType];
          span.innerText = value;
          input.value = getCameraConfigurationInputValue(
            device,
            cameraConfigurationType,
          );
        };

        const updateRange = () => {
          if (!device.hasCamera) {
            return;
          }
          const range = getCameraConfigurationRange(
            device,
            cameraConfigurationType,
          );
          input.min = range.min;
          input.max = range.max;
          input.step = range.step;
        };
        device.addEventListener("connected", () => {
          updateRange();
          updateInput();
        });
        updateRange();
        updateInput();
        updateIsInputDisabled();
        updateContainerVisibility();

        device.addEventListener("getCameraConfiguration", () => {
          updateInput();
        });

        input.addEventListener("change", () => {
          const value = parseCameraConfigurationValue(
            device,
            cameraConfigurationType,
            input.value,
          );
          // console.log(`updating ${cameraConfigurationType} to ${value}`);
          device.setNormalizedCameraConfiguration({
            [cameraConfigurationType]: value,
          });
          if (takePictureAfterUpdate) {
            device.addEventListener(
              "getCameraConfiguration",
              () => {
                (setTimeout(() => device.takePicture()), 100);
              },
              { once: true },
            );
          }
        });
      });

      /** @type {HTMLInputElement} */
      const cameraWhiteBalanceInput = deviceCameraContainer.querySelector(
        ".cameraWhiteBalance",
      );
      const updateWhiteBalance = BW.ThrottleUtils.throttle(
        (config) => {
          if (device.cameraStatus != "idle") {
            return;
          }

          device.setNormalizedCameraConfiguration(config);

          if (takePictureAfterUpdate) {
            device.addEventListener(
              "getCameraConfiguration",
              () => {
                (setTimeout(() => device.takePicture()), 100);
              },
              { once: true },
            );
          }
        },
        200,
        true,
      );
      cameraWhiteBalanceInput.addEventListener("input", () => {
        let [redGain, greenGain, blueGain] = cameraWhiteBalanceInput.value
          .replace("#", "")
          .match(/.{1,2}/g)
          .map((value) => Number(`0x${value}`))
          .map((value) => value / 255);

        updateWhiteBalance({ redGain, greenGain, blueGain });
      });
      const updateCameraWhiteBalanceInput = () => {
        if (!device.hasCamera) {
          return;
        }
        cameraWhiteBalanceInput.disabled =
          !device.isConnected ||
          !device.hasCamera ||
          device.cameraStatus != "idle";

        const { redGain, blueGain, greenGain } = device.normalizedCameraConfiguration;

        cameraWhiteBalanceInput.value = `#${[redGain, greenGain, blueGain]
          .map((value) => value * 255)
          .map((value) => Math.round(value))
          .map((value) => value.toString(16).padStart(2, "0"))
          .join("")}`;
      };

      device.addEventListener("cameraStatus", () => {
        updateCameraWhiteBalanceInput();
      });

      const updateDeviceCameraContainer = () => {
        if (device.isConnected && device.hasCamera) {
          deviceCameraContainer.removeAttribute("hidden");
        } else {
          deviceCameraContainer.setAttribute("hidden", "");
        }
        updateFocusCameraButton();
        updateTakePictureButton();
        updateCameraConfigurationPre();
        updateCameraWhiteBalanceInput();
      };
      device.addEventListener("isConnected", () => {
        updateDeviceCameraContainer();
      });
      updateDeviceCameraContainer();

      // DEVICE MICROPHONE

      const deviceMicrophoneContainer =
        connectedDeviceContainer.querySelector(".microphone");

      /** @type {HTMLSpanElement} */
      const microphoneStatusSpan =
        deviceMicrophoneContainer.querySelector(".microphoneStatus");
      const updateMicrophoneStatus = () => {
        microphoneStatusSpan.innerText = device.microphoneStatus;
      };
      device.addEventListener("microphoneStatus", () => {
        updateMicrophoneStatus();
      });

      /** @type {HTMLPreElement} */
      const microphoneConfigurationPre =
        deviceMicrophoneContainer.querySelector(".microphoneConfigurationPre");
      device.addEventListener("getMicrophoneConfiguration", () => {
        updateMicrophoneConfiguration();
      });
      const updateMicrophoneConfiguration = () => {
        microphoneConfigurationPre.textContent = JSON.stringify(
          device.microphoneConfiguration,
          null,
          2,
        );
      };

      const microphoneConfigurationContainer =
        deviceMicrophoneContainer.querySelector(".microphoneConfiguration");
      /** @type {HTMLTemplateElement} */
      const microphoneConfigurationTypeTemplate =
        deviceMicrophoneContainer.querySelector(
          ".microphoneConfigurationTypeTemplate",
        );
      BW.MicrophoneConfigurationTypes.forEach((microphoneConfigurationType) => {
        const microphoneConfigurationTypeContainer =
          microphoneConfigurationTypeTemplate.content
            .cloneNode(true)
            .querySelector(".microphoneConfigurationType");

        microphoneConfigurationContainer.appendChild(
          microphoneConfigurationTypeContainer,
        );

        microphoneConfigurationTypeContainer.querySelector(".type").innerText =
          microphoneConfigurationType;

        /** @type {HTMLSelectElement} */
        const select =
          microphoneConfigurationTypeContainer.querySelector("select");
        /** @type {HTMLOptGroupElement} */
        const optgroup = select.querySelector("optgroup");
        optgroup.label = microphoneConfigurationType;


        /** @type {HTMLSpanElement} */
        const span = microphoneConfigurationTypeContainer.querySelector("span");

        device.addEventListener("isConnected", () => {
          updateisInputDisabled();
        });
        device.addEventListener("microphoneStatus", () => {
          updateisInputDisabled();
        });
        const updateisInputDisabled = () => {
          select.disabled =
            !device.isConnected ||
            !device.hasMicrophone ||
            ({ vadSensitivity: 1, vadHangover: 1 }[microphoneConfigurationType]
        ? device.microphoneStatus == "inferencing"
        : device.microphoneStatus != "idle");
        };

        const updateSelect = () => {
          const value =
            device.microphoneConfiguration[microphoneConfigurationType];
          setMicrophoneConfigurationOptions(
            optgroup,
            device,
            microphoneConfigurationType,
          );
          span.innerText = value;
          select.value = value;
        };

        device.addEventListener("connected", () => {
          if (!device.hasMicrophone) {
            return;
          }
          updateSelect();
        });

        updateSelect();
        updateisInputDisabled();

        device.addEventListener("getMicrophoneConfiguration", () => {
          updateSelect();
        });

        select.addEventListener("input", () => {
          const value = select.value;
          // console.log(`updating ${microphoneConfigurationType} to ${value}`);
          device.setMicrophoneConfiguration({
            [microphoneConfigurationType]: parseMicrophoneConfigurationValue(
        microphoneConfigurationType,
        value,
      ),
          });
        });
      });

      /** @type {HTMLButtonElement} */
      const toggleMicrophoneButton =
        deviceMicrophoneContainer.querySelector(".toggleMicrophone");
      toggleMicrophoneButton.addEventListener("click", () => {
        device.toggleMicrophone();
      });
      device.addEventListener("connected", () => {
        updateToggleMicrophoneButton();
      });
      device.addEventListener("getSensorConfiguration", () => {
        updateToggleMicrophoneButton();
      });
      const updateToggleMicrophoneButton = () => {
        let disabled =
          !device.isConnected ||
          device.sensorConfiguration.microphone == 0 ||
          !device.hasMicrophone;

        switch (device.microphoneStatus) {
          case "streaming":
            toggleMicrophoneButton.innerText = "stop microphone";
            break;
          case "idle":
            toggleMicrophoneButton.innerText = "start microphone";
            break;
        }
        toggleMicrophoneButton.disabled = disabled;
      };
      device.addEventListener("microphoneStatus", () => {
        updateToggleMicrophoneButton();
      });

      /** @type {HTMLButtonElement} */
      const startMicrophoneButton =
        deviceMicrophoneContainer.querySelector(".startMicrophone");
      startMicrophoneButton.addEventListener("click", () => {
        device.startMicrophone();
      });
      /** @type {HTMLButtonElement} */
      const stopMicrophoneButton =
        deviceMicrophoneContainer.querySelector(".stopMicrophone");
      stopMicrophoneButton.addEventListener("click", () => {
        device.stopMicrophone();
      });

      /** @type {HTMLButtonElement} */
      const toggleMicrophoneRecordingButton =
        deviceMicrophoneContainer.querySelector(".toggleMicrophoneRecording");
      toggleMicrophoneRecordingButton.addEventListener("click", () => {
        device.toggleMicrophoneRecording();
      });
      device.addEventListener("connected", () => {
        updateToggleMicrophoneRecordingButton();
      });
      device.addEventListener("getSensorConfiguration", () => {
        updateToggleMicrophoneRecordingButton();
      });
      const updateToggleMicrophoneRecordingButton = () => {
        let disabled =
          !device.isConnected ||
          !device.hasMicrophone ||
          device.microphoneStatus != "streaming";

        toggleMicrophoneRecordingButton.innerText = device.isRecordingMicrophone
          ? "stop recording"
          : "start recording";

        toggleMicrophoneRecordingButton.disabled = disabled;
      };
      device.addEventListener("isRecordingMicrophone", () => {
        updateToggleMicrophoneRecordingButton();
        if (!device.isRecordingMicrophone) {
          device.stopMicrophone();
        }
      });
      device.addEventListener("microphoneStatus", () => {
        updateToggleMicrophoneRecordingButton();
      });

      const updateMicrophoneButtons = () => {
        let disabled = !device.isConnected || !device.hasMicrophone;

        startMicrophoneButton.disabled =
          disabled || device.microphoneStatus == "streaming";
        stopMicrophoneButton.disabled =
          disabled || device.microphoneStatus == "idle";
      };
      device.addEventListener("microphoneStatus", () => {
        updateMicrophoneButtons();
      });
      device.addEventListener("connected", () => {
        updateMicrophoneButtons();
      });
      device.addEventListener("getSensorConfiguration", () => {
        updateMicrophoneButtons();
      });

      device.audioContext = audioContext;
      device.microphoneGainNode.gain.value = 10;

      /** @type {HTMLAudioElement} */
      const microphoneStreamAudioElement =
        deviceMicrophoneContainer.querySelector(".microphoneStream");
      microphoneStreamAudioElement.srcObject =
        device.microphoneMediaStreamDestination.stream;

      /** @type {HTMLAudioElement} */
      const microphoneRecordingAudioElement =
        deviceMicrophoneContainer.querySelector(".microphoneRecording");
      /** @type {HTMLInputElement} */
      const autoPlayMicrphoneRecordingCheckbox =
        deviceMicrophoneContainer.querySelector(".autoPlayMicrphoneRecording");
      let autoPlayMicrphoneRecording =
        autoPlayMicrphoneRecordingCheckbox.checked;
      autoPlayMicrphoneRecordingCheckbox.addEventListener("input", () => {
        autoPlayMicrphoneRecording = autoPlayMicrphoneRecordingCheckbox.checked;
        console.log({ autoPlayMicrphoneRecording });
      });
      device.addEventListener("microphoneRecording", (event) => {
        microphoneRecordingAudioElement.src = event.message.url;
        if (autoPlayMicrphoneRecording) {
          microphoneRecordingAudioElement.play();
        }
      });

      const peaksOptions = {
        zoomview: {
          container: deviceMicrophoneContainer.querySelector(
            ".zoomview-container",
          ),
        },
        overview: {
          container: deviceMicrophoneContainer.querySelector(
            ".overview-container",
          ),
        },
        mediaElement: deviceMicrophoneContainer.querySelector(
          ".microphoneRecording",
        ),
        webAudio: {
          audioContext: audioContext,
          scale: 128,
          multiChannel: false,
        },
      };

      microphoneRecordingAudioElement.addEventListener("loadeddata", () => {
        peaks.init(peaksOptions, (error, peaksInstance) => {
          if (error) {
            console.error("error initializing peaks", error);
          }
        });
      });

      const updateDeviceMicrophoneContainer = () => {
        if (device.isConnected && device.hasMicrophone) {
          deviceMicrophoneContainer.removeAttribute("hidden");
        } else {
          deviceMicrophoneContainer.setAttribute("hidden", "");
        }
        updateMicrophoneConfiguration();
        updateMicrophoneStatus();
        updateMicrophoneButtons();
        updateToggleMicrophoneRecordingButton();
      };
      device.addEventListener("isConnected", () => {
        updateDeviceMicrophoneContainer();
      });
      updateDeviceMicrophoneContainer();

      // DEVICE FILE TRANSFER
      const deviceFileTransferContainer =
        connectedDeviceContainer.querySelector(".fileTransfer");

      /** @type {File?} */
      let file;

      /** @type {HTMLInputElement} */
      const fileInput = deviceFileTransferContainer.querySelector(".file");
      fileInput.addEventListener("input", () => {
        if (fileInput.files[0].size > device.maxFileLength) {
          console.log("file size too large");
          return;
        }
        file = fileInput.files[0];
        console.log("file", file);
        updateToggleFileTransferButton();
      });

      const maxFileLengthSpan =
        deviceFileTransferContainer.querySelector(".maxFileLength");
      const updateMaxFileLengthSpan = () => {
        maxFileLengthSpan.innerText = (
          device.maxFileLength / 1024
        ).toLocaleString();
      };
      /** @type {BW.FileType} */
      let fileType;

      /** @type {HTMLSelectElement} */
      const fileTransferTypesSelect =
        deviceFileTransferContainer.querySelector(".fileTransferTypes");
      fileTransferTypesSelect.addEventListener("input", () => {
        fileType = fileTransferTypesSelect.value;
        console.log({ fileType });
        switch (fileType) {
          case "tflite":
            fileInput.accept = ".tflite";
            break;
        }
      });
      /** @type {HTMLOptGroupElement} */
      const fileTransferTypesOptgroup =
        fileTransferTypesSelect.querySelector("optgroup");
      const updateFileTransferTypesSelect = () => {
        fileTransferTypesOptgroup.innerHTML = "";
        device.fileTypes.forEach((fileType) => {
          fileTransferTypesOptgroup.appendChild(new Option(fileType));
        });
        fileTransferTypesSelect.dispatchEvent(new Event("input"));
      };

      /** @type {HTMLProgressElement} */
      const fileTransferProgress = deviceFileTransferContainer.querySelector(
        ".fileTransferProgress",
      );
      console.log("fileTransferProgress", fileTransferProgress);

      device.addEventListener("fileTransferProgress", (event) => {
        const progress = event.message.progress;
        console.log("fileTransferProgress", progress, fileTransferProgress);
        fileTransferProgress.value = progress == 1 ? 0 : progress;
      });
      device.addEventListener("fileTransferStatus", () => {
        console.log("fileTransferStatus", device.fileTransferStatus);
        if (device.fileTransferStatus == "idle") {
          fileTransferProgress.value = 0;
        }
      });

      /** @type {HTMLButtonElement} */
      const toggleFileTransferButton =
        deviceFileTransferContainer.querySelector(".toggleFileTransfer");
      toggleFileTransferButton.addEventListener("click", async () => {
        if (device.fileTransferStatus == "idle") {
          if (fileTransferDirection == "send") {
            console.log("sending file", fileType, file);
            if (fileType == "tflite") {
              // (checks the model against what the device supports, and waits for the device to load it)
              device
                .uploadTfliteModel(file)
                .catch((error) => console.error("couldn't upload the model", error));
            } else {
              device.sendFile(fileType, file);
            }
          } else {
            device.receiveFile(fileType);
          }
        } else {
          device.cancelFileTransfer();
        }
      });
      const updateToggleFileTransferButton = () => {
        const enabled =
          device.isConnected && (file || fileTransferDirection == "receive");
        toggleFileTransferButton.disabled = !enabled;

        /** @type {String} */
        let innerText;
        switch (device.fileTransferStatus) {
          case "idle":
            innerText = `${fileTransferDirection} file`;
            break;
          case "sending":
            innerText = "stop sending file";
            break;
          case "receiving":
            innerText = "stop receiving file";
            break;
        }
        toggleFileTransferButton.innerText = innerText;
      };
      device.addEventListener("fileTransferStatus", () => {
        updateToggleFileTransferButton();
      });

      /** @type {BW.FileTransferDirection} */
      let fileTransferDirection;
      /** @type {HTMLSelectElement} */
      const fileTransferDirectionSelect =
        deviceFileTransferContainer.querySelector(".fileTransferDirection");
      fileTransferDirectionSelect.addEventListener("input", () => {
        fileTransferDirection = fileTransferDirectionSelect.value;
        console.log({ fileTransferDirection });
        updateToggleFileTransferButton();
      });
      fileTransferDirectionSelect.dispatchEvent(new Event("input"));

      const updateDeviceFileTransferContainer = () => {
        if (device.isConnected && device.fileTransferStatus.length > 0) {
          deviceFileTransferContainer.removeAttribute("hidden");
        } else {
          deviceFileTransferContainer.setAttribute("hidden", "");
        }
        updateMaxFileLengthSpan();
        updateToggleFileTransferButton();
        updateFileTransferTypesSelect();
      };
      device.addEventListener("isConnected", () => {
        updateDeviceFileTransferContainer();
      });
      updateDeviceFileTransferContainer();

      // DEVICE TFLITE
      const deviceTfliteContainer =
        connectedDeviceContainer.querySelector(".tflite");

      /** @type {HTMLInputElement} */
      const tfliteModelFileInput =
        deviceTfliteContainer.querySelector(".tfliteModelFile");
      /** @type {HTMLButtonElement} */
      const uploadTfliteModelButton =
        deviceTfliteContainer.querySelector(".uploadTfliteModel");
      /** @type {HTMLSpanElement} */
      const tfliteModelIssuesSpan =
        deviceTfliteContainer.querySelector(".tfliteModelIssues");
      /** @type {ArrayBuffer | undefined} */
      let tfliteModelFile;
      const updateUploadTfliteModelButton = () => {
        uploadTfliteModelButton.disabled =
          !tfliteModelFile ||
          !device.isConnected ||
          device.fileTransferStatus != "idle";
      };
      // checks the model against what the device supports before it's uploaded
      tfliteModelFileInput.addEventListener("input", async () => {
        const file = tfliteModelFileInput.files[0];
        tfliteModelFile = file ? await file.arrayBuffer() : undefined;
        tfliteModelIssuesSpan.innerText = "";
        if (tfliteModelFile) {
          const { status, issues } = device.validateTfliteModel(tfliteModelFile);
          tfliteModelIssuesSpan.innerText =
            status == "ready"
              ? issues.map((issue) => `⚠️ ${issue.message}`).join("\n")
              : `❌ ${status}: ${issues
                  .filter((issue) => issue.level == "error")
                  .map((issue) => issue.message)
                  .join("; ")}`;
        }
        updateUploadTfliteModelButton();
      });
      uploadTfliteModelButton.addEventListener("click", async () => {
        uploadTfliteModelButton.disabled = true;
        try {
          await device.uploadTfliteModel(tfliteModelFile);
        } catch (error) {
          console.error(error);
          tfliteModelIssuesSpan.innerText = `❌ ${error.message}`;
        }
        updateUploadTfliteModelButton();
      });
      device.addEventListener("fileTransferStatus", () => {
        updateUploadTfliteModelButton();
      });

      /** @type {HTMLSpanElement} */
      const tfliteStatusSpan =
        deviceTfliteContainer.querySelector(".tfliteStatus");
      /** @type {HTMLPreElement} */
      const tfliteModelPre = deviceTfliteContainer.querySelector(".tfliteModel");
      const updateTfliteStatus = () => {
        tfliteStatusSpan.innerText = device.tfliteStatus;
        tfliteModelPre.textContent = JSON.stringify(
          device.tfliteModel ?? null,
          null,
          2,
        );
      };
      device.addEventListener("tfliteStatus", updateTfliteStatus);
      device.addEventListener("getTfliteModel", updateTfliteStatus);
      updateTfliteStatus();

      /** @type {Record<string, HTMLInputElement>} */
      const tfliteConfigurationInputs = {
        threshold: deviceTfliteContainer.querySelector(".tfliteThreshold"),
        inferenceInterval: deviceTfliteContainer.querySelector(
          ".tfliteInferenceInterval",
        ),
        captureDelay: deviceTfliteContainer.querySelector(".tfliteCaptureDelay"),
      };
      Object.entries(tfliteConfigurationInputs).forEach(([type, input]) => {
        input.addEventListener("change", async () => {
          input.disabled = true;
          try {
            await device.setTfliteConfiguration({ [type]: Number(input.value) });
          } catch (error) {
            console.error(error);
          }
          input.disabled = false;
          input.value = device.tfliteConfiguration[type];
        });
      });

      /** @type {HTMLInputElement} */
      const tfliteInferencingEnabledInput = deviceTfliteContainer.querySelector(
        ".tfliteInferencingEnabled",
      );
      /** @type {HTMLButtonElement} */
      const toggleTfliteInferencingEnabledButton =
        deviceTfliteContainer.querySelector(".toggleTfliteInferencingEnabled");
      toggleTfliteInferencingEnabledButton.addEventListener("click", () => {
        device.toggleTfliteInferencing();
      });

      /** @type {HTMLPreElement} */
      const tfliteInferencePre =
        deviceTfliteContainer.querySelector(".tfliteInference");
      device.addEventListener("tfliteInference", (event) => {
        tfliteInferencePre.textContent = JSON.stringify(
          event.message.tfliteInference,
          null,
          2,
        );
      });

      const updateDeviceTfliteContainer = () => {
        const enabled = device.isConnected && device.isTfliteAvailable;
        if (enabled) {
          deviceTfliteContainer.removeAttribute("hidden");
        } else {
          deviceTfliteContainer.setAttribute("hidden", "");
        }
        const { tfliteConfiguration } = device;
        Object.entries(tfliteConfigurationInputs).forEach(([type, input]) => {
          input.value = tfliteConfiguration[type];
          input.disabled = !enabled;
        });
        tfliteInferencingEnabledInput.checked = tfliteConfiguration.enabled;
        toggleTfliteInferencingEnabledButton.innerText =
          tfliteConfiguration.enabled
            ? "disable inferencing"
            : "enable inferencing";
        toggleTfliteInferencingEnabledButton.disabled =
          !enabled || (!device.tfliteIsReady && !tfliteConfiguration.enabled);
        updateUploadTfliteModelButton();
      };
      ["isConnected", "getTfliteConfiguration", "tfliteStatus", "getTfliteInformation"].forEach(
        (eventType) => {
          device.addEventListener(eventType, updateDeviceTfliteContainer);
        },
      );
      updateDeviceTfliteContainer();

      // DEVICE VIBRATION
      const deviceVibrationContainer =
        connectedDeviceContainer.querySelector(".vibration");

      /** @type {HTMLButtonElement} */
      const triggerVibrationButton =
        deviceVibrationContainer.querySelector(".triggerVibration");
      const updateVibrationButton = () => {
        triggerVibrationButton.disabled = !device.isConnected;
      };
      triggerVibrationButton.addEventListener("click", () => {
        device.triggerVibration([
          {
            type: "waveformEffect",
            segments: [{ effect: "doubleClick100" }],
          },
        ]);
      });

      const updateDeviceVibrationContainer = () => {
        if (device.isConnected && device.vibrationLocations.length > 0) {
          deviceVibrationContainer.removeAttribute("hidden");
        } else {
          deviceVibrationContainer.setAttribute("hidden", "");
        }
        updateVibrationButton();
      };
      device.addEventListener("isConnected", () => {
        updateDeviceVibrationContainer();
      });
      updateDeviceVibrationContainer();
    }

    connectedDevicesContainer.appendChild(connectedDeviceContainer);
  });

  for (const id in connectedDeviceContainers) {
    const connectedDevice = connectedDevices.find(
      (connectedDevice) => connectedDevice.bluetoothId == id,
    );
    if (!connectedDevice) {
      console.log("remove", id);
      connectedDeviceContainers[id].remove();
      //delete connectedDeviceContainers[id];
    }
  }
});
