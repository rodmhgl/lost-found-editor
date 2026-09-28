import { controlChange, type MidiMessage } from '../midi/encode';
import { PARAMS, clampToParam, type ParamId } from '../midi/map';
import type { WorkingState } from './state';

export type Action = { type: 'setParam'; id: ParamId; value: number };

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
