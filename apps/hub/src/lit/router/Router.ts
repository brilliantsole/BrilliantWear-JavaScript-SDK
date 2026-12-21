// based on https://github.com/lit/lit/blob/c42ee1e96b8fd61f7256f61d715daef572e76e52/packages/labs/router/src/router.ts

import { defaultPath, tabs } from "../components/tabs/tabs.ts";
import * as litRouter from "@lit-labs/router";
import type { ReactiveControllerHost } from "lit";

/** called before and after going to a path, with the tab it's in */
export type GotoHook = (pathname: string, activeTab: string) => void | Promise<void>;
export interface RouterOptions {
  defaultPath?: string;
  beforeGoto?: GotoHook;
  afterGoto?: GotoHook;
}
/** the element the router is in (it skips view transitions while "skipViewTransitions" is true) */
export type RouterHost = ReactiveControllerHost & HTMLElement & { skipViewTransitions?: boolean };

const origin = location.origin || location.protocol + "//" + location.host;
const baseUrl = new URL(location.href);

const latestNavigationEntryStateSessionStorageKey =
  "latest-navigation-entry-state";

const latestNavigationEntryIndexSessionStorageKey =
  "latest-navigation-entry-index";
const latestNavigationEntryIndex = Number(
  sessionStorage.getItem(latestNavigationEntryIndexSessionStorageKey) ?? 0,
);
const initialNavigationEntryIndex = navigation.currentEntry.index;
const useCircularNavigationEntryStateBuffer = true;
const circularNavigationEntryStateBufferLength = 100; // iOS max
const latestCircularNavigationEntryStateBufferIndexSessionStorageKey =
  "latest-circular-navigation-entry-state-buffer-index";
const latestCircularNavigationEntryStateBufferIndex = Number(
  sessionStorage.getItem(
    latestCircularNavigationEntryStateBufferIndexSessionStorageKey,
  ) ?? 0,
);
let currentCircularNavigationEntryStateBufferIndex =
  latestCircularNavigationEntryStateBufferIndex;

const circularNavigationEntryStateBufferSessionsStorageKeyPrefix =
  "circular-navigation-entry-state-buffer";

const saveLatestNavigationEntryToSessionStorage = true;
const saveNavigationEntryStatesToSessionStorage = true; // need to save to sessionStorage for safari iOS
const navigationEntryStateSessionsStorageKeyPrefix = "navigation-entry-state";
const entryKey = "index"; // safari iOS's key isn't consistent

/** @param {NavigationHistoryEntry | NavigationDestination} entry */
const getCircularNavigationEntryStateBufferIndex = (entry) => {
  const entryIndex = entry.index;
  if (entryIndex == -1) {
    return null;
  }
  const currentEntryIndex = navigation.currentEntry.index;
  if (entryIndex == currentEntryIndex) {
    return currentCircularNavigationEntryStateBufferIndex;
  }
  let circularNavigationEntryStateBufferIndex =
    currentCircularNavigationEntryStateBufferIndex +
    entryIndex -
    currentEntryIndex;
  while (circularNavigationEntryStateBufferIndex < 0) {
    circularNavigationEntryStateBufferIndex +=
      circularNavigationEntryStateBufferLength;
  }
  circularNavigationEntryStateBufferIndex %=
    circularNavigationEntryStateBufferLength;

  return circularNavigationEntryStateBufferIndex;
};

navigation.addEventListener("currententrychange", (event) => {
  const { from, navigationType } = event;
  const { currentEntry } = navigation;

  if (from.index == currentEntry.index) {
    return;
  }

  const indexOffset = currentEntry.index - from.index;
  currentCircularNavigationEntryStateBufferIndex += indexOffset;
  while (currentCircularNavigationEntryStateBufferIndex < 0) {
    currentCircularNavigationEntryStateBufferIndex +=
      circularNavigationEntryStateBufferLength;
  }
  currentCircularNavigationEntryStateBufferIndex %=
    circularNavigationEntryStateBufferLength;
});

