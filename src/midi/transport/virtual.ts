import { channelLabels, deriveEffect, deriveMode, deriveRouting, modifyAmount } from '../../model/derive';
import { defaultPedalState, type PedalState } from '../../model/state';
import { decode } from '../decode';
import type { MidiMessage } from '../encode';
import {
  CHANNEL_PARAMS,
  DEFAULT_MIDI_CHANNEL,
  PARAMS,
  clampToParam,
  isOn,
  paramByCc,
  type ParamDef,
  type ParamId,
} from '../map';
import type { MidiPort, MidiTransport } from './types';

export const VIRTUAL_PEDAL_PORT: MidiPort = { id: 'virtual-pedal', name: 'Virtual Pedal' };

export type LogEntry = { id: number; text: string };

export type VirtualPedalSnapshot = { state: PedalState; midiChannel: number; log: LogEntry[] };

export interface VirtualPedal extends MidiTransport {
  getSnapshot(): VirtualPedalSnapshot;
  /** Simulates powering up with both footswitches held: the next Program Change sets the MIDI channel (SPEC.md §4.7). */
  powerUpHoldingBothFootswitches(): void;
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
  if (param.id === PARAMS.dryKill.id || param.id === PARAMS.clockListen.id) return ` → ${onOff}`;
  return '';
}

/** A simulated pedal that decodes every message it is sent (SPEC.md §5.3). */
export function createVirtualPedal(midiChannel = DEFAULT_MIDI_CHANNEL): VirtualPedal {
  let snapshot: VirtualPedalSnapshot = { state: defaultPedalState(), midiChannel, log: [] };
  let nextLogId = 1;
  /** Powered up holding both footswitches: waiting for the Program Change that sets the MIDI channel. */
  let settingMidiChannel = false;
  const listeners = new Set<() => void>();

  function update(next: Omit<VirtualPedalSnapshot, 'log'>, text: string) {
    snapshot = { ...next, log: [...snapshot.log, { id: nextLogId++, text }] };
    listeners.forEach((l) => l());
  }

  function receive(bytes: MidiMessage) {
    const msg = decode(bytes);
    let { state, midiChannel } = snapshot;
    let text: string;

    if (msg.kind === 'pc' && settingMidiChannel) {
      settingMidiChannel = false;
      midiChannel = msg.midiChannel;
      text = `PC ${msg.program} on MIDI channel ${midiChannel} → MIDI channel set to ${midiChannel}`;
    } else if (msg.kind !== 'unknown' && msg.midiChannel !== midiChannel) {
      const what = msg.kind === 'cc' ? `CC ${msg.cc} = ${msg.value}` : `PC ${msg.program}`;
      text = `${what} on MIDI channel ${msg.midiChannel} → ignored (pedal listens on MIDI channel ${midiChannel})`;
    } else if (msg.kind === 'pc') {
      // Slot contents are not simulated yet (Slots and Slot Map, #15).
      text = msg.program === 0 ? 'PC 0 → Live' : `PC ${msg.program} → recall Slot ${msg.program}`;
    } else if (msg.kind === 'cc') {
      const param = paramByCc(msg.cc);
      if (param?.id === PARAMS.factoryReset.id) {
        // Slot contents are not simulated yet; whether the reset also restores these is hardware check #13.
        state = { ...defaultPedalState(), dryKill: state.dryKill };
        text = `CC ${msg.cc} = ${msg.value} → ${param.label} → every Slot erased, controls back to defaults (assumed: MIDI channel and Dry Kill kept)`;
      } else if (param) {
        state = { ...state, [param.id as ParamId]: clampToParam(param, msg.value) };
        text = `CC ${msg.cc} = ${msg.value} → ${param.label}${effectNote(param, state)}`;
      } else {
        text = `CC ${msg.cc} = ${msg.value} → (not in MIDI map)`;
      }
    } else {
      text = `Unknown: ${msg.bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')}`;
    }

    update({ state, midiChannel }, text);
  }

  return {
    listOutputs: () => [VIRTUAL_PEDAL_PORT],
    listInputs: () => [],
    send: receive,
    onMessage: () => () => {},
    getSnapshot: () => snapshot,
    powerUpHoldingBothFootswitches() {
      settingMidiChannel = true;
      update(snapshot, 'Powered up holding both footswitches → waiting for a Program Change to set the MIDI channel');
    },
    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
