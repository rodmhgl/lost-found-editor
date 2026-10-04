import { controlChange, type MidiMessage } from '../midi/encode';
import { CHANNEL_PARAMS, PARAMS, clampToParam, type ParamDef, type PresetParamId } from '../midi/map';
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

/** Send All goes group by group in this order (SPEC.md §5.1). */
const SEND_ALL_GROUPS: ParamDef['group'][] = ['dipRamp', 'dipCustom', 'toggle', 'hidden', 'knob', 'footswitch'];

/** Every Working State control in the order Send All transmits it. */
export function sendAllOrder(): PresetParamId[] {
  const preset = Object.values(PARAMS).filter((p) => p.scope === 'preset');
  return SEND_ALL_GROUPS.flatMap((group) => preset.filter((p) => p.group === group).map((p) => p.id));
}

/** The full Working State as MIDI, in Send All order. */
export function encodeSendAll(state: WorkingState, ctx: CoreContext): MidiMessage[] {
  return sendAllOrder().map((id) => encodeParam(state, id, ctx));
}
