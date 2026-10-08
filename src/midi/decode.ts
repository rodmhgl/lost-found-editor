import type { MidiMessage } from './encode';

/** The System Real-Time messages that make up MIDI clock. */
const CLOCK_MESSAGES = { 0xf8: 'Clock', 0xfa: 'Start', 0xfb: 'Continue', 0xfc: 'Stop' } as const;

export type ClockMessage = (typeof CLOCK_MESSAGES)[keyof typeof CLOCK_MESSAGES];

export type DecodedMessage =
  | { kind: 'cc'; midiChannel: number; cc: number; value: number }
  | { kind: 'pc'; midiChannel: number; program: number }
  | { kind: 'clock'; message: ClockMessage }
  | { kind: 'unknown'; bytes: MidiMessage };

export function decode(bytes: MidiMessage): DecodedMessage {
  const [status = 0, data1 = 0, data2 = 0] = bytes;
  const midiChannel = midiChannelOf(bytes)!;
  if ((status & 0xf0) === 0xb0 && bytes.length === 3) return { kind: 'cc', midiChannel, cc: data1, value: data2 };
  if ((status & 0xf0) === 0xc0 && bytes.length === 2) return { kind: 'pc', midiChannel, program: data1 };
  if (status in CLOCK_MESSAGES && bytes.length === 1) {
    return { kind: 'clock', message: CLOCK_MESSAGES[status as keyof typeof CLOCK_MESSAGES] };
  }
  return { kind: 'unknown', bytes };
}

/** The MIDI channel (1–16) a message was sent on (notes, CC, PC, bends…); null for system messages, which have none. */
export function midiChannelOf(bytes: MidiMessage): number | null {
  const status = bytes[0] ?? 0;
  return status >= 0x80 && status < 0xf0 ? (status & 0x0f) + 1 : null;
}
