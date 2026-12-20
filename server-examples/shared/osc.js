// OSC (Open Sound Control) over UDP, for the server examples: what Max, Pure Data, VRChat, TouchDesigner, Ableton
// (with Max for Live) and many other apps speak. A small encoder/decoder on Node's dgram, so no package is needed.
//
// Arguments: a number is sent as a float ("f"), a string as "s", a boolean as "T"/"F", and { type: "i", value } as
// an integer. Received messages come as { address, args } with plain values. Bundles are unpacked into messages.

import dgram from "node:dgram";

const pad4 = (length) => (length + 3) & ~3;

/** an OSC string: its bytes, a 0, padded to 4 bytes */
function encodeString(text) {
  const bytes = Buffer.from(text, "utf8");
  const buffer = Buffer.alloc(pad4(bytes.length + 1));
  bytes.copy(buffer);
  return buffer;
}

/** @typedef {number | string | boolean | { type: "i" | "f" | "s", value: number | string }} OscArgument */

/**
 * @param {string} address eg "/brilliantwear/leftInsole/pressure"
 * @param {OscArgument[]} args
 */
export function encodeOscMessage(address, args = []) {
  let typeTags = ",";
  const parts = [];
  for (const arg of args) {
    const type =
      typeof arg == "object"
        ? arg.type
        : typeof arg == "boolean"
          ? arg
            ? "T"
            : "F"
          : typeof arg == "string"
            ? "s"
            : "f";
    const value = typeof arg == "object" ? arg.value : arg;
    typeTags += type;
    switch (type) {
      case "f": {
        const buffer = Buffer.alloc(4);
        buffer.writeFloatBE(Number(value) || 0);
        parts.push(buffer);
        break;
      }
      case "i": {
        const buffer = Buffer.alloc(4);
        buffer.writeInt32BE(Math.round(Number(value) || 0));
        parts.push(buffer);
        break;
      }
      case "s":
        parts.push(encodeString(String(value)));
        break;
      // ("T" and "F" have no data)
    }
  }
  return Buffer.concat([encodeString(address), encodeString(typeTags), ...parts]);
}

/** reads an OSC string at offset: [the string, the offset after it] */
function readString(buffer, offset) {
  const end = buffer.indexOf(0, offset);
  return [buffer.toString("utf8", offset, end), pad4(end + 1)];
}

/**
 * The messages in an OSC packet (a message, or a bundle of them)
 * @param {Buffer} buffer
 * @returns {{ address: string, args: (number | string | boolean)[] }[]}
 */
export function decodeOscPacket(buffer) {
  const [address, afterAddress] = readString(buffer, 0);
  if (address == "#bundle") {
    const messages = [];
    // (#bundle, then an 8-byte time tag, then [size, element]...)
    let offset = afterAddress + 8;
    while (offset + 4 <= buffer.length) {
      const size = buffer.readInt32BE(offset);
      messages.push(...decodeOscPacket(buffer.subarray(offset + 4, offset + 4 + size)));
      offset += 4 + size;
    }
    return messages;
  }
  const [typeTags, afterTypeTags] = readString(buffer, afterAddress);
  const args = [];
  let offset = afterTypeTags;
  for (const type of typeTags.slice(1)) {
    switch (type) {
      case "f":
        args.push(buffer.readFloatBE(offset));
        offset += 4;
        break;
      case "i":
        args.push(buffer.readInt32BE(offset));
        offset += 4;
        break;
      case "d":
        args.push(buffer.readDoubleBE(offset));
        offset += 8;
        break;
      case "h":
        args.push(Number(buffer.readBigInt64BE(offset)));
        offset += 8;
        break;
      case "s":
      case "S": {
        let value;
        [value, offset] = readString(buffer, offset);
        args.push(value);
        break;
      }
      case "T":
        args.push(true);
        break;
      case "F":
        args.push(false);
        break;
      // ("N" nil and "I" impulse have no data; other types aren't sent by the apps these examples talk to)
    }
  }
  return [{ address, args }];
}

/**
 * Sends OSC to an app, and receives what it sends back.
 * @param {object} options
 * @param {number} options.sendPort
 * @param {string} [options.sendHost]
 * @param {number} [options.receivePort] leave out to only send
 * @param {(message: { address: string, args: any[] }) => void} [options.onMessage]
 * @param {(error: Error) => void} [options.onError] eg the receive port is taken (logged if left out)
 */
export function createOscPort({
  sendPort,
  sendHost = "127.0.0.1",
  receivePort,
  onMessage,
  onError = (error) => console.error(`OSC: ${error.message}`),
}) {
  const socket = dgram.createSocket("udp4");
  socket.on("error", onError);
  if (receivePort != undefined) {
    socket.bind(receivePort);
    socket.on("message", (buffer) => {
      try {
        decodeOscPacket(buffer).forEach((message) => onMessage?.(message));
      } catch (error) {
        console.error(`OSC: couldn't read a message (${error.message})`);
      }
    });
  }
  return {
    /**
     * @param {string} address
     * @param {...OscArgument} args
     */
    send(address, ...args) {
      socket.send(encodeOscMessage(address, args), sendPort, sendHost);
    },
    close: () => socket.close(),
  };
}
