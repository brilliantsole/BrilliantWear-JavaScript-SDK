/**
 * The Font Awesome icons the app uses, by folder: only these are bundled (vite.config.ts copies them to icons/), so
 * icons work offline and nothing is fetched from a CDN. Add an icon here when you use a new one in a <wa-icon> (the
 * build checks each one exists). Web Awesome's own components draw theirs from its built-in "system" icons
 */
export const icons = {
  solid: [
    // tabs (tabs.ts)
    "window-restore",
    "grip",
    "grip-vertical",
    "gear",
    // header and corner buttons
    "arrow-right-arrow-left",
    "moon",
    "sun",
    "circle-half-stroke",
    "down-left-and-up-right-to-center",
    "up-right-and-down-left-from-center",
    "chevron-up",
    "chevron-down",
    "chevron-left",
    "chevron-right",
    // devices
    "plus",
    "minus",
    "glasses",
    "ring",
    "stopwatch",
    "globe",
    "wifi",
    "signal",
    "bolt",
    "battery-empty",
    "battery-quarter",
    "battery-half",
    "battery-three-quarters",
    "battery-full",
    // layers
    "eye",
    "eye-slash",
    "rotate-left",
    "rotate-right",
    "window-maximize",
    "trash",
  ],
  regular: ["hand", "circle-question", "clock"],
  brands: ["bluetooth"],
} as const satisfies Record<string, readonly string[]>;
