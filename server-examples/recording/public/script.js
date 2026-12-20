import { showDevices } from "/shared/devices.js";

// a picture button and a microphone button for each device that has them
showDevices(document.getElementById("devices"), {
  onDevice(device, element) {
    const buttons = document.createElement("p");
    element.append(buttons);

    if (device.hasCamera) {
      const pictureButton = document.createElement("button");
      pictureButton.innerText = "take a picture";
      pictureButton.addEventListener("click", () => device.takePicture());
      buttons.append(pictureButton, " ");
    }

    if (device.hasMicrophone) {
      const microphoneButton = document.createElement("button");
      const update = () => {
        microphoneButton.innerText = device.microphoneStatus == "streaming" ? "stop recording" : "start recording";
      };
      update();
      device.addEventListener("microphoneStatus", update);
      microphoneButton.addEventListener("click", () => {
        if (device.microphoneStatus == "streaming") device.stopMicrophone();
        else device.startMicrophone();
      });
      buttons.append(microphoneButton);
    }
  },
});
