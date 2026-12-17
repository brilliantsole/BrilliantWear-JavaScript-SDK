import { createConsole } from "../utils/Console.ts";
import EventDispatcher, {
  EventDispatcherTypes,
} from "../utils/EventDispatcher.ts";
import { Singleton } from "../utils/TypeScriptUtils.ts";
import { isInBrowser } from "../utils/environment.ts";

const _console = createConsole("BroadcastManager", { log: false });

// Pages of the same origin using the SDK find each other over a BroadcastChannel: one is the server (it has the
// devices), the others are its clients (BroadcastServer / BroadcastClient, like the window server and client of an
// iframe and its parent).
//
// Which page is the server is decided with a Web Lock: the page holding it is the server, and the others wait for
// it, so when the server page closes (or crashes, or is discarded) the browser hands the lock to the next page, which
// takes over. Each page also holds a lock of its own while it's open, which the server waits on to know when a client
// page is gone (no pings: background tabs throttle timers).
//
// Every message is an object { [broadcastManagerMessageKey]: version, from, to?, kind, data? } posted to the channel
// (BroadcastChannel delivers it to every other page of the origin; pages ignore what's addressed to someone else).
// "data" carries the same wrapped server messages as the window transport (WindowManagerUtils).

export const broadcastManagerMessageKey = "BrilliantWear";
/** pages only talk to pages using the same protocol version */
export const broadcastManagerProtocolVersion = 1;
const channelName = "BrilliantWear";
const serverLockName = "BrilliantWear.broadcast.server";
const pageLockPrefix = "BrilliantWear.broadcast.page.";

export const BroadcastManagerMessageKinds = [
  // a page asking the server to take it as a client
  "hello",
  // the server accepting a client
  "welcome",
  // a page that just became the server (clients say hello to it)
  "server",
  // wrapped server messages, either way
  "data",
  // a page leaving
  "goodbye",
] as const;
export type BroadcastManagerMessageKind =
  (typeof BroadcastManagerMessageKinds)[number];

interface BroadcastManagerMessage {
  [broadcastManagerMessageKey]: number;
  from: string;
  to?: string;
  kind: BroadcastManagerMessageKind;
  data?: ArrayBuffer;
}

export const BroadcastRoles = ["none", "server", "client"] as const;
export type BroadcastRole = (typeof BroadcastRoles)[number];

export const BroadcastManagerConnectionStatuses = [
  "notConnected",
  "connecting",
  "connected",
] as const;
export type BroadcastManagerConnectionStatus =
  (typeof BroadcastManagerConnectionStatuses)[number];

/** a client page, as the server sees it */
export interface BroadcastManagerClient {
  type: "broadcast";
  /** the client page's id */
  id: string;
}

export const BroadcastManagerEventTypes = [
  "role",
  "connectionStatus",
  "isConnected",
  "clientConnected",
  "clientNotConnected",
  "clientMessage",
  "serverMessage",
] as const;
export type BroadcastManagerEventType =
  (typeof BroadcastManagerEventTypes)[number];

interface BroadcastManagerEventMessages {
  role: { role: BroadcastRole; previousRole: BroadcastRole };
  connectionStatus: { connectionStatus: BroadcastManagerConnectionStatus };
  isConnected: { isConnected: boolean };
  clientConnected: { client: BroadcastManagerClient };
  clientNotConnected: { client: BroadcastManagerClient };
  clientMessage: {
    client: BroadcastManagerClient;
    dataView: DataView<ArrayBuffer>;
  };
  serverMessage: { dataView: DataView<ArrayBuffer> };
}

export type BroadcastManagerEventDispatcherTypes = EventDispatcherTypes<
  BroadcastManager,
  BroadcastManagerEventType,
  BroadcastManagerEventMessages
>;
export type BroadcastManagerEvent =
  BroadcastManagerEventDispatcherTypes["Event"];
export type BroadcastManagerEventMap =
  BroadcastManagerEventDispatcherTypes["EventMap"];
export type BroadcastManagerEventListenerMap =
  BroadcastManagerEventDispatcherTypes["EventListenerMap"];
export type BroadcastManagerEventDispatcher =
  BroadcastManagerEventDispatcherTypes["EventDispatcher"];
export type BoundBroadcastManagerEventListeners =
  BroadcastManagerEventDispatcherTypes["BoundEventListeners"];

