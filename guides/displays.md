---
title: Displays
---

# Displays

Every display takes the same drawing commands, whatever it is: glasses like the Frame (16 colors, see-through), a
full-color display, a small LCD or OLED screen, or e-ink. Each display describes itself, the SDK adapts to it, and each
device's firmware draws in whatever way suits its hardware. An app written for one display runs on the others.

## How drawing works

- **Palette slots.** Drawing uses color _slots_ (`numberOfColors`: 2, 4 or 16, from `displayInformation.pixelDepth`),
  not colors: `setColor(slot, color)` sets what a slot shows, and shapes, bitmaps and sprites draw in slots. Slot 0 is
  the background.
- **Frames.** Everything drawn between two `show()`s is one frame. `show()` puts it on the display, and the next frame
  starts empty.
- **Colors belong to the frame.** A slot's color is the one it has when the frame is shown, for everything drawn in that
  slot. Drawing in slot 1 as red, then setting slot 1 to blue before `show()`, shows it all blue.
- **`displayReady`.** The device sends it once the frame is on the display and it can take the next. Waiting for it
  (`show(true, true)`, or a draw callback) paces an app to the display, whether a frame takes a few milliseconds or, on
  e-ink, seconds.

That's the whole rule a display follows. How it does so is up to its firmware, for example:

- **double-buffered** (the Frame): draw into the hidden buffer, swap on `show`, apply the frame's colors with it
- **a frame buffer in memory, sent on `show`** (SPI screens, e-ink): draw slot numbers into a buffer (a 4-bit buffer is
  32 KB at 256x256), then turn them into the panel's colors through the palette and send them on `show`
- **a frame buffer the display reads directly** (eg the Halo): keep the slot numbers in a 4-bit buffer while drawing,
  and copy them through the palette into the visible buffer on `show`, so colors still change with the frame

## What a display tells the SDK

`device.displayInformation` has the display's size and pixel depth, plus:

| Entry | What it means | When it's there |
| --- | --- | --- |
| `brightnessRange` | the brightness it takes (`device.setDisplayBrightness`) | displays whose brightness can be set (not e-ink) |
| `isSeeThrough` | you see through it (glasses): black shows as clear | always (false on screens) |
| `isRound` | it's round: the corners of its width x height aren't shown | always (false if it isn't) |
| `fixedColors` | the only colors it can show | e-ink, single-color displays |
| `trackpadIndex` | the trackpad over it: a touchscreen | touchscreens |
| `refreshModes` | the refresh modes it has (`device.setDisplayRefreshMode`) | e-ink with a choice of refresh |

### Fixed colors

Some displays can only show certain colors: black and white e-ink (`["#ffffff", "#000000"]`), black, white and red
(`[..., "#ff0000"]`), six-color e-ink, or glasses that only show shades of green. Their `fixedColors` list them, with
slot 0's default (the background) first, and the slots start as those colors in order.

`setColor(slot, anyColor)` still works on them: the slot shows the nearest fixed color, and `display.colors` and the
`displayColor` event say which. For shades of one color (gray levels, greens), the nearest is the one as bright - white
is the brightest, black the darkest, red somewhere between. Otherwise it's the one that looks closest (orange is red on
black/white/red e-ink). To choose exactly, pick from the list: `setColor(1, device.displayInformation.fixedColors[2])`.
A display can show its fixed colors however it likes (eg dithering 16 shades on a panel with fewer).

`device.imageToDisplayBitmap` reduces an image to the colors its bitmap slots have. When making sprite sheets or
bitmaps with the image functions, pass the fixed colors as `colors` to dither to them:
`BW.imageToSpriteSheet(image, { name, width, height, numberOfColors: 2, colors: device.displayInformation.fixedColors })`.

### See-through and round displays

On a see-through display, black emits no light: it shows what's behind (the world, through glasses). Draw on a black
background there; on a screen, black is black. In the simulator, `displayCanvas.applyTransparency` shows a see-through
display's frames as you'd see them over the page (eg over a camera feed).

On a round display, the corners of its width x height are outside the circle: the simulator leaves them clear.

### Touchscreens

When a trackpad is over the display (`trackpadIndex`), that trackpad's touches, taps and movements also have
`displayPosition` and `displayDelta`: in the display's pixels, from its top left with y down - the same as drawing:

```js
device.addEventListener("trackpadTouchPosition", ({ message }) => {
  if (message.displayPosition) {
    device.drawDisplayCircle(message.displayPosition.x, message.displayPosition.y, 10);
  }
});
```

### Refresh modes (e-ink)

An e-ink display updates its image with a _refresh_:

- `"full"`: it flashes to reset every pixel. The cleanest image, and the slowest (from about a second to tens of seconds).
  Every e-ink display has it
- `"partial"`: only what changed, without a flash: much faster, but leftover "ghost" images build up, so the device mixes
  in a full refresh now and then. Many black and white panels have it, few color ones
- `"fast"`: a shorter full refresh: quicker, with more ghosting and less contrast

`displayInformation.refreshModes` lists the ones it has (only when there's a choice), and
`device.setDisplayRefreshMode(mode)` picks one.

## The display's settings

`device.displayConfiguration` has what can be changed, each only on displays that have it: `brightness` (within
`brightnessRange`) and `refreshMode` (one of `refreshModes`). `device.setDisplayConfiguration({ ... })` changes several
at once.

## For firmware: the messages

Display information and configuration are `[type u8][length u8][value]...` entries, and unknown types are skipped (so
entries can be added later). Information entries (`getDisplayInformation`), by type:

| Type | Entry | Value |
| --- | --- | --- |
| 0 | `type` | u8: `DisplayTypes` |
| 1 | `width` | u16 |
| 2 | `height` | u16 |
| 3 | `pixelDepth` | u8: `DisplayPixelDepths` (1, 2 or 4 bits) |
| 4 | `brightnessRange` | [min u8][max u8] |
| 5 | `isSeeThrough` | u8: 1 or 0 |
| 6 | `isRound` | u8: 1 or 0 |
| 7 | `fixedColors` | [r u8][g u8][b u8] per color |
| 8 | `trackpadIndex` | u8 |
| 9 | `refreshModes` | u8 per mode: `DisplayRefreshModes` (0 full, 1 partial, 2 fast) |

Configuration entries (`getDisplayConfiguration`, `setDisplayConfiguration`): 0 `brightness` (u8), 1 `refreshMode` (u8).

On a display with fixed colors, `setColor` always carries one of its fixed colors exactly (the SDK picks the nearest),
so the firmware only has to look the color up in its list; if it isn't there (eg from other code), use the closest.
