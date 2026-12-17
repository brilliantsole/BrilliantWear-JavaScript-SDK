import type { DisplayContextCommand } from "./DisplayContextCommand.ts";
import { type PartialDisplayContextState } from "./DisplayContextState.ts";
export interface TrimContextCommandsOptions {
    /**
     * Keep the last value written to each field even if nothing in `commands` reads it, because later commands
     * (eg the next frame) will. Use false for self-contained command lists, like a sprite's commands, which run in
     * their own context. Palette changes (setColor, setColorOpacity, setOpacity) are always kept, since they're visible.
     * @default false
     */
    keepFinalState?: boolean;
    /** Known state before `commands` run (eg the device's current context state), to drop writes it already has. */
    initialState?: PartialDisplayContextState;
    /**
     * Merge writes into the shorter commands that set the same fields (eg setSpriteScaleX + setSpriteScaleY of the same
     * scale -> setSpriteScale). Default true
     */
    merge?: boolean;
}
export declare function trimContextCommands(commands: DisplayContextCommand[], options?: TrimContextCommandsOptions): DisplayContextCommand[];