@Singleton
class BroadcastManager {
  static readonly shared: BroadcastManager;

  #eventDispatcher: BroadcastManagerEventDispatcher = new EventDispatcher(
    this as BroadcastManager,
    BroadcastManagerEventTypes,
  );
  get addEventListener() {
    return this.#eventDispatcher.addEventListener;
  }
  get #dispatchEvent() {
    return this.#eventDispatcher.dispatchEvent;
  }
  get removeEventListener() {
    return this.#eventDispatcher.removeEventListener;
  }
  get waitForEvent() {
    return this.#eventDispatcher.waitForEvent;
  }

  // FLAGS
  // Both kinds of automatic connecting are off by default, so pages don't share devices without the developer knowing.
  // To opt in, set them right after loading the SDK: autoStart is checked once the page's own code has run (on a timeout)

  /** join other pages automatically when the SDK loads (off by default: call start() to join) */
  autoStart = false;
  /** when the server page goes away, another page takes over as the server (off by default: its clients just disconnect) */
  takeOver = false;
  /** join in iframes too (by default they don't: their parent page serves them, through the window client) */
  joinInIframes = false;
  /** a page that takes over as the server reconnects to the devices the old server had (if the browser allows: see DeviceManager.getDevices()) */
  reconnectDevicesOnTakeOver = true;

  /** BroadcastChannel and Web Locks (secure contexts: https or localhost) */
  get isSupported() {
    return (
      isInBrowser &&
      typeof BroadcastChannel != "undefined" &&
      typeof navigator != "undefined" &&
      Boolean(navigator.locks)
    );
  }
  get #isInIframe() {
    try {
      return window.self != window.top;
    } catch {
      return true; // (a cross-origin parent)
    }
  }

  constructor() {
    if (!this.isSupported) {
      return;
    }
    // (after the page's code has run, so it can change the flags first)
    setTimeout(() => {
      if (!this.autoStart || this.#started) return;
      if (this.#isInIframe && !this.joinInIframes) return;
      this.start();
    });
  }

  // IDENTITY

  /** this page's id */
  readonly id: string =
    typeof crypto != "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

  #role: BroadcastRole = "none";
  get role() {
    return this.#role;
  }
  #setRole(newRole: BroadcastRole) {
    if (this.#role == newRole) return;
    const previousRole = this.#role;
    this.#role = newRole;
    _console.log({ role: newRole, previousRole });
    this.#dispatchEvent("role", { role: newRole, previousRole });
  }
  get isServer() {
    return this.role == "server";
  }
  get isClient() {
    return this.role == "client";
  }

  /** (as a client) the server page's id */
  #serverId?: string;
  get serverId() {
    return this.isServer ? this.id : this.#serverId;
  }

  // STARTING AND STOPPING

  #started = false;
  get isStarted() {
    return this.#started;
  }
  #channel?: BroadcastChannel;
  #releasePageLock?: () => void;
  #releaseServerLock?: () => void;
  #serverLockAbortController?: AbortController;

  /** joins the other pages: as their server if there's none, else as a client */
  async start() {
    _console.assertWithError(
      this.isSupported,
      "BroadcastChannel and Web Locks (secure contexts only) are needed to join other pages",
    );
    if (this.#started) return;
    this.#started = true;

    this.#channel = new BroadcastChannel(channelName);
    this.#channel.addEventListener("message", this.#boundOnMessage);
    this.#addWindowListeners();

    // this page's own lock, held while it's open: the server waits on it to know when this page is gone
    await new Promise<void>((granted) => {
      navigator.locks.request(
        pageLockPrefix + this.id,
        () =>
          new Promise<void>((release) => {
            this.#releasePageLock = release;
            granted();
          }),
      );
    });
    if (!this.#started) return; // (stopped meanwhile)

    // the server if no page is, else a client (waiting to take over, if takeOver)
    const isServer = await this.#requestServerLock(true);
    if (!isServer && this.#started) {
      this.#becomeClient();
      if (this.takeOver) {
        this.#requestServerLock(false);
      }
    }
  }

  /** leaves the other pages (a server page's clients then go to the next server, if they take over) */
  stop() {
    if (!this.#started) return;
    this.#post({ kind: "goodbye" });
    this.#started = false;

    this.#serverLockAbortController?.abort();
    this.#releaseServerLock?.();
    this.#releaseServerLock = undefined;
    this.#releasePageLock?.();
    this.#releasePageLock = undefined;

    this.#channel?.removeEventListener("message", this.#boundOnMessage);
    this.#channel?.close();
    this.#channel = undefined;
    this.#removeWindowListeners();

    for (const client of [...this.#clients.values()]) {
      this.#removeClient(client.id);
    }
    this.#helloTimer && clearInterval(this.#helloTimer);
    this.#serverId = undefined;
    this.#setConnectionStatus("notConnected");
    this.#setRole("none");
  }

  /**
   * Resolves true once this page holds the server lock (then holds it until stop()). With ifAvailable: false if
   * another page holds it; else it waits for it (taking over when the server page goes away)
   */
  #requestServerLock(ifAvailable: boolean) {
    return new Promise<boolean>((resolve) => {
      const options: LockOptions = ifAvailable
        ? { ifAvailable: true }
        : { signal: (this.#serverLockAbortController = new AbortController()).signal };
      navigator.locks
        .request(serverLockName, options, (lock) => {
          if (!lock || !this.#started) {
            resolve(false);
            return;
          }
          resolve(true);
          this.#becomeServer();
          return new Promise<void>((release) => {
            this.#releaseServerLock = release;
          });
        })
        .catch((error) => {
          if (error?.name != "AbortError") _console.error(error);
          resolve(false);
        });
    });
  }

  // WINDOW
  // A page going away says goodbye (its locks are released by the browser anyway). One restored from the back/forward
  // cache joins again

  #boundOnPageHide = (event: PageTransitionEvent) => {
    if (event.persisted) {
      // into the back/forward cache: leave, and join again if it comes back
      this.#rejoinOnPageShow = true;
      this.stop();
    } else {
      this.#post({ kind: "goodbye" });
    }
  };
  #rejoinOnPageShow = false;
  #boundOnPageShow = (event: PageTransitionEvent) => {
    if (event.persisted && this.#rejoinOnPageShow) {
      this.#rejoinOnPageShow = false;
      this.start();
    }
  };
  #addWindowListeners() {
    window.addEventListener("pagehide", this.#boundOnPageHide);
    window.addEventListener("pageshow", this.#boundOnPageShow);
  }
  #removeWindowListeners() {
    window.removeEventListener("pagehide", this.#boundOnPageHide);
    // (pageshow stays, to join again after the back/forward cache)
  }

  // MESSAGES

  #post(message: Omit<BroadcastManagerMessage, typeof broadcastManagerMessageKey | "from">) {
    if (!this.#channel) return false;
    const fullMessage: BroadcastManagerMessage = {
      [broadcastManagerMessageKey]: broadcastManagerProtocolVersion,
      from: this.id,
      ...message,
    };
    this.#channel.postMessage(fullMessage);
    return true;
  }
  #warnedVersions = new Set<number>();
  #boundOnMessage = (event: MessageEvent) => this.#onMessage(event);
  #onMessage(event: MessageEvent) {
    const message = event.data as BroadcastManagerMessage;
    const version = message?.[broadcastManagerMessageKey];
    if (typeof version != "number") return;
    if (version != broadcastManagerProtocolVersion) {
      if (!this.#warnedVersions.has(version)) {
        this.#warnedVersions.add(version);
        _console.warn(
          `ignoring a page using broadcast protocol version ${version} (this page uses ${broadcastManagerProtocolVersion}): use the same SDK version`,
        );
      }
      return;
    }
    if (message.from == this.id) return;
    if (message.to && message.to != this.id) return;

    _console.log("message", message.kind, { from: message.from, role: this.role });
    if (this.isServer) {
      this.#onMessageAsServer(message);
    } else if (this.isClient) {
      this.#onMessageAsClient(message);
    }
  }

  // AS THE SERVER

  #clients: Map<string, BroadcastManagerClient> = new Map();
  get clients() {
    return [...this.#clients.values()];
  }
  #becomeServer() {
    _console.log("becoming the server");
    this.#helloTimer && clearInterval(this.#helloTimer);
    this.#serverId = undefined;
    this.#setConnectionStatus("notConnected");
    this.#setRole("server");
    // pages waiting for a server (or still on the old one) say hello
    this.#post({ kind: "server" });
  }
  #onMessageAsServer(message: BroadcastManagerMessage) {
    switch (message.kind) {
      case "hello":
        this.#addClient(message.from);
        this.#post({ kind: "welcome", to: message.from });
        break;
      case "data": {
        const client = this.#clients.get(message.from);
        if (!client || !message.data) return;
        const dataView = new DataView(message.data) as DataView<ArrayBuffer>;
        this.#dispatchEvent("clientMessage", { client, dataView });
        break;
      }
      case "goodbye":
        this.#removeClient(message.from);
        break;
    }
  }
  #addClient(id: string) {
    if (this.#clients.has(id)) {
      // (said hello again, eg back from the back/forward cache): a fresh connection
      this.#removeClient(id);
    }
    const client: BroadcastManagerClient = { type: "broadcast", id };
    this.#clients.set(id, client);
    // granted when the client page releases its lock: when it's gone
    navigator.locks
      .request(pageLockPrefix + id, () => {
        if (this.#clients.get(id) == client) {
          this.#removeClient(id);
        }
      })
      .catch((error) => _console.error(error));
    this.#dispatchEvent("clientConnected", { client });
  }
  #removeClient(id: string) {
    const client = this.#clients.get(id);
    if (!client) return;
    this.#clients.delete(id);
    this.#dispatchEvent("clientNotConnected", { client });
  }
  /** (as the server) sends a wrapped message to a client */
  sendToClient(client: BroadcastManagerClient, arrayBuffer: ArrayBuffer) {
    if (!this.isServer || arrayBuffer.byteLength == 0) return false;
    if (!this.#clients.has(client.id)) return false;
    return this.#post({ kind: "data", to: client.id, data: arrayBuffer });
  }

  // AS A CLIENT

  #connectionStatus: BroadcastManagerConnectionStatus = "notConnected";
  get connectionStatus() {
    return this.#connectionStatus;
  }
  get isConnected() {
    return this.isClient && this.connectionStatus == "connected";
  }
  #setConnectionStatus(newConnectionStatus: BroadcastManagerConnectionStatus) {
    if (this.#connectionStatus == newConnectionStatus) return;
    const wasConnected = this.#connectionStatus == "connected";
    this.#connectionStatus = newConnectionStatus;
    this.#dispatchEvent("connectionStatus", { connectionStatus: newConnectionStatus });
    if (wasConnected != (newConnectionStatus == "connected")) {
      this.#dispatchEvent("isConnected", { isConnected: newConnectionStatus == "connected" });
    }
  }
  #helloTimer?: ReturnType<typeof setInterval>;
  /** how often a client that isn't connected yet says hello again (eg the server page is busy loading) */
  helloInterval = 2000;
  #becomeClient() {
    _console.log("becoming a client");
    this.#setRole("client");
    this.#sayHello();
  }
  #sayHello() {
    this.#setConnectionStatus("connecting");
    this.#post({ kind: "hello", to: this.#serverId });
    this.#helloTimer && clearInterval(this.#helloTimer);
    this.#helloTimer = setInterval(() => {
      if (this.isClient && this.connectionStatus == "connecting") {
        this.#post({ kind: "hello", to: this.#serverId });
      } else {
        clearInterval(this.#helloTimer);
      }
    }, this.helloInterval);
  }
  #onMessageAsClient(message: BroadcastManagerMessage) {
    switch (message.kind) {
      case "server":
        // a new server: connect to it
        this.#serverId = message.from;
        this.#setConnectionStatus("notConnected");
        this.#sayHello();
        break;
      case "welcome":
        this.#serverId = message.from;
        this.#helloTimer && clearInterval(this.#helloTimer);
        this.#setConnectionStatus("connected");
        break;
      case "data":
        if (message.from != this.#serverId || !message.data) return;
        this.#dispatchEvent("serverMessage", {
          dataView: new DataView(message.data) as DataView<ArrayBuffer>,
        });
        break;
      case "goodbye":
        if (message.from == this.#serverId) {
          // the server left: the next one (maybe this page, if it takes over) announces itself
          this.#serverId = undefined;
          this.#helloTimer && clearInterval(this.#helloTimer);
          this.#setConnectionStatus("notConnected");
        }
        break;
    }
  }
  /** (as a client) sends a wrapped message to the server */
  sendToServer(arrayBuffer: ArrayBuffer) {
    if (!this.isConnected || !this.#serverId || arrayBuffer.byteLength == 0) return false;
    return this.#post({ kind: "data", to: this.#serverId, data: arrayBuffer });
  }
}

export type { BroadcastManager };
export default BroadcastManager.shared;
