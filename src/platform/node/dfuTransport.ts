import type { DfuTransport, DfuType } from "../../firmware/dfu/DfuTypes.ts";
import NobleDfuTransport from "../../firmware/dfu/NobleDfuTransport.ts";
import { isInNode } from "../../utils/environment.ts";

/** how a firmware update reaches the device's bootloader (noble) */
export function createDfuTransport(type: DfuType): DfuTransport | undefined {
  if (!isInNode) {
    return;
  }
  return new NobleDfuTransport({ type });
}
