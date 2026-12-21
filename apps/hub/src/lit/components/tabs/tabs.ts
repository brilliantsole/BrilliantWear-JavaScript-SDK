import "./layers/LayersTab.ts";
import "./apps/AppsTab.ts";
import "./devices/DevicesTab.ts";
import "./settings/SettingsTab.ts";

import "./TabBreadcrumb.ts";

export type Tab = "layers" | "apps" | "devices" | "settings";
/** @type {Tab} */
export const defaultTab = "layers";
export const defaultPath = `/${defaultTab}`;
/** @type {Tab[]} */
export const tabs = ["layers", "apps", "devices", "settings"];

import type { ViewportOrientation } from "../../../state/environment.ts";

export type Icon = {name: string, family?: string};
/** @type {Record<Tab, Icon | Record<ViewportOrientation, Icon>>} */
export const tabIcons = {
  layers: {
    name: "window-restore",
  },
  apps: {
    landscape: {
      name: "grip",
    },
    portrait: {
      name: "grip-vertical",
    },
  },
  devices: {
    name: "bluetooth",
    family: "brands",
  },
  settings: {
    name: "gear",
  },
};

export type Variant = "brand" | "neutral" | "warning" | "success";
/** @type {Record<Tab, Variant>} */
export const tabVariants = {
  layers: "success",
  apps: "warning",
  devices: "brand",
  settings: "neutral",
};
