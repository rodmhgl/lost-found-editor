import { defaultWorkingState, type WorkingState } from '../../model/state';
import { decode } from '../decode';
import type { MidiMessage } from '../encode';
import { DEFAULT_MIDI_CHANNEL, paramByCc, type ParamId } from '../map';
import type { MidiPort, MidiTransport } from './types';

export const VIRTUAL_PEDAL_PORT: MidiPort = { id: 'virtual-pedal', name: 'Virtual Pedal' };

export type LogEntry = { id: number; text: string };

export type VirtualPedalSnapshot = { state: WorkingState; log: LogEntry[] };

export interface VirtualPedal extends MidiTransport {
  getSnapshot(): VirtualPedalSnapshot;
  subscribe(cb: () => void): () => void;
}

/** A simulated pedal that decodes every message it is sent (SPEC.md §5.3). */
export function createVirtualPedal(midiChannel = DEFAULT_MIDI_CHANNEL): VirtualPedal {
  let snapshot: VirtualPedalSnapshot = { state: defaultWorkingState(), log: [] };
  let nextLogId = 1;
  const listeners = new Set<() => void>();

  function receive(bytes: MidiMessage) {
    const msg = decode(bytes);
    let { state } = snapshot;
    let text: string;

    if (msg.kind === 'cc' && msg.midiChannel !== midiChannel) {
      text = `CC ${msg.cc} = ${msg.value} on MIDI channel ${msg.midiChannel} → ignored (pedal listens on MIDI channel ${midiChannel})`;
    } else if (msg.kind === 'cc') {
      const param = paramByCc(msg.cc);
      if (param) {
        state = { ...state, [param.id as ParamId]: msg.value };
        text = `CC ${msg.cc} = ${msg.value} → ${param.label}`;
      } else {
        text = `CC ${msg.cc} = ${msg.value} → (not in MIDI map)`;
      }
    } else {
      text = `Unknown: ${msg.bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')}`;
    }

    snapshot = { state, log: [...snapshot.log, { id: nextLogId++, text }] };
    listeners.forEach((l) => l());
  }

  return {
    listOutputs: () => [VIRTUAL_PEDAL_PORT],
    listInputs: () => [],
    send: receive,
    onMessage: () => () => {},
    getSnapshot: () => snapshot,
    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
