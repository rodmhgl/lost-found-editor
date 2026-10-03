import type { MidiMessage } from './encode';

export type DecodedMessage =
  | { kind: 'cc'; midiChannel: number; cc: number; value: number }
  | { kind: 'pc'; midiChannel: number; program: number }
  | { kind: 'unknown'; bytes: MidiMessage };

export function decode(bytes: MidiMessage): DecodedMessage {
  const [status = 0, data1 = 0, data2 = 0] = bytes;
  if ((status & 0xf0) === 0xb0 && bytes.length === 3) {
    return { kind: 'cc', midiChannel: (status & 0x0f) + 1, cc: data1, value: data2 };
  }
  if ((status & 0xf0) === 0xc0 && bytes.length === 2) {
    return { kind: 'pc', midiChannel: (status & 0x0f) + 1, program: data1 };
  }
  return { kind: 'unknown', bytes };
}
