import { Client } from "../server/Client.ts";
import BaseScanner from "./BaseScanner.ts";
import { default as NullScanner } from "./NullScanner.ts";
// (Node: its Bluetooth scanner, through noble)
export * from "#platform/scanners";

export type ScannerLike = BaseScanner | Client;

export { NullScanner };
