// Options for microphone configuration dropdowns, from what the device says its microphone can do
// (device.microphoneInformation)

/**
 * the values a microphone configuration type can be set to on this device (gain: its range, in 0.5dB steps; vadHangover:
 * its range: the least, then 50ms steps)
 * @param {import("brilliantwear").Device} device
 * @param {import("brilliantwear").MicrophoneConfigurationType} type
 * @returns {(number|string)[]}
 */
export function getMicrophoneConfigurationValues(device, type) {
  const information = device.microphoneInformation ?? {};
  switch (type) {
    case "sampleRate":
      return information.sampleRates ?? [];
    case "compression":
      return information.compressions ?? [];
    case "gain": {
      const range = information.gainRange;
      const values = [];
      if (range) {
        for (let gain = range.min; gain <= range.max; gain += 0.5) {
          values.push(gain);
        }
      }
      return values;
    }
    case "vadSensitivity":
      return information.vadSensitivities ?? [];
    case "vadHangover": {
      const range = information.vadHangoverRange;
      const values = [];
      if (range) {
        const step = 50;
        values.push(range.min);
        for (let ms = Math.floor(range.min / step) * step + step; ms <= range.max; ms += step) {
          values.push(ms);
        }
      }
      return values;
    }
    default:
      return [];
  }
}

/**
 * fills a dropdown's optgroup with getMicrophoneConfigurationValues (only when they change, so an open dropdown isn't
 * reset), and hides its ".microphoneConfigurationType" container if the device doesn't have that setting (e.g. gain,
 * on microphones that can't change it)
 * @param {HTMLOptGroupElement} optgroup
 */
export function setMicrophoneConfigurationOptions(optgroup, device, type) {
  const values = getMicrophoneConfigurationValues(device, type);
  const container = optgroup.closest(".microphoneConfigurationType");
  if (container) {
    const hasType =
      values.length > 0 && type in (device.microphoneConfiguration ?? {});
    container.style.display = hasType ? "" : "none";
  }
  const key = values.join();
  if (optgroup.dataset.values == key) {
    return;
  }
  optgroup.dataset.values = key;
  optgroup.replaceChildren(...values.map((value) => new Option(String(value))));
}

/** a dropdown's value as setMicrophoneConfiguration takes it (sampleRate, gain and vadHangover are numbers) */
export function parseMicrophoneConfigurationValue(type, value) {
  return type == "compression" || type == "vadSensitivity" ? value : Number(value);
}
