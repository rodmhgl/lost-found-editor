// Tap tempo as the editor measures it: the pedal sends nothing back, so BPM comes from the editor's own timing.

/** Taps further apart than this start a new tempo. */
export const TAP_WINDOW_MS = 2500;

/** BPM is the mean of at most this many recent taps. */
export const TAP_COUNT = 4;

export type TapState = { taps: number[]; bpm: number | null };

export const INITIAL_TAP_STATE: TapState = { taps: [], bpm: null };

/** Records a tap at `now` (ms). A lone tap keeps the last BPM until a second one arrives. */
export function nextTap(state: TapState, now: number): TapState {
  const taps = [...state.taps.filter((t) => now - t < TAP_WINDOW_MS), now].slice(-TAP_COUNT);
  if (taps.length < 2) return { taps, bpm: state.bpm };
  const meanInterval = (taps[taps.length - 1]! - taps[0]!) / (taps.length - 1);
  return { taps, bpm: 60000 / meanInterval };
}
