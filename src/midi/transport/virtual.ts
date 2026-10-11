import { channelLabels, deriveEffect, deriveMode, deriveResonatorType, deriveRouting, modifyAmount } from '../../model/derive';
import { readMessage } from '../../model/pedalReading';
import { isToggleSlot } from '../../model/slots';
import { defaultPedalState, defaultWorkingState, type PedalState, type WorkingState } from '../../model/state';
import { decode } from '../decode';
import type { MidiMessage } from '../encode';
import {
  CHANNEL_PARAMS,
  DEFAULT_MIDI_CHANNEL,
  PARAMS,
  isOn,
  type ParamDef,
  type ParamId,
  type PresetParamId,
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
  // Whether the pedal saves it per Slot is hardware check #16.
  if (param.id === PARAMS.resonatorType.id) return ` → ${deriveResonatorType(state)} (assumed: saved per Slot)`;
  return '';
}

const PRESET_PARAM_IDS = Object.keys(defaultWorkingState()) as PresetParamId[];

/** What a Slot saves: the Preset controls (hardware checks #7, #8), not Global Settings or Performance Controls. */
const presetPart = (state: PedalState) =>
  Object.fromEntries(PRESET_PARAM_IDS.map((id) => [id, state[id]])) as WorkingState;

/** A simulated pedal that decodes every message it is sent (SPEC.md §5.3). */
export function createVirtualPedal(midiChannel = DEFAULT_MIDI_CHANNEL): VirtualPedal {
  let snapshot: VirtualPedalSnapshot = { state: defaultPedalState(), midiChannel, log: [] };
  /** What each Slot holds, once stored here. The factory presets in Slots 1–4 are not simulated. */
  const slots = new Map<number, WorkingState>();
  let nextLogId = 1;
  /** Powered up holding both footswitches: waiting for the Program Change that sets the MIDI channel. */
  let settingMidiChannel = false;
  const listeners = new Set<() => void>();

  /** MIDI clock ticks since the last other message, logged as one row that counts them rather than one row each. */
  let clockTicks = 0;

  /** Logs `text`, or with `replaceLast` rewrites the newest row (a run of clock ticks). */
  function update(next: Omit<VirtualPedalSnapshot, 'log'>, text: string, replaceLast = false) {
    const log = replaceLast ? snapshot.log.slice(0, -1) : snapshot.log;
    snapshot = { ...next, log: [...log, { id: nextLogId++, text }] };
    listeners.forEach((l) => l());
  }

  function receive(bytes: MidiMessage) {
    const msg = decode(bytes);
    const reading = readMessage(bytes, snapshot.midiChannel);
    let { state, midiChannel } = snapshot;
    let text: string;
    const what = msg.kind === 'cc' ? `CC ${msg.cc} = ${msg.value}` : msg.kind === 'pc' ? `PC ${msg.program}` : '';

    if (reading.kind === 'clock' && reading.message === 'Clock') {
      const following = isOn(state.clockListen) ? 'tempo follows it' : 'ignored (Clock Listen off)';
      update({ state, midiChannel }, `MIDI Clock ×${++clockTicks} → ${following}`, clockTicks > 1);
      return;
    }
    clockTicks = 0;

    if (msg.kind === 'pc' && settingMidiChannel) {
      settingMidiChannel = false;
      midiChannel = msg.midiChannel;
      text = `${what} on MIDI channel ${midiChannel} → MIDI channel set to ${midiChannel}`;
    } else {
      switch (reading.kind) {
        case 'ignored':
          text = `${what} on MIDI channel ${reading.midiChannel} → ignored (pedal listens on MIDI channel ${midiChannel})`;
          break;
        // Live follows the physical knobs, which the Virtual Pedal doesn't have, so its state stays as it is.
        case 'live':
          text = 'PC 0 → Live';
          break;
        case 'recall': {
          const stored = slots.get(reading.slot);
          if (stored) {
            state = { ...state, ...stored };
            text = `${what} → recall Slot ${reading.slot}`;
          } else {
            const held = isToggleSlot(reading.slot) ? 'factory preset (not simulated)' : 'empty';
            text = `${what} → recall Slot ${reading.slot} → ${held}, nothing changes`;
          }
          break;
        }
        case 'store':
          slots.set(reading.slot, presetPart(state));
          text = `${what} → stored in Slot ${reading.slot}`;
          break;
        case 'noSuchSlot':
          text = `${what} → no such Slot, nothing ${reading.via === 'recall' ? 'changes' : 'stored'}`;
          break;
        case 'trigger':
          if (reading.id === PARAMS.factoryReset.id) {
            // Whether the reset also restores these is hardware check #13.
            slots.clear();
            state = { ...defaultPedalState(), dryKill: state.dryKill };
            text = `${what} → ${PARAMS.factoryReset.label} → every Slot erased, controls back to defaults (assumed: MIDI channel and Dry Kill kept)`;
          } else {
            text = `${what} → ${PARAMS[reading.id].label}`;
          }
          break;
        case 'param': {
          const param: ParamDef = PARAMS[reading.id];
          state = { ...state, [reading.id]: reading.value };
          text = `${what} → ${param.label}${effectNote(param, state)}`;
          break;
        }
        // Start, Stop and Continue: the manuals only say the pedal follows clock ticks (hardware check #17).
        case 'clock':
          text = `MIDI ${reading.message} → no effect (assumed)`;
          break;
        case 'unmapped':
          text = `${what} → (not in MIDI map)`;
          break;
        case 'unknown':
          text = `Unknown: ${bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')}`;
          break;
      }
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
      clockTicks = 0;
      update(snapshot, 'Powered up holding both footswitches → waiting for a Program Change to set the MIDI channel');
    },
    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
