import { controlChange, programChange, type MidiMessage } from '../midi/encode';
import {
  CHANNEL_PARAMS,
  LIVE_PROGRAM,
  PARAMS,
  RANDOM_PARAMS,
  SAVE_TO_SLOT_CC,
  clampToParam,
  type ParamDef,
  type PresetParamId,
  type RandomTarget,
} from '../midi/map';
import type { Channel } from './derive';
import type { PerformanceState, WorkingState } from './state';

export type Action = { type: 'setParam'; id: PresetParamId; value: number };

export type CoreContext = { midiChannel: number };

export type CoreResult = { state: WorkingState; messages: MidiMessage[] };

/** The domain core: Working State + action → new Working State + MIDI to send. */
export function applyAction(state: WorkingState, action: Action, ctx: CoreContext): CoreResult {
  const param = PARAMS[action.id];
  const next = { ...state, [action.id]: clampToParam(param, action.value) };
  return { state: next, messages: [encodeParam(next, action.id, ctx)] };
}

/** One Working State control as the CC that sets it on the pedal. */
export function encodeParam(state: WorkingState, id: PresetParamId, ctx: CoreContext): MidiMessage {
  return controlChange(ctx.midiChannel, PARAMS[id].cc, state[id]);
}

export type HoldAction = { channel: Channel; on: boolean };

export type PerformanceResult = { performance: PerformanceState; messages: MidiMessage[] };

/** Hold is a level over MIDI: ≥1 engages it until 0 releases it (SPEC.md §4.4). Never touches the Working State. */
export function applyHold(performance: PerformanceState, action: HoldAction, ctx: CoreContext): PerformanceResult {
  const param = PARAMS[CHANNEL_PARAMS[action.channel].hold];
  return {
    performance: { ...performance, [param.id]: action.on },
    messages: [controlChange(ctx.midiChannel, param.cc, action.on ? param.max : param.min)],
  };
}

/** Ramping is a level: On (127) lets the ramp run, Off (0) stops it (SPEC.md §4.6). Never touches the Working State. */
export function applyRamping(performance: PerformanceState, on: boolean, ctx: CoreContext): PerformanceResult {
  const param = PARAMS.ramping;
  return {
    performance: { ...performance, ramping: on },
    messages: [controlChange(ctx.midiChannel, param.cc, on ? param.max : param.min)],
  };
}

/** Expression moves the Ramp / Expression targets like a pedal (SPEC.md §4.6). Never touches the Working State. */
export function applyExpression(performance: PerformanceState, value: number, ctx: CoreContext): PerformanceResult {
  const param = PARAMS.expression;
  const expression = clampToParam(param, value);
  return { performance: { ...performance, expression }, messages: [controlChange(ctx.midiChannel, param.cc, expression)] };
}

/** A pedal Random trigger: any value fires it, so it sends 127. */
export function encodeRandom(target: RandomTarget, ctx: CoreContext): MidiMessage {
  const param = PARAMS[RANDOM_PARAMS[target]];
  return controlChange(ctx.midiChannel, param.cc, param.default);
}

/** Tap Tempo is a trigger: any value counts as a tap, so it sends 127. */
export function encodeTap(ctx: CoreContext): MidiMessage {
  return controlChange(ctx.midiChannel, PARAMS.tap.cc, PARAMS.tap.default);
}

/** Recalls Slot n with PC n; PC 0 is Live (SPEC.md §4.7). */
export function encodeRecall(slot: number, ctx: CoreContext): MidiMessage {
  return programChange(ctx.midiChannel, slot);
}

/** PC 0: the pedal goes Live, following its physical knobs and toggles at once (hardware check #15). */
export function encodeLive(ctx: CoreContext): MidiMessage {
  return programChange(ctx.midiChannel, LIVE_PROGRAM);
}

/** Stores the pedal's current state into Slot n. Send All first, so the pedal holds the Working State. */
export function encodeStore(slot: number, ctx: CoreContext): MidiMessage {
  return controlChange(ctx.midiChannel, SAVE_TO_SLOT_CC, slot);
}

/** Dry Kill is a Global Setting: sent on its own, never in Send All or a Preset. */
export function encodeDryKill(on: boolean, ctx: CoreContext): MidiMessage {
  const param = PARAMS.dryKill;
  return controlChange(ctx.midiChannel, param.cc, on ? param.max : param.min);
}

/** Factory Reset erases every Slot; any value fires it, so it sends 127. The UI confirms first. */
export function encodeFactoryReset(ctx: CoreContext): MidiMessage {
  return controlChange(ctx.midiChannel, PARAMS.factoryReset.cc, PARAMS.factoryReset.default);
}

/**
 * Powered up holding both footswitches, the pedal adopts the MIDI channel of the first Program Change it
 * receives (SPEC.md §4.7). PC 0 is Live, so it sets the MIDI channel without recalling a Slot.
 */
export function encodeMidiChannelSetup(midiChannel: number): MidiMessage {
  return programChange(midiChannel, LIVE_PROGRAM);
}

/** Send All goes group by group in this order (SPEC.md §5.1). */
const SEND_ALL_GROUPS: ParamDef['group'][] = ['dipRamp', 'dipCustom', 'toggle', 'hidden', 'knob', 'footswitch', 'tempo'];

/** Every Working State control in the order Send All transmits it. */
export function sendAllOrder(): PresetParamId[] {
  const preset = Object.values(PARAMS).filter((p) => p.scope === 'preset');
  return SEND_ALL_GROUPS.flatMap((group) => preset.filter((p) => p.group === group).map((p) => p.id));
}

/** The full Working State as MIDI, in Send All order. */
export function encodeSendAll(state: WorkingState, ctx: CoreContext): MidiMessage[] {
  return sendAllOrder().map((id) => encodeParam(state, id, ctx));
}
