import { createConsole } from "./Console.ts";
import { textDecoder, textEncoder } from "./Text.ts";

const _console = createConsole("ArrayBufferUtils", { log: false });

export function concatenateArrayBuffers(...arrayBuffers: any[]): ArrayBuffer {
  arrayBuffers = arrayBuffers.filter(
    (arrayBuffer) => arrayBuffer != undefined || arrayBuffer != null,
  );
  arrayBuffers = arrayBuffers.map((arrayBuffer) => {
    if (typeof arrayBuffer == "number") {
      const number = arrayBuffer;
      return Uint8Array.from([Math.floor(number)]);
    } else if (typeof arrayBuffer == "boolean") {
      const boolean = arrayBuffer;
      return Uint8Array.from([boolean ? 1 : 0]);
    } else if (typeof arrayBuffer == "string") {
      const string = arrayBuffer;
      return stringToArrayBuffer(string);
    } else if (arrayBuffer instanceof Array) {
      const array = arrayBuffer;
      return concatenateArrayBuffers(...array);
    } else if (arrayBuffer instanceof ArrayBuffer) {
      return arrayBuffer;
    } else if (
      "buffer" in arrayBuffer &&
      arrayBuffer.buffer instanceof ArrayBuffer
    ) {
      const bufferContainer = arrayBuffer;
      return bufferContainer.buffer;
    } else if (arrayBuffer instanceof DataView) {
      const dataView = arrayBuffer;
      return dataView.buffer;
    } else if (typeof arrayBuffer == "object") {
      const object = arrayBuffer;
      return objectToArrayBuffer(object);
    } else {
      return arrayBuffer;
    }
  });
  arrayBuffers = arrayBuffers.filter(
    (arrayBuffer) => arrayBuffer && "byteLength" in arrayBuffer,
  );
  const length = arrayBuffers.reduce(
    (length, arrayBuffer) => length + arrayBuffer.byteLength,
    0,
  );
  const uint8Array = new Uint8Array(length);
  let byteOffset = 0;
  arrayBuffers.forEach((arrayBuffer) => {
    uint8Array.set(new Uint8Array(arrayBuffer), byteOffset);
    byteOffset += arrayBuffer.byteLength;
  });
  return uint8Array.buffer;
}

export function dataToArrayBuffer(data: Buffer) {
  return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
}

export function stringToArrayBuffer(string: string) {
  const encoding = textEncoder.encode(string);
  return concatenateArrayBuffers(encoding.byteLength, encoding);
}
export function arrayBufferToStrings(arrayBuffer: ArrayBuffer) {
  const dataView = new DataView(arrayBuffer);
  let offset = 0;
  const strings: string[] = [];
  while (offset < dataView.byteLength) {
    const stringLength = dataView.getUint8(offset++);
    const string = textDecoder.decode(
      dataView.buffer.slice(offset, offset + stringLength),
    );
    offset += stringLength;
    strings.push(string);
  }
  return strings;
}

export function objectToArrayBuffer(object: object) {
  return stringToArrayBuffer(JSON.stringify(object));
}

export function sliceDataView(
  dataView: DataView<ArrayBuffer>,
  begin: number,
  length?: number,
) {
  let end;
  if (length != undefined) {
    end = dataView.byteOffset + begin + length;
  }
  _console.log({ dataView, begin, end, length });
  return new DataView(dataView.buffer.slice(dataView.byteOffset + begin, end));
}

export type FileLike =
  | number[]
  | ArrayBuffer
  | DataView
  | Uint8Array
  | URL
  | string
  | File
  | Buffer
  | Blob;

export async function getFileBuffer(file: FileLike) {
  let fileBuffer;
  if (file instanceof Array) {
    fileBuffer = Uint8Array.from(file).buffer;
  } else if (ArrayBuffer.isView(file)) {
    // DataView, Uint8Array, Node.js Buffer... (which may only be part of their buffer, e.g. pooled Buffers)
    fileBuffer = file.buffer.slice(
      file.byteOffset,
      file.byteOffset + file.byteLength,
    ) as ArrayBuffer;
  } else if (typeof file == "string" || file instanceof URL) {
    const response = await fetch(file);
    fileBuffer = await response.arrayBuffer();
  } else if (file instanceof File || file instanceof Blob) {
    fileBuffer = await file.arrayBuffer();
  } else if (file instanceof ArrayBuffer) {
    fileBuffer = file;
  } else if ((file as any).buffer instanceof ArrayBuffer) {
    fileBuffer = (file as any).buffer as ArrayBuffer;
  } else {
    throw { error: "invalid file type", file };
  }
  return fileBuffer;
}

export function valueToUInt8DataView(value: number) {
  const dataView = new DataView(new ArrayBuffer(1));
  dataView.setUint8(0, value);
  return dataView;
}

export function valueToUInt8ArrayBuffer(value: number) {
  return valueToUInt8DataView(value).buffer;
}

export function areArrayBuffersEqual(a: ArrayBuffer, b: ArrayBuffer): boolean {
  if (a === b) return true;
  if (a.byteLength !== b.byteLength) return false;

  const viewA = new Uint8Array(a);
  const viewB = new Uint8Array(b);

  for (let i = 0; i < viewA.length; i++) {
    if (viewA[i] !== viewB[i]) return false;
  }

  return true;
}
