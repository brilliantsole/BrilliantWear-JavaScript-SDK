/**
 * Plays the microphone's samples through one AudioWorkletNode (instead of a node per packet):
 * - resampled continuously from the microphone's rate to the AudioContext's (any rate, no clicks between packets)
 * - a steady delay, starting at `MicrophonePlayerMinLatency`: it slightly speeds up or slows down (at most 0.5%) to
 *   follow the device's clock, and skips ahead when it's far behind
 * - when it runs out (the connection stalled for longer than the delay), it plays silence until there's enough again,
 *   and adds that stall to its delay (up to `MicrophonePlayerMaxLatency`), so hiccups that keep happening don't keep
 *   making gaps. Without more of them, the delay comes back down by 5 ms every second
 *
 * The processor's code is loaded from a blob URL. Where that's not possible (no AudioWorklet, an insecure context,
 * or a Content Security Policy that blocks blob: scripts), MicrophoneManager plays it with AudioBufferSourceNodes.
 */
export declare const MicrophonePlayerProcessorName = "brilliantwear-microphone-player";
/** the delay the player starts with and comes back to (seconds): absorbs packets arriving unevenly */
export declare const MicrophonePlayerMinLatency = 0.1;
/** the most the delay grows to (seconds), when the connection keeps stalling */
export declare const MicrophonePlayerMaxLatency = 0.4;
/** resolves to whether the player can be used in this context */
export declare function loadMicrophonePlayer(audioContext: BaseAudioContext): Promise<boolean>;
export declare function createMicrophonePlayer(audioContext: BaseAudioContext): AudioWorkletNode;
