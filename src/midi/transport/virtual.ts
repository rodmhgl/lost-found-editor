import { defaultWorkingState, type WorkingState } from '../../model/state';
import { decode } from '../decode';
import type { MidiMessage } from '../encode';
import { DEFAULT_MIDI_CHANNEL, paramByCc, type ParamId } from '../map';
import type { MidiPort, MidiTransport } from './types';

export const VIRTUAL_PEDAL_PORT: MidiPort = { id: 'virtual-pedal', name: 'Virtual Pedal' };

/** Oldest entries are dropped beyond this many. */
export const LOG_LIMIT = 200;

/** `count` is how many consecutive messages for the same control this entry stands for. */
export type LogEntry = { id: number; text: string; count: number };

export type VirtualPedalSnapshot = { state: WorkingState; log: LogEntry[] };

export interface VirtualPedal extends MidiTransport {
  getSnapshot(): VirtualPedalSnapshot;
  clearLog(): void;
  subscribe(cb: () => void): () => void;
}

/**
 * A simulated pedal that decodes every message it is sent (SPEC.md §5.3).
 * The log is newest first; consecutive messages for the same control (a knob drag) collapse into one entry.
 */
export function createVirtualPedal(midiChannel = DEFAULT_MIDI_CHANNEL): VirtualPedal {
  let snapshot: VirtualPedalSnapshot = { state: defaultWorkingState(), log: [] };
  let nextLogId = 1;
  let lastKey: string | null = null;
  const listeners = new Set<() => void>();

  function publish(next: VirtualPedalSnapshot) {
    snapshot = next;
    listeners.forEach((l) => l());
  }

  function receive(bytes: MidiMessage) {
    const msg = decode(bytes);
    let { state } = snapshot;
    let text: string;
    const key = msg.kind === 'cc' ? `${msg.midiChannel}:${msg.cc}` : null;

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

    const [latest, ...older] = snapshot.log;
    const log =
      key !== null && key === lastKey && latest
        ? [{ ...latest, text, count: latest.count + 1 }, ...older]
        : [{ id: nextLogId++, text, count: 1 }, ...snapshot.log].slice(0, LOG_LIMIT);
    lastKey = key;
    publish({ state, log });
  }

  return {
    listOutputs: () => [VIRTUAL_PEDAL_PORT],
    listInputs: () => [],
    send: receive,
    onMessage: () => () => {},
    getSnapshot: () => snapshot,
    clearLog() {
      lastKey = null;
      publish({ ...snapshot, log: [] });
    },
    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