const saveCurrentNavigationEntryStateToSessionStorage = () => {
  const { currentEntry } = navigation;
  const currentState = currentEntry.getState();
  const currentStateString = JSON.stringify(currentState);

  if (saveLatestNavigationEntryToSessionStorage) {

    sessionStorage.setItem(
      latestNavigationEntryStateSessionStorageKey,
      currentStateString,
    );
  }

  if (saveNavigationEntryStatesToSessionStorage) {
    if (useCircularNavigationEntryStateBuffer) {
      sessionStorage.setItem(
        latestNavigationEntryIndexSessionStorageKey,
        String(currentEntry.index),
      );
      sessionStorage.setItem(
        latestCircularNavigationEntryStateBufferIndexSessionStorageKey,
        String(currentCircularNavigationEntryStateBufferIndex),
      );

      const key = `${circularNavigationEntryStateBufferSessionsStorageKeyPrefix}-${getCircularNavigationEntryStateBufferIndex(currentEntry)}`;
      sessionStorage.setItem(key, currentStateString);
    } else {
      const key = `${navigationEntryStateSessionsStorageKeyPrefix}-${currentEntry[entryKey]}`;
      sessionStorage.setItem(key, currentStateString);
    }
  }
};

if (saveNavigationEntryStatesToSessionStorage) {
  const _getNavigationHistoryEntryState =
    NavigationHistoryEntry.prototype.getState;
  const _getNavigationDestinationState =
    NavigationDestination.prototype.getState;

  /** @param {NavigationHistoryEntry | NavigationDestination} entry */
  const getStateFromSessionStorage = (entry) => {
    if (entry.index == -1) {
      return;
    }
    const key = useCircularNavigationEntryStateBuffer
      ? `${circularNavigationEntryStateBufferSessionsStorageKeyPrefix}-${getCircularNavigationEntryStateBufferIndex(entry)}`
      : `${navigationEntryStateSessionsStorageKeyPrefix}-${entry[entryKey]}`;
    const stateString = sessionStorage.getItem(key);
    if (stateString) {
      try {
        const state = JSON.parse(stateString);
        return state;
      } catch (error) {
        console.error("failed to parse stateString", error);
      }
    }
  };

  NavigationHistoryEntry.prototype.getState = function () {
    const state = _getNavigationHistoryEntryState.call(this);
    if (state) {
      return state;
    }
    return getStateFromSessionStorage(this);
  };
  NavigationDestination.prototype.getState = function () {
    const state = _getNavigationDestinationState.call(this);
    if (state) {
      return state;
    }
    return getStateFromSessionStorage(this);
  };
}

export class Router extends litRouter.Routes {
  declare _routerHost: RouterHost;
  declare _abortController?: AbortController;
  declare _afterGoto?: GotoHook;
  declare _beforeGoto?: GotoHook;
  declare _defaultRoute: string;
  constructor(
    host: RouterHost,
    routes: litRouter.RouteConfig[],
    options?: RouterOptions,
  ) {
    super(host, routes);
    this._defaultRoute = options?.defaultPath ?? "/";
    this._routerHost = host;

    this._beforeGoto = options?.beforeGoto;
    this._afterGoto = options?.afterGoto;
  }
  hostConnected() {
    super.hostConnected();

    this._abortController = new AbortController();

    /** @type {AddEventListenerOptions} */
    const options = { signal: this._abortController.signal };

    navigation.addEventListener("navigate", this._onNavigate, options);

    // Kick off routed rendering by going to the current URL
    const entries = navigation.entries();
    if (entries.length == 1) {
      const state = entries[0].getState();
      if (state) {
        this.goto(state.route);
      } else {
        const state = { route: this._defaultRoute };
        navigation.updateCurrentEntry({ state });
        this.goto(state.route);
      }
    } else {
      const currentEntryIndex = navigation.currentEntry.index;
      const currentEntryState = navigation.currentEntry.getState();
      // if you pass the navigation.entries() max, it just stores the first n entries instead of the last n entries
      if (false && currentEntryState) {
        this.goto(currentEntryState.route);
      } else {
        try {
          const stateString = sessionStorage.getItem(
            latestNavigationEntryStateSessionStorageKey,
          );
          const state = JSON.parse(stateString);
          navigation.updateCurrentEntry({ state });
          this.goto(state.route);
        } catch (error) {
          for (let i = entries.length; i >= 0; i--) {
            entries;
          }
          entries.reverse().some((entry) => {
            const state = entry.getState();
            if (state) {
              navigation.updateCurrentEntry({ state });
              this.goto(state.route);
              return true;
            }
          });
          console.log("failed to find valid entry - going to root");
          const state = { route: this._defaultRoute };
          navigation.updateCurrentEntry({ state });
          this.goto(state.route);
        }
      }
    }
  }

