import BaseClient from "../BaseClient.ts";
import { ServerMessageOrMessageType } from "../ServerUtils.ts";
/**
 * A client of the broadcast server (another page of this origin), while this page is a broadcast client (see
 * BroadcastManager): its devices appear here as client devices. Connecting is automatic
 */
declare class BroadcastClient extends BaseClient {
    #private;
    static type: "broadcast";
    readonly type: "broadcast";
    static readonly shared: BroadcastClient;
    constructor();
    get isConnected(): boolean;
    get isDisconnected(): boolean;
    connect(): void;
    disconnect(): void;
    reconnect(): void;
    toggleConnection(): void;
    sendToServer(...messages: ServerMessageOrMessageType[]): void;
}
export { BroadcastClient };
declare const _default: BroadcastClient;
export default _default;
