import { createLogger } from "../utils/Logger.ts";
import EventDispatcher, { Listenable, EventDispatcherTypes } from "../utils/EventDispatcher.ts";
import {
  addEventListeners,
  removeEventListeners,
} from "../utils/EventUtils.ts";
import { windowManagerMessageKey } from "./WindowManagerUtils.ts";

import { Singleton } from "../utils/TypeScriptUtils.ts";

const logger = createLogger("WindowManagerServer", { log: false });

export interface WindowManagerServerClient {
  type: "window";
  iframe: HTMLIFrameElement;
  messageChannel?: MessageChannel;
  didSendMessagePort?: boolean;
  didLoad?: boolean;
  transfer?: Transferable[];
}
/** @private what WindowManagerServer needs from WindowServer (see _setServer) */
export interface WindowManagerServerServer {
  /** (again after removeAllEventListeners()) */
  addEventListeners(): void;
  /** a packet (transport frames) from a client */
  receiveFromClient(client: WindowManagerServerClient, dataView: DataView<ArrayBuffer>): void;
}

export const WindowManagerServerEventTypes = [
  "clientConnected",
  "clientNotConnected",
] as const;
export type WindowManagerServerEventType =
  (typeof WindowManagerServerEventTypes)[number];

interface WindowManagerServerEventMessages {
  clientConnected: { client: WindowManagerServerClient };
  clientNotConnected: { client: WindowManagerServerClient };
}

export type WindowManagerServerEventDispatcherTypes = EventDispatcherTypes<
  WindowManagerServer,
  WindowManagerServerEventType,
  WindowManagerServerEventMessages
>;
export type WindowManagerServerEvent =
  WindowManagerServerEventDispatcherTypes["Event"];
export type WindowManagerServerEventMap =
  WindowManagerServerEventDispatcherTypes["EventMap"];
export type WindowManagerServerEventListenerMap =
  WindowManagerServerEventDispatcherTypes["EventListenerMap"];
export type WindowManagerServerEventDispatcher =
  WindowManagerServerEventDispatcherTypes["EventDispatcher"];
export type BoundWindowManagerServerEventListeners =
  WindowManagerServerEventDispatcherTypes["BoundEventListeners"];

@Singleton
class WindowManagerServer extends Listenable<
  WindowManagerServer,
  WindowManagerServerEventType,
  WindowManagerServerEventMessages