  hostDisconnected() {
    super.hostDisconnected();

    this._abortController?.abort();
    this._abortController = undefined;
  }

  async goto(pathname: string) {
    const activeTab = pathname.split("/")?.filter(Boolean)?.[0] ?? defaultPath;

    await this._beforeGoto?.(pathname, activeTab);
    await super.goto(pathname);
    await this._afterGoto?.(pathname, activeTab);

    const { currentEntry } = navigation;
    const currentState = currentEntry.getState();
    if (!currentState) {
      const state = { route: this._defaultRoute };
      navigation.updateCurrentEntry({ state });
    }

    saveCurrentNavigationEntryStateToSessionStorage();
  }

  /** @param {NavigationEventMap["navigate"]} event */
  _onNavigate = (event) => {
    const { destination, navigationType, info, canIntercept } = event;
    const { currentEntry } = navigation;

    if (navigationType == "reload") {
      return;
    }
    if (!canIntercept) {
      return;
    }

    const url = new URL(destination.url);

    // Ignore cross-origin navigations
    if (url.origin !== origin) {
      return;
    }

    // Let browser handle downloads, external targets, etc.
    if (event.downloadRequest || event.hashChange) {
      return;
    }

    const destinationState = destination.getState();
    const currentState = currentEntry.getState();


    if (navigationType == "traverse" && !destinationState) {
      console.warn("no destinationState for traversal");
      try {
        event.preventDefault();
      } catch (error) {}
      return;
    }

    const isBase = url.pathname == baseUrl.pathname;
    const route = destinationState?.route ?? url.pathname;


    if (currentState.route == route) {
      console.log(`redundant route ${route} - skipping`);
      try {
        event.preventDefault();
      } catch (error) {}
      const state = {
        ...currentState,
        repeat: (currentState?.repeat ?? 0) + 1,
      };
      navigation.updateCurrentEntry({
        state,
      });
      return;
    }

    if (isBase) {
      event.intercept({
        handler: async () => {

          const activeTab =
            route.split("/")?.filter(Boolean)?.[0] ?? defaultPath;
          const tabIndex = tabs.indexOf(activeTab);

          const previousRoute = currentState.route;
          const previousTab = previousRoute.split("/")?.filter(Boolean)?.[0];
          const previousTabIndex = tabs.indexOf(previousTab);

          if (!document.startViewTransition || this._routerHost.skipViewTransitions) {
            await this.goto(route);
            return;
          }

          const types = [];
          if (tabIndex != previousTabIndex) {
            if (info?.types) {
              types.push(...info.types);
            } else {
              types.push(
                tabIndex > previousTabIndex ? "next-tab" : "previous-tab",
              );
            }
          } else {
            // FILL - moving between paths of the same route
          }

          await document.startViewTransition({
            update: async () => {
              await this.goto(route);
            },
            types,
          }).finished;
        },
      });
    } else {
      try {
        event.preventDefault();
      } catch (error) {}
      const state = { route };
      try {
        navigation.navigate("./", { state, history: "push", info });
      } catch (error) {}
    }
  };
}
