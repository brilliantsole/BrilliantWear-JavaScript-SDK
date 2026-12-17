import BaseServer, { BaseServerClient } from "../BaseServer.ts";
import { BroadcastManagerClient } from "../../broadcast/BroadcastManager.ts";
export interface BroadcastServerClient extends BaseServerClient, BroadcastManagerClient {
    type: "broadcast";
}
/**
 * The server of the other pages of this origin, while this page is the broadcast server (see BroadcastManager).
 * Messages are wrapped like the window server's (WindowManagerUtils), so broadcasts between the two pass as they are
 */
declare class BroadcastServer extends BaseServer<BroadcastServerClient> {
    #private;
    static type: "broadcast";
    readonly type: "broadcast";
    static readonly shared: BroadcastServer;
    constructor();
    _sendToClient(client: BroadcastServerClient, arrayBuffer: ArrayBuffer, isWrapped?: boolean): boolean;
}
export { BroadcastServer };
declare const _default: BroadcastServer;
export default _default;
