import { decode, midiChannelOf } from '../midi/decode';
import type { MidiMessage } from '../midi/encode';

// Incoming MIDI is routed by MIDI channel, so a message can never reach both Pass-through and MIDI Learn (SPEC.md §5.8).

export type IncomingRoute =
  /** Forwarded to the pedal unchanged, and followed by the editor. */
  | 'passThrough'
  /** On another MIDI channel: reserved for MIDI Learn. Never forwarded. */
  | 'learn'
  /** Neither: SysEx, Active Sensing and the like. */
  | 'drop';

/** Where a message from the MIDI input goes, for a pedal listening on `midiChannel`. MIDI clock always passes. */
export function routeIncoming(bytes: MidiMessage, midiChannel: number): IncomingRoute {
  if (decode(bytes).kind === 'clock') return 'passThrough';
  const channel = midiChannelOf(bytes);
  if (channel === null) return 'drop';
  return channel === midiChannel ? 'passThrough' : 'learn';
}
