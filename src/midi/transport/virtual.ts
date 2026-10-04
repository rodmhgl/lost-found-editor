import { channelLabels, deriveEffect, deriveMode, deriveRouting, modifyAmount } from '../../model/derive';
import { defaultPedalState, type PedalState } from '../../model/state';
import { decode } from '../decode';
import type { MidiMessage } from '../encode';
import { CHANNEL_PARAMS, DEFAULT_MIDI_CHANNEL, clampToParam, isOn, paramByCc, type ParamDef, type ParamId } from '../map';
import type { MidiPort, MidiTransport } from './types';

export const VIRTUAL_PEDAL_PORT: MidiPort = { id: 'virtual-pedal', name: 'Virtual Pedal' };

export type LogEntry = { id: number; text: string };

export type VirtualPedalSnapshot = { state: PedalState; log: LogEntry[] };

export interface VirtualPedal extends MidiTransport {
  getSnapshot(): VirtualPedalSnapshot;
  subscribe(cb: () => void): () => void;
}

/** What a control now does, e.g. " → Mode 2", " → 2B, 36%", " → L+R" or " → Freeze on". */
function effectNote(param: ParamDef, state: PedalState): string {
  if (param.id === 'routing') return ` → ${deriveRouting(state)}`;
  const onOff = isOn(state[param.id as ParamId]) ? 'on' : 'off';
  for (const channel of ['L', 'R'] as const) {
    const c = CHANNEL_PARAMS[channel];
    if (param.id === c.modify) {
      const effect = deriveEffect(channel, state);
      return effect ? ` → ${effect}, ${modifyAmount(state[c.modify])}%` : ' → No effect';
    }
    if (param.id === c.toggle || param.id === c.swap) return ` → Mode ${deriveMode(channel, state)}`;
    if (param.id === c.footswitch) return ` → ${onOff}`;
    if (param.id === c.hold) return ` → ${channelLabels(channel, state).hold} ${onOff}`;
  }
  return '';
}

/** A simulated pedal that decodes every message it is sent (SPEC.md §5.3). */
export function createVirtualPedal(midiChannel = DEFAULT_MIDI_CHANNEL): VirtualPedal {
  let snapshot: VirtualPedalSnapshot = { state: defaultPedalState(), log: [] };
  let nextLogId = 1;
  const listeners = new Set<() => void>();

  function receive(bytes: MidiMessage) {
    const msg = decode(bytes);
    let { state } = snapshot;
    let text: string;

    if (msg.kind !== 'unknown' && msg.midiChannel !== midiChannel) {
      const what = msg.kind === 'cc' ? `CC ${msg.cc} = ${msg.value}` : `PC ${msg.program}`;
      text = `${what} on MIDI channel ${msg.midiChannel} → ignored (pedal listens on MIDI channel ${midiChannel})`;
    } else if (msg.kind === 'pc') {
      // Slot contents are not simulated yet (Slots and Slot Map, #15).
      text = msg.program === 0 ? 'PC 0 → Live' : `PC ${msg.program} → recall Slot ${msg.program}`;
    } else if (msg.kind === 'cc') {
      const param = paramByCc(msg.cc);
      if (param) {
        state = { ...state, [param.id as ParamId]: clampToParam(param, msg.value) };
        text = `CC ${msg.cc} = ${msg.value} → ${param.label}${effectNote(param, state)}`;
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
