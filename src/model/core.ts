import { controlChange, type MidiMessage } from '../midi/encode';
import { CHANNEL_PARAMS, PARAMS, clampToParam, type PresetParamId } from '../midi/map';
import type { Channel } from './derive';
import type { PerformanceState, WorkingState } from './state';

export type Action = { type: 'setParam'; id: PresetParamId; value: number };

export type CoreContext = { midiChannel: number };

export type CoreResult = { state: WorkingState; messages: MidiMessage[] };

/** The domain core: Working State + action → new Working State + MIDI to send. */
export function applyAction(state: WorkingState, action: Action, ctx: CoreContext): CoreResult {
  const param = PARAMS[action.id];
  const value = clampToParam(param, action.value);
  return {
    state: { ...state, [action.id]: value },
    messages: [controlChange(ctx.midiChannel, param.cc, value)],
  };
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
