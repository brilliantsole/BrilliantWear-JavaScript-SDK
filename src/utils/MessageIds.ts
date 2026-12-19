import { createConsole } from "./Console.ts";
import { concatenateArrayBuffers, sliceDataView } from "./ArrayBufferUtils.ts";

const _console = createConsole("MessageIds", { log: false });

/**
 * Two-level message ids: a message is [group u8][type u8][length u16][data] (little-endian), where the group is one
 * per manager (e.g. camera) and the type is the message's index in its group's list. New groups only go at the end,
 * and new messages only at the end of their group, so adding one doesn't change any other message's id - and a side
 * that doesn't know a message skips it
 */
export const MessageHeaderLength = 4;

export class MessageIds<MessageType extends string> {
  readonly #ids = new Map<MessageType, [number, number]>();
  readonly #types: (readonly MessageType[] | undefined)[] = [];

  /** groups by number (gaps allowed, e.g. reserved groups at the end of the range) */
  constructor(groups: { [group: number]: readonly MessageType[] }) {
    for (const [groupString, types] of Object.entries(groups)) {
      const group = Number(groupString);
      _console.assertWithError(
        Number.isInteger(group) && group >= 0 && group <= 255,
        `invalid group ${groupString}`,
      );
      this.#types[group] = types as readonly MessageType[];
      (types as readonly MessageType[]).forEach((type, index) => {
        _console.assertWithError(
          !this.#ids.has(type),
          `message type "${type}" is in more than one group`,
        );
        this.#ids.set(type, [group, index]);
      });
    }
  }

  has(type: string): type is MessageType {
    return this.#ids.has(type as MessageType);
  }
  getId(type: MessageType) {
    const id = this.#ids.get(type);
    _console.assertWithError(id, `no id for message type "${type}"`);
    return id!;
  }
  getType(group: number, type: number): MessageType | undefined {
    return this.#types[group]?.[type];
  }
}

export interface IdMessage<MessageType extends string> {
  type: MessageType;
  data?: any;
}

export function createIdMessage<MessageType extends string>(
  ids: MessageIds<MessageType>,
  ...messages: (IdMessage<MessageType> | MessageType)[]
) {
  return concatenateArrayBuffers(
    ...messages.map((message) => {
      if (typeof message == "string") {
        message = { type: message };
      }
      let data = message.data;
      if (data == undefined) {
        data = [];
      } else if (!Array.isArray(data)) {
        data = [data];
      }
      const dataArrayBuffer = concatenateArrayBuffers(...data);
      const [group, type] = ids.getId(message.type);
      const header = new DataView(new ArrayBuffer(MessageHeaderLength));
      header.setUint8(0, group);
      header.setUint8(1, type);
      header.setUint16(2, dataArrayBuffer.byteLength, true);
      return concatenateArrayBuffers(header, dataArrayBuffer);
    }),
  );
}

/** calls back for each message it knows (unknown ones, e.g. from newer firmware, are skipped) */
export function parseIdMessages<MessageType extends string>(
  dataView: DataView<ArrayBuffer>,
  ids: MessageIds<MessageType>,
  callback: (
    messageType: MessageType,
    dataView: DataView<ArrayBuffer>,
    context?: any,
    isLast?: boolean,
  ) => void,
  context?: any,
) {
  let byteOffset = 0;
  while (byteOffset + MessageHeaderLength <= dataView.byteLength) {
    const group = dataView.getUint8(byteOffset);
    const typeIndex = dataView.getUint8(byteOffset + 1);
    const length = dataView.getUint16(byteOffset + 2, true);
    byteOffset += MessageHeaderLength;
    if (byteOffset + length > dataView.byteLength) {
      _console.error(
        `message ${group}/${typeIndex} is longer than the data (${length} > ${dataView.byteLength - byteOffset} bytes)`,
      );
      return;
    }
    const messageDataView = sliceDataView(dataView, byteOffset, length);
    byteOffset += length;
    const type = ids.getType(group, typeIndex);
    if (type == undefined) {
      _console.log(`skipping unknown message ${group}/${typeIndex}`);
      continue;
    }
    callback(
      type,
      messageDataView,
      context,
      byteOffset + MessageHeaderLength > dataView.byteLength,
    );
  }
}