> {
  // EVENTS
  removeAllEventListeners() {
    super.removeAllEventListeners();
    this.#server?.addEventListeners();
  }

  // WINDOW SERVER
  #server?: WindowManagerServerServer;
  /**
   * @internal for WindowServer, which handles what clients send (this only carries it: see TransportUtils).
   * (WindowServer imports this module - not the other way around - so the two load in any order)
   */
  _setServer(server: WindowManagerServerServer) {
    this.#server = server;
    server.addEventListeners();
  }

  // CONSTRUCTOR
  static readonly shared: WindowManagerServer;

  constructor() {
    super(WindowManagerServerEventTypes);
    if (typeof window == "undefined" || typeof document == "undefined") {
      return; // eg in a web worker (the SDK's bitmap and font functions still work there)
    }
    addEventListeners(window, this.#boundWindowEventListeners);

    this.#iframeObserver = new MutationObserver((mutations) => {
      // logger.log("mutations", mutations);
      for (const mutation of mutations) {
        // logger.log("mutation", mutation);
        // Handle added iframes
        for (const node of mutation.addedNodes) {
          this.#collectIframes(node).forEach((iframe) => {
            this.#onIframeAdded(iframe);
          });
        }

        // Handle removed iframes (and elements added with addIframe, eg a <wa-zoomable-frame>)
        for (const node of mutation.removedNodes) {
          this.#collectIframes(node).forEach((iframe) => {
            this.#onIframeRemoved(iframe);
          });
          this.#iframes
            .filter((iframe) => iframe == node || node.contains(iframe))
            .forEach((iframe) => this.#onIframeRemoved(iframe));
        }
      }
    });

    this.#iframeObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });

    this.#collectIframes(document).forEach((iframe) => {
      this.#onIframeAdded(iframe);
    });
  }

  // CLIENTS
  #clients: WindowManagerServerClient[] = [];
  get clients() {
    return this.#clients;
  }

  #getClientByiFrame(iframe: HTMLIFrameElement) {
    return this.clients.find((client) => client.iframe == iframe);
  }
  #getClientBySource(source: MessageEventSource) {
    return this.clients.find((client) => client.iframe.contentWindow == source);
  }
  #getClientByMessagePort(port: MessagePort) {
    return this.clients.find((client) => client.messageChannel?.port1 == port);
  }

  #sendToClient(client: WindowManagerServerClient, arrayBuffer: ArrayBuffer) {
    if (arrayBuffer.byteLength == 0) {
      logger.log("nothing to send to client");
      return false;
    }

    logger.log("sendToClient", client, arrayBuffer);
    const { messageChannel, iframe, didSendMessagePort } = client;
    // logger.log({ messageChannel, didSendMessagePort });
    if (messageChannel && didSendMessagePort) {
      messageChannel.port1.postMessage(arrayBuffer, {
        transfer: client.transfer,
      });
    } else {
      if (messageChannel) {
        client.didSendMessagePort = true;
      }
      iframe.contentWindow!.postMessage(
        {
          [windowManagerMessageKey]: arrayBuffer,
        },
        "*",
        client.transfer,
      );
    }
    if (client.transfer) {
      delete client.transfer;
    }
    return true;
  }

  sendToClient(client: WindowManagerServerClient, arrayBuffer: ArrayBuffer) {
    return this.#sendToClient(client, arrayBuffer);
  }

  // WINDOW
  #boundWindowEventListeners: {
    [K in keyof WindowEventMap]?: (event: WindowEventMap[K]) => void;
  } = {
    message: this.#onWindowMessage.bind(this),
  };
  async #onWindowMessage(event: WindowEventMap["message"]) {
    if (event.source == window) {
      return;
    }
    if (!event.source) {
      return;
    }
    if (event.source == window.parent) {
      return;
    }
    logger.log("onWindowMessage", event);

    const data: ArrayBuffer | undefined = event.data[windowManagerMessageKey];
    if (!data) {
      return;
    }
    let client = this.#getClientBySource(event.source);
    if (client) {
      await this.#waitForClientToLoad(client);
      client = this.#getClientBySource(event.source);
    }
    if (!client) {
      let iframe = this.#iframes.find(
        (iframe) => iframe.contentWindow == event.source,
      );
      if (!iframe) {
        // (eg an iframe a component drew in its shadow root after it was added to the page, like <wa-zoomable-frame>'s)
        iframe = this.#collectIframes(document).find(
          (iframe) => iframe.contentWindow == event.source,
        );
        if (iframe) {
          this.#onIframeAdded(iframe);
        }
      }

      if (!iframe) {
        logger.error("no iframe found for event", event);
        return;
      }
      client = await this.#createClient(iframe);
      if (!client) {
        return;
      }
    }
    logger.log("onWindowMessage", client, data);
    const dataView = new DataView(data) as DataView<ArrayBuffer>;
    logger.log(
      `received ${dataView.byteLength} bytes via window`,
      dataView.buffer,
    );
    this.#parseClientMessage(client, dataView);
  }
  async #waitForClientToLoad(client: WindowManagerServerClient) {
    logger.log("waitForClientToLoad", client);
    await this.#waitForiframeToLoad(client.iframe);
  }
  async #waitForiframeToLoad(iframe: HTMLIFrameElement) {
    logger.log("waitForiframeToLoad", iframe);
    await new Promise<void>((resolve) => {
      if (iframe.contentDocument) {
        if (iframe.contentDocument.readyState === "complete") {
          logger.log("iframe complete");
          resolve();
        } else {
          logger.log("waiting for iframe to load...");
          iframe.addEventListener(
            "load",
            () => {
              logger.log("iframe loaded");
              resolve();
            },
            { once: true },
          );
        }
      } else {
        logger.log("iframe has no contentDocument");
        resolve();
      }
    });
  }

  async #createClient(iframe: HTMLIFrameElement) {
    await this.#waitForiframeToLoad(iframe);
    addEventListeners(iframe, this.#boundIframeEventListeners);
    const client: WindowManagerServerClient = {
      iframe,
      type: "window",
    };
    this.#clients.push(client);
    this.dispatchEvent("clientConnected", { client });
    iframe.dispatchEvent(
      new CustomEvent("bw-client-connected", {
        detail: { client },
        bubbles: true,
      }),
    );
    return client;
  }
  #destroyClient(client: WindowManagerServerClient) {
    logger.log("onClientNotConnected", client);
    const { messageChannel } = client;
    if (messageChannel) {
      messageChannel.port1.close();
      removeEventListeners(
        messageChannel.port1,
        this.#boundMessageChannelPortEventListeners,
      );
    }

    this.#clients.splice(this.#clients.indexOf(client), 1);
    this.dispatchEvent("clientNotConnected", { client });
    client.iframe.dispatchEvent(
      new CustomEvent("bw-client-not-connected", {
        detail: { client },
        bubbles: true,
      }),
    );
    return client;
  }

  // IFRAME
  #iframeObserver?: MutationObserver;
  /** the iframes in a node, including those in open shadow roots (eg the one inside a <wa-zoomable-frame>) */
  #collectIframes(
    node: Node,
    iframes: HTMLIFrameElement[] = [],
  ): HTMLIFrameElement[] {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as Element;
      if (element.tagName === "IFRAME") {
        iframes.push(element as HTMLIFrameElement);
      }
      if (element.shadowRoot) {
        this.#collectIframes(element.shadowRoot, iframes);
      }
    } else if (
      node.nodeType !== Node.DOCUMENT_NODE &&
      node.nodeType !== Node.DOCUMENT_FRAGMENT_NODE
    ) {
      return iframes;
    }
    for (const child of Array.from((node as ParentNode).children ?? [])) {
      this.#collectIframes(child, iframes);
    }
    return iframes;
  }
  #iframes: HTMLIFrameElement[] = [];
  #onIframeAdded(iframe: HTMLIFrameElement) {
    if (this.#iframes.includes(iframe)) {
      logger.log("redundant iframe added", iframe);
      return;
    }
    logger.log("iframe added", iframe);
    this.#iframes.push(iframe);
  }
  /**
   * Shares devices with an iframe the window server can't find itself: it finds the iframes in the page and in open
   * shadow roots (eg the one inside a <wa-zoomable-frame>), so this is only for ones in closed shadow roots. It also
   * takes an element that stands for its iframe (with its contentWindow, and its "load" event)
   */
  addIframe(iframe: HTMLIFrameElement) {
    logger.log("addIframe", iframe);
    this.#onIframeAdded(iframe);
  }
  #onIframeRemoved(iframe: HTMLIFrameElement) {
    if (!this.#iframes.includes(iframe)) {
      return;
    }
    logger.log("iframe removed", iframe);
    this.#iframes.splice(this.#iframes.indexOf(iframe), 1);
    removeEventListeners(iframe, this.#boundIframeEventListeners);

    const client = this.#getClientByiFrame(iframe);
    if (!client) {
      // (it never connected)
      return;
    }

    this.#destroyClient(client);
  }

  #boundIframeEventListeners: {
    [K in keyof HTMLElementEventMap]?: (event: HTMLElementEventMap[K]) => void;
  } = {
    load: this.#onIframeLoad.bind(this),
  };

  #onIframeLoad(event: WindowEventMap["load"]) {
    logger.log("onIframeLoad", event);
    const iframe = event.currentTarget as HTMLIFrameElement;
    const client = this.#getClientByiFrame(iframe);
    if (!client) {
      return;
    }
    logger.log("onIframeLoad client", client);
    this.#destroyClient(client);
  }

  // MESSAGE PORT
  #createMessageChannel(client: WindowManagerServerClient) {
    logger.log("createMessageChannel", client);
    const messageChannel = new MessageChannel();
    addEventListeners(
      messageChannel.port1,
      this.#boundMessageChannelPortEventListeners,
    );
    messageChannel.port1.start();
    client.messageChannel = messageChannel;
    client.didSendMessagePort = false;
  }
  #boundMessageChannelPortEventListeners: {
    [K in keyof MessagePortEventMap]?: (event: MessagePortEventMap[K]) => void;
  } = {
    message: this.#onMessagePortMessage.bind(this),
  };

  #onMessagePortMessage(event: MessagePortEventMap["message"]) {
    // logger.log("onMessagePortMessage", event);
    const port = event.currentTarget as MessagePort;
    const client = this.#getClientByMessagePort(port);
    if (!client) {
      logger.error("no client found for port", port);
      return;
    }
    const arrayBuffer = event.data as ArrayBuffer;
    const dataView = new DataView(arrayBuffer) as DataView<ArrayBuffer>;
    logger.log(
      `received ${dataView.byteLength} bytes via port`,
      dataView.buffer,
      client,
    );
    this.#parseClientMessage(client, dataView);
  }

  // PARSING
  #parseClientMessage(
    client: WindowManagerServerClient,
    dataView: DataView<ArrayBuffer>,
  ) {
    logger.log("#parseClientMessage", client, dataView);
    this.#server?.receiveFromClient(client, dataView);
  }

  /**
   * @internal for WindowServer: a client's ping (it's connecting) gets a message channel, whose port goes to the client
   * with the pong (messages then go through the port)
   */
  _onClientPing(client: WindowManagerServerClient) {
    this.#createMessageChannel(client);
    client.transfer = [client.messageChannel!.port2];
  }
}

export default WindowManagerServer.shared;
